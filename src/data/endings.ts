import type { EndingDef, EndingId } from '../types';

// 멀티 엔딩 5종 정의

export const ENDING_DEFS: Record<EndingId, EndingDef> = {
  too_late: {
    id: 'too_late',
    code: 'ENDING 01',
    title: '너무 늦었다',
    quote: '조금만 더 빨리 팠더라면.',
    description: '제한 시간 안에 1,000m에 도달하지 못했습니다. 충격파가 땅을 삼켰습니다.',
    accentColor: '#ff456a',
    bgColor: 0x1a090d,
  },
  tombstone: {
    id: 'tombstone',
    code: 'ENDING 02',
    title: '지하의 묘비',
    quote: '핵이 떨어지기도 전이었다.',
    description: '지하의 위험을 견디지 못하고 쓰러졌습니다. 미사일은 아직 날아오는 중입니다.',
    accentColor: '#94a3b8',
    bgColor: 0x11151c,
  },
  survivor: {
    id: 'survivor',
    code: 'ENDING 03',
    title: '생존자',
    quote: '살아남았다. 그런데 이제 어떻게 올라가지?',
    description: '1,000m 아래에서 폭발을 피했지만, 고대 시설을 깨울 유물이 부족했습니다.',
    accentColor: '#38bdf8',
    bgColor: 0x0b1620,
  },
  new_civilization: {
    id: 'new_civilization',
    code: 'ENDING 04',
    title: '새로운 문명',
    quote: '우리가 처음이 아니었다.',
    description: '세 개의 파편으로 고대 생존 시설을 가동했습니다. 지하에 새로운 아침이 밝습니다.',
    accentColor: '#ffd66b',
    bgColor: 0x16140a,
  },
  earth_escape: {
    id: 'earth_escape',
    code: 'ENDING 05',
    title: '지구 탈출',
    quote: '다음 행성에는 제발 이런 일이 없기를.',
    description: '핵심 유물과 고대 문명의 코어로 숨겨진 우주선을 발진시켰습니다.',
    accentColor: '#4ade80',
    bgColor: 0x060f16,
  },
};

export const ENDING_ORDER: EndingId[] = [
  'too_late',
  'tombstone',
  'survivor',
  'new_civilization',
  'earth_escape',
];
