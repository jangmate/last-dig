import { CHUNK_SIZE, TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from '../config';

// 16×16 타일 청크 활성화/비활성화 매니저 (화면 밖 연산 최소화)

export class ChunkManager {
  readonly chunksX = Math.ceil(WORLD_WIDTH / CHUNK_SIZE);
  readonly chunksY = Math.ceil(WORLD_HEIGHT / CHUNK_SIZE);
  private activeChunks: Set<number> = new Set();

  update(camX: number, camY: number, viewW: number, viewH: number): void {
    const pad = 1;
    const minCx = Math.max(0, Math.floor(camX / (TILE_SIZE * CHUNK_SIZE)) - pad);
    const maxCx = Math.min(this.chunksX - 1, Math.floor((camX + viewW) / (TILE_SIZE * CHUNK_SIZE)) + pad);
    const minCy = Math.max(0, Math.floor(camY / (TILE_SIZE * CHUNK_SIZE)) - pad);
    const maxCy = Math.min(this.chunksY - 1, Math.floor((camY + viewH) / (TILE_SIZE * CHUNK_SIZE)) + pad);

    this.activeChunks.clear();
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        this.activeChunks.add(cy * this.chunksX + cx);
      }
    }
  }

  isTileActive(tx: number, ty: number): boolean {
    const cx = Math.floor(tx / CHUNK_SIZE);
    const cy = Math.floor(ty / CHUNK_SIZE);
    return this.activeChunks.has(cy * this.chunksX + cx);
  }

  getActiveCount(): number {
    return this.activeChunks.size;
  }
}
