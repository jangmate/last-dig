import { PIXEL_FONT, RARITY_COLORS, formatTime } from '../config';
import { ENDING_DEFS } from '../data/endings';
import { CHARACTER_DEFS } from '../graphics/CharacterSprites';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import type { CharacterId, RunStats } from '../types';
import { bindViewportResize, syncSceneViewport } from '../utils/viewport';

// 결과 및 엔딩 화면 (메타 장비 강화 버튼 제거, 선택 캐릭터 표시)

export class EndingScene extends Phaser.Scene {
  private stats!: RunStats;
  private characterId: CharacterId = 'young_man';
  private audio!: AudioSystem;
  private animGfx!: Phaser.GameObjects.Graphics;
  private uiContainer: Phaser.GameObjects.Container | null = null;
  private timeAcc = 0;
  private unbindResize: (() => void) | null = null;

  constructor() {
    super('EndingScene');
  }

  create(data: { stats: RunStats; characterId?: CharacterId }): void {
    syncSceneViewport(this);
    this.stats = data.stats;
    this.characterId = data.characterId ?? 'young_man';
    this.timeAcc = 0;
    this.audio = new AudioSystem(saveSystem.getSettings());
    const def = ENDING_DEFS[this.stats.endingId];
    this.cameras.main.setBackgroundColor(def.bgColor);

    this.animGfx = this.add.graphics().setDepth(1);
    this.rebuildLayout();

    this.unbindResize = bindViewportResize(this, () => this.rebuildLayout());

    this.input.keyboard?.once('keydown-R', () => {
      this.scene.start('GameScene', { characterId: this.characterId });
    });

    this.events.once('shutdown', () => {
      this.unbindResize?.();
      this.unbindResize = null;
      this.uiContainer?.destroy();
      this.uiContainer = null;
    });
  }

  private rebuildLayout(): void {
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const def = ENDING_DEFS[this.stats.endingId];
    const charDef = CHARACTER_DEFS[this.characterId];

    this.uiContainer?.destroy();

    const children: Phaser.GameObjects.GameObject[] = [];

    const topY = isPortrait ? Math.max(54, Math.round(vh * 0.08)) : 46;
    children.push(
      this.add
        .text(vw / 2, topY, `${def.code} · ${def.title}`, {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '22px' : '26px',
          color: def.accentColor,
          align: 'center',
          wordWrap: { width: vw - 36, useAdvancedWrap: true },
        })
        .setOrigin(0.5),
      this.add
        .text(vw / 2, topY + 38, `"${def.quote}"`, {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '13px' : '15px',
          color: '#fff4d6',
          align: 'center',
          wordWrap: { width: vw - 44, useAdvancedWrap: true },
        })
        .setOrigin(0.5),
      this.add
        .text(vw / 2, topY + 74, def.description, {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: vw - 44, useAdvancedWrap: true },
        })
        .setOrigin(0.5)
    );

    const panelW = Math.min(480, vw - 32);
    const panelH = 190;
    const px = Math.round((vw - panelW) / 2);
    const py = isPortrait ? Math.round(vh * 0.42) : 244;

    const panel = this.add.graphics();
    panel.fillStyle(0x0b1019, 0.9);
    panel.fillRect(px, py, panelW, panelH);
    panel.lineStyle(2, Phaser.Display.Color.HexStringToColor(def.accentColor).color);
    panel.strokeRect(px, py, panelW, panelH);
    children.push(panel);

    const rows = [
      ['생존자', `${charDef.name} (${charDef.role})`],
      ['최대 도달 깊이', `${this.stats.maxDepth}m${this.stats.isNewBestDepth ? ' ★' : ''}`],
      ['플레이 시간', `${formatTime(this.stats.playTime)}${this.stats.isNewBestTime ? ' ★' : ''}`],
      ['파괴한 블록', `${this.stats.blocksMined}개`],
      ['획득한 장비/아이템', `${this.stats.itemsFound}개`],
      ['보관함 저장', `${this.stats.extractedItems?.length ?? 0}개`],
    ];

    const colW = Math.floor((panelW - 32) / 2);
    rows.forEach(([k, v], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const rx = px + 18 + col * colW;
      const ry = py + 16 + row * 40;
      children.push(
        this.add.text(rx, ry, k, { fontFamily: PIXEL_FONT, fontSize: '10px', color: '#94a3b8' }),
        this.add.text(rx, ry + 14, v, { fontFamily: PIXEL_FONT, fontSize: '12px', color: '#ffd66b' })
      );
    });

    // 추출된 전리품 또는 시체 회수 안내
    const extracted = this.stats.extractedItems ?? [];
    if (extracted.length > 0) {
      const topLoot = extracted.slice(0, 2);
      const summary = topLoot.map((it) => it.displayName).join(', ');
      children.push(
        this.add
          .text(
            vw / 2,
            py + panelH - 28,
            `보관함 영구 저장: ${summary}${extracted.length > 2 ? ` 외 ${extracted.length - 2}개` : ''}`,
            {
              fontFamily: PIXEL_FONT,
              fontSize: '9px',
              color: RARITY_COLORS[topLoot[0].rarity],
              align: 'center',
              wordWrap: { width: panelW - 24, useAdvancedWrap: true },
            }
          )
          .setOrigin(0.5)
      );
    } else if (this.stats.corpseLostItem) {
      children.push(
        this.add
          .text(
            vw / 2,
            py + panelH - 28,
            `다음 판 시체에 ${this.stats.corpseLostItem.displayName}이(가) 남았습니다!`,
            {
              fontFamily: PIXEL_FONT,
              fontSize: '9px',
              color: '#ff8da3',
              align: 'center',
              wordWrap: { width: panelW - 24, useAdvancedWrap: true },
            }
          )
          .setOrigin(0.5)
      );
    }

    const gap = isPortrait ? 10 : 16;
    const btnY = isPortrait ? Math.min(vh - 58, py + panelH + 54) : vh - 54;
    const btns: { label: string; color: string; action: () => void }[] = [
      {
        label: isPortrait ? '다시 도전' : '다시 도전 (R)',
        color: '#ffd66b',
        action: () => {
          this.audio.unlock();
          this.scene.start('GameScene', { characterId: this.characterId });
        },
      },
      {
        label: '생존자 보관함',
        color: '#4ade80',
        action: () => {
          this.audio.unlock();
          this.scene.start('StashScene', { quickRetry: true, characterId: this.characterId });
        },
      },
      {
        label: '메인 화면',
        color: '#38bdf8',
        action: () => {
          this.audio.unlock();
          this.scene.start('TitleScene');
        },
      },
    ];

    const totalBtnW = isPortrait ? vw - 32 : 460;
    btns.forEach((b, i) => {
      const bx = vw / 2 + (i - 1) * ((totalBtnW - gap) / 3);
      const t = this.add
        .text(bx, btnY, b.label, {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '11px' : '13px',
          color: b.color,
          backgroundColor: '#1a2436',
          padding: { x: isPortrait ? 10 : 16, y: 9 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setStyle({ backgroundColor: '#293852' }));
      t.on('pointerout', () => t.setStyle({ backgroundColor: '#1a2436' }));
      t.on('pointerdown', b.action);
      children.push(t);
    });

    this.uiContainer = this.add.container(0, 0, children).setDepth(10);
  }

  update(_t: number, delta: number): void {
    this.timeAcc += delta / 1000;
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const g = this.animGfx;
    g.clear();
    const cx = vw / 2;
    const cy = isPortrait ? Math.round(vh * 0.31) : 192;

    const eid = this.stats.endingId;
    if (eid === 'too_late') {
      g.fillStyle(0xff4526, 0.25 + Math.sin(this.timeAcc * 3) * 0.08);
      g.fillCircle(cx, cy, 56);
      g.fillStyle(0x475569);
      g.fillRect(cx - 26, cy - 28, 52, 24);
      g.fillRect(cx - 10, cy - 4, 20, 32);
      g.fillStyle(0xff8c32);
      g.fillRect(cx - 60, cy + 28, 120, 4);
    } else if (eid === 'tombstone') {
      g.fillStyle(0x64748b);
      g.fillRect(cx - 22, cy - 24, 44, 52);
      g.fillRect(cx - 14, cy - 32, 28, 10);
      g.fillStyle(0x1e293b);
      g.fillRect(cx - 12, cy - 8, 24, 4);
      g.fillRect(cx - 8, cy + 4, 16, 4);
      g.fillStyle(0x7c5132);
      g.fillRect(cx + 28, cy - 10, 6, 40);
      g.fillStyle(0x94a3b8);
      g.fillRect(cx + 18, cy - 14, 24, 6);
    } else {
      g.fillStyle(0x38bdf8, 0.22 + Math.sin(this.timeAcc * 2) * 0.06);
      g.fillCircle(cx, cy, 52);
      g.fillStyle(0xfff0c8, 0.45);
      g.fillCircle(cx, cy - 8, 16);
    }
  }
}
