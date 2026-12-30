import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT, RARITY_COLORS, formatTime } from '../config';
import { ENDING_DEFS, ENDING_ORDER } from '../data/endings';
import { ALL_ITEM_IDS, ITEM_DEFS } from '../data/items';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';

// 발견 도감 & 통계 / 해금 엔딩 기록 씬

export class CollectionScene extends Phaser.Scene {
  private tab: 'items' | 'endings' | 'stats' = 'items';
  private content!: Phaser.GameObjects.Container;
  private audio!: AudioSystem;

  constructor() {
    super('CollectionScene');
  }

  create(): void {
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.cameras.main.setBackgroundColor('#0b1019');

    const frame = this.add.graphics();
    frame.fillStyle(0x111827, 0.9);
    frame.fillRect(42, 26, GAME_WIDTH - 84, GAME_HEIGHT - 52);
    frame.lineStyle(3, 0x38bdf8);
    frame.strokeRect(42, 26, GAME_WIDTH - 84, GAME_HEIGHT - 52);

    this.add.text(68, 44, '발견 도감 및 기록', {
      fontFamily: PIXEL_FONT,
      fontSize: '22px',
      color: '#38bdf8',
    });

    const tabs: { key: 'items' | 'endings' | 'stats'; label: string }[] = [
      { key: 'items', label: '아이템 도감' },
      { key: 'endings', label: '엔딩 컬렉션' },
      { key: 'stats', label: '탐험 기록' },
    ];
    tabs.forEach((t, i) => {
      const btn = this.add
        .text(GAME_WIDTH - 384 + i * 108, 48, t.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '12px',
          color: '#e2e8f0',
          backgroundColor: '#1e293b',
          padding: { x: 10, y: 6 },
        })
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', () => {
        this.audio.unlock();
        this.audio.playUiClick();
        this.tab = t.key;
        this.renderTab();
      });
    });

    this.content = this.add.container(68, 96);
    this.renderTab();

    const backBtn = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 56, '← 메인 화면', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#e2e8f0',
        backgroundColor: '#1e293b',
        padding: { x: 20, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    backBtn.on('pointerdown', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.scene.start('TitleScene');
    });
  }

  private renderTab(): void {
    this.content.removeAll(true);
    const save = saveSystem.getData();

    if (this.tab === 'items') {
      this.content.add(
        this.add.text(
          0,
          -4,
          `발견한 아이템: ${save.discoveredItems.length} / ${ALL_ITEM_IDS.length}`,
          { fontFamily: PIXEL_FONT, fontSize: '11px', color: '#ffd66b' }
        )
      );
      ALL_ITEM_IDS.slice(0, 40).forEach((id, idx) => {
        const col = idx % 5;
        const row = Math.floor(idx / 5);
        const x = col * 166;
        const y = 20 + row * 40;
        const found = save.discoveredItems.includes(id);
        const def = ITEM_DEFS[id];

        const bg = this.add.graphics();
        bg.fillStyle(found ? 0x162235 : 0x0f141e);
        bg.fillRect(x, y, 158, 34);
        bg.lineStyle(1, found ? 0x4b5f7a : 0x1e293b);
        bg.strokeRect(x, y, 158, 34);

        const icon = this.add
          .image(x + 18, y + 17, def.iconKey)
          .setScale(0.9)
          .setAlpha(found ? 1 : 0.2);
        const label = this.add
          .text(x + 36, y + 17, found ? def.name : '???', {
            fontFamily: PIXEL_FONT,
            fontSize: '10px',
            color: found ? RARITY_COLORS[def.rarity] : '#475569',
          })
          .setOrigin(0, 0.5);

        this.content.add([bg, icon, label]);
      });
    } else if (this.tab === 'endings') {
      ENDING_ORDER.forEach((eid, idx) => {
        const def = ENDING_DEFS[eid];
        const unlocked = save.unlockedEndings.includes(eid);
        const y = idx * 66;
        const bg = this.add.graphics();
        bg.fillStyle(unlocked ? 0x162235 : 0x0f141e);
        bg.fillRect(0, y, GAME_WIDTH - 140, 56);
        bg.lineStyle(2, unlocked ? Phaser.Display.Color.HexStringToColor(def.accentColor).color : 0x334155);
        bg.strokeRect(0, y, GAME_WIDTH - 140, 56);

        this.content.add([
          bg,
          this.add.text(16, y + 10, unlocked ? `${def.code} · ${def.title}` : `${def.code} · 미해금`, {
            fontFamily: PIXEL_FONT,
            fontSize: '14px',
            color: unlocked ? def.accentColor : '#475569',
          }),
          this.add.text(
            16,
            y + 32,
            unlocked ? `"${def.quote}" — ${def.description}` : '아직 도달하지 못한 결말입니다.',
            {
              fontFamily: PIXEL_FONT,
              fontSize: '11px',
              color: unlocked ? '#cbd5e1' : '#334155',
            }
          ),
        ]);
      });
    } else {
      const rows = [
        ['최고 도달 깊이', `${save.bestDepth}m`],
        ['최단 클리어 시간', save.fastestClearTime !== null ? formatTime(save.fastestClearTime) : '기록 없음'],
        ['누적 플레이 횟수', `${save.playCount}회`],
        ['보유 골드', `${save.gold}G`],
        ['발견한 아이템', `${save.discoveredItems.length} / ${ALL_ITEM_IDS.length}`],
        ['발견한 유적', `${save.discoveredRuins.length}곳`],
        ['해금한 엔딩', `${save.unlockedEndings.length} / 5`],
      ];
      rows.forEach(([k, v], i) => {
        const y = 20 + i * 44;
        const bg = this.add.graphics();
        bg.fillStyle(0x162030);
        bg.fillRect(0, y, 520, 36);
        this.content.add([
          bg,
          this.add.text(18, y + 10, k, {
            fontFamily: PIXEL_FONT,
            fontSize: '13px',
            color: '#94a3b8',
          }),
          this.add
            .text(500, y + 10, v, {
              fontFamily: PIXEL_FONT,
              fontSize: '13px',
              color: '#ffd66b',
            })
            .setOrigin(1, 0),
        ]);
      });
    }
  }
}
