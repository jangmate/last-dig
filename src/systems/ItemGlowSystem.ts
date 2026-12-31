import { RARITY_HEX, RARITY_RANK, TILE_SIZE } from '../config';
import type { WorldState } from '../world/WorldState';

// 완전 암전 속 매장 아이템의 "아주 작은 반짝임" 감지 시스템
// - 멀리서는 아주 미세한 별빛 점(1.5~2.5px)만 깜빡이고
// - 가까워질 때만 희귀도 색상이 은은하고 희미하게 드러남

export class ItemGlowSystem {
  private world: WorldState;
  private gfx: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(scene: Phaser.Scene, world: WorldState) {
    this.world = world;
    this.gfx = scene.add.graphics().setDepth(55).setBlendMode(Phaser.BlendModes.ADD);
  }

  update(dt: number, playerX: number, playerY: number, detectRadius: number): void {
    this.time += dt;
    const g = this.gfx;
    g.clear();

    const ptx = playerX / TILE_SIZE;
    const pty = playerY / TILE_SIZE;
    const maxDist = Math.max(4, detectRadius);

    for (const spot of this.world.hiddenItems.values()) {
      const dist = Math.hypot(spot.tx + 0.5 - ptx, spot.ty + 0.5 - pty);
      if (dist > maxDist) continue;

      const wx = spot.tx * TILE_SIZE + TILE_SIZE / 2;
      const wy = spot.ty * TILE_SIZE + TILE_SIZE / 2;
      const rank = RARITY_RANK[spot.rarity];
      const phase = spot.tx * 1.37 + spot.ty * 2.13;

      // 날카롭게 반짝였다 사라지는 작은 트윙클
      const wave = Math.sin(this.time * (2.1 + rank * 0.35) + phase);
      const twinkle = Math.max(0, wave * wave * wave);

      if (dist >= 2.8) {
        // 멀리 있을 때: 아주 작은 흰색/은은한 반짝임 점만 보임
        const alpha = (0.18 + (1 - dist / maxDist) * 0.35) * (0.35 + twinkle * 0.65);
        g.fillStyle(0xfffbe6, alpha);
        g.fillRect(wx - 1, wy - 1, 2, 2);
        if (twinkle > 0.55) {
          g.fillStyle(0xffffff, alpha * 0.8);
          g.fillRect(wx - 3, wy, 6, 1);
          g.fillRect(wx, wy - 3, 1, 6);
        }
      } else {
        // 가까이 다가갔을 때: 희귀도 색상이 희미하게 표시됨
        const close = 1 - dist / 2.8;
        const color = RARITY_HEX[spot.rarity];
        const alpha = Math.min(0.72, (0.28 + close * 0.4) * (0.65 + twinkle * 0.35));

        g.fillStyle(color, alpha * 0.32);
        g.fillCircle(wx, wy, 6 + close * 5 + rank * 0.8);

        g.fillStyle(color, alpha);
        g.fillRect(wx - 1.5, wy - 1.5, 3, 3);
        const len = 3 + Math.round(twinkle * 3);
        g.fillRect(wx - len, wy, len * 2, 1);
        g.fillRect(wx, wy - len, 1, len * 2);
      }
    }
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
