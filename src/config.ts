import type { Rarity, CutsceneMilestone } from './types';

// LAST DIG 전역 상수 설정

export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

export const TILE_SIZE = 32;
export const WORLD_WIDTH = 64; // 64블록 가로
export const SURFACE_Y = 12; // 지표면 타일 Y 좌표 (0~11은 하늘)
export const TARGET_DEPTH = 1000; // 1막 목표 깊이 1,000m (1블록 = 1m)
export const MAX_DEPTH = 2000; // 2막 지구핵 최대 깊이 2,000m
export const WORLD_HEIGHT = SURFACE_Y + MAX_DEPTH + 24; // 2036블록 (지연 청크 생성)
export const CHUNK_SIZE = 16; // 16×16 타일 청크

export const DEFAULT_TIME_SECONDS = 360; // 6분 (더 촉박한 타임어택)

export const PIXEL_FONT = "'Galmuri11', 'DungGeunMo', 'Malgun Gothic', monospace";

/** 희귀도별 색상 (기획서 고정값) */
export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#D1D5DB',
  uncommon: '#4ADE80',
  rare: '#38BDF8',
  epic: '#C084FC',
  legendary: '#FF8C32',
  mythic: '#FF456A',
  relic: '#FFD66B',
};

/** 희귀도별 정수 RGB 색상 */
export const RARITY_HEX: Record<Rarity, number> = {
  common: 0xd1d5db,
  uncommon: 0x4ade80,
  rare: 0x38bdf8,
  epic: 0xc084fc,
  legendary: 0xff8c32,
  mythic: 0xff456a,
  relic: 0xffd66b,
};

/** 희귀도 한글 이름 */
export const RARITY_NAMES: Record<Rarity, string> = {
  common: '일반',
  uncommon: '고급',
  rare: '희귀',
  epic: '영웅',
  legendary: '전설',
  mythic: '신화',
  relic: '핵심 유물',
};

/** 희귀도 정렬 가중치 */
export const RARITY_RANK: Record<Rarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  mythic: 5,
  relic: 6,
};

/** 시간 기준 미사일 컷신 마일스톤 (6분 기준) */
export const CUTSCENE_MILESTONES: CutsceneMilestone[] = [
  {
    id: 'ascent',
    triggerAtSeconds: 300, // 05:00
    label: '긴급 속보 · 상승 단계',
    message: '미사일 접근이 확인되었습니다.',
    durationMs: 4200,
    blocking: false,
  },
  {
    id: 'flight',
    triggerAtSeconds: 240, // 04:00
    label: '재난 방송 · 고고도 비행',
    message: '대피소 수용 인원이 초과되었습니다.',
    durationMs: 4200,
    blocking: false,
  },
  {
    id: 'approach',
    triggerAtSeconds: 180, // 03:00
    label: '긴급 방송 · 도시 접근',
    message: '정부는 현재 상황을 통제하고 있습니다.',
    durationMs: 4200,
    blocking: false,
  },
  {
    id: 'descent',
    triggerAtSeconds: 120, // 02:00
    label: '위험 경보 · 대기권 하강',
    message: '즉시 지하로 대피하십시오.',
    durationMs: 4500,
    blocking: false,
  },
  {
    id: 'final_alert',
    triggerAtSeconds: 60, // 01:00
    label: '최종 경보 · 60초 전',
    message: '지하 대피 외의 생존 수단은 없습니다.',
    durationMs: 4200,
    blocking: false,
  },
  {
    id: 'signal_lost',
    triggerAtSeconds: 30, // 00:30
    label: '신호 두절 · 통신 장애',
    message: '................',
    durationMs: 3800,
    blocking: false,
  },
  {
    id: 'last_ten',
    triggerAtSeconds: 10, // 00:10
    label: '최후의 순간',
    message: '충돌 임박',
    durationMs: 10000,
    blocking: false,
  },
];

/** 깊이에 따른 Y 좌표 계산 */
export function depthToTileY(depth: number): number {
  return SURFACE_Y + Math.max(0, Math.floor(depth));
}

/** 타일 Y 좌표에 따른 깊이(m) 계산 */
export function tileYToDepth(ty: number): number {
  return Math.max(0, Math.floor(ty - SURFACE_Y));
}

/** MM:SS 포맷 */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
