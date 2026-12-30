import type { CutsceneMilestoneId } from '../types';

// 02:00 하강 / 01:00 최종 경보 / 00:30 통신 두절 / 00:10 최후의 순간 미니 컷신

export function drawDescentCutscene(
  g: Phaser.GameObjects.Graphics,
  id: CutsceneMilestoneId,
  ox: number,
  oy: number,
  w: number,
  h: number,
  t: number
): void {
  if (id === 'descent') {
    // 지상을 향해 불타며 떨어지는 미사일
    g.fillStyle(0x331216);
    g.fillRect(ox, oy, w, h);
    g.fillStyle(0x631e1b);
    g.fillRect(ox, oy + h * 0.55, w, h * 0.45);
    const p = Math.min(1, t / 5.2);
    const mx = ox + 40 + p * (w - 80);
    const my = oy + 10 + p * (h - 32);
    // 긴 붉은 화염 꼬리
    g.fillStyle(0xff4526, 0.75);
    g.fillRect(mx - 42, my - 22, 40, 8);
    g.fillStyle(0xffd66b, 0.9);
    g.fillRect(mx - 20, my - 10, 20, 4);
    g.fillStyle(0xe2e8f0);
    g.fillRect(mx - 4, my - 4, 12, 7);
    g.fillStyle(0xff456a);
    g.fillRect(mx + 6, my - 2, 5, 4);
  } else if (id === 'final_alert') {
    // 노이즈 + 붉은 경고등
    g.fillStyle(0x1f080d);
    g.fillRect(ox, oy, w, h);
    const strobe = Math.floor(t * 8) % 2 === 0;
    if (strobe) {
      g.fillStyle(0xff2e4c, 0.25);
      g.fillRect(ox, oy, w, h);
    }
    // 스캔 노이즈 바
    for (let i = 0; i < 18; i++) {
      g.fillStyle(0xffffff, 0.14);
      g.fillRect(ox + Math.random() * w, oy + Math.random() * h, 18 + Math.random() * 24, 2);
    }
    // 경고 삼각형
    g.fillStyle(strobe ? 0xff456a : 0xffd66b);
    g.fillTriangle(ox + w / 2, oy + 16, ox + w / 2 - 22, oy + h - 18, ox + w / 2 + 22, oy + h - 18);
    g.fillStyle(0x1f080d);
    g.fillRect(ox + w / 2 - 2, oy + 30, 4, 14);
    g.fillRect(ox + w / 2 - 2, oy + 48, 4, 4);
  } else if (id === 'signal_lost') {
    // TV 신호 두절 스태틱
    g.fillStyle(0x0b0d12);
    g.fillRect(ox, oy, w, h);
    for (let i = 0; i < 55; i++) {
      const shade = Math.random() > 0.5 ? 0x94a3b8 : 0x334155;
      g.fillStyle(shade, Math.random() * 0.65);
      g.fillRect(ox + Math.random() * (w - 8), oy + Math.random() * (h - 4), 4 + Math.random() * 14, 3);
    }
  } else {
    // 00:10 최후의 순간 — 도시 바로 위까지 접근
    g.fillStyle(0x2e080d);
    g.fillRect(ox, oy, w, h);
    // 도시 실루엣
    g.fillStyle(0x0d090c);
    for (let i = 0; i < 8; i++) {
      g.fillRect(ox + i * 38, oy + h - 22 - ((i * 15) % 18), 32, 40);
    }
    // 급강하 미사일
    const p = Math.min(1, t / 9.5);
    const mx = ox + w / 2;
    const my = oy + 6 + p * (h - 30);
    g.fillStyle(0xffd66b);
    g.fillRect(mx - 4, my - 18, 8, 18);
    g.fillStyle(0xffffff);
    g.fillRect(mx - 5, my, 10, 12);
    g.fillStyle(0xff456a);
    g.fillRect(mx - 3, my + 12, 6, 5);
  }
}
