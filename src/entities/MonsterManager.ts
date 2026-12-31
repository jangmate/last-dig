import { TILE_SIZE, tileYToDepth } from '../config';
import type { MonsterKind } from '../types';
import type { WorldState } from '../world/WorldState';

// 구간별 지하 생물 & 몬스터 매니저
// - 두더지 (180~340m): 비적대, 처치 시 고기(체력 회복) 드롭
// - 협곡 박쥐 (340~520m, 720~880m): 날아다니며 괴롭힘 (약한 피해)
// - 최심층 괴물 (880~1000m): 칠흑 속에서 빠르게 추격하는 강력한 포식자

interface MonsterEntity {
  kind: MonsterKind;
  sprite: Phaser.GameObjects.Sprite;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hurtTimer: number;
  attackCooldown: number;
  aiTimer: number;
}

export class MonsterManager {
  private scene: Phaser.Scene;
  private world: WorldState;
  private monsters: MonsterEntity[] = [];
  private spawnTimer = 2.0;

  constructor(scene: Phaser.Scene, world: WorldState) {
    this.scene = scene;
    this.world = world;
  }

  private getAllowedKind(depth: number): MonsterKind | null {
    if (depth >= 180 && depth < 340) return 'mole';
    if ((depth >= 340 && depth < 520) || (depth >= 720 && depth < 880)) return 'bat';
    if (depth >= 880 && depth < 1005) return 'abyss_stalker';
    return null;
  }

  private spawnMonster(kind: MonsterKind, wx: number, wy: number): void {
    const tex =
      kind === 'mole' ? 'monster_mole' : kind === 'bat' ? 'monster_bat' : 'monster_abyss';
    const anim =
      kind === 'mole' ? 'mole_walk' : kind === 'bat' ? 'bat_fly' : 'abyss_stalk';
    const hp = kind === 'mole' ? 2 : kind === 'bat' ? 2 : 5;
    const scale = kind === 'abyss_stalker' ? 1.25 : 1.0;

    const sprite = this.scene.add.sprite(wx, wy, tex, 0).setScale(scale).setDepth(29);
    sprite.play(anim);

    this.monsters.push({
      kind,
      sprite,
      hp,
      maxHp: hp,
      x: wx,
      y: wy,
      vx: 0,
      vy: 0,
      facing: Math.random() < 0.5 ? -1 : 1,
      hurtTimer: 0,
      attackCooldown: 0,
      aiTimer: 0,
    });
  }

  /** 개발 디버그용: 플레이어 근처 즉시 스폰 */
  debugSpawnNear(kind: MonsterKind, px: number, py: number): void {
    this.spawnMonster(kind, px + 96, py - (kind === 'bat' ? 32 : 0));
  }

  /** 플레이어 곡괭이 스윙에 의한 몬스터 근접 피격 처리 */
  handlePlayerSwing(
    px: number,
    py: number,
    aimAngle: number,
    damage: number,
    onKilled: (x: number, y: number, kind: MonsterKind) => void
  ): number {
    let hits = 0;
    const reachPx = 68;
    const hitX = px + Math.cos(aimAngle) * 26;
    const hitY = py + Math.sin(aimAngle) * 26;

    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      const d = Math.hypot(m.x - hitX, m.y - hitY);
      const dp = Math.hypot(m.x - px, m.y - py);
      if (d > 48 && dp > reachPx) continue;

      hits++;
      m.hp -= Math.max(1, damage);
      m.hurtTimer = 0.22;
      const pushDir = Math.sign(m.x - px) || 1;
      m.vx = pushDir * 140;
      m.vy = -80;

      if (m.hp <= 0) {
        const kx = m.x;
        const ky = m.y;
        const kk = m.kind;
        m.sprite.destroy();
        this.monsters.splice(i, 1);
        onKilled(kx, ky, kk);
      }
    }
    return hits;
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    onPlayerHit: (damage: number, knockX: number, kind: MonsterKind) => void
  ): void {
    const ptx = Math.floor(playerX / TILE_SIZE);
    const pty = Math.floor(playerY / TILE_SIZE);
    const depth = tileYToDepth(pty);

    // 주기적 스폰 (동굴 빈 공간)
    this.spawnTimer -= dt;
    const allowed = this.getAllowedKind(depth);
    if (this.spawnTimer <= 0 && allowed && this.monsters.length < 9) {
      this.spawnTimer = allowed === 'abyss_stalker' ? 2.8 : 4.2;
      for (let attempt = 0; attempt < 18; attempt++) {
        const tx = ptx + Math.floor((Math.random() - 0.5) * 26);
        const ty = pty + Math.floor((Math.random() - 0.5) * 16);
        const distTiles = Math.hypot(tx - ptx, ty - pty);
        if (distTiles < 5.5 || distTiles > 16) continue;
        if (this.world.isSolid(tx, ty)) continue;
        if (allowed !== 'bat' && !this.world.isSolid(tx, ty + 1)) continue;
        this.spawnMonster(allowed, tx * TILE_SIZE + 16, ty * TILE_SIZE + 16);
        break;
      }
    }

    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      const distPx = Math.hypot(m.x - playerX, m.y - playerY);
      if (distPx > 28 * TILE_SIZE) {
        m.sprite.destroy();
        this.monsters.splice(i, 1);
        continue;
      }

      if (m.hurtTimer > 0) {
        m.hurtTimer -= dt;
        m.sprite.setTint(0xff6b6b);
      } else {
        m.sprite.clearTint();
      }
      if (m.attackCooldown > 0) m.attackCooldown -= dt;
      m.aiTimer += dt;

      const dx = playerX - m.x;
      const dy = playerY - m.y;

      if (m.kind === 'mole') {
        // 비적대적: 느긋하게 좌우 왕복 배회
        if (m.hurtTimer <= 0) {
          m.vx = m.facing * 38;
        }
        m.vy = Math.min(280, m.vy + 680 * dt);
        const nextX = m.x + m.vx * dt;
        const aheadSolid = this.world.isSolid(
          Math.floor((nextX + m.facing * 10) / TILE_SIZE),
          Math.floor(m.y / TILE_SIZE)
        );
        if (aheadSolid) {
          m.facing *= -1;
        } else {
          m.x = nextX;
        }
        const nextY = m.y + m.vy * dt;
        if (this.world.isSolid(Math.floor(m.x / TILE_SIZE), Math.floor((nextY + 12) / TILE_SIZE))) {
          m.vy = 0;
        } else {
          m.y = nextY;
        }
      } else if (m.kind === 'bat') {
        // 협곡 박쥐: 파동 비행 + 근접 시 짜증나게 추격
        const speed = 78;
        if (distPx < 300 && m.hurtTimer <= 0) {
          const ang = Math.atan2(dy, dx);
          m.vx = Math.cos(ang) * speed;
          m.vy = Math.sin(ang) * speed + Math.sin(m.aiTimer * 7) * 32;
          m.facing = Math.sign(dx) || 1;
        } else if (m.hurtTimer <= 0) {
          m.vx = Math.cos(m.aiTimer * 1.4) * 35;
          m.vy = Math.sin(m.aiTimer * 3.1) * 24;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (distPx < 22 && m.attackCooldown <= 0) {
          m.attackCooldown = 1.2;
          onPlayerHit(8, Math.sign(dx) * 140, 'bat');
        }
      } else {
        // 최심층 괴물: 빠른 추격, 강한 피해
        if (m.hurtTimer <= 0) {
          const ang = Math.atan2(dy, dx);
          const chaseSpeed = distPx < 340 ? 112 : 42;
          m.vx = Math.cos(ang) * chaseSpeed;
          m.vy = Math.sin(ang) * chaseSpeed;
          m.facing = Math.sign(dx) || 1;
        }
        const nx = m.x + m.vx * dt;
        const ny = m.y + m.vy * dt;
        if (!this.world.isSolid(Math.floor(nx / TILE_SIZE), Math.floor(m.y / TILE_SIZE))) {
          m.x = nx;
        }
        if (!this.world.isSolid(Math.floor(m.x / TILE_SIZE), Math.floor(ny / TILE_SIZE))) {
          m.y = ny;
        }
        if (distPx < 25 && m.attackCooldown <= 0) {
          m.attackCooldown = 1.05;
          onPlayerHit(18, Math.sign(dx) * 200, 'abyss_stalker');
        }
      }

      m.sprite.setPosition(Math.round(m.x), Math.round(m.y));
      m.sprite.setFlipX(m.facing < 0);
    }
  }

  destroy(): void {
    for (const m of this.monsters) m.sprite.destroy();
    this.monsters = [];
  }
}
