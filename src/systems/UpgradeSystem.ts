import { getUpgradeCost, UPGRADE_DEFS } from '../data/upgrades';
import type { UpgradeId } from '../types';
import { saveSystem } from './SaveSystem';

// 아이템 업그레이드(메타 영구 강화) 비활성화 — SaveData 호환을 위해 중립 보너스만 반환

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
  return {
    miningSpeedMult: 1,
    maxHpBonus: 0,
    moveSpeedMult: 1,
    visionBonus: 0,
    detectBonus: 0,
    resonanceCooldownReduction: 0,
    startDynamiteBonus: 0,
    luckBonus: 0,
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
