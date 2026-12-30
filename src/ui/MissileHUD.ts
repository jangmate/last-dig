import { PIXEL_FONT, formatTime } from '../config';

// 상단 중앙 실시간 미사일 감시 레이더 & 10분 카운트다운 HUD

export class MissileHUD {
  readonly container: Phaser.GameObjects.Container;
  private frame: Phaser.GameObjects.Graphics;
  private radarGfx: Phaser.GameObjects.Graphics;
  private missileIcon: Phaser.GameObjects.Image;
  private timeText: Phaser.GameObjects.Text;
  private statusText: Phaser.GameObjects.Text;
  private panelX = 0;
  private panelW = 390;

  constructor(scene: Phaser.Scene) {
    this.frame = scene.add.graphics();
    this.radarGfx = scene.add.graphics();
    this.missileIcon = scene.add.image(0, 34, 'ui_missile').setScale(0.9);

    this.timeText = scene.add
      .text(0, 24, '10:00', {
        fontFamily: PIXEL_FONT,
        fontSize: '18px',
        color: '#ffd66b',
      })
      .setOrigin(1, 0.5);

    this.statusText = scene.add
      .text(0, 46, '접근률 0%', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#94a3b8',
      })
      .setOrigin(1, 0.5);

    this.container = scene.add.container(0, 0, [
      this.frame,
      this.radarGfx,
      this.missileIcon,
      this.timeText,
      this.statusText,
    ]);

    this.resize(scene.scale.width);
  }

  resize(viewW: number): void {
    this.panelW = Math.min(390, Math.max(260, viewW - 20));
    this.panelX = Math.floor((viewW - this.panelW) / 2);

    this.frame.clear();
    this.frame.fillStyle(0x090e16, 0.88);
    this.frame.fillRect(this.panelX, 8, this.panelW, 56);
    this.frame.lineStyle(2, 0x455873);
    this.frame.strokeRect(this.panelX, 8, this.panelW, 56);
    this.frame.fillStyle(0x162230, 0.9);
    this.frame.fillRect(this.panelX + 4, 12, this.panelW - 8, 48);

    this.timeText.setPosition(this.panelX + this.panelW - 14, 24);
    this.statusText.setPosition(this.panelX + this.panelW - 14, 46);
  }

  update(remaining: number, progress: number, frozen: boolean, nowSec: number): void {
    const g = this.radarGfx;
    g.clear();

    const urgent = remaining <= 60;
    const critical = remaining <= 10;
    const startX = this.panelX + 26;
    const endX = this.panelX + this.panelW - 112;
    const baseY = 42;

    // 경고 표시등 LED
    const blink = Math.floor(nowSec * (urgent ? 8 : 2)) % 2 === 0;
    g.fillStyle(frozen ? 0x38bdf8 : blink && urgent ? 0xff2e4c : blink ? 0xff8c32 : 0x3b1a22);
    g.fillRect(this.panelX + 10, 16, 6, 6);

    // 발사 기지 실루엣 (좌)
    g.fillStyle(0x64748b);
    g.fillRect(startX - 8, baseY - 4, 14, 8);
    g.fillRect(startX - 3, baseY - 12, 4, 10);

    // 도시 아이콘 (우)
    g.fillStyle(urgent && blink ? 0xff456a : 0x94a3b8);
    g.fillRect(endX - 4, baseY - 10, 6, 14);
    g.fillRect(endX + 3, baseY - 16, 8, 20);
    g.fillRect(endX + 12, baseY - 8, 6, 12);

    // 점선 궤적 (포물선)
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = startX + (endX - startX) * t;
      const py = baseY - Math.sin(t * Math.PI) * 20;
      g.fillStyle(t <= progress ? 0xff456a : 0x4b5f78, t <= progress ? 0.95 : 0.7);
      g.fillRect(px - 1.5, py - 1.5, 3, 3);
    }

    // 미사일 위치 & 각도 업데이트
    const clamped = Math.max(0, Math.min(1, progress));
    const mx = startX + (endX - startX) * clamped;
    const my = baseY - Math.sin(clamped * Math.PI) * 20;
    const slope = -Math.cos(clamped * Math.PI) * 0.55;
    this.missileIcon.setPosition(mx, my);
    this.missileIcon.setRotation(slope);

    // 카운트다운 텍스트
    this.timeText.setText(formatTime(remaining));
    this.timeText.setColor(
      frozen ? '#38bdf8' : critical ? (blink ? '#ffffff' : '#ff2e4c') : urgent ? '#ff456a' : '#ffd66b'
    );
    this.timeText.setScale(critical ? 1.18 : 1.0);

    const pct = Math.round(clamped * 100);
    this.statusText.setText(frozen ? '⏸ 시간 정지 중' : `접근률 ${pct}%`);
    this.statusText.setColor(frozen ? '#38bdf8' : urgent ? '#ff8da3' : '#94a3b8');
  }
}
