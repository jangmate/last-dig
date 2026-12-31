import { PIXEL_FONT } from '../config';
import type { CharacterId } from '../types';

// 00:00 / 1,000m 핵폭발 충돌 컷신 — 폭발 → 충격파 → (1,000m 도달 시) 지하 주인공 독백

export class ImpactCutscene {
  private scene: Phaser.Scene;
  private gfx: Phaser.GameObjects.Graphics;
  private monoText: Phaser.GameObjects.Text | null = null;
  private heroSprite: Phaser.GameObjects.Sprite | null = null;
  private elapsed = 0;
  private readonly duration: number;
  private reduceFlash: boolean;
  private withMonologue: boolean;
  private characterId: CharacterId;
  private playedBoom = false;
  private onBoom?: () => void;

  constructor(
    scene: Phaser.Scene,
    reduceFlash: boolean,
    onBoom?: () => void,
    withMonologue = false,
    characterId: CharacterId = 'young_man'
  ) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(200);
    this.reduceFlash = reduceFlash;
    this.onBoom = onBoom;
    this.withMonologue = withMonologue;
    this.characterId = characterId;
    this.duration = withMonologue ? 9.2 : 4.6;
  }

  update(dt: number): boolean {
    this.elapsed += dt;
    const t = this.elapsed;
    const g = this.gfx;
    const viewW = this.scene.scale.width;
    const viewH = this.scene.scale.height;
    g.clear();

    // 4.6초 이후: 1,000m 생존자 독백 에필로그
    if (this.withMonologue && t >= 4.6) {
      const mt = t - 4.6;
      g.fillStyle(0x030408, 1);
      g.fillRect(0, 0, viewW, viewH);

      // 어둠 속 희미한 헤드램프 빛
      g.fillStyle(0xfff0c8, 0.08 + Math.sin(mt * 2) * 0.02);
      g.fillCircle(viewW / 2, viewH * 0.44, Math.min(180, viewW * 0.34));

      if (!this.heroSprite) {
        this.heroSprite = this.scene.add
          .sprite(viewW / 2, viewH * 0.46, `player_${this.characterId}`, 0)
          .setScale(2.8)
          .setDepth(205);
        this.heroSprite.play(`${this.characterId}_idle`);
      }

      if (!this.monoText) {
        this.monoText = this.scene.add
          .text(viewW / 2, viewH * 0.66, '', {
            fontFamily: PIXEL_FONT,
            fontSize: viewW < 720 ? '15px' : '18px',
            color: '#e2e8f0',
            align: 'center',
            wordWrap: { width: viewW - 60, useAdvancedWrap: true },
          })
          .setOrigin(0.5)
          .setDepth(206);
      }

      if (mt < 2.2) {
        this.monoText.setText('"지금쯤 핵이 떨어졌을 거 같은데..."');
      } else {
        this.monoText.setText('"지금쯤 핵이 떨어졌을 거 같은데...\n앞으로 어떻게 해야 하지..."');
      }

      if (mt > 3.6) {
        g.fillStyle(0x000000, Math.min(1, (mt - 3.6) / 1.0));
        g.fillRect(0, 0, viewW, viewH);
      }
      return t >= this.duration;
    }

    // 0.0 ~ 0.6초: 짧은 정적 & 붉은 하늘
    if (t < 0.6) {
      g.fillStyle(0x14080b, Math.min(1, t * 2));
      g.fillRect(0, 0, viewW, viewH);
      return false;
    }

    if (!this.playedBoom) {
      this.playedBoom = true;
      this.onBoom?.();
    }

    const bt = t - 0.6;

    // 0.6 ~ 1.2초: 강한 섬광
    if (bt < 0.65) {
      const a = this.reduceFlash ? 0.55 : 1.0;
      g.fillStyle(0xfff9e6, a * (1 - bt / 0.9));
      g.fillRect(0, 0, viewW, viewH);
      return false;
    }

    g.fillStyle(0x21090c);
    g.fillRect(0, 0, viewW, viewH);
    g.fillStyle(0x3b1214);
    g.fillRect(0, 0, viewW, viewH * 0.58);

    const cx = viewW / 2;
    const gy = viewH * 0.6;
    const grow = Math.min(1, (bt - 0.65) / 2.2);

    const shockW = grow * viewW * 1.15;
    g.fillStyle(0xffd66b, (1 - grow) * 0.7);
    g.fillRect(cx - shockW / 2, gy - 12, shockW, 24);
    g.fillStyle(0xffffff, (1 - grow) * 0.6);
    g.fillRect(cx - shockW / 2, gy - 4, shockW, 8);

    const scale = Math.min(1, viewW / 640);
    const stemH = (40 + grow * 170) * (0.75 + scale * 0.25);
    const capW = (90 + grow * 280) * scale;
    const capH = (45 + grow * 110) * scale;
    g.fillStyle(0xff6b2b);
    g.fillRect(cx - (28 + grow * 24) * scale, gy - stemH, (56 + grow * 48) * scale, stemH);
    g.fillStyle(0xffb347);
    g.fillRect(cx - (18 + grow * 14) * scale, gy - stemH, (36 + grow * 28) * scale, stemH);

    g.fillStyle(0x4f2321);
    g.fillRect(cx - capW / 2, gy - stemH - capH * 0.65, capW, capH);
    g.fillStyle(0xd94816);
    g.fillRect(cx - capW * 0.44, gy - stemH - capH * 0.55, capW * 0.88, capH * 0.75);
    g.fillStyle(0xffd66b);
    g.fillRect(cx - capW * 0.3, gy - stemH - capH * 0.4, capW * 0.6, capH * 0.45);

    g.fillStyle(0x160b0a);
    g.fillRect(0, gy, viewW, viewH - gy);
    g.fillStyle(0xff6b2b, 0.75);
    for (let i = -3; i <= 3; i++) {
      const rx = cx + i * 70 * scale;
      const crackH = grow * (90 + Math.abs(i) * 20);
      g.fillRect(rx, gy, 5, crackH);
      g.fillRect(rx - 14, gy + crackH * 0.6, 20, 4);
    }

    if (bt > 2.6) {
      const fade = Math.min(1, (bt - 2.6) / 1.4);
      g.fillStyle(0x000000, fade);
      g.fillRect(0, 0, viewW, viewH);
    }

    return t >= this.duration;
  }

  destroy(): void {
    this.gfx.destroy();
    this.monoText?.destroy();
    this.monoText = null;
    this.heroSprite?.destroy();
    this.heroSprite = null;
  }
}
