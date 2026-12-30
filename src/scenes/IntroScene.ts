import { LaunchCutscene } from '../cutscenes/LaunchCutscene';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';
import { bindViewportResize, syncSceneViewport } from '../utils/viewport';

// 10:00 발사 인트로 씬 (Enter/ESC/터치로 즉시 스킵 가능)
export class IntroScene extends Phaser.Scene {
  private cutscene!: LaunchCutscene;
  private audio!: AudioSystem;
  private finishing = false;
  private unbindResize: (() => void) | null = null;

  constructor() {
    super('IntroScene');
  }

  create(): void {
    syncSceneViewport(this);
    this.finishing = false;
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.audio.unlock();
    this.audio.playSiren();

    this.cutscene = new LaunchCutscene(this);
    this.unbindResize = bindViewportResize(this, () => {
      if (!this.finishing) this.cutscene.layout();
    });

    const skip = () => this.finishIntro();
    this.input.keyboard?.once('keydown-ENTER', skip);
    this.input.keyboard?.once('keydown-ESC', skip);
    this.input.keyboard?.once('keydown-SPACE', skip);
    this.input.once('pointerdown', skip);

    this.events.once('shutdown', () => {
      this.unbindResize?.();
      this.unbindResize = null;
    });
  }

  private finishIntro(): void {
    if (this.finishing) return;
    this.finishing = true;
    this.unbindResize?.();
    this.unbindResize = null;
    this.cutscene.destroy();
    this.scene.start('GameScene');
  }

  update(_t: number, delta: number): void {
    if (this.finishing) return;
    const done = this.cutscene.update(Math.min(0.05, delta / 1000));
    if (done) {
      this.finishIntro();
    }
  }
}
