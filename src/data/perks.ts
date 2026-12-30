import type { PerkDef, PerkId } from '../types';
import type { SeededRandom } from '../utils/prng';

// 지층 돌파 시 선택하는 12종 전략 특전 카드 데이터 (빌드/도박/폭약/탐사 시너지)

export const PERK_MILESTONE_DEPTHS = [100, 300, 500, 700] as const;

export const PERK_DEFS: Record<PerkId, PerkDef> = {
  combo_frenzy: {
    id: 'combo_frenzy',
    name: '과열된 곡괭이',
    category: 'mining',
    categoryLabel: '굴착',
    description: '과열 코어 강화 · 7콤보부터 피버, 채굴 속도 +55%',
    color: '#ff8c32',
  },
  chain_miner: {
    id: 'chain_miner',
    name: '연쇄 균열',
    category: 'mining',
    categoryLabel: '굴착',
    description: '블록 파괴 시 22% 확률로 인접 블록 1개 추가 분쇄',
    color: '#ffd66b',
  },
  adrenaline_rush: {
    id: 'adrenaline_rush',
    name: '임사 체험',
    category: 'gamble',
    categoryLabel: '도박',
    description: '체력 40% 이하일 때 채굴 속도 1.9배 폭주!',
    color: '#ff456a',
  },
  blood_pact: {
    id: 'blood_pact',
    name: '피의 계약',
    category: 'gamble',
    categoryLabel: '도박',
    description: '최대 체력 -25 · 영구 채굴 속도 +40%, 이동 +15%',
    color: '#e11d48',
  },
  blast_harvester: {
    id: 'blast_harvester',
    name: '폭약 수확자',
    category: 'explosive',
    categoryLabel: '폭약',
    description: '블록 18개 파괴마다 다이너마이트 +1 자동 제작',
    color: '#f97316',
  },
  demolition_expert: {
    id: 'demolition_expert',
    name: '폭파 전문가',
    category: 'explosive',
    categoryLabel: '폭약',
    description: '다이너마이트 반경 +1 · 가스 폭발 피해 60% 감소',
    color: '#fb923c',
  },
  sonic_shatter: {
    id: 'sonic_shatter',
    name: '파괴의 공명',
    category: 'explosive',
    categoryLabel: '폭약',
    description: '지하 공명(Q) 사용 시 반경 4블록 약한 암석 자동 파괴',
    color: '#38bdf8',
  },
  chrono_siphon: {
    id: 'chrono_siphon',
    name: '시간 약탈자',
    category: 'explore',
    categoryLabel: '탐사',
    description: '보물상자 파괴 +5초 · 다이아몬드 채굴 +2초',
    color: '#60a5fa',
  },
  deep_radar: {
    id: 'deep_radar',
    name: '심층 레이더',
    category: 'explore',
    categoryLabel: '탐사',
    description: '아이템 감지 +4블록 · 공명 쿨다운 -25%',
    color: '#22d3ee',
  },
  thermal_core: {
    id: 'thermal_core',
    name: '단열 장갑',
    category: 'explore',
    categoryLabel: '탐사',
    description: '낙하/용암/함정 피해 -40% · 시야 +2블록',
    color: '#4ade80',
  },
  midas_touch: {
    id: 'midas_touch',
    name: '미다스의 손',
    category: 'gamble',
    categoryLabel: '도박',
    description: '광물·상자 골드 +80% · 채굴 시 8% 확률 보너스 골드',
    color: '#facc15',
  },
  lucky_gambler: {
    id: 'lucky_gambler',
    name: '타짜의 감각',
    category: 'gamble',
    categoryLabel: '도박',
    description: '금지된 거래 제단의 성공 확률 +20% 대폭 상승',
    color: '#c084fc',
  },
};

export const ALL_PERK_IDS = Object.keys(PERK_DEFS) as PerkId[];

/** 미보유 특전 중 3장을 무작위로 추첨 (과열 코어 미보유 시 과열된 곡괭이 제외) */
export function rollPerkChoices(
  rng: SeededRandom,
  owned: PerkId[],
  count = 3,
  hasOverheatCore = false
): PerkDef[] {
  const pool = ALL_PERK_IDS.filter(
    (id) => !owned.includes(id) && (id !== 'combo_frenzy' || hasOverheatCore)
  );
  const picked: PerkDef[] = [];
  const copy = [...pool];
  while (picked.length < count && copy.length > 0) {
    const idx = rng.int(0, copy.length - 1);
    const id = copy.splice(idx, 1)[0];
    picked.push(PERK_DEFS[id]);
  }
  return picked;
}
