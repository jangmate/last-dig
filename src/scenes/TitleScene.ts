import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT } from '../config';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';

// 메인 타이틀 화면 — 해 질 녘 도시, 주택 마당, 곡괭이 든 주인공, 경보등, 미사일 비행운

export class TitleScene extends Phaser.Scene {
  private bgGfx!: Phaser.GameObjects.Graphics;
  private audio!: AudioSystem;
  private timeAcc = 0;
  private clouds: { x: number; y: number; w: number; s: number }[] = [];
  private modalContainer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.cameras.main.setBackgroundColor('#161824');
    this.bgGfx = this.add.graphics().setDepth(0);

    this.clouds = [
      { x: 90, y: 80, w: 96, s: 12 },
      { x: 380, y: 58, w: 120, s: 8 },
      { x: 670, y: 112, w: 84, s: 15 },
      { x: 840, y: 74, w: 108, s: 10 },
    ];

    // 주인공 캐릭터 (마당에 서서 곡괭이를 들고 하늘을 바라보는 모습)
    const hero = this.add.sprite(246, GAME_HEIGHT - 122, 'player_sheet', 0).setScale(2.1).setDepth(5);
    hero.play('player_idle');
    const pick = this.add
      .image(266, GAME_HEIGHT - 116, 'tool_old_pickaxe')
      .setScale(1.8)
      .setOrigin(0.2, 0.8)
      .setRotation(-0.1)
      .setDepth(6);
    this.tweens.add({
      targets: pick,
      rotation: 0.08,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 로고
    const logoBg = this.add.graphics().setDepth(10);
    logoBg.fillStyle(0x090c14, 0.65);
    logoBg.fillRect(GAME_WIDTH / 2 - 190, 38, 380, 118);
    logoBg.lineStyle(3, 0xff8c32);
    logoBg.strokeRect(GAME_WIDTH / 2 - 190, 38, 380, 118);

    this.add
      .text(GAME_WIDTH / 2, 72, 'LAST DIG', {
        fontFamily: PIXEL_FONT,
        fontSize: '42px',
        color: '#ffd66b',
        stroke: '#3b180e',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .text(GAME_WIDTH / 2, 112, '최후의 굴착', {
        fontFamily: PIXEL_FONT,
        fontSize: '20px',
        color: '#ff8c32',
        stroke: '#1a0c0a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .text(GAME_WIDTH / 2, 138, '지상에 남은 시간 10분', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ffccd5',
      })
      .setOrigin(0.5)
      .setDepth(11);

    // 메뉴 버튼들 (우측 정렬, 픽셀 테두리)
    const menuItems: { label: string; color: string; action: () => void }[] = [
      {
        label: '게임 시작',
        color: '#ffd66b',
        action: () => {
          this.audio.unlock();
          this.audio.playUiClick();
          this.scene.start('IntroScene');
        },
      },
      {
        label: '장비 강화',
        color: '#4ade80',
        action: () => {
          this.audio.unlock();
          this.audio.playUiClick();
          this.scene.start('UpgradeScene');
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

    menuItems.forEach((item, i) => {
      const bx = GAME_WIDTH - 230;
      const by = 192 + i * 48;
      const w = 188;
      const h = 38;

      const bg = this.add.graphics().setDepth(10);
      const drawBox = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x263247 : 0x0c111a, 0.92);
        bg.fillRect(bx, by, w, h);
        bg.lineStyle(hover ? 3 : 2, hover ? 0xffd66b : 0x4b5c78);
        bg.strokeRect(bx, by, w, h);
      };
      drawBox(false);

      const txt = this.add
        .text(bx + w / 2, by + h / 2, item.label, {
          fontFamily: PIXEL_FONT,
          fontSize: '14px',
          color: item.color,
        })
        .setOrigin(0.5)
        .setDepth(11);

      const zone = this.add
        .zone(bx + w / 2, by + h / 2, w, h)
        .setInteractive({ useHandCursor: true })
        .setDepth(12);
      zone.on('pointerover', () => {
        drawBox(true);
        txt.setScale(1.05);
      });
      zone.on('pointerout', () => {
        drawBox(false);
        txt.setScale(1.0);
      });
      zone.on('pointerdown', item.action);
    });

    // 보유 골드 / 최고 기록 미니 표시
    const save = saveSystem.getData();
    this.add
      .text(
        22,
        GAME_HEIGHT - 22,
        `최고 깊이 ${save.bestDepth}m · 보유 골드 ${save.gold}G · 엔딩 ${save.unlockedEndings.length}/5`,
        {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: '#cbd5e1',
          backgroundColor: 'rgba(8,12,18,0.72)',
          padding: { x: 8, y: 4 },
        }
      )
      .setOrigin(0, 1)
      .setDepth(15);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (!this.modalContainer) {
        this.audio.unlock();
        this.scene.start('IntroScene');
      }
    });
  }

  private showControlsModal(): void {
    this.closeModal();
    const dim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.72)
      .setInteractive();
    const g = this.add.graphics();
    g.fillStyle(0x0c111a, 0.96);
    g.fillRect(210, 80, 540, 380);
    g.lineStyle(3, 0x38bdf8);
    g.strokeRect(210, 80, 540, 380);

    const lines = [
      'A / D 또는 ← / →  :  좌우 이동 (벽에서 슬라이드)',
      'Space              :  점프 / 벽 점프 / 이단 점프',
      '마우스 왼쪽 (홀드) :  조준 방향 연속 채굴',
      '마우스 오른쪽      :  선택된 퀵슬롯 아이템 사용',
      '1 ~ 5 / 휠         :  퀵슬롯 전환',
      'Q                  :  지하 공명 탐지 (어둠 속 윤곽)',
      'F                  :  조명 장비 ON/OFF',
      'E                  :  상호작용 (유물 제단 / 생존 장치)',
      'I 또는 TAB         :  인벤토리 및 유물 기록',
      'ESC                :  일시정지 / 창 닫기',
      'M                  :  사운드 음소거 토글',
      'Enter              :  컷신 건너뛰기',
    ];

    const children: Phaser.GameObjects.GameObject[] = [
      dim,
      g,
      this.add
        .text(GAME_WIDTH / 2, 114, '조작 방법', {
          fontFamily: PIXEL_FONT,
          fontSize: '20px',
          color: '#38bdf8',
        })
        .setOrigin(0.5),
    ];

    lines.forEach((l, i) => {
      children.push(
        this.add.text(248, 152 + i * 22, l, {
          fontFamily: PIXEL_FONT,
          fontSize: '12px',
          color: '#e2e8f0',
        })
      );
    });

    const closeBtn = this.add
      .text(GAME_WIDTH / 2, 430, '[닫기]', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#ffd66b',
        backgroundColor: '#1e293b',
        padding: { x: 18, y: 6 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeModal());
    children.push(closeBtn);

    this.modalContainer = this.add.container(0, 0, children).setDepth(60);
  }

  private showSettingsModal(): void {
    this.closeModal();
    const s = saveSystem.getSettings();
    const dim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.72)
      .setInteractive();
    const g = this.add.graphics();
    g.fillStyle(0x0c111a, 0.96);
    g.fillRect(280, 92, 400, 360);
    g.lineStyle(3, 0xffd66b);
    g.strokeRect(280, 92, 400, 360);

    const children: Phaser.GameObjects.GameObject[] = [
      dim,
      g,
      this.add
        .text(GAME_WIDTH / 2, 126, '게임 설정', {
          fontFamily: PIXEL_FONT,
          fontSize: '20px',
          color: '#ffd66b',
        })
        .setOrigin(0.5),
    ];

    const addToggle = (label: string, val: boolean, y: number, onToggle: () => void) => {
      const btn = this.add
        .text(GAME_WIDTH / 2, y, `${label}: ${val ? 'ON' : 'OFF'}`, {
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
      children.push(btn);
    };

    addToggle('사운드 음소거', s.muted, 178, () => {
      saveSystem.updateSettings({ muted: !s.muted });
      this.audio.updateSettings(saveSystem.getSettings());
    });
    addToggle('섬광 효과 완화', s.reduceFlash, 222, () => {
      saveSystem.updateSettings({ reduceFlash: !s.reduceFlash });
    });
    addToggle('화면 흔들림 완화', s.reduceShake, 266, () => {
      saveSystem.updateSettings({ reduceShake: !s.reduceShake });
    });

    const touchLabel =
      s.touchControls === 'auto' ? '자동' : s.touchControls === 'on' ? 'ON' : 'OFF';
    const touchBtn = this.add
      .text(GAME_WIDTH / 2, 310, `터치 패드: ${touchLabel}`, {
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
    children.push(touchBtn);

    const fullBtn = this.add
      .text(GAME_WIDTH / 2, 356, '전체화면 전환', {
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
    children.push(fullBtn);

    const closeBtn = this.add
      .text(GAME_WIDTH / 2, 412, '[닫기]', {
        fontFamily: PIXEL_FONT,
        fontSize: '14px',
        color: '#ffd66b',
        backgroundColor: '#1e293b',
        padding: { x: 18, y: 6 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeModal());
    children.push(closeBtn);

    this.modalContainer = this.add.container(0, 0, children).setDepth(60);
  }

  private closeModal(): void {
    this.modalContainer?.destroy();
    this.modalContainer = null;
  }

  update(_t: number, delta: number): void {
    const dt = delta / 1000;
    this.timeAcc += dt;
    const g = this.bgGfx;
    g.clear();

    // 해 질 녘 계단식 픽셀 하늘
    const sky = [0x1c2541, 0x3b2c4a, 0x733542, 0xb84c3e, 0xe87b48, 0xf4a261];
    sky.forEach((c, i) => {
      g.fillStyle(c);
      g.fillRect(0, i * 68, GAME_WIDTH, 70);
    });

    // 낮은 석양 태양
    g.fillStyle(0xffd66b, 0.9);
    g.fillCircle(280, 265, 58);
    g.fillStyle(0xfff4c4, 0.75);
    g.fillCircle(280, 265, 38);

    // 하늘을 가로지르는 미사일 비행운
    g.fillStyle(0xfff4e0, 0.7);
    for (let i = 0; i < 24; i++) {
      g.fillRect(40 + i * 24, 34 + i * 5.2, 20, 3);
    }
    const mp = (this.timeAcc * 0.08) % 1;
    g.fillStyle(0xff456a);
    g.fillRect(40 + mp * 520, 32 + mp * 120, 8, 4);

    // 움직이는 픽셀 구름
    g.fillStyle(0xffd9c2, 0.65);
    for (const c of this.clouds) {
      c.x += c.s * dt;
      if (c.x > GAME_WIDTH + 40) c.x = -c.w - 30;
      g.fillRect(c.x, c.y, c.w, 18);
      g.fillRect(c.x + 16, c.y - 10, c.w - 32, 12);
    }

    // 원거리 산 & 도시 실루엣
    g.fillStyle(0x282130);
    g.fillRect(0, 310, GAME_WIDTH, 160);
    g.fillRect(90, 265, 190, 55);
    g.fillRect(420, 250, 230, 70);
    g.fillRect(720, 275, 180, 50);

    g.fillStyle(0x16141f);
    for (let i = 0; i < 18; i++) {
      const h = 30 + ((i * 37) % 52);
      g.fillRect(i * 58, 360 - h, 40, h + 20);
      if (i % 2 === 0) {
        g.fillStyle(0xffd66b, 0.65);
        g.fillRect(i * 58 + 10, 360 - h + 12, 5, 5);
        g.fillRect(i * 58 + 22, 360 - h + 24, 5, 5);
        g.fillStyle(0x16141f);
      }
    }

    // 지표면 흙 & 잔디
    const groundY = GAME_HEIGHT - 96;
    g.fillStyle(0x47943a);
    g.fillRect(0, groundY, GAME_WIDTH, 16);
    g.fillStyle(0x62ba4a);
    g.fillRect(0, groundY, GAME_WIDTH, 6);
    g.fillStyle(0x4f301b);
    g.fillRect(0, groundY + 16, GAME_WIDTH, 84);
    g.fillStyle(0x6e4327);
    for (let x = 0; x < GAME_WIDTH; x += 64) {
      g.fillRect(x + 12, groundY + 28, 22, 14);
      g.fillRect(x + 40, groundY + 52, 16, 12);
    }

    // 좌측 작은 주택
    g.fillStyle(0xe8dfc8);
    g.fillRect(62, groundY - 108, 128, 108);
    g.fillStyle(0x8c3b2b);
    g.fillRect(48, groundY - 128, 156, 26);
    g.fillStyle(0x6e4427);
    g.fillRect(86, groundY - 52, 26, 52);
    g.fillStyle(0xffd66b);
    g.fillRect(132, groundY - 76, 38, 28);

    // 나무
    g.fillStyle(0x5c3c22);
    g.fillRect(380, groundY - 56, 14, 56);
    g.fillStyle(0x285431);
    g.fillRect(352, groundY - 106, 70, 56);
    g.fillStyle(0x3a7542);
    g.fillRect(362, groundY - 120, 50, 28);

    // 붉게 깜빡이는 재난 경보등
    g.fillStyle(0x334155);
    g.fillRect(488, groundY - 146, 8, 146);
    g.fillStyle(0x1e293b);
    g.fillRect(478, groundY - 162, 28, 20);
    const blink = Math.floor(this.timeAcc * 4) % 2 === 0;
    g.fillStyle(blink ? 0xff2e4c : 0x5c1824);
    g.fillRect(484, groundY - 158, 16, 12);
    if (blink) {
      g.fillStyle(0xff2e4c, 0.22);
      g.fillCircle(492, groundY - 152, 34);
    }
  }
}
