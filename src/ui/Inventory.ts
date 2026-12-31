import { PIXEL_FONT, RARITY_COLORS } from '../config';
import { AFFIX_DEFS, GEAR_SLOT_LABELS, GEAR_SLOT_ORDER } from '../data/affixes';
import { ITEM_DEFS } from '../data/items';
import { getLayerByDepth } from '../data/layers';
import type { ItemId, PlayerState } from '../types';

// I / TAB 인벤토리 & 구간 생존 가이드 오버레이

export class InventoryUI {
  readonly container: Phaser.GameObjects.Container;
  private dim: Phaser.GameObjects.Rectangle;
  private panelContainer: Phaser.GameObjects.Container;
  private content: Phaser.GameObjects.Container;
  private visible = false;
  private scene: Phaser.Scene;
  private readonly modalW = 640;
  private readonly modalH = 380;

  constructor(scene: Phaser.Scene, onClose: () => void) {
    this.scene = scene;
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
    panel.lineStyle(3, 0x526582);
    panel.strokeRect(x, y, w, h);
    panel.fillStyle(0x162030);
    panel.fillRect(x + 4, y + 4, w - 8, 34);

    const title = scene.add.text(x + 18, y + 12, '인벤토리 및 생존 정보  [I / TAB / ESC]', {
      fontFamily: PIXEL_FONT,
      fontSize: '14px',
      color: '#ffd66b',
    });

    const closeBtn = scene.add
      .text(x + w - 20, y + 12, '[닫기]', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ff8da3',
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', onClose);

    this.content = scene.add.container(x + 20, y + 52);
    this.panelContainer = scene.add.container(0, 0, [panel, title, closeBtn, this.content]);

    this.container = scene.add
      .container(0, 0, [this.dim, this.panelContainer])
      .setVisible(false)
      .setDepth(120);

    this.layout(scene.scale.width, scene.scale.height);
  }

  layout(viewW: number, viewH: number): void {
    this.dim.setPosition(viewW / 2, viewH / 2);
    this.dim.setSize(viewW, viewH);
    const scale = Math.min(1, (viewW - 20) / this.modalW, (viewH - 20) / this.modalH);
    this.panelContainer.setPosition(viewW / 2, viewH / 2);
    this.panelContainer.setScale(scale);
  }

  isOpen(): boolean {
    return this.visible;
  }

  setOpen(open: boolean, state: PlayerState): void {
    this.visible = open;
    this.container.setVisible(open);
    if (open) this.refresh(state);
  }

  refresh(state: PlayerState): void {
    this.content.removeAll(true);

    const layer = getLayerByDepth(state.depth);

    this.content.add(
      this.scene.add.text(0, 0, `■ RPG 6슬롯 장비 (신규 전리품 ${state.runLootBag.length}개)`, {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#38bdf8',
      })
    );

    GEAR_SLOT_ORDER.forEach((slot, i) => {
      const sy = 24 + i * 42;
      const g = state.rpgSlots[slot];
      if (g) {
        this.content.add([
          this.scene.add.text(
            4,
            sy,
            `[${GEAR_SLOT_LABELS[slot]}] ${g.displayName}${g.fromStash ? ' (창고)' : ''}`,
            {
              fontFamily: PIXEL_FONT,
              fontSize: '10px',
              color: RARITY_COLORS[g.rarity],
              wordWrap: { width: 298, useAdvancedWrap: true },
            }
          ),
          this.scene.add.text(
            10,
            sy + 15,
            g.affixes.length > 0
              ? g.affixes.map((a) => AFFIX_DEFS[a].shortDesc).join(' · ')
              : ITEM_DEFS[g.baseItemId].description,
            {
              fontFamily: PIXEL_FONT,
              fontSize: '8.5px',
              color: '#94a3b8',
              wordWrap: { width: 290, useAdvancedWrap: true },
            }
          ),
        ]);
      } else {
        this.content.add(
          this.scene.add.text(4, sy + 4, `[${GEAR_SLOT_LABELS[slot]}] 비어 있음`, {
            fontFamily: PIXEL_FONT,
            fontSize: '10px',
            color: '#475569',
          })
        );
      }
    });

    this.content.add(
      this.scene.add.text(
        4,
        282,
        `시야 ${state.targetVisionRadius.toFixed(1)} · 감지 ${state.itemDetectRadius.toFixed(1)} · 채굴 x${state.miningSpeed.toFixed(2)} · 슬롯 ${state.maxQuickSlots}칸`,
        {
          fontFamily: PIXEL_FONT,
          fontSize: '9px',
          color: '#ffd66b',
        }
      )
    );

    // 우측: 보유 소비 아이템 / 광석
    this.content.add(
      this.scene.add.text(320, 0, '■ 보유 아이템', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ff8c32',
      })
    );

    const invEntries = (Object.entries(state.inventory) as [ItemId, number][])
      .filter(([id, cnt]) => cnt > 0 && ITEM_DEFS[id]?.stackable)
      .slice(0, 10);

    invEntries.forEach(([id, cnt], i) => {
      const def = ITEM_DEFS[id];
      const col = i >= 5 ? 1 : 0;
      const row = i % 5;
      const ix = 322 + col * 142;
      const iy = 26 + row * 28;
      this.content.add(this.scene.add.image(ix + 10, iy + 8, def.iconKey).setScale(0.8));
      this.content.add(
        this.scene.add.text(ix + 24, iy + 2, `${def.name} x${cnt}`, {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: RARITY_COLORS[def.rarity],
        })
      );
    });

    // 우측 하단: 구간 생존 가이드
    this.content.add(
      this.scene.add.text(320, 174, `■ 현재 구간: ${layer.name}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#ffd66b',
      })
    );
    this.content.add(
      this.scene.add.text(
        324,
        196,
        [
          '• 0~28m   수직굴 (로고 & 광부 모자)',
          '• 28~95m  완만 지층 (반짝임 파밍)',
          '• 95~250m 두더지 굴 (고저차+고기)',
          '• 250~450m 지하 협곡 (무벽 낙하+박쥐)',
          '• 295/515/745m 초경질 단층판 (장비·우회)',
          '• 680~860m 용암 지대 (해자 우회+박쥐)',
          '• 860~1000m 최심층 (1000m 3갈래 분기)',
          '• 1000~2000m 맨틀→지구의 핵 최종보스',
        ].join('\n'),
        {
          fontFamily: PIXEL_FONT,
          fontSize: '9.5px',
          color: '#cbd5e1',
          lineSpacing: 2,
        }
      )
    );
  }
}
