import type { ItemId } from '../types';

// 주인공 캐릭터 엔티티 (본체 + 헬멧 오버레이 + 조준형 곡괭이/드릴)

export class Player {
  readonly container: Phaser.GameObjects.Container;
  readonly bodySprite: Phaser.GameObjects.Sprite;
  readonly helmetSprite: Phaser.GameObjects.Image;
  readonly toolSprite: Phaser.GameObjects.Image;

  x: number;
  y: number;
  fallStartY: number;
  vx = 0;
  vy = 0;
  facing = 1; // 1 = 오른쪽, -1 = 왼쪽
  onGround = false;
  onWallDir = 0; // -1 왼쪽 벽, 1 오른쪽 벽, 0 없음
  coyoteTimer = 0;
  jumpBufferTimer = 0;
  airJumpsLeft = 0;
  maxAirJumps = 0;
  miningSwingTimer = 0;
  hurtTimer = 0;
  landTimer = 0;
  resonancePoseTimer = 0;
  celebrateTimer = 0;
  dead = false;
  private currentAnim = '';

  constructor(scene: Phaser.Scene, x: number, y: number, pickaxeId: ItemId, helmetId: ItemId) {
    this.x = x;
    this.y = y;
    this.fallStartY = y;

    this.bodySprite = scene.add.sprite(0, 0, 'player_sheet', 0);
    this.helmetSprite = scene.add.image(0, -1, `helmet_${helmetId}`);
    this.toolSprite = scene.add
      .image(8, 2, `tool_${pickaxeId}`)
      .setOrigin(0.2, 0.8);

    this.container = scene.add
      .container(x, y, [this.bodySprite, this.helmetSprite, this.toolSprite])
      .setDepth(30);

    this.playAnim('player_idle');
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

  playAnim(key: string): void {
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

  triggerResonancePose(): void {
    this.resonancePoseTimer = 0.34;
    this.miningSwingTimer = 0.22;
  }

  triggerCelebrate(): void {
    this.celebrateTimer = 0.55;
  }

  setDead(): void {
    this.dead = true;
    this.playAnim('player_dead');
    this.toolSprite.setVisible(false);
    this.helmetSprite.setVisible(false);
  }

  updateVisual(dt: number, aimAngle: number, isMining: boolean): void {
    this.container.setPosition(Math.round(this.x), Math.round(this.y));

    if (this.dead) {
      this.playAnim('player_dead');
      return;
    }

    // 좌우 반전
    this.bodySprite.setFlipX(this.facing < 0);
    this.helmetSprite.setFlipX(this.facing < 0);
    this.helmetSprite.x = this.facing < 0 ? -1 : 1;

    // 보조 포즈 타이머 감소
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.resonancePoseTimer > 0) {
      this.resonancePoseTimer = Math.max(0, this.resonancePoseTimer - dt);
    }
    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
    }

    // 상태별 애니메이션 우선순위
    let helmetOffY = -1;
    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      this.playAnim('player_hurt');
    } else if (this.resonancePoseTimer > 0) {
      this.playAnim('player_resonance');
      helmetOffY = 3;
    } else if (this.celebrateTimer > 0) {
      this.playAnim('player_celebrate');
    } else if (isMining && aimAngle > 0.75 && aimAngle < 2.38) {
      this.playAnim('player_mine_down');
      helmetOffY = 3;
    } else if (isMining && aimAngle < -0.75 && aimAngle > -2.38) {
      this.playAnim('player_mine_up');
      helmetOffY = -3;
    } else if (!this.onGround) {
      this.playAnim(this.vy < 0 ? 'player_jump' : 'player_fall');
    } else if (this.landTimer > 0) {
      this.playAnim('player_land');
      helmetOffY = 2;
    } else if (Math.abs(this.vx) > 15) {
      this.playAnim('player_walk');
    } else {
      this.playAnim('player_idle');
    }
    this.helmetSprite.y = helmetOffY;

    // 곡괭이 조준 & 휘두르기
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
