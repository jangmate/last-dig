import { RARITY_RANK } from '../config';
import type { AffixId, GearSlot, ItemId, PlayerState, Rarity, RolledGearItem } from '../types';
import type { SeededRandom } from '../utils/prng';
import { HELMET_DEFS, PICKAXE_DEFS } from './equipment';
import { ITEM_DEFS } from './items';

// 디아블로식 RPG 6슬롯 & 게임체인징 랜덤 접두사(Affix) 데이터

export const GEAR_SLOT_ORDER: GearSlot[] = [
  'pickaxe',
  'helmet',
  'boots',
  'gloves',
  'belt',
  'charm',
];

export const GEAR_SLOT_LABELS: Record<GearSlot, string> = {
  pickaxe: '굴착기',
  helmet: '광부 모자',
  boots: '신발',
  gloves: '장갑',
  belt: '벨트',
  charm: '특수 장신구',
};

export interface AffixDef {
  id: AffixId;
  prefix: string;
  shortDesc: string;
  color: string;
}

export const AFFIX_DEFS: Record<AffixId, AffixDef> = {
  explosive: {
    id: 'explosive',
    prefix: '폭렬의',
    shortDesc: '10블록마다 3×3 자동 폭파',
    color: '#ff8c32',
  },
  meteor: {
    id: 'meteor',
    prefix: '운석의',
    shortDesc: '낙하 피해 0 + 5블록↑ 착지 시 3×3 지면 분쇄',
    color: '#ffd66b',
  },
  vampiric: {
    id: 'vampiric',
    prefix: '흡혈의',
    shortDesc: '몬스터 처치·보스 타격 시 HP +12 & 시간 +4초',
    color: '#ff456a',
  },
  haste: {
    id: 'haste',
    prefix: '가속의',
    shortDesc: '채굴 속도 +28% · 이동 속도 +16%',
    color: '#38bdf8',
  },
  clairvoyant: {
    id: 'clairvoyant',
    prefix: '투시의',
    shortDesc: '시야 +3블록 · 아이템 감지 +5블록',
    color: '#7ef9ff',
  },
  berserk: {
    id: 'berserk',
    prefix: '광전사',
    shortDesc: 'HP 40 이하 시 채굴·이동 속도 ×1.75',
    color: '#ef4444',
  },
  feather: {
    id: 'feather',
    prefix: '깃털',
    shortDesc: '낙하 피해 -65% · 점프력 +18%',
    color: '#4ade80',
  },
  frenzy: {
    id: 'frenzy',
    prefix: '광기의',
    shortDesc: '채굴 속도 +75% · 2.8초 미채굴 시 초당 HP -2',
    color: '#c084fc',
  },
  flameproof: {
    id: 'flameproof',
    prefix: '방열의',
    shortDesc: '용암·열기 피해 -75%',
    color: '#fb923c',
  },
  giant_reach: {
    id: 'giant_reach',
    prefix: '장거리',
    shortDesc: '채굴·공격 사거리 +1.2블록',
    color: '#60a5fa',
  },
};

export const ALL_AFFIX_IDS = Object.keys(AFFIX_DEFS) as AffixId[];

const BOOTS_ITEMS: Set<ItemId> = new Set([
  'old_sneakers',
  'spring_boots',
  'double_jump_boots',
  'padded_boots',
  'gravity_boots',
]);

const GLOVES_ITEMS: Set<ItemId> = new Set(['climbing_gloves']);
const BELT_ITEMS: Set<ItemId> = new Set(['utility_belt']);
const CHARM_ITEMS: Set<ItemId> = new Set([
  'parachute',
  'thermal_suit',
  'mineral_detector',
  'ancient_battery',
  'lucky_coin',
  'crack_lens',
  'overheat_core',
]);

/** 아이템 ID를 RPG 6슬롯 중 하나로 매핑 (장비가 아니면 null) */
export function getGearSlotForItem(itemId: ItemId): GearSlot | null {
  const def = ITEM_DEFS[itemId];
  if (!def) return null;
  if (def.category === 'pickaxe') return 'pickaxe';
  if (def.category === 'helmet') return 'helmet';
  if (BOOTS_ITEMS.has(itemId)) return 'boots';
  if (GLOVES_ITEMS.has(itemId)) return 'gloves';
  if (BELT_ITEMS.has(itemId)) return 'belt';
  if (CHARM_ITEMS.has(itemId)) return 'charm';
  return null;
}

const RARITY_UPGRADE_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

function maybeBoostRarity(rng: SeededRandom, base: Rarity, depth: number): Rarity {
  let idx = RARITY_UPGRADE_ORDER.indexOf(base);
  if (idx < 0) idx = 0;
  const boostChance =
    depth >= 1500 ? 0.55 : depth >= 1000 ? 0.42 : depth >= 680 ? 0.25 : depth >= 250 ? 0.14 : 0.08;
  if (idx < RARITY_UPGRADE_ORDER.length - 1 && rng.chance(boostChance)) {
    idx += 1;
  }
  if (depth >= 1400 && idx < RARITY_UPGRADE_ORDER.length - 1 && rng.chance(0.28)) {
    idx += 1;
  }
  return RARITY_UPGRADE_ORDER[idx];
}

function getBaseItemPower(itemId: ItemId): number {
  const pick = PICKAXE_DEFS[itemId];
  if (pick) return pick.tier * 30 + Math.round(pick.miningSpeed * 20);
  const helmet = HELMET_DEFS[itemId];
  if (helmet) return helmet.tier * 32 + helmet.visionRadius * 3;
  const def = ITEM_DEFS[itemId];
  if (!def) return 10;
  return RARITY_RANK[def.rarity] * 26 + 22;
}

/** 랜덤 접두사를 굴려 RPG 장비 인스턴스 생성 */
export function rollRpgGear(
  rng: SeededRandom,
  baseItemId: ItemId,
  depth: number,
  forceRarity?: Rarity
): RolledGearItem | null {
  const slot = getGearSlotForItem(baseItemId);
  const def = ITEM_DEFS[baseItemId];
  if (!slot || !def) return null;

  const rarity = forceRarity ?? maybeBoostRarity(rng, def.rarity, depth);

  let affixCount = 0;
  if (rarity === 'mythic' || rarity === 'legendary' || rarity === 'epic') {
    affixCount = 2;
  } else if (rarity === 'rare' || rarity === 'uncommon') {
    affixCount = 1;
  } else if (rng.chance(0.35)) {
    affixCount = 1;
  }

  const pool = [...ALL_AFFIX_IDS];
  const affixes: AffixId[] = [];
  for (let i = 0; i < affixCount && pool.length > 0; i++) {
    const pickIdx = rng.int(0, pool.length - 1);
    affixes.push(pool.splice(pickIdx, 1)[0]);
  }

  const prefixLabel =
    affixes.length === 2
      ? `【${AFFIX_DEFS[affixes[0]].prefix.replace(/의$/, '')}·${AFFIX_DEFS[affixes[1]].prefix.replace(/의$/, '')}】 `
      : affixes.length === 1
        ? `【${AFFIX_DEFS[affixes[0]].prefix}】 `
        : '';

  const powerScore =
    getBaseItemPower(baseItemId) +
    RARITY_RANK[rarity] * 22 +
    affixes.length * 35 +
    Math.min(40, Math.floor(depth / 50));

  const uid = `gear_${Date.now().toString(36)}_${Math.floor(rng.next() * 1e6).toString(36)}`;

  return {
    uid,
    baseItemId,
    slot,
    rarity,
    displayName: `${prefixLabel}${def.name}`,
    affixes,
    powerScore,
  };
}

/** 플레이어가 특정 접두사를 활성화 중인지 확인 */
export function hasAffix(state: PlayerState, affix: AffixId): boolean {
  return state.activeAffixes.includes(affix);
}

/** 랜덤 신화/전설 보상용 기본 장비 풀 */
export const BOSS_REWARD_POOL: ItemId[] = [
  'gold_pickaxe',
  'diamond_pickaxe',
  'electric_drill',
  'ancient_drill',
  'explorer_headlamp',
  'deep_helmet',
  'ancient_eye',
  'double_jump_boots',
  'gravity_boots',
  'climbing_gloves',
  'utility_belt',
  'thermal_suit',
  'overheat_core',
];

/** 접두사 요약 문자열 */
export function formatAffixSummary(affixes: AffixId[]): string {
  if (affixes.length === 0) return '접두사 없음';
  return affixes.map((a) => `${AFFIX_DEFS[a].prefix}: ${AFFIX_DEFS[a].shortDesc}`).join(' / ');
}
