import { PIXEL_FONT, formatTime } from '../config';
import type { PlayerState } from '../types';

// 금지된 거래(도박) 제단 모달 — 하이리스크/하이리턴 3종 베팅

export type GambleOptionId = 'blood' | 'time' | 'roulette';

export class GambleModalUI {
  readonly container: Phaser.GameObjects.Container;
  private scene: Phaser.Scene;
  private dim: Phaser.GameObjects.Rectangle;
  private panelContainer: Phaser.GameObjects.Container;
  private bodyContainer: Phaser.GameObjects.Container;
  private statsText: Phaser.GameObjects.Text;
  private visible = false;
  private readonly modalW = 640;
  private readonly modalH = 360;
  private affordable: Record<GambleOptionId, boolean> = {
    blood: false,
    time: false,
    roulette: false,
  };
  private onBet: (option: GambleOptionId) => void;
  private onClose: () => void;

  constructor(
    scene: Phaser.Scene,
    onBet: (option: GambleOptionId) => void,
    onClose: () => void
  ) {
    this.scene = scene;
    this.onBet = onBet;
    this.onClose = onClose;

    this.dim = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, 0x09040e, 0.8)
      .setInteractive();

    const w = this.modalW;
    const h = this.modalH;
    const x = -w / 2;
    const y = -h / 2;

    const panel = scene.add.graphics();
    panel.fillStyle(0x130b1c, 0.97);
    panel.fillRect(x, y, w, h);
    panel.lineStyle(3, 0xc084fc);
    panel.strokeRect(x, y, w, h);
    panel.fillStyle(0x28153b);
    panel.fillRect(x + 4, y + 4, w - 8, 42);

    const title = scene.add.text(x + 20, y + 14, '금지된 거래 제단 · 운명을 건 도박', {
      fontFamily: PIXEL_FONT,
      fontSize: '16px',
      color: '#e879f9',
    });

    this.statsText = scene.add
      .text(x + w - 20, y + 18, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#ffd66b',
      })
      .setOrigin(1, 0);

    const closeBtn = scene.add
      .text(0, y + h - 26, '[ESC] 안전하게 떠나기', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#cbd5e1',
        backgroundColor: '#1f2937',
        padding: { x: 16, y: 6 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      this.close();
      this.onClose();
    });

    this.bodyContainer = scene.add.container(x + 22, y + 64);
    this.panelContainer = scene.add.container(0, 0, [
      panel,
      title,
      this.statsText,
      this.bodyContainer,
      closeBtn,
    ]);
    this.container = scene.add
      .container(0, 0, [this.dim, this.panelContainer])
      .setVisible(false)
      .setDepth(142);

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

  open(state: PlayerState, remainingSec: number): void {
    this.visible = true;
    this.statsText.setText(
      `체력 ${Math.ceil(state.hp)} · 시간 ${formatTime(remainingSec)} · 골드 ${state.gold}G`
    );

    const lucky = state.equippedGear.includes('lucky_coin');
    const bloodPct = lucky ? 80 : 70;
    const timePct = lucky ? 75 : 65;

    this.affordable = {
      blood: state.hp > 30,
      time: remainingSec > 30,
      roulette: state.gold >= 50,
    };

    this.bodyContainer.removeAll(true);

    const options: {
      id: GambleOptionId;
      key: string;
      title: string;
      cost: string;
      reward: string;
      fail: string;
      color: string;
    }[] = [
      {
        id: 'blood',
        key: '1',
        title: '혈액 제물',
        cost: '대가: 체력 -30',
        reward: `성공 (${bloodPct}%): 다음 티어 장비/전설 획득!`,
        fail: `실패 (${100 - bloodPct}%): 구급상자 + 30G 반환`,
        color: '#ff456a',
      },
      {
        id: 'time',
        key: '2',
        title: '시간 베팅',
        cost: '대가: 제한 시간 -25초',
        reward: `성공 (${timePct}%): 전설/신화 + 폭약3 + 150G!`,
        fail: `실패 (${100 - timePct}%): 시간 +10초만 반환`,
        color: '#38bdf8',
      },
      {
        id: 'roulette',
        key: '3',
        title: '운명의 룰렛',
        cost: '대가: 골드 -50G',
        reward: '잭팟: 시계+대형폭약 / 모자 강화 / 에너지x2',
        fail: '저주(25%): 체력 -10 피해',
        color: '#ffd66b',
      },
    ];

    options.forEach((opt, i) => {
      const oy = i * 78;
      const can = this.affordable[opt.id];
      const col = can ? Phaser.Display.Color.HexStringToColor(opt.color).color : 0x475569;

      const bg = this.scene.add.graphics();
      const drawRow = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover && can ? 0x2d1b42 : 0x1b1126, 0.96);
        bg.fillRect(0, oy, 596, 68);
        bg.lineStyle(hover && can ? 3 : 2, col);
        bg.strokeRect(0, oy, 596, 68);
      };
      drawRow(false);

      const title = this.scene.add.text(14, oy + 10, `[${opt.key}] ${opt.title}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: can ? opt.color : '#64748b',
      });
      const cost = this.scene.add
        .text(582, oy + 12, can ? opt.cost : `${opt.cost} (부족)`, {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: can ? '#fca5a5' : '#64748b',
        })
        .setOrigin(1, 0);

      const rew = this.scene.add.text(16, oy + 32, opt.reward, {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: can ? '#e2e8f0' : '#475569',
      });
      const fl = this.scene.add.text(16, oy + 49, opt.fail, {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: can ? '#94a3b8' : '#334155',
      });

      this.bodyContainer.add([bg, title, cost, rew, fl]);

      if (can) {
        const hit = this.scene.add
          .zone(298, oy + 34, 596, 68)
          .setInteractive({ useHandCursor: true });
        hit.on('pointerover', () => drawRow(true));
        hit.on('pointerout', () => drawRow(false));
        hit.on('pointerdown', () => this.selectOption(opt.id));
        this.bodyContainer.add(hit);
      }
    });

    this.container.setVisible(true);
  }

  selectIndex(idx: number): boolean {
    const map: GambleOptionId[] = ['blood', 'time', 'roulette'];
    const id = map[idx];
    if (!id) return false;
    return this.selectOption(id);
  }

  private selectOption(id: GambleOptionId): boolean {
    if (!this.visible || !this.affordable[id]) return false;
    this.close();
    this.onBet(id);
    return true;
  }

  close(): void {
    this.visible = false;
    this.container.setVisible(false);
  }
}
