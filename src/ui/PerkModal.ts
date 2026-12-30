import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT } from '../config';
import type { PerkDef, PerkId } from '../types';

// 지층 돌파 시 뜨는 3지선다 전략 특전 선택 모달 ([1 / 2 / 3] 또는 클릭)

export class PerkModalUI {
  readonly container: Phaser.GameObjects.Container;
  private scene: Phaser.Scene;
  private cardsContainer: Phaser.GameObjects.Container;
  private headerText: Phaser.GameObjects.Text;
  private visible = false;
  private choices: PerkDef[] = [];
  private onPick: (id: PerkId) => void;

  constructor(scene: Phaser.Scene, onPick: (id: PerkId) => void) {
    this.scene = scene;
    this.onPick = onPick;

    const dim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x04070d, 0.78)
      .setInteractive();

    const headerBg = scene.add.graphics();
    headerBg.fillStyle(0x0c1320, 0.96);
    headerBg.fillRect(GAME_WIDTH / 2 - 260, 76, 520, 56);
    headerBg.lineStyle(3, 0xffd66b);
    headerBg.strokeRect(GAME_WIDTH / 2 - 260, 76, 520, 56);

    this.headerText = scene.add
      .text(GAME_WIDTH / 2, 104, '전략 특전 선택', {
        fontFamily: PIXEL_FONT,
        fontSize: '18px',
        color: '#ffd66b',
      })
      .setOrigin(0.5);

    const hint = scene.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 86, '카드 클릭 또는 키보드 [1 / 2 / 3] 으로 선택', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    this.cardsContainer = scene.add.container(0, 0);
    this.container = scene.add
      .container(0, 0, [dim, headerBg, this.headerText, this.cardsContainer, hint])
      .setVisible(false)
      .setDepth(140);
  }

  isOpen(): boolean {
    return this.visible;
  }

  open(depth: number, choices: PerkDef[]): void {
    this.choices = choices;
    this.visible = true;
    this.headerText.setText(`지하 ${depth}m 돌파! · 전략 특전 선택`);
    this.cardsContainer.removeAll(true);

    const cardW = 224;
    const cardH = 228;
    const gap = 22;
    const totalW = choices.length * cardW + Math.max(0, choices.length - 1) * gap;
    const startX = Math.floor((GAME_WIDTH - totalW) / 2);
    const startY = 166;

    choices.forEach((perk, idx) => {
      const cx = startX + idx * (cardW + gap);
      const colHex = Phaser.Display.Color.HexStringToColor(perk.color).color;

      const bg = this.scene.add.graphics();
      const drawCard = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x1b273b : 0x0f1624, 0.98);
        bg.fillRect(cx, startY, cardW, cardH);
        bg.lineStyle(hover ? 4 : 2, hover ? 0xffffff : colHex);
        bg.strokeRect(cx, startY, cardW, cardH);
        bg.fillStyle(colHex, 0.2);
        bg.fillRect(cx + 4, startY + 4, cardW - 8, 30);
      };
      drawCard(false);

      const badge = this.scene.add
        .text(cx + 14, startY + 19, `[${idx + 1}] ${perk.categoryLabel}`, {
          fontFamily: PIXEL_FONT,
          fontSize: '12px',
          color: perk.color,
        })
        .setOrigin(0, 0.5);

      const title = this.scene.add
        .text(cx + cardW / 2, startY + 78, perk.name, {
          fontFamily: PIXEL_FONT,
          fontSize: '16px',
          color: '#ffffff',
          align: 'center',
        })
        .setOrigin(0.5);

      const desc = this.scene.add
        .text(cx + cardW / 2, startY + 136, perk.description, {
          fontFamily: PIXEL_FONT,
          fontSize: '12px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: cardW - 30 },
          lineSpacing: 6,
        })
        .setOrigin(0.5);

      const pickLbl = this.scene.add
        .text(cx + cardW / 2, startY + cardH - 28, '선택하기', {
          fontFamily: PIXEL_FONT,
          fontSize: '12px',
          color: perk.color,
          backgroundColor: '#1a2436',
          padding: { x: 14, y: 5 },
        })
        .setOrigin(0.5);

      const hit = this.scene.add
        .zone(cx + cardW / 2, startY + cardH / 2, cardW, cardH)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => {
        drawCard(true);
        title.setScale(1.05);
      });
      hit.on('pointerout', () => {
        drawCard(false);
        title.setScale(1.0);
      });
      hit.on('pointerdown', () => {
        this.selectIndex(idx);
      });

      this.cardsContainer.add([bg, badge, title, desc, pickLbl, hit]);
    });

    this.container.setVisible(true);
  }

  selectIndex(idx: number): boolean {
    if (!this.visible || !this.choices[idx]) return false;
    const picked = this.choices[idx].id;
    this.close();
    this.onPick(picked);
    return true;
  }

  close(): void {
    this.visible = false;
    this.container.setVisible(false);
  }
}
