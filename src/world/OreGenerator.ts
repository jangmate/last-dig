import { RARITY_HEX, SURFACE_Y, WORLD_HEIGHT, WORLD_WIDTH, tileYToDepth } from '../config';
import { ITEM_DEFS } from '../data/items';
import { BlockId, type ItemId, type Rarity } from '../types';
import { SeededRandom } from '../utils/prng';
import type { WorldState } from './WorldState';

// 광맥, 보물상자 및 어둠 속 희귀 아이템(빛 감지 대상) 생성기

interface WeightedLoot {
  id: ItemId;
  weight: number;
  minDepth: number;
  maxDepth: number;
}

const BURIED_LOOT_TABLE: WeightedLoot[] = [
  // 광부 모자 (깊이별 자연스러운 성장 유도)
  { id: 'old_miner_hat', weight: 10, minDepth: 15, maxDepth: 140 },
  { id: 'pro_miner_hat', weight: 8, minDepth: 120, maxDepth: 360 },
  { id: 'explorer_headlamp', weight: 7, minDepth: 280, maxDepth: 580 },
  { id: 'deep_helmet', weight: 6, minDepth: 480, maxDepth: 780 },
  { id: 'ancient_eye', weight: 4, minDepth: 700, maxDepth: 960 },
  // 곡괭이 / 드릴
  { id: 'iron_pickaxe', weight: 10, minDepth: 20, maxDepth: 180 },
  { id: 'steel_pickaxe', weight: 9, minDepth: 140, maxDepth: 380 },
  { id: 'gold_pickaxe', weight: 7, minDepth: 290, maxDepth: 560 },
  { id: 'diamond_pickaxe', weight: 6, minDepth: 460, maxDepth: 760 },
  { id: 'electric_drill', weight: 5, minDepth: 620, maxDepth: 920 },
  { id: 'ancient_drill', weight: 3, minDepth: 760, maxDepth: 980 },
  // 이동 장비
  { id: 'old_sneakers', weight: 7, minDepth: 20, maxDepth: 280 },
  { id: 'spring_boots', weight: 6, minDepth: 80, maxDepth: 420 },
  { id: 'double_jump_boots', weight: 5, minDepth: 200, maxDepth: 720 },
  { id: 'climbing_gloves', weight: 6, minDepth: 60, maxDepth: 420 },
  { id: 'parachute', weight: 6, minDepth: 40, maxDepth: 520 },
  { id: 'gravity_boots', weight: 4, minDepth: 420, maxDepth: 920 },
  // 탐험 & 특수 아이템
  { id: 'mineral_detector', weight: 5, minDepth: 90, maxDepth: 520 },
  { id: 'resonance_amplifier', weight: 4, minDepth: 220, maxDepth: 760 },
  { id: 'relic_compass', weight: 4, minDepth: 180, maxDepth: 650 },
  { id: 'thermal_suit', weight: 5, minDepth: 460, maxDepth: 820 },
  { id: 'ancient_battery', weight: 4, minDepth: 400, maxDepth: 900 },
  { id: 'lucky_coin', weight: 5, minDepth: 80, maxDepth: 650 },
  { id: 'crack_lens', weight: 4, minDepth: 200, maxDepth: 800 },
  { id: 'overheat_core', weight: 6, minDepth: 110, maxDepth: 850 },
  { id: 'golden_mole', weight: 4, minDepth: 160, maxDepth: 920 },
  { id: 'crust_heart', weight: 3, minDepth: 520, maxDepth: 960 },
  // 소비 아이템
  { id: 'medkit', weight: 14, minDepth: 10, maxDepth: 960 },
  { id: 'energy_drink', weight: 12, minDepth: 15, maxDepth: 960 },
  { id: 'dynamite', weight: 14, minDepth: 15, maxDepth: 960 },
  { id: 'large_dynamite', weight: 8, minDepth: 180, maxDepth: 960 },
  { id: 'torch', weight: 10, minDepth: 10, maxDepth: 700 },
  { id: 'flare', weight: 8, minDepth: 100, maxDepth: 900 },
  { id: 'ancient_clock', weight: 6, minDepth: 220, maxDepth: 950 },
  { id: 'time_freeze', weight: 3, minDepth: 480, maxDepth: 960 },
];

export function rollLootItem(rng: SeededRandom, depth: number, luckBonus = 0): ItemId {
  const candidates = BURIED_LOOT_TABLE.filter((e) => depth >= e.minDepth && depth <= e.maxDepth);
  if (candidates.length === 0) return 'medkit';

  let total = 0;
  const weights = candidates.map((c) => {
    const rar = ITEM_DEFS[c.id].rarity;
    const isHigh = rar === 'epic' || rar === 'legendary' || rar === 'mythic';
    const w = c.weight * (isHigh ? 1 + luckBonus * 1.4 : 1);
    total += w;
    return w;
  });

  let roll = rng.next() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i].id;
  }
  return candidates[0].id;
}

function paintVein(
  world: WorldState,
  rng: SeededRandom,
  cx: number,
  cy: number,
  blockId: BlockId,
  size: number
): void {
  let x = cx;
  let y = cy;
  for (let i = 0; i < size; i++) {
    if (x >= 2 && x < WORLD_WIDTH - 2 && y >= SURFACE_Y + 4 && y < WORLD_HEIGHT - 16) {
      const cur = world.getTile(x, y);
      if (cur !== BlockId.AIR && cur !== BlockId.BEDROCK && cur !== BlockId.LAVA) {
        world.setTile(x, y, blockId, rng.int(0, 3));
      }
    }
    x += rng.int(-1, 1);
    y += rng.int(-1, 1);
  }
}

export function generateOresAndLoot(world: WorldState, rng: SeededRandom): void {
  // 1. 광맥 배치
  for (let ty = SURFACE_Y + 5; ty < WORLD_HEIGHT - 18; ty++) {
    const depth = tileYToDepth(ty);

    if (depth >= 12 && depth <= 350 && rng.chance(0.28)) {
      paintVein(world, rng, rng.int(3, WORLD_WIDTH - 4), ty, BlockId.COAL, rng.int(3, 6));
    }
    if (depth >= 40 && depth <= 600 && rng.chance(0.24)) {
      paintVein(world, rng, rng.int(3, WORLD_WIDTH - 4), ty, BlockId.IRON, rng.int(3, 5));
    }
    if (depth >= 180 && depth <= 880 && rng.chance(0.18)) {
      paintVein(world, rng, rng.int(3, WORLD_WIDTH - 4), ty, BlockId.GOLD, rng.int(2, 4));
    }
    if (depth >= 420 && depth <= 980 && rng.chance(0.12)) {
      paintVein(world, rng, rng.int(3, WORLD_WIDTH - 4), ty, BlockId.DIAMOND, rng.int(2, 3));
    }
    if (depth >= 480 && depth <= 730 && rng.chance(0.26)) {
      paintVein(world, rng, rng.int(3, WORLD_WIDTH - 4), ty, BlockId.GLOW_CRYSTAL, rng.int(2, 5));
    }
  }

  // 2. 3막 페이싱 확정 보상 (암울한 초반 → 모험 장비 발견 → 첫 단층 낙하 대비!)
  const guaranteedSpots: { tx: number; depth: number; itemId: ItemId }[] = [
    { tx: Math.floor(WORLD_WIDTH / 2) + rng.int(-4, -2), depth: 12, itemId: 'old_miner_hat' },
    { tx: Math.floor(WORLD_WIDTH / 2) + rng.int(2, 5), depth: 18, itemId: 'iron_pickaxe' },
    { tx: Math.floor(WORLD_WIDTH / 2) + rng.int(-5, 5), depth: 34, itemId: 'old_sneakers' },
    { tx: Math.floor(WORLD_WIDTH / 2) + rng.int(-6, 6), depth: 46, itemId: 'climbing_gloves' },
    // 첫 거대 단층(62~75m) 직후 생존 보상: 낙하산 & 이단 점프
    { tx: Math.floor(WORLD_WIDTH / 2) + rng.int(-6, 6), depth: 86, itemId: 'parachute' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 135, itemId: 'pro_miner_hat' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 145, itemId: 'double_jump_boots' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 155, itemId: 'overheat_core' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 175, itemId: 'steel_pickaxe' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 310, itemId: 'explorer_headlamp' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 360, itemId: 'gold_pickaxe' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 510, itemId: 'deep_helmet' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 560, itemId: 'diamond_pickaxe' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 730, itemId: 'ancient_eye' },
    { tx: rng.int(12, WORLD_WIDTH - 12), depth: 790, itemId: 'ancient_drill' },
  ];

  for (const g of guaranteedSpots) {
    const ty = SURFACE_Y + g.depth;
    if (!world.isSolid(g.tx, ty)) {
      world.setTile(g.tx, ty, BlockId.HARD_DIRT, rng.int(0, 3));
    }
    const def = ITEM_DEFS[g.itemId];
    world.hiddenItems.set(world.toIndex(g.tx, ty), {
      tx: g.tx,
      ty,
      itemId: g.itemId,
      rarity: def.rarity,
      amount: 1,
      revealed: false,
      sourceBlock: 'buried',
    });
  }

  // 3. 랜덤 매장 아이템 70개 (벽 너머에서 색상 맥동으로 발견!)
  for (let i = 0; i < 70; i++) {
    const depth = rng.int(18, 955);
    const ty = SURFACE_Y + depth;
    const tx = rng.int(3, WORLD_WIDTH - 4);
    const idx = world.toIndex(tx, ty);
    if (world.hiddenItems.has(idx) || !world.isSolid(tx, ty)) continue;
    const itemId = rollLootItem(rng, depth, 0);
    const def = ITEM_DEFS[itemId];
    world.hiddenItems.set(idx, {
      tx,
      ty,
      itemId,
      rarity: def.rarity,
      amount: 1,
      revealed: false,
      sourceBlock: 'buried',
    });
  }

  // 4. 동굴 보물상자 28개
  let chestsPlaced = 0;
  let attempts = 0;
  while (chestsPlaced < 28 && attempts < 900) {
    attempts++;
    const depth = rng.int(25, 940);
    const ty = SURFACE_Y + depth;
    const tx = rng.int(4, WORLD_WIDTH - 5);
    if (world.getTile(tx, ty) === BlockId.AIR && world.isSolid(tx, ty + 1)) {
      const idx = world.toIndex(tx, ty);
      if (world.hiddenItems.has(idx)) continue;
      world.setTile(tx, ty, BlockId.CHEST, 0);
      const itemId = rollLootItem(rng, depth, 0.3);
      const rarity: Rarity = ITEM_DEFS[itemId].rarity;
      world.hiddenItems.set(idx, {
        tx,
        ty,
        itemId,
        rarity,
        amount: 1,
        revealed: false,
        sourceBlock: 'chest',
      });
      chestsPlaced++;
    }
  }

  // 5. 불안정 가스 암석 클러스터 38개 (건드리면 0.85초 후 5×5 연쇄 폭발!)
  for (let i = 0; i < 38; i++) {
    const depth = rng.int(70, 890);
    const ty = SURFACE_Y + depth;
    const tx = rng.int(4, WORLD_WIDTH - 5);
    const size = rng.int(1, 3);
    paintVein(world, rng, tx, ty, BlockId.GAS_POCKET, size);
  }

  // 디버그/색상 참조 유지용
  void RARITY_HEX;
}
