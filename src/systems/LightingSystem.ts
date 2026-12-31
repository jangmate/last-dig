import { TILE_SIZE, WORLD_HEIGHT } from '../config';
import { BLOCK_DEFS } from '../data/blocks';
import { HELMET_DEFS } from '../data/equipment';
import type { DynamicLightSource, PlayerState } from '../types';
import type { WorldState } from '../world/WorldState';
import { SunlightSystem } from './SunlightSystem';

// 지형 차폐(레이캐스트) 기반 동적 컬러 라이트맵 계산 시스템
// 지하 기본 완전 암전(0,0,0) + 좌우 무제한 뷰포트 윈도우 처리

export interface LightGridResult {
  startX: number;
  startY: number;
  width: number;
  height: number;
  rgb: Uint8ClampedArray;
}

export class LightingSystem {
  private world: WorldState;
  private sunlight: SunlightSystem;
  private time = 0;
  fullbright = false;

  private rgbBuffer: Uint8ClampedArray = new Uint8ClampedArray(0);
  private width = 0;
  private height = 0;
  private startX = 0;
  private startY = 0;

  constructor(world: WorldState) {
    this.world = world;
    this.sunlight = new SunlightSystem(world);
  }

  private isLineBlocked(ax: number, ay: number, bx: number, by: number): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    const steps = Math.ceil(dist * 2);
    if (steps <= 1) return false;

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const tx = Math.floor(ax + dx * t);
      const ty = Math.floor(ay + dy * t);
      if (tx === Math.floor(bx) && ty === Math.floor(by)) return false;
      if (this.world.isOpaque(tx, ty)) return true;
    }
    return false;
  }

  private addLight(
    lx: number,
    ly: number,
    r: number,
    g: number,
    b: number,
    intensity: number
  ): void {
    if (lx < 0 || lx >= this.width || ly < 0 || ly >= this.height) return;
    const i = (ly * this.width + lx) * 3;
    const nr = Math.min(255, Math.max(this.rgbBuffer[i], Math.round(r * intensity)) + Math.round(r * intensity * 0.12));
    const ng = Math.min(255, Math.max(this.rgbBuffer[i + 1], Math.round(g * intensity)) + Math.round(g * intensity * 0.12));
    const nb = Math.min(255, Math.max(this.rgbBuffer[i + 2], Math.round(b * intensity)) + Math.round(b * intensity * 0.12));
    this.rgbBuffer[i] = nr;
    this.rgbBuffer[i + 1] = ng;
    this.rgbBuffer[i + 2] = nb;
  }

  private applyRadialSource(
    src: DynamicLightSource,
    checkOcclusion: boolean,
    coneAngle?: number,
    coneHalf?: number,
    coneBonus?: number
  ): void {
    const rad = Math.ceil(src.radius + (coneBonus ?? 0));
    const minLx = Math.max(0, Math.floor(src.x - rad) - this.startX);
    const maxLx = Math.min(this.width - 1, Math.ceil(src.x + rad) - this.startX);
    const minLy = Math.max(0, Math.floor(src.y - rad) - this.startY);
    const maxLy = Math.min(this.height - 1, Math.ceil(src.y + rad) - this.startY);

    const sr = (src.color >> 16) & 255;
    const sg = (src.color >> 8) & 255;
    const sb = src.color & 255;

    for (let ly = minLy; ly <= maxLy; ly++) {
      const ty = this.startY + ly;
      for (let lx = minLx; lx <= maxLx; lx++) {
        const tx = this.startX + lx;
        const dx = tx + 0.5 - src.x;
        const dy = ty + 0.5 - src.y;
        const dist = Math.hypot(dx, dy);

        let effectiveRadius = src.radius;
        if (coneAngle !== undefined && coneHalf !== undefined && coneBonus && dist > 0.5) {
          let diff = Math.atan2(dy, dx) - coneAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= coneHalf) {
            effectiveRadius += coneBonus * (1 - Math.abs(diff) / coneHalf) * 0.9;
          }
        }

        if (dist > effectiveRadius) continue;

        let power = Math.pow(1 - dist / effectiveRadius, 1.4) * src.intensity;

        if (checkOcclusion && dist > 1.2) {
          const blocked = this.isLineBlocked(src.x, src.y, tx + 0.5, ty + 0.5);
          if (blocked) {
            if (this.world.isOpaque(tx, ty)) {
              const adj = !this.isLineBlocked(
                src.x,
                src.y,
                tx + 0.5 - (dx / dist) * 0.85,
                ty + 0.5 - (dy / dist) * 0.85
              );
              power *= adj ? 0.54 : 0.0;
            } else {
              power *= 0.0;
            }
          }
        }

        if (power > 0.02) {
          this.addLight(lx, ly, sr, sg, sb, power);
        }
      }
    }
  }

  compute(
    dt: number,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    playerX: number,
    playerY: number,
    aimAngle: number,
    playerState: PlayerState,
    dangerRatio: number
  ): LightGridResult {
    this.time += dt;

    const pad = 2;
    this.startX = Math.floor(camX / TILE_SIZE) - pad;
    this.startY = Math.floor(camY / TILE_SIZE) - pad;
    this.width = Math.ceil(viewW / TILE_SIZE) + pad * 2 + 2;
    this.height = Math.ceil(viewH / TILE_SIZE) + pad * 2 + 2;

    const size = this.width * this.height * 3;
    if (this.rgbBuffer.length !== size) {
      this.rgbBuffer = new Uint8ClampedArray(size);
    }

    if (this.fullbright) {
      this.rgbBuffer.fill(255);
      return {
        startX: this.startX,
        startY: this.startY,
        width: this.width,
        height: this.height,
        rgb: this.rgbBuffer,
      };
    }

    // 1. 기본 완전 암전 (0, 0, 0)
    this.rgbBuffer.fill(0);

    // 2. 태양광 (지표면 및 수직 갱도 입구만)
    const sunGrid = this.sunlight.computeWindow(this.startX, this.startY, this.width, this.height);
    const sunR = 255;
    const sunG = Math.round(244 - dangerRatio * 135);
    const sunB = Math.round(220 - dangerRatio * 145);
    for (let i = 0; i < sunGrid.length; i++) {
      const s = sunGrid[i];
      if (s <= 0.01) continue;
      const bi = i * 3;
      this.rgbBuffer[bi] = Math.max(this.rgbBuffer[bi], Math.round(sunR * s));
      this.rgbBuffer[bi + 1] = Math.max(this.rgbBuffer[bi + 1], Math.round(sunG * s));
      this.rgbBuffer[bi + 2] = Math.max(this.rgbBuffer[bi + 2], Math.round(sunB * s));
    }

    // 3. 플레이어 조명 (비상등 / 광부 모자)
    if (playerState.lightEnabled) {
      const helmet = HELMET_DEFS[playerState.helmetId] ?? HELMET_DEFS.basic_light;
      const flicker =
        1 + Math.sin(this.time * 6.5) * 0.025 + Math.sin(this.time * 13.7) * 0.015;
      this.applyRadialSource(
        {
          x: playerX / TILE_SIZE,
          y: (playerY - 4) / TILE_SIZE,
          radius: playerState.visionRadius * flicker,
          color: helmet.lightColor,
          intensity: 1.05,
        },
        true,
        helmet.hasMouseCone ? aimAngle : undefined,
        helmet.coneHalfAngle,
        helmet.coneBonusRange
      );
    }

    // 4. 환경 광원 (용암 / 미세 결정 / 버섯) — 횃불 제거
    for (let ly = 0; ly < this.height; ly++) {
      const ty = this.startY + ly;
      if (ty < 0 || ty >= WORLD_HEIGHT) continue;
      for (let lx = 0; lx < this.width; lx++) {
        const tx = this.startX + lx;
        const blockId = this.world.getTile(tx, ty);
        const def = BLOCK_DEFS[blockId];
        if (def.lightEmission > 0) {
          this.applyRadialSource(
            {
              x: tx + 0.5,
              y: ty + 0.5,
              radius: 2.0 + def.lightEmission * 3.0,
              color: def.lightColor,
              intensity: def.lightEmission * 0.92,
            },
            false
          );
        }
      }
    }

    // 5. 던져진 조명탄 광원
    for (const f of this.world.activeFlares) {
      const fade = Math.min(1, f.remaining / 3);
      this.applyRadialSource(
        {
          x: f.x / TILE_SIZE,
          y: f.y / TILE_SIZE,
          radius: 9.5 * (0.65 + fade * 0.35),
          color: 0xfff0c4,
          intensity: 1.15 * fade,
        },
        true
      );
    }

    return {
      startX: this.startX,
      startY: this.startY,
      width: this.width,
      height: this.height,
      rgb: this.rgbBuffer,
    };
  }
}
