import { CUTSCENE_MILESTONES, DEFAULT_TIME_SECONDS } from '../config';
import type { CutsceneMilestoneId } from '../types';

// 10분 카운트다운 타이머 및 컷신 마일스톤 동기화 시스템
// 시간 추가 아이템 사용 시 이미 재생된 컷신이 절대 반복되지 않도록 triggered Set 유지

export class TimerSystem {
  remaining = DEFAULT_TIME_SECONDS;
  elapsed = 0;
  freezeTimer = 0;
  private triggered: Set<CutsceneMilestoneId> = new Set();

  reset(initialSeconds = DEFAULT_TIME_SECONDS): void {
    this.remaining = initialSeconds;
    this.elapsed = 0;
    this.freezeTimer = 0;
    this.triggered.clear();
  }

  addTime(seconds: number): void {
    this.remaining = Math.min(DEFAULT_TIME_SECONDS, this.remaining + seconds);
  }

  freeze(seconds: number): void {
    this.freezeTimer = Math.max(this.freezeTimer, seconds);
  }

  setRemaining(seconds: number): void {
    this.remaining = Math.max(0, Math.min(DEFAULT_TIME_SECONDS, seconds));
  }

  getProgress(): number {
    return 1 - Math.max(0, Math.min(1, this.remaining / DEFAULT_TIME_SECONDS));
  }

  update(dt: number): { milestoneTriggered: CutsceneMilestoneId | null; expired: boolean } {
    this.elapsed += dt;

    if (this.freezeTimer > 0) {
      this.freezeTimer = Math.max(0, this.freezeTimer - dt);
      return { milestoneTriggered: null, expired: false };
    }

    this.remaining = Math.max(0, this.remaining - dt);

    let fired: CutsceneMilestoneId | null = null;
    for (const m of CUTSCENE_MILESTONES) {
      if (!this.triggered.has(m.id) && this.remaining <= m.triggerAtSeconds) {
        this.triggered.add(m.id);
        fired = m.id;
        break; // 한 프레임에 하나씩
      }
    }

    const expired = this.remaining <= 0;
    if (expired && !this.triggered.has('impact')) {
      this.triggered.add('impact');
    }

    return { milestoneTriggered: fired, expired };
  }

  markTriggered(id: CutsceneMilestoneId): void {
    this.triggered.add(id);
  }

  hasTriggered(id: CutsceneMilestoneId): boolean {
    return this.triggered.has(id);
  }
}
