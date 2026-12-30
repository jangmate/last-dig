import { SURFACE_Y, WORLD_HEIGHT, WORLD_WIDTH } from '../config';
import { BALANCE } from '../data/balance';
import type { WorldState } from '../world/WorldState';

// 태양광 유입 계산 시스템 (화면 주변 영역만 지역 BFS 전파)

export class SunlightSystem {
  private world: WorldState;

  constructor(world: WorldState) {
    this.world = world;
  }

  /**
   * [startX..endX, startY..endY] 영역의 태양광 강도(0..1) 배열 반환
   * 반환 배열 크기 = (endX - startX + 1) * (endY - startY + 1)
   */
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

    // 1. 하늘과 직접 연결된 빈 공간 및 수직 갱도 시드 주입
    for (let ly = 0; ly < height; ly++) {
      const ty = startY + ly;
      if (ty < 0 || ty >= WORLD_HEIGHT) continue;
      for (let lx = 0; lx < width; lx++) {
        const tx = startX + lx;
        if (tx < 0 || tx >= WORLD_WIDTH) continue;

        const skyY = this.world.surfaceSkyY[tx];
        let sun = 0;
        if (ty < skyY) {
          if (ty < SURFACE_Y) {
            sun = 1.0;
          } else {
            const shaftDepth = ty - SURFACE_Y;
            sun = Math.max(0, 1.0 - shaftDepth / maxDepth);
          }
        } else if (ty === skyY && ty <= SURFACE_Y + maxDepth) {
          // 햇빛이 직접 닿는 표면 블록도 밝게 표시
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

    // 2. 옆 굴/동굴로 번지는 태양광 (빠르게 감쇠)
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
        const falloff = dy === 0 ? 0.28 : 0.2;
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
