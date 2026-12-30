import { BlockId, type LayerDef } from '../types';

// 지하 6개 지층 데이터 (0~1000m)

export const LAYER_DEFS: LayerDef[] = [
  {
    id: 'living',
    name: '생활 지층',
    subtitle: '평범했던 마당 아래의 흙과 뿌리',
    minDepth: 0,
    maxDepth: 100,
    bgColor: 0x2c2017,
    bgAccentColor: 0x453122,
    fogTint: 0x6b4f39,
    ambientLight: 0.08,
    baseBlock: BlockId.DIRT,
    altBlock: BlockId.HARD_DIRT,
    caveThreshold: 0.56,
    oreBoost: 0.9,
    hazardChance: 0.0,
  },
  {
    id: 'mine',
    name: '폐광 지층',
    subtitle: '녹슨 레일과 오래된 곡괭이 흔적',
    minDepth: 100,
    maxDepth: 300,
    bgColor: 0x1e2129,
    bgAccentColor: 0x303642,
    fogTint: 0x485063,
    ambientLight: 0.04,
    baseBlock: BlockId.STONE,
    altBlock: BlockId.HARD_DIRT,
    caveThreshold: 0.50,
    oreBoost: 1.25,
    hazardChance: 0.05,
  },
  {
    id: 'ruin',
    name: '고대 유적 지층',
    subtitle: '잊혀진 문명이 남긴 금빛 석벽',
    minDepth: 300,
    maxDepth: 500,
    bgColor: 0x211d15,
    bgAccentColor: 0x3c3322,
    fogTint: 0x6b5a36,
    ambientLight: 0.035,
    baseBlock: BlockId.STONE,
    altBlock: BlockId.RUIN_BRICK,
    caveThreshold: 0.48,
    oreBoost: 1.35,
    hazardChance: 0.08,
  },
  {
    id: 'deep_cave',
    name: '심해 동굴 지층',
    subtitle: '푸른 수정과 발광 버섯이 빛나는 심연',
    minDepth: 500,
    maxDepth: 700,
    bgColor: 0x0e1926,
    bgAccentColor: 0x183148,
    fogTint: 0x21506e,
    ambientLight: 0.03,
    baseBlock: BlockId.GRANITE,
    altBlock: BlockId.STONE,
    caveThreshold: 0.41, // 거대한 동굴 형성
    oreBoost: 1.5,
    hazardChance: 0.12,
    waterColor: 0x1e6091,
  },
  {
    id: 'lava',
    name: '용암 지층',
    subtitle: '끓어오르는 마그마와 붉은 암석',
    minDepth: 700,
    maxDepth: 900,
    bgColor: 0x24110f,
    bgAccentColor: 0x451c16,
    fogTint: 0x7c2d12,
    ambientLight: 0.04,
    baseBlock: BlockId.GRANITE,
    altBlock: BlockId.STONE,
    caveThreshold: 0.44,
    oreBoost: 1.75,
    hazardChance: 0.22,
  },
  {
    id: 'forgotten',
    name: '잊혀진 문명',
    subtitle: '이전 인류가 숨겨둔 최후의 생존 시설',
    minDepth: 900,
    maxDepth: 1050,
    bgColor: 0x0c1b20,
    bgAccentColor: 0x183a42,
    fogTint: 0x2a7a88,
    ambientLight: 0.06,
    baseBlock: BlockId.ANCIENT_METAL,
    altBlock: BlockId.GRANITE,
    caveThreshold: 0.46,
    oreBoost: 2.0,
    hazardChance: 0.08,
  },
];

/** 깊이에 해당하는 지층 정의 반환 */
export function getLayerByDepth(depth: number): LayerDef {
  for (let i = LAYER_DEFS.length - 1; i >= 0; i--) {
    if (depth >= LAYER_DEFS[i].minDepth) {
      return LAYER_DEFS[i];
    }
  }
  return LAYER_DEFS[0];
}
