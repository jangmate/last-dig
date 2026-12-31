import { TILE_SIZE, WORLD_HEIGHT } from '../config';
import { hasAffix } from '../data/affixes';
import { BALANCE } from '../data/balance';
import type { Player } from '../entities/Player';
import type { PlayerState } from '../types';
import type { WorldState } from '../world/WorldState';

// 결정론적 타일 AABB 플랫포머 물리 시스템
// 코요테 타임, 점프 버퍼, 이단 점프, 벽 슬라이드/벽 점프(수직 갱도 탈출 보장), 낙하 피해

export interface MoveInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
}

export interface PhysicsResult {
  landedHard: number; // 낙하 피해량 (0이면 없음)
  fallBlocks: number; // 착지 시 낙하 거리(블록)
  fallingDanger: boolean; // 위험 높이 이상 낙하 중 여부
  didJump: boolean;
  didLand: boolean;
  inLava: boolean;
}

export class PhysicsSystem {
  private world: WorldState;

  constructor(world: WorldState) {
    this.world = world;
  }

  private overlapsSolid(cx: number, cy: number, hw: number, hh: number): boolean {
    const left = Math.floor((cx - hw + 0.5) / TILE_SIZE);
    const right = Math.floor((cx + hw - 0.5) / TILE_SIZE);
    const top = Math.floor((cy - hh + 0.5) / TILE_SIZE);
    const bottom = Math.floor((cy + hh - 0.5) / TILE_SIZE);

    for (let ty = top; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        if (this.world.isSolid(tx, ty)) return true;
      }
    }
    return false;
  }

  update(dt: number, player: Player, state: PlayerState, input: MoveInput): PhysicsResult {
    const cfg = BALANCE.player;
    const hw = cfg.width / 2;
    const hh = cfg.height / 2;

    const hasDoubleJump = state.equippedGear.includes('double_jump_boots');
    const hasClimbGloves = state.equippedGear.includes('climbing_gloves');
    const hasSlowFall = state.equippedGear.includes('gravity_boots');
    const hasParachute = state.equippedGear.includes('parachute');
    const hasPaddedBoots = state.equippedGear.includes('padded_boots');
    player.maxAirJumps = hasDoubleJump ? 1 : 0;

    let didJump = false;
    let didLand = false;
    let landedHard = 0;
    let fallBlocks = 0;

    const prevOnGround = player.onGround;
    const prevVy = player.vy;

    // 타이머 업데이트
    if (input.jumpPressed) {
      player.jumpBufferTimer = cfg.jumpBuffer;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    if (player.onGround) {
      player.coyoteTimer = cfg.coyoteTime;
      player.airJumpsLeft = player.maxAirJumps;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    // 벽 접촉 감지
    const touchLeft = this.overlapsSolid(player.x - 2, player.y, hw, hh - 3);
    const touchRight = this.overlapsSolid(player.x + 2, player.y, hw, hh - 3);
    player.onWallDir = !player.onGround ? (touchLeft ? -1 : touchRight ? 1 : 0) : 0;

    // 좌우 가속/감속
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const berserkMove = hasAffix(state, 'berserk') && state.hp <= 40 ? 1.35 : 1.0;
    const targetSpeed = dir * cfg.baseSpeed * state.moveSpeedMult * berserkMove;
    const accel = player.onGround ? cfg.groundAccel : cfg.airAccel;
    const decel = player.onGround ? cfg.groundDecel : cfg.airDecel;

    if (dir !== 0) {
      player.facing = dir;
      if (player.vx < targetSpeed) {
        player.vx = Math.min(targetSpeed, player.vx + accel * dt);
      } else if (player.vx > targetSpeed) {
        player.vx = Math.max(targetSpeed, player.vx - accel * dt);
      }
    } else {
      if (Math.abs(player.vx) <= decel * dt) {
        player.vx = 0;
      } else {
        player.vx -= Math.sign(player.vx) * decel * dt;
      }
    }

    // 등반 장갑: W/↑로 수직 벽 등반 가능
    if (hasClimbGloves && player.onWallDir !== 0 && input.up) {
      player.vy = -cfg.climbSpeed;
    }

    // 점프 실행 (일반 점프 / 코요테 / 벽 점프 / 이단 점프)
    if (player.jumpBufferTimer > 0) {
      const jumpVel = cfg.jumpVelocity * state.jumpMult;
      if (player.coyoteTimer > 0) {
        player.vy = jumpVel;
        player.onGround = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        didJump = true;
      } else if (player.onWallDir !== 0) {
        // 수직 구덩이 탈출용 벽 점프
        const boost = hasClimbGloves ? 1.15 : 1.0;
        player.vy = cfg.wallJumpY * boost * Math.max(1, state.jumpMult * 0.95);
        player.vx = -player.onWallDir * cfg.wallJumpX * boost;
        player.facing = -player.onWallDir;
        player.jumpBufferTimer = 0;
        didJump = true;
      } else if (player.airJumpsLeft > 0) {
        player.vy = jumpVel * 0.92;
        player.airJumpsLeft--;
        player.jumpBufferTimer = 0;
        didJump = true;
      }
    }

    // 가변 점프 (Space 떼면 상승 감속)
    if (!input.jumpHeld && player.vy < -120) {
      player.vy *= Math.pow(cfg.jumpCutMultiplier, dt * 10);
    }

    // 중력 적용 & 낙하 속도 제한
    let maxFall = hasSlowFall
      ? cfg.maxFallSpeed * cfg.gravityFallMult
      : hasParachute
        ? cfg.maxFallSpeed * cfg.parachuteFallMult
        : cfg.maxFallSpeed;
    const isWallSliding = player.onWallDir !== 0 && dir === player.onWallDir && player.vy > 0;
    if (isWallSliding) {
      maxFall = hasClimbGloves ? 50 : cfg.wallSlideSpeed;
    }
    player.vy = Math.min(maxFall, player.vy + cfg.gravity * dt);

    // 낙하 시작 높이 추적: 지상/상승/벽 슬라이드 시 낙하 높이 리셋!
    if (player.onGround || player.vy <= 0 || isWallSliding) {
      player.fallStartY = player.y;
    }

    // X 이동 & 충돌 해결
    const stepX = player.vx * dt;
    if (!this.overlapsSolid(player.x + stepX, player.y, hw, hh)) {
      player.x += stepX;
    } else {
      const sign = Math.sign(stepX);
      if (sign !== 0) {
        for (let i = 0; i < Math.ceil(Math.abs(stepX)); i++) {
          if (!this.overlapsSolid(player.x + sign, player.y, hw, hh)) {
            player.x += sign;
          } else {
            break;
          }
        }
      }
      player.vx = 0;
    }

    // Y 이동 & 충돌 해결
    const stepY = player.vy * dt;
    player.onGround = false;
    if (!this.overlapsSolid(player.x, player.y + stepY, hw, hh)) {
      player.y += stepY;
    } else {
      const sign = Math.sign(stepY);
      if (sign !== 0) {
        for (let i = 0; i < Math.ceil(Math.abs(stepY)); i++) {
          if (!this.overlapsSolid(player.x, player.y + sign, hw, hh)) {
            player.y += sign;
          } else {
            break;
          }
        }
      }
      if (stepY > 0) {
        player.onGround = true;
        if (!prevOnGround && prevVy > 100) {
          didLand = true;
          fallBlocks = Math.max(0, (player.y - player.fallStartY) / TILE_SIZE);
          if (fallBlocks > cfg.fallSafeBlocks) {
            if (hasAffix(state, 'meteor')) {
              landedHard = 0; // 운석의: 낙하 피해 완전 면역 + GameScene에서 3×3 지면 분쇄!
            } else {
              let dmg = Math.min(
                cfg.fallDamageMax,
                Math.round(cfg.fallDamageBase + (fallBlocks - cfg.fallSafeBlocks) * cfg.fallDamagePerBlock)
              );
              if (hasAffix(state, 'feather')) dmg = Math.round(dmg * 0.35);
              if (hasParachute) dmg = Math.round(dmg * 0.25);
              else if (hasSlowFall) dmg = Math.round(dmg * 0.4);
              else if (hasPaddedBoots) dmg = Math.round(dmg * 0.6);
              landedHard = Math.max(1, dmg);
            }
          }
        }
        player.fallStartY = player.y;
      }
      player.vy = 0;
    }

    // 수직 경계 클램핑만 적용 (좌우 이동은 무제한!)
    player.y = Math.max(hh + 8, Math.min((WORLD_HEIGHT - 1) * TILE_SIZE - hh, player.y));

    const fallingDanger =
      !player.onGround &&
      player.vy > 210 &&
      (player.y - player.fallStartY) / TILE_SIZE >= 4.5;

    // 용암 접촉 체크
    const footTx = Math.floor(player.x / TILE_SIZE);
    const bodyTy = Math.floor((player.y + 4) / TILE_SIZE);
    const inLava = this.world.getTile(footTx, bodyTy) === 15; // BlockId.LAVA

    return { landedHard, fallBlocks, fallingDanger, didJump, didLand, inLava };
  }
}
