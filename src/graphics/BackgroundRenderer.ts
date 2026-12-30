import { GAME_HEIGHT, GAME_WIDTH, SURFACE_Y, TILE_SIZE, WORLD_WIDTH } from '../config';
import { getLayerByDepth } from '../data/layers';

// 지상(해 질 녘→붉은 하늘 변화) 및 지하 6개 지층 패럴랙스 배경 렌더러

interface Cloud {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
}

export class BackgroundRenderer {
  private skyGfx: Phaser.GameObjects.Graphics;
  private undergroundGfx: Phaser.GameObjects.Graphics;
  private decorGfx: Phaser.GameObjects.Graphics;
  private clouds: Cloud[] = [];
  private time = 0;

  constructor(scene: Phaser.Scene) {
    // 스크린 고정 배경 레이어
    this.skyGfx = scene.add.graphics().setScrollFactor(0).setDepth(-40);
    this.undergroundGfx = scene.add.graphics().setScrollFactor(0).setDepth(-30);
    // 지표면 월드 장식 (주택, 나무, 전봇대, 경보등)
    this.decorGfx = scene.add.graphics().setDepth(-5);

    for (let i = 0; i < 8; i++) {
      this.clouds.push({
        x: Math.random() * GAME_WIDTH,
        y: 28 + Math.random() * 90,
        w: 58 + Math.random() * 64,
        h: 16 + Math.random() * 14,
        speed: 6 + Math.random() * 10,
      });
    }

    this.drawSurfaceProps();
  }

  private drawSurfaceProps(): void {
    const g = this.decorGfx;
    g.clear();
    const groundY = SURFACE_Y * TILE_SIZE;
    const centerX = (WORLD_WIDTH * TILE_SIZE) / 2;

    // 왼쪽 주인공 집
    const hx = centerX - 240;
    g.fillStyle(0x4b5563);
    g.fillRect(hx, groundY - 78, 118, 78);
    g.fillStyle(0xe8dfc8);
    g.fillRect(hx + 4, groundY - 74, 110, 74);
    // 지붕
    g.fillStyle(0x8c3b2b);
    g.fillRect(hx - 10, groundY - 94, 138, 22);
    g.fillStyle(0xa84b38);
    g.fillRect(hx - 6, groundY - 90, 130, 8);
    // 문 & 따뜻한 창문
    g.fillStyle(0x6e4427);
    g.fillRect(hx + 20, groundY - 40, 22, 40);
    g.fillStyle(0xffd66b);
    g.fillRect(hx + 62, groundY - 56, 34, 24);
    g.fillStyle(0x6e4427);
    g.fillRect(hx + 78, groundY - 56, 2, 24);
    g.fillRect(hx + 62, groundY - 45, 34, 2);

    // 마당 나무들
    for (const tx of [centerX - 330, centerX - 100, centerX + 190, centerX + 340]) {
      g.fillStyle(0x5c3c22);
      g.fillRect(tx - 6, groundY - 46, 12, 46);
      g.fillStyle(0x2d6a38);
      g.fillRect(tx - 26, groundY - 82, 52, 40);
      g.fillStyle(0x448f48);
      g.fillRect(tx - 20, groundY - 92, 40, 24);
    }

    // 전봇대
    const px = centerX + 125;
    g.fillStyle(0x3a322e);
    g.fillRect(px, groundY - 118, 6, 118);
    g.fillRect(px - 14, groundY - 102, 34, 4);
    g.fillRect(px - 10, groundY - 88, 26, 3);

    // 작은 울타리
    g.fillStyle(0x7d5836);
    for (let x = centerX - 120; x < centerX + 120; x += 18) {
      g.fillRect(x, groundY - 16, 4, 16);
    }
    g.fillRect(centerX - 120, groundY - 12, 240, 3);

    // 재난 경보탑
    const ax = centerX + 260;
    g.fillStyle(0x334155);
    g.fillRect(ax - 3, groundY - 110, 6, 110);
    g.fillStyle(0x1e293b);
    g.fillRect(ax - 10, groundY - 122, 20, 14);
  }

  private lerpColor(a: number, b: number, t: number): number {
    const ar = (a >> 16) & 255;
    const ag = (a >> 8) & 255;
    const ab = a & 255;
    const br = (b >> 16) & 255;
    const bg = (b >> 8) & 255;
    const bb = b & 255;
    const rr = Math.round(ar + (br - ar) * t);
    const rg = Math.round(ag + (bg - ag) * t);
    const rb = Math.round(ab + (bb - ab) * t);
    return (rr << 16) | (rg << 8) | rb;
  }

  update(
    dt: number,
    camY: number,
    camX: number,
    depth: number,
    dangerRatio: number,
    viewW = GAME_WIDTH,
    viewH = GAME_HEIGHT
  ): void {
    this.time += dt;
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > viewW + 100) c.x = -c.w - 40;
    }

    const groundScreenY = SURFACE_Y * TILE_SIZE - camY;
    this.skyGfx.clear();
    this.undergroundGfx.clear();

    // 지상 하늘 (보이는 영역이 있을 때만)
    if (groundScreenY > -40) {
      const topNormal = 0x3b6ea5;
      const midNormal = 0xd98a5f;
      const topCrisis = 0x4a0f18;
      const midCrisis = 0xb82924;

      const topCol = this.lerpColor(topNormal, topCrisis, dangerRatio);
      const midCol = this.lerpColor(midNormal, midCrisis, dangerRatio);

      // 단계적 밴드 하늘 (픽셀아트 느낌)
      const bands = 6;
      const skyH = Math.min(viewH, groundScreenY + 40);
      const bh = Math.ceil(skyH / bands);
      for (let i = 0; i < bands; i++) {
        this.skyGfx.fillStyle(this.lerpColor(topCol, midCol, i / (bands - 1)));
        this.skyGfx.fillRect(0, i * bh, viewW, bh + 1);
      }

      // 미사일 비행운 (하늘 대각선)
      this.skyGfx.fillStyle(0xfff1e0, 0.25 + dangerRatio * 0.35);
      for (let i = 0; i < 18; i++) {
        const cx = 80 + i * 28 - camX * 0.04;
        const cy = 20 + i * 4.5;
        this.skyGfx.fillRect(cx, cy, 18, 3);
      }

      // 픽셀 구름
      const cloudCol = this.lerpColor(0xf8ede3, 0x6b2828, dangerRatio * 0.8);
      for (const c of this.clouds) {
        if (c.y < groundScreenY) {
          this.skyGfx.fillStyle(cloudCol, 0.88);
          this.skyGfx.fillRect(c.x, c.y, c.w, c.h);
          this.skyGfx.fillRect(c.x + 12, c.y - 8, c.w - 24, 10);
        }
      }

      // 원거리 산 실루엣
      const mY = Math.max(0, groundScreenY - 76);
      this.skyGfx.fillStyle(this.lerpColor(0x465269, 0x3b151a, dangerRatio));
      for (let x = -40; x < viewW + 60; x += 90) {
        const px = x - ((camX * 0.08) % 90);
        const h = 36 + Math.abs(Math.sin(x * 0.05)) * 38;
        this.skyGfx.fillRect(px, mY + (76 - h), 86, h + 16);
        this.skyGfx.fillRect(px + 18, mY + (60 - h), 50, 20);
      }

      // 원거리 도시 스카이라인
      const cityCol = this.lerpColor(0x283244, 0x260d12, dangerRatio);
      this.skyGfx.fillStyle(cityCol);
      const cityCount = Math.ceil(viewW / 54) + 2;
      for (let i = 0; i < cityCount; i++) {
        const bx = i * 54 - ((camX * 0.14) % 54);
        const bh2 = 24 + ((i * 37) % 44);
        this.skyGfx.fillRect(bx, groundScreenY - bh2, 34, bh2 + 8);
      }
      // 창문 불빛
      this.skyGfx.fillStyle(dangerRatio > 0.65 ? 0xff456a : 0xffd66b, 0.55);
      for (let i = 0; i < cityCount; i += 2) {
        const bx = i * 54 - ((camX * 0.14) % 54);
        this.skyGfx.fillRect(bx + 8, groundScreenY - 22, 4, 4);
        this.skyGfx.fillRect(bx + 18, groundScreenY - 30, 4, 4);
      }
    }

    // 지하 배경 (지표면 아래 영역)
    const startY = Math.max(0, groundScreenY);
    if (startY < viewH) {
      const layer = getLayerByDepth(depth);
      this.undergroundGfx.fillStyle(layer.bgColor);
      this.undergroundGfx.fillRect(0, startY, viewW, viewH - startY);

      // 패럴랙스 암석 벽면 패턴
      const offX = Math.floor(camX * 0.25) % 64;
      const offY = Math.floor(camY * 0.25) % 64;
      this.undergroundGfx.fillStyle(layer.bgAccentColor, 0.55);
      for (let y = startY - offY - 64; y < viewH + 64; y += 64) {
        for (let x = -offX - 64; x < viewW + 64; x += 64) {
          this.undergroundGfx.fillRect(x + 8, y + 6, 22, 16);
          this.undergroundGfx.fillRect(x + 36, y + 34, 18, 20);
        }
      }

      // 지층별 특색 실루엣
      if (layer.id === 'mine') {
        this.undergroundGfx.fillStyle(0x3a2618, 0.35);
        const beamOff = Math.floor(camX * 0.4) % 160;
        for (let x = -beamOff; x < viewW; x += 160) {
          this.undergroundGfx.fillRect(x, startY, 10, viewH - startY);
        }
      } else if (layer.id === 'ruin') {
        this.undergroundGfx.fillStyle(0xd4a948, 0.08);
        const rOff = Math.floor(camX * 0.3) % 128;
        for (let x = -rOff; x < viewW; x += 128) {
          this.undergroundGfx.fillRect(x + 20, startY, 16, viewH - startY);
        }
      } else if (layer.id === 'deep_cave') {
        this.undergroundGfx.fillStyle(0x38bdf8, 0.08);
        for (let i = 0; i < 6; i++) {
          const cx = ((i * 187 - camX * 0.2) % viewW + viewW) % viewW;
          const cy = startY + ((i * 109 + Math.sin(this.time + i) * 18) % Math.max(80, viewH - startY));
          this.undergroundGfx.fillRect(cx, cy, 4, 12);
        }
      } else if (layer.id === 'lava') {
        const pulse = 0.08 + Math.sin(this.time * 2.5) * 0.04;
        this.undergroundGfx.fillStyle(0xff4526, pulse);
        this.undergroundGfx.fillRect(0, viewH - 120, viewW, 120);
      } else if (layer.id === 'forgotten') {
        this.undergroundGfx.fillStyle(0x4fd1c5, 0.12);
        const fOff = Math.floor(camX * 0.35) % 140;
        for (let x = -fOff; x < viewW; x += 140) {
          this.undergroundGfx.fillRect(x + 40, startY, 2, viewH - startY);
        }
      }
    }

    // 경보탑 붉은 깜빡임
    const centerX = (WORLD_WIDTH * TILE_SIZE) / 2;
    const blinkOn = Math.floor(this.time * (2 + dangerRatio * 6)) % 2 === 0;
    if (blinkOn && groundScreenY > -40) {
      const groundY = SURFACE_Y * TILE_SIZE;
      this.decorGfx.fillStyle(0xff2e4c);
      this.decorGfx.fillRect(centerX + 256, groundY - 120, 8, 8);
    }
  }

  destroy(): void {
    this.skyGfx.destroy();
    this.undergroundGfx.destroy();
    this.decorGfx.destroy();
  }
}
