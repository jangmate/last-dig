import { PIXEL_FONT } from '../config';
import { UPGRADE_DEFS, getUpgradeCost } from '../data/upgrades';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import { purchaseUpgrade } from '../systems/UpgradeSystem';
import { bindViewportResize, syncSceneViewport } from '../utils/viewport';

// 영구 강화 상점 씬 (8종 강화, LocalStorage 저장, 모바일 세로/가로 반응형)

export class UpgradeScene extends Phaser.Scene {
  private audio!: AudioSystem;
  private uiContainer: Phaser.GameObjects.Container | null = null;
  private listContainer: Phaser.GameObjects.Container | null = null;
  private goldText: Phaser.GameObjects.Text | null = null;
  private unbindResize: (() => void) | null = null;

  constructor() {
    super('UpgradeScene');
  }

  create(): void {
    syncSceneViewport(this);
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.cameras.main.setBackgroundColor('#0b1019');

    this.rebuildLayout();
    this.unbindResize = bindViewportResize(this, () => this.rebuildLayout());

    this.events.once('shutdown', () => {
      this.unbindResize?.();
      this.unbindResize = null;
      this.uiContainer?.destroy();
      this.uiContainer = null;
      this.listContainer = null;
      this.goldText = null;
    });
  }

  private rebuildLayout(): void {
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const margin = isPortrait ? 16 : 42;

    this.uiContainer?.destroy();

    const frame = this.add.graphics();
    frame.fillStyle(0x111827, 0.9);
    frame.fillRect(margin, margin, vw - margin * 2, vh - margin * 2);
    frame.lineStyle(3, 0x4ade80);
    frame.strokeRect(margin, margin, vw - margin * 2, vh - margin * 2);

    const title = this.add.text(margin + (isPortrait ? 16 : 26), margin + 18, '장비 영구 강화', {
      fontFamily: PIXEL_FONT,
      fontSize: isPortrait ? '19px' : '22px',
      color: '#4ade80',
    });

    this.goldText = this.add
      .text(vw - margin - (isPortrait ? 16 : 26), margin + 22, '', {
        fontFamily: PIXEL_FONT,
        fontSize: isPortrait ? '14px' : '16px',
        color: '#ffd66b',
      })
      .setOrigin(1, 0);

    const listX = margin + (isPortrait ? 12 : 26);
    const listY = isPortrait ? margin + 68 : 92;
    this.listContainer = this.add.container(listX, listY);

    const btnY = vh - margin - 30;
    const backBtn = this.add
      .text(vw / 2 - (isPortrait ? 82 : 90), btnY, '← 메인 화면', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#e2e8f0',
        backgroundColor: '#1e293b',
        padding: { x: isPortrait ? 14 : 18, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    backBtn.on('pointerdown', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.scene.start('TitleScene');
    });

    const playBtn = this.add
      .text(vw / 2 + (isPortrait ? 82 : 90), btnY, '출격하기 →', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#ffd66b',
        backgroundColor: '#29374f',
        padding: { x: isPortrait ? 14 : 18, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    playBtn.on('pointerdown', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.scene.start('IntroScene');
    });

    this.uiContainer = this.add.container(0, 0, [
      frame,
      title,
      this.goldText,
      this.listContainer,
      backBtn,
      playBtn,
    ]);

    this.refreshList();
  }

  private refreshList(): void {
    if (!this.listContainer || !this.goldText) return;
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const margin = isPortrait ? 16 : 42;
    const save = saveSystem.getData();
    this.goldText.setText(`보유 골드: ${save.gold}G`);
    this.listContainer.removeAll(true);

    const cardW = isPortrait ? vw - 56 : 400;
    const cardH = isPortrait ? 74 : 80;
    const gap = isPortrait ? 8 : 12;

    UPGRADE_DEFS.forEach((def, idx) => {
      const col = isPortrait ? 0 : idx % 2;
      const row = isPortrait ? idx : Math.floor(idx / 2);
      const x = isPortrait ? 0 : col * 416;
      const y = row * (cardH + gap);
      const lv = saveSystem.getUpgradeLevel(def.id);
      const isMax = lv >= def.maxLevel;
      const cost = getUpgradeCost(def, lv);
      const canBuy = !isMax && save.gold >= cost;

      const card = this.add.graphics();
      card.fillStyle(0x162030, 0.95);
      card.fillRect(x, y, cardW, cardH);
      card.lineStyle(2, isMax ? 0xffd66b : canBuy ? 0x4ade80 : 0x3b4961);
      card.strokeRect(x, y, cardW, cardH);

      const title = this.add.text(x + 14, y + 9, `${def.name}  Lv.${lv}/${def.maxLevel}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '13px',
        color: '#ffd66b',
      });
      const desc = this.add.text(x + 14, y + 30, `${def.perLevelLabel} · ${def.description}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#cbd5e1',
      });

      // 레벨 블록 바
      for (let i = 0; i < def.maxLevel; i++) {
        card.fillStyle(i < lv ? 0x4ade80 : 0x263247);
        card.fillRect(x + 14 + i * 24, y + (isPortrait ? 50 : 54), 19, 12);
      }

      const btn = this.add
        .text(x + cardW - 14, y + cardH - 22, isMax ? '최대' : `${cost}G 강화`, {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: isMax ? '#ffd66b' : canBuy ? '#0b1019' : '#64748b',
          backgroundColor: isMax ? '#2e2612' : canBuy ? '#4ade80' : '#1e293b',
          padding: { x: 10, y: 5 },
        })
        .setOrigin(1, 0.5);

      if (canBuy) {
        btn.setInteractive({ useHandCursor: true });
        btn.on('pointerdown', () => {
          this.audio.unlock();
          if (purchaseUpgrade(def.id)) {
            this.audio.playEquip();
            this.refreshList();
          }
        });
      }

      this.listContainer!.add([card, title, desc, btn]);
    });

    // 세로 화면 높이가 작을 때 리스트가 하단 버튼을 침범하지 않도록 자동 스케일
    if (isPortrait) {
      const totalH = UPGRADE_DEFS.length * (cardH + gap) - gap;
      const listY = margin + 68;
      const availH = vh - margin - 62 - listY;
      const s = Math.min(1, availH / Math.max(1, totalH));
      this.listContainer.setScale(s);
      const renderedW = cardW * s;
      this.listContainer.setX(Math.round((vw - renderedW) / 2));
    } else {
      this.listContainer.setScale(1);
    }
  }
}
