import { RARITY_HEX, TILE_SIZE } from '../config';
import { BALANCE } from '../data/balance';
import { ITEM_DEFS } from '../data/items';
import type { ItemId, RolledGearItem } from '../types';
import type { WorldState } from '../world/WorldState';

// 블록 파괴 시 튀어나와 자동으로 흡수되는 드롭 아이템

export interface DropItemEntity {
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  itemId: ItemId;
  count: number;
  rolledGear?: RolledGearItem;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  alive: boolean;
}

export class DropItemManager {
  private scene: Phaser.Scene;
  private world: WorldState;
  private items: DropItemEntity[] = [];

  constructor(scene: Phaser.Scene, world: WorldState) {
    this.scene = scene;
    this.world = world;
  }

  spawn(x: number, y: number, itemId: ItemId, count = 1, rolledGear?: RolledGearItem): void {
    const def = ITEM_DEFS[itemId];
    const rarity = rolledGear?.rarity ?? def.rarity;
    const glow = this.scene.add
      .image(x, y, 'glow_soft')
      .setTint(RARITY_HEX[rarity])
      .setScale(rarity === 'mythic' || rarity === 'legendary' ? 0.72 : 0.45)
      .setAlpha(rarity === 'common' ? 0.25 : 0.72)
      .setDepth(24)
      .setBlendMode(Phaser.BlendModes.ADD);

    const sprite = this.scene.add
      .image(x, y, def.iconKey)
      .setScale(rolledGear ? 0.96 : 0.85)
      .setDepth(25);

    this.items.push({
      sprite,
      glow,
      itemId,
      count,
      rolledGear,
      x,
      y,
      vx: (Math.random() - 0.5) * 110,
      vy: -130 - Math.random() * 80,
      age: 0,
      alive: true,
    });
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    onPickup: (itemId: ItemId, count: number, rolledGear?: RolledGearItem) => void
  ): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (!it.alive) continue;
      it.age += dt;

      const dx = playerX - it.x;
      const dy = playerY - it.y;
      const dist = Math.hypot(dx, dy);

      // 자석 흡수
      if (it.age > 0.18 && dist < BALANCE.mining.magnetRadius) {
        const pull = BALANCE.mining.magnetSpeed * (1.2 - dist / BALANCE.mining.magnetRadius);
        it.vx += (dx / Math.max(1, dist)) * pull * dt * 8;
        it.vy += (dy / Math.max(1, dist)) * pull * dt * 8;
      } else {
        it.vy = Math.min(360, it.vy + 640 * dt);
        it.vx *= 0.92;
      }

      const nx = it.x + it.vx * dt;
      const ny = it.y + it.vy * dt;

      if (!this.world.isSolid(Math.floor(nx / TILE_SIZE), Math.floor(it.y / TILE_SIZE))) {
        it.x = nx;
      } else {
        it.vx *= -0.3;
      }

      if (!this.world.isSolid(Math.floor(it.x / TILE_SIZE), Math.floor((ny + 8) / TILE_SIZE))) {
        it.y = ny;
      } else {
        it.vy = it.vy > 80 ? -it.vy * 0.25 : 0;
        it.vx *= 0.8;
      }

      const bob = Math.sin(it.age * 5 + i) * 2.5;
      it.sprite.setPosition(Math.round(it.x), Math.round(it.y + bob));
      it.glow.setPosition(Math.round(it.x), Math.round(it.y + bob));

      if (it.age > 0.12 && dist < BALANCE.mining.pickupRadius) {
        it.alive = false;
        it.sprite.destroy();
        it.glow.destroy();
        this.items.splice(i, 1);
        onPickup(it.itemId, it.count, it.rolledGear);
      }
    }
  }

  destroy(): void {
    for (const it of this.items) {
      it.sprite.destroy();
      it.glow.destroy();
    }
    this.items = [];
  }
}
