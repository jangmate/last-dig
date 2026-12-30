import { TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH, tileYToDepth } from '../config';
import { BALANCE } from '../data/balance';
import { BLOCK_DEFS } from '../data/blocks';
import { HELMET_DEFS } from '../data/equipment';
import { getLayerByDepth } from '../data/layers';
import type { DynamicLightSource, PlayerState } from '../types';
import type { WorldState } from '../world/WorldState';
import { SunlightSystem } from './SunlightSystem';

// 지형 차폐(레이캐스트) 기반 동적 컬러 라이트맵 계산 시스템
// 전체 맵이 아닌 화면 주변 타일 윈도우만 계산하여 60FPS 유지

export interface LightGridResult {
  startX: number;
  startY: number;
  width: number;
  height: number;
  rgb: Uint8ClampedArray; // (width * height * 3)
}

export class LightingSystem {
  private world: WorldState;
  private sunlight: SunlightSystem;
  private time = 0;
  fullbright = false;

  // 재사용 버퍼
  private rgbBuffer: Uint8ClampedArray = new Uint8ClampedArray(0);
  private width = 0;
  private height = 0;
  private startX = 0;
  private startY = 0;

  constructor(world: WorldState) {
    this.world = world;
    this.sunlight = new SunlightSystem(world);
  }

  /** 타일 좌표 (ax,ay) -> (bx,by) 사이가 고체 벽으로 막혔는지 체크 (DDA 간이 레이캐스트) */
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
    // max + 약간의 가산 블렌딩으로 과포화 방지하면서 컬러 유지
    const nr = Math.min(255, Math.max(this.rgbBuffer[i], Math.round(r * intensity)) + Math.round(r * intensity * 0.14));
    const ng = Math.min(255, Math.max(this.rgbBuffer[i + 1], Math.round(g * intensity)) + Math.round(g * intensity * 0.14));
    const nb = Math.min(255, Math.max(this.rgbBuffer[i + 2], Math.round(b * intensity)) + Math.round(b * intensity * 0.14));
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

        let power = Math.pow(1 - dist / effectiveRadius, 1.35) * src.intensity;

        if (checkOcclusion && dist > 1.2) {
          const blocked = this.isLineBlocked(src.x, src.y, tx + 0.5, ty + 0.5);
          if (blocked) {
            // 벽 바로 표면은 약하게 비추고 그 뒤는 완전히 차폐
            if (this.world.isOpaque(tx, ty)) {
              const adj = !this.isLineBlocked(
                src.x,
                src.y,
                tx + 0.5 - (dx / dist) * 0.85,
                ty + 0.5 - (dy / dist) * 0.85
              );
              power *= adj ? 0.58 : 0.04;
            } else {
              power *= 0.03;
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

    // 1. 기본 암흑 + 지층별 미세 환경광
    for (let ly = 0; ly < this.height; ly++) {
      const ty = this.startY + ly;
      const depth = tileYToDepth(ty);
      const amb = Math.max(BALANCE.lighting.ambientMin, getLayerByDepth(depth).ambientLight);
      const baseV = Math.round(amb * 255);
      for (let lx = 0; lx < this.width; lx++) {
        const i = (ly * this.width + lx) * 3;
        this.rgbBuffer[i] = baseV;
        this.rgbBuffer[i + 1] = Math.round(baseV * 1.05);
        this.rgbBuffer[i + 2] = Math.round(baseV * 1.25);
      }
    }

    // 2. 태양광 (시간 경과에 따라 따뜻한 낮 → 붉은 위기 색조)
    const sunGrid = this.sunlight.computeWindow(this.startX, this.startY, this.width, this.height);
    const sunR = Math.round(255);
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

    // 3. 플레이어 조명 (지형 차폐 + 미세 흔들림 + 헤드램프 부채꼴)
    if (playerState.lightEnabled) {
      const helmet = HELMET_DEFS[playerState.helmetId] ?? HELMET_DEFS.basic_light;
      const flicker =
        1 + Math.sin(this.time * 6.5) * 0.025 + Math.sin(this.time * 13.7) * 0.015;
      const pxTile = playerX / TILE_SIZE;
      const pyTile = (playerY - 4) / TILE_SIZE;
      this.applyRadialSource(
        {
          x: pxTile,
          y: pyTile,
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

    // 4. 화면 내 환경 광원 (용암, 수정, 버섯, 고대 문양, 보물상자, 설치된 횃불)
    const torchFlicker = 0.94 + Math.sin(this.time * 9.2) * 0.06;
    for (let ly = 0; ly < this.height; ly++) {
      const ty = this.startY + ly;
      if (ty < 0 || ty >= WORLD_HEIGHT) continue;
      for (let lx = 0; lx < this.width; lx++) {
        const tx = this.startX + lx;
        if (tx < 0 || tx >= WORLD_WIDTH) continue;

        const blockId = this.world.getTile(tx, ty);
        const def = BLOCK_DEFS[blockId];
        if (def.lightEmission > 0) {
          this.applyRadialSource(
            {
              x: tx + 0.5,
              y: ty + 0.5,
              radius: 2.4 + def.lightEmission * 3.1,
              color: def.lightColor,
              intensity: def.lightEmission * 0.95,
            },
            false
          );
        }

        if (this.world.placedTorches.has(this.world.toIndex(tx, ty))) {
          this.applyRadialSource(
            {
              x: tx + 0.5,
              y: ty + 0.4,
              radius: 6.2 * torchFlicker,
              color: 0xff9b42,
              intensity: 1.05,
            },
            true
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
