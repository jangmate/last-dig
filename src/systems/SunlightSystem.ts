import { SURFACE_Y, WORLD_HEIGHT } from '../config';
import { BALANCE } from '../data/balance';
import type { WorldState } from '../world/WorldState';

// 태양광 유입 계산 시스템 (좌우 무제한, 화면 주변 영역만 지역 BFS 전파)

export class SunlightSystem {
  private world: WorldState;

  constructor(world: WorldState) {
    this.world = world;
  }

  computeWindow(
    startX: number,
    startY: number,
    width: number,
    height: number
  ): Float32Array {
    const out = new Float32Array(width * height);
    const maxDepth = BALANCE.lighting.sunlightMaxDepth;
    const queueX: number[] = [];
    const queueY: number[] = [];
    const queueL: number[] = [];

    for (let ly = 0; ly < height; ly++) {
      const ty = startY + ly;
      if (ty < 0 || ty >= WORLD_HEIGHT) continue;
      for (let lx = 0; lx < width; lx++) {
        const tx = startX + lx;
        const skyY = this.world.getSkyY(tx);
        let sun = 0;
        if (ty < skyY) {
          if (ty < SURFACE_Y) {
            sun = 1.0;
          } else {
            const shaftDepth = ty - SURFACE_Y;
            sun = Math.max(0, 1.0 - shaftDepth / maxDepth);
          }
        } else if (ty === skyY && ty <= SURFACE_Y + maxDepth) {
          const shaftDepth = Math.max(0, ty - SURFACE_Y);
          sun = Math.max(0.18, 1.0 - shaftDepth / maxDepth);
        }

        if (sun > 0) {
          const idx = ly * width + lx;
          out[idx] = sun;
          if (!this.world.isOpaque(tx, ty)) {
            queueX.push(lx);
            queueY.push(ly);
            queueL.push(sun);
          }
        }
      }
    }

    let head = 0;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (head < queueX.length) {
      const cx = queueX[head];
      const cy = queueY[head];
      const cl = queueL[head];
      head++;

      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const tx = startX + nx;
        const ty = startY + ny;
        const falloff = dy === 0 ? 0.3 : 0.22;
        const nl = cl - falloff;
        if (nl <= 0.04) continue;
        const nIdx = ny * width + nx;
        if (nl > out[nIdx]) {
          out[nIdx] = nl;
          if (!this.world.isOpaque(tx, ty)) {
            queueX.push(nx);
            queueY.push(ny);
            queueL.push(nl);
          }
        }
      }
    }

    return out;
  }
}
