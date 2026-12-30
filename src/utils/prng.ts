// 시드 기반 결정론적 난수 생성기 (Mulberry32)

export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
    if (this.state === 0) this.state = 0x6d2b79f5;
  }

  /** [0, 1) 범위 실수 */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** [min, max] 정수 */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** [min, max) 실수 */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** 확률 체크 */
  chance(prob: number): boolean {
    return this.next() < prob;
  }

  /** 배열에서 임의 요소 선택 */
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

/** 새 랜덤 시드 생성 */
export function createRandomSeed(): number {
  return Math.floor(Math.random() * 99999999) + 1;
}
