import { PIXEL_FONT } from '../config';
import { CHARACTER_DEFS } from '../graphics/CharacterSprites';
import { saveSystem } from '../systems/SaveSystem';
import type { BossHudState, PlayerState } from '../types';
import { BranchModal, type BranchChoice } from '../ui/BranchModal';
import { DepthMeter } from '../ui/DepthMeter';
import { HealthBar } from '../ui/HealthBar';
import { InventoryUI } from '../ui/Inventory';
import { MissileHUD } from '../ui/MissileHUD';
import { shouldShowMobilePad } from '../ui/MobileGamepad';
import { NotificationUI } from '../ui/Notification';
import { PauseMenuUI } from '../ui/PauseMenu';
import { QuickSlotHUD } from '../ui/QuickSlot';
import { eventBus } from '../utils/eventBus';

// 조명/카메라 줌에 영향받지 않는 독립 UI 오버레이 씬
// - 유물 아이콘 / 공명 Q 박스 / 도박 모달 제거
// - 초반 수직굴 줌아웃 시 LAST DIG 로고 시네마틱 오버레이 포함

export interface UISnapshot {
  player: PlayerState;
  remaining: number;
  progress: number;
  frozen: boolean;
  layerName: string;
  nowSec: number;
  dangerRatio: number;
  boss: BossHudState | null;
}

export class UIScene extends Phaser.Scene {
  private healthBar!: HealthBar;
  private missileHUD!: MissileHUD;
  private depthMeter!: DepthMeter;
  private quickSlots!: QuickSlotHUD;
  private notifications!: NotificationUI;
  private inventoryUI!: InventoryUI;
  private pauseMenu!: PauseMenuUI;
  private branchModal!: BranchModal;

  private bossBarGfx!: Phaser.GameObjects.Graphics;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossHpText!: Phaser.GameObjects.Text;

  private zoneBox!: Phaser.GameObjects.Graphics;
  private layerText!: Phaser.GameObjects.Text;
  private charText!: Phaser.GameObjects.Text;
  private buffText!: Phaser.GameObjects.Text;
  private comboGfx!: Phaser.GameObjects.Graphics;
  private comboText!: Phaser.GameObjects.Text;
  private vignetteGfx!: Phaser.GameObjects.Graphics;

  private introLogoContainer!: Phaser.GameObjects.Container;
  private introLogoTitle!: Phaser.GameObjects.Text;
  private introLogoSub!: Phaser.GameObjects.Text;

  private unsubs: (() => void)[] = [];
  private resizeHandler: (() => void) | null = null;

  private callbacks: {
    onSelectSlot?: (idx: number) => void;
    onResume?: () => void;
    onRestart?: () => void;
    onTitle?: () => void;
    onSettingsChanged?: () => void;
    onCloseInventory?: () => void;
    onBranchSelect?: (choice: BranchChoice) => void;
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

    // 우측 상단 현재 지층 & 선택 생존자 배지
    this.zoneBox = this.add.graphics();
    this.layerText = this.add
      .text(0, 0, '지표 수직굴', {
        fontFamily: PIXEL_FONT,
        fontSize: '13px',
        color: '#ffd66b',
      })
      .setOrigin(1, 0.5);
    this.charText = this.add
      .text(0, 0, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#94a3b8',
      })
      .setOrigin(1, 0.5);

    // 줌아웃 오프닝 LAST DIG 로고 오버레이 (비차단)
    this.introLogoTitle = this.add
      .text(0, -18, 'LAST DIG', {
        fontFamily: PIXEL_FONT,
        fontSize: '48px',
        color: '#ffd66b',
        stroke: '#240f08',
        strokeThickness: 7,
      })
      .setOrigin(0.5);
    this.introLogoSub = this.add
      .text(0, 26, '최후의 굴착 · 지상에 남은 시간 6분', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#ff8c32',
        stroke: '#0b080a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.introLogoContainer = this.add
      .container(0, 0, [this.introLogoTitle, this.introLogoSub])
      .setAlpha(0)
      .setDepth(80);

    // 좌측 상단 아래: 연속 굴착 COMBO / DIG FEVER 배지 (과열 코어 보유 시)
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
      .text(0, 0, '', {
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
    this.branchModal = new BranchModal(this, (choice) => {
      this.callbacks.onBranchSelect?.(choice);
    });

    // 상단 보스 체력바
    this.bossBarGfx = this.add.graphics().setDepth(70);
    this.bossNameText = this.add
      .text(0, 0, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffd66b',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(71)
      .setVisible(false);
    this.bossHpText = this.add
      .text(0, 0, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        color: '#fff',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(71)
      .setVisible(false);

    this.refreshLayout();
    this.resizeHandler = () => this.refreshLayout();
    this.scale.on('resize', this.resizeHandler);

    this.unsubs.push(
      eventBus.on('toast:show', (msg) => {
        this.notifications.push(msg);
      })
    );
    this.unsubs.push(
      eventBus.on('layer:changed', ({ name, depth }) => {
        this.notifications.push({
          text: `지하 ${depth}m · ${name}`,
          color: '#38bdf8',
          duration: 2.8,
        });
      })
    );
    this.unsubs.push(
      eventBus.on('introLogo:show', () => {
        this.tweens.killTweensOf(this.introLogoContainer);
        this.tweens.add({
          targets: this.introLogoContainer,
          alpha: 1,
          duration: 1400,
          ease: 'Sine.easeOut',
        });
      })
    );
    this.unsubs.push(
      eventBus.on('introLogo:hide', () => {
        this.tweens.killTweensOf(this.introLogoContainer);
        this.tweens.add({
          targets: this.introLogoContainer,
          alpha: 0,
          duration: 1200,
          ease: 'Sine.easeIn',
        });
      })
    );

    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
      this.unsubs.forEach((u) => u());
      this.unsubs = [];
      this.branchModal.destroy();
      this.notifications.destroy();
    });
  }

  refreshLayout(): void {
    if (!this.missileHUD) return;
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const mobilePadActive = shouldShowMobilePad(saveSystem.getSettings().touchControls);

    this.missileHUD.resize(vw);
    this.healthBar.setPosition(10, isPortrait ? 72 : 10);
    this.depthMeter.resize(vw, vh, mobilePadActive);
    this.quickSlots.resize(vw, vh, mobilePadActive);
    this.inventoryUI.layout(vw, vh);
    this.pauseMenu.layout(vw, vh);
    this.branchModal.layout(vw, vh);

    // 우측 상단 지층 박스
    const rx = vw - 186;
    const ry = isPortrait ? 72 : 10;
    this.zoneBox.clear();
    this.zoneBox.fillStyle(0x0c111a, 0.84);
    this.zoneBox.fillRect(rx, ry, 176, 52);
    this.zoneBox.lineStyle(2, 0x3b4961);
    this.zoneBox.strokeRect(rx, ry, 176, 52);
    this.layerText.setPosition(vw - 20, ry + 18);
    this.charText.setPosition(vw - 20, ry + 36);

    // 오프닝 줌아웃 로고 위치/크기
    this.introLogoContainer.setPosition(vw / 2, isPortrait ? vh * 0.28 : vh * 0.26);
    this.introLogoTitle.setFontSize(isPortrait ? 40 : 52);
    this.introLogoSub.setFontSize(isPortrait ? 12 : 14);

    // 활성 버프 위치
    this.buffText.setPosition(vw - (isPortrait ? 14 : 24), isPortrait ? vh - 360 : vh - 24);
  }

  setInventoryOpen(open: boolean, state: PlayerState): void {
    this.inventoryUI.setOpen(open, state);
  }

  setPauseOpen(open: boolean): void {
    this.pauseMenu.setOpen(open);
  }

  openBranchModal(lootCount: number): void {
    this.branchModal.open(lootCount);
  }

  sync(dt: number, snap: UISnapshot): void {
    const { player, remaining, progress, frozen, layerName, nowSec, boss } = snap;
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;

    this.healthBar.update(player);
    this.missileHUD.update(remaining, progress, frozen, nowSec, player.actMode, player.depth);
    this.depthMeter.update(player.depth, player.actMode);
    this.quickSlots.update(player);
    this.notifications.setBossBarVisible(!!boss);
    this.notifications.update(dt);

    // 보스 체력바 렌더링
    this.bossBarGfx.clear();
    if (boss) {
      const bw = Math.min(390, vw - 40);
      const bx = Math.round((vw - bw) / 2);
      const by = isPortrait ? 132 : 70;
      const ratio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
      const barHex = Phaser.Display.Color.HexStringToColor(boss.color).color;
      this.bossBarGfx.fillStyle(0x090c14, 0.92);
      this.bossBarGfx.fillRect(bx - 2, by - 2, bw + 4, 24);
      this.bossBarGfx.lineStyle(2, barHex, 0.95);
      this.bossBarGfx.strokeRect(bx - 2, by - 2, bw + 4, 24);
      this.bossBarGfx.fillStyle(0x1f2937);
      this.bossBarGfx.fillRect(bx, by, bw, 20);
      this.bossBarGfx.fillStyle(barHex, 0.95);
      this.bossBarGfx.fillRect(bx, by, Math.round(bw * ratio), 20);
      this.bossNameText
        .setPosition(bx + 8, by + 10)
        .setText(`${boss.name}${boss.id === 'earth_core' ? ` [P${boss.phase}]` : ''}`)
        .setVisible(true);
      this.bossHpText
        .setPosition(bx + bw - 8, by + 10)
        .setText(`${boss.hp} / ${boss.maxHp}`)
        .setVisible(true);
    } else {
      this.bossNameText.setVisible(false);
      this.bossHpText.setVisible(false);
    }

    const charDef = CHARACTER_DEFS[player.characterId];
    this.layerText.setText(layerName);
    this.charText.setText(`${charDef.name} (${charDef.role})`).setColor(charDef.accentColor);

    if (player.buffs.length > 0) {
      this.buffText.setText(
        player.buffs.map((b) => `${b.label} ${Math.ceil(b.remaining)}s`).join('\n')
      );
    } else {
      this.buffText.setText('');
    }

    const hasOverheatCore = player.equippedGear.includes('overheat_core');
    this.comboGfx.clear();
    if (hasOverheatCore && player.comboCount >= 2 && player.comboTimer > 0) {
      const fever = player.feverActive;
      const ratio = Math.max(0, Math.min(1, player.comboTimer / 2.2));
      const pulse = 0.75 + 0.25 * Math.sin(nowSec * 12);
      const bx = 10;
      const by = isPortrait ? 156 : 92;
      const bw = 178;
      this.comboGfx.fillStyle(fever ? 0x3b1f09 : 0x0c111a, 0.9);
      this.comboGfx.fillRect(bx, by, bw, 28);
      this.comboGfx.lineStyle(2, fever ? 0xffd66b : 0xff8c32, fever ? pulse : 0.85);
      this.comboGfx.strokeRect(bx, by, bw, 28);
      this.comboGfx.fillStyle(fever ? 0xffd66b : 0xff8c32);
      this.comboGfx.fillRect(bx + 2, by + 23, Math.round((bw - 4) * ratio), 3);

      this.comboText
        .setPosition(bx + 8, by + 5)
        .setText(fever ? `★ DIG FEVER! x${player.comboCount}` : `COMBO x${player.comboCount}`)
        .setColor(fever ? '#ffd66b' : '#ff8c32')
        .setVisible(true);
    } else {
      this.comboText.setVisible(false);
    }

    this.vignetteGfx.clear();
    if (hasOverheatCore && player.feverActive && remaining > 60) {
      const fp = 0.14 + 0.08 * Math.sin(nowSec * 10);
      this.vignetteGfx.lineStyle(12, 0xffd66b, fp);
      this.vignetteGfx.strokeRect(0, 0, vw, vh);
    }
    if (remaining <= 60) {
      const urgent = remaining <= 10 ? 0.35 : 0.14;
      const pulse = 0.65 + 0.35 * Math.sin(nowSec * (remaining <= 10 ? 10 : 4));
      const a = urgent * pulse;
      this.vignetteGfx.lineStyle(remaining <= 10 ? 32 : 18, 0xff1f44, a);
      this.vignetteGfx.strokeRect(0, 0, vw, vh);
    }
  }
}
