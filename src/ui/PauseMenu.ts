import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT } from '../config';
import { saveSystem } from '../systems/SaveSystem';

// ESC 일시정지 메뉴 & 간단 설정 토글

export class PauseMenuUI {
  readonly container: Phaser.GameObjects.Container;
  private visible = false;
  private flashBtn!: Phaser.GameObjects.Text;
  private shakeBtn!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private touchBtn!: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    handlers: {
      onResume: () => void;
      onRestart: () => void;
      onTitle: () => void;
      onSettingsChanged: () => void;
    }
  ) {
    const dim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.72)
      .setInteractive();

    const w = 320;
    const h = 342;
    const x = (GAME_WIDTH - w) / 2;
    const y = (GAME_HEIGHT - h) / 2;

    const panel = scene.add.graphics();
    panel.fillStyle(0x0d131d, 0.96);
    panel.fillRect(x, y, w, h);
    panel.lineStyle(3, 0xffd66b);
    panel.strokeRect(x, y, w, h);

    const title = scene.add
      .text(GAME_WIDTH / 2, y + 30, '일시정지', {
        fontFamily: PIXEL_FONT,
        fontSize: '20px',
        color: '#ffd66b',
      })
      .setOrigin(0.5);

    const makeBtn = (label: string, by: number, color: string, cb: () => void) => {
      const btn = scene.add
        .text(GAME_WIDTH / 2, by, label, {
          fontFamily: PIXEL_FONT,
          fontSize: '13px',
          color,
          backgroundColor: '#1a2436',
          padding: { x: 18, y: 7 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      btn.on('pointerover', () => btn.setStyle({ backgroundColor: '#2a3a54' }));
      btn.on('pointerout', () => btn.setStyle({ backgroundColor: '#1a2436' }));
      btn.on('pointerdown', cb);
      return btn;
    };

    const resumeBtn = makeBtn('계속하기 (ESC)', y + 78, '#4ade80', handlers.onResume);
    this.muteBtn = makeBtn('', y + 118, '#e2e8f0', () => {
      const s = saveSystem.getSettings();
      saveSystem.updateSettings({ muted: !s.muted });
      this.syncLabels();
      handlers.onSettingsChanged();
    });
    this.flashBtn = makeBtn('', y + 156, '#e2e8f0', () => {
      const s = saveSystem.getSettings();
      saveSystem.updateSettings({ reduceFlash: !s.reduceFlash });
      this.syncLabels();
      handlers.onSettingsChanged();
    });
    this.shakeBtn = makeBtn('', y + 194, '#e2e8f0', () => {
      const s = saveSystem.getSettings();
      saveSystem.updateSettings({ reduceShake: !s.reduceShake });
      this.syncLabels();
      handlers.onSettingsChanged();
    });
    this.touchBtn = makeBtn('', y + 232, '#ffd66b', () => {
      const s = saveSystem.getSettings();
      const next =
        s.touchControls === 'auto' ? 'on' : s.touchControls === 'on' ? 'off' : 'auto';
      saveSystem.updateSettings({ touchControls: next });
      this.syncLabels();
      handlers.onSettingsChanged();
    });
    const restartBtn = makeBtn('다시 시작', y + 276, '#ff8c32', handlers.onRestart);
    const titleBtn = makeBtn('메인 화면', y + 314, '#ff8da3', handlers.onTitle);

    this.syncLabels();

    this.container = scene.add
      .container(0, 0, [
        dim,
        panel,
        title,
        resumeBtn,
        this.muteBtn,
        this.flashBtn,
        this.shakeBtn,
        this.touchBtn,
        restartBtn,
        titleBtn,
      ])
      .setVisible(false)
      .setDepth(130);
  }

  private syncLabels(): void {
    const s = saveSystem.getSettings();
    const touchLabel =
      s.touchControls === 'auto' ? '자동' : s.touchControls === 'on' ? 'ON' : 'OFF';
    this.muteBtn.setText(`사운드: ${s.muted ? 'OFF' : 'ON'}`);
    this.flashBtn.setText(`섬광 완화: ${s.reduceFlash ? 'ON' : 'OFF'}`);
    this.shakeBtn.setText(`흔들림 완화: ${s.reduceShake ? 'ON' : 'OFF'}`);
    this.touchBtn.setText(`터치 패드: ${touchLabel}`);
  }

  isOpen(): boolean {
    return this.visible;
  }

  setOpen(open: boolean): void {
    this.visible = open;
    this.container.setVisible(open);
    if (open) this.syncLabels();
  }
}
