import type { EndingDef, EndingId } from '../types';

// 엔딩 정의 (1,000m 이후 3갈래 분기 + 게임 오버 2종)

export const ENDING_DEFS: Record<EndingId, EndingDef> = {
  too_late: {
    id: 'too_late',
    code: 'GAME OVER',
    title: '너무 늦었다',
    quote: '조금만 더 빨리 팠더라면.',
    description: '제한 시간 안에 1,000m에 도달하지 못했습니다. 충격파가 땅을 삼켰습니다.',
    accentColor: '#ff456a',
    bgColor: 0x1a090d,
  },
  tombstone: {
    id: 'tombstone',
    code: 'GAME OVER',
    title: '지하의 묘비',
    quote: '핵이 떨어지기도 전이었다.',
    description: '지하의 추락과 위험을 견디지 못하고 쓰러졌습니다.',
    accentColor: '#94a3b8',
    bgColor: 0x11151c,
  },
  survivor: {
    id: 'survivor',
    code: 'ENDING 01',
    title: '지하 정착자',
    quote: '지금쯤 핵이 떨어졌을 거 같은데... 여기라도 버텨보자.',
    description: '지하 1,000m에서 생존을 유지했습니다. 가장 값진 장비 최대 2개를 보관함에 남겼습니다.',
    accentColor: '#38bdf8',
    bgColor: 0x060b12,
  },
  new_civilization: {
    id: 'new_civilization',
    code: 'ENDING 02',
    title: '잿빛 하늘의 귀환자',
    quote: '방사능 거수를 쓰러뜨리고 다시 하늘을 봤다.',
    description: '1,000m에서 0m까지 역주행해 지상의 『방사능 거수』를 격파했습니다. 전리품 전량을 보관함에 저장했습니다!',
    accentColor: '#4ade80',
    bgColor: 0x0d1610,
  },
  earth_escape: {
    id: 'earth_escape',
    code: 'ENDING 03',
    title: '행성 분쇄자',
    quote: '핵미사일보다 내가 먼저 지구를 끝냈다.',
    description: '지하 2,000m까지 돌파해 『지구의 핵』을 부쉈습니다. 전리품 전량을 보관함에 저장했습니다!',
    accentColor: '#ffd66b',
    bgColor: 0x1a0d06,
  },
};

export const ENDING_ORDER: EndingId[] = [
  'survivor',
  'new_civilization',
  'earth_escape',
  'too_late',
  'tombstone',
];
