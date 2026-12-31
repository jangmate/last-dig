import { PIXEL_FONT, formatTime } from '../config';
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

    const panelW = Math.min(460, vw - 32);
    const panelH = 160;
    const px = Math.round((vw - panelW) / 2);
    const py = isPortrait ? Math.round(vh * 0.45) : 262;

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
      ['남은 시간', formatTime(this.stats.remainingTime)],
    ];

    const colW = Math.floor((panelW - 32) / 2);
    rows.forEach(([k, v], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const rx = px + 18 + col * colW;
      const ry = py + 22 + row * 44;
      children.push(
        this.add.text(rx, ry, k, { fontFamily: PIXEL_FONT, fontSize: '10px', color: '#94a3b8' }),
        this.add.text(rx, ry + 15, v, { fontFamily: PIXEL_FONT, fontSize: '12px', color: '#ffd66b' })
      );
    });

    const spacing = isPortrait ? 92 : 110;
    const btnY = isPortrait ? Math.min(vh - 64, py + panelH + 62) : vh - 56;
    const btns: { label: string; x: number; color: string; action: () => void }[] = [
      {
        label: isPortrait ? '다시 도전' : '다시 도전 (R)',
        x: vw / 2 - spacing,
        color: '#ffd66b',
        action: () => {
          this.audio.unlock();
          this.scene.start('GameScene', { characterId: this.characterId });
        },
      },
      {
        label: '메인 화면',
        x: vw / 2 + spacing,
        color: '#38bdf8',
        action: () => {
          this.audio.unlock();
          this.scene.start('TitleScene');
        },
      },
    ];

    btns.forEach((b) => {
      const t = this.add
        .text(b.x, btnY, b.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '13px',
          color: b.color,
          backgroundColor: '#1a2436',
          padding: { x: 18, y: 9 },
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
