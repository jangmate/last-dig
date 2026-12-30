import { TILE_SIZE } from '../config';
import type { LightGridResult } from '../systems/LightingSystem';

// 저해상도 라이트맵을 부드럽게 업스케일하여 MULTIPLY 블렌드로 합성하는 렌더러
// 타일 경계에 고정 배치해 카메라 이동 시 떨림을 방지

export class LightRenderer {
  private scene: Phaser.Scene;
  private textureKey = 'dynamic_lightmap_tex';
  private smallCanvas: HTMLCanvasElement;
  private smallCtx: CanvasRenderingContext2D;
  private imgData: ImageData | null = null;
  private canvasTex: Phaser.Textures.CanvasTexture;
  private sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.smallCanvas = document.createElement('canvas');
    this.smallCanvas.width = 40;
    this.smallCanvas.height = 24;
    this.smallCtx = this.smallCanvas.getContext('2d')!;

    if (scene.textures.exists(this.textureKey)) {
      scene.textures.remove(this.textureKey);
    }
    this.canvasTex = scene.textures.createCanvas(this.textureKey, 320, 192)!;
    this.sprite = scene.add
      .image(0, 0, this.textureKey)
      .setOrigin(0, 0)
      .setDepth(50)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);
  }

  render(grid: LightGridResult): void {
    const { startX, startY, width, height, rgb } = grid;

    if (this.smallCanvas.width !== width || this.smallCanvas.height !== height) {
      this.smallCanvas.width = width;
      this.smallCanvas.height = height;
      this.imgData = this.smallCtx.createImageData(width, height);
      this.canvasTex.setSize(width * 8, height * 8);
    }
    if (!this.imgData) {
      this.imgData = this.smallCtx.createImageData(width, height);
    }

    const d = this.imgData.data;
    const total = width * height;
    for (let i = 0; i < total; i++) {
      const si = i * 3;
      const di = i * 4;
      d[di] = rgb[si];
      d[di + 1] = rgb[si + 1];
      d[di + 2] = rgb[si + 2];
      d[di + 3] = 255;
    }
    this.smallCtx.putImageData(this.imgData, 0, 0);

    const outCtx = this.canvasTex.getContext();
    outCtx.imageSmoothingEnabled = true;
    outCtx.clearRect(0, 0, this.canvasTex.width, this.canvasTex.height);
    outCtx.drawImage(
      this.smallCanvas,
      0,
      0,
      width,
      height,
      0,
      0,
      this.canvasTex.width,
      this.canvasTex.height
    );
    this.canvasTex.refresh();

    // 타일 정수 경계에 정확히 정렬 → 카메라 흔들림/떨림 제거
    this.sprite.setPosition(startX * TILE_SIZE, startY * TILE_SIZE);
    this.sprite.setDisplaySize(width * TILE_SIZE, height * TILE_SIZE);
  }

  destroy(): void {
    this.sprite.destroy();
    if (this.scene.textures.exists(this.textureKey)) {
      this.scene.textures.remove(this.textureKey);
    }
  }
}
