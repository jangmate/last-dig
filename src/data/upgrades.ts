import type { UpgradeDef, UpgradeId } from '../types';

// 영구 강화 8종 (골드로 구매, LocalStorage 저장)

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'mining_speed',
    name: '곡괭이 숙련',
    description: '기본 채굴 속도가 영구적으로 빨라집니다.',
    maxLevel: 5,
    baseCost: 80,
    costScale: 1.75,
    perLevelLabel: '+10% 채굴 속도',
  },
  {
    id: 'max_hp',
    name: '단단한 체력',
    description: '최대 체력이 영구적으로 증가합니다.',
    maxLevel: 5,
    baseCost: 70,
    costScale: 1.7,
    perLevelLabel: '+15 최대 체력',
  },
  {
    id: 'move_speed',
    name: '가벼운 발걸음',
    description: '이동 속도가 영구적으로 증가합니다.',
    maxLevel: 5,
    baseCost: 75,
    costScale: 1.7,
    perLevelLabel: '+6% 이동 속도',
  },
  {
    id: 'base_vision',
    name: '비상등 개조',
    description: '기본 조명 시야 반경이 넓어집니다.',
    maxLevel: 4,
    baseCost: 110,
    costScale: 1.9,
    perLevelLabel: '+0.8 시야 반경',
  },
  {
    id: 'detect_range',
    name: '희귀 신호 증폭',
    description: '숨겨진 아이템의 빛 감지 거리가 늘어납니다.',
    maxLevel: 4,
    baseCost: 100,
    costScale: 1.85,
    perLevelLabel: '+1 감지 거리',
  },
  {
    id: 'resonance_cd',
    name: '공명 안정기',
    description: '지하 공명(Q) 재사용 대기시간이 줄어듭니다.',
    maxLevel: 4,
    baseCost: 120,
    costScale: 1.85,
    perLevelLabel: '-1.8초 쿨다운',
  },
  {
    id: 'start_dynamite',
    name: '비상 폭약',
    description: '시작할 때 다이너마이트를 더 챙깁니다.',
    maxLevel: 4,
    baseCost: 90,
    costScale: 1.8,
    perLevelLabel: '+1 시작 폭약',
  },
  {
    id: 'rare_luck',
    name: '굴착가의 행운',
    description: '상자와 매장물에서 고급 아이템 등장 확률 증가.',
    maxLevel: 5,
    baseCost: 110,
    costScale: 1.8,
    perLevelLabel: '+8% 희귀 확률',
  },
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return Math.round(def.baseCost * Math.pow(def.costScale, currentLevel));
}

export function createEmptyUpgrades(): Record<UpgradeId, number> {
  return {
    mining_speed: 0,
    max_hp: 0,
    move_speed: 0,
    base_vision: 0,
    detect_range: 0,
    resonance_cd: 0,
    start_dynamite: 0,
    rare_luck: 0,
  };
}
