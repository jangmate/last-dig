import type { CharacterId, ItemId } from '../types';

// 주인공 캐릭터 엔티티 (3종 선택 캐릭터 + 헬멧 오버레이 + 조준형 곡괭이/드릴)

export class Player {
  readonly container: Phaser.GameObjects.Container;
  readonly bodySprite: Phaser.GameObjects.Sprite;
  readonly helmetSprite: Phaser.GameObjects.Image;
  readonly toolSprite: Phaser.GameObjects.Image;
  readonly characterId: CharacterId;

  x: number;
  y: number;
  fallStartY: number;
  vx = 0;
  vy = 0;
  facing = 1;
  onGround = false;
  onWallDir = 0;
  coyoteTimer = 0;
  jumpBufferTimer = 0;
  airJumpsLeft = 0;
  maxAirJumps = 0;
  miningSwingTimer = 0;
  hurtTimer = 0;
  landTimer = 0;
  celebrateTimer = 0;
  dead = false;
  private currentAnim = '';

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    pickaxeId: ItemId,
    helmetId: ItemId,
    characterId: CharacterId = 'young_man'
  ) {
    this.characterId = characterId;
    this.x = x;
    this.y = y;
    this.fallStartY = y;

    const sheetKey = `player_${characterId}`;
    this.bodySprite = scene.add.sprite(0, 0, sheetKey, 0);
    this.helmetSprite = scene.add.image(0, -1, `helmet_${helmetId}`);
    this.toolSprite = scene.add
      .image(8, 2, `tool_${pickaxeId}`)
      .setOrigin(0.2, 0.8);

    this.container = scene.add
      .container(x, y, [this.bodySprite, this.helmetSprite, this.toolSprite])
      .setDepth(30);

    this.playAnim('idle');
    this.setHelmet(helmetId);
    this.setPickaxe(pickaxeId);
  }

  setHelmet(helmetId: ItemId): void {
    this.helmetSprite.setTexture(`helmet_${helmetId}`);
    this.helmetSprite.setVisible(helmetId !== 'basic_light');
  }

  setPickaxe(pickaxeId: ItemId): void {
    this.toolSprite.setTexture(`tool_${pickaxeId}`);
  }

  playAnim(state: string): void {
    const key = `${this.characterId}_${state}`;
    if (this.currentAnim === key) return;
    this.currentAnim = key;
    this.bodySprite.play(key, true);
  }

  triggerSwing(): void {
    this.miningSwingTimer = 0.16;
  }

  triggerLand(): void {
    this.landTimer = 0.12;
  }

  triggerCelebrate(): void {
    this.celebrateTimer = 0.55;
  }

  setDead(): void {
    this.dead = true;
    this.playAnim('dead');
    this.toolSprite.setVisible(false);
    this.helmetSprite.setVisible(false);
  }

  updateVisual(dt: number, aimAngle: number, isMining: boolean): void {
    this.container.setPosition(Math.round(this.x), Math.round(this.y));

    if (this.dead) {
      this.playAnim('dead');
      return;
    }

    this.bodySprite.setFlipX(this.facing < 0);
    this.helmetSprite.setFlipX(this.facing < 0);
    this.helmetSprite.x = this.facing < 0 ? -1 : 1;

    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
    }

    let helmetOffY = -1;
    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      this.playAnim('hurt');
    } else if (this.celebrateTimer > 0) {
      this.playAnim('celebrate');
    } else if (isMining && aimAngle > 0.75 && aimAngle < 2.38) {
      this.playAnim('mine_down');
      helmetOffY = 3;
    } else if (isMining && aimAngle < -0.75 && aimAngle > -2.38) {
      this.playAnim('mine_up');
      helmetOffY = -3;
    } else if (!this.onGround) {
      this.playAnim(this.vy < 0 ? 'jump' : 'fall');
    } else if (this.landTimer > 0) {
      this.playAnim('land');
      helmetOffY = 2;
    } else if (Math.abs(this.vx) > 15) {
      this.playAnim('walk');
    } else {
      this.playAnim('idle');
    }
    this.helmetSprite.y = helmetOffY;

    this.toolSprite.x = this.facing * 7;
    this.toolSprite.y = 3;
    const baseRot = aimAngle + Math.PI * 0.25;
    if (isMining) {
      this.miningSwingTimer -= dt;
      const swing = Math.sin(performance.now() * 0.032) * 0.95;
      this.toolSprite.setRotation(baseRot + swing * this.facing);
    } else if (this.miningSwingTimer > 0) {
      this.miningSwingTimer -= dt;
      const p = this.miningSwingTimer / 0.16;
      this.toolSprite.setRotation(baseRot + Math.sin(p * Math.PI) * 0.9 * this.facing);
    } else {
      this.toolSprite.setRotation(this.facing > 0 ? 0.1 : -Math.PI * 0.55);
    }
  }

  setInvulnFlash(active: boolean): void {
    this.container.setAlpha(active && Math.floor(performance.now() / 65) % 2 === 0 ? 0.45 : 1);
  }

  destroy(): void {
    this.container.destroy();
  }
}
