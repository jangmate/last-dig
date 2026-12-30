import { TILE_SIZE } from '../config';
import { BALANCE } from '../data/balance';
import { BLOCK_DEFS, isBlockBreakable } from '../data/blocks';
import { PICKAXE_DEFS } from '../data/equipment';
import { BlockId, type ItemId, type PlayerState } from '../types';
import type { ParticleEffects } from '../graphics/ParticleEffects';
import type { TerrainManager } from '../world/TerrainManager';
import type { WorldState } from '../world/WorldState';
import type { AudioSystem } from './AudioSystem';

// 마우스 커서 조준 채굴 시스템
// 사거리 체크, 벽 뒤 채굴 방지, 픽셀 테두리 표시, 균열 단계, 연속 채굴, 3×3 고대 드릴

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

  /** 플레이어에서 대상 타일 사이에 다른 고체 벽이 끼어있는지 확인 (벽 뒤 채굴 방지) */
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

  update(
    dt: number,
    playerX: number,
    playerY: number,
    pointerWorldX: number,
    pointerWorldY: number,
    lmbHeld: boolean,
    state: PlayerState,
    onBlockBroken: (result: MinedTileResult) => void
  ): { isMining: boolean; hitShake: number } {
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

    const pick = PICKAXE_DEFS[state.pickaxeId] ?? PICKAXE_DEFS.old_pickaxe;
    const reach = BALANCE.mining.baseReachTiles + pick.rangeBonus;

    this.targetTx = Math.floor(pointerWorldX / TILE_SIZE);
    this.targetTy = Math.floor(pointerWorldY / TILE_SIZE);
    this.aimAngle = Math.atan2(pointerWorldY - playerY, pointerWorldX - playerX);

    const inBounds = this.world.inBounds(this.targetTx, this.targetTy);
    const blockId = inBounds ? this.world.getTile(this.targetTx, this.targetTy) : BlockId.BEDROCK;
    const dist = Math.hypot(
      this.targetTx + 0.5 - playerX / TILE_SIZE,
      this.targetTy + 0.5 - playerY / TILE_SIZE
    );
    const breakable = isBlockBreakable(blockId);
    const blocked = inBounds && dist <= reach && this.isBlockedByWall(playerX, playerY, this.targetTx, this.targetTy);

    this.targetValid = inBounds && blockId !== BlockId.AIR && breakable && dist <= reach && !blocked;

    // 대상 픽셀 테두리 표시
    if (inBounds && blockId !== BlockId.AIR) {
      const rx = this.targetTx * TILE_SIZE;
      const ry = this.targetTy * TILE_SIZE;
      const col = this.targetValid ? 0xffd66b : 0xff456a;
      this.targetGfx.lineStyle(2, col, this.targetValid ? 0.92 : 0.7);
      this.targetGfx.strokeRect(rx + 1, ry + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      if (this.targetValid) {
        // 코너 강조 도트
        this.targetGfx.fillStyle(0xffffff, 0.9);
        this.targetGfx.fillRect(rx, ry, 4, 2);
        this.targetGfx.fillRect(rx, ry, 2, 4);
        this.targetGfx.fillRect(rx + TILE_SIZE - 4, ry + TILE_SIZE - 2, 4, 2);
        this.targetGfx.fillRect(rx + TILE_SIZE - 2, ry + TILE_SIZE - 4, 2, 4);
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
      return { isMining: false, hitShake: 0 };
    }

    if (this.activeTx !== this.targetTx || this.activeTy !== this.targetTy) {
      if (this.activeTx >= 0) this.terrain.clearCrack(this.activeTx, this.activeTy);
      this.activeTx = this.targetTx;
      this.activeTy = this.targetTy;
      this.progress = 0;
    }

    const def = BLOCK_DEFS[blockId];
    const hasOverheatCore = state.equippedGear.includes('overheat_core');
    const hasComboFrenzy = state.perks.includes('combo_frenzy');
    const comboMult = hasOverheatCore
      ? state.feverActive
        ? hasComboFrenzy
          ? 1.55
          : 1.35
        : 1 + Math.min(0.25, state.comboCount * 0.025)
      : 1.0;
    const adrenalineMult =
      state.perks.includes('adrenaline_rush') && state.hp / Math.max(1, state.maxHp) <= 0.4
        ? 1.9
        : 1.0;
    const buffMult =
      (state.buffs.some((b) => b.id === 'energy_drink') ? 1.5 : 1.0) *
      (state.buffs.some((b) => b.id === 'golden_mole') ? 3.2 : 1.0) *
      comboMult *
      adrenalineMult;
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
      this.particles.emitBlockChips(
        this.swingArcX,
        this.swingArcY,
        def.chipColor,
        3
      );
      hitShake = 0.0018;
    }

    if (this.progress >= needed) {
      const effectiveCombo = hasOverheatCore ? state.comboCount : 0;
      const broken = this.breakTile(this.targetTx, this.targetTy, onBlockBroken, effectiveCombo);
      // 고대 드릴(3×3 범위 채굴)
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

    return { isMining: true, hitShake };
  }

  /** 즉시 단일 타일 파괴 (다이너마이트, 지각의 심장, 연쇄 균열 공용) */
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
    this.world.placedTorches.delete(this.world.toIndex(tx, ty));
    this.terrain.removeTorchSprite(tx, ty);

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
