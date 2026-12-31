import { CHUNK_SIZE, TILE_SIZE, WORLD_HEIGHT } from '../config';
import { chunkKey } from './WorldState';

// 좌우 무제한 16×16 타일 청크 활성화 매니저

export class ChunkManager {
  readonly maxCy = Math.ceil(WORLD_HEIGHT / CHUNK_SIZE) - 1;
  private activeChunks: Set<string> = new Set();

  update(viewX: number, viewY: number, viewW: number, viewH: number): void {
    const pad = 1;
    const minCx = Math.floor(viewX / (TILE_SIZE * CHUNK_SIZE)) - pad;
    const maxCx = Math.floor((viewX + viewW) / (TILE_SIZE * CHUNK_SIZE)) + pad;
    const minCy = Math.max(0, Math.floor(viewY / (TILE_SIZE * CHUNK_SIZE)) - pad);
    const maxCy = Math.min(this.maxCy, Math.floor((viewY + viewH) / (TILE_SIZE * CHUNK_SIZE)) + pad);

    this.activeChunks.clear();
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        this.activeChunks.add(chunkKey(cx, cy));
      }
    }
  }

  isTileActive(tx: number, ty: number): boolean {
    const cx = Math.floor(tx / CHUNK_SIZE);
    const cy = Math.floor(ty / CHUNK_SIZE);
    return this.activeChunks.has(chunkKey(cx, cy));
  }

  getActiveCount(): number {
    return this.activeChunks.size;
  }
}
