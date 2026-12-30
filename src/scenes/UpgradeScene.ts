import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT } from '../config';
import { UPGRADE_DEFS, getUpgradeCost } from '../data/upgrades';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import { purchaseUpgrade } from '../systems/UpgradeSystem';

// 영구 강화 상점 씬 (8종 강화, LocalStorage 저장)

export class UpgradeScene extends Phaser.Scene {
  private audio!: AudioSystem;
  private goldText!: Phaser.GameObjects.Text;
  private listContainer!: Phaser.GameObjects.Container;

  constructor() {
    super('UpgradeScene');
  }

  create(): void {
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.cameras.main.setBackgroundColor('#0b1019');

    const frame = this.add.graphics();
    frame.fillStyle(0x111827, 0.9);
    frame.fillRect(42, 26, GAME_WIDTH - 84, GAME_HEIGHT - 52);
    frame.lineStyle(3, 0x4ade80);
    frame.strokeRect(42, 26, GAME_WIDTH - 84, GAME_HEIGHT - 52);

    this.add.text(68, 44, '장비 영구 강화', {
      fontFamily: PIXEL_FONT,
      fontSize: '22px',
      color: '#4ade80',
    });

    this.goldText = this.add
      .text(GAME_WIDTH - 68, 48, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '16px',
        color: '#ffd66b',
      })
      .setOrigin(1, 0);

    this.listContainer = this.add.container(68, 92);
    this.refreshList();

    const backBtn = this.add
      .text(GAME_WIDTH / 2 - 90, GAME_HEIGHT - 56, '← 메인 화면', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#e2e8f0',
        backgroundColor: '#1e293b',
        padding: { x: 18, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    backBtn.on('pointerdown', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.scene.start('TitleScene');
    });

    const playBtn = this.add
      .text(GAME_WIDTH / 2 + 90, GAME_HEIGHT - 56, '출격하기 →', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#ffd66b',
        backgroundColor: '#29374f',
        padding: { x: 18, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    playBtn.on('pointerdown', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.scene.start('IntroScene');
    });
  }

  private refreshList(): void {
    const save = saveSystem.getData();
    this.goldText.setText(`보유 골드: ${save.gold}G`);
    this.listContainer.removeAll(true);

    UPGRADE_DEFS.forEach((def, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col * 416;
      const y = row * 92;
      const lv = saveSystem.getUpgradeLevel(def.id);
      const isMax = lv >= def.maxLevel;
      const cost = getUpgradeCost(def, lv);
      const canBuy = !isMax && save.gold >= cost;

      const card = this.add.graphics();
      card.fillStyle(0x162030, 0.95);
      card.fillRect(x, y, 400, 80);
      card.lineStyle(2, isMax ? 0xffd66b : canBuy ? 0x4ade80 : 0x3b4961);
      card.strokeRect(x, y, 400, 80);

      const title = this.add.text(x + 14, y + 10, `${def.name}  Lv.${lv}/${def.maxLevel}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '13px',
        color: '#ffd66b',
      });
      const desc = this.add.text(x + 14, y + 32, `${def.perLevelLabel} · ${def.description}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#cbd5e1',
      });

      // 레벨 블록 바
      for (let i = 0; i < def.maxLevel; i++) {
        card.fillStyle(i < lv ? 0x4ade80 : 0x263247);
        card.fillRect(x + 14 + i * 24, y + 54, 19, 12);
      }

      const btn = this.add
        .text(x + 386, y + 58, isMax ? '최대' : `${cost}G 강화`, {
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

      this.listContainer.add([card, title, desc, btn]);
    });
  }
}
