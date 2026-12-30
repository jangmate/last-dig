import { createNoise2D } from 'simplex-noise';
import { SURFACE_Y, WORLD_HEIGHT, WORLD_WIDTH, tileYToDepth } from '../config';
import { getLayerByDepth } from '../data/layers';
import { BlockId } from '../types';
import { SeededRandom } from '../utils/prng';
import type { WorldState } from './WorldState';

// Simplex Noise 기반 자연 동굴, 수직 통로, 지하 용암 웅덩이 생성기

export function generateCaves(world: WorldState, rng: SeededRandom): void {
  const noiseLarge = createNoise2D(() => rng.next());
  const noiseTunnel = createNoise2D(() => rng.next());
  const noisePool = createNoise2D(() => rng.next());

  for (let ty = SURFACE_Y + 4; ty < WORLD_HEIGHT - 16; ty++) {
    const depth = tileYToDepth(ty);
    const layer = getLayerByDepth(depth);

    for (let tx = 2; tx < WORLD_WIDTH - 2; tx++) {
      const n1 = Math.abs(noiseLarge(tx * 0.085, ty * 0.065));
      const n2 = Math.abs(noiseTunnel(tx * 0.14 + 41, ty * 0.09 + 19));
      const isCave =
        n1 > layer.caveThreshold + 0.08 || (n2 < 0.085 && depth > 18 && depth < 960);

      if (isCave) {
        world.setTile(tx, ty, BlockId.AIR);

        // 심해 동굴: 발광 버섯 및 수정 장식
        if (layer.id === 'deep_cave' && rng.chance(0.025)) {
          if (world.isSolid(tx, ty + 1)) {
            world.setTile(tx, ty, BlockId.GLOW_MUSHROOM, rng.int(0, 3));
          }
        }
      }
    }

    // 용암 지층: 일부 동굴 바닥에 용암 웅덩이 (지나치게 넓지 않게 제한)
    if (layer.id === 'lava' && depth < 895) {
      for (let tx = 3; tx < WORLD_WIDTH - 3; tx++) {
        if (world.getTile(tx, ty) !== BlockId.AIR) continue;
        const p = noisePool(tx * 0.11, ty * 0.18);
        if (p > 0.56 && world.isSolid(tx, ty + 1)) {
          // 웅덩이 아래쪽 1칸에만 용암 배치
          world.setTile(tx, ty, BlockId.LAVA, rng.int(0, 3));
        }
      }
    }
  }

  // 플레이어가 처음 파고 내려갈 때 쾌적한 자연 수직 틈 몇 개 생성 (단순 직선 클리어는 아님)
  const shaftCount = 7;
  for (let i = 0; i < shaftCount; i++) {
    let cx = rng.int(8, WORLD_WIDTH - 8);
    let cy = rng.int(SURFACE_Y + 12, SURFACE_Y + 180);
    const len = rng.int(18, 42);
    for (let s = 0; s < len && cy < WORLD_HEIGHT - 25; s++) {
      const w = rng.int(1, 2);
      for (let dx = -w; dx <= w; dx++) {
        const tx = Math.max(2, Math.min(WORLD_WIDTH - 3, cx + dx));
        if (world.getTile(tx, cy) !== BlockId.BEDROCK) {
          world.setTile(tx, cy, BlockId.AIR);
        }
      }
      cy += 1;
      if (rng.chance(0.38)) cx += rng.chance(0.5) ? 1 : -1;
      cx = Math.max(4, Math.min(WORLD_WIDTH - 5, cx));
    }
  }
}
