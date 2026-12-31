import { PIXEL_FONT } from '../config';
import { ITEM_DEFS } from '../data/items';
import type { PlayerState } from '../types';

// 하단 중앙 가변 아이템 퀵슬롯 HUD (기본 3칸 → 유틸리티 벨트 획득 시 5칸 확장)

export class QuickSlotHUD {
  readonly container: Phaser.GameObjects.Container;
  private framesGfx: Phaser.GameObjects.Graphics;
  private icons: Phaser.GameObjects.Image[] = [];
  private keyLabels: Phaser.GameObjects.Text[] = [];
  private counts: Phaser.GameObjects.Text[] = [];
  private hits: Phaser.GameObjects.Zone[] = [];
  private nameLabel: Phaser.GameObjects.Text;
  private viewW = 960;
  private startY = 0;
  private readonly slotSize = 44;
  private readonly gap = 6;
  private mobilePadActive = false;

  constructor(scene: Phaser.Scene, onSelect?: (idx: number) => void) {
    this.framesGfx = scene.add.graphics();
    const children: Phaser.GameObjects.GameObject[] = [this.framesGfx];

    for (let i = 0; i < 5; i++) {
      const keyLbl = scene.add.text(0, 0, `${i + 1}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#94a3b8',
      });
      const cntLbl = scene.add
        .text(0, 0, '', {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#ffffff',
        })
        .setOrigin(1, 1);
      const hit = scene.add
        .zone(0, 0, this.slotSize, this.slotSize)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => onSelect?.(i));

      const icon = scene.add
        .image(0, 0, 'ui_coin')
        .setScale(1.15)
        .setVisible(false);

      this.icons.push(icon);
      this.keyLabels.push(keyLbl);
      this.counts.push(cntLbl);
      this.hits.push(hit);
      children.push(icon, keyLbl, cntLbl, hit);
    }

    this.nameLabel = scene.add
      .text(0, 0, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#e2e8f0',
      })
      .setOrigin(0.5);
    children.push(this.nameLabel);

    this.container = scene.add.container(0, 0, children);
    this.resize(scene.scale.width, scene.scale.height, false);
  }

  resize(viewW: number, viewH: number, mobilePadActive: boolean): void {
    this.viewW = viewW;
    this.mobilePadActive = mobilePadActive;
    this.startY = viewW < 720 ? viewH - 352 : viewH - 54;
    this.nameLabel.setPosition(viewW / 2, this.startY - 12);
  }

  update(state: PlayerState): void {
    const g = this.framesGfx;
    g.clear();

    const activeCount = state.maxQuickSlots;
    const totalW = this.slotSize * activeCount + this.gap * (activeCount - 1);
    const startX = Math.floor((this.viewW - totalW) / 2);

    for (let i = 0; i < 5; i++) {
      const visible = i < activeCount;
      this.keyLabels[i].setVisible(visible);
      this.counts[i].setVisible(visible);
      this.hits[i].setActive(visible).setVisible(visible);

      if (!visible) {
        this.icons[i].setVisible(false);
        continue;
      }

      const sx = startX + i * (this.slotSize + this.gap);
      this.keyLabels[i].setPosition(sx + 4, this.startY + 3);
      this.counts[i].setPosition(sx + this.slotSize - 4, this.startY + this.slotSize - 4);
      this.hits[i].setPosition(sx + this.slotSize / 2, this.startY + this.slotSize / 2);
      this.icons[i].setPosition(sx + this.slotSize / 2, this.startY + this.slotSize / 2);

      const selected = state.selectedSlot === i;
      g.fillStyle(selected ? 0x1e2b40 : 0x0c111a, 0.84);
      g.fillRect(sx, this.startY, this.slotSize, this.slotSize);
      g.lineStyle(selected ? 3 : 2, selected ? 0xffd66b : 0x3b4961);
      g.strokeRect(sx, this.startY, this.slotSize, this.slotSize);

      const entry = state.quickSlots[i];
      const icon = this.icons[i];
      const cnt = this.counts[i];
      if (entry && entry.count > 0) {
        const def = ITEM_DEFS[entry.itemId];
        icon.setTexture(def.iconKey).setVisible(true);
        cnt.setText(`${entry.count}`);
      } else {
        icon.setVisible(false);
        cnt.setText('');
      }
    }

    const sel = state.quickSlots[state.selectedSlot];
    if (sel) {
      const def = ITEM_DEFS[sel.itemId];
      const prefix = this.mobilePadActive ? '' : '[우클릭] ';
      this.nameLabel.setText(`${prefix}${def.name} · ${def.consumableEffect ?? def.description}`);
    } else {
      this.nameLabel.setText('');
    }
  }
}
