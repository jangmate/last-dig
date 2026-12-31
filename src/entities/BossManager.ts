import { TILE_SIZE, tileYToDepth } from '../config';
import { BlockId, type BossHudState, type BossId, type MonsterKind } from '../types';
import type { WorldState } from '../world/WorldState';

// 3종 보스전 매니저
// 1. 거대 왕두더지 (mole_king, 150~240m 선택형 중보스)
// 2. 방사능 거수 (fallout_behemoth, 분기② 0m 잿빛 지상 보스)
// 3. 지구의 핵 (earth_core, 분기③ 2,000m 3페이즈 최종 보스)

interface BossProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: number;
  damage: number;
  life: number;
  gfx: Phaser.GameObjects.Arc;
}

interface BossEntity {
  id: BossId;
  name: string;
  subtitle: string;
  color: string;
  sprite: Phaser.GameObjects.Sprite;
  hp: number;
  maxHp: number;
  phase: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseY: number;
  facing: number;
  stateTimer: number;
  attackTimer: number;
  stunTimer: number;
  hurtTimer: number;
  actionMode: 'idle' | 'charge' | 'leap' | 'recover';
  orbitAngle: number;
  orbitGfx: Phaser.GameObjects.Graphics | null;
  hitRadius: number;
  minionCooldown: number;
  shockwaveGfx: Phaser.GameObjects.Graphics | null;
  shockwaveRadius: number;
  shockwaveActive: boolean;
}

const BOSS_META: Record<
  BossId,
  {
    name: string;
    subtitle: string;
    maxHp: number;
    tex: string;
    anim: string;
    color: string;
    scale: number;
    hitRadius: number;
  }
> = {
  mole_king: {
    name: '거대 왕두더지',
    subtitle: '지하 굴착의 폭군 · 선택형 중보스',
    maxHp: 160,
    tex: 'boss_mole_king',
    anim: 'boss_mole_king_anim',
    color: '#ff8c32',
    scale: 1.35,
    hitRadius: 44,
  },
  fallout_behemoth: {
    name: '방사능 거수',
    subtitle: '잿빛 지상의 지배자 · 분기② 보스',
    maxHp: 280,
    tex: 'boss_behemoth',
    anim: 'boss_behemoth_anim',
    color: '#4ade80',
    scale: 1.5,
    hitRadius: 52,
  },
  earth_core: {
    name: '지구의 핵',
    subtitle: '행성의 심장 · 3페이즈 최종 보스',
    maxHp: 420,
    tex: 'boss_earth_core',
    anim: 'boss_earth_core_anim',
    color: '#ff456a',
    scale: 1.35,
    hitRadius: 62,
  },
};

export class BossManager {
  private scene: Phaser.Scene;
  private world: WorldState;
  private active: BossEntity | null = null;
  private projectiles: BossProjectile[] = [];
  private spawnedMoleKing = false;
  private defeatedBosses: Set<BossId> = new Set();

  constructor(scene: Phaser.Scene, world: WorldState) {
    this.scene = scene;
    this.world = world;
  }

  hasSpawnedMoleKing(): boolean {
    return this.spawnedMoleKing;
  }

  getActiveBoss(): BossHudState | null {
    if (!this.active) return null;
    return {
      id: this.active.id,
      name: this.active.name,
      subtitle: this.active.subtitle,
      hp: Math.max(0, Math.ceil(this.active.hp)),
      maxHp: this.active.maxHp,
      phase: this.active.phase,
      color: this.active.color,
    };
  }

  getActivePosition(): { x: number; y: number } | null {
    return this.active ? { x: this.active.x, y: this.active.y } : null;
  }

  spawnBoss(id: BossId, spawnX: number, spawnY: number): void {
    this.despawnBoss();
    const meta = BOSS_META[id];
    if (id === 'mole_king') this.spawnedMoleKing = true;

    const sprite = this.scene.add
      .sprite(spawnX, spawnY, meta.tex, 0)
      .setScale(meta.scale)
      .setDepth(id === 'earth_core' ? 35 : 32);
    sprite.play(meta.anim);

    const orbitGfx =
      id === 'earth_core'
        ? this.scene.add.graphics().setDepth(34)
        : null;
    const shockwaveGfx =
      id === 'fallout_behemoth' || id === 'earth_core'
        ? this.scene.add.graphics().setDepth(33)
        : null;

    this.active = {
      id,
      name: meta.name,
      subtitle: meta.subtitle,
      color: meta.color,
      sprite,
      hp: meta.maxHp,
      maxHp: meta.maxHp,
      phase: 1,
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      baseY: spawnY,
      facing: -1,
      stateTimer: 0,
      attackTimer: 1.8,
      stunTimer: 0,
      hurtTimer: 0,
      actionMode: 'idle',
      orbitAngle: 0,
      orbitGfx,
      hitRadius: meta.hitRadius,
      minionCooldown: 5.5,
      shockwaveGfx,
      shockwaveRadius: 0,
      shockwaveActive: false,
    };
  }

  despawnBoss(): void {
    if (this.active) {
      this.active.sprite.destroy();
      this.active.orbitGfx?.destroy();
      this.active.shockwaveGfx?.destroy();
      this.active = null;
    }
    this.clearProjectiles();
  }

  private clearProjectiles(): void {
    for (const p of this.projectiles) p.gfx.destroy();
    this.projectiles = [];
  }

  private spawnProjectile(
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    color: number,
    damage: number,
    life = 4.2
  ): void {
    const gfx = this.scene.add
      .circle(x, y, radius, color, 0.95)
      .setStrokeStyle(2, 0xffffff, 0.7)
      .setDepth(36);
    this.projectiles.push({ x, y, vx, vy, radius, color, damage, life, gfx });
  }

  /** 곡괭이 스윙·다이너마이트·운석 강타 공용 보스 피해 처리 */
  damageBoss(
    amount: number,
    sourceX: number,
    sourceY: number,
    radiusPx: number
  ): { hit: boolean; killed: boolean; bossId?: BossId; x?: number; y?: number } {
    const b = this.active;
    if (!b) return { hit: false, killed: false };

    const dist = Math.hypot(b.x - sourceX, b.y - sourceY);
    if (dist > b.hitRadius + radiusPx) {
      return { hit: false, killed: false };
    }

    const dmg = Math.max(1, Math.round(amount));
    b.hp -= dmg;
    b.hurtTimer = 0.16;

    // 3페이즈 전환 (지구의 핵)
    if (b.id === 'earth_core') {
      const ratio = b.hp / b.maxHp;
      if (ratio <= 0.33) b.phase = 3;
      else if (ratio <= 0.66) b.phase = 2;
      else b.phase = 1;
    }

    if (b.hp <= 0) {
      const id = b.id;
      const kx = b.x;
      const ky = b.y;
      this.defeatedBosses.add(id);
      this.despawnBoss();
      return { hit: true, killed: true, bossId: id, x: kx, y: ky };
    }
    return { hit: true, killed: false, bossId: b.id, x: b.x, y: b.y };
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    onPlayerHit: (damage: number, knockX: number, bossId: BossId) => void,
    onBreakTile: (tx: number, ty: number) => void,
    onSummonMinion: (kind: MonsterKind, wx: number, wy: number) => void
  ): void {
    // 투사체 업데이트
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.gfx.setPosition(p.x, p.y);

      const dPlayer = Math.hypot(p.x - playerX, p.y - playerY);
      if (dPlayer < p.radius + 14) {
        onPlayerHit(p.damage, Math.sign(playerX - p.x || 1) * 180, this.active?.id ?? 'earth_core');
        p.gfx.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0) {
        p.gfx.destroy();
        this.projectiles.splice(i, 1);
      }
    }

    const b = this.active;
    if (!b) return;

    if (b.hurtTimer > 0) {
      b.hurtTimer -= dt;
      b.sprite.setTint(0xffffff);
    } else if (b.stunTimer > 0) {
      b.sprite.setTint(0xfacc15);
    } else if (b.id === 'earth_core' && b.phase === 3) {
      b.sprite.setTint(0xff8080);
    } else {
      b.sprite.clearTint();
    }

    const dx = playerX - b.x;
    const dy = playerY - b.y;
    const dist = Math.hypot(dx, dy);

    if (b.id === 'mole_king') {
      const pDepth = tileYToDepth(Math.floor(playerY / TILE_SIZE));
      if (pDepth > 290 || dist > 38 * TILE_SIZE) {
        this.despawnBoss();
        return;
      }
      this.updateMoleKing(dt, b, dx, dist, onPlayerHit, onBreakTile);
    } else if (b.id === 'fallout_behemoth') {
      this.updateBehemoth(dt, b, dx, dy, dist, playerY, onPlayerHit);
    } else {
      this.updateEarthCore(dt, b, dx, dy, dist, playerX, playerY, onPlayerHit, onSummonMinion);
    }

    b.sprite.setPosition(Math.round(b.x), Math.round(b.y));
    b.sprite.setFlipX(b.id !== 'earth_core' && b.facing < 0);
  }

  private updateMoleKing(
    dt: number,
    b: BossEntity,
    dx: number,
    dist: number,
    onPlayerHit: (damage: number, knockX: number, bossId: BossId) => void,
    onBreakTile: (tx: number, ty: number) => void
  ): void {
    b.stateTimer += dt;
    b.attackTimer -= dt;

    // 중력
    b.vy = Math.min(340, b.vy + 720 * dt);
    const nextY = b.y + b.vy * dt;
    if (this.world.isSolid(Math.floor(b.x / TILE_SIZE), Math.floor((nextY + 26) / TILE_SIZE))) {
      b.vy = 0;
    } else {
      b.y = nextY;
    }

    if (b.stunTimer > 0) {
      b.stunTimer -= dt;
      b.vx *= 0.85;
      return;
    }

    if (b.actionMode === 'idle') {
      b.facing = Math.sign(dx) || 1;
      b.vx = b.facing * 45;
      if (b.attackTimer <= 0) {
        b.actionMode = 'charge';
        b.stateTimer = 0;
        b.vx = b.facing * 235;
      }
    } else if (b.actionMode === 'charge') {
      const nextX = b.x + b.vx * dt;
      const frontTx = Math.floor((nextX + b.facing * 34) / TILE_SIZE);
      const midTy = Math.floor(b.y / TILE_SIZE);
      const frontBlock = this.world.getTile(frontTx, midTy);
      if (frontBlock === BlockId.GRANITE || frontBlock === BlockId.BEDROCK || frontBlock === BlockId.ANCIENT_METAL) {
        // 단단한 암석에 박으면 스턴!
        b.stunTimer = 1.3;
        b.actionMode = 'idle';
        b.attackTimer = 2.1;
        b.vx = -b.facing * 60;
      } else {
        if (frontBlock !== BlockId.AIR) {
          onBreakTile(frontTx, midTy);
          onBreakTile(frontTx, midTy - 1);
        }
        b.x = nextX;
      }
      if (b.stateTimer >= 1.9) {
        b.actionMode = 'idle';
        b.attackTimer = 2.2;
        b.stunTimer = 0.65;
      }
    }

    if (dist < 44) {
      onPlayerHit(14, b.facing * 220, b.id);
    }
  }

  private updateBehemoth(
    dt: number,
    b: BossEntity,
    dx: number,
    dy: number,
    dist: number,
    playerY: number,
    onPlayerHit: (damage: number, knockX: number, bossId: BossId) => void
  ): void {
    b.stateTimer += dt;
    b.attackTimer -= dt;

    // 충격파 링 업데이트
    if (b.shockwaveActive && b.shockwaveGfx) {
      b.shockwaveRadius += 300 * dt;
      b.shockwaveGfx.clear();
      b.shockwaveGfx.lineStyle(4, 0x4ade80, Math.max(0, 1 - b.shockwaveRadius / 340));
      b.shockwaveGfx.strokeCircle(b.x, b.y + 30, b.shockwaveRadius);
      if (
        Math.abs(dist - b.shockwaveRadius) < 22 &&
        playerY >= b.baseY - 26
      ) {
        onPlayerHit(16, Math.sign(dx || 1) * 200, b.id);
      }
      if (b.shockwaveRadius >= 340) {
        b.shockwaveActive = false;
        b.shockwaveGfx.clear();
      }
    }

    // 중력
    b.vy = Math.min(480, b.vy + 820 * dt);
    const nextY = b.y + b.vy * dt;
    if (nextY >= b.baseY) {
      if (b.actionMode === 'leap') {
        b.actionMode = 'idle';
        b.attackTimer = 2.1;
        b.shockwaveActive = true;
        b.shockwaveRadius = 18;
      }
      b.y = b.baseY;
      b.vy = 0;
    } else {
      b.y = nextY;
    }

    if (b.actionMode === 'idle') {
      b.facing = Math.sign(dx) || 1;
      b.x += b.facing * 64 * dt;
      if (b.attackTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.36) {
          b.actionMode = 'leap';
          b.vy = -380;
          b.vx = b.facing * 150;
        } else if (roll < 0.7) {
          b.actionMode = 'charge';
          b.stateTimer = 0;
          b.vx = b.facing * 260;
        } else {
          // 3갈래 방사능 파편
          const baseAng = Math.atan2(dy, dx);
          [-0.28, 0, 0.28].forEach((off) => {
            const a = baseAng + off;
            this.spawnProjectile(b.x, b.y, Math.cos(a) * 210, Math.sin(a) * 210, 8, 0x4ade80, 14);
          });
          b.attackTimer = 2.0;
        }
      }
    } else if (b.actionMode === 'charge') {
      b.x += b.vx * dt;
      if (b.stateTimer >= 1.15) {
        b.actionMode = 'idle';
        b.attackTimer = 1.9;
      }
    } else if (b.actionMode === 'leap') {
      b.x += b.vx * dt;
    }

    if (dist < 48) {
      onPlayerHit(18, b.facing * 240, b.id);
    }
  }

  private updateEarthCore(
    dt: number,
    b: BossEntity,
    dx: number,
    dy: number,
    dist: number,
    playerX: number,
    playerY: number,
    onPlayerHit: (damage: number, knockX: number, bossId: BossId) => void,
    onSummonMinion: (kind: MonsterKind, wx: number, wy: number) => void
  ): void {
    b.stateTimer += dt;
    b.attackTimer -= dt;
    b.orbitAngle += dt * (b.phase === 3 ? 2.4 : b.phase === 2 ? 1.85 : 1.3);

    // 은은한 부유 움직임
    b.y = b.baseY + Math.sin(b.stateTimer * 1.9) * 22;

    // 회전 암석/플라즈마 궤도 구슬
    if (b.orbitGfx) {
      b.orbitGfx.clear();
      const count = b.phase === 1 ? 3 : 4;
      const orbitR = 78 + b.phase * 10;
      for (let i = 0; i < count; i++) {
        const ang = b.orbitAngle + (i * Math.PI * 2) / count;
        const ox = b.x + Math.cos(ang) * orbitR;
        const oy = b.y + Math.sin(ang) * orbitR;
        b.orbitGfx.fillStyle(b.phase === 3 ? 0xff1f44 : 0xff8c32, 0.92);
        b.orbitGfx.fillCircle(ox, oy, 11);
        b.orbitGfx.lineStyle(2, 0xffd66b, 0.85);
        b.orbitGfx.strokeCircle(ox, oy, 11);
        if (Math.hypot(playerX - ox, playerY - oy) < 22) {
          onPlayerHit(14, Math.sign(playerX - b.x || 1) * 210, b.id);
        }
      }
    }

    // 열파 링 (2·3페이즈)
    if (b.shockwaveActive && b.shockwaveGfx) {
      b.shockwaveRadius += 250 * dt;
      b.shockwaveGfx.clear();
      b.shockwaveGfx.lineStyle(4, b.phase === 3 ? 0xff1f44 : 0xfacc15, Math.max(0, 1 - b.shockwaveRadius / 380));
      b.shockwaveGfx.strokeCircle(b.x, b.y, b.shockwaveRadius);
      if (Math.abs(dist - b.shockwaveRadius) < 18) {
        onPlayerHit(15, Math.sign(dx || 1) * 220, b.id);
      }
      if (b.shockwaveRadius >= 380) {
        b.shockwaveActive = false;
        b.shockwaveGfx.clear();
      }
    }

    if (b.attackTimer <= 0) {
      const bolts = b.phase === 1 ? 4 : b.phase === 2 ? 6 : 8;
      const baseAng = Math.atan2(dy, dx);
      const speed = b.phase === 3 ? 235 : b.phase === 2 ? 200 : 170;
      for (let i = 0; i < bolts; i++) {
        const a = baseAng + (i * Math.PI * 2) / bolts;
        this.spawnProjectile(
          b.x + Math.cos(a) * 34,
          b.y + Math.sin(a) * 34,
          Math.cos(a) * speed,
          Math.sin(a) * speed,
          9,
          b.phase === 3 ? 0xff1f44 : 0xff8c32,
          14
        );
      }
      if (b.phase >= 2 && !b.shockwaveActive) {
        b.shockwaveActive = true;
        b.shockwaveRadius = 32;
      }
      b.attackTimer = b.phase === 3 ? 1.65 : b.phase === 2 ? 2.15 : 2.55;
    }

    // 3페이즈: 심층 괴물 소환
    if (b.phase === 3) {
      b.minionCooldown -= dt;
      if (b.minionCooldown <= 0) {
        b.minionCooldown = 6.5;
        onSummonMinion('abyss_stalker', b.x - 90, b.y + 10);
        onSummonMinion('abyss_stalker', b.x + 90, b.y + 10);
      }
    }

    if (dist < 56) {
      onPlayerHit(18, Math.sign(dx || 1) * 230, b.id);
    }
  }

  destroy(): void {
    this.despawnBoss();
  }
}
