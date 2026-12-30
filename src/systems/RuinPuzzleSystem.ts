import { TILE_SIZE } from '../config';
import type { ParticleEffects } from '../graphics/ParticleEffects';
import { CORE_RELIC_IDS, RELIC_DEFS } from '../data/relics';
import type { PlayerState, RuinInstance } from '../types';
import { eventBus } from '../utils/eventBus';
import type { AudioSystem } from './AudioSystem';

// 유적 퍼즐(바닥 문양 발판 스위치 + 봉인 해제), 주기적 가시 함정, 유물 나침반 화살표 시스템

export interface RuinPuzzleResult {
  trapDamage: number;
  unlockedRuin: RuinInstance | null;
}

export class RuinPuzzleSystem {
  private ruins: RuinInstance[];
  private audio: AudioSystem;
  private particles: ParticleEffects;
  private gfx: Phaser.GameObjects.Graphics;
  private compassGfx: Phaser.GameObjects.Graphics;
  private elapsed = 0;

  constructor(
    scene: Phaser.Scene,
    ruins: RuinInstance[],
    audio: AudioSystem,
    particles: ParticleEffects
  ) {
    this.ruins = ruins;
    this.audio = audio;
    this.particles = particles;
    this.gfx = scene.add.graphics().setDepth(14);
    this.compassGfx = scene.add.graphics().setDepth(57).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** 스위치 직접 상호작용(E키) 보조 */
  tryActivateNearbySwitch(playerX: number, playerY: number): boolean {
    for (const ruin of this.ruins) {
      if (!ruin.switches || ruin.unlocked) continue;
      for (const sw of ruin.switches) {
        if (sw.activated) continue;
        const sx = sw.tx * TILE_SIZE + TILE_SIZE / 2;
        const sy = sw.ty * TILE_SIZE + TILE_SIZE - 4;
        if (Math.hypot(playerX - sx, playerY - sy) < 42) {
          this.activateSwitch(ruin, sw);
          return true;
        }
      }
    }
    return false;
  }

  private activateSwitch(ruin: RuinInstance, sw: { activated: boolean; tx: number; ty: number }): void {
    if (sw.activated || !ruin.switches) return;
    sw.activated = true;
    const sx = sw.tx * TILE_SIZE + TILE_SIZE / 2;
    const sy = sw.ty * TILE_SIZE + TILE_SIZE - 6;
    const color = ruin.relicId ? RELIC_DEFS[ruin.relicId].color : 0xffd66b;

    this.audio.playSwitchActivate();
    this.particles.emitSparkles(sx, sy, color, 14);

    const activeCount = ruin.switches.filter((s) => s.activated).length;
    const total = ruin.switches.length;
    if (activeCount >= total) {
      ruin.unlocked = true;
      const px = ruin.pedestalTx * TILE_SIZE + TILE_SIZE / 2;
      const py = ruin.pedestalTy * TILE_SIZE;
      this.audio.playSealBreak();
      this.particles.emitSparkles(px, py, 0xfff4b8, 26);
      eventBus.emit('toast:show', {
        text: '유적 봉인이 해제되었습니다!',
        subText: `${ruin.name} · 제단에서 [E] 유물 획득`,
        color: '#ffd66b',
        duration: 3.4,
      });
    } else {
      eventBus.emit('toast:show', {
        text: `고대 문양 활성화 (${activeCount}/${total})`,
        subText: '남은 발판을 모두 밟아 봉인을 해제하세요.',
        color: '#38bdf8',
        duration: 2.4,
      });
    }
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    state: PlayerState
  ): RuinPuzzleResult {
    this.elapsed += dt;
    const g = this.gfx;
    g.clear();

    let trapDamage = 0;
    let unlockedRuin: RuinInstance | null = null;

    // 화면 근처 유적만 렌더링 및 물리 체크 (전체 맵 순회 최소화)
    const activeDistPx = 680;
    for (const ruin of this.ruins) {
      const cx = (ruin.x + ruin.width / 2) * TILE_SIZE;
      const cy = (ruin.y + ruin.height / 2) * TILE_SIZE;
      if (Math.hypot(playerX - cx, playerY - cy) > activeDistPx) continue;

      const runeColor = ruin.relicId ? RELIC_DEFS[ruin.relicId].color : 0xffd66b;
      const pedX = ruin.pedestalTx * TILE_SIZE + TILE_SIZE / 2;
      const pedY = ruin.pedestalTy * TILE_SIZE + TILE_SIZE / 2;

      // 1. 바닥 문양 발판 스위치
      if (ruin.switches) {
        for (const sw of ruin.switches) {
          const sx = sw.tx * TILE_SIZE + TILE_SIZE / 2;
          const sy = sw.ty * TILE_SIZE + TILE_SIZE - 4;
          const wasUnlocked = !!ruin.unlocked;

          // 플레이어가 발판 위에 서면 자동 활성화
          if (!sw.activated && Math.abs(playerX - sx) < 22 && Math.abs(playerY + 12 - sy) < 24) {
            this.activateSwitch(ruin, sw);
            if (!wasUnlocked && ruin.unlocked) {
              unlockedRuin = ruin;
            }
          }

          // 에너지 연결선 (활성화 시 제단까지 희미하게 연결)
          if (sw.activated && !ruin.pedestalCollected) {
            const pulse = 0.25 + 0.2 * Math.sin(this.elapsed * 6);
            g.lineStyle(2, runeColor, pulse);
            g.beginPath();
            g.moveTo(sx, sy - 4);
            g.lineTo(sx, sy - 16);
            g.lineTo(pedX, sy - 16);
            g.lineTo(pedX, pedY - 8);
            g.strokePath();
          }

          // 픽셀 발판 본체
          const pressed = sw.activated;
          const plateY = pressed ? sy - 2 : sy - 6;
          g.fillStyle(0x2a3140);
          g.fillRect(sx - 14, sy - 4, 28, 6);
          g.fillStyle(pressed ? runeColor : 0x56627a);
          g.fillRect(sx - 11, plateY, 22, pressed ? 4 : 6);
          const glowA = pressed
            ? 0.85
            : 0.28 + 0.2 * Math.sin(this.elapsed * 3.5 + sw.tx);
          g.fillStyle(pressed ? 0xfff8c4 : runeColor, glowA);
          g.fillRect(sx - 6, plateY + 1, 12, 2);
        }
      }

      // 2. 주기적 바닥 가시 함정
      if (ruin.traps) {
        for (const trap of ruin.traps) {
          const tx = trap.tx * TILE_SIZE;
          const ty = trap.ty * TILE_SIZE;
          const cycle = (this.elapsed + trap.phaseOffset) % trap.period;
          const isWarn = cycle >= 1.8 && cycle < 2.4;
          const isActive = cycle >= 2.4;

          // 금속 격자 베이스
          g.fillStyle(0x1f2430);
          g.fillRect(tx + 2, ty + TILE_SIZE - 5, TILE_SIZE - 4, 5);
          g.fillStyle(0x475569);
          g.fillRect(tx + 4, ty + TILE_SIZE - 4, TILE_SIZE - 8, 2);

          if (isWarn) {
            const flash = Math.floor(this.elapsed * 16) % 2 === 0;
            g.fillStyle(flash ? 0xffa928 : 0xff456a, 0.85);
            g.fillRect(tx + 5, ty + TILE_SIZE - 7, 4, 3);
            g.fillRect(tx + 14, ty + TILE_SIZE - 7, 4, 3);
            g.fillRect(tx + 23, ty + TILE_SIZE - 7, 4, 3);
          } else if (isActive) {
            // 솟아오른 은색 픽셀 가시 3개
            const spikeH = 16;
            const sy = ty + TILE_SIZE - 4 - spikeH;
            for (const ox of [7, 16, 25]) {
              g.fillStyle(0xcbd5e1);
              g.fillTriangle(tx + ox - 4, ty + TILE_SIZE - 4, tx + ox + 4, ty + TILE_SIZE - 4, tx + ox, sy);
              g.fillStyle(0xffffff);
              g.fillRect(tx + ox - 1, sy + 2, 2, 6);
            }

            // 플레이어 충돌 판정
            if (
              Math.abs(playerX - (tx + TILE_SIZE / 2)) < 16 &&
              playerY + 14 > sy + 2 &&
              playerY - 12 < ty + TILE_SIZE
            ) {
              trapDamage = Math.max(trapDamage, 12);
            }
          }
        }
      }
    }

    // 3. 유물 나침반 / 고대의 눈 방향 표시기
    this.updateCompass(playerX, playerY, state);

    return { trapDamage, unlockedRuin };
  }

  private updateCompass(playerX: number, playerY: number, state: PlayerState): void {
    const cg = this.compassGfx;
    cg.clear();
    const hasCompass =
      state.equippedGear.includes('relic_compass') || state.helmetId === 'ancient_eye';
    if (!hasCompass) return;

    // 가장 가까운 미수집 핵심 유물 유적 탐색 (모두 수집 시 최종 시설 안내)
    let targetX = 0;
    let targetY = 0;
    let targetColor = 0xffd66b;
    let bestDist = Infinity;

    const allCoreDone = CORE_RELIC_IDS.every((id) => state.relics.includes(id));
    for (const r of this.ruins) {
      if (allCoreDone) {
        if (!r.isFacility) continue;
        targetX = r.pedestalTx * TILE_SIZE + 16;
        targetY = r.pedestalTy * TILE_SIZE;
        targetColor = 0x4fd1c5;
        bestDist = Math.hypot(targetX - playerX, targetY - playerY);
        break;
      }
      if (!r.relicId || r.isCoreVault || r.pedestalCollected) continue;
      const rx = r.pedestalTx * TILE_SIZE + 16;
      const ry = r.pedestalTy * TILE_SIZE;
      const d = Math.hypot(rx - playerX, ry - playerY);
      if (d < bestDist) {
        bestDist = d;
        targetX = rx;
        targetY = ry;
        targetColor = RELIC_DEFS[r.relicId].color;
      }
    }

    if (!Number.isFinite(bestDist) || bestDist < 120) return;

    const angle = Math.atan2(targetY - playerY, targetX - playerX);
    const orbit = 38;
    const ax = playerX + Math.cos(angle) * orbit;
    const ay = playerY + Math.sin(angle) * orbit;
    const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 5);

    cg.fillStyle(targetColor, pulse);
    const tipX = ax + Math.cos(angle) * 7;
    const tipY = ay + Math.sin(angle) * 7;
    const leftX = ax + Math.cos(angle + 2.45) * 6;
    const leftY = ay + Math.sin(angle + 2.45) * 6;
    const rightX = ax + Math.cos(angle - 2.45) * 6;
    const rightY = ay + Math.sin(angle - 2.45) * 6;
    cg.fillTriangle(tipX, tipY, leftX, leftY, rightX, rightY);
  }

  destroy(): void {
    this.gfx.destroy();
    this.compassGfx.destroy();
  }
}
