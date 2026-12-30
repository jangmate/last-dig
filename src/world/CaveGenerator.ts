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
  // 첫 번째 필수 거대 단층(62~75m)을 침범하지 않도록 82m 아래부터 생성
  const shaftCount = 7;
  for (let i = 0; i < shaftCount; i++) {
    let cx = rng.int(8, WORLD_WIDTH - 8);
    let cy = rng.int(SURFACE_Y + 82, SURFACE_Y + 210);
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

  // ★ 필연적 낙하 피해 구간: 거대 지하 단층 (Abyssal Faults)
  // 1) 62~75m (13블록 낙차): 60~61m의 얇은 지각을 뚫고 내려오면 누구든 한 번은 경험하는 첫 단층!
  carveAbyssalChasm(world, rng, 62, 13, false, BlockId.HARD_DIRT, BlockId.STONE);

  // 2) 심층 전략 단층 3곳 (벽 슬라이드 / 계단 굴착 / 낙하산·이단점프 관리 강조)
  carveAbyssalChasm(world, rng, 245, 15, true, BlockId.STONE, BlockId.STONE);
  carveAbyssalChasm(world, rng, 515, 18, true, BlockId.GRANITE, BlockId.GRANITE);
  carveAbyssalChasm(world, rng, 735, 17, true, BlockId.GRANITE, BlockId.GRANITE);
}

/**
 * 맵 전체 폭을 가로지르는 지하 단층 공동 생성
 * - 얇은 천장 지각(2타일)과 단단한 바닥(2타일)을 보장해 어느 경로로 파도 낙하 위험을 체감
 */
function carveAbyssalChasm(
  world: WorldState,
  rng: SeededRandom,
  startDepth: number,
  dropHeight: number,
  withLedges: boolean,
  ceilBlock: BlockId,
  floorBlock: BlockId
): void {
  const topY = SURFACE_Y + startDepth;
  const botY = topY + dropHeight;

  // 천장 지각 2줄 보장 (얇게 뚫리기 직전 긴장감 조성)
  for (let ty = topY - 2; ty < topY; ty++) {
    for (let tx = 1; tx < WORLD_WIDTH - 1; tx++) {
      world.setTile(tx, ty, ceilBlock, rng.int(0, 3));
    }
  }

  // 단층 공동 비우기
  for (let ty = topY; ty < botY; ty++) {
    for (let tx = 2; tx < WORLD_WIDTH - 2; tx++) {
      world.setTile(tx, ty, BlockId.AIR);
    }
  }

  // 바닥 2줄 보장 (떨어지면 반드시 착지 충격 발생)
  for (let ty = botY; ty <= botY + 1; ty++) {
    for (let tx = 1; tx < WORLD_WIDTH - 1; tx++) {
      if (world.getTile(tx, ty) === BlockId.AIR || world.getTile(tx, ty) === BlockId.LAVA) {
        world.setTile(tx, ty, floorBlock, rng.int(0, 3));
      }
    }
  }

  // 첫 단층(62m): 양쪽 끝에만 작은 돌 턱(발판 아님), 가운데는 완전 개방해 확실한 추락 체험
  if (!withLedges) {
    for (const tx of [3, 4, WORLD_WIDTH - 4, WORLD_WIDTH - 5]) {
      world.setTile(tx, topY + rng.int(4, 7), BlockId.STONE, rng.int(0, 3));
    }
    // 천장 아래 작은 고드름 같은 흙/돌 돌출부 (시각적 깊이감)
    for (let tx = 6; tx < WORLD_WIDTH - 6; tx += rng.int(6, 10)) {
      world.setTile(tx, topY, ceilBlock, rng.int(0, 3));
    }
    return;
  }

  // 심층 단층: 드문드문 어긋난 암석 선반을 두어 벽 슬라이드·이단점프·계단 굴착 전략 유도
  for (let tx = 8; tx < WORLD_WIDTH - 8; tx += rng.int(10, 14)) {
    const ly = topY + rng.int(5, dropHeight - 4);
    const lw = rng.int(2, 3);
    for (let dx = 0; dx < lw; dx++) {
      world.setTile(tx + dx, ly, floorBlock, rng.int(0, 3));
    }
  }
}
