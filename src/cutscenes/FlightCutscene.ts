import type { CutsceneMilestoneId } from '../types';

// 08:00 상승 / 06:00 고고도 비행 / 04:00 도시 접근 인게임 미니 컷신 렌더러
// 메인 플레이를 차단하지 않는 상단 CRT 패널 내부에 실시간 애니메이션 렌더링

export function drawFlightCutscene(
  g: Phaser.GameObjects.Graphics,
  id: CutsceneMilestoneId,
  ox: number,
  oy: number,
  w: number,
  h: number,
  t: number
): void {
  g.save();
  if (id === 'ascent') {
    // 구름을 뚫고 올라가는 미사일
    g.fillStyle(0x284e7a);
    g.fillRect(ox, oy, w, h);
    g.fillStyle(0x5281b5);
    g.fillRect(ox, oy + h * 0.45, w, h * 0.55);

    // 아래로 내려가는 구름들
    g.fillStyle(0xf1f5f9, 0.85);
    for (let i = 0; i < 6; i++) {
      const cx = ox + ((i * 68) % w);
      const cy = oy + ((t * 58 + i * 28) % (h + 24)) - 12;
      g.fillRect(cx, cy, 42, 10);
      g.fillRect(cx + 8, cy - 5, 24, 6);
    }

    // 미사일 중앙 상승
    const mx = ox + w / 2;
    const my = oy + h * 0.5 + Math.sin(t * 14) * 1.5;
    g.fillStyle(0xff8c32);
    g.fillRect(mx - 4, my + 12, 8, 12 + Math.random() * 8);
    g.fillStyle(0xfff4b8);
    g.fillRect(mx - 2, my + 12, 4, 8);
    g.fillStyle(0xe2e8f0);
    g.fillRect(mx - 5, my - 10, 10, 22);
    g.fillStyle(0xff456a);
    g.fillRect(mx - 3, my - 16, 6, 6);
  } else if (id === 'flight') {
    // 어두운 우주와 지구의 곡면
    g.fillStyle(0x050914);
    g.fillRect(ox, oy, w, h);
    // 별
    g.fillStyle(0xffffff, 0.7);
    for (let i = 0; i < 16; i++) {
      g.fillRect(ox + ((i * 47) % w), oy + ((i * 23) % (h - 24)), 2, 2);
    }
    // 지구 곡면
    g.fillStyle(0x1d4ed8);
    g.fillEllipse(ox + w / 2, oy + h + 46, w * 1.4, 128);
    g.fillStyle(0x38bdf8, 0.45);
    g.fillEllipse(ox + w / 2, oy + h + 44, w * 1.42, 124);
    g.fillStyle(0x15803d, 0.65);
    g.fillRect(ox + w * 0.35, oy + h - 18, 42, 10);
    g.fillRect(ox + w * 0.6, oy + h - 14, 34, 8);

    // 궤적 & 이동하는 미사일
    const p = Math.min(1, t / 5.0);
    const mx = ox + 30 + p * (w - 60);
    const my = oy + 26 - Math.sin(p * Math.PI) * 10;
    g.fillStyle(0xff8c32, 0.6);
    g.fillRect(ox + 26, my + 2, mx - (ox + 26), 2);
    g.fillStyle(0xe2e8f0);
    g.fillRect(mx - 6, my - 2, 12, 6);
    g.fillStyle(0xff456a);
    g.fillRect(mx + 6, my - 1, 4, 4);
  } else {
    // 04:00 approach: 먹구름 아래 텅 빈 도시 거리 + 점멸 신호등
    g.fillStyle(0x1e222e);
    g.fillRect(ox, oy, w, h);
    // 먹구름
    g.fillStyle(0x11131a);
    for (let i = 0; i < 6; i++) {
      const cx = ox + ((i * 58 + t * 14) % (w + 40)) - 20;
      g.fillRect(cx, oy + 4, 52, 16);
    }
    // 빌딩 실루엣
    g.fillStyle(0x12161f);
    for (let i = 0; i < 8; i++) {
      const bh = 28 + ((i * 19) % 28);
      g.fillRect(ox + i * 38, oy + h - 22 - bh, 30, bh);
    }
    // 도로
    g.fillStyle(0x272c38);
    g.fillRect(ox, oy + h - 22, w, 22);
    g.fillStyle(0x94a3b8);
    for (let x = 0; x < w; x += 28) {
      g.fillRect(ox + x, oy + h - 11, 12, 2);
    }
    // 버려진 차량
    g.fillStyle(0x9ca3af);
    g.fillRect(ox + 82, oy + h - 20, 26, 9);
    g.fillStyle(0x334155);
    g.fillRect(ox + 86, oy + h - 24, 16, 5);
    // 점멸 신호등
    g.fillStyle(0x475569);
    g.fillRect(ox + w - 58, oy + h - 52, 4, 32);
    g.fillStyle(0x111827);
    g.fillRect(ox + w - 62, oy + h - 56, 12, 16);
    if (Math.floor(t * 4) % 2 === 0) {
      g.fillStyle(0xff456a);
      g.fillRect(ox + w - 58, oy + h - 53, 4, 4);
    } else {
      g.fillStyle(0xffd66b);
      g.fillRect(ox + w - 58, oy + h - 48, 4, 4);
    }
  }
  g.restore();
}
