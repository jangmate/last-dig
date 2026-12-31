// 게임 물리, 채굴, 공명, 환경 변화 밸런스 수치 중앙 관리

export const BALANCE = {
  // 플레이어 기본 능력치
  player: {
    maxHp: 100,
    width: 20, // 충돌 히트박스 (타일 32px 보다 좁게 하여 1블록 수직 굴 통과 용이)
    height: 28,
    baseSpeed: 175,
    groundAccel: 1400,
    groundDecel: 1600,
    airAccel: 920,
    airDecel: 260,
    gravity: 980,
    maxFallSpeed: 540,
    // 약 2.6블록 점프 높이 (v^2 / 2g ≈ 83px)
    jumpVelocity: -410,
    jumpCutMultiplier: 0.48,
    coyoteTime: 0.11,
    jumpBuffer: 0.12,
    wallSlideSpeed: 95,
    wallJumpX: 225,
    wallJumpY: -395,
    climbSpeed: 140,
    // 낙하 높이 기반 확정 낙하 피해 (전략 핵심 요소)
    fallSafeBlocks: 5.5, // 5.5블록 이하 안전
    fallDamageBase: 6, // 안전 높이 초과 시 기본 충격
    fallDamagePerBlock: 3.8, // 12~13블록 추락 시 약 31~35 HP!
    fallDamageMax: 80,
    parachuteFallMult: 0.72,
    gravityFallMult: 0.60,
    invulnDuration: 0.75,
    lavaDamage: 16,
    lavaTickInterval: 0.55,
    fallingRockDamage: 14,
  },

  // 채굴 밸런스 (직진 6~8분, 탐험 8~10분 목표)
  mining: {
    baseReachTiles: 3.35,
    basePower: 1,
    baseSpeed: 1.0,
    hitCooldown: 0.03,
    pickupRadius: 28,
    magnetRadius: 68,
    magnetSpeed: 280,
  },

  // 지하 공명 시스템 (Q)
  resonance: {
    baseRadius: 12,
    baseCooldown: 20,
    revealDuration: 2.5,
    waveDuration: 1.0,
  },

  // 조명 시스템 (지하 완전 암전 + 어둠 속 작은 반짝임 감지)
  lighting: {
    baseVisionRadius: 3.6,
    baseDetectRadius: 6.5,
    sunlightMaxDepth: 34,
    ambientMin: 0.0, // 지하 완전 암전
    updateIntervalMs: 33, // 약 30Hz 갱신으로 안정적 60FPS 유지
  },

  // 시작 소지품 (횃불 삭제)
  startingItems: {
    dynamite: 2,
    medkit: 1,
  },

  // 시간대별 환경 변화 기준 (6분 런 기준, 남은 시간 초)
  escalation: {
    tremorLight: 270, // 4:30
    tremorMedium: 160, // 2:40
    redSky: 90, // 1:30
    critical: 60, // 1:00
    heartbeat: 30, // 0:30
  },

  // 낙석 스폰 주기 (초)
  fallingRock: {
    minDepth: 120,
    baseInterval: 9.0,
    criticalInterval: 3.2,
    warningTime: 0.9,
  },
} as const;
