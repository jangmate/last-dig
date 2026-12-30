import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT } from '../config';
import { CORE_RELIC_IDS, RELIC_DEFS } from '../data/relics';
import type { PerkDef, PerkId, PlayerState } from '../types';
import { eventBus } from '../utils/eventBus';
import { DepthMeter } from '../ui/DepthMeter';
import { GambleModalUI, type GambleOptionId } from '../ui/GambleModal';
import { HealthBar } from '../ui/HealthBar';
import { InventoryUI } from '../ui/Inventory';
import { MissileHUD } from '../ui/MissileHUD';
import { NotificationUI } from '../ui/Notification';
import { PauseMenuUI } from '../ui/PauseMenu';
import { PerkModalUI } from '../ui/PerkModal';
import { QuickSlotHUD } from '../ui/QuickSlot';

// 조명/카메라 흔들림에 영향받지 않는 독립 UI 오버레이 씬

export interface UISnapshot {
  player: PlayerState;
  remaining: number;
  progress: number;
  frozen: boolean;
  layerName: string;
  nowSec: number;
  dangerRatio: number;
}

export class UIScene extends Phaser.Scene {
  private healthBar!: HealthBar;
  private missileHUD!: MissileHUD;
  private depthMeter!: DepthMeter;
  private quickSlots!: QuickSlotHUD;
  private notifications!: NotificationUI;
  private inventoryUI!: InventoryUI;
  private pauseMenu!: PauseMenuUI;
  private perkModal!: PerkModalUI;
  private gambleModal!: GambleModalUI;

  private layerText!: Phaser.GameObjects.Text;
  private relicIcons: Map<string, Phaser.GameObjects.Image> = new Map();
  private resonanceBox!: Phaser.GameObjects.Graphics;
  private resonanceCdText!: Phaser.GameObjects.Text;
  private buffText!: Phaser.GameObjects.Text;
  private comboGfx!: Phaser.GameObjects.Graphics;
  private comboText!: Phaser.GameObjects.Text;
  private vignetteGfx!: Phaser.GameObjects.Graphics;
  private memoryContainer: Phaser.GameObjects.Container | null = null;
  private unsubs: (() => void)[] = [];

  private callbacks: {
    onSelectSlot?: (idx: number) => void;
    onResume?: () => void;
    onRestart?: () => void;
    onTitle?: () => void;
    onSettingsChanged?: () => void;
    onCloseInventory?: () => void;
    onPickPerk?: (id: PerkId) => void;
    onGambleBet?: (option: GambleOptionId) => void;
    onGambleClose?: () => void;
  } = {};

  constructor() {
    super('UIScene');
  }

  setCallbacks(cbs: typeof this.callbacks): void {
    this.callbacks = cbs;
  }

  create(): void {
    this.vignetteGfx = this.add.graphics().setDepth(-5);

    this.healthBar = new HealthBar(this);
    this.missileHUD = new MissileHUD(this);
    this.depthMeter = new DepthMeter(this);
    this.quickSlots = new QuickSlotHUD(this, (idx) => this.callbacks.onSelectSlot?.(idx));
    this.notifications = new NotificationUI(this);

    // 우측 상단 핵심 유물 3개 실루엣 & 지층 이름
    const rBox = this.add.graphics();
    rBox.fillStyle(0x0c111a, 0.88);
    rBox.fillRect(GAME_WIDTH - 210, 10, 200, 62);
    rBox.lineStyle(2, 0x3b4961);
    rBox.strokeRect(GAME_WIDTH - 210, 10, 200, 62);

    this.layerText = this.add
      .text(GAME_WIDTH - 20, 22, '생활 지층', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffd66b',
      })
      .setOrigin(1, 0.5);

    this.relicIcons.clear();
    CORE_RELIC_IDS.forEach((rid, i) => {
      const icon = this.add
        .image(GAME_WIDTH - 178 + i * 38, 48, `item_${rid}`)
        .setScale(1.0)
        .setAlpha(0.22)
        .setTint(0x475569);
      this.relicIcons.set(rid, icon);
    });
    this.add
      .text(GAME_WIDTH - 20, 48, '핵심 유물', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#94a3b8',
      })
      .setOrigin(1, 0.5);

    // 하단 좌측: 공명(Q) 아이콘 & 쿨다운
    this.resonanceBox = this.add.graphics();
    this.add
      .text(38, GAME_HEIGHT - 44, 'Q', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#cffafe',
      })
      .setOrigin(0.5);
    this.resonanceCdText = this.add
      .text(38, GAME_HEIGHT - 22, '준비', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#38bdf8',
      })
      .setOrigin(0.5);
    this.add.text(68, GAME_HEIGHT - 40, '지하 공명\n[Q]', {
      fontFamily: PIXEL_FONT,
      fontSize: '10px',
      color: '#cbd5e1',
    });

    // 좌측 상단 아래: 연속 굴착 COMBO / DIG FEVER 배지
    this.comboGfx = this.add.graphics();
    this.comboText = this.add
      .text(18, 97, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffd66b',
      })
      .setVisible(false);

    // 하단 우측: 활성 버프
    this.buffText = this.add
      .text(GAME_WIDTH - 24, GAME_HEIGHT - 24, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#4ade80',
        align: 'right',
      })
      .setOrigin(1, 1);

    this.inventoryUI = new InventoryUI(this, () => this.callbacks.onCloseInventory?.());
    this.pauseMenu = new PauseMenuUI(this, {
      onResume: () => this.callbacks.onResume?.(),
      onRestart: () => this.callbacks.onRestart?.(),
      onTitle: () => this.callbacks.onTitle?.(),
      onSettingsChanged: () => this.callbacks.onSettingsChanged?.(),
    });
    this.perkModal = new PerkModalUI(this, (id) => this.callbacks.onPickPerk?.(id));
    this.gambleModal = new GambleModalUI(
      this,
      (option) => this.callbacks.onGambleBet?.(option),
      () => this.callbacks.onGambleClose?.()
    );

    // 이벤트 구독
    this.unsubs.push(
      eventBus.on('toast:show', (msg) => {
        this.notifications.push(msg);
      })
    );
    this.unsubs.push(
      eventBus.on('relic:collected', (data) => {
        this.showMemoryCard(data.memoryTitle, data.memoryLines, data.name);
      })
    );
    this.unsubs.push(
      eventBus.on('ruin:discovered', ({ name, subtitle }) => {
        this.notifications.push({
          text: `유적 발견 · ${name}`,
          subText: subtitle,
          color: '#ffd66b',
          duration: 4.2,
        });
      })
    );
    this.unsubs.push(
      eventBus.on('layer:changed', ({ name, depth }) => {
        this.notifications.push({
          text: `지하 ${depth}m · ${name}`,
          color: '#38bdf8',
          duration: 3.0,
        });
      })
    );

    this.events.once('shutdown', () => {
      this.unsubs.forEach((u) => u());
      this.unsubs = [];
      this.notifications.destroy();
      this.memoryContainer?.destroy();
      this.memoryContainer = null;
    });
  }

  private showMemoryCard(title: string, lines: string[], relicName: string): void {
    this.memoryContainer?.destroy();
    const w = 440;
    const h = 112;
    const x = (GAME_WIDTH - w) / 2;
    const y = GAME_HEIGHT - 196;

    const g = this.add.graphics();
    g.fillStyle(0x0b0f18, 0.94);
    g.fillRect(x, y, w, h);
    g.lineStyle(2, 0xffd66b);
    g.strokeRect(x, y, w, h);

    const t1 = this.add
      .text(GAME_WIDTH / 2, y + 20, `${relicName} 획득! · ${title}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffd66b',
      })
      .setOrigin(0.5);
    const t2 = this.add
      .text(GAME_WIDTH / 2, y + 54, lines[0] ?? '', {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#f1f5f9',
      })
      .setOrigin(0.5);
    const t3 = this.add
      .text(GAME_WIDTH / 2, y + 76, lines[1] ?? '', {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    this.memoryContainer = this.add.container(0, 0, [g, t1, t2, t3]).setDepth(100);
    this.time.delayedCall(4800, () => {
      this.memoryContainer?.destroy();
      this.memoryContainer = null;
    });
  }

  setInventoryOpen(open: boolean, state: PlayerState): void {
    this.inventoryUI.setOpen(open, state);
  }

  setPauseOpen(open: boolean): void {
    this.pauseMenu.setOpen(open);
  }

  openPerkModal(depth: number, choices: PerkDef[]): void {
    this.perkModal.open(depth, choices);
  }

  selectPerkIndex(idx: number): boolean {
    return this.perkModal.selectIndex(idx);
  }

  openGambleModal(state: PlayerState, remainingSec: number): void {
    this.gambleModal.open(state, remainingSec);
  }

  closeGambleModal(): void {
    this.gambleModal.close();
  }

  selectGambleIndex(idx: number): boolean {
    return this.gambleModal.selectIndex(idx);
  }

  sync(dt: number, snap: UISnapshot): void {
    const { player, remaining, progress, frozen, layerName, nowSec } = snap;
    this.healthBar.update(player);
    this.missileHUD.update(remaining, progress, frozen, nowSec);
    this.depthMeter.update(player.depth);
    this.quickSlots.update(player);
    this.notifications.update(dt);

    this.layerText.setText(layerName);

    for (const rid of CORE_RELIC_IDS) {
      const icon = this.relicIcons.get(rid);
      if (!icon) continue;
      if (player.relics.includes(rid)) {
        icon.setAlpha(1).clearTint();
        const def = RELIC_DEFS[rid];
        void def;
      } else {
        icon.setAlpha(0.22).setTint(0x475569);
      }
    }

    // 공명 쿨다운 박스
    const g = this.resonanceBox;
    g.clear();
    const ready = player.resonanceCooldown <= 0;
    g.fillStyle(ready ? 0x103044 : 0x0c111a, 0.92);
    g.fillRect(16, GAME_HEIGHT - 56, 44, 44);
    g.lineStyle(2, ready ? 0x38bdf8 : 0x3b4961);
    g.strokeRect(16, GAME_HEIGHT - 56, 44, 44);
    if (!ready) {
      const ratio = player.resonanceCooldown / Math.max(1, player.resonanceCooldownMax);
      g.fillStyle(0x38bdf8, 0.35);
      g.fillRect(18, GAME_HEIGHT - 54 + (1 - ratio) * 40, 40, ratio * 40);
      this.resonanceCdText.setText(`${Math.ceil(player.resonanceCooldown)}s`).setColor('#94a3b8');
    } else {
      this.resonanceCdText.setText('준비').setColor('#38bdf8');
    }

    // 활성 버프 표시
    if (player.buffs.length > 0) {
      this.buffText.setText(
        player.buffs.map((b) => `${b.label} ${Math.ceil(b.remaining)}s`).join('\n')
      );
    } else {
      this.buffText.setText('');
    }

    // 연속 굴착 COMBO / DIG FEVER 배지 (과열 코어 보유 시에만 표시)
    const hasOverheatCore = player.equippedGear.includes('overheat_core');
    this.comboGfx.clear();
    if (hasOverheatCore && player.comboCount >= 2 && player.comboTimer > 0) {
      const fever = player.feverActive;
      const ratio = Math.max(0, Math.min(1, player.comboTimer / 2.2));
      const pulse = 0.75 + 0.25 * Math.sin(nowSec * 12);
      const bx = 10;
      const by = 92;
      const bw = 178;
      this.comboGfx.fillStyle(fever ? 0x3b1f09 : 0x0c111a, 0.9);
      this.comboGfx.fillRect(bx, by, bw, 28);
      this.comboGfx.lineStyle(2, fever ? 0xffd66b : 0xff8c32, fever ? pulse : 0.85);
      this.comboGfx.strokeRect(bx, by, bw, 28);
      this.comboGfx.fillStyle(fever ? 0xffd66b : 0xff8c32);
      this.comboGfx.fillRect(bx + 2, by + 23, Math.round((bw - 4) * ratio), 3);

      this.comboText
        .setText(fever ? `★ DIG FEVER! x${player.comboCount}` : `COMBO x${player.comboCount}`)
        .setColor(fever ? '#ffd66b' : '#ff8c32')
        .setVisible(true);
    } else {
      this.comboText.setVisible(false);
    }

    // 마지막 60초 / 10초 붉은 비네팅
    this.vignetteGfx.clear();
    if (hasOverheatCore && player.feverActive && remaining > 60) {
      const fp = 0.14 + 0.08 * Math.sin(nowSec * 10);
      this.vignetteGfx.lineStyle(12, 0xffd66b, fp);
      this.vignetteGfx.strokeRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
    if (remaining <= 60) {
      const urgent = remaining <= 10 ? 0.35 : 0.14;
      const pulse = 0.65 + 0.35 * Math.sin(nowSec * (remaining <= 10 ? 10 : 4));
      const a = urgent * pulse;
      this.vignetteGfx.lineStyle(remaining <= 10 ? 32 : 18, 0xff1f44, a);
      this.vignetteGfx.strokeRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
  }
}
