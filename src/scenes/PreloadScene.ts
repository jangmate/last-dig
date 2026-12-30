import { PIXEL_FONT } from '../config';
import { generateAllTextures } from '../graphics/TextureGenerator';

// 프리로드 씬: 모든 절차적 16-bit 픽셀아트 텍스처 및 애니메이션 생성
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#080a0f');
    const cx = this.scale.width / 2;
    const cy = this.scale.height / 2;
    const barW = Math.min(280, this.scale.width - 60);

    const lbl = this.add
      .text(cx, cy - 22, 'LAST DIG · 도트 그래픽 생성 중...', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#ffd66b',
      })
      .setOrigin(0.5);

    const bar = this.add.graphics();
    bar.fillStyle(0x1f2937);
    bar.fillRect(cx - barW / 2, cy + 8, barW, 14);
    bar.fillStyle(0xff8c32);
    bar.fillRect(cx - barW / 2 + 2, cy + 10, Math.round((barW - 4) * 0.65), 10);

    generateAllTextures(this);

    bar.fillStyle(0x4ade80);
    bar.fillRect(cx - barW / 2 + 2, cy + 10, barW - 4, 10);
    lbl.setText('준비 완료!');

    this.time.delayedCall(120, () => {
      this.scene.start('TitleScene');
    });
  }
}
