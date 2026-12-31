import { MAX_DEPTH, PIXEL_FONT, TARGET_DEPTH } from '../config';
import { LAYER_DEFS } from '../data/layers';
import type { ActMode } from '../types';

// 화면 우측 세로형 깊이 표시기 (Act 1: 0~1,000m / Act 2 지구핵: 0~2,000m)

const LAYER_COLORS: Record<string, number> = {
  intro: 0x62ba4a,
  easy: 0x8d6e63,
  mole_zone: 0x7b8391,
  canyon: 0x38bdf8,
  hard_mine: 0xc084fc,
  lava: 0xff5a26,
  abyss_rush: 0xff1f44,
  mantle: 0xb91c1c,
  outer_core: 0xf97316,
  earth_core: 0xfacc15,
};

export class DepthMeter {
  readonly container: Phaser.GameObjects.Container;
  private trackGfx: Phaser.GameObjects.Graphics;
  private topLbl: Phaser.GameObjects.Text;
  private botLbl: Phaser.GameObjects.Text;
  private marker: Phaser.GameObjects.Graphics;
  private markerText: Phaser.GameObjects.Text;
  private x = 0;
  private y = 104;
  private h = 344;
  private maxDepthScale = TARGET_DEPTH;

  constructor(scene: Phaser.Scene) {
    this.trackGfx = scene.add.graphics();
    this.topLbl = scene.add
      .text(0, 0, '0m', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    this.botLbl = scene.add
      .text(0, 0, '1000m', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#4fd1c5',
      })
      .setOrigin(0.5);

    this.marker = scene.add.graphics();
    this.markerText = scene.add
      .text(0, 0, '0m', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#ffd66b',
        backgroundColor: 'rgba(8,12,18,0.8)',
        padding: { x: 3, y: 1 },
      })
      .setOrigin(1, 0.5);

    this.container = scene.add.container(0, 0, [
      this.trackGfx,
      this.topLbl,
      this.botLbl,
      this.marker,
      this.markerText,
    ]);

    this.resize(scene.scale.width, scene.scale.height);
  }

  resize(viewW: number, viewH: number, mobilePadActive = false): void {
    const isPortrait = viewW < 720;
    this.x = viewW - 24;
    if (isPortrait) {
      this.y = 160;
      this.h = Math.max(180, viewH - 540);
    } else if (mobilePadActive) {
      // 가로 모바일 패드 활성 시 우하단 글래스 액션 아크 위에서 종료
      this.y = 92;
      this.h = Math.max(110, viewH - 328);
    } else {
      this.y = 104;
      this.h = Math.max(140, viewH - 196);
    }

    this.drawTrack();
    this.topLbl.setPosition(this.x + 6, this.y - 12);
    this.botLbl.setPosition(this.x + 4, this.y + this.h + 12);
  }

  private drawTrack(): void {
    const g = this.trackGfx;
    g.clear();
    g.fillStyle(0x0c111a, 0.8);
    g.fillRect(this.x - 4, this.y - 4, 20, this.h + 8);
    g.lineStyle(2, 0x3b4961);
    g.strokeRect(this.x - 4, this.y - 4, 20, this.h + 8);

    // 지층별 색상 막대
    for (const layer of LAYER_DEFS) {
      const y1 = this.y + (Math.min(layer.minDepth, this.maxDepthScale) / this.maxDepthScale) * this.h;
      const y2 = this.y + (Math.min(layer.maxDepth, this.maxDepthScale) / this.maxDepthScale) * this.h;
      if (y2 <= y1) continue;
      g.fillStyle(LAYER_COLORS[layer.id] ?? 0x64748b, 0.72);
      g.fillRect(this.x, y1, 12, Math.max(2, y2 - y1));
    }
    this.botLbl.setText(`${this.maxDepthScale}m`);
  }

  update(depth: number, actMode: ActMode = 'descent'): void {
    const desiredScale = actMode === 'core_rush' ? MAX_DEPTH : TARGET_DEPTH;
    if (desiredScale !== this.maxDepthScale) {
      this.maxDepthScale = desiredScale;
      this.drawTrack();
    }
    const ratio = Math.max(0, Math.min(1, depth / this.maxDepthScale));
    const py = Math.round(this.y + ratio * this.h);
    this.marker.clear();
    this.marker.fillStyle(0xffd66b);
    this.marker.fillRect(this.x - 3, py - 2, 18, 4);
    this.markerText.setPosition(this.x - 8, py);
    this.markerText.setText(`${depth}m`);
  }
}
