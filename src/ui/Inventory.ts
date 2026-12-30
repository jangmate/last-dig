import { PIXEL_FONT, RARITY_COLORS } from '../config';
import { ITEM_DEFS } from '../data/items';
import { RELIC_DEFS } from '../data/relics';
import type { ItemId, PlayerState } from '../types';

// I / TAB 인벤토리 & 장비/유물 기록 오버레이

export class InventoryUI {
  readonly container: Phaser.GameObjects.Container;
  private dim: Phaser.GameObjects.Rectangle;
  private panelContainer: Phaser.GameObjects.Container;
  private content: Phaser.GameObjects.Container;
  private visible = false;
  private scene: Phaser.Scene;
  private readonly modalW = 640;
  private readonly modalH = 400;

  constructor(scene: Phaser.Scene, onClose: () => void) {
    this.scene = scene;
    this.dim = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, 0.72)
      .setInteractive();

    const w = this.modalW;
    const h = this.modalH;
    const x = -w / 2;
    const y = -h / 2;

    const panel = scene.add.graphics();
    panel.fillStyle(0x0d131d, 0.96);
    panel.fillRect(x, y, w, h);
    panel.lineStyle(3, 0x526582);
    panel.strokeRect(x, y, w, h);
    panel.fillStyle(0x162030);
    panel.fillRect(x + 4, y + 4, w - 8, 34);

    const title = scene.add.text(x + 18, y + 12, '인벤토리 및 탐사 기록  [I / TAB / ESC]', {
      fontFamily: PIXEL_FONT,
      fontSize: '14px',
      color: '#ffd66b',
    });

    const closeBtn = scene.add
      .text(x + w - 20, y + 12, '[닫기]', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ff8da3',
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', onClose);

    this.content = scene.add.container(x + 20, y + 52);
    this.panelContainer = scene.add.container(0, 0, [panel, title, closeBtn, this.content]);

    this.container = scene.add
      .container(0, 0, [this.dim, this.panelContainer])
      .setVisible(false)
      .setDepth(120);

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

  setOpen(open: boolean, state: PlayerState): void {
    this.visible = open;
    this.container.setVisible(open);
    if (open) this.refresh(state);
  }

  refresh(state: PlayerState): void {
    this.content.removeAll(true);

    // 좌측: 장착 장비
    const equipTitle = this.scene.add.text(0, 0, '■ 장착 장비', {
      fontFamily: PIXEL_FONT,
      fontSize: '12px',
      color: '#38bdf8',
    });
    this.content.add(equipTitle);

    const pick = ITEM_DEFS[state.pickaxeId];
    const hat = ITEM_DEFS[state.helmetId];
    const equipLines: { label: string; color: string }[] = [
      { label: `곡괭이: ${pick.name}`, color: RARITY_COLORS[pick.rarity] },
      { label: `시야장비: ${hat.name}`, color: RARITY_COLORS[hat.rarity] },
      {
        label: `시야 ${state.targetVisionRadius.toFixed(1)}블록 / 감지 ${state.itemDetectRadius.toFixed(1)}블록`,
        color: '#cbd5e1',
      },
      {
        label: `채굴 속도 x${state.miningSpeed.toFixed(2)} / 이동 x${state.moveSpeedMult.toFixed(2)}`,
        color: '#cbd5e1',
      },
      {
        label: `공명 범위 ${state.resonanceRadius} / 쿨다운 ${state.resonanceCooldownMax.toFixed(1)}초`,
        color: '#7dd3fc',
      },
    ];
    equipLines.forEach((line, i) => {
      this.content.add(
        this.scene.add.text(4, 24 + i * 20, line.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: line.color,
        })
      );
    });

    // 패시브 장비 목록
    this.content.add(
      this.scene.add.text(0, 134, '■ 보유 탐험·이동 장비', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#4ade80',
      })
    );
    if (state.equippedGear.length === 0) {
      this.content.add(
        this.scene.add.text(4, 156, '아직 획득한 보조 장비가 없습니다.', {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#64748b',
        })
      );
    } else {
      state.equippedGear.slice(0, 4).forEach((id, i) => {
        const d = ITEM_DEFS[id];
        this.content.add(
          this.scene.add.text(4, 156 + i * 17, `• ${d.name} (${d.description})`, {
            fontFamily: PIXEL_FONT,
            fontSize: '10px',
            color: RARITY_COLORS[d.rarity],
          })
        );
      });
    }

    // 좌측 하단: 낙하 생존 가이드
    this.content.add(
      this.scene.add.text(0, 236, '■ 낙하 생존 전략', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffd66b',
      })
    );
    this.content.add(
      this.scene.add.text(
        4,
        258,
        '• 5.5블록 이상 추락 시 높이 비례 낙하 피해!\n• 벽에 붙어 슬라이드하거나 계단식으로 파 내려가세요.\n• 낙하산 · 중력 장화 · 등반 장갑 · 이단 점프 활용.',
        {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#cbd5e1',
          lineSpacing: 5,
        }
      )
    );

    // 우측: 광물 & 소비 아이템
    this.content.add(
      this.scene.add.text(320, 0, '■ 보유 아이템 / 광물', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ff8c32',
      })
    );

    const invEntries = (Object.entries(state.inventory) as [ItemId, number][])
      .filter(([id, cnt]) => cnt > 0 && ITEM_DEFS[id]?.stackable)
      .slice(0, 12);

    invEntries.forEach(([id, cnt], i) => {
      const def = ITEM_DEFS[id];
      const col = i >= 6 ? 1 : 0;
      const row = i % 6;
      const ix = 322 + col * 142;
      const iy = 26 + row * 28;
      this.content.add(this.scene.add.image(ix + 10, iy + 8, def.iconKey).setScale(0.8));
      this.content.add(
        this.scene.add.text(ix + 24, iy + 2, `${def.name} x${cnt}`, {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: RARITY_COLORS[def.rarity],
        })
      );
    });

    // 우측 하단: 핵심 유물
    this.content.add(
      this.scene.add.text(320, 210, '■ 핵심 유물 기록', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffd66b',
      })
    );

    const allRelics: ('sun_shard' | 'moon_shard' | 'star_shard' | 'ancient_core')[] = [
      'sun_shard',
      'moon_shard',
      'star_shard',
      'ancient_core',
    ];
    allRelics.forEach((rid, i) => {
      const has = state.relics.includes(rid);
      const rdef = RELIC_DEFS[rid];
      this.content.add(
        this.scene.add.text(
          324,
          236 + i * 24,
          has ? `★ ${rdef.name} — ${rdef.effectText}` : `□ ${rdef.isHidden ? '??? (비밀 유물)' : `${rdef.name} (${rdef.minDepth}~${rdef.maxDepth}m)`}`,
          {
            fontFamily: PIXEL_FONT,
            fontSize: '10px',
            color: has ? '#ffd66b' : '#64748b',
          }
        )
      );
    });
  }
}
