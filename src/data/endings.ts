import type { EndingDef, EndingId } from '../types';

// 엔딩 정의 (핵 폭발 생존 독백 엔딩 중심)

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
    description: '지하의 추락과 위험을 견디지 못하고 쓰러졌습니다.',
    accentColor: '#94a3b8',
    bgColor: 0x11151c,
  },
  survivor: {
    id: 'survivor',
    code: 'ENDING 03',
    title: '생존자',
    quote: '지금쯤 핵이 떨어졌을 거 같은데... 앞으로 어떻게 해야 하지...',
    description: '지하 1,000m 아래에서 폭발의 순간을 넘겼습니다. 하지만 위쪽은 이제 없습니다.',
    accentColor: '#38bdf8',
    bgColor: 0x060b12,
  },
  new_civilization: {
    id: 'new_civilization',
    code: 'ENDING 04',
    title: '새로운 문명',
    quote: '우리가 처음이 아니었다.',
    description: '이전 문명의 흔적 위에 새로운 아침이 밝습니다.',
    accentColor: '#ffd66b',
    bgColor: 0x16140a,
  },
  earth_escape: {
    id: 'earth_escape',
    code: 'ENDING 05',
    title: '지구 탈출',
    quote: '다음 행성에는 제발 이런 일이 없기를.',
    description: '지하 깊숙이 숨겨진 우주선을 발진시켰습니다.',
    accentColor: '#4ade80',
    bgColor: 0x060f16,
  },
};

export const ENDING_ORDER: EndingId[] = ['survivor', 'too_late', 'tombstone'];
