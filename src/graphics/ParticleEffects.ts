// 오브젝트 풀링 기반 픽셀 파티클 이펙트 시스템

interface PooledParticle {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  size: number;
  active: boolean;
}

export class ParticleEffects {
  private pool: PooledParticle[] = [];

  constructor(scene: Phaser.Scene, poolSize = 160) {
    for (let i = 0; i < poolSize; i++) {
      const sprite = scene.add.image(-999, -999, 'dot_px').setVisible(false).setDepth(45);
      this.pool.push({
        sprite,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        gravity: 300,
        size: 1,
        active: false,
      });
    }
  }

  private spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: number,
    life: number,
    gravity = 420,
    size = 1,
    depth = 45
  ): void {
    const p = this.pool.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.gravity = gravity;
    p.size = size;
    p.sprite
      .setPosition(x, y)
      .setTint(color)
      .setScale(size)
      .setAlpha(1)
      .setDepth(depth)
      .setVisible(true);
  }

  /** 채굴 파편 */
  emitBlockChips(x: number, y: number, color: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * Math.random();
      const speed = 50 + Math.random() * 140;
      this.spawn(
        x + (Math.random() - 0.5) * 16,
        y + (Math.random() - 0.5) * 16,
        Math.cos(angle) * speed * (Math.random() < 0.5 ? 1 : -1) * 0.7,
        -60 - Math.random() * 120,
        color,
        0.3 + Math.random() * 0.25,
        520,
        Math.random() < 0.4 ? 1.5 : 1.0
      );
    }
  }

  /** 먼지 구름 */
  emitDust(x: number, y: number, color = 0xcabaa5, count = 4): void {
    for (let i = 0; i < count; i++) {
      this.spawn(
        x + (Math.random() - 0.5) * 14,
        y + (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 45,
        -15 - Math.random() * 25,
        color,
        0.35 + Math.random() * 0.25,
        -20,
        1.4
      );
    }
  }

  /** 폭발 효과 */
  emitExplosion(x: number, y: number, radiusTiles = 2): void {
    const count = Math.min(48, 18 + radiusTiles * 10);
    const colors = [0xff4526, 0xff8c32, 0xffd66b, 0xfff8c4, 0x4b5563];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * (140 + radiusTiles * 60);
      this.spawn(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd - 40,
        colors[Math.floor(Math.random() * colors.length)],
        0.4 + Math.random() * 0.45,
        240,
        1.5 + Math.random() * 1.5,
        58
      );
    }
  }

  /** 아이템 반짝임 / 유물 획득 버스트 */
  emitSparkles(x: number, y: number, color: number, count = 14): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 55 + Math.random() * 120;
      this.spawn(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        color,
        0.45 + Math.random() * 0.35,
        40,
        1.25,
        59
      );
    }
  }

  /** 천장 흙먼지/낙석 전조 */
  emitCeilingDust(x: number, y: number, color = 0x9ca3af): void {
    for (let i = 0; i < 3; i++) {
      this.spawn(
        x + (Math.random() - 0.5) * 28,
        y,
        (Math.random() - 0.5) * 18,
        25 + Math.random() * 45,
        color,
        0.65 + Math.random() * 0.4,
        180,
        1.0,
        44
      );
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }
      p.vy += p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      const ratio = p.life / p.maxLife;
      p.sprite.setAlpha(ratio);
      p.sprite.setScale(p.size * (0.4 + ratio * 0.6));
    }
  }

  destroy(): void {
    for (const p of this.pool) {
      p.sprite.destroy();
    }
    this.pool = [];
  }
}
