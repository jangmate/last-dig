import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT, TARGET_DEPTH } from '../config';
import { LAYER_DEFS } from '../data/layers';

// 화면 우측 세로형 깊이 표시기 (0 ~ 1,000m 지층 색상 반영)

const LAYER_COLORS: Record<string, number> = {
  living: 0x62ba4a,
  mine: 0x7b8391,
  ruin: 0xd4a948,
  deep_cave: 0x38bdf8,
  lava: 0xff5a26,
  forgotten: 0x4fd1c5,
};

export class DepthMeter {
  readonly container: Phaser.GameObjects.Container;
  private marker: Phaser.GameObjects.Graphics;
  private markerText: Phaser.GameObjects.Text;
  private readonly x = GAME_WIDTH - 24;
  private readonly y = 104;
  private readonly h = GAME_HEIGHT - 196;

  constructor(scene: Phaser.Scene) {
    const g = scene.add.graphics();
    g.fillStyle(0x0c111a, 0.88);
    g.fillRect(this.x - 4, this.y - 4, 20, this.h + 8);
    g.lineStyle(2, 0x3b4961);
    g.strokeRect(this.x - 4, this.y - 4, 20, this.h + 8);

    // 지층별 색상 막대
    for (const layer of LAYER_DEFS) {
      const y1 = this.y + (Math.min(layer.minDepth, TARGET_DEPTH) / TARGET_DEPTH) * this.h;
      const y2 = this.y + (Math.min(layer.maxDepth, TARGET_DEPTH) / TARGET_DEPTH) * this.h;
      if (y2 <= y1) continue;
      g.fillStyle(LAYER_COLORS[layer.id] ?? 0x64748b, 0.72);
      g.fillRect(this.x, y1, 12, Math.max(2, y2 - y1));
    }

    const topLbl = scene.add
      .text(this.x + 6, this.y - 12, '0m', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    const botLbl = scene.add
      .text(this.x + 4, this.y + this.h + 12, '1000m', {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: '#4fd1c5',
      })
      .setOrigin(0.5);

    this.marker = scene.add.graphics();
    this.markerText = scene.add
      .text(this.x - 12, this.y, '0m', {
        fontFamily: PIXEL_FONT,
        fontSize: '10px',
        color: '#ffd66b',
        backgroundColor: 'rgba(8,12,18,0.8)',
        padding: { x: 3, y: 1 },
      })
      .setOrigin(1, 0.5);

    this.container = scene.add.container(0, 0, [g, topLbl, botLbl, this.marker, this.markerText]);
  }

  update(depth: number): void {
    const ratio = Math.max(0, Math.min(1, depth / TARGET_DEPTH));
    const py = Math.round(this.y + ratio * this.h);
    this.marker.clear();
    this.marker.fillStyle(0xffd66b);
    this.marker.fillRect(this.x - 3, py - 2, 18, 4);
    this.markerText.setPosition(this.x - 8, py);
    this.markerText.setText(`${depth}m`);
  }
}
