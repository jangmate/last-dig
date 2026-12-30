import { createNoise2D } from 'simplex-noise';
import { SURFACE_Y, WORLD_HEIGHT, WORLD_WIDTH, tileYToDepth } from '../config';
import { getLayerByDepth } from '../data/layers';
import { BlockId } from '../types';
import { SeededRandom } from '../utils/prng';
import { generateCaves } from './CaveGenerator';
import { generateOresAndLoot } from './OreGenerator';
import { generateRuinsAndFacility } from './RuinGenerator';
import { WorldState } from './WorldState';

// 전체 지하 월드 생성 오케스트레이터

export function generateWorld(seed: number): WorldState {
  const world = new WorldState(seed);
  const rng = new SeededRandom(seed);
  const strataNoise = createNoise2D(() => rng.next());

  // 1. 하늘 및 기본 지층 채우기
  for (let ty = 0; ty < WORLD_HEIGHT; ty++) {
    for (let tx = 0; tx < WORLD_WIDTH; tx++) {
      // 하늘
      if (ty < SURFACE_Y) {
        world.setTile(tx, ty, BlockId.AIR, 0);
        continue;
      }

      // 좌우 경계 기반암 & 최하단 기반암
      if (tx === 0 || tx === WORLD_WIDTH - 1 || ty >= WORLD_HEIGHT - 4) {
        world.setTile(tx, ty, BlockId.BEDROCK, rng.int(0, 3));
        continue;
      }

      const depth = tileYToDepth(ty);
      if (depth === 0) {
        world.setTile(tx, ty, BlockId.GRASS, rng.int(0, 3));
        continue;
      }
      if (depth <= 5) {
        world.setTile(tx, ty, rng.chance(0.14) ? BlockId.SAND : BlockId.DIRT, rng.int(0, 3));
        continue;
      }

      const layer = getLayerByDepth(depth);
      const n = strataNoise(tx * 0.12, ty * 0.12);
      const block = n > 0.25 ? layer.altBlock : layer.baseBlock;
      world.setTile(tx, ty, block, rng.int(0, 3));
    }
  }

  // 2. 자연 동굴 및 수직 통로
  generateCaves(world, rng);

  // 3. 광맥, 보물상자, 숨겨진 아이템
  generateOresAndLoot(world, rng);

  // 4. 고대 유적(핵심 유물 3), 히든 코어 금고, 1,000m 최종 생존 시설
  generateRuinsAndFacility(world, rng);

  // 5. 지표면 직하 플레이어 스폰 안전 보장
  const sp = world.getSpawnTile();
  for (let dx = -2; dx <= 2; dx++) {
    world.setTile(sp.tx + dx, SURFACE_Y, BlockId.GRASS, 0);
    world.setTile(sp.tx + dx, SURFACE_Y + 1, BlockId.DIRT, 0);
    world.setTile(sp.tx + dx, SURFACE_Y - 1, BlockId.AIR);
  }

  // 6. 태양광 컬럼 캐시 계산
  world.recomputeAllSkyColumns();

  return world;
}
