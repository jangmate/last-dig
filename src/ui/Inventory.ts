import { PIXEL_FONT, RARITY_COLORS } from '../config';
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

    const pick = ITEM_DEFS[state.pickaxeId];
    const hat = ITEM_DEFS[state.helmetId];
    const layer = getLayerByDepth(state.depth);

    this.content.add(
      this.scene.add.text(0, 0, '■ 장착 장비', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#38bdf8',
      })
    );

    const equipLines: { label: string; color: string }[] = [
      { label: `굴착 장비: ${pick.name}`, color: RARITY_COLORS[pick.rarity] },
      { label: `시야 장비: ${hat.name}`, color: RARITY_COLORS[hat.rarity] },
      {
        label: `시야 ${state.targetVisionRadius.toFixed(1)}블록 / 채굴 속도 x${state.miningSpeed.toFixed(2)}`,
        color: '#cbd5e1',
      },
      {
        label: `퀵슬롯 수납: ${state.maxQuickSlots}칸 ${state.maxQuickSlots >= 5 ? '(벨트 장착됨)' : '(벨트로 +2칸)'}`,
        color: '#ffd66b',
      },
    ];
    equipLines.forEach((line, i) => {
      this.content.add(
        this.scene.add.text(4, 24 + i * 21, line.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: line.color,
        })
      );
    });

    this.content.add(
      this.scene.add.text(0, 126, '■ 보유 보조 장비', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#4ade80',
      })
    );
    if (state.equippedGear.length === 0) {
      this.content.add(
        this.scene.add.text(4, 148, '아직 획득한 보조 장비가 없습니다.', {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#64748b',
        })
      );
    } else {
      state.equippedGear.slice(0, 6).forEach((id, i) => {
        const d = ITEM_DEFS[id];
        this.content.add(
          this.scene.add.text(4, 148 + i * 18, `• ${d.name} (${d.description})`, {
            fontFamily: PIXEL_FONT,
            fontSize: '10px',
            color: RARITY_COLORS[d.rarity],
          })
        );
      });
    }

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
      this.scene.add.text(320, 190, `■ 현재 구간: ${layer.name}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffd66b',
      })
    );
    this.content.add(
      this.scene.add.text(
        324,
        214,
        [
          '• 0~40m   수직굴 (로고 & 광부 모자)',
          '• 40~180m 완만 지층 (반짝임 파밍)',
          '• 180~340m 두더지 굴 (고기=체력회복)',
          '• 340~520m 지하 협곡 (높은 낙차+박쥐)',
          '• 520~720m 심층 암반대 (장비 돌파)',
          '• 720~880m 용암 지대 (열기+박쥐)',
          '• 880~1000m 최심층 (심층 괴물)',
        ].join('\n'),
        {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#cbd5e1',
          lineSpacing: 4,
        }
      )
    );
  }
}
