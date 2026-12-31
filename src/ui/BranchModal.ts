import { PIXEL_FONT } from '../config';

// 1,000m 핵폭발 독백 직후 표시되는 3갈래 운명 분기 모달

export type BranchChoice = 'stay' | 'ascent' | 'core_rush';

interface BranchOption {
  id: BranchChoice;
  key: string;
  title: string;
  route: string;
  desc: string;
  reward: string;
  color: string;
  hex: number;
}

const BRANCH_OPTIONS: BranchOption[] = [
  {
    id: 'stay',
    key: '1',
    title: '1,000m에서 살아남는다',
    route: '안전 정착 · ENDING 01',
    desc: '지금 당장은 여기서 버틴다.\n핵폭발이 잠잠해질 때까지 숨을 죽인다.',
    reward: '이번 판 신규 전리품 최대 2개 보관함 저장',
    color: '#38bdf8',
    hex: 0x38bdf8,
  },
  {
    id: 'ascent',
    key: '2',
    title: '핵이 터진 지상으로 올라간다',
    route: '역주행 1,000m → 0m · ENDING 02',
    desc: '파고 내려온 굴을 거슬러 잿빛 지상으로.\n보스 『방사능 거수』가 기다리고 있다.',
    reward: '격파 시 신규 전리품 전량 보관함 저장!',
    color: '#4ade80',
    hex: 0x4ade80,
  },
  {
    id: 'core_rush',
    key: '3',
    title: '아예 지구핵까지 뚫어버린다',
    route: '심연 1,000m → 2,000m · ENDING 03',
    desc: '핵미사일이 뭐가 대수냐.\n보스 『지구의 핵』을 직접 부숴버린다.',
    reward: '신화 파밍 + 전리품 전량 보관함 저장!',
    color: '#ff456a',
    hex: 0xff456a,
  },
];

export class BranchModal {
  readonly container: Phaser.GameObjects.Container;
  private scene: Phaser.Scene;
  private dim: Phaser.GameObjects.Rectangle;
  private cardContainer: Phaser.GameObjects.Container;
  private content: Phaser.GameObjects.Container;
  private visible = false;
  private onSelect: (choice: BranchChoice) => void;
  private keyHandlers: { key: string; fn: () => void }[] = [];

  constructor(scene: Phaser.Scene, onSelect: (choice: BranchChoice) => void) {
    this.scene = scene;
    this.onSelect = onSelect;
    this.dim = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, 0x05070c, 0.86)
      .setInteractive();
    this.content = scene.add.container(0, 0);
    this.cardContainer = scene.add.container(0, 0, [this.content]);
    this.container = scene.add
      .container(0, 0, [this.dim, this.cardContainer])
      .setVisible(false)
      .setDepth(140);

    const kb = scene.input.keyboard;
    if (kb) {
      (['stay', 'ascent', 'core_rush'] as BranchChoice[]).forEach((id, i) => {
        const ev = i === 0 ? 'keydown-ONE' : i === 1 ? 'keydown-TWO' : 'keydown-THREE';
        const fn = () => {
          if (this.visible) {
            this.close();
            this.onSelect(id);
          }
        };
        kb.on(ev, fn);
        this.keyHandlers.push({ key: ev, fn });
      });
    }

    this.layout(scene.scale.width, scene.scale.height);
  }

  isOpen(): boolean {
    return this.visible;
  }

  open(lootCount: number): void {
    this.visible = true;
    this.container.setVisible(true);
    this.rebuild(lootCount);
    this.layout(this.scene.scale.width, this.scene.scale.height);
  }

  close(): void {
    this.visible = false;
    this.container.setVisible(false);
  }

  private rebuild(lootCount: number): void {
    this.content.removeAll(true);
    const vw = this.scene.scale.width;
    const isPortrait = vw < 720;

    const modalW = isPortrait ? Math.min(480, vw - 28) : 760;
    const modalH = isPortrait ? 520 : 350;
    const x0 = -modalW / 2;
    const y0 = -modalH / 2;

    const frame = this.scene.add.graphics();
    frame.fillStyle(0x0b1019, 0.97);
    frame.fillRect(x0, y0, modalW, modalH);
    frame.lineStyle(3, 0xffd66b);
    frame.strokeRect(x0, y0, modalW, modalH);
    this.content.add(frame);

    this.content.add([
      this.scene.add
        .text(0, y0 + 28, '핵폭발이 지나갔다... 이제 어떻게 할까?', {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '17px' : '21px',
          color: '#ffd66b',
          align: 'center',
        })
        .setOrigin(0.5),
      this.scene.add
        .text(
          0,
          y0 + 54,
          `이번 판에 획득한 신규 RPG 전리품: ${lootCount}개`,
          {
            fontFamily: PIXEL_FONT,
            fontSize: '11px',
            color: '#cbd5e1',
          }
        )
        .setOrigin(0.5),
    ]);

    const cardGap = isPortrait ? 12 : 16;
    const cardW = isPortrait ? modalW - 36 : Math.floor((modalW - 48 - cardGap * 2) / 3);
    const cardH = isPortrait ? 124 : 220;

    BRANCH_OPTIONS.forEach((opt, i) => {
      const cx = isPortrait
        ? 0
        : x0 + 24 + cardW / 2 + i * (cardW + cardGap);
      const cy = isPortrait
        ? y0 + 84 + cardH / 2 + i * (cardH + cardGap)
        : y0 + 82 + cardH / 2;

      const bg = this.scene.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x1e293b : 0x111827, 0.96);
        bg.fillRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH);
        bg.lineStyle(hover ? 3 : 2, opt.hex, hover ? 1 : 0.8);
        bg.strokeRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH);
      };
      draw(false);

      const zone = this.scene.add
        .zone(cx, cy, cardW, cardH)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => draw(true));
      zone.on('pointerout', () => draw(false));
      zone.on('pointerdown', () => {
        this.close();
        this.onSelect(opt.id);
      });

      this.content.add([
        bg,
        this.scene.add
          .text(cx, cy - cardH / 2 + (isPortrait ? 18 : 26), `[${opt.key}] ${opt.route}`, {
            fontFamily: PIXEL_FONT,
            fontSize: '10px',
            color: opt.color,
          })
          .setOrigin(0.5),
        this.scene.add
          .text(cx, cy - cardH / 2 + (isPortrait ? 40 : 58), opt.title, {
            fontFamily: PIXEL_FONT,
            fontSize: isPortrait ? '13px' : '14px',
            color: '#fff4d6',
            align: 'center',
            wordWrap: { width: cardW - 18, useAdvancedWrap: true },
          })
          .setOrigin(0.5),
        this.scene.add
          .text(cx, cy + (isPortrait ? 6 : 8), opt.desc, {
            fontFamily: PIXEL_FONT,
            fontSize: isPortrait ? '10px' : '11px',
            color: '#cbd5e1',
            align: 'center',
            lineSpacing: 4,
            wordWrap: { width: cardW - 18, useAdvancedWrap: true },
          })
          .setOrigin(0.5),
        this.scene.add
          .text(cx, cy + cardH / 2 - (isPortrait ? 16 : 24), opt.reward, {
            fontFamily: PIXEL_FONT,
            fontSize: '9px',
            color: '#ffd66b',
            align: 'center',
            wordWrap: { width: cardW - 14, useAdvancedWrap: true },
          })
          .setOrigin(0.5),
        zone,
      ]);
    });
  }

  layout(viewW: number, viewH: number): void {
    this.dim.setPosition(viewW / 2, viewH / 2);
    this.dim.setSize(viewW, viewH);
    this.cardContainer.setPosition(viewW / 2, viewH / 2);
    const isPortrait = viewW < 720;
    const baseW = isPortrait ? Math.min(480, viewW - 28) : 760;
    const baseH = isPortrait ? 520 : 350;
    const scale = Math.min(1, (viewW - 16) / baseW, (viewH - 16) / baseH);
    this.cardContainer.setScale(scale);
  }

  destroy(): void {
    const kb = this.scene.input.keyboard;
    if (kb) {
      for (const h of this.keyHandlers) {
        kb.off(h.key, h.fn);
      }
    }
    this.keyHandlers = [];
    this.container.destroy();
  }
}
