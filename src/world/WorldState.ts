import { SURFACE_Y, WORLD_HEIGHT, WORLD_WIDTH } from '../config';
import { isBlockOpaque, isBlockSolid } from '../data/blocks';
import { BlockId, type GambleAltar, type HiddenItemSpot, type RuinInstance } from '../types';

// 월드 데이터 상태 컨테이너 (렌더링과 분리된 순수 데이터)

export interface FlareInstance {
  x: number; // 월드 픽셀
  y: number;
  vx: number;
  vy: number;
  remaining: number;
  duration: number;
}

export class WorldState {
  readonly seed: number;
  readonly width = WORLD_WIDTH;
  readonly height = WORLD_HEIGHT;
  readonly tiles: Uint8Array;
  readonly variants: Uint8Array;
  readonly damageMap: Map<number, number> = new Map();
  readonly surfaceSkyY: Int16Array;
  readonly hiddenItems: Map<number, HiddenItemSpot> = new Map();
  readonly placedTorches: Set<number> = new Set();
  readonly activeFlares: FlareInstance[] = [];
  readonly ruins: RuinInstance[] = [];
  readonly gambleAltars: GambleAltar[] = [];
  facilityRuin: RuinInstance | null = null;
  coreVaultRuin: RuinInstance | null = null;
  /** 장식용 기둥/레일/석상 좌표 (시각 전용) */
  readonly propMarkers: { tx: number; ty: number; kind: 'beam' | 'pillar' | 'statue' | 'rail' }[] = [];

  constructor(seed: number) {
    this.seed = seed;
    this.tiles = new Uint8Array(this.width * this.height);
    this.variants = new Uint8Array(this.width * this.height);
    this.surfaceSkyY = new Int16Array(this.width);
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && tx < this.width && ty >= 0 && ty < this.height;
  }

  toIndex(tx: number, ty: number): number {
    return ty * this.width + tx;
  }

  getTile(tx: number, ty: number): BlockId {
    if (!this.inBounds(tx, ty)) return BlockId.BEDROCK;
    return this.tiles[this.toIndex(tx, ty)] as BlockId;
  }

  getVariant(tx: number, ty: number): number {
    if (!this.inBounds(tx, ty)) return 0;
    return this.variants[this.toIndex(tx, ty)];
  }

  setTile(tx: number, ty: number, id: BlockId, variant?: number): void {
    if (!this.inBounds(tx, ty)) return;
    const idx = this.toIndex(tx, ty);
    this.tiles[idx] = id;
    if (variant !== undefined) {
      this.variants[idx] = variant & 3;
    }
    this.damageMap.delete(idx);

    // 태양광 컬럼 캐시 O(1)/지역 업데이트
    if (isBlockOpaque(id)) {
      if (ty < this.surfaceSkyY[tx]) {
        this.surfaceSkyY[tx] = ty;
      }
    } else if (ty <= this.surfaceSkyY[tx]) {
      this.recomputeSkyColumn(tx);
    }
  }

  isSolid(tx: number, ty: number): boolean {
    return isBlockSolid(this.getTile(tx, ty));
  }

  isOpaque(tx: number, ty: number): boolean {
    return isBlockOpaque(this.getTile(tx, ty));
  }

  recomputeSkyColumn(tx: number): void {
    if (tx < 0 || tx >= this.width) return;
    let y = 0;
    while (y < this.height && !isBlockOpaque(this.tiles[this.toIndex(tx, y)] as BlockId)) {
      y++;
    }
    this.surfaceSkyY[tx] = y;
  }

  recomputeAllSkyColumns(): void {
    for (let x = 0; x < this.width; x++) {
      this.recomputeSkyColumn(x);
    }
  }

  /** 지표면 직하 공중/시작 좌표 */
  getSpawnTile(): { tx: number; ty: number } {
    return { tx: Math.floor(this.width / 2), ty: SURFACE_Y - 1 };
  }
}
