import { PIXEL_FONT } from '../config';
import { saveSystem } from '../systems/SaveSystem';

// ESC 일시정지 메뉴 & 간단 설정 토글

export class PauseMenuUI {
  readonly container: Phaser.GameObjects.Container;
  private dim: Phaser.GameObjects.Rectangle;
  private panelContainer: Phaser.GameObjects.Container;
  private visible = false;
  private flashBtn!: Phaser.GameObjects.Text;
  private shakeBtn!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private touchBtn!: Phaser.GameObjects.Text;
  private readonly modalW = 320;
  private readonly modalH = 342;

  constructor(
    scene: Phaser.Scene,
    handlers: {
      onResume: () => void;
      onRestart: () => void;
      onTitle: () => void;
      onSettingsChanged: () => void;
    }
  ) {
    this.dim = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, 0.72)
      .setInteractive();

    const w = this.modalW;
    const h = this.modalH;
    const x = -w / 2;
    const y = -h / 2;

    const panel = scene.add.graphics();
    panel.fillStyle(0x0d131d, 0.96);
    panel.fillRect(x, y, w, h);
    panel.lineStyle(3, 0xffd66b);
    panel.strokeRect(x, y, w, h);

    const title = scene.add
      .text(0, y + 30, '일시정지', {
        fontFamily: PIXEL_FONT,
        fontSize: '20px',
        color: '#ffd66b',
      })
      .setOrigin(0.5);

    const makeBtn = (label: string, by: number, color: string, cb: () => void) => {
      const btn = scene.add
        .text(0, by, label, {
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

    this.panelContainer = scene.add.container(0, 0, [
      panel,
      title,
      resumeBtn,
      this.muteBtn,
      this.flashBtn,
      this.shakeBtn,
      this.touchBtn,
      restartBtn,
      titleBtn,
    ]);

    this.container = scene.add
      .container(0, 0, [this.dim, this.panelContainer])
      .setVisible(false)
      .setDepth(130);

    this.layout(scene.scale.width, scene.scale.height);
  }

  layout(viewW: number, viewH: number): void {
    this.dim.setPosition(viewW / 2, viewH / 2);
    this.dim.setSize(viewW, viewH);
    const scale = Math.min(1, (viewW - 20) / this.modalW, (viewH - 20) / this.modalH);
    this.panelContainer.setPosition(viewW / 2, viewH / 2);
    this.panelContainer.setScale(scale);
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
