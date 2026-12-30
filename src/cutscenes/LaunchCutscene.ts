import { GAME_HEIGHT, GAME_WIDTH, PIXEL_FONT } from '../config';

// 10:00 발사 인트로 컷신 — 실제 움직이는 픽셀아트 애니메이션
// 가상의 발사 시설, 상승하는 미사일과 화염, 재난 방송, 곡괭이를 집어 드는 주인공

export class LaunchCutscene {
  private container: Phaser.GameObjects.Container;
  private gfx: Phaser.GameObjects.Graphics;
  private msgText: Phaser.GameObjects.Text;
  private elapsed = 0;
  private readonly duration = 9.0;
  private lastMsgIdx = -1;
  private flames: { x: number; y: number; vx: number; vy: number; life: number; col: number }[] = [];

  private readonly messages = [
    '긴급 재난 문자입니다.',
    '북령인민공화국에서 발사한 미사일이 접근 중입니다.',
    '예상 도달 시간은 약 10분입니다.',
    '시민 여러분께서는 즉시 지하로 대피하십시오.',
    '...주변에 대피소가 없다. 마당의 곡괭이를 들었다!',
  ];

  constructor(scene: Phaser.Scene) {
    this.gfx = scene.add.graphics();
    this.msgText = scene.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 86, '', {
        fontFamily: PIXEL_FONT,
        fontSize: '18px',
        color: '#fff4d6',
        align: 'center',
      })
      .setOrigin(0.5);

    const subHeader = scene.add
      .text(44, GAME_HEIGHT - 122, '● 긴급 재난 방송 [NBS-1]', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#ff456a',
      })
      .setOrigin(0, 0.5);

    const skipHint = scene.add
      .text(GAME_WIDTH - 24, 24, '[ENTER / ESC] 건너뛰기', {
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        color: '#cbd5e1',
        backgroundColor: 'rgba(0,0,0,0.6)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(1, 0);

    this.container = scene.add.container(0, 0, [this.gfx, subHeader, this.msgText, skipHint]);
  }

  update(dt: number): boolean {
    this.elapsed += dt;
    const t = this.elapsed;
    const g = this.gfx;
    g.clear();

    // 레터박스 배경
    g.fillStyle(0x0b101b);
    g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // 붉은 새벽/해 질 녘 하늘
    const skyCols = [0x141a2b, 0x241d30, 0x45222a, 0x7a342a, 0xaa4f2e];
    skyCols.forEach((c, i) => {
      g.fillStyle(c);
      g.fillRect(0, 56 + i * 56, GAME_WIDTH, 58);
    });

    // 별
    g.fillStyle(0xfff4d6, 0.6);
    for (let i = 0; i < 24; i++) {
      const sx = (i * 97 + 17) % GAME_WIDTH;
      const sy = 64 + ((i * 43) % 120);
      g.fillRect(sx, sy, 2, 2);
    }

    // 원경 산맥 & 가상의 발사 기지 실루엣
    g.fillStyle(0x16141e);
    g.fillRect(0, 320, GAME_WIDTH, 90);
    g.fillRect(140, 270, 180, 55);
    g.fillRect(620, 260, 220, 65);
    // 발사대 타워
    const siloX = 430;
    g.fillStyle(0x1f2633);
    g.fillRect(siloX - 65, 290, 130, 60);
    g.fillRect(siloX - 48, 220, 12, 75);
    g.fillRect(siloX + 36, 220, 12, 75);
    g.fillStyle(0x334155);
    g.fillRect(siloX - 48, 232, 96, 4);
    g.fillRect(siloX - 48, 258, 96, 4);

    // 점멸 경고등
    if (Math.floor(t * 6) % 2 === 0) {
      g.fillStyle(0xff2e4c);
      g.fillRect(siloX - 46, 214, 8, 8);
      g.fillRect(siloX + 38, 214, 8, 8);
    }

    // 미사일 발사 & 상승
    const launchProgress = Math.max(0, t - 1.1);
    const missileY = 290 - Math.pow(launchProgress, 1.85) * 42;
    const shakeX = launchProgress > 0 && launchProgress < 2.2 ? (Math.random() - 0.5) * 4 : 0;

    // 화염/연기 파티클 생성
    if (t > 0.8 && missileY > -80) {
      for (let i = 0; i < 4; i++) {
        this.flames.push({
          x: siloX + (Math.random() - 0.5) * 14,
          y: Math.min(325, missileY + 28),
          vx: (Math.random() - 0.5) * 70,
          vy: 40 + Math.random() * 90,
          life: 0.7 + Math.random() * 0.6,
          col: Math.random() < 0.4 ? 0xfff4b8 : Math.random() < 0.75 ? 0xff8c32 : 0x64748b,
        });
      }
    }

    for (let i = this.flames.length - 1; i >= 0; i--) {
      const p = this.flames[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.flames.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.fillStyle(p.col, Math.min(1, p.life * 1.4));
      const sz = 6 + (1 - p.life) * 8;
      g.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
    }

    // 미사일 본체
    if (missileY > -120) {
      const mx = siloX + shakeX;
      g.fillStyle(0xe2e8f0);
      g.fillRect(mx - 8, missileY - 26, 16, 52);
      g.fillStyle(0xff456a);
      g.fillRect(mx - 6, missileY - 38, 12, 12);
      g.fillRect(mx - 4, missileY - 46, 8, 8);
      g.fillRect(mx - 8, missileY - 6, 16, 6);
      g.fillStyle(0x64748b);
      g.fillRect(mx - 14, missileY + 14, 6, 12);
      g.fillRect(mx + 8, missileY + 14, 6, 12);
      if (launchProgress > 0) {
        g.fillStyle(0xffd66b);
        g.fillRect(mx - 6, missileY + 26, 12, 18 + Math.random() * 14);
        g.fillStyle(0xff4526);
        g.fillRect(mx - 4, missileY + 26, 8, 28 + Math.random() * 16);
      }
    }

    // 하단 긴급 방송 패널
    g.fillStyle(0x090c14);
    g.fillRect(0, GAME_HEIGHT - 146, GAME_WIDTH, 146);
    g.fillStyle(0xff456a);
    g.fillRect(0, GAME_HEIGHT - 146, GAME_WIDTH, 3);
    g.fillStyle(0x1f2937);
    g.fillRect(28, GAME_HEIGHT - 134, GAME_WIDTH - 56, 84);
    g.lineStyle(2, 0x475569);
    g.strokeRect(28, GAME_HEIGHT - 134, GAME_WIDTH - 56, 84);

    // 상단 시네마틱 레터박스
    g.fillStyle(0x090c14);
    g.fillRect(0, 0, GAME_WIDTH, 56);

    // 메시지 전환
    const idx = Math.min(this.messages.length - 1, Math.floor((t / this.duration) * this.messages.length));
    if (idx !== this.lastMsgIdx) {
      this.lastMsgIdx = idx;
      this.msgText.setText(this.messages[idx]);
    }

    return t >= this.duration;
  }

  destroy(): void {
    this.container.destroy();
  }
}
