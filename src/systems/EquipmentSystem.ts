import { hasAffix } from '../data/affixes';
import { BALANCE } from '../data/balance';
import { GEAR_BONUS_DEFS, HELMET_DEFS, PICKAXE_DEFS } from '../data/equipment';
import type { AffixId, CharacterId, GearSlot, ItemId, PlayerState, RolledGearItem } from '../types';
import { saveSystem } from './SaveSystem';

// RPG 6슬롯 + 랜덤 접두사(Affix) + 세이프 창고 로드아웃 기반 능력치 계산

function syncLegacyGearFields(state: PlayerState): void {
  const pick = state.rpgSlots.pickaxe;
  state.pickaxeId = pick ? pick.baseItemId : 'old_pickaxe';

  const hat = state.rpgSlots.helmet;
  state.helmetId = hat ? hat.baseItemId : 'basic_light';

  const extraIds: ItemId[] = [];
  for (const slot of ['boots', 'gloves', 'belt', 'charm'] as GearSlot[]) {
    const g = state.rpgSlots[slot];
    if (g && !extraIds.includes(g.baseItemId)) {
      extraIds.push(g.baseItemId);
    }
  }
  state.equippedGear = extraIds;
}

export function createInitialPlayerState(characterId: CharacterId = 'young_man'): PlayerState {
  const loadout = saveSystem.getEquippedLoadout();
  const rpgSlots: Partial<Record<GearSlot, RolledGearItem>> = {};
  for (const slot of Object.keys(loadout) as GearSlot[]) {
    const item = loadout[slot];
    if (item) {
      rpgSlots[slot] = { ...item, fromStash: true };
    }
  }

  const state: PlayerState = {
    characterId,
    hp: BALANCE.player.maxHp,
    maxHp: BALANCE.player.maxHp,
    gold: 0,
    depth: 0,
    maxDepth: 0,
    pickaxeId: 'old_pickaxe',
    helmetId: 'basic_light',
    equippedGear: [],
    relics: [],
    inventory: {
      old_pickaxe: 1,
      basic_light: 1,
      dynamite: BALANCE.startingItems.dynamite,
      medkit: BALANCE.startingItems.medkit,
    },
    quickSlots: [
      { itemId: 'dynamite', count: BALANCE.startingItems.dynamite },
      { itemId: 'medkit', count: BALANCE.startingItems.medkit },
      null,
      null,
      null,
    ],
    maxQuickSlots: 3, // 유틸리티 벨트 획득 시 5칸으로 확장
    selectedSlot: 0,
    lightEnabled: true,
    visionRadius: BALANCE.lighting.baseVisionRadius,
    targetVisionRadius: BALANCE.lighting.baseVisionRadius,
    itemDetectRadius: BALANCE.lighting.baseDetectRadius,
    miningSpeed: BALANCE.mining.baseSpeed,
    miningPower: BALANCE.mining.basePower,
    moveSpeedMult: 1.0,
    jumpMult: 1.0,
    resonanceRadius: 0,
    resonanceCooldownMax: 99,
    resonanceCooldown: 0,
    buffs: [],
    comboCount: 0,
    comboTimer: 0,
    feverActive: false,
    invulnTimer: 0,
    godMode: false,
    rpgSlots,
    runLootBag: [],
    activeAffixes: [],
    blocksSinceBlast: 0,
    frenzyIdleTimer: 0,
    actMode: 'descent',
    reachBonus: 0,
  };
  syncLegacyGearFields(state);
  recalculatePlayerStats(state);
  return state;
}

/** RPG 장비를 슬롯에 장착 시도하고, 신규 아이템이면 runLootBag에 보관 */
export function equipRpgGear(
  state: PlayerState,
  rolled: RolledGearItem
): { equipped: boolean; replaced?: RolledGearItem } {
  if (!rolled.fromStash && !state.runLootBag.some((it) => it.uid === rolled.uid)) {
    state.runLootBag.push(rolled);
  }

  const current = state.rpgSlots[rolled.slot];
  if (!current || rolled.powerScore >= current.powerScore) {
    state.rpgSlots[rolled.slot] = rolled;
    syncLegacyGearFields(state);
    recalculatePlayerStats(state);
    return { equipped: true, replaced: current };
  }
  return { equipped: false, replaced: current };
}

export function recalculatePlayerStats(state: PlayerState): void {
  const pick = PICKAXE_DEFS[state.pickaxeId] ?? PICKAXE_DEFS.old_pickaxe;
  const helmet = HELMET_DEFS[state.helmetId] ?? HELMET_DEFS.basic_light;

  const affixSet = new Set<AffixId>();
  for (const slot of Object.keys(state.rpgSlots) as GearSlot[]) {
    const item = state.rpgSlots[slot];
    if (!item) continue;
    for (const af of item.affixes) {
      affixSet.add(af);
    }
  }
  state.activeAffixes = [...affixSet];

  let visionBonus = 0;
  let detectBonus = 0;
  let speedBonus = 0;
  let jumpBonus = 0;

  for (const gearId of state.equippedGear) {
    const b = GEAR_BONUS_DEFS[gearId];
    if (!b) continue;
    visionBonus += b.visionBonus ?? 0;
    detectBonus += b.detectBonus ?? 0;
    speedBonus += b.speedBonus ?? 0;
    jumpBonus += b.jumpBonus ?? 0;
  }

  // 접두사(Affix) 정적 보너스 반영
  let miningMult = 1.0;
  let reachBonus = 0;

  if (hasAffix(state, 'haste')) {
    miningMult *= 1.28;
    speedBonus += 0.16;
  }
  if (hasAffix(state, 'frenzy')) {
    miningMult *= 1.75;
  }
  if (hasAffix(state, 'clairvoyant')) {
    visionBonus += 3;
    detectBonus += 5;
  }
  if (hasAffix(state, 'feather')) {
    jumpBonus += 0.18;
  }
  if (hasAffix(state, 'giant_reach')) {
    reachBonus += 1.2;
  }

  state.maxQuickSlots = state.equippedGear.includes('utility_belt') ? 5 : 3;
  state.miningPower = pick.miningPower;
  state.miningSpeed = pick.miningSpeed * miningMult;
  state.targetVisionRadius =
    helmet.tier === 0 ? BALANCE.lighting.baseVisionRadius + visionBonus : helmet.visionRadius + visionBonus;
  state.itemDetectRadius = Math.max(BALANCE.lighting.baseDetectRadius, helmet.itemDetectRadius) + detectBonus;
  state.moveSpeedMult = 1 + speedBonus;
  state.jumpMult = 1 + jumpBonus;
  state.reachBonus = reachBonus;
}

/** 소비 아이템을 퀵슬롯(maxQuickSlots 한도 내)과 인벤토리에 동기화하여 추가 */
export function addConsumableToSlots(state: PlayerState, itemId: ItemId, amount: number): void {
  state.inventory[itemId] = (state.inventory[itemId] ?? 0) + amount;

  const limit = state.maxQuickSlots;
  for (let i = 0; i < limit; i++) {
    const slot = state.quickSlots[i];
    if (slot && slot.itemId === itemId) {
      slot.count += amount;
      return;
    }
  }
  for (let i = 0; i < limit; i++) {
    if (state.quickSlots[i] === null) {
      state.quickSlots[i] = { itemId, count: amount };
      return;
    }
  }
}

export function consumeQuickSlot(state: PlayerState, slotIdx: number): ItemId | null {
  if (slotIdx < 0 || slotIdx >= state.maxQuickSlots) return null;
  const slot = state.quickSlots[slotIdx];
  if (!slot || slot.count <= 0) return null;
  const itemId = slot.itemId;
  slot.count -= 1;
  state.inventory[itemId] = Math.max(0, (state.inventory[itemId] ?? 1) - 1);
  if (slot.count <= 0) {
    state.quickSlots[slotIdx] = null;
  }
  return itemId;
}

export function hasGearBonus(state: PlayerState, gearId: ItemId): boolean {
  return state.equippedGear.includes(gearId);
}
