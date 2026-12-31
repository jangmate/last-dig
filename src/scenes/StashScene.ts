import { PIXEL_FONT, RARITY_COLORS, RARITY_HEX, RARITY_NAMES } from '../config';
import { AFFIX_DEFS, GEAR_SLOT_LABELS, GEAR_SLOT_ORDER } from '../data/affixes';
import { ITEM_DEFS } from '../data/items';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import type { CharacterId, RolledGearItem } from '../types';
import { bindViewportResize, syncSceneViewport } from '../utils/viewport';

// 생존자 보관함 (영구 RPG 창고 & 6슬롯 로드아웃 장착 화면)

export class StashScene extends Phaser.Scene {
  private audio!: AudioSystem;
  private uiContainer: Phaser.GameObjects.Container | null = null;
  private unbindResize: (() => void) | null = null;
  private page = 0;
  private quickRetry = false;
  private characterId: CharacterId = 'young_man';

  constructor() {
    super('StashScene');
  }

  create(data?: { quickRetry?: boolean; characterId?: CharacterId }): void {
    syncSceneViewport(this);
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.quickRetry = !!data?.quickRetry;
    this.characterId = data?.characterId ?? 'young_man';
    this.page = 0;
    this.cameras.main.setBackgroundColor('#090d16');

    this.rebuildLayout();
    this.unbindResize = bindViewportResize(this, () => this.rebuildLayout());

    this.input.keyboard?.on('keydown-ESC', () => {
      this.scene.start('TitleScene');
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
    const save = saveSystem.getData();

    this.uiContainer?.destroy();
    const children: Phaser.GameObjects.GameObject[] = [];

    // 헤더
    children.push(
      this.add
        .text(isPortrait ? 18 : 28, 22, '생존자 보관함 (RPG 창고)', {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '19px' : '22px',
          color: '#ffd66b',
        }),
      this.add
        .text(
          isPortrait ? 18 : 28,
          50,
          `정착민 ${save.campSurvivors}명 · 보스 격파 ${save.bossesDefeated.length}/3 · 보관 장비 ${save.stash.length}/36`,
          {
            fontFamily: PIXEL_FONT,
            fontSize: '11px',
            color: '#94a3b8',
          }
        )
    );

    const launchBtn = this.add
      .text(vw - (isPortrait ? 18 : 28), 24, this.quickRetry ? '▶ 이 장비로 출격' : '▶ 출격하기', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#090d16',
        backgroundColor: '#ffd66b',
        padding: { x: 12, y: 7 },
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    launchBtn.on('pointerdown', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      if (this.quickRetry) {
        this.scene.start('GameScene', { characterId: this.characterId });
      } else {
        this.scene.start('IntroScene');
      }
    });
    children.push(launchBtn);

    const backBtn = this.add
      .text(isPortrait ? 18 : 28, vh - 26, '← 메인 화면', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#38bdf8',
        backgroundColor: '#141c2b',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0, 1)
      .setInteractive({ useHandCursor: true });
    backBtn.on('pointerdown', () => {
      this.audio.unlock();
      this.scene.start('TitleScene');
    });
    children.push(backBtn);

    // === 좌측(상단): 장착 6슬롯 ===
    const slotAreaX = isPortrait ? 18 : 28;
    const slotAreaY = 74;
    const slotAreaW = isPortrait ? vw - 36 : 300;
    const slotH = isPortrait ? 44 : 58;
    const slotGap = isPortrait ? 6 : 6;

    children.push(
      this.add.text(slotAreaX, slotAreaY - 4, '■ 출격 장착 슬롯 (사망해도 보존!)', {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#4ade80',
      })
    );

    const equipped = saveSystem.getEquippedLoadout();
    GEAR_SLOT_ORDER.forEach((slot, i) => {
      const sy = slotAreaY + 16 + i * (slotH + slotGap);
      const item = equipped[slot];
      const bg = this.add.graphics();
      bg.fillStyle(item ? 0x131d2e : 0x0e1420, 0.95);
      bg.fillRect(slotAreaX, sy, slotAreaW, slotH);
      bg.lineStyle(2, item ? RARITY_HEX[item.rarity] : 0x334155);
      bg.strokeRect(slotAreaX, sy, slotAreaW, slotH);
      children.push(bg);

      children.push(
        this.add.text(slotAreaX + 8, sy + 5, GEAR_SLOT_LABELS[slot], {
          fontFamily: PIXEL_FONT,
          fontSize: '9px',
          color: '#64748b',
        })
      );

      if (item) {
        const icon = this.add
          .image(slotAreaX + slotAreaW - 22, sy + slotH / 2, ITEM_DEFS[item.baseItemId].iconKey)
          .setScale(0.95);
        const nameTxt = this.add.text(slotAreaX + 8, sy + 18, item.displayName, {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '10px' : '11px',
          color: RARITY_COLORS[item.rarity],
          wordWrap: { width: slotAreaW - 56, useAdvancedWrap: true },
        });
        const afText =
          item.affixes.length > 0
            ? item.affixes.map((a) => AFFIX_DEFS[a].prefix).join(' · ') + ' (클릭 시 해제)'
            : '기본 장비 (클릭 시 해제)';
        children.push(
          icon,
          nameTxt,
          this.add.text(slotAreaX + 8, sy + slotH - 16, afText, {
            fontFamily: PIXEL_FONT,
            fontSize: '8.5px',
            color: '#94a3b8',
          })
        );

        const zone = this.add
          .zone(slotAreaX + slotAreaW / 2, sy + slotH / 2, slotAreaW, slotH)
          .setInteractive({ useHandCursor: true });
        zone.on('pointerdown', () => {
          this.audio.unlock();
          this.audio.playUiClick();
          saveSystem.setLoadoutSlot(slot, null);
          this.rebuildLayout();
        });
        children.push(zone);
      } else {
        children.push(
          this.add.text(slotAreaX + 8, sy + 22, '비어 있음 (창고 아이템 클릭 시 장착)', {
            fontFamily: PIXEL_FONT,
            fontSize: '9px',
            color: '#475569',
          })
        );
      }
    });

    // === 우측(하단): 보관함 그리드 ===
    const stashX = isPortrait ? 18 : 352;
    const stashY = isPortrait ? slotAreaY + 18 + 6 * (slotH + slotGap) + 16 : 82;
    const stashW = vw - stashX - (isPortrait ? 18 : 28);
    const cols = isPortrait ? 1 : 2;
    const perPage = isPortrait ? 4 : 8;
    const totalPages = Math.max(1, Math.ceil(save.stash.length / perPage));
    this.page = Math.min(this.page, totalPages - 1);

    children.push(
      this.add.text(stashX, stashY - 4, `■ 보관함 목록 (${this.page + 1}/${totalPages})`, {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#38bdf8',
      })
    );

    const sorted = [...save.stash].sort((a, b) => b.powerScore - a.powerScore);
    const pageItems = sorted.slice(this.page * perPage, (this.page + 1) * perPage);
    const equippedUids = new Set(Object.values(save.loadout).filter((v): v is string => !!v));

    if (pageItems.length === 0) {
      const box = this.add.graphics();
      box.fillStyle(0x0d1320, 0.88);
      box.fillRect(stashX, stashY + 18, stashW, 110);
      box.lineStyle(2, 0x334155);
      box.strokeRect(stashX, stashY + 18, stashW, 110);
      children.push(
        box,
        this.add
          .text(
            stashX + stashW / 2,
            stashY + 72,
            '아직 보관된 RPG 장비가 없습니다.\n1,000m 생존·귀환·지구핵 돌파 시 영구 저장됩니다!',
            {
              fontFamily: PIXEL_FONT,
              fontSize: '11px',
              color: '#64748b',
              align: 'center',
              lineSpacing: 6,
            }
          )
          .setOrigin(0.5)
      );
    } else {
      const cardGap = 8;
      const cardW = cols === 1 ? stashW : Math.floor((stashW - cardGap) / 2);
      const cardH = isPortrait ? 62 : 76;

      pageItems.forEach((item: RolledGearItem, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = stashX + col * (cardW + cardGap);
        const cy = stashY + 18 + row * (cardH + cardGap);
        const isEq = equippedUids.has(item.uid);

        const bg = this.add.graphics();
        bg.fillStyle(isEq ? 0x192a3d : 0x0f1726, 0.96);
        bg.fillRect(cx, cy, cardW, cardH);
        bg.lineStyle(isEq ? 3 : 2, RARITY_HEX[item.rarity]);
        bg.strokeRect(cx, cy, cardW, cardH);
        children.push(bg);

        children.push(
          this.add.image(cx + 22, cy + cardH / 2, ITEM_DEFS[item.baseItemId].iconKey).setScale(0.95),
          this.add.text(cx + 42, cy + 7, `${item.displayName}${isEq ? ' [장착중]' : ''}`, {
            fontFamily: PIXEL_FONT,
            fontSize: '10px',
            color: RARITY_COLORS[item.rarity],
            wordWrap: { width: cardW - 92, useAdvancedWrap: true },
          }),
          this.add.text(
            cx + 42,
            cy + 26,
            `${RARITY_NAMES[item.rarity]} · ${GEAR_SLOT_LABELS[item.slot]} · 전투력 ${item.powerScore}`,
            {
              fontFamily: PIXEL_FONT,
              fontSize: '8px',
              color: '#94a3b8',
            }
          ),
          this.add.text(
            cx + 42,
            cy + 42,
            item.affixes.map((a) => AFFIX_DEFS[a].shortDesc).join(' / ') || '기본 효과',
            {
              fontFamily: PIXEL_FONT,
              fontSize: '8px',
              color: '#e2e8f0',
              wordWrap: { width: cardW - 86, useAdvancedWrap: true },
            }
          )
        );

        const equipZone = this.add
          .zone(cx + (cardW - 44) / 2, cy + cardH / 2, cardW - 44, cardH)
          .setInteractive({ useHandCursor: true });
        equipZone.on('pointerdown', () => {
          this.audio.unlock();
          this.audio.playEquip();
          saveSystem.setLoadoutSlot(item.slot, isEq ? null : item.uid);
          this.rebuildLayout();
        });
        children.push(equipZone);

        const delBtn = this.add
          .text(cx + cardW - 8, cy + 8, '✕', {
            fontFamily: PIXEL_FONT,
            fontSize: '11px',
            color: '#ff456a',
            backgroundColor: '#241016',
            padding: { x: 5, y: 2 },
          })
          .setOrigin(1, 0)
          .setInteractive({ useHandCursor: true });
        delBtn.on('pointerdown', () => {
          this.audio.unlock();
          this.audio.playUiClick();
          saveSystem.removeFromStash(item.uid);
          this.rebuildLayout();
        });
        children.push(delBtn);
      });
    }

    if (totalPages > 1) {
      const py = vh - 26;
      const prevBtn = this.add
        .text(stashX + stashW - 94, py, '< 이전', {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: '#ffd66b',
          backgroundColor: '#1a2436',
          padding: { x: 8, y: 5 },
        })
        .setOrigin(1, 1)
        .setInteractive({ useHandCursor: true });
      prevBtn.on('pointerdown', () => {
        this.page = Math.max(0, this.page - 1);
        this.rebuildLayout();
      });

      const nextBtn = this.add
        .text(stashX + stashW, py, '다음 >', {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: '#ffd66b',
          backgroundColor: '#1a2436',
          padding: { x: 8, y: 5 },
        })
        .setOrigin(1, 1)
        .setInteractive({ useHandCursor: true });
      nextBtn.on('pointerdown', () => {
        this.page = Math.min(totalPages - 1, this.page + 1);
        this.rebuildLayout();
      });
      children.push(prevBtn, nextBtn);
    }

    this.uiContainer = this.add.container(0, 0, children).setDepth(10);
  }
}
