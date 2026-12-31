import { CUTSCENE_MILESTONES, PIXEL_FONT } from '../config';
import { drawDescentCutscene } from '../cutscenes/DescentCutscene';
import { drawFlightCutscene } from '../cutscenes/FlightCutscene';
import { ImpactCutscene } from '../cutscenes/ImpactCutscene';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import type { CharacterId, CutsceneMilestoneId } from '../types';
import { eventBus } from '../utils/eventBus';

// 비차단 인게임 미사일 컷신 씬 (GameScene과 병렬 실행, 조작 유지)
// 캐릭터와 핵심 지형을 가리지 않도록 상단 좌/중앙에 소형 CRT 방송 패널 표시

export class CutsceneScene extends Phaser.Scene {
  private audio!: AudioSystem;
  private gfx!: Phaser.GameObjects.Graphics;
  private headerText!: Phaser.GameObjects.Text;
  private msgText!: Phaser.GameObjects.Text;
  private skipText!: Phaser.GameObjects.Text;
  private container!: Phaser.GameObjects.Container;

  private activeId: CutsceneMilestoneId | null = null;
  private elapsed = 0;
  private duration = 5;
  private impactCutscene: ImpactCutscene | null = null;
  private onImpactDone: (() => void) | null = null;
  private unsubs: (() => void)[] = [];

  private pw = 320;
  private readonly ph = 112;
  private px = 0;
  private py = 92;
  private resizeHandler: (() => void) | null = null;

  constructor() {
    super('CutsceneScene');
  }

  private layout(): void {
    const vw = this.scale.width;
    this.pw = Math.min(320, vw - 32);
    this.px = Math.floor((vw - this.pw) / 2);
    this.py = vw < 720 ? 168 : 92;
    this.headerText?.setPosition(this.px + 6, this.py - 8);
    this.msgText?.setPosition(this.px + this.pw / 2, this.py + this.ph + 14);
    this.skipText?.setPosition(this.px + this.pw - 4, this.py - 8);
  }

  create(): void {
    this.audio = new AudioSystem(saveSystem.getSettings());
    const vw = this.scale.width;
    this.pw = Math.min(320, vw - 32);
    this.px = Math.floor((vw - this.pw) / 2);
    this.py = vw < 720 ? 168 : 92;

    this.gfx = this.add.graphics();
    this.headerText = this.add
      .text(this.px + 6, this.py - 8, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#ff456a',
        backgroundColor: 'rgba(10,14,22,0.94)',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0, 1);
    this.msgText = this.add
      .text(this.px + this.pw / 2, this.py + this.ph + 14, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#fff4d6',
        backgroundColor: 'rgba(10,14,22,0.94)',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5);
    this.skipText = this.add
      .text(this.px + this.pw - 4, this.py - 8, '[ENTER] 스킵', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#94a3b8',
        backgroundColor: 'rgba(10,14,22,0.9)',
        padding: { x: 4, y: 2 },
      })
      .setOrigin(1, 1);

    this.resizeHandler = () => this.layout();
    this.scale.on('resize', this.resizeHandler);

    this.container = this.add
      .container(0, 0, [this.gfx, this.headerText, this.msgText, this.skipText])
      .setVisible(false)
      .setDepth(90);

    this.unsubs.push(
      eventBus.on('cutscene:trigger', ({ id }) => {
        this.playMilestone(id);
      })
    );
    this.unsubs.push(
      eventBus.on('cutscene:skip', () => {
        if (this.activeId && this.activeId !== 'impact') {
          this.stopCurrent();
        }
      })
    );
    this.unsubs.push(
      eventBus.on('settings:changed', () => {
        this.audio.updateSettings(saveSystem.getSettings());
      })
    );

    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
      this.unsubs.forEach((u) => u());
      this.unsubs = [];
      this.impactCutscene?.destroy();
      this.impactCutscene = null;
    });
  }

  playMilestone(id: CutsceneMilestoneId): void {
    this.audio.unlock();
    this.audio.updateSettings(saveSystem.getSettings());
    const meta = CUTSCENE_MILESTONES.find((m) => m.id === id);
    if (!meta) return;

    this.activeId = id;
    this.elapsed = 0;
    this.duration = meta.durationMs / 1000;
    this.headerText.setText(`● ${meta.label}`);
    this.msgText.setText(`"${meta.message}"`);
    this.container.setVisible(true);

    if (id === 'signal_lost' || id === 'final_alert') {
      this.audio.playStatic();
    } else if (id === 'descent') {
      this.audio.playSiren();
    } else if (id === 'last_ten') {
      this.audio.playCountdownBeep(true);
    } else {
      this.audio.playCountdownBeep(false);
    }
  }

  playImpact(onDone: () => void, withMonologue = false, characterId: CharacterId = 'young_man'): void {
    this.stopCurrent();
    this.activeId = 'impact';
    this.onImpactDone = onDone;
    this.audio.updateSettings(saveSystem.getSettings());
    this.impactCutscene = new ImpactCutscene(
      this,
      saveSystem.getSettings().reduceFlash,
      () => this.audio.playExplosion(true),
      withMonologue,
      characterId
    );
  }

  private stopCurrent(): void {
    this.activeId = null;
    this.container.setVisible(false);
    this.gfx.clear();
  }

  update(_t: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);

    if (this.impactCutscene) {
      const done = this.impactCutscene.update(dt);
      if (done) {
        this.impactCutscene.destroy();
        this.impactCutscene = null;
        this.activeId = null;
        const cb = this.onImpactDone;
        this.onImpactDone = null;
        cb?.();
      }
      return;
    }

    if (!this.activeId) return;
    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.stopCurrent();
      return;
    }

    const px = this.px;
    const py = this.py;
    this.gfx.clear();

    // 프레임 외곽
    this.gfx.fillStyle(0x090d14, 0.95);
    this.gfx.fillRect(px - 4, py - 4, this.pw + 8, this.ph + 8);
    this.gfx.lineStyle(2, this.activeId === 'final_alert' || this.activeId === 'last_ten' ? 0xff456a : 0xff8c32);
    this.gfx.strokeRect(px - 4, py - 4, this.pw + 8, this.ph + 8);

    if (this.activeId === 'ascent' || this.activeId === 'flight' || this.activeId === 'approach') {
      drawFlightCutscene(this.gfx, this.activeId, px, py, this.pw, this.ph, this.elapsed);
    } else {
      drawDescentCutscene(this.gfx, this.activeId, px, py, this.pw, this.ph, this.elapsed);
    }

    // 미세 CRT 스캔라인
    this.gfx.fillStyle(0x000000, 0.16);
    for (let y = py; y < py + this.ph; y += 4) {
      this.gfx.fillRect(px, y, this.pw, 1);
    }
  }
}
