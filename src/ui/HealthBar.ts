import { PIXEL_FONT } from '../config';
import { HELMET_DEFS } from '../data/equipment';
import { ITEM_DEFS } from '../data/items';
import type { PlayerState } from '../types';

// 좌측 상단 체력바, 깊이, 장비, 골드 HUD

export class HealthBar {
  readonly container: Phaser.GameObjects.Container;
  private barFill: Phaser.GameObjects.Graphics;
  private hpText: Phaser.GameObjects.Text;
  private depthText: Phaser.GameObjects.Text;
  private goldText: Phaser.GameObjects.Text;
  private gearText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const bg = scene.add.graphics();
    bg.fillStyle(0x0c111a, 0.84);
    bg.fillRect(0, 0, 228, 78);
    bg.lineStyle(2, 0x3b4961);
    bg.strokeRect(0, 0, 228, 78);
    bg.fillStyle(0x1f2937);
    bg.fillRect(26, 9, 188, 14);

    const heart = scene.add.image(13, 16, 'ui_heart').setScale(1.1);
    const coin = scene.add.image(154, 38, 'ui_coin').setScale(0.95);

    this.barFill = scene.add.graphics();

    this.hpText = scene.add
      .text(120, 16, '100/100', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.depthText = scene.add.text(8, 31, '깊이: 0m', {
      fontFamily: PIXEL_FONT,
      fontSize: '12px',
      color: '#ffd66b',
    });

    this.goldText = scene.add.text(165, 32, '0', {
      fontFamily: PIXEL_FONT,
      fontSize: '11px',
      color: '#ffe07d',
    });

    this.gearText = scene.add.text(8, 52, '', {
      fontFamily: PIXEL_FONT,
      fontSize: '10px',
      color: '#b8c4d9',
    });

    this.container = scene.add.container(10, 10, [
      bg,
      this.barFill,
      heart,
      coin,
      this.hpText,
      this.depthText,
      this.goldText,
      this.gearText,
    ]);
  }

  setPosition(x: number, y: number): void {
    this.container.setPosition(x, y);
  }

  update(state: PlayerState): void {
    const ratio = Math.max(0, Math.min(1, state.hp / Math.max(1, state.maxHp)));
    this.barFill.clear();
    const col = ratio > 0.5 ? 0xff456a : ratio > 0.25 ? 0xff8c32 : 0xff1f44;
    this.barFill.fillStyle(col);
    this.barFill.fillRect(26, 9, Math.round(188 * ratio), 14);
    this.barFill.fillStyle(0xffffff, 0.22);
    this.barFill.fillRect(26, 9, Math.round(188 * ratio), 4);

    this.hpText.setText(`${Math.ceil(state.hp)}/${state.maxHp}`);
    this.depthText.setText(`깊이: ${state.depth}m`);
    this.goldText.setText(`${state.gold}`);
    const pick = ITEM_DEFS[state.pickaxeId]?.name ?? '';
    const hat = HELMET_DEFS[state.helmetId];
    this.gearText.setText(`${pick} · 시야 ${Math.round(state.targetVisionRadius)} (감지 ${Math.round(state.itemDetectRadius)}) ${hat && hat.tier > 0 ? '★' : ''}`);
  }
}
