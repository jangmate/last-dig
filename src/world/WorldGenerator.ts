import { createNoise2D } from 'simplex-noise';
import { MAX_DEPTH, CHUNK_SIZE, SURFACE_Y, TARGET_DEPTH, WORLD_HEIGHT, tileYToDepth } from '../config';
import { ITEM_DEFS } from '../data/items';
import { BlockId, type ItemId } from '../types';
import { SeededRandom } from '../utils/prng';
import { WorldState, tileKey, type WorldChunk } from './WorldState';

// 좌우 무제한 청크 기반 6~7구간 절차적 월드 생성기
// - 상자 / 유물 / 유적 / 도박 제단 / 횃불 제거
// - 모든 아이템은 땅속에 매장되어 어둠 속 작은 반짝임으로만 감지

function hashChunkSeed(seed: number, cx: number, cy: number): number {
  let h = (seed ^ Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

const ZONE_LOOT: Record<string, ItemId[]> = {
  easy: [
    'bandage',
    'medkit',
    'padded_boots',
    'climbing_gloves',
    'utility_belt',
    'iron_pickaxe',
    'iron_pickaxe',
    'old_sneakers',
    'pro_miner_hat',
    'dynamite',
    'dynamite',
    'energy_drink',
  ],
  mole_zone: [
    'iron_pickaxe',
    'steel_pickaxe',
    'steel_pickaxe',
    'spring_boots',
    'parachute',
    'parachute',
    'explorer_headlamp',
    'medkit',
    'bandage',
    'dynamite',
    'dynamite',
    'padded_boots',
    'utility_belt',
    'energy_drink',
  ],
  canyon: [
    'gold_pickaxe',
    'double_jump_boots',
    'gravity_boots',
    'deep_helmet',
    'large_dynamite',
    'medkit',
    'parachute',
    'ancient_clock',
  ],
  hard_mine: [
    'diamond_pickaxe',
    'electric_drill',
    'ancient_drill',
    'deep_helmet',
    'ancient_eye',
    'large_dynamite',
    'ancient_clock',
    'overheat_core',
    'golden_mole',
  ],
  lava: [
    'thermal_suit',
    'electric_drill',
    'ancient_drill',
    'ancient_eye',
    'medkit',
    'large_dynamite',
    'ancient_clock',
    'time_freeze',
  ],
  abyss_rush: [
    'ancient_drill',
    'medkit',
    'large_dynamite',
    'ancient_clock',
    'time_freeze',
    'golden_mole',
  ],
  mantle: [
    'diamond_pickaxe',
    'electric_drill',
    'ancient_drill',
    'deep_helmet',
    'ancient_eye',
    'thermal_suit',
    'gravity_boots',
    'double_jump_boots',
    'medkit',
    'large_dynamite',
    'overheat_core',
  ],
  outer_core: [
    'ancient_drill',
    'ancient_eye',
    'thermal_suit',
    'gravity_boots',
    'overheat_core',
    'ancient_battery',
    'medkit',
    'large_dynamite',
    'golden_mole',
  ],
};

function pickZoneItem(rng: SeededRandom, zoneKey: string): ItemId {
  const pool = ZONE_LOOT[zoneKey] ?? ZONE_LOOT.easy;
  return pool[rng.int(0, pool.length - 1)];
}

export function generateWorld(seed: number): WorldState {
  const world = new WorldState(seed);
  const baseRng = new SeededRandom(seed);
  const noiseBase = createNoise2D(() => baseRng.next());
  const noiseTunnel = createNoise2D(() => baseRng.next());
  const noiseOre = createNoise2D(() => baseRng.next());

  const placeHiddenItem = (tx: number, ty: number, itemId: ItemId) => {
    const key = tileKey(tx, ty);
    if (world.hiddenItems.has(key)) return;
    const def = ITEM_DEFS[itemId];
    world.hiddenItems.set(key, {
      tx,
      ty,
      itemId,
      rarity: def.rarity,
      amount: 1,
      revealed: false,
      sourceBlock: 'buried',
    });
  };

  world.chunkGenerator = (cx: number, cy: number): WorldChunk => {
    const tiles = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const variants = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const rng = new SeededRandom(hashChunkSeed(seed, cx, cy));

    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      const ty = cy * CHUNK_SIZE + ly;
      const depth = tileYToDepth(ty);

      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const tx = cx * CHUNK_SIZE + lx;
        const idx = ly * CHUNK_SIZE + lx;
        variants[idx] = rng.int(0, 3);

        // 하늘
        if (ty < SURFACE_Y) {
          tiles[idx] = BlockId.AIR;
          continue;
        }
        // 지표면 잔디
        if (ty === SURFACE_Y) {
          tiles[idx] = BlockId.GRASS;
          continue;
        }
        // 최하단 기반암 (2,014m 이하)
        if (ty >= SURFACE_Y + MAX_DEPTH + 14) {
          tiles[idx] = BlockId.BEDROCK;
          continue;
        }

        const nBase = noiseBase(tx * 0.08, ty * 0.08);
        const nOre = noiseOre(tx * 0.14 + 31.7, ty * 0.14 - 19.3);

        // === 구간 1: 인트로 수직굴 (0 ~ 28m) — 압축된 초반 도입, 동굴 없음 ===
        if (depth < 28) {
          tiles[idx] = depth > 16 && nBase > 0.35 ? BlockId.HARD_DIRT : BlockId.DIRT;
          continue;
        }

        // === 구간 2: 완만 지층 (28 ~ 95m) — 낙하 텀 없음, 빠른 초반 파밍 ===
        if (depth < 95) {
          if (depth < 62) {
            tiles[idx] = nBase > 0.25 ? BlockId.HARD_DIRT : BlockId.DIRT;
          } else {
            tiles[idx] = nBase > 0.15 ? BlockId.STONE : BlockId.HARD_DIRT;
          }
          if (nOre > 0.68) tiles[idx] = BlockId.COAL;
          else if (depth > 55 && nOre < -0.72) tiles[idx] = BlockId.IRON;
          continue;
        }

        // === 초경질 단층 암반판 3개층 (무지성 수직 굴착 하드 게이트 + 좌우 자연 균열 우회로) ===
        const crackX = ((tx % 38) + 38) % 38;
        const isFaultCrack = crackX >= 18 && crackX <= 20;
        if (depth >= 295 && depth <= 298) {
          tiles[idx] = isFaultCrack ? (depth === 296 || depth === 297 ? BlockId.AIR : BlockId.STONE) : BlockId.GRANITE;
          continue;
        }
        if (depth >= 515 && depth <= 519) {
          tiles[idx] = isFaultCrack ? (depth === 517 ? BlockId.AIR : BlockId.STONE) : BlockId.DIAMOND;
          continue;
        }
        if (depth >= 745 && depth <= 749) {
          tiles[idx] = isFaultCrack ? (depth === 747 ? BlockId.AIR : BlockId.STONE) : BlockId.ANCIENT_METAL;
          continue;
        }

        // === 구간 3A: 두더지 굴 (95 ~ 250m) — 높이감 있는 수직 굴 + 하부 무벽 거대 동공 ===
        if (depth < 250) {
          const moleCavX = ((tx % 30) + 30) % 30;
          if (depth >= 175 && depth <= 185 && moleCavX >= 10 && moleCavX <= 20) {
            tiles[idx] = BlockId.AIR;
            continue;
          }
          if (depth >= 216 && depth <= 226 && moleCavX >= 4 && moleCavX <= 15) {
            tiles[idx] = BlockId.AIR;
            continue;
          }
          const shaft = Math.abs(noiseTunnel(tx * 0.085, ty * 0.032));
          const shelf = Math.sin(ty * 0.36 + nBase * 1.3);
          if (shaft < 0.22 && shelf < 0.58) {
            tiles[idx] = BlockId.AIR;
            continue;
          }
          tiles[idx] = nBase > 0.2 ? BlockId.STONE : BlockId.HARD_DIRT;
          if (nOre > 0.66) tiles[idx] = BlockId.IRON;
          else if (nOre < -0.74) tiles[idx] = BlockId.GOLD;
          continue;
        }

        // === 구간 3B: 지하 협곡 (250 ~ 450m) — 무벽 거대 협곡 동공(12~16폭) + 박쥐 ===
        if (depth < 450) {
          const cCavX = ((tx % 34) + 34) % 34;
          if (depth >= 262 && depth <= 275 && cCavX >= 9 && cCavX <= 23) {
            tiles[idx] = BlockId.AIR;
            continue;
          }
          if (depth >= 332 && depth <= 346 && cCavX >= 6 && cCavX <= 20) {
            tiles[idx] = BlockId.AIR;
            continue;
          }
          if (depth >= 398 && depth <= 412 && cCavX >= 14 && cCavX <= 28) {
            tiles[idx] = BlockId.AIR;
            continue;
          }
          const canyon = noiseTunnel(tx * 0.085, ty * 0.032);
          const ledge = noiseBase(tx * 0.11, ty * 0.14);
          if (Math.abs(canyon) < 0.2 && ledge < 0.38) {
            tiles[idx] = BlockId.AIR;
            continue;
          }
          // Lv.1 곡괭이로 갇히지 않도록 협곡 벽면은 STONE 위주 (단층판만 GRANITE)
          tiles[idx] = nBase > 0.35 ? BlockId.GRANITE : BlockId.STONE;
          if (nOre > 0.7) tiles[idx] = BlockId.GOLD;
          else if (nOre < -0.76) tiles[idx] = BlockId.GAS_POCKET;
          continue;
        }

        // === 구간 4: 심층 암반대 (450 ~ 680m) — 단단한 광석 밀집 (좋은 장비 필수!) ===
        if (depth < 680) {
          const smallPocket = noiseTunnel(tx * 0.11, ty * 0.11);
          if (smallPocket > 0.74) {
            tiles[idx] = BlockId.AIR;
            continue;
          }
          if (nOre > 0.42) tiles[idx] = BlockId.DIAMOND;
          else if (nOre < -0.38) tiles[idx] = BlockId.ANCIENT_METAL;
          else if (nBase > 0.0) tiles[idx] = BlockId.GRANITE;
          else tiles[idx] = BlockId.STONE;
          continue;
        }

        // === 구간 5: 용암 지대 (680 ~ 860m) — 넓은 수평 용암 해자(우회 굴 필수!) + 박쥐 ===
        if (depth < 860) {
          const moatX = ((tx % 28) + 28) % 28;
          const isMoatBand1 = depth >= 704 && depth <= 708 && moatX >= 3 && moatX <= 17;
          const isMoatBand2 = depth >= 774 && depth <= 778 && moatX >= 9 && moatX <= 24;
          const isMoatBand3 = depth >= 824 && depth <= 828 && moatX >= 1 && moatX <= 15;
          if (isMoatBand1 || isMoatBand2 || isMoatBand3) {
            const isTopGap = depth === 704 || depth === 705 || depth === 774 || depth === 775 || depth === 824 || depth === 825;
            tiles[idx] = isTopGap ? BlockId.AIR : BlockId.LAVA;
            continue;
          }
          const cav = noiseTunnel(tx * 0.075, ty * 0.085);
          if (cav > 0.22) {
            const poolNoise = Math.sin(tx * 0.22 + ty * 0.18);
            tiles[idx] = cav < 0.36 && poolNoise > 0.25 ? BlockId.LAVA : BlockId.AIR;
            continue;
          }
          tiles[idx] = nOre > 0.55 ? BlockId.ANCIENT_METAL : BlockId.GRANITE;
          if (nOre < -0.72) tiles[idx] = BlockId.GAS_POCKET;
          continue;
        }

        // === 구간 6: 최심층 주파 구간 (860 ~ 1,004m) — 어두운 협로 + 심층 몬스터 ===
        if (depth < 1004) {
          const rush = noiseTunnel(tx * 0.09, ty * 0.065);
          if (Math.abs(rush) < 0.22) {
            tiles[idx] = BlockId.AIR;
          } else {
            tiles[idx] = nBase > 0.15 ? BlockId.ANCIENT_METAL : BlockId.GRANITE;
          }
          continue;
        }

        // === 구간 7 (Act 2): 지구 맨틀 (1,004 ~ 1,550m) ===
        if (depth < 1550) {
          const mCav = noiseTunnel(tx * 0.08, ty * 0.075);
          if (mCav > 0.28) {
            const lavaVein = Math.sin(tx * 0.25 - ty * 0.19);
            tiles[idx] = mCav < 0.4 && lavaVein > 0.35 ? BlockId.LAVA : BlockId.AIR;
            continue;
          }
          if (nOre > 0.52) tiles[idx] = BlockId.DIAMOND;
          else if (nOre < -0.58) tiles[idx] = BlockId.GAS_POCKET;
          else tiles[idx] = nBase > -0.1 ? BlockId.ANCIENT_METAL : BlockId.GRANITE;
          continue;
        }

        // === 구간 8 (Act 2): 외핵 용융대 (1,550 ~ 1,955m) ===
        if (depth < 1955) {
          const oc = noiseTunnel(tx * 0.07, ty * 0.09);
          if (oc > 0.18) {
            const lavaPool = Math.sin(tx * 0.18 + ty * 0.21);
            tiles[idx] = oc < 0.34 && lavaPool > 0.18 ? BlockId.LAVA : BlockId.AIR;
            continue;
          }
          tiles[idx] = nOre > 0.48 ? BlockId.DIAMOND : BlockId.ANCIENT_METAL;
          continue;
        }

        // === 구간 9 (Act 2): 지구의 핵 보스 아레나 공동 (1,955 ~ 2,013m) ===
        const localX = (((tx + 24) % 48) + 48) % 48 - 24;
        const inArenaX = Math.abs(localX) <= 15;
        const inArenaY = depth >= 1962 && depth <= 1998;
        if (inArenaX && inArenaY) {
          // 전투용 좌우 석재 발판
          if (depth === 1984 && Math.abs(localX) >= 5 && Math.abs(localX) <= 10) {
            tiles[idx] = BlockId.ANCIENT_METAL;
          } else if (depth === 1974 && Math.abs(localX) >= 8 && Math.abs(localX) <= 13) {
            tiles[idx] = BlockId.ANCIENT_METAL;
          } else {
            tiles[idx] = BlockId.AIR;
          }
          continue;
        }
        if (depth >= 1999 && depth <= 2002 && inArenaX) {
          tiles[idx] = BlockId.ANCIENT_METAL;
          continue;
        }
        tiles[idx] = BlockId.GRANITE;
      }
    }

    // === 청크 내 매장 아이템 배치 (상자 없이 땅속에 매장 → 어둠 속 작은 반짝임!) ===
    const midDepth = tileYToDepth(cy * CHUNK_SIZE + CHUNK_SIZE / 2);

    // 구간 1: 스폰 바로 아래 (tx=0, depth=20m) 확정 광부 모자 매장
    if (cx === 0 && cy === Math.floor((SURFACE_Y + 20) / CHUNK_SIZE)) {
      const targetTy = SURFACE_Y + 20;
      const ly = targetTy - cy * CHUNK_SIZE;
      if (ly >= 0 && ly < CHUNK_SIZE) {
        const lx = 0; // cx === 0 -> tx === 0
        tiles[ly * CHUNK_SIZE + lx] = BlockId.DIRT;
        placeHiddenItem(0, targetTy, 'old_miner_hat');
      }
    }

    // 구간별 매장 아이템 수 (짧아진 완만 지층 파밍 밀도 보강)
    let itemCount = 0;
    let zoneKey = 'easy';
    if (midDepth >= 26 && midDepth < 95) {
      itemCount = 4;
      zoneKey = 'easy';
    } else if (midDepth >= 95 && midDepth < 250) {
      itemCount = 2;
      zoneKey = 'mole_zone';
    } else if (midDepth >= 250 && midDepth < 450) {
      itemCount = midDepth >= 276 && midDepth <= 296 ? 4 : 2;
      zoneKey = 'canyon';
    } else if (midDepth >= 450 && midDepth < 680) {
      itemCount = midDepth >= 496 && midDepth <= 516 ? 5 : 3;
      zoneKey = 'hard_mine';
    } else if (midDepth >= 680 && midDepth < 860) {
      itemCount = midDepth >= 726 && midDepth <= 746 ? 4 : 2;
      zoneKey = 'lava';
    } else if (midDepth >= 860 && midDepth < TARGET_DEPTH) {
      itemCount = 1;
      zoneKey = 'abyss_rush';
    } else if (midDepth >= 1000 && midDepth < 1550) {
      itemCount = 3;
      zoneKey = 'mantle';
    } else if (midDepth >= 1550 && midDepth < 1955) {
      itemCount = 3;
      zoneKey = 'outer_core';
    }

    for (let i = 0; i < itemCount; i++) {
      const lx = rng.int(1, CHUNK_SIZE - 2);
      const ly = rng.int(1, CHUNK_SIZE - 2);
      const tx = cx * CHUNK_SIZE + lx;
      const ty = cy * CHUNK_SIZE + ly;
      if (ty <= SURFACE_Y + 14 || ty >= SURFACE_Y + 1955) continue;
      const b = tiles[ly * CHUNK_SIZE + lx] as BlockId;
      if (b === BlockId.AIR || b === BlockId.BEDROCK || b === BlockId.LAVA) continue;
      // 완만 지층 초반에서 중앙 바로 위(tx=0)보다 좌우에 자연스럽게 분포
      if (zoneKey === 'easy' && cx === 0 && Math.abs(tx) < 2) continue;
      const itemId = pickZoneItem(rng, zoneKey);
      placeHiddenItem(tx, ty, itemId);
    }

    return { cx, cy, tiles, variants };
  };

  // 스폰 주변 청크 및 초기 태양광 컬럼 예열
  for (let cx = -2; cx <= 2; cx++) {
    for (let cy = 0; cy <= 3; cy++) {
      world.ensureChunk(cx, cy);
    }
  }
  for (let tx = -16; tx <= 16; tx++) {
    world.recomputeSkyColumn(tx);
  }

  // 시작 위치 직상 공간 확보 (지표면 위쪽이 비어 있음을 보장)
  world.setTile(0, SURFACE_Y - 1, BlockId.AIR);
  world.setTile(0, SURFACE_Y - 2, BlockId.AIR);

  return world;
}

export { WORLD_HEIGHT };
