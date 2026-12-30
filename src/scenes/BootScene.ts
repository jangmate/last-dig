import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT } from '../config';

// 부트 씬: 폰트/최소 초기화 후 PreloadScene 진입
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#080a0f');
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '초기화 중...', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    // 짧은 딜레이 후 텍스처 생성 씬 전환
    this.time.delayedCall(60, () => {
      this.scene.start('PreloadScene');
    });
  }
}
