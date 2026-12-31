import { PIXEL_FONT } from '../config';
import { CHARACTER_DEFS, CHARACTER_ORDER, CITIZEN_COUNT } from '../graphics/CharacterSprites';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import type { CharacterId } from '../types';
import { bindViewportResize, syncSceneViewport } from '../utils/viewport';

// 3단계 시네마틱 인트로 씬:
// 1) 핵 발사 & 혼란스러운 군중  2) 3명 생존자 스포트라이트 선택  3) 선택 캐릭터 줌인 + 곡괭이 줍기

type IntroStage = 'launch_crowd' | 'select' | 'zoom_pickup';

interface CrowdMember {
  x: number;
  dir: number;
  speed: number;
  sprite: Phaser.GameObjects.Sprite;
  phase: number;
}

export class IntroScene extends Phaser.Scene {
  private audio!: AudioSystem;
  private gfx!: Phaser.GameObjects.Graphics;
  private uiLayer: Phaser.GameObjects.Container | null = null;
  private stage: IntroStage = 'launch_crowd';
  private elapsed = 0;
  private stageElapsed = 0;
  private selectedId: CharacterId = 'young_man';
  private crowd: CrowdMember[] = [];
  private flames: { x: number; y: number; vx: number; vy: number; life: number; col: number }[] = [];
  private finishing = false;
  private unbindResize: (() => void) | null = null;
  private pickupHero: Phaser.GameObjects.Sprite | null = null;
  private pickupTool: Phaser.GameObjects.Image | null = null;

  constructor() {
    super('IntroScene');
  }

  create(): void {
    syncSceneViewport(this);
    this.finishing = false;
    this.stage = 'launch_crowd';
    this.elapsed = 0;
    this.stageElapsed = 0;
    this.flames = [];
    this.pickupHero = null;
    this.pickupTool = null;

    this.audio = new AudioSystem(saveSystem.getSettings());
    this.audio.unlock();
    this.audio.playSiren();

    this.gfx = this.add.graphics().setDepth(0);

    // 혼란스러워하며 달아나는 픽셀아트 시민들 (실루엣 대신 5종 도트 캐릭터 스프라이트)
    this.crowd = [];
    for (let i = 0; i < 16; i++) {
      const cIdx = i % CITIZEN_COUNT;
      const dir = i % 2 === 0 ? 1 : -1;
      const scale = 1.55 + (i % 3) * 0.2;
      const sprite = this.add
        .sprite(0, 0, `citizen_${cIdx}`, 0)
        .setScale(scale)
        .setFlipX(dir < 0)
        .setDepth(4);
      sprite.play(`citizen_${cIdx}_run`);
      this.crowd.push({
        x: (i / 16) + Math.random() * 0.04,
        dir,
        speed: 0.075 + Math.random() * 0.125,
        sprite,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.rebuildUI();
    this.unbindResize = bindViewportResize(this, () => {
      if (!this.finishing) this.rebuildUI();
    });

    this.input.keyboard?.on('keydown-ENTER', () => this.handleSkip());
    this.input.keyboard?.on('keydown-SPACE', () => this.handleSkip());
    this.input.keyboard?.on('keydown-ONE', () => {
      if (this.stage === 'select') this.chooseCharacter('young_man');
    });
    this.input.keyboard?.on('keydown-TWO', () => {
      if (this.stage === 'select') this.chooseCharacter('redhead_woman');
    });
    this.input.keyboard?.on('keydown-THREE', () => {
      if (this.stage === 'select') this.chooseCharacter('bearded_man');
    });

    this.events.once('shutdown', () => {
      this.unbindResize?.();
      this.unbindResize = null;
      this.uiLayer?.destroy();
      this.uiLayer = null;
      this.pickupHero?.destroy();
      this.pickupHero = null;
      this.pickupTool?.destroy();
      this.pickupTool = null;
      for (const m of this.crowd) m.sprite.destroy();
      this.crowd = [];
    });
  }

  private handleSkip(): void {
    if (this.finishing) return;
    if (this.stage === 'launch_crowd') {
      this.enterSelectStage();
    } else if (this.stage === 'zoom_pickup') {
      this.startGame();
    }
  }

  private enterSelectStage(): void {
    if (this.stage !== 'launch_crowd') return;
    this.stage = 'select';
    this.stageElapsed = 0;
    this.rebuildUI();
  }

  private chooseCharacter(id: CharacterId): void {
    if (this.stage !== 'select' || this.finishing) return;
    this.selectedId = id;
    this.stage = 'zoom_pickup';
    this.stageElapsed = 0;
    this.audio.playUiClick();
    this.audio.playEquip();

    const vw = this.scale.width;
    const vh = this.scale.height;
    const groundY = Math.round(vh * 0.66);

    this.uiLayer?.destroy();
    this.uiLayer = null;

    // 줌인 연출용 선택 캐릭터 & 바닥에 떨어진 곡괭이
    this.pickupHero?.destroy();
    this.pickupTool?.destroy();
    this.pickupHero = this.add
      .sprite(vw * 0.42, groundY - 28, `player_${id}`, 0)
      .setScale(2.0)
      .setDepth(15);
    this.pickupHero.play(`${id}_walk`);

    this.pickupTool = this.add
      .image(vw * 0.54, groundY - 10, 'tool_old_pickaxe')
      .setScale(1.8)
      .setRotation(-1.1)
      .setDepth(16);

    // 카메라 줌인
    this.cameras.main.pan(vw * 0.49, groundY - 28, 1200, 'Sine.easeInOut');
    this.cameras.main.zoomTo(2.1, 1300, 'Sine.easeInOut');

    this.rebuildUI();
  }

  private startGame(): void {
    if (this.finishing) return;
    this.finishing = true;
    this.unbindResize?.();
    this.unbindResize = null;
    this.cameras.main.setZoom(1);
    this.scene.start('GameScene', { characterId: this.selectedId });
  }

  private rebuildUI(): void {
    this.uiLayer?.destroy();
    const vw = this.scale.width;
    const vh = this.scale.height;
    const isPortrait = vw < 720;
    const children: Phaser.GameObjects.GameObject[] = [];

    if (this.stage === 'launch_crowd') {
      const topBanner = this.add
        .text(vw / 2, isPortrait ? 38 : 30, '● 긴급 재난 방송 — 핵미사일 발사! 6분 뒤 충돌!', {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '13px' : '15px',
          color: '#ff456a',
          backgroundColor: 'rgba(10,8,14,0.88)',
          padding: { x: 12, y: 6 },
        })
        .setOrigin(0.5);

      const sub = this.add
        .text(vw / 2, vh - 46, '대피소는 이미 만석... 혼란 속에서 세 사람이 눈에 띈다.', {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '13px' : '15px',
          color: '#fff4d6',
          align: 'center',
          wordWrap: { width: vw - 40, useAdvancedWrap: true },
        })
        .setOrigin(0.5);

      const skipZone = this.add
        .zone(vw / 2, vh / 2, vw, vh)
        .setInteractive({ useHandCursor: true });
      skipZone.on('pointerdown', () => this.enterSelectStage());

      const skipHint = this.add
        .text(vw - 16, vh - 16, '[터치 / ENTER] 캐릭터 선택 →', {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#94a3b8',
        })
        .setOrigin(1, 1);

      children.push(skipZone, topBanner, sub, skipHint);
    } else if (this.stage === 'select') {
      const header = this.add
        .text(vw / 2, isPortrait ? 62 : 48, '당신이 선택할 생존자는?', {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '22px' : '26px',
          color: '#ffd66b',
          stroke: '#14080a',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      const sub = this.add
        .text(vw / 2, isPortrait ? 96 : 82, '혼란스러운 인파 사이, 세 명에게 빛이 비춘다', {
          fontFamily: PIXEL_FONT,
          fontSize: isPortrait ? '12px' : '13px',
          color: '#e2e8f0',
        })
        .setOrigin(0.5);
      children.push(header, sub);

      const cardW = isPortrait ? Math.min(420, vw - 44) : 230;
      const cardH = isPortrait ? 148 : 290;
      const gap = isPortrait ? 16 : 28;

      CHARACTER_ORDER.forEach((cid, i) => {
        const def = CHARACTER_DEFS[cid];
        const cx = isPortrait
          ? vw / 2
          : vw / 2 + (i - 1) * (cardW + gap);
        const cy = isPortrait
          ? 204 + i * (cardH + gap)
          : vh / 2 + 22;

        const accent = Phaser.Display.Color.HexStringToColor(def.accentColor).color;
        const cardGfx = this.add.graphics();
        const drawCard = (hover: boolean) => {
          cardGfx.clear();
          cardGfx.fillStyle(hover ? 0x222c40 : 0x0d121d, 0.92);
          cardGfx.fillRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH);
          cardGfx.lineStyle(hover ? 3 : 2, hover ? 0xffd66b : accent);
          cardGfx.strokeRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH);
          // 스포트라이트 원뿔
          cardGfx.fillStyle(accent, hover ? 0.16 : 0.08);
          cardGfx.fillCircle(
            isPortrait ? cx - cardW / 2 + 64 : cx,
            isPortrait ? cy : cy - 36,
            isPortrait ? 44 : 62
          );
        };
        drawCard(false);

        const sprite = this.add
          .sprite(
            isPortrait ? cx - cardW / 2 + 64 : cx,
            isPortrait ? cy + 4 : cy - 34,
            `player_${cid}`,
            0
          )
          .setScale(isPortrait ? 2.6 : 3.2);
        sprite.play(`${cid}_idle`);

        const textX = isPortrait ? cx - cardW / 2 + 128 : cx;
        const nameTxt = this.add
          .text(
            textX,
            isPortrait ? cy - 32 : cy + 42,
            `[${i + 1}] ${def.name}`,
            {
              fontFamily: PIXEL_FONT,
              fontSize: isPortrait ? '19px' : '20px',
              color: def.accentColor,
            }
          )
          .setOrigin(isPortrait ? 0 : 0.5, 0.5);

        const roleTxt = this.add
          .text(textX, isPortrait ? cy - 4 : cy + 70, def.role, {
            fontFamily: PIXEL_FONT,
            fontSize: '12px',
            color: '#ffd66b',
          })
          .setOrigin(isPortrait ? 0 : 0.5, 0.5);

        const descTxt = this.add
          .text(textX, isPortrait ? cy + 28 : cy + 104, def.description, {
            fontFamily: PIXEL_FONT,
            fontSize: '11px',
            color: '#cbd5e1',
            align: isPortrait ? 'left' : 'center',
            wordWrap: { width: isPortrait ? cardW - 148 : cardW - 28, useAdvancedWrap: true },
          })
          .setOrigin(isPortrait ? 0 : 0.5, 0.5);

        const hit = this.add
          .zone(cx, cy, cardW, cardH)
          .setInteractive({ useHandCursor: true });
        hit.on('pointerover', () => {
          drawCard(true);
          sprite.setScale(isPortrait ? 2.85 : 3.45);
        });
        hit.on('pointerout', () => {
          drawCard(false);
          sprite.setScale(isPortrait ? 2.6 : 3.2);
        });
        hit.on('pointerdown', () => this.chooseCharacter(cid));

        children.push(cardGfx, sprite, nameTxt, roleTxt, descTxt, hit);
      });
    } else if (this.stage === 'zoom_pickup') {
      // 카메라 줌 중에도 화면 중앙 하단에 고정되는 안내 자막
      const def = CHARACTER_DEFS[this.selectedId];
      const msg = this.add
        .text(
          vw / 2,
          vh * 0.66 - 88,
          `${def.name}: "대피소는 이미 닫혔어... 어? 곡괭이다!"`,
          {
            fontFamily: PIXEL_FONT,
            fontSize: '9px',
            color: '#fff4d6',
            backgroundColor: 'rgba(10,12,18,0.86)',
            padding: { x: 6, y: 3 },
          }
        )
        .setOrigin(0.5);
      children.push(msg);
    }

    this.uiLayer = this.add.container(0, 0, children).setDepth(20);
  }

  update(_t: number, delta: number): void {
    if (this.finishing) return;
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;
    this.stageElapsed += dt;

    const vw = this.scale.width;
    const vh = this.scale.height;
    const groundY = Math.round(vh * 0.66);
    const g = this.gfx;
    g.clear();

    // 공통 붉은 재난 하늘
    const skyCols = [0x14192a, 0x2a1b2e, 0x522128, 0x873228, 0xb8512c];
    const bandH = Math.ceil(groundY / skyCols.length);
    skyCols.forEach((c, i) => {
      g.fillStyle(c);
      g.fillRect(0, i * bandH, vw, bandH + 2);
    });

    // 원경 도시 실루엣
    g.fillStyle(0x16121e);
    const cityCols = Math.ceil(vw / 48) + 1;
    for (let i = 0; i < cityCols; i++) {
      const h = 42 + ((i * 53) % 86);
      g.fillRect(i * 48, groundY - h, 38, h);
    }

    // 발사되는 미사일과 화염
    const siloX = vw * 0.5;
    const missileY = groundY - 40 - Math.pow(Math.max(0, this.elapsed - 0.3), 1.7) * 58;
    if (this.elapsed < 3.6 && missileY > -100) {
      for (let i = 0; i < 3; i++) {
        this.flames.push({
          x: siloX + (Math.random() - 0.5) * 14,
          y: Math.min(groundY - 12, missileY + 24),
          vx: (Math.random() - 0.5) * 60,
          vy: 30 + Math.random() * 70,
          life: 0.6 + Math.random() * 0.4,
          col: Math.random() < 0.45 ? 0xfff4b8 : 0xff8c32,
        });
      }
      g.fillStyle(0xe2e8f0);
      g.fillRect(siloX - 6, missileY - 22, 12, 42);
      g.fillStyle(0xff456a);
      g.fillRect(siloX - 4, missileY - 32, 8, 10);
      g.fillStyle(0xffd66b);
      g.fillRect(siloX - 4, missileY + 20, 8, 16);
    }
    for (let i = this.flames.length - 1; i >= 0; i--) {
      const p = this.flames[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.flames.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.fillStyle(p.col, Math.min(1, p.life));
      g.fillRect(p.x - 4, p.y - 4, 8, 8);
    }

    // 거리 바닥
    g.fillStyle(0x24202b);
    g.fillRect(0, groundY, vw, vh - groundY);
    g.fillStyle(0x3a3242);
    g.fillRect(0, groundY, vw, 4);

    // 혼란스러워하며 달아나는 픽셀아트 시민 스프라이트
    const crowdAlpha = this.stage === 'select' ? 0.28 : this.stage === 'zoom_pickup' ? 0.15 : 1.0;
    for (const m of this.crowd) {
      m.x += m.dir * m.speed * dt;
      if (m.x > 1.08) m.x = -0.08;
      if (m.x < -0.08) m.x = 1.08;
      const mx = m.x * vw;
      const bob = Math.abs(Math.sin(this.elapsed * 12 + m.phase)) * 4;
      const halfH = m.sprite.displayHeight / 2;
      m.sprite.setPosition(Math.round(mx), Math.round(groundY - halfH + 2 - bob));
      m.sprite.setAlpha(crowdAlpha);
    }

    // 1단계 → 3.4초 뒤 자동으로 캐릭터 선택 단계 전환
    if (this.stage === 'launch_crowd' && this.stageElapsed >= 3.4) {
      this.enterSelectStage();
    }

    // 2단계 선택 화면 배경 어둡게
    if (this.stage === 'select') {
      g.fillStyle(0x05070e, 0.62);
      g.fillRect(0, 0, vw, vh);
    }

    // 3단계: 캐릭터가 걸어가 곡괭이를 줍고 게임 시작
    if (this.stage === 'zoom_pickup' && this.pickupHero && this.pickupTool) {
      const targetX = vw * 0.51;
      if (this.pickupHero.x < targetX) {
        this.pickupHero.x = Math.min(targetX, this.pickupHero.x + vw * 0.085 * dt);
      } else {
        this.pickupHero.play(`${this.selectedId}_celebrate`, true);
        this.pickupTool.setPosition(this.pickupHero.x + 14, this.pickupHero.y + 4);
        this.pickupTool.setRotation(0.2);
      }
      if (this.stageElapsed >= 2.3) {
        this.startGame();
      }
    }
  }
}
