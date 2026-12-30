import { TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from '../config';
import { BLOCK_DEFS, BLOCK_VARIANTS } from '../data/blocks';
import { BlockId } from '../types';
import type { WorldState } from './WorldState';

// Phaser Tilemap 기반 지형 렌더링 및 균열/횃불 동기화 매니저

export class TerrainManager {
  private scene: Phaser.Scene;
  private world: WorldState;
  private map: Phaser.Tilemaps.Tilemap;
  private layer: Phaser.Tilemaps.TilemapLayer;
  private crackSprites: Map<number, Phaser.GameObjects.Image> = new Map();
  private torchSprites: Map<number, Phaser.GameObjects.Image> = new Map();
  private propGraphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, world: WorldState) {
    this.scene = scene;
    this.world = world;

    this.map = scene.make.tilemap({
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
    });

    const tileset = this.map.addTilesetImage('tileset_blocks', 'tileset_blocks', TILE_SIZE, TILE_SIZE, 0, 0)!;
    this.layer = this.map.createBlankLayer('terrain', tileset, 0, 0)!;
    this.layer.setDepth(5);

    this.propGraphics = scene.add.graphics().setDepth(2);

    this.syncAllTiles();
    this.drawWorldProps();
    this.syncAllTorches();
  }

  private toTilesetIndex(id: BlockId, variant: number): number {
    if (id === BlockId.AIR) return -1;
    return BLOCK_DEFS[id].tileRow * BLOCK_VARIANTS + (variant & 3);
  }

  private syncAllTiles(): void {
    for (let ty = 0; ty < WORLD_HEIGHT; ty++) {
      for (let tx = 0; tx < WORLD_WIDTH; tx++) {
        const id = this.world.getTile(tx, ty);
        const ti = this.toTilesetIndex(id, this.world.getVariant(tx, ty));
        if (ti >= 0) {
          this.layer.putTileAt(ti, tx, ty);
        }
      }
    }
  }

  private drawWorldProps(): void {
    const g = this.propGraphics;
    g.clear();
    for (const p of this.world.propMarkers) {
      const px = p.tx * TILE_SIZE;
      const py = p.ty * TILE_SIZE;
      if (p.kind === 'pillar') {
        g.fillStyle(0x5c4f35);
        g.fillRect(px + 8, py - TILE_SIZE * 4, 16, TILE_SIZE * 5);
        g.fillStyle(0x87754e);
        g.fillRect(px + 10, py - TILE_SIZE * 4, 6, TILE_SIZE * 5);
      } else if (p.kind === 'beam') {
        g.fillStyle(0x593a21);
        g.fillRect(px + 10, py - TILE_SIZE * 3, 12, TILE_SIZE * 4);
        g.fillRect(px, py - TILE_SIZE * 3, TILE_SIZE * 7, 10);
      }
    }

    // 최종 시설 배경 우주선 문 실루엣
    if (this.world.facilityRuin) {
      const f = this.world.facilityRuin;
      const fx = (f.x + 3) * TILE_SIZE;
      const fy = (f.y + 1) * TILE_SIZE;
      g.fillStyle(0x162d36);
      g.fillRect(fx, fy, TILE_SIZE * 16, TILE_SIZE * 7);
      // 대형 문양 아치
      g.fillStyle(0x214a57);
      g.fillRect(fx + TILE_SIZE * 5, fy + 16, TILE_SIZE * 6, TILE_SIZE * 6);
      g.fillStyle(0x4fd1c5, 0.35);
      g.fillRect(fx + TILE_SIZE * 5 + 8, fy + 24, TILE_SIZE * 6 - 16, TILE_SIZE * 5);
    }
  }

  private syncAllTorches(): void {
    for (const idx of this.world.placedTorches) {
      const tx = idx % WORLD_WIDTH;
      const ty = Math.floor(idx / WORLD_WIDTH);
      this.addTorchSprite(tx, ty);
    }
  }

  addTorchSprite(tx: number, ty: number): void {
    const idx = this.world.toIndex(tx, ty);
    if (this.torchSprites.has(idx)) return;
    const img = this.scene.add
      .image(tx * TILE_SIZE + TILE_SIZE / 2, ty * TILE_SIZE + TILE_SIZE / 2, 'torch_world')
      .setDepth(6);
    this.torchSprites.set(idx, img);
  }

  removeTorchSprite(tx: number, ty: number): void {
    const idx = this.world.toIndex(tx, ty);
    const s = this.torchSprites.get(idx);
    if (s) {
      s.destroy();
      this.torchSprites.delete(idx);
    }
  }

  /** 단일 타일 변경 반영 */
  setTile(tx: number, ty: number, id: BlockId, variant = 0): void {
    this.world.setTile(tx, ty, id, variant);
    const ti = this.toTilesetIndex(id, variant);
    if (ti < 0) {
      this.layer.removeTileAt(tx, ty);
    } else {
      this.layer.putTileAt(ti, tx, ty);
    }
    this.clearCrack(tx, ty);
  }

  /** 타일 균열 단계 갱신 (0..1 진행도) */
  setCrack(tx: number, ty: number, ratio: number): void {
    const idx = this.world.toIndex(tx, ty);
    if (ratio <= 0.05) {
      this.clearCrack(tx, ty);
      return;
    }
    const stage = Math.min(3, Math.floor(ratio * 4));
    let sprite = this.crackSprites.get(idx);
    if (!sprite) {
      sprite = this.scene.add
        .image(tx * TILE_SIZE + TILE_SIZE / 2, ty * TILE_SIZE + TILE_SIZE / 2, `crack_${stage}`)
        .setDepth(8);
      this.crackSprites.set(idx, sprite);
    } else {
      sprite.setTexture(`crack_${stage}`);
    }
  }

  clearCrack(tx: number, ty: number): void {
    const idx = this.world.toIndex(tx, ty);
    const sprite = this.crackSprites.get(idx);
    if (sprite) {
      sprite.destroy();
      this.crackSprites.delete(idx);
    }
  }

  destroy(): void {
    for (const s of this.crackSprites.values()) s.destroy();
    this.crackSprites.clear();
    for (const s of this.torchSprites.values()) s.destroy();
    this.torchSprites.clear();
    this.propGraphics.destroy();
    this.layer.destroy();
    this.map.destroy();
  }
}
