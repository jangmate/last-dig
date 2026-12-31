import { BALANCE } from '../data/balance';
import { GEAR_BONUS_DEFS, HELMET_DEFS, PICKAXE_DEFS } from '../data/equipment';
import type { CharacterId, ItemId, PlayerState } from '../types';

// 장비 기반 플레이어 능력치 재계산 (영구 업그레이드/유물/공명/횃불 제거)

export function createInitialPlayerState(characterId: CharacterId = 'young_man'): PlayerState {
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
  };
  recalculatePlayerStats(state);
  return state;
}

export function recalculatePlayerStats(state: PlayerState): void {
  const pick = PICKAXE_DEFS[state.pickaxeId] ?? PICKAXE_DEFS.old_pickaxe;
  const helmet = HELMET_DEFS[state.helmetId] ?? HELMET_DEFS.basic_light;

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

  state.maxQuickSlots = state.equippedGear.includes('utility_belt') ? 5 : 3;
  state.miningPower = pick.miningPower;
  state.miningSpeed = pick.miningSpeed;
  state.targetVisionRadius =
    helmet.tier === 0 ? BALANCE.lighting.baseVisionRadius + visionBonus : helmet.visionRadius + visionBonus;
  state.itemDetectRadius = Math.max(BALANCE.lighting.baseDetectRadius, helmet.itemDetectRadius) + detectBonus;
  state.moveSpeedMult = 1 + speedBonus;
  state.jumpMult = 1 + jumpBonus;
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
