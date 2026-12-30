import { RARITY_HEX, RARITY_RANK, TILE_SIZE } from '../config';
import type { WorldState } from '../world/WorldState';

// 어둠 속 숨겨진 아이템의 희귀도별 빛 누출 및 맥동 감지 시스템
// 벽 너머의 지형을 밝히지 않고, 벽 틈에서 새어 나오는 미세한 색빛만 제한적으로 표시

export class ItemGlowSystem {
  private world: WorldState;
  private gfx: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(scene: Phaser.Scene, world: WorldState) {
    this.world = world;
    // 조명 레이어(depth 50) 위에 ADD 블렌드로 렌더링
    this.gfx = scene.add.graphics().setDepth(55).setBlendMode(Phaser.BlendModes.ADD);
  }

  update(dt: number, playerX: number, playerY: number, detectRadius: number): void {
    this.time += dt;
    const g = this.gfx;
    g.clear();

    const ptx = playerX / TILE_SIZE;
    const pty = playerY / TILE_SIZE;
    const maxDist = Math.max(1, detectRadius);

    for (const spot of this.world.hiddenItems.values()) {
      const dist = Math.hypot(spot.tx + 0.5 - ptx, spot.ty + 0.5 - pty);
      if (dist > maxDist) continue;

      const closeness = 1 - dist / maxDist; // 0(멀리) ~ 1(바로 앞)
      const rank = RARITY_RANK[spot.rarity];
      const color = RARITY_HEX[spot.rarity];

      // 희귀도가 높을수록 더 또렷한 맥동 리듬
      const pulseSpeed = 1.6 + rank * 0.45;
      const pulse = 0.55 + 0.45 * Math.sin(this.time * pulseSpeed + spot.tx * 0.7 + spot.ty * 1.1);
      const alpha = Math.min(0.95, (0.14 + closeness * 0.58) * pulse * (0.65 + rank * 0.1));

      const wx = spot.tx * TILE_SIZE + TILE_SIZE / 2;
      const wy = spot.ty * TILE_SIZE + TILE_SIZE / 2;

      // 벽 틈 사이로 번지는 제한된 색빛
      const rOuter = 12 + closeness * 16 + rank * 2.5;
      g.fillStyle(color, alpha * 0.35);
      g.fillCircle(wx, wy, rOuter);

      g.fillStyle(color, alpha * 0.65);
      g.fillCircle(wx, wy, rOuter * 0.45);

      // 균열 틈새 선 (정확한 아이콘 대신 빛의 방향만 암시)
      if (rank >= 2) {
        g.fillStyle(color, alpha * 0.9);
        const len = 4 + Math.sin(this.time * 4 + spot.tx) * 2 + rank;
        g.fillRect(wx - len, wy - 1, len * 2, 2);
        g.fillRect(wx - 1, wy - len * 0.7, 2, len * 1.4);
      }

      // 전설/신화/유물 등급 특수 입자 효과
      if (rank >= 4) {
        const orbitR = 9 + Math.sin(this.time * 2.5 + spot.ty) * 3;
        for (let k = 0; k < (rank === 6 ? 4 : 2); k++) {
          const a = this.time * (1.8 + k * 0.25) + k * ((Math.PI * 2) / (rank === 6 ? 4 : 2));
          g.fillStyle(rank === 6 ? 0xfff8c4 : color, alpha * 0.95);
          g.fillRect(wx + Math.cos(a) * orbitR - 1.5, wy + Math.sin(a) * orbitR - 1.5, 3, 3);
        }
      }
    }
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
