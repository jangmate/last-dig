import { PIXEL_FONT, RARITY_COLORS, formatTime } from '../config';
import { ENDING_DEFS, ENDING_ORDER } from '../data/endings';
import { ALL_ITEM_IDS, ITEM_DEFS } from '../data/items';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import { bindViewportResize, syncSceneViewport } from '../utils/viewport';

// 발견 도감 & 통계 / 해금 엔딩 기록 씬 (모바일 세로/가로 반응형)

export class CollectionScene extends Phaser.Scene {
  private tab: 'items' | 'endings' | 'stats' = 'items';
  private uiContainer: Phaser.GameObjects.Container | null = null;
  private content: Phaser.GameObjects.Container | null = null;
  private tabButtons: Map<string, Phaser.GameObjects.Text> = new Map();
  private audio!: AudioSystem;
  private unbindResize: (() => void) | null = null;

  constructor() {
    super('CollectionScene');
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
      this.content = null;
      this.tabButtons.clear();
    });
  }

  private rebuildLayout(): void {
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const margin = isPortrait ? 16 : 42;

    this.uiContainer?.destroy();
    this.tabButtons.clear();

    const frame = this.add.graphics();
    frame.fillStyle(0x111827, 0.9);
    frame.fillRect(margin, margin, vw - margin * 2, vh - margin * 2);
    frame.lineStyle(3, 0x38bdf8);
    frame.strokeRect(margin, margin, vw - margin * 2, vh - margin * 2);

    const title = this.add.text(
      isPortrait ? vw / 2 : 68,
      isPortrait ? margin + 22 : 44,
      '발견 도감 및 기록',
      {
        fontFamily: PIXEL_FONT,
        fontSize: isPortrait ? '19px' : '22px',
        color: '#38bdf8',
      }
    );
    if (isPortrait) title.setOrigin(0.5, 0);

    const children: Phaser.GameObjects.GameObject[] = [frame, title];

    const tabs: { key: 'items' | 'endings' | 'stats'; label: string }[] = [
      { key: 'items', label: '아이템 도감' },
      { key: 'endings', label: '엔딩 컬렉션' },
      { key: 'stats', label: '탐험 기록' },
    ];
    tabs.forEach((t, i) => {
      const tx = isPortrait
        ? Math.round(vw / 2 + (i - 1) * 144)
        : vw - 384 + i * 108;
      const ty = isPortrait ? margin + 62 : 48;
      const btn = this.add
        .text(tx, ty, t.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '12px',
          color: '#e2e8f0',
          backgroundColor: '#1e293b',
          padding: { x: isPortrait ? 12 : 10, y: 6 },
        })
        .setOrigin(isPortrait ? 0.5 : 0, 0)
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', () => {
        this.audio.unlock();
        this.audio.playUiClick();
        this.tab = t.key;
        this.renderTab();
      });
      this.tabButtons.set(t.key, btn);
      children.push(btn);
    });

    const contentX = isPortrait ? margin + 14 : 68;
    const contentY = isPortrait ? margin + 104 : 96;
    this.content = this.add.container(contentX, contentY);
    children.push(this.content);

    const backBtn = this.add
      .text(vw / 2, vh - margin - 30, '← 메인 화면', {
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
    children.push(backBtn);

    this.uiContainer = this.add.container(0, 0, children);
    this.renderTab();
  }

  private renderTab(): void {
    if (!this.content) return;
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const margin = isPortrait ? 16 : 42;
    const contentW = isPortrait ? vw - margin * 2 - 28 : vw - 140;
    const contentY = isPortrait ? margin + 104 : 96;
    const availH = vh - margin - 62 - contentY;

    this.content.removeAll(true);
    this.content.setScale(1);
    const save = saveSystem.getData();

    // 활성 탭 시각 강조
    this.tabButtons.forEach((btn, key) => {
      const active = key === this.tab;
      btn.setStyle({
        backgroundColor: active ? '#0f3046' : '#1e293b',
        color: active ? '#ffd66b' : '#e2e8f0',
      });
    });

    if (this.tab === 'items') {
      const items = ALL_ITEM_IDS.slice(0, 40);
      const cols = isPortrait ? 3 : 5;
      const gapX = 8;
      const gapY = 6;
      const cardW = isPortrait
        ? Math.floor((contentW - gapX * (cols - 1)) / cols)
        : 158;
      const cardH = 34;

      this.content.add(
        this.add.text(
          0,
          -4,
          `발견한 아이템: ${save.discoveredItems.length} / ${ALL_ITEM_IDS.length}`,
          { fontFamily: PIXEL_FONT, fontSize: '11px', color: '#ffd66b' }
        )
      );
      items.forEach((id, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = col * (cardW + gapX);
        const y = 20 + row * (cardH + gapY);
        const found = save.discoveredItems.includes(id);
        const def = ITEM_DEFS[id];

        const bg = this.add.graphics();
        bg.fillStyle(found ? 0x162235 : 0x0f141e);
        bg.fillRect(x, y, cardW, cardH);
        bg.lineStyle(1, found ? 0x4b5f7a : 0x1e293b);
        bg.strokeRect(x, y, cardW, cardH);

        const icon = this.add
          .image(x + 17, y + cardH / 2, def.iconKey)
          .setScale(0.85)
          .setAlpha(found ? 1 : 0.2);
        const label = this.add
          .text(x + 34, y + cardH / 2, found ? def.name : '???', {
            fontFamily: PIXEL_FONT,
            fontSize: '10px',
            color: found ? RARITY_COLORS[def.rarity] : '#475569',
          })
          .setOrigin(0, 0.5);

        this.content!.add([bg, icon, label]);
      });

      const rows = Math.ceil(items.length / cols);
      const totalH = 20 + rows * (cardH + gapY);
      if (isPortrait && totalH > availH) {
        const s = Math.max(0.7, availH / totalH);
        this.content.setScale(s);
        this.content.setX(Math.round((vw - contentW * s) / 2));
      } else {
        this.content.setX(isPortrait ? margin + 14 : 68);
      }
    } else if (this.tab === 'endings') {
      const cardH = isPortrait ? 78 : 56;
      const gap = 10;
      ENDING_ORDER.forEach((eid, idx) => {
        const def = ENDING_DEFS[eid];
        const unlocked = save.unlockedEndings.includes(eid);
        const y = idx * (cardH + gap);
        const bg = this.add.graphics();
        bg.fillStyle(unlocked ? 0x162235 : 0x0f141e);
        bg.fillRect(0, y, contentW, cardH);
        bg.lineStyle(
          2,
          unlocked ? Phaser.Display.Color.HexStringToColor(def.accentColor).color : 0x334155
        );
        bg.strokeRect(0, y, contentW, cardH);

        this.content!.add([
          bg,
          this.add.text(14, y + 10, unlocked ? `${def.code} · ${def.title}` : `${def.code} · 미해금`, {
            fontFamily: PIXEL_FONT,
            fontSize: '14px',
            color: unlocked ? def.accentColor : '#475569',
          }),
          this.add.text(
            14,
            y + 32,
            unlocked ? `"${def.quote}" — ${def.description}` : '아직 도달하지 못한 결말입니다.',
            {
              fontFamily: PIXEL_FONT,
              fontSize: '11px',
              color: unlocked ? '#cbd5e1' : '#334155',
              wordWrap: { width: contentW - 28, useAdvancedWrap: true },
            }
          ),
        ]);
      });
      this.content.setX(isPortrait ? margin + 14 : 68);
    } else {
      const rowW = isPortrait ? contentW : 520;
      const rows = [
        ['최고 도달 깊이', `${save.bestDepth}m`],
        ['최단 클리어 시간', save.fastestClearTime !== null ? formatTime(save.fastestClearTime) : '기록 없음'],
        ['누적 플레이 횟수', `${save.playCount}회`],
        ['보유 골드', `${save.gold}G`],
        ['발견한 아이템', `${save.discoveredItems.length} / ${ALL_ITEM_IDS.length}`],
        ['발견한 유적', `${save.discoveredRuins.length}곳`],
        ['해금한 엔딩', `${save.unlockedEndings.length} / ${ENDING_ORDER.length}`],
      ];
      rows.forEach(([k, v], i) => {
        const y = 20 + i * 44;
        const bg = this.add.graphics();
        bg.fillStyle(0x162030);
        bg.fillRect(0, y, rowW, 36);
        this.content!.add([
          bg,
          this.add.text(18, y + 10, k, {
            fontFamily: PIXEL_FONT,
            fontSize: '13px',
            color: '#94a3b8',
          }),
          this.add
            .text(rowW - 18, y + 10, v, {
              fontFamily: PIXEL_FONT,
              fontSize: '13px',
              color: '#ffd66b',
            })
            .setOrigin(1, 0),
        ]);
      });
      this.content.setX(isPortrait ? margin + 14 : 68);
    }
  }
}
