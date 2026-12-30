// LAST DIG (최후의 굴착) 핵심 도메인 타입 정의

/** 블록 식별자 */
export const enum BlockId {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  HARD_DIRT = 3,
  SAND = 4,
  STONE = 5,
  GRANITE = 6,
  BEDROCK = 7,
  COAL = 8,
  IRON = 9,
  GOLD = 10,
  DIAMOND = 11,
  GLOW_CRYSTAL = 12,
  RUIN_BRICK = 13,
  ANCIENT_METAL = 14,
  LAVA = 15,
  CHEST = 16,
  GLOW_MUSHROOM = 17,
  RUIN_GLYPH = 18,
  GAS_POCKET = 19,
}

/** 타일 채굴 시 효과음 카테고리 */
export type BlockSoundCategory = 'dirt' | 'stone' | 'ore' | 'crystal' | 'metal' | 'wood';

/** 블록 드롭 테이블 항목 */
export interface BlockDrop {
  itemId: ItemId;
  min: number;
  max: number;
  chance: number;
}

/** 블록 데이터 정의 */
export interface BlockDef {
  id: BlockId;
  key: string;
  name: string;
  durability: number;
  miningTime: number;
  isBreakable: boolean;
  isSolid: boolean;
  isHazard?: boolean;
  lightEmission: number; // 0..1 강도
  lightColor: number; // 0xRRGGBB
  score: number;
  goldValue: number;
  sound: BlockSoundCategory;
  chipColor: number;
  dropTable: BlockDrop[];
  tileRow: number; // 타일셋 이미지의 행 인덱스
}

/** 아이템 희귀도 */
export type Rarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'relic';

/** 아이템 카테고리 */
export type ItemCategory =
  | 'ore'
  | 'consumable'
  | 'pickaxe'
  | 'helmet'
  | 'mobility'
  | 'exploration'
  | 'special'
  | 'relic';

/** 전체 아이템 식별자 */
export type ItemId =
  // 광물/재료
  | 'dirt_clump'
  | 'stone_chunk'
  | 'coal_ore'
  | 'iron_ore'
  | 'gold_ore'
  | 'diamond_gem'
  | 'crystal_shard'
  | 'ruin_fragment'
  | 'ancient_alloy'
  // 채굴 장비
  | 'old_pickaxe'
  | 'iron_pickaxe'
  | 'steel_pickaxe'
  | 'gold_pickaxe'
  | 'diamond_pickaxe'
  | 'electric_drill'
  | 'ancient_drill'
  // 광부 모자 / 시야 장비
  | 'basic_light'
  | 'old_miner_hat'
  | 'pro_miner_hat'
  | 'explorer_headlamp'
  | 'deep_helmet'
  | 'ancient_eye'
  // 이동 장비
  | 'old_sneakers'
  | 'spring_boots'
  | 'double_jump_boots'
  | 'climbing_gloves'
  | 'parachute'
  | 'gravity_boots'
  // 소비 아이템
  | 'medkit'
  | 'energy_drink'
  | 'dynamite'
  | 'large_dynamite'
  | 'torch'
  | 'flare'
  | 'ancient_clock'
  | 'time_freeze'
  // 탐험/특수 장비
  | 'mineral_detector'
  | 'resonance_amplifier'
  | 'relic_compass'
  | 'thermal_suit'
  | 'ancient_battery'
  | 'golden_mole'
  | 'crust_heart'
  | 'lucky_coin'
  | 'crack_lens'
  | 'overheat_core'
  // 핵심 유물 & 히든
  | 'sun_shard'
  | 'moon_shard'
  | 'star_shard'
  | 'ancient_core';

/** 아이템 데이터 정의 */
export interface ItemDef {
  id: ItemId;
  name: string;
  description: string;
  category: ItemCategory;
  rarity: Rarity;
  goldValue: number;
  stackable: boolean;
  maxStack: number;
  iconKey: string;
  consumableEffect?: string;
}

/** 곡괭이 티어 정보 */
export interface PickaxeDef {
  id: ItemId;
  tier: number;
  miningPower: number;
  miningSpeed: number; // 배수 (1.0 = 기본)
  rangeBonus: number;
  aoeRadius: number; // 0 = 단일, 1 = 3x3
  color: number;
  accentColor: number;
  isDrill?: boolean;
}

/** 광부 모자(헬멧) 티어 정보 */
export interface HelmetDef {
  id: ItemId;
  tier: number;
  visionRadius: number; // 블록 단위
  itemDetectRadius: number; // 블록 단위
  hasMouseCone: boolean;
  coneHalfAngle: number; // 라디안
  coneBonusRange: number;
  rockDamageReduction: number; // 0..1
  resonanceBonus: number; // 블록 단위
  hazardSense: boolean;
  hiddenPassageOutline: boolean;
  relicDirection: boolean;
  lightColor: number;
  hatColor: number;
  bandColor: number;
}

/** 이동/탐험 패시브 장비 효과 */
export interface GearBonusDef {
  id: ItemId;
  speedBonus?: number; // 비율
  jumpBonus?: number; // 비율
  doubleJump?: boolean;
  climbBonus?: boolean;
  fallDamageReduction?: number; // 0..1
  slowFall?: boolean;
  lavaDamageReduction?: number; // 0..1
  detectBonus?: number;
  visionBonus?: number;
  resonanceRadiusBonus?: number;
  resonanceCooldownReduction?: number; // 0..1
  luckBonus?: number;
  relicCompass?: boolean;
  crackLens?: boolean;
}

/** 핵심 유물 ID */
export type RelicId = 'sun_shard' | 'moon_shard' | 'star_shard' | 'ancient_core';

/** 핵심 유물 정의 */
export interface RelicDef {
  id: RelicId;
  name: string;
  ruinName: string;
  minDepth: number;
  maxDepth: number;
  color: number;
  effectText: string;
  memoryTitle: string;
  memoryLines: string[];
  isHidden?: boolean;
}

/** 지층 ID */
export type LayerId =
  | 'living'
  | 'mine'
  | 'ruin'
  | 'deep_cave'
  | 'lava'
  | 'forgotten';

/** 지층 정의 */
export interface LayerDef {
  id: LayerId;
  name: string;
  subtitle: string;
  minDepth: number;
  maxDepth: number;
  bgColor: number;
  bgAccentColor: number;
  fogTint: number;
  ambientLight: number;
  baseBlock: BlockId;
  altBlock: BlockId;
  caveThreshold: number;
  oreBoost: number;
  hazardChance: number;
  waterColor?: number;
}

/** 엔딩 ID */
export type EndingId =
  | 'too_late'
  | 'tombstone'
  | 'survivor'
  | 'new_civilization'
  | 'earth_escape';

/** 엔딩 정의 */
export interface EndingDef {
  id: EndingId;
  code: string;
  title: string;
  quote: string;
  description: string;
  accentColor: string;
  bgColor: number;
}

/** 영구 강화 ID */
export type UpgradeId =
  | 'mining_speed'
  | 'max_hp'
  | 'move_speed'
  | 'base_vision'
  | 'detect_range'
  | 'resonance_cd'
  | 'start_dynamite'
  | 'rare_luck';

/** 영구 강화 정의 */
export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costScale: number;
  perLevelLabel: string;
}

/** 컷신 마일스톤 ID */
export type CutsceneMilestoneId =
  | 'launch'
  | 'ascent'
  | 'flight'
  | 'approach'
  | 'descent'
  | 'final_alert'
  | 'signal_lost'
  | 'last_ten'
  | 'impact';

/** 컷신 마일스톤 정의 */
export interface CutsceneMilestone {
  id: CutsceneMilestoneId;
  triggerAtSeconds: number;
  label: string;
  message: string;
  durationMs: number;
  blocking: boolean;
}

/** 월드에 숨겨진 아이템/상자 스팟 */
export interface HiddenItemSpot {
  tx: number;
  ty: number;
  itemId: ItemId;
  rarity: Rarity;
  amount: number;
  revealed: boolean;
  sourceBlock: 'buried' | 'chest' | 'relic';
}

/** 유적 바닥 문양 스위치 (퍼즐) */
export interface RuinSwitch {
  id: string;
  tx: number;
  ty: number;
  activated: boolean;
}

/** 유적 바닥 가시 함정 */
export interface RuinTrap {
  tx: number;
  ty: number;
  period: number;
  phaseOffset: number;
}

/** 유적 인스턴스 */
export interface RuinInstance {
  id: string;
  name: string;
  subtitle: string;
  relicId?: RelicId;
  x: number;
  y: number;
  width: number;
  height: number;
  discovered: boolean;
  isFacility?: boolean;
  isCoreVault?: boolean;
  pedestalTx: number;
  pedestalTy: number;
  pedestalCollected: boolean;
  unlocked?: boolean;
  switches?: RuinSwitch[];
  traps?: RuinTrap[];
}

/** 전략 특전 ID (지층 돌파 3지선다) */
export type PerkId =
  | 'combo_frenzy'
  | 'blast_harvester'
  | 'sonic_shatter'
  | 'adrenaline_rush'
  | 'midas_touch'
  | 'chrono_siphon'
  | 'thermal_core'
  | 'chain_miner'
  | 'demolition_expert'
  | 'deep_radar'
  | 'blood_pact'
  | 'lucky_gambler';

/** 전략 특전 분류 */
export type PerkCategory = 'mining' | 'explosive' | 'explore' | 'gamble';

/** 전략 특전 데이터 정의 */
export interface PerkDef {
  id: PerkId;
  name: string;
  category: PerkCategory;
  categoryLabel: string;
  description: string;
  color: string;
}

/** 금지된 거래(도박) 제단 */
export interface GambleAltar {
  id: string;
  tx: number;
  ty: number;
  used: boolean;
}

/** 활성 버프 */
export interface ActiveBuff {
  id: 'energy_drink' | 'time_freeze' | 'golden_mole' | 'crust_heart';
  label: string;
  remaining: number;
  duration: number;
  color: string;
}

/** 퀵슬롯 항목 */
export interface QuickSlotEntry {
  itemId: ItemId;
  count: number;
}

/** 플레이어 상태 */
export interface PlayerState {
  hp: number;
  maxHp: number;
  gold: number;
  depth: number;
  maxDepth: number;
  pickaxeId: ItemId;
  helmetId: ItemId;
  equippedGear: ItemId[];
  relics: RelicId[];
  inventory: Partial<Record<ItemId, number>>;
  quickSlots: (QuickSlotEntry | null)[];
  selectedSlot: number;
  lightEnabled: boolean;
  visionRadius: number;
  targetVisionRadius: number;
  itemDetectRadius: number;
  miningSpeed: number;
  miningPower: number;
  moveSpeedMult: number;
  jumpMult: number;
  resonanceRadius: number;
  resonanceCooldownMax: number;
  resonanceCooldown: number;
  buffs: ActiveBuff[];
  perks: PerkId[];
  comboCount: number;
  comboTimer: number;
  feverActive: boolean;
  invulnTimer: number;
  godMode: boolean;
}

/** 한 판 통계 */
export interface RunStats {
  endingId: EndingId;
  maxDepth: number;
  playTime: number;
  remainingTime: number;
  blocksMined: number;
  oresCollected: number;
  itemsFound: number;
  ruinsFound: number;
  relicsCollected: RelicId[];
  goldEarned: number;
  isNewBestDepth: boolean;
  isNewBestTime: boolean;
  seed: number;
}

/** 사용자 설정 */
export interface GameSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  reduceFlash: boolean;
  reduceShake: boolean;
  touchControls: 'auto' | 'on' | 'off';
}

/** LocalStorage 저장 데이터 */
export interface SaveData {
  version: number;
  bestDepth: number;
  fastestClearTime: number | null;
  playCount: number;
  gold: number;
  upgrades: Record<UpgradeId, number>;
  discoveredItems: ItemId[];
  discoveredRuins: string[];
  unlockedEndings: EndingId[];
  settings: GameSettings;
}

/** 공명 탐지 스캔 포인트 */
export interface ResonancePing {
  tx: number;
  ty: number;
  kind: 'cave' | 'ore' | 'ruin' | 'chest' | 'hazard' | 'item' | 'relic';
  color: number;
  distance: number;
  discoveredAt: number;
}

/** 조명 광원 */
export interface DynamicLightSource {
  x: number; // 타일 단위
  y: number;
  radius: number;
  color: number;
  intensity: number;
  flicker?: number;
}

/** 조명/알림 메시지 */
export interface ToastMessage {
  id: number;
  text: string;
  color: string;
  subText?: string;
  duration: number;
}
