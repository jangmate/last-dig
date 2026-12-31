import { CHUNK_SIZE, SURFACE_Y, WORLD_HEIGHT } from '../config';
import { isBlockOpaque, isBlockSolid } from '../data/blocks';
import { BlockId, type HiddenItemSpot, type RuinInstance } from '../types';

// 좌우 무제한 청크 기반 월드 데이터 상태 컨테이너

export interface FlareInstance {
  x: number; // 월드 픽셀
  y: number;
  vx: number;
  vy: number;
  remaining: number;
  duration: number;
}

export interface WorldChunk {
  cx: number;
  cy: number;
  tiles: Uint8Array; // CHUNK_SIZE * CHUNK_SIZE
  variants: Uint8Array;
}

export function chunkKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

export function tileKey(tx: number, ty: number): string {
  return `${tx},${ty}`;
}

export function worldToChunkCoord(t: number): number {
  return Math.floor(t / CHUNK_SIZE);
}

export function worldToLocalCoord(t: number): number {
  return ((t % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
}

export class WorldState {
  readonly seed: number;
  readonly height = WORLD_HEIGHT;
  readonly maxChunkY = Math.ceil(WORLD_HEIGHT / CHUNK_SIZE) - 1;
  readonly chunks: Map<string, WorldChunk> = new Map();
  readonly damageMap: Map<string, number> = new Map();
  readonly surfaceSkyMap: Map<number, number> = new Map();
  readonly hiddenItems: Map<string, HiddenItemSpot> = new Map();
  readonly activeFlares: FlareInstance[] = [];
  readonly ruins: RuinInstance[] = [];
  chunkGenerator: ((cx: number, cy: number) => WorldChunk) | null = null;

  constructor(seed: number) {
    this.seed = seed;
  }

  /** 수직 범위 내 여부 (좌우는 무제한!) */
  inBounds(_tx: number, ty: number): boolean {
    return ty >= 0 && ty < this.height;
  }

  ensureChunk(cx: number, cy: number): WorldChunk | null {
    if (cy < 0 || cy > this.maxChunkY) return null;
    const key = chunkKey(cx, cy);
    let chunk = this.chunks.get(key);
    if (!chunk && this.chunkGenerator) {
      chunk = this.chunkGenerator(cx, cy);
      this.chunks.set(key, chunk);
    }
    return chunk ?? null;
  }

  getTile(tx: number, ty: number): BlockId {
    if (ty < 0) return BlockId.AIR;
    if (ty >= this.height) return BlockId.BEDROCK;
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const chunk = this.ensureChunk(cx, cy);
    if (!chunk) return BlockId.BEDROCK;
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    return chunk.tiles[ly * CHUNK_SIZE + lx] as BlockId;
  }

  getVariant(tx: number, ty: number): number {
    if (ty < 0 || ty >= this.height) return 0;
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const chunk = this.ensureChunk(cx, cy);
    if (!chunk) return 0;
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    return chunk.variants[ly * CHUNK_SIZE + lx];
  }

  setTile(tx: number, ty: number, id: BlockId, variant?: number): void {
    if (!this.inBounds(tx, ty)) return;
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const chunk = this.ensureChunk(cx, cy);
    if (!chunk) return;
    const lx = worldToLocalCoord(tx);
    const ly = worldToLocalCoord(ty);
    const idx = ly * CHUNK_SIZE + lx;
    chunk.tiles[idx] = id;
    if (variant !== undefined) {
      chunk.variants[idx] = variant & 3;
    }
    this.damageMap.delete(tileKey(tx, ty));

    // 태양광 컬럼 캐시 갱신
    const curSky = this.surfaceSkyMap.get(tx);
    if (curSky !== undefined) {
      if (isBlockOpaque(id)) {
        if (ty < curSky) this.surfaceSkyMap.set(tx, ty);
      } else if (ty <= curSky) {
        this.recomputeSkyColumn(tx);
      }
    }
  }

  isSolid(tx: number, ty: number): boolean {
    return isBlockSolid(this.getTile(tx, ty));
  }

  isOpaque(tx: number, ty: number): boolean {
    return isBlockOpaque(this.getTile(tx, ty));
  }

  getSkyY(tx: number): number {
    const cached = this.surfaceSkyMap.get(tx);
    if (cached !== undefined) return cached;
    return this.recomputeSkyColumn(tx);
  }

  recomputeSkyColumn(tx: number): number {
    // 지표면 아래 60m까지만 빠르게 스캔 (태양광 도달 범위 초과 시 캐시 절약)
    const maxScan = Math.min(this.height, SURFACE_Y + 46);
    let y = 0;
    while (y < maxScan && !isBlockOpaque(this.getTile(tx, y))) {
      y++;
    }
    this.surfaceSkyMap.set(tx, y);
    return y;
  }

  /** 지표면 중앙 스폰 좌표 (x = 0) */
  getSpawnTile(): { tx: number; ty: number } {
    return { tx: 0, ty: SURFACE_Y - 1 };
  }
}
