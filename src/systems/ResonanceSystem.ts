import { RARITY_HEX, TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from '../config';
import { BALANCE } from '../data/balance';
import { BlockId, type ResonancePing } from '../types';
import type { WorldState } from '../world/WorldState';
import type { AudioSystem } from './AudioSystem';

// 지하 공명 탐지 시스템 (Q키)
// 원형 청록색 진동 파동 + 어둠 속 동굴/광맥/유적/상자/위험/유물 실루엣 2.5초 표시

export class ResonanceSystem {
  private world: WorldState;
  private audio: AudioSystem;
  private gfx: Phaser.GameObjects.Graphics;

  private active = false;
  private originX = 0;
  private originY = 0;
  private maxRadiusTiles = 12;
  private waveElapsed = 0;
  private totalTime = 0;
  private pings: ResonancePing[] = [];

  constructor(scene: Phaser.Scene, world: WorldState, audio: AudioSystem) {
    this.world = world;
    this.audio = audio;
    this.gfx = scene.add.graphics().setDepth(56).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** 공명 파동 발동 */
  trigger(playerX: number, playerY: number, radiusTiles: number): void {
    this.active = true;
    this.originX = playerX;
    this.originY = playerY;
    this.maxRadiusTiles = radiusTiles;
    this.waveElapsed = 0;
    this.totalTime = 0;
    this.pings = [];

    this.audio.playResonance();

    // 주변 탐지 대상 스캔 (지역 윈도우만 검사)
    const cx = Math.floor(playerX / TILE_SIZE);
    const cy = Math.floor(playerY / TILE_SIZE);
    const r = Math.ceil(radiusTiles);

    for (let ty = Math.max(0, cy - r); ty <= Math.min(WORLD_HEIGHT - 1, cy + r); ty++) {
      for (let tx = Math.max(0, cx - r); tx <= Math.min(WORLD_WIDTH - 1, cx + r); tx++) {
        const dist = Math.hypot(tx + 0.5 - playerX / TILE_SIZE, ty + 0.5 - playerY / TILE_SIZE);
        if (dist > radiusTiles) continue;

        const block = this.world.getTile(tx, ty);
        const hidden = this.world.hiddenItems.get(this.world.toIndex(tx, ty));

        if (hidden) {
          this.pings.push({
            tx,
            ty,
            kind: hidden.sourceBlock === 'relic' ? 'relic' : hidden.sourceBlock === 'chest' ? 'chest' : 'item',
            color: RARITY_HEX[hidden.rarity],
            distance: dist,
            discoveredAt: (dist / radiusTiles) * BALANCE.resonance.waveDuration,
          });
          continue;
        }

        if (block === BlockId.LAVA) {
          this.pings.push({
            tx,
            ty,
            kind: 'hazard',
            color: 0xff456a,
            distance: dist,
            discoveredAt: (dist / radiusTiles) * BALANCE.resonance.waveDuration,
          });
        } else if (block === BlockId.RUIN_BRICK || block === BlockId.RUIN_GLYPH || block === BlockId.ANCIENT_METAL) {
          if ((tx + ty) % 2 === 0) {
            this.pings.push({
              tx,
              ty,
              kind: 'ruin',
              color: 0xffd66b,
              distance: dist,
              discoveredAt: (dist / radiusTiles) * BALANCE.resonance.waveDuration,
            });
          }
        } else if (
          block === BlockId.GOLD ||
          block === BlockId.DIAMOND ||
          block === BlockId.IRON ||
          block === BlockId.GLOW_CRYSTAL
        ) {
          this.pings.push({
            tx,
            ty,
            kind: 'ore',
            color:
              block === BlockId.GOLD
                ? 0xffd66b
                : block === BlockId.DIAMOND
                  ? 0x38e4ff
                  : block === BlockId.GLOW_CRYSTAL
                    ? 0x38bdf8
                    : 0xcbd5e1,
            distance: dist,
            discoveredAt: (dist / radiusTiles) * BALANCE.resonance.waveDuration,
          });
        } else if (block === BlockId.AIR) {
          // 고체 벽과 인접한 동굴 윤곽만 표시 (시각 노이즈 방지)
          const edge =
            this.world.isSolid(tx + 1, ty) ||
            this.world.isSolid(tx - 1, ty) ||
            this.world.isSolid(tx, ty + 1) ||
            this.world.isSolid(tx, ty - 1);
          if (edge && this.world.isOpaque(tx, ty - 1) === false && dist > 2.2) {
            this.pings.push({
              tx,
              ty,
              kind: 'cave',
              color: 0x38bdf8,
              distance: dist,
              discoveredAt: (dist / radiusTiles) * BALANCE.resonance.waveDuration,
            });
          }
        }
      }
    }
  }

  update(dt: number): void {
    const g = this.gfx;
    g.clear();
    if (!this.active) return;

    this.waveElapsed += dt;
    this.totalTime += dt;

    const waveDur = BALANCE.resonance.waveDuration;
    const totalDur = waveDur + BALANCE.resonance.revealDuration;
    if (this.totalTime >= totalDur) {
      this.active = false;
      this.pings = [];
      return;
    }

    // 확산 원형 파동 링
    if (this.waveElapsed < waveDur) {
      const p = this.waveElapsed / waveDur;
      const eased = 1 - Math.pow(1 - p, 2);
      const radiusPx = eased * this.maxRadiusTiles * TILE_SIZE;
      const ringAlpha = (1 - p) * 0.9;

      g.lineStyle(4, 0x38bdf8, ringAlpha * 0.5);
      g.strokeCircle(this.originX, this.originY, radiusPx);
      g.lineStyle(2, 0xcffafe, ringAlpha);
      g.strokeCircle(this.originX, this.originY, radiusPx);
    }

    // 파동이 도달한 위치의 잔상 실루엣
    for (const ping of this.pings) {
      if (this.totalTime < ping.discoveredAt) continue;
      const age = this.totalTime - ping.discoveredAt;
      const fade = Math.max(0, 1 - age / BALANCE.resonance.revealDuration);
      if (fade <= 0) continue;

      const x = ping.tx * TILE_SIZE;
      const y = ping.ty * TILE_SIZE;

      if (ping.kind === 'cave') {
        g.lineStyle(1, ping.color, fade * 0.45);
        g.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      } else if (ping.kind === 'ore') {
        g.lineStyle(2, ping.color, fade * 0.72);
        g.strokeRect(x + 5, y + 5, TILE_SIZE - 10, TILE_SIZE - 10);
      } else if (ping.kind === 'ruin') {
        g.lineStyle(2, ping.color, fade * 0.65);
        g.strokeRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      } else if (ping.kind === 'hazard') {
        g.fillStyle(ping.color, fade * 0.4);
        g.fillRect(x + 4, y + 8, TILE_SIZE - 8, TILE_SIZE - 12);
        g.lineStyle(2, ping.color, fade * 0.85);
        g.strokeRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      } else if (ping.kind === 'chest' || ping.kind === 'item' || ping.kind === 'relic') {
        const pulse = 0.7 + 0.3 * Math.sin(this.totalTime * 10 + ping.tx);
        g.lineStyle(ping.kind === 'relic' ? 3 : 2, ping.color, fade * pulse);
        g.strokeCircle(x + TILE_SIZE / 2, y + TILE_SIZE / 2, ping.kind === 'relic' ? 14 : 11);
        g.fillStyle(ping.color, fade * 0.32 * pulse);
        g.fillCircle(x + TILE_SIZE / 2, y + TILE_SIZE / 2, 6);
      }
    }
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
