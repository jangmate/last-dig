import { GAME_HEIGHT, GAME_WIDTH, SURFACE_Y, TILE_SIZE } from '../config';
import { getLayerByDepth } from '../data/layers';

// 지상(해 질 녘→붉은 하늘 변화) 및 지하 완전 암흑 패럴랙스 배경 렌더러 (좌우 무제한)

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
    this.skyGfx = scene.add.graphics().setScrollFactor(0).setDepth(-40);
    this.undergroundGfx = scene.add.graphics().setScrollFactor(0).setDepth(-30);
    // 지표면 월드 장식 (원점 x=0 근처 주택, 나무, 전봇대, 경보등)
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
    const centerX = 0;

    // 왼쪽 주인공 집
    const hx = centerX - 240;
    g.fillStyle(0x4b5563);
    g.fillRect(hx, groundY - 78, 118, 78);
    g.fillStyle(0xe8dfc8);
    g.fillRect(hx + 4, groundY - 74, 110, 74);
    g.fillStyle(0x8c3b2b);
    g.fillRect(hx - 10, groundY - 94, 138, 22);
    g.fillStyle(0xa84b38);
    g.fillRect(hx - 6, groundY - 90, 130, 8);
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

      const bands = 6;
      const skyH = Math.min(viewH, groundScreenY + 40);
      const bh = Math.ceil(skyH / bands);
      for (let i = 0; i < bands; i++) {
        this.skyGfx.fillStyle(this.lerpColor(topCol, midCol, i / (bands - 1)));
        this.skyGfx.fillRect(0, i * bh, viewW, bh + 1);
      }

      // 미사일 비행운
      this.skyGfx.fillStyle(0xfff1e0, 0.25 + dangerRatio * 0.35);
      for (let i = 0; i < 18; i++) {
        const cx = 80 + i * 28 - ((camX * 0.04) % 400);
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

      // 원거리 산 실루엣 (무한 루프)
      const mY = Math.max(0, groundScreenY - 76);
      const mOff = ((camX * 0.08) % 90 + 90) % 90;
      this.skyGfx.fillStyle(this.lerpColor(0x465269, 0x3b151a, dangerRatio));
      for (let x = -90; x < viewW + 90; x += 90) {
        const px = x - mOff;
        const h = 36 + Math.abs(Math.sin((x + camX * 0.08) * 0.01)) * 34;
        this.skyGfx.fillRect(px, mY + (76 - h), 86, h + 16);
        this.skyGfx.fillRect(px + 18, mY + (60 - h), 50, 20);
      }

      // 원거리 도시 스카이라인 (무한 루프)
      const cityCol = this.lerpColor(0x283244, 0x260d12, dangerRatio);
      const cOff = ((camX * 0.14) % 54 + 54) % 54;
      const cityCount = Math.ceil(viewW / 54) + 3;
      this.skyGfx.fillStyle(cityCol);
      for (let i = 0; i < cityCount; i++) {
        const bx = i * 54 - cOff;
        const bh2 = 24 + (((i + Math.floor(camX / 380)) * 37) & 31);
        this.skyGfx.fillRect(bx, groundScreenY - bh2, 34, bh2 + 8);
      }
      this.skyGfx.fillStyle(dangerRatio > 0.65 ? 0xff456a : 0xffd66b, 0.55);
      for (let i = 0; i < cityCount; i += 2) {
        const bx = i * 54 - cOff;
        this.skyGfx.fillRect(bx + 8, groundScreenY - 22, 4, 4);
        this.skyGfx.fillRect(bx + 18, groundScreenY - 30, 4, 4);
      }
    }

    // 지하 배경 (완전 암흑에 가까운 짙은 지층 실루엣)
    const startY = Math.max(0, groundScreenY);
    if (startY < viewH) {
      const layer = getLayerByDepth(depth);
      this.undergroundGfx.fillStyle(layer.bgColor);
      this.undergroundGfx.fillRect(0, startY, viewW, viewH - startY);

      const offX = ((Math.floor(camX * 0.25) % 64) + 64) % 64;
      const offY = ((Math.floor(camY * 0.25) % 64) + 64) % 64;
      this.undergroundGfx.fillStyle(layer.bgAccentColor, 0.45);
      for (let y = startY - offY - 64; y < viewH + 64; y += 64) {
        for (let x = -offX - 64; x < viewW + 64; x += 64) {
          this.undergroundGfx.fillRect(x + 8, y + 6, 22, 16);
          this.undergroundGfx.fillRect(x + 36, y + 34, 18, 20);
        }
      }

      if (layer.id === 'lava') {
        const pulse = 0.08 + Math.sin(this.time * 2.5) * 0.04;
        this.undergroundGfx.fillStyle(0xff4526, pulse);
        this.undergroundGfx.fillRect(0, viewH - 120, viewW, 120);
      }
    }

    // 경보탑 붉은 깜빡임
    const blinkOn = Math.floor(this.time * (2 + dangerRatio * 6)) % 2 === 0;
    if (blinkOn && groundScreenY > -40) {
      const groundY = SURFACE_Y * TILE_SIZE;
      this.decorGfx.fillStyle(0xff2e4c);
      this.decorGfx.fillRect(256, groundY - 120, 8, 8);
    }
  }

  destroy(): void {
    this.skyGfx.destroy();
    this.undergroundGfx.destroy();
    this.decorGfx.destroy();
  }
}
