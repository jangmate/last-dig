import { TILE_SIZE } from '../config';
import { hasAffix } from '../data/affixes';
import { BALANCE } from '../data/balance';
import { BLOCK_DEFS, isBlockBreakable } from '../data/blocks';
import { PICKAXE_DEFS } from '../data/equipment';
import { BlockId, type ItemId, type PlayerState } from '../types';
import { eventBus } from '../utils/eventBus';
import type { ParticleEffects } from '../graphics/ParticleEffects';
import type { TerrainManager } from '../world/TerrainManager';
import type { WorldState } from '../world/WorldState';
import type { AudioSystem } from './AudioSystem';

// 방향 보정 스마트 채굴 + 근접 공격(두더지/박쥐/심층 괴물 타격) 시스템
// - 에임을 정확히 두지 않아도 방향이 맞으면 가장 가까운 파괴 가능 블록에 자동 락온

export interface MinedTileResult {
  tx: number;
  ty: number;
  blockId: BlockId;
}

export class MiningSystem {
  private world: WorldState;
  private terrain: TerrainManager;
  private audio: AudioSystem;
  private particles: ParticleEffects;
  private targetGfx: Phaser.GameObjects.Graphics;
  private swingArcGfx: Phaser.GameObjects.Graphics;
  private swingArcTimer = 0;
  private swingArcX = 0;
  private swingArcY = 0;
  private swingArcAngle = 0;
  private swingArcColor = 0xfff4b8;

  private activeTx = -1;
  private activeTy = -1;
  private progress = 0;
  private hitSoundTimer = 0;
  private meleeCooldown = 0;
  private deflectToastCooldown = 0;
  private isMining = false;

  targetTx = -1;
  targetTy = -1;
  targetValid = false;
  aimAngle = 0;

  constructor(
    scene: Phaser.Scene,
    world: WorldState,
    terrain: TerrainManager,
    audio: AudioSystem,
    particles: ParticleEffects
  ) {
    this.world = world;
    this.terrain = terrain;
    this.audio = audio;
    this.particles = particles;
    this.targetGfx = scene.add.graphics().setDepth(48);
    this.swingArcGfx = scene.add.graphics().setDepth(49).setBlendMode(Phaser.BlendModes.ADD);
  }

  private isBlockedByWall(px: number, py: number, tx: number, ty: number): boolean {
    const x1 = px / TILE_SIZE;
    const y1 = py / TILE_SIZE;
    const x2 = tx + 0.5;
    const y2 = ty + 0.5;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const steps = Math.ceil(dist * 3);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const cx = Math.floor(x1 + dx * t);
      const cy = Math.floor(y1 + dy * t);
      if (cx === tx && cy === ty) return false;
      if (this.world.isSolid(cx, cy)) return true;
    }
    return false;
  }

  /** 조준 방향 원뿔(±45°) + 근접 벽 폴백 자동 락온 */
  private findAssistedTarget(
    px: number,
    py: number,
    angle: number,
    reach: number
  ): { tx: number; ty: number } | null {
    const offsets = [0, -0.18, 0.18, -0.36, 0.36, -0.55, 0.55, -0.78, 0.78];
    let best: { tx: number; ty: number; score: number } | null = null;
    const ptx = px / TILE_SIZE;
    const pty = py / TILE_SIZE;

    // 1) 방향 원뿔 레이캐스트
    for (const off of offsets) {
      const a = angle + off;
      const dirX = Math.cos(a);
      const dirY = Math.sin(a);
      for (let d = 0.45; d <= reach; d += 0.25) {
        const tx = Math.floor(ptx + dirX * d);
        const ty = Math.floor(pty + dirY * d);
        if (!this.world.inBounds(tx, ty)) break;
        const b = this.world.getTile(tx, ty);
        if (b === BlockId.AIR || !this.world.isSolid(tx, ty)) continue;
        if (!isBlockBreakable(b)) break;
        if (this.isBlockedByWall(px, py, tx, ty)) break;
        const score = d + Math.abs(off) * 0.9;
        if (!best || score < best.score) {
          best = { tx, ty, score };
        }
        break;
      }
    }
    if (best) return { tx: best.tx, ty: best.ty };

    // 2) 근접 벽 폴백: 원뿔 밖이어도 주변 가까운 벽/바닥 자동 타겟팅
    const nearReach = Math.min(2.6, reach);
    const span = Math.ceil(nearReach);
    const baseTx = Math.floor(ptx);
    const baseTy = Math.floor(pty);
    for (let dy = -span; dy <= span; dy++) {
      for (let dx = -span; dx <= span; dx++) {
        const tx = baseTx + dx;
        const ty = baseTy + dy;
        if (!this.world.inBounds(tx, ty)) continue;
        const b = this.world.getTile(tx, ty);
        if (b === BlockId.AIR || !this.world.isSolid(tx, ty) || !isBlockBreakable(b)) continue;
        const dist = Math.hypot(tx + 0.5 - ptx, ty + 0.5 - pty);
        if (dist > nearReach) continue;
        if (this.isBlockedByWall(px, py, tx, ty)) continue;

        let diff = Math.atan2(ty + 0.5 - pty, tx + 0.5 - ptx) - angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const absDiff = Math.abs(diff);

        // 조준 방향 ±95° 이내 또는 바로 인접(1.55블록)한 벽만 후보로 허용
        if (absDiff > 1.65 && dist > 1.55) continue;
        const score = dist + absDiff * 0.85;
        if (!best || score < best.score) {
          best = { tx, ty, score };
        }
      }
    }
    return best ? { tx: best.tx, ty: best.ty } : null;
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    pointerWorldX: number,
    pointerWorldY: number,
    lmbHeld: boolean,
    state: PlayerState,
    onBlockBroken: (result: MinedTileResult) => void
  ): { isMining: boolean; hitShake: number; justSwung: boolean } {
    this.targetGfx.clear();
    this.swingArcGfx.clear();
    if (this.swingArcTimer > 0) {
      this.swingArcTimer = Math.max(0, this.swingArcTimer - dt);
      const a = this.swingArcTimer / 0.12;
      this.swingArcGfx.lineStyle(3, this.swingArcColor, a * 0.9);
      this.swingArcGfx.beginPath();
      this.swingArcGfx.arc(
        this.swingArcX,
        this.swingArcY,
        14 + (1 - a) * 6,
        this.swingArcAngle - 0.85,
        this.swingArcAngle + 0.85,
        false
      );
      this.swingArcGfx.strokePath();
    }
    this.hitSoundTimer = Math.max(0, this.hitSoundTimer - dt);
    this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    this.deflectToastCooldown = Math.max(0, this.deflectToastCooldown - dt);

    const pick = PICKAXE_DEFS[state.pickaxeId] ?? PICKAXE_DEFS.old_pickaxe;
    const reach = BALANCE.mining.baseReachTiles + pick.rangeBonus + state.reachBonus;

    this.aimAngle = Math.atan2(pointerWorldY - playerY, pointerWorldX - playerX);

    // 1) 직접 마우스 커서 타일 검사
    const rawTx = Math.floor(pointerWorldX / TILE_SIZE);
    const rawTy = Math.floor(pointerWorldY / TILE_SIZE);
    const rawInBounds = this.world.inBounds(rawTx, rawTy);
    const rawBlock = rawInBounds ? this.world.getTile(rawTx, rawTy) : BlockId.BEDROCK;
    const rawDist = Math.hypot(rawTx + 0.5 - playerX / TILE_SIZE, rawTy + 0.5 - playerY / TILE_SIZE);
    const rawValid =
      rawInBounds &&
      rawBlock !== BlockId.AIR &&
      isBlockBreakable(rawBlock) &&
      rawDist <= reach &&
      !this.isBlockedByWall(playerX, playerY, rawTx, rawTy);

    if (rawValid) {
      this.targetTx = rawTx;
      this.targetTy = rawTy;
      this.targetValid = true;
    } else {
      // 2) 방향 보정 스마트 락온 — 방향만 맞으면 가장 가까운 블록을 자동 선택!
      const assisted = this.findAssistedTarget(playerX, playerY, this.aimAngle, reach);
      if (assisted) {
        this.targetTx = assisted.tx;
        this.targetTy = assisted.ty;
        this.targetValid = true;
      } else {
        this.targetTx = rawTx;
        this.targetTy = rawTy;
        this.targetValid = false;
      }
    }

    // 대상 픽셀 테두리 표시 (채굴력 부족 시 붉은색 하드 게이트 경고!)
    const targetDef =
      this.world.inBounds(this.targetTx, this.targetTy) && this.targetValid
        ? BLOCK_DEFS[this.world.getTile(this.targetTx, this.targetTy)]
        : null;
    const lockedByPower =
      !!targetDef &&
      typeof targetDef.minMiningPower === 'number' &&
      state.miningPower < targetDef.minMiningPower;

    if (this.world.inBounds(this.targetTx, this.targetTy) && this.targetValid) {
      const rx = this.targetTx * TILE_SIZE;
      const ry = this.targetTy * TILE_SIZE;
      this.targetGfx.lineStyle(2, lockedByPower ? 0xff456a : 0xffd66b, 0.92);
      this.targetGfx.strokeRect(rx + 1, ry + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      this.targetGfx.fillStyle(lockedByPower ? 0xff8da3 : 0xffffff, 0.9);
      this.targetGfx.fillRect(rx, ry, 4, 2);
      this.targetGfx.fillRect(rx, ry, 2, 4);
      this.targetGfx.fillRect(rx + TILE_SIZE - 4, ry + TILE_SIZE - 2, 4, 2);
      this.targetGfx.fillRect(rx + TILE_SIZE - 2, ry + TILE_SIZE - 4, 2, 4);
    }

    let justSwung = false;
    if (lmbHeld && this.meleeCooldown <= 0) {
      this.meleeCooldown = 0.22;
      justSwung = true;
      if (!this.targetValid) {
        // 허공/몬스터 대상 스윙 시각 효과
        this.swingArcTimer = 0.12;
        this.swingArcX = playerX + Math.cos(this.aimAngle) * 18;
        this.swingArcY = playerY + Math.sin(this.aimAngle) * 18;
        this.swingArcAngle = this.aimAngle;
        this.swingArcColor = pick.color || 0xfff4b8;
        this.audio.playSwing();
      }
    }

    let hitShake = 0;
    this.isMining = lmbHeld && this.targetValid;

    if (!this.isMining) {
      if (this.activeTx >= 0) {
        this.terrain.clearCrack(this.activeTx, this.activeTy);
        this.activeTx = -1;
        this.activeTy = -1;
        this.progress = 0;
      }
      return { isMining: lmbHeld, hitShake: 0, justSwung };
    }

    // 채굴력 하드 게이트: 등급이 부족하면 불꽃만 튀고 파괴 불가!
    if (lockedByPower && targetDef?.minMiningPower) {
      if (this.activeTx >= 0) {
        this.terrain.clearCrack(this.activeTx, this.activeTy);
        this.activeTx = -1;
        this.activeTy = -1;
        this.progress = 0;
      }
      if (this.hitSoundTimer <= 0) {
        this.hitSoundTimer = 0.22;
        const cx = this.targetTx * TILE_SIZE + TILE_SIZE / 2;
        const cy = this.targetTy * TILE_SIZE + TILE_SIZE / 2;
        this.audio.playHit('metal');
        this.particles.emitSparkles(cx, cy, 0xffd66b, 5);
        this.swingArcTimer = 0.12;
        this.swingArcX = cx;
        this.swingArcY = cy;
        this.swingArcAngle = this.aimAngle + Math.PI;
        this.swingArcColor = 0xff456a;
        hitShake = 0.0025;
      }
      if (this.deflectToastCooldown <= 0) {
        this.deflectToastCooldown = 2.0;
        eventBus.emit('toast:show', {
          text: `⛏ 굴착기 등급 부족! (Lv.${targetDef.minMiningPower} 이상 필요)`,
          subText: '좌우에서 상위 굴착기 파밍, 다이너마이트, 또는 자연 균열 우회!',
          color: '#ff456a',
          duration: 2.4,
        });
      }
      return { isMining: true, hitShake, justSwung };
    }

    if (this.activeTx !== this.targetTx || this.activeTy !== this.targetTy) {
      if (this.activeTx >= 0) this.terrain.clearCrack(this.activeTx, this.activeTy);
      this.activeTx = this.targetTx;
      this.activeTy = this.targetTy;
      this.progress = 0;
    }

    const blockId = this.world.getTile(this.targetTx, this.targetTy);
    const def = BLOCK_DEFS[blockId];
    const hasOverheatCore = state.equippedGear.includes('overheat_core');
    const comboMult = hasOverheatCore
      ? state.feverActive
        ? 1.35
        : 1 + Math.min(0.25, state.comboCount * 0.025)
      : 1.0;
    const berserkMult = hasAffix(state, 'berserk') && state.hp <= 40 ? 1.75 : 1.0;
    const buffMult =
      (state.buffs.some((b) => b.id === 'energy_drink') ? 1.5 : 1.0) *
      (state.buffs.some((b) => b.id === 'golden_mole') ? 3.2 : 1.0) *
      comboMult *
      berserkMult;
    const totalSpeed = state.miningSpeed * buffMult;
    const needed = Math.max(0.04, def.miningTime / totalSpeed);

    this.progress += dt;
    const ratio = Math.min(1, this.progress / needed);
    this.terrain.setCrack(this.targetTx, this.targetTy, ratio);

    if (this.hitSoundTimer <= 0) {
      this.hitSoundTimer = Math.max(0.08, 0.16 / Math.min(2.2, totalSpeed));
      this.audio.playHit(def.sound);
      this.swingArcTimer = 0.12;
      this.swingArcX = this.targetTx * TILE_SIZE + TILE_SIZE / 2;
      this.swingArcY = this.targetTy * TILE_SIZE + TILE_SIZE / 2;
      this.swingArcAngle = this.aimAngle + Math.PI;
      this.swingArcColor = pick.color || 0xfff4b8;
      this.particles.emitBlockChips(this.swingArcX, this.swingArcY, def.chipColor, 3);
      hitShake = 0.0018;
    }

    if (this.progress >= needed) {
      const effectiveCombo = hasOverheatCore ? state.comboCount : 0;
      const broken = this.breakTile(this.targetTx, this.targetTy, onBlockBroken, effectiveCombo);
      if (broken && pick.aoeRadius > 0) {
        for (let dy = -pick.aoeRadius; dy <= pick.aoeRadius; dy++) {
          for (let dx = -pick.aoeRadius; dx <= pick.aoeRadius; dx++) {
            if (dx === 0 && dy === 0) continue;
            this.breakTile(this.targetTx + dx, this.targetTy + dy, onBlockBroken, effectiveCombo);
          }
        }
      }
      this.progress = 0;
      this.activeTx = -1;
      this.activeTy = -1;
      hitShake = 0.004;
    }

    return { isMining: true, hitShake, justSwung };
  }

  /** 즉시 단일 타일 파괴 */
  breakTile(
    tx: number,
    ty: number,
    onBlockBroken: (result: MinedTileResult) => void,
    comboCount = 0
  ): boolean {
    if (!this.world.inBounds(tx, ty)) return false;
    const blockId = this.world.getTile(tx, ty);
    if (blockId === BlockId.AIR || !isBlockBreakable(blockId)) return false;

    const def = BLOCK_DEFS[blockId];
    this.terrain.setTile(tx, ty, BlockId.AIR);

    const cx = tx * TILE_SIZE + TILE_SIZE / 2;
    const cy = ty * TILE_SIZE + TILE_SIZE / 2;
    this.audio.playBreak(def.sound, comboCount);
    this.particles.emitBlockChips(cx, cy, def.chipColor, 9);
    this.particles.emitDust(cx, cy, def.chipColor, 3);

    onBlockBroken({ tx, ty, blockId });
    return true;
  }

  getMiningState(): { isMining: boolean } {
    return { isMining: this.isMining };
  }

  destroy(): void {
    this.targetGfx.destroy();
    this.swingArcGfx.destroy();
  }
}

export type { ItemId };
