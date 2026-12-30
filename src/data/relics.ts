import type { RelicDef, RelicId } from '../types';

// 고대 유적 및 핵심 유물 3종 + 히든 코어 데이터

export const RELIC_DEFS: Record<RelicId, RelicDef> = {
  sun_shard: {
    id: 'sun_shard',
    name: '태양의 파편',
    ruinName: '잊혀진 태양의 신전',
    minDepth: 200,
    maxDepth: 400,
    color: 0xffd66b,
    effectText: '시야 범위 +2',
    memoryTitle: '고대 기억 #01 — 첫 번째 섬광',
    memoryLines: [
      '하늘이 두 번 밝아지던 날, 우리는 삽을 들었다.',
      '지상의 왕좌보다 깊은 어둠이 더 따뜻했다.',
    ],
  },
  moon_shard: {
    id: 'moon_shard',
    name: '달의 파편',
    ruinName: '침묵하는 달의 성소',
    minDepth: 450,
    maxDepth: 650,
    color: 0x38bdf8,
    effectText: '공명 쿨다운 -30%',
    memoryTitle: '고대 기억 #02 — 울리는 맥박',
    memoryLines: [
      '바위를 두드릴 때마다 먼저 떠난 이들의',
      '대답이 청록색 파동으로 돌아왔다.',
    ],
  },
  star_shard: {
    id: 'star_shard',
    name: '별의 파편',
    ruinName: '무너진 별빛 관측소',
    minDepth: 700,
    maxDepth: 900,
    color: 0xc084fc,
    effectText: '채굴 속도 +25%',
    memoryTitle: '고대 기억 #03 — 마지막 경보',
    memoryLines: [
      '이곳에도 누군가 마지막 순간을 기다리고 있었다.',
      '세 파편을 모아 1,000m의 문을 열어라.',
    ],
  },
  ancient_core: {
    id: 'ancient_core',
    name: '고대 문명의 코어',
    ruinName: '봉인된 방주 금고',
    minDepth: 880,
    maxDepth: 955,
    color: 0xff456a,
    effectText: '히든 엔딩 조건 해금',
    memoryTitle: '기밀 기록 #00 — 탈출 계획',
    memoryLines: [
      '반복되는 멸망을 끝낼 단 하나의 방법은',
      '이 행성을 잠시 떠나는 것뿐이었다.',
    ],
    isHidden: true,
  },
};

export const CORE_RELIC_IDS: RelicId[] = ['sun_shard', 'moon_shard', 'star_shard'];
