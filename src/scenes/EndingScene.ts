import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT, formatTime } from '../config';
import { ENDING_DEFS } from '../data/endings';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import type { RunStats } from '../types';

// 5종 멀티 엔딩 연출 및 결과/통계/재시작 화면

export class EndingScene extends Phaser.Scene {
  private stats!: RunStats;
  private audio!: AudioSystem;
  private animGfx!: Phaser.GameObjects.Graphics;
  private timeAcc = 0;

  constructor() {
    super('EndingScene');
  }

  create(data: { stats: RunStats }): void {
    this.stats = data.stats;
    this.timeAcc = 0;
    this.audio = new AudioSystem(saveSystem.getSettings());
    const def = ENDING_DEFS[this.stats.endingId];
    this.cameras.main.setBackgroundColor(def.bgColor);

    this.animGfx = this.add.graphics().setDepth(1);

    // 타이틀 헤더
    this.add
      .text(GAME_WIDTH / 2, 46, `${def.code} · ${def.title}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '26px',
        color: def.accentColor,
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.add
      .text(GAME_WIDTH / 2, 82, `"${def.quote}"`, {
        fontFamily: PIXEL_FONT,
        fontSize: '15px',
        color: '#fff4d6',
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.add
      .text(GAME_WIDTH / 2, 106, def.description, {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5)
      .setDepth(10);

    // 결과 통계 패널
    const px = GAME_WIDTH / 2 - 230;
    const py = 248;
    const panel = this.add.graphics().setDepth(9);
    panel.fillStyle(0x0b1019, 0.9);
    panel.fillRect(px, py, 460, 192);
    panel.lineStyle(2, Phaser.Display.Color.HexStringToColor(def.accentColor).color);
    panel.strokeRect(px, py, 460, 192);

    const coreCount = this.stats.relicsCollected.filter((r) => r !== 'ancient_core').length;
    const rows = [
      ['최대 도달 깊이', `${this.stats.maxDepth}m${this.stats.isNewBestDepth ? ' ★ 최고 기록!' : ''}`],
      ['플레이 시간', `${formatTime(this.stats.playTime)}${this.stats.isNewBestTime ? ' ★ 최단 기록!' : ''}`],
      ['파괴한 블록', `${this.stats.blocksMined}개`],
      ['획득한 광물', `${this.stats.oresCollected}개`],
      ['획득한 아이템', `${this.stats.itemsFound}개`],
      ['발견한 유적', `${this.stats.ruinsFound}곳`],
      ['핵심 유물', `${coreCount} / 3${this.stats.relicsCollected.includes('ancient_core') ? ' (+코어)' : ''}`],
      ['획득한 골드', `+${this.stats.goldEarned}G (총 ${saveSystem.getData().gold}G)`],
    ];

    rows.forEach(([k, v], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const rx = px + 22 + col * 224;
      const ry = py + 22 + row * 40;
      this.add.text(rx, ry, k, { fontFamily: PIXEL_FONT, fontSize: '10px', color: '#94a3b8' }).setDepth(10);
      this.add.text(rx, ry + 15, v, { fontFamily: PIXEL_FONT, fontSize: '12px', color: '#ffd66b' }).setDepth(10);
    });

    // 버튼들
    const btns: { label: string; x: number; color: string; action: () => void }[] = [
      {
        label: '다시 도전 (R)',
        x: GAME_WIDTH / 2 - 150,
        color: '#ffd66b',
        action: () => {
          this.audio.unlock();
          this.scene.start('GameScene');
        },
      },
      {
        label: '장비 강화',
        x: GAME_WIDTH / 2,
        color: '#4ade80',
        action: () => {
          this.audio.unlock();
          this.scene.start('UpgradeScene');
        },
      },
      {
        label: '메인 화면',
        x: GAME_WIDTH / 2 + 150,
        color: '#38bdf8',
        action: () => {
          this.audio.unlock();
          this.scene.start('TitleScene');
        },
      },
    ];

    btns.forEach((b) => {
      const t = this.add
        .text(b.x, GAME_HEIGHT - 56, b.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '13px',
          color: b.color,
          backgroundColor: '#1a2436',
          padding: { x: 16, y: 8 },
        })
        .setOrigin(0.5)
        .setDepth(10)
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setStyle({ backgroundColor: '#293852' }));
      t.on('pointerout', () => t.setStyle({ backgroundColor: '#1a2436' }));
      t.on('pointerdown', b.action);
    });

    this.input.keyboard?.once('keydown-R', () => {
      this.scene.start('GameScene');
    });
  }

  update(_t: number, delta: number): void {
    this.timeAcc += delta / 1000;
    const g = this.animGfx;
    g.clear();
    const cx = GAME_WIDTH / 2;
    const cy = 182;

    // 엔딩별 오리지널 픽셀 연출
    const eid = this.stats.endingId;
    if (eid === 'too_late') {
      // 연기 피어오르는 폐허와 균열
      g.fillStyle(0xff4526, 0.25 + Math.sin(this.timeAcc * 3) * 0.08);
      g.fillCircle(cx, cy, 56);
      g.fillStyle(0x475569);
      g.fillRect(cx - 26, cy - 28, 52, 24);
      g.fillRect(cx - 10, cy - 4, 20, 32);
      g.fillStyle(0xff8c32);
      g.fillRect(cx - 60, cy + 28, 120, 4);
    } else if (eid === 'tombstone') {
      // 지하 묘비와 꽂힌 곡괭이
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
    } else if (eid === 'survivor') {
      // 어둠 속 홀로 비상등을 켠 주인공 실루엣
      g.fillStyle(0x38bdf8, 0.25 + Math.sin(this.timeAcc * 2) * 0.06);
      g.fillCircle(cx, cy, 52);
      g.fillStyle(0x2d5380);
      g.fillRect(cx - 10, cy + 2, 20, 22);
      g.fillStyle(0xf5cba7);
      g.fillRect(cx - 12, cy - 20, 24, 22);
      g.fillStyle(0xffd66b);
      g.fillRect(cx + 10, cy - 4, 8, 8);
    } else if (eid === 'new_civilization') {
      // 깨어나는 금빛 고대 생존 시설 + 3개의 유물 궤도
      g.fillStyle(0xffd66b, 0.28);
      g.fillCircle(cx, cy, 62);
      g.fillStyle(0x243c47);
      g.fillRect(cx - 46, cy - 12, 92, 42);
      g.fillStyle(0x4fd1c5);
      g.fillRect(cx - 28, cy - 2, 56, 24);
      const colors = [0xffd66b, 0x38bdf8, 0xc084fc];
      colors.forEach((c, i) => {
        const a = this.timeAcc * 2.2 + (i * Math.PI * 2) / 3;
        g.fillStyle(c);
        g.fillCircle(cx + Math.cos(a) * 56, cy + Math.sin(a) * 20, 7);
      });
    } else {
      // earth_escape: 우주로 날아오르는 고대 우주선!
      g.fillStyle(0x0f172a);
      g.fillRect(cx - 120, cy - 52, 240, 104);
      g.fillStyle(0xffffff, 0.8);
      for (let i = 0; i < 16; i++) {
        const sy = cy - 48 + ((i * 23 + this.timeAcc * 65) % 96);
        g.fillRect(cx - 110 + ((i * 37) % 220), sy, 2, 2);
      }
      const shipY = cy + Math.sin(this.timeAcc * 4) * 5;
      g.fillStyle(0x4ade80);
      g.fillRect(cx - 6, shipY + 18, 12, 16 + Math.random() * 10);
      g.fillStyle(0xe2e8f0);
      g.fillRect(cx - 12, shipY - 12, 24, 30);
      g.fillStyle(0x4fd1c5);
      g.fillRect(cx - 6, shipY - 24, 12, 12);
      g.fillStyle(0xffd66b);
      g.fillRect(cx - 20, shipY + 4, 8, 14);
      g.fillRect(cx + 12, shipY + 4, 8, 14);
    }
  }
}
