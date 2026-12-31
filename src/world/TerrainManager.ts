import { CHUNK_SIZE, TILE_SIZE, WORLD_HEIGHT } from '../config';
import { BLOCK_DEFS, BLOCK_VARIANTS } from '../data/blocks';
import { BlockId } from '../types';
import {
  chunkKey,
  tileKey,
  worldToChunkCoord,
  worldToLocalCoord,
  type WorldState,
} from './WorldState';

// 동적 청크 기반 Phaser Tilemap 렌더러 (좌우 무제한 + 줌아웃 대응)

interface MountedChunk {
  cx: number;
  cy: number;
  map: Phaser.Tilemaps.Tilemap;
  layer: Phaser.Tilemaps.TilemapLayer;
}

export class TerrainManager {
  private scene: Phaser.Scene;
  private world: WorldState;
  private mounted: Map<string, MountedChunk> = new Map();
  private crackSprites: Map<string, Phaser.GameObjects.Image> = new Map();
  private readonly maxCy = Math.ceil(WORLD_HEIGHT / CHUNK_SIZE) - 1;

  constructor(scene: Phaser.Scene, world: WorldState) {
    this.scene = scene;
    this.world = world;
  }

  private toTilesetIndex(id: BlockId, variant: number): number {
    if (id === BlockId.AIR) return -1;
    return BLOCK_DEFS[id].tileRow * BLOCK_VARIANTS + (variant & 3);
  }

  private mountChunk(cx: number, cy: number): void {
    const key = chunkKey(cx, cy);
    if (this.mounted.has(key)) return;
    const data = this.world.ensureChunk(cx, cy);
    if (!data) return;

    const map = this.scene.make.tilemap({
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
      width: CHUNK_SIZE,
      height: CHUNK_SIZE,
    });
    const tileset = map.addTilesetImage('tileset_blocks', 'tileset_blocks', TILE_SIZE, TILE_SIZE, 0, 0)!;
    const wx = cx * CHUNK_SIZE * TILE_SIZE;
    const wy = cy * CHUNK_SIZE * TILE_SIZE;
    const layer = map.createBlankLayer('terrain', tileset, wx, wy)!;
    layer.setDepth(5);

    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const idx = ly * CHUNK_SIZE + lx;
        const id = data.tiles[idx] as BlockId;
        const ti = this.toTilesetIndex(id, data.variants[idx]);
        if (ti >= 0) {
          layer.putTileAt(ti, lx, ly);
        }
      }
    }

    this.mounted.set(key, { cx, cy, map, layer });
  }

  private unmountChunk(key: string): void {
    const mc = this.mounted.get(key);
    if (!mc) return;
    mc.layer.destroy();
    mc.map.destroy();
    this.mounted.delete(key);
  }

  /** 카메라 월드 뷰 영역 주변의 청크만 마운트하고 멀어진 청크는 언마운트 */
  updateVisibleChunks(viewX: number, viewY: number, viewW: number, viewH: number): void {
    const chunkPx = CHUNK_SIZE * TILE_SIZE;
    const pad = 1;
    const minCx = Math.floor(viewX / chunkPx) - pad;
    const maxCx = Math.floor((viewX + viewW) / chunkPx) + pad;
    const minCy = Math.max(0, Math.floor(viewY / chunkPx) - pad);
    const maxCy = Math.min(this.maxCy, Math.floor((viewY + viewH) / chunkPx) + pad);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        this.mountChunk(cx, cy);
      }
    }

    // 뷰 밖으로 2청크 이상 멀어진 레이어 해제 (메모리 절약)
    for (const [key, mc] of this.mounted) {
      if (mc.cx < minCx - 2 || mc.cx > maxCx + 2 || mc.cy < minCy - 2 || mc.cy > maxCy + 2) {
        this.unmountChunk(key);
      }
    }
  }

  /** 단일 타일 변경 반영 */
  setTile(tx: number, ty: number, id: BlockId, variant = 0): void {
    this.world.setTile(tx, ty, id, variant);
    const cx = worldToChunkCoord(tx);
    const cy = worldToChunkCoord(ty);
    const mc = this.mounted.get(chunkKey(cx, cy));
    if (mc) {
      const lx = worldToLocalCoord(tx);
      const ly = worldToLocalCoord(ty);
      const ti = this.toTilesetIndex(id, variant);
      if (ti < 0) mc.layer.removeTileAt(lx, ly);
      else mc.layer.putTileAt(ti, lx, ly);
    }
    this.clearCrack(tx, ty);
  }

  /** 타일 균열 단계 갱신 (0..1 진행도) */
  setCrack(tx: number, ty: number, ratio: number): void {
    const key = tileKey(tx, ty);
    if (ratio <= 0.05) {
      this.clearCrack(tx, ty);
      return;
    }
    const stage = Math.min(3, Math.floor(ratio * 4));
    let sprite = this.crackSprites.get(key);
    if (!sprite) {
      sprite = this.scene.add
        .image(tx * TILE_SIZE + TILE_SIZE / 2, ty * TILE_SIZE + TILE_SIZE / 2, `crack_${stage}`)
        .setDepth(8);
      this.crackSprites.set(key, sprite);
    } else {
      sprite.setTexture(`crack_${stage}`);
    }
  }

  clearCrack(tx: number, ty: number): void {
    const key = tileKey(tx, ty);
    const sprite = this.crackSprites.get(key);
    if (sprite) {
      sprite.destroy();
      this.crackSprites.delete(key);
    }
  }

  destroy(): void {
    for (const s of this.crackSprites.values()) s.destroy();
    this.crackSprites.clear();
    for (const key of [...this.mounted.keys()]) {
      this.unmountChunk(key);
    }
  }
}
