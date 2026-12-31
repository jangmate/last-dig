import { PIXEL_FONT } from '../config';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import { bindViewportResize, syncSceneViewport } from '../utils/viewport';

// 메인 타이틀 화면 — 해 질 녘 도시, 주택 마당, 곡괭이 든 주인공, 경보등, 미사일 비행운 (모바일 세로/가로 반응형)

export class TitleScene extends Phaser.Scene {
  private bgGfx!: Phaser.GameObjects.Graphics;
  private audio!: AudioSystem;
  private timeAcc = 0;
  private clouds: { x: number; yRatio: number; w: number; s: number }[] = [];
  private uiContainer: Phaser.GameObjects.Container | null = null;
  private pickTween: Phaser.Tweens.Tween | null = null;
  private modalContainer: Phaser.GameObjects.Container | null = null;
  private activeModal: 'none' | 'controls' | 'settings' = 'none';
  private unbindResize: (() => void) | null = null;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    syncSceneViewport(this);
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.cameras.main.setBackgroundColor('#161824');
    this.bgGfx = this.add.graphics().setDepth(0);
    this.activeModal = 'none';

    this.clouds = [
      { x: 90, yRatio: 0.24, w: 96, s: 12 },
      { x: 380, yRatio: 0.17, w: 120, s: 8 },
      { x: 670, yRatio: 0.34, w: 84, s: 15 },
      { x: 840, yRatio: 0.22, w: 108, s: 10 },
    ];

    this.rebuildLayout();

    this.unbindResize = bindViewportResize(this, () => {
      this.rebuildLayout();
    });

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (this.activeModal === 'none') {
        this.audio.unlock();
        this.scene.start('IntroScene');
      }
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.activeModal !== 'none') {
        this.closeModal();
      }
    });

    this.events.once('shutdown', () => {
      this.unbindResize?.();
      this.unbindResize = null;
      this.pickTween?.stop();
      this.pickTween = null;
      this.uiContainer?.destroy();
      this.uiContainer = null;
      this.closeModal();
    });
  }

  private getGroundY(vh: number, isPortrait: boolean): number {
    return isPortrait ? Math.round(vh * 0.48) : vh - 96;
  }

  private rebuildLayout(): void {
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const groundY = this.getGroundY(vh, isPortrait);

    this.pickTween?.stop();
    this.pickTween = null;
    this.uiContainer?.destroy();

    const children: Phaser.GameObjects.GameObject[] = [];

    // 주인공 캐릭터 (마당에 서서 곡괭이를 들고 하늘을 바라보는 모습)
    const heroX = isPortrait ? Math.round(vw / 2) : 246;
    const heroY = isPortrait ? groundY - 30 : groundY - 26;
    const heroScale = isPortrait ? 2.4 : 2.1;
    const hero = this.add.sprite(heroX, heroY, 'player_sheet', 0).setScale(heroScale);
    hero.play('player_idle');

    const pick = this.add
      .image(heroX + (isPortrait ? 24 : 20), heroY + 6, 'tool_old_pickaxe')
      .setScale(isPortrait ? 2.0 : 1.8)
      .setOrigin(0.2, 0.8)
      .setRotation(-0.1);
    this.pickTween = this.tweens.add({
      targets: pick,
      rotation: 0.08,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    children.push(hero, pick);

    // 로고 카드
    const logoW = isPortrait ? Math.min(440, vw - 40) : 380;
    const logoH = isPortrait ? 116 : 118;
    const logoX = Math.round((vw - logoW) / 2);
    const logoY = isPortrait ? Math.max(32, Math.round(vh * 0.045)) : 38;

    const logoBg = this.add.graphics();
    logoBg.fillStyle(0x090c14, 0.68);
    logoBg.fillRect(logoX, logoY, logoW, logoH);
    logoBg.lineStyle(3, 0xff8c32);
    logoBg.strokeRect(logoX, logoY, logoW, logoH);
    children.push(logoBg);

    children.push(
      this.add
        .text(vw / 2, logoY + 34, 'LAST DIG', {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '40px' : '42px',
          color: '#ffd66b',
          stroke: '#3b180e',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      this.add
        .text(vw / 2, logoY + 74, '최후의 굴착', {
          fontFamily: PIXEL_FONT,
          fontSize: '20px',
          color: '#ff8c32',
          stroke: '#1a0c0a',
          strokeThickness: 4,
        })
        .setOrigin(0.5),
      this.add
        .text(vw / 2, logoY + 100, '지상에 남은 시간 6분', {
          fontFamily: PIXEL_FONT,
          fontSize: '12px',
          color: '#ffccd5',
        })
        .setOrigin(0.5)
    );

    // 메뉴 버튼들 (생존자 보관함 RPG 창고 추가)
    const stashCount = saveSystem.getData().stash.length;
    const menuItems: { label: string; color: string; action: () => void }[] = [
      {
        label: isPortrait ? '▶ 게임 시작' : '게임 시작',
        color: '#ffd66b',
        action: () => {
          this.audio.unlock();
          this.audio.playUiClick();
          this.scene.start('IntroScene');
        },
      },
      {
        label: `생존자 보관함 (${stashCount})`,
        color: '#4ade80',
        action: () => {
          this.audio.unlock();
          this.audio.playUiClick();
          this.scene.start('StashScene');
        },
      },
      {
        label: '발견 도감 · 기록',
        color: '#38bdf8',
        action: () => {
          this.audio.unlock();
          this.audio.playUiClick();
          this.scene.start('CollectionScene');
        },
      },
      {
        label: '조작 방법',
        color: '#e2e8f0',
        action: () => this.showControlsModal(),
      },
      {
        label: '설정',
        color: '#cbd5e1',
        action: () => this.showSettingsModal(),
      },
    ];

    const btnW = isPortrait ? Math.min(340, vw - 64) : 188;
    const availH = vh - (groundY + 38) - 56;
    const btnH = isPortrait
      ? Math.min(46, Math.max(36, Math.floor((availH - 4 * 10) / 5)))
      : 40;
    const btnGap = isPortrait ? (vh < 820 ? 8 : 10) : 10;
    const startY = isPortrait ? groundY + 38 : 190;

    menuItems.forEach((item, i) => {
      const bx = isPortrait ? Math.round((vw - btnW) / 2) : vw - 230;
      const by = startY + i * (btnH + btnGap);
      const isPrimary = i === 0;

      const bg = this.add.graphics();
      const drawBox = (hover: boolean) => {
        bg.clear();
        const baseFill = isPrimary && isPortrait ? 0x2d1d0c : 0x0c111a;
        bg.fillStyle(hover ? 0x263247 : baseFill, 0.94);
        bg.fillRect(bx, by, btnW, btnH);
        const baseStroke = isPrimary && isPortrait ? 0xffd66b : 0x4b5c78;
        bg.lineStyle(hover || (isPrimary && isPortrait) ? 3 : 2, hover ? 0xffd66b : baseStroke);
        bg.strokeRect(bx, by, btnW, btnH);
      };
      drawBox(false);

      const txt = this.add
        .text(bx + btnW / 2, by + btnH / 2, item.label, {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? (isPrimary ? '17px' : '15px') : '14px',
          color: item.color,
        })
        .setOrigin(0.5);

      const zone = this.add
        .zone(bx + btnW / 2, by + btnH / 2, btnW, btnH)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        drawBox(true);
        txt.setScale(1.04);
      });
      zone.on('pointerout', () => {
        drawBox(false);
        txt.setScale(1.0);
      });
      zone.on('pointerdown', item.action);

      children.push(bg, txt, zone);
    });

    // 보유 골드 / 최고 기록 미니 표시
    const save = saveSystem.getData();
    const statsLbl = this.add
      .text(
        isPortrait ? vw / 2 : 22,
        vh - 22,
        `최고 ${save.bestDepth}m · 엔딩 ${save.unlockedEndings.length}/5 · 보스 ${save.bossesDefeated.length}/3 · 정착민 ${save.campSurvivors}명`,
        {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: '#cbd5e1',
          backgroundColor: 'rgba(8,12,18,0.72)',
          padding: { x: 8, y: 4 },
        }
      )
      .setOrigin(isPortrait ? 0.5 : 0, 1);
    children.push(statsLbl);

    this.uiContainer = this.add.container(0, 0, children).setDepth(10);

    // 열려 있던 모달이 있다면 새 뷰포트에 맞춰 재정렬
    if (this.activeModal === 'controls') this.showControlsModal();
    else if (this.activeModal === 'settings') this.showSettingsModal();
  }

  private showControlsModal(): void {
    this.closeModal();
    this.activeModal = 'controls';
    const vw = this.scale.width;
    const vh = this.scale.height;
    const modalW = 560;
    const modalH = 406;
    const scale = Math.min(1, (vw - 24) / modalW, (vh - 24) / modalH);

    const dim = this.add
      .rectangle(vw / 2, vh / 2, vw, vh, 0x000000, 0.72)
      .setInteractive();
    const g = this.add.graphics();
    g.fillStyle(0x0c111a, 0.96);
    g.fillRect(-modalW / 2, -modalH / 2, modalW, modalH);
    g.lineStyle(3, 0x38bdf8);
    g.strokeRect(-modalW / 2, -modalH / 2, modalW, modalH);

    const lines = [
      'A / D 또는 ← / →  :  좌우 이동 (무제한 · 벽 슬라이드)',
      'Space              :  점프 / 벽 점프 / 이단 점프',
      '마우스 왼쪽 (홀드) :  방향 보정 자동 채굴 / 몬스터 공격',
      '마우스 오른쪽      :  선택된 퀵슬롯 아이템 사용',
      '1 ~ 5 / 휠         :  퀵슬롯 전환 (기본 3칸, 벨트 5칸)',
      'F                  :  조명 장비 ON/OFF',
      'I 또는 TAB         :  인벤토리 및 구간 가이드',
      'ESC                :  일시정지 / 창 닫기',
      'M / Enter          :  음소거 토글 / 컷신 건너뛰기',
      '※ 어둠 속 작은 반짝임 가까이 가면 희귀도가 드러납니다',
      '모바일 터치        :  좌측 조이스틱 · 우측 채굴/점프/사용',
    ];

    const panelChildren: Phaser.GameObjects.GameObject[] = [
      g,
      this.add
        .text(0, -modalH / 2 + 34, '조작 방법', {
          fontFamily: PIXEL_FONT,
          fontSize: '20px',
          color: '#38bdf8',
        })
        .setOrigin(0.5),
    ];

    lines.forEach((l, i) => {
      panelChildren.push(
        this.add.text(-modalW / 2 + 32, -modalH / 2 + 72 + i * 23, l, {
          fontFamily: PIXEL_FONT,
          fontSize: '12px',
          color: i === lines.length - 1 ? '#ffd66b' : '#e2e8f0',
        })
      );
    });

    const closeBtn = this.add
      .text(0, modalH / 2 - 30, '[닫기]', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#ffd66b',
        backgroundColor: '#1e293b',
        padding: { x: 18, y: 6 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeModal());
    panelChildren.push(closeBtn);

    const panelContainer = this.add
      .container(vw / 2, vh / 2, panelChildren)
      .setScale(scale);

    this.modalContainer = this.add.container(0, 0, [dim, panelContainer]).setDepth(60);
  }

  private showSettingsModal(): void {
    this.closeModal();
    this.activeModal = 'settings';
    const s = saveSystem.getSettings();
    const vw = this.scale.width;
    const vh = this.scale.height;
    const modalW = 400;
    const modalH = 368;
    const scale = Math.min(1, (vw - 24) / modalW, (vh - 24) / modalH);

    const dim = this.add
      .rectangle(vw / 2, vh / 2, vw, vh, 0x000000, 0.72)
      .setInteractive();
    const g = this.add.graphics();
    g.fillStyle(0x0c111a, 0.96);
    g.fillRect(-modalW / 2, -modalH / 2, modalW, modalH);
    g.lineStyle(3, 0xffd66b);
    g.strokeRect(-modalW / 2, -modalH / 2, modalW, modalH);

    const panelChildren: Phaser.GameObjects.GameObject[] = [
      g,
      this.add
        .text(0, -modalH / 2 + 34, '게임 설정', {
          fontFamily: PIXEL_FONT,
          fontSize: '20px',
          color: '#ffd66b',
        })
        .setOrigin(0.5),
    ];

    const addToggle = (label: string, val: boolean, y: number, onToggle: () => void) => {
      const btn = this.add
        .text(0, y, `${label}: ${val ? 'ON' : 'OFF'}`, {
          fontFamily: PIXEL_FONT,
          fontSize: '13px',
          color: val ? '#4ade80' : '#cbd5e1',
          backgroundColor: '#1a2436',
          padding: { x: 16, y: 8 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', () => {
        onToggle();
        this.showSettingsModal();
      });
      panelChildren.push(btn);
    };

    addToggle('사운드 음소거', s.muted, -modalH / 2 + 88, () => {
      saveSystem.updateSettings({ muted: !s.muted });
      this.audio.updateSettings(saveSystem.getSettings());
    });
    addToggle('섬광 효과 완화', s.reduceFlash, -modalH / 2 + 132, () => {
      saveSystem.updateSettings({ reduceFlash: !s.reduceFlash });
    });
    addToggle('화면 흔들림 완화', s.reduceShake, -modalH / 2 + 176, () => {
      saveSystem.updateSettings({ reduceShake: !s.reduceShake });
    });

    const touchLabel =
      s.touchControls === 'auto' ? '자동' : s.touchControls === 'on' ? 'ON' : 'OFF';
    const touchBtn = this.add
      .text(0, -modalH / 2 + 220, `터치 패드: ${touchLabel}`, {
        fontFamily: PIXEL_FONT,
        fontSize: '13px',
        color: s.touchControls === 'off' ? '#94a3b8' : '#ffd66b',
        backgroundColor: '#1a2436',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    touchBtn.on('pointerdown', () => {
      const next =
        s.touchControls === 'auto' ? 'on' : s.touchControls === 'on' ? 'off' : 'auto';
      saveSystem.updateSettings({ touchControls: next });
      this.showSettingsModal();
    });
    panelChildren.push(touchBtn);

    const fullBtn = this.add
      .text(0, -modalH / 2 + 266, '전체화면 전환', {
        fontFamily: PIXEL_FONT,
        fontSize: '13px',
        color: '#38bdf8',
        backgroundColor: '#1a2436',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    fullBtn.on('pointerdown', () => {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
    });
    panelChildren.push(fullBtn);

    const closeBtn = this.add
      .text(0, modalH / 2 - 34, '[닫기]', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#ffd66b',
        backgroundColor: '#1e293b',
        padding: { x: 18, y: 6 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeModal());
    panelChildren.push(closeBtn);

    const panelContainer = this.add
      .container(vw / 2, vh / 2, panelChildren)
      .setScale(scale);

    this.modalContainer = this.add.container(0, 0, [dim, panelContainer]).setDepth(60);
  }

  private closeModal(): void {
    this.activeModal = 'none';
    this.modalContainer?.destroy();
    this.modalContainer = null;
  }

  update(_t: number, delta: number): void {
    const dt = delta / 1000;
    this.timeAcc += dt;
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const groundY = this.getGroundY(vh, isPortrait);
    const g = this.bgGfx;
    g.clear();

    // 해 질 녘 계단식 픽셀 하늘 (0 .. groundY)
    const sky = [0x1c2541, 0x3b2c4a, 0x733542, 0xb84c3e, 0xe87b48, 0xf4a261];
    const bandH = Math.ceil(groundY / sky.length);
    sky.forEach((c, i) => {
      g.fillStyle(c);
      g.fillRect(0, i * bandH, vw, bandH + 2);
    });

    // 낮은 석양 태양
    const sunX = isPortrait ? Math.round(vw * 0.32) : 280;
    const sunY = groundY - (isPortrait ? 135 : 179);
    const sunR = isPortrait ? 48 : 58;
    g.fillStyle(0xffd66b, 0.9);
    g.fillCircle(sunX, sunY, sunR);
    g.fillStyle(0xfff4c4, 0.75);
    g.fillCircle(sunX, sunY, Math.round(sunR * 0.66));

    // 하늘을 가로지르는 미사일 비행운
    const trailStartX = isPortrait ? 24 : 40;
    const trailEndX = vw - 40;
    const trailSpanX = Math.max(200, trailEndX - trailStartX);
    const trailStartY = isPortrait ? 178 : 34;
    const trailEndY = trailStartY + (isPortrait ? 92 : 120);
    g.fillStyle(0xfff4e0, 0.7);
    const steps = isPortrait ? 18 : 24;
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      g.fillRect(trailStartX + f * trailSpanX * 0.85, trailStartY + f * (trailEndY - trailStartY), 20, 3);
    }
    const mp = (this.timeAcc * 0.08) % 1;
    g.fillStyle(0xff456a);
    g.fillRect(
      trailStartX + mp * trailSpanX * 0.85,
      trailStartY + mp * (trailEndY - trailStartY) - 2,
      8,
      4
    );

    // 움직이는 픽셀 구름 (지표면 위쪽에만 배치)
    const maxCloudY = Math.max(60, groundY - 90);
    g.fillStyle(0xffd9c2, 0.65);
    for (const c of this.clouds) {
      c.x += c.s * dt;
      if (c.x > vw + 40) c.x = -c.w - 30;
      const cy = Math.round(Math.min(maxCloudY, c.yRatio * groundY + (isPortrait ? 80 : 0)));
      g.fillRect(c.x, cy, c.w, 18);
      g.fillRect(c.x + 16, cy - 10, c.w - 32, 12);
    }

    // 원거리 산 & 도시 실루엣 (groundY 기준)
    g.fillStyle(0x282130);
    g.fillRect(0, groundY - 134, vw, 134);
    g.fillRect(Math.round(vw * 0.08), groundY - 179, Math.round(vw * 0.22), 55);
    g.fillRect(Math.round(vw * 0.44), groundY - 194, Math.round(vw * 0.26), 70);
    g.fillRect(Math.round(vw * 0.74), groundY - 169, Math.round(vw * 0.2), 50);

    g.fillStyle(0x16141f);
    const cityCols = Math.ceil(vw / 54) + 1;
    for (let i = 0; i < cityCols; i++) {
      const h = 30 + ((i * 37) % 52);
      const bx = i * 54;
      g.fillRect(bx, groundY - 64 - h, 40, h + 64);
      if (i % 2 === 0) {
        g.fillStyle(0xffd66b, 0.65);
        g.fillRect(bx + 10, groundY - 64 - h + 12, 5, 5);
        g.fillRect(bx + 22, groundY - 64 - h + 24, 5, 5);
        g.fillStyle(0x16141f);
      }
    }

    // 지표면 잔디 & 깊은 지하 토양 섹션 (세로 모드에서는 메뉴 배경 역할)
    g.fillStyle(0x47943a);
    g.fillRect(0, groundY, vw, 16);
    g.fillStyle(0x62ba4a);
    g.fillRect(0, groundY, vw, 6);

    const earthH = vh - (groundY + 16);
    g.fillStyle(0x3a2315);
    g.fillRect(0, groundY + 16, vw, earthH);
    if (isPortrait) {
      // 깊이에 따른 암석 지층 그라데이션 밴드
      const strata = [0x3d2618, 0x2c1b13, 0x1e1820, 0x13131b, 0x0d0f16];
      const sh = Math.ceil(earthH / strata.length);
      strata.forEach((sc, i) => {
        g.fillStyle(sc);
        g.fillRect(0, groundY + 16 + i * sh, vw, sh + 2);
      });
    } else {
      g.fillStyle(0x4f301b);
      g.fillRect(0, groundY + 16, vw, earthH);
    }

    // 토양/암석 질감 및 은은한 광물 반짝임
    g.fillStyle(0x6e4327, isPortrait ? 0.5 : 1);
    for (let x = 0; x < vw; x += 64) {
      g.fillRect(x + 12, groundY + 28, 22, 14);
      g.fillRect(x + 40, groundY + 52, 16, 12);
    }
    if (isPortrait) {
      const oreDots: [number, number, number][] = [
        [46, 120, 0xffd66b],
        [vw - 52, 170, 0x38bdf8],
        [68, 290, 0xc084fc],
        [vw - 44, 340, 0xff8c32],
        [52, 430, 0x4ade80],
        [vw - 68, 480, 0xffd66b],
      ];
      oreDots.forEach(([ox, oy, col], i) => {
        const dy = groundY + oy;
        if (dy < vh - 24) {
          const pulse = 0.35 + 0.35 * Math.sin(this.timeAcc * 2.4 + i * 1.4);
          g.fillStyle(col, pulse * 0.28);
          g.fillCircle(ox, dy, 12);
          g.fillStyle(col, pulse);
          g.fillRect(ox - 2, dy - 2, 4, 4);
        }
      });
    }

    // 좌측 작은 주택
    const hx = isPortrait ? 24 : 62;
    const hw = isPortrait ? 104 : 128;
    const hh = isPortrait ? 88 : 108;
    g.fillStyle(0xe8dfc8);
    g.fillRect(hx, groundY - hh, hw, hh);
    g.fillStyle(0x8c3b2b);
    g.fillRect(hx - 12, groundY - hh - 18, hw + 24, 22);
    g.fillStyle(0x6e4427);
    g.fillRect(hx + (isPortrait ? 18 : 24), groundY - 46, 22, 46);
    g.fillStyle(0xffd66b);
    g.fillRect(hx + (isPortrait ? 56 : 70), groundY - (isPortrait ? 62 : 76), isPortrait ? 30 : 38, isPortrait ? 24 : 28);

    // 나무
    const treeX = isPortrait ? vw - 118 : 380;
    g.fillStyle(0x5c3c22);
    g.fillRect(treeX, groundY - 56, 14, 56);
    g.fillStyle(0x285431);
    g.fillRect(treeX - 28, groundY - 106, 70, 56);
    g.fillStyle(0x3a7542);
    g.fillRect(treeX - 18, groundY - 120, 50, 28);

    // 붉게 깜빡이는 재난 경보등
    const bx = isPortrait ? vw - 52 : 488;
    g.fillStyle(0x334155);
    g.fillRect(bx, groundY - 146, 8, 146);
    g.fillStyle(0x1e293b);
    g.fillRect(bx - 10, groundY - 162, 28, 20);
    const blink = Math.floor(this.timeAcc * 4) % 2 === 0;
    g.fillStyle(blink ? 0xff2e4c : 0x5c1824);
    g.fillRect(bx - 4, groundY - 158, 16, 12);
    if (blink) {
      g.fillStyle(0xff2e4c, 0.22);
      g.fillCircle(bx + 4, groundY - 152, 34);
    }
  }
}
