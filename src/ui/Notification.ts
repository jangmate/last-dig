import { PIXEL_FONT } from '../config';
import { saveSystem } from '../systems/SaveSystem';
import type { ToastMessage } from '../types';
import { shouldShowMobilePad } from './MobileGamepad';

// 아이템 획득, 지층 진입, 유물 기억용 픽셀아트 알림(토스트)

interface ActiveToast {
  container: Phaser.GameObjects.Container;
  remaining: number;
}

export class NotificationUI {
  private scene: Phaser.Scene;
  private toasts: ActiveToast[] = [];
  private bossBarVisible = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  setBossBarVisible(visible: boolean): void {
    this.bossBarVisible = visible;
  }

  private getBaseY(): number {
    const bossOffset = this.bossBarVisible ? 30 : 0;
    if (this.scene.scale.width < 720) return 192 + bossOffset;
    return (shouldShowMobilePad(saveSystem.getSettings().touchControls) ? 136 : 76) + bossOffset;
  }

  push(msg: Omit<ToastMessage, 'id'>): void {
    // 최대 4개 유지
    if (this.toasts.length >= 4) {
      const oldest = this.toasts.shift()!;
      oldest.container.destroy();
    }

    const title = this.scene.add
      .text(0, msg.subText ? 13 : 14, msg.text, {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: msg.color || '#ffd66b',
      })
      .setOrigin(0.5);

    const children: Phaser.GameObjects.GameObject[] = [];
    let maxTextW = title.width;
    let sub: Phaser.GameObjects.Text | null = null;
    if (msg.subText) {
      sub = this.scene.add
        .text(0, 31, msg.subText, {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#cbd5e1',
        })
        .setOrigin(0.5);
      maxTextW = Math.max(maxTextW, sub.width);
    }

    const maxAllowedW = this.scene.scale.width - 24;
    const rawW = Math.max(200, Math.ceil(maxTextW) + 32);
    const w = Math.min(rawW, maxAllowedW);
    const h = msg.subText ? 44 : 28;
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x0b1019, 0.94);
    bg.fillRect(-w / 2, 0, w, h);
    bg.lineStyle(2, Phaser.Display.Color.HexStringToColor(msg.color || '#ffd66b').color);
    bg.strokeRect(-w / 2, 0, w, h);

    if (rawW > maxAllowedW) {
      const scale = Math.max(0.76, (maxAllowedW - 20) / maxTextW);
      title.setScale(scale);
      sub?.setScale(scale);
    }

    children.push(bg, title);
    if (sub) children.push(sub);

    const c = this.scene.add.container(
      this.scene.scale.width / 2,
      this.getBaseY() + this.toasts.length * 52,
      children
    );
    c.setAlpha(0);
    this.scene.tweens.add({ targets: c, alpha: 1, duration: 180 });
    this.toasts.push({ container: c, remaining: msg.duration || 2.8 });
  }

  update(dt: number): void {
    const centerX = this.scene.scale.width / 2;
    const baseY = this.getBaseY();
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      const t = this.toasts[i];
      t.remaining -= dt;
      if (t.remaining <= 0) {
        t.container.destroy();
        this.toasts.splice(i, 1);
      } else if (t.remaining < 0.4) {
        t.container.setAlpha(t.remaining / 0.4);
      }
    }
    this.toasts.forEach((t, idx) => {
      const targetY = baseY + idx * 52;
      t.container.x = centerX;
      t.container.y += (targetY - t.container.y) * Math.min(1, dt * 10);
    });
  }

  destroy(): void {
    for (const t of this.toasts) t.container.destroy();
    this.toasts = [];
  }
}
