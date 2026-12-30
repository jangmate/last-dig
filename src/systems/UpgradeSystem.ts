import { getUpgradeCost, UPGRADE_DEFS } from '../data/upgrades';
import type { UpgradeId } from '../types';
import { saveSystem } from './SaveSystem';

// 영구 강화 구매 및 보너스 계산 시스템

export interface PermanentBonuses {
  miningSpeedMult: number;
  maxHpBonus: number;
  moveSpeedMult: number;
  visionBonus: number;
  detectBonus: number;
  resonanceCooldownReduction: number;
  startDynamiteBonus: number;
  luckBonus: number;
}

export function getPermanentBonuses(): PermanentBonuses {
  const lv = (id: UpgradeId) => saveSystem.getUpgradeLevel(id);
  return {
    miningSpeedMult: 1 + lv('mining_speed') * 0.1,
    maxHpBonus: lv('max_hp') * 15,
    moveSpeedMult: 1 + lv('move_speed') * 0.06,
    visionBonus: lv('base_vision') * 0.8,
    detectBonus: lv('detect_range') * 1,
    resonanceCooldownReduction: lv('resonance_cd') * 1.8,
    startDynamiteBonus: lv('start_dynamite'),
    luckBonus: lv('rare_luck') * 0.08,
  };
}

export function purchaseUpgrade(id: UpgradeId): boolean {
  const def = UPGRADE_DEFS.find((u) => u.id === id);
  if (!def) return false;
  const cur = saveSystem.getUpgradeLevel(id);
  if (cur >= def.maxLevel) return false;
  const cost = getUpgradeCost(def, cur);
  if (!saveSystem.spendGold(cost)) return false;
  saveSystem.setUpgradeLevel(id, cur + 1);
  return true;
}
