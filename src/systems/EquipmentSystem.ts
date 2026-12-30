import { BALANCE } from '../data/balance';
import { GEAR_BONUS_DEFS, HELMET_DEFS, PICKAXE_DEFS } from '../data/equipment';
import type { ItemId, PlayerState } from '../types';
import { getPermanentBonuses } from './UpgradeSystem';

// 장비/유물/영구 강화를 종합하여 플레이어 능력치 재계산

export function createInitialPlayerState(): PlayerState {
  const perm = getPermanentBonuses();
  const state: PlayerState = {
    hp: BALANCE.player.maxHp + perm.maxHpBonus,
    maxHp: BALANCE.player.maxHp + perm.maxHpBonus,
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
      dynamite: BALANCE.startingItems.dynamite + perm.startDynamiteBonus,
      torch: BALANCE.startingItems.torch,
      medkit: BALANCE.startingItems.medkit,
    },
    quickSlots: [
      { itemId: 'dynamite', count: BALANCE.startingItems.dynamite + perm.startDynamiteBonus },
      { itemId: 'torch', count: BALANCE.startingItems.torch },
      { itemId: 'medkit', count: BALANCE.startingItems.medkit },
      null,
      null,
    ],
    selectedSlot: 0,
    lightEnabled: true,
    visionRadius: BALANCE.lighting.baseVisionRadius + perm.visionBonus,
    targetVisionRadius: BALANCE.lighting.baseVisionRadius + perm.visionBonus,
    itemDetectRadius: BALANCE.lighting.baseDetectRadius + perm.detectBonus,
    miningSpeed: BALANCE.mining.baseSpeed * perm.miningSpeedMult,
    miningPower: BALANCE.mining.basePower,
    moveSpeedMult: perm.moveSpeedMult,
    jumpMult: 1.0,
    resonanceRadius: BALANCE.resonance.baseRadius,
    resonanceCooldownMax: Math.max(8, BALANCE.resonance.baseCooldown - perm.resonanceCooldownReduction),
    resonanceCooldown: 0,
    buffs: [],
    perks: [],
    comboCount: 0,
    comboTimer: 0,
    feverActive: false,
    invulnTimer: 0,
    godMode: false,
  };
  recalculatePlayerStats(state);
  return state;
}

export function recalculatePlayerStats(state: PlayerState): void {
  const perm = getPermanentBonuses();
  const pick = PICKAXE_DEFS[state.pickaxeId] ?? PICKAXE_DEFS.old_pickaxe;
  const helmet = HELMET_DEFS[state.helmetId] ?? HELMET_DEFS.basic_light;

  let visionBonus = perm.visionBonus;
  let detectBonus = perm.detectBonus;
  let speedBonus = 0;
  let jumpBonus = 0;
  let resRadiusBonus = helmet.resonanceBonus;
  let resCdMult = 1;
  let miningMult = perm.miningSpeedMult;

  for (const gearId of state.equippedGear) {
    const b = GEAR_BONUS_DEFS[gearId];
    if (!b) continue;
    visionBonus += b.visionBonus ?? 0;
    detectBonus += b.detectBonus ?? 0;
    speedBonus += b.speedBonus ?? 0;
    jumpBonus += b.jumpBonus ?? 0;
    resRadiusBonus += b.resonanceRadiusBonus ?? 0;
    if (b.resonanceCooldownReduction) resCdMult *= 1 - b.resonanceCooldownReduction;
  }

  // 핵심 유물 효과
  if (state.relics.includes('sun_shard')) visionBonus += 2;
  if (state.relics.includes('moon_shard')) resCdMult *= 0.7;
  if (state.relics.includes('star_shard')) miningMult *= 1.25;

  // 전략 특전 효과
  if (state.perks.includes('thermal_core')) visionBonus += 2;
  if (state.perks.includes('deep_radar')) {
    detectBonus += 4;
    resCdMult *= 0.75;
  }
  if (state.perks.includes('blood_pact')) {
    miningMult *= 1.4;
    speedBonus += 0.15;
  }

  state.miningPower = pick.miningPower;
  state.miningSpeed = pick.miningSpeed * miningMult;
  state.targetVisionRadius = helmet.visionRadius + visionBonus;
  state.itemDetectRadius = helmet.itemDetectRadius + detectBonus;
  state.moveSpeedMult = perm.moveSpeedMult * (1 + speedBonus);
  state.jumpMult = 1 + jumpBonus;
  state.resonanceRadius = BALANCE.resonance.baseRadius + resRadiusBonus;
  state.resonanceCooldownMax = Math.max(
    5,
    (BALANCE.resonance.baseCooldown - perm.resonanceCooldownReduction) * resCdMult
  );
}

/** 소비 아이템을 퀵슬롯과 인벤토리에 동기화하여 추가 */
export function addConsumableToSlots(state: PlayerState, itemId: ItemId, amount: number): void {
  state.inventory[itemId] = (state.inventory[itemId] ?? 0) + amount;

  const existing = state.quickSlots.find((s) => s && s.itemId === itemId);
  if (existing) {
    existing.count += amount;
    return;
  }
  const emptyIdx = state.quickSlots.findIndex((s) => s === null);
  if (emptyIdx >= 0) {
    state.quickSlots[emptyIdx] = { itemId, count: amount };
  }
}

export function consumeQuickSlot(state: PlayerState, slotIdx: number): ItemId | null {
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
