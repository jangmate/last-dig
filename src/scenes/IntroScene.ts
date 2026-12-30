import { LaunchCutscene } from '../cutscenes/LaunchCutscene';
import { AudioSystem } from '../systems/AudioSystem';
import { saveSystem } from '../systems/SaveSystem';

// 10:00 발사 인트로 씬 (Enter/ESC로 즉시 스킵 가능)
export class IntroScene extends Phaser.Scene {
  private cutscene!: LaunchCutscene;
  private audio!: AudioSystem;
  private finishing = false;

  constructor() {
    super('IntroScene');
  }

  create(): void {
    this.finishing = false;
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.audio.unlock();
    this.audio.playSiren();

    this.cutscene = new LaunchCutscene(this);

    const skip = () => this.finishIntro();
    this.input.keyboard?.once('keydown-ENTER', skip);
    this.input.keyboard?.once('keydown-ESC', skip);
    this.input.keyboard?.once('keydown-SPACE', skip);
    this.input.once('pointerdown', skip);
  }

  private finishIntro(): void {
    if (this.finishing) return;
    this.finishing = true;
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
