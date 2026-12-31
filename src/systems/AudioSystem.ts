import type { BlockSoundCategory, GameSettings, LayerId } from '../types';

// Web Audio API 기반 절차적 레트로 효과음 & 지층별 환경음 엔진 (외부 오디오 파일 불필요)

const LAYER_DRONE_FREQ: Record<LayerId, number> = {
  intro: 105,
  easy: 88,
  mole_zone: 74,
  canyon: 66,
  hard_mine: 60,
  lava: 55,
  abyss_rush: 48,
  mantle: 44,
  outer_core: 38,
  earth_core: 32,
};

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private ambientTimer = 3.5;
  private settings: GameSettings;

  constructor(settings: GameSettings) {
    this.settings = { ...settings };
  }

  updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    if (this.masterGain && this.sfxGain && this.ctx) {
      const m = this.settings.muted ? 0 : this.settings.masterVolume;
      this.masterGain.gain.setValueAtTime(m, this.ctx.currentTime);
      this.sfxGain.gain.setValueAtTime(this.settings.sfxVolume, this.ctx.currentTime);
    }
  }

  /** 첫 사용자 제스처 시 AudioContext 활성화 */
  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.updateSettings(this.settings);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ready(): boolean {
    return !!this.ctx && !!this.sfxGain && this.ctx.state === 'running' && !this.settings.muted;
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'square',
    vol = 0.14,
    delay = 0
  ): void {
    if (!this.ready() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private noise(dur: number, vol = 0.12, filterFreq = 900, delay = 0): void {
    if (!this.ready() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  playSwing(): void {
    this.noise(0.06, 0.05, 1600);
  }

  playHit(category: BlockSoundCategory): void {
    switch (category) {
      case 'dirt':
        this.noise(0.07, 0.09, 420);
        this.tone(130, 75, 0.06, 'triangle', 0.08);
        break;
      case 'stone':
        this.tone(320, 140, 0.06, 'square', 0.07);
        this.noise(0.05, 0.08, 1200);
        break;
      case 'ore':
        this.tone(680, 460, 0.08, 'triangle', 0.1);
        this.tone(980, 720, 0.06, 'square', 0.05, 0.02);
        break;
      case 'crystal':
        this.tone(1180, 880, 0.1, 'sine', 0.11);
        break;
      case 'metal':
        this.tone(540, 310, 0.09, 'sawtooth', 0.09);
        break;
      case 'wood':
        this.tone(240, 110, 0.08, 'square', 0.08);
        break;
    }
  }

  playBreak(category: BlockSoundCategory, comboCount = 0): void {
    const pitch = Math.min(1.85, 1 + Math.max(0, comboCount) * 0.045);
    this.noise(0.11, 0.13, (category === 'dirt' ? 350 : 950) * Math.min(1.4, pitch));
    const base = category === 'crystal' ? 860 : 210;
    this.tone(base * pitch, 70 * pitch, 0.11, 'triangle', 0.11);
  }

  playJump(): void {
    this.tone(220, 490, 0.11, 'square', 0.09);
  }

  playLand(): void {
    this.noise(0.06, 0.08, 300);
    this.tone(120, 60, 0.06, 'triangle', 0.08);
  }

  playPickup(isRare = false): void {
    if (isRare) {
      this.tone(523, 523, 0.09, 'triangle', 0.13, 0);
      this.tone(659, 659, 0.09, 'triangle', 0.13, 0.07);
      this.tone(784, 784, 0.12, 'triangle', 0.14, 0.14);
      this.tone(1046, 1046, 0.24, 'triangle', 0.15, 0.22);
    } else {
      this.tone(580, 860, 0.07, 'square', 0.07);
    }
  }

  playEquip(): void {
    this.tone(330, 520, 0.08, 'triangle', 0.12);
    this.tone(660, 880, 0.12, 'triangle', 0.11, 0.06);
  }

  playResonance(): void {
    this.tone(160, 55, 0.75, 'sine', 0.24);
    this.tone(320, 120, 0.55, 'triangle', 0.11, 0.05);
    this.tone(640, 280, 0.45, 'sine', 0.07, 0.12);
  }

  playRuinFound(): void {
    const notes = [294, 349, 440, 587];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.99, 0.35, 'triangle', 0.12, i * 0.14);
    });
  }

  playHurt(): void {
    this.tone(190, 65, 0.18, 'sawtooth', 0.15);
    this.noise(0.12, 0.12, 500);
  }

  playDrip(): void {
    this.tone(920, 1480, 0.07, 'sine', 0.035);
  }

  playTremor(): void {
    this.noise(0.45, 0.12, 130);
    this.tone(68, 38, 0.45, 'sawtooth', 0.09);
  }

  playRockFall(): void {
    this.noise(0.22, 0.16, 480);
    this.tone(150, 50, 0.2, 'square', 0.12);
  }

  playStatic(): void {
    this.noise(0.32, 0.11, 2400);
  }

  playSiren(): void {
    if (!this.ready() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.linearRampToValueAtTime(760, t + 0.55);
    osc.frequency.linearRampToValueAtTime(420, t + 1.1);
    g.gain.setValueAtTime(0.08, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.95);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 1.2);
  }

  playCountdownBeep(urgent = false): void {
    this.tone(urgent ? 1040 : 780, urgent ? 980 : 740, urgent ? 0.14 : 0.09, 'square', urgent ? 0.14 : 0.09);
  }

  playHeartbeat(): void {
    this.tone(72, 42, 0.12, 'sine', 0.18, 0);
    this.tone(64, 38, 0.14, 'sine', 0.14, 0.18);
  }

  playExplosion(big = false): void {
    const dur = big ? 1.4 : 0.55;
    this.noise(dur, big ? 0.34 : 0.24, big ? 190 : 320);
    this.tone(big ? 95 : 130, 26, dur * 0.9, 'sawtooth', big ? 0.28 : 0.2);
  }

  playUiClick(): void {
    this.tone(520, 680, 0.045, 'square', 0.06);
  }

  playSwitchActivate(): void {
    this.tone(440, 660, 0.12, 'triangle', 0.12);
    this.tone(660, 880, 0.18, 'sine', 0.1, 0.08);
  }

  playSealBreak(): void {
    const notes = [330, 440, 554, 659, 880];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, 0.34, 'triangle', 0.11, i * 0.07);
    });
    this.noise(0.25, 0.08, 1400, 0.05);
  }

  playTrapSnap(): void {
    this.tone(280, 75, 0.12, 'sawtooth', 0.16);
    this.noise(0.08, 0.15, 1800);
  }

  playFuseTick(): void {
    this.tone(980, 1280, 0.055, 'square', 0.11);
  }

  playGambleWin(): void {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.16, 'triangle', 0.14, i * 0.06);
    });
  }

  playGambleFail(): void {
    this.tone(310, 175, 0.22, 'sawtooth', 0.14, 0);
    this.tone(220, 95, 0.32, 'sawtooth', 0.14, 0.16);
  }

  playPerkSelect(): void {
    this.tone(392, 523, 0.1, 'triangle', 0.13, 0);
    this.tone(523, 784, 0.16, 'triangle', 0.14, 0.07);
    this.tone(784, 1046, 0.24, 'sine', 0.12, 0.14);
  }

  /** 지층별 은은한 저역 드론 및 주기적 환경음 업데이트 */
  updateAmbience(dt: number, layerId: LayerId, dangerRatio: number): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;

    if (!this.droneOsc) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(LAYER_DRONE_FREQ[layerId] ?? 90, this.ctx.currentTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      this.droneOsc = osc;
      this.droneFilter = filter;
      this.droneGain = gain;
    }

    if (this.droneOsc && this.droneFilter && this.droneGain) {
      const now = this.ctx.currentTime;
      const targetFreq = (LAYER_DRONE_FREQ[layerId] ?? 90) * (1 - dangerRatio * 0.12);
      const targetGain = 0.022 + dangerRatio * 0.018;
      this.droneOsc.frequency.setTargetAtTime(targetFreq, now, 0.45);
      this.droneFilter.frequency.setTargetAtTime(
        layerId === 'abyss_rush' ? 320 : layerId === 'lava' ? 180 : 220,
        now,
        0.45
      );
      this.droneGain.gain.setTargetAtTime(targetGain, now, 0.4);
    }

    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 3.2 + Math.random() * 4.2;
      switch (layerId) {
        case 'intro':
          this.noise(0.65, 0.018, 620); // 먼 바람 소리
          break;
        case 'easy':
          this.playDrip();
          break;
        case 'mole_zone':
          if (Math.random() < 0.55) this.playDrip();
          else this.tone(110, 65, 0.22, 'sawtooth', 0.025); // 흙 긁는 울림
          break;
        case 'canyon':
          this.playDrip();
          break;
        case 'hard_mine':
          this.tone(82, 54, 0.35, 'triangle', 0.03); // 깊은 암반 울림
          break;
        case 'lava':
          this.noise(0.14, 0.04, 240); // 용암 기포
          this.tone(95, 48, 0.16, 'triangle', 0.04);
          break;
        case 'abyss_rush':
          this.tone(120, 48, 0.38, 'sawtooth', 0.028); // 불길한 저음
          break;
        case 'mantle':
          this.noise(0.18, 0.045, 210);
          this.tone(72, 36, 0.35, 'triangle', 0.042);
          break;
        case 'outer_core':
          this.noise(0.22, 0.055, 190);
          this.tone(58, 30, 0.4, 'sawtooth', 0.036);
          break;
        case 'earth_core':
          this.tone(52, 26, 0.48, 'sawtooth', 0.048);
          this.tone(104, 52, 0.3, 'triangle', 0.028, 0.14);
          break;
      }
    }
  }

  /** 씬 종료/일시정지 시 환경음 드론 안전 정리 */
  stopAmbience(): void {
    if (this.droneOsc) {
      try {
        this.droneOsc.stop();
        this.droneOsc.disconnect();
      } catch {
        // 이미 정지됨
      }
      this.droneOsc = null;
    }
    this.droneFilter?.disconnect();
    this.droneFilter = null;
    this.droneGain?.disconnect();
    this.droneGain = null;
  }
}
