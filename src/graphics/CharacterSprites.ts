import { HELMET_DEFS, PICKAXE_DEFS } from '../data/equipment';
import type { ItemId } from '../types';

// 귀여운 2등신 오리지널 픽셀아트 캐릭터, 헬멧 오버레이, 곡괭이/드릴 스프라이트 생성

const P = 2; // 16×16 논리 도트 → 32×32

function px(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(ox + x * P, oy + y * P, w * P, h * P);
}

/**
 * 프레임 인덱스:
 * 0: 대기 1
 * 1: 대기 2 (호흡)
 * 2: 대기 (눈 깜빡임)
 * 3: 걷기 1
 * 4: 걷기 2
 * 5: 걷기 3
 * 6: 걷기 4
 * 7: 점프
 * 8: 낙하
 * 9: 피격
 * 10: 아래 방향 채굴 (웅크림)
 * 11: 위 방향 채굴 (올려다봄)
 * 12: 착지 (스쿼시)
 * 13: 공명 발동 (청록 광채)
 * 14: 아이템 획득/환호
 * 15: 사망 (쓰러짐)
 */
function drawPlayerFrame(ctx: CanvasRenderingContext2D, ox: number, frame: number): void {
  const breathe = frame === 1 ? 1 : 0;
  const blink = frame === 2;
  const isHurt = frame === 9;
  const isJump = frame === 7;
  const isFall = frame === 8;
  const isMineDown = frame === 10;
  const isMineUp = frame === 11;
  const isLand = frame === 12;
  const isResonance = frame === 13;
  const isCelebrate = frame === 14;
  const isDead = frame === 15;

  // 사망 프레임은 전용 옆으로 쓰러진 포즈
  if (isDead) {
    // 배낭 & 다리
    px(ctx, ox, 0, 1, 11, 3, 4, '#6b472b');
    px(ctx, ox, 0, 3, 12, 4, 2, '#2d4666');
    px(ctx, ox, 0, 1, 12, 2, 2, '#3b2c20');
    // 몸통
    px(ctx, ox, 0, 6, 11, 5, 4, '#2d5380');
    px(ctx, ox, 0, 7, 11, 3, 2, '#e6e0cf');
    // 옆으로 누운 머리
    px(ctx, ox, 0, 9, 8, 6, 7, '#221814');
    px(ctx, ox, 0, 10, 9, 4, 5, '#e8be9e');
    px(ctx, ox, 0, 12, 8, 3, 7, '#3d281c');
    // X 눈
    px(ctx, ox, 0, 10, 10, 1, 1, '#221814');
    px(ctx, ox, 0, 11, 11, 1, 1, '#221814');
    px(ctx, ox, 0, 10, 12, 1, 1, '#221814');
    px(ctx, ox, 0, 11, 10, 1, 1, '#221814');
    return;
  }

  let leftLegX = 5;
  let rightLegX = 9;
  let leftLegY = 13;
  let rightLegY = 13;
  let armSwing = 0;

  if (frame === 3) {
    leftLegX = 4;
    rightLegX = 10;
    leftLegY = 12;
    armSwing = -1;
  } else if (frame === 4) {
    leftLegX = 6;
    rightLegX = 8;
  } else if (frame === 5) {
    leftLegX = 10;
    rightLegX = 4;
    rightLegY = 12;
    armSwing = 1;
  } else if (frame === 6) {
    leftLegX = 6;
    rightLegX = 8;
  } else if (isJump) {
    leftLegY = 12;
    rightLegY = 11;
    armSwing = -2;
  } else if (isFall) {
    leftLegY = 13;
    rightLegY = 12;
    armSwing = -1;
  } else if (isMineDown || isResonance) {
    leftLegX = 4;
    rightLegX = 10;
    leftLegY = 13;
    rightLegY = 13;
    armSwing = 2;
  } else if (isMineUp) {
    armSwing = -3;
  } else if (isLand) {
    leftLegX = 4;
    rightLegX = 10;
    leftLegY = 13;
    rightLegY = 13;
    armSwing = 1;
  } else if (isCelebrate) {
    leftLegY = 12;
    rightLegY = 12;
    armSwing = -3;
  }

  const crouch = isMineDown || isLand || isResonance ? 2 : isMineUp ? -1 : 0;
  const headY = Math.max(0, 1 + breathe + crouch);
  const bodyY = 8 + breathe + Math.max(0, crouch - (isLand ? 1 : 0));

  // 공명 포즈 청록 에너지 아우라
  if (isResonance) {
    px(ctx, ox, 0, 2, 13, 12, 2, '#38bdf8');
    px(ctx, ox, 0, 4, 12, 8, 1, '#cffafe');
  }

  // 배낭 (등 뒤)
  px(ctx, ox, 0, 2, bodyY, 3, 5, '#6b472b');
  px(ctx, ox, 0, 3, bodyY + 1, 2, 3, '#8f6038');
  px(ctx, ox, 0, 2, bodyY + 2, 1, 1, '#e6b43c'); // 버클

  // 다리 / 작업화
  px(ctx, ox, 0, leftLegX, leftLegY, 2, 2, '#2d4666');
  px(ctx, ox, 0, leftLegX, leftLegY + 2, 3, 1, '#3b2c20');
  px(ctx, ox, 0, rightLegX, rightLegY, 2, 2, '#2d4666');
  px(ctx, ox, 0, rightLegX, rightLegY + 2, 3, 1, '#3b2c20');

  // 몸통 (작업복 멜빵바지 + 크림색 셔츠)
  const bodyH = isLand ? 4 : 5;
  px(ctx, ox, 0, 5, bodyY, 6, bodyH, isHurt ? '#ff6b6b' : '#e6e0cf');
  px(ctx, ox, 0, 5, bodyY + 2, 6, bodyH - 2, '#2d5380');
  px(ctx, ox, 0, 5, bodyY, 2, 3, '#3b6ca3');
  px(ctx, ox, 0, 9, bodyY, 2, 3, '#3b6ca3');
  px(ctx, ox, 0, 5, bodyY + 1, 1, 1, '#ffd66b'); // 단추
  px(ctx, ox, 0, 10, bodyY + 1, 1, 1, '#ffd66b');

  // 외곽선 (머리)
  px(ctx, ox, 0, 4, headY, 8, 7, '#221814');
  // 얼굴 피부
  px(ctx, ox, 0, 5, headY + 2, 6, 4, isHurt ? '#ff9999' : '#f5cba7');
  // 볼 터치
  if (!isHurt) {
    px(ctx, ox, 0, 5, headY + 5, 1, 1, '#eb988a');
    px(ctx, ox, 0, 10, headY + 5, 1, 1, '#eb988a');
  }
  // 헝클어진 머리칼
  px(ctx, ox, 0, 4, headY, 8, 2, '#3d281c');
  px(ctx, ox, 0, 3, headY + 1, 2, 2, '#3d281c');
  px(ctx, ox, 0, 11, headY + 1, 1, 2, '#3d281c');
  px(ctx, ox, 0, 5, headY + 1, 2, 1, '#5c3c2a'); // 하이라이트
  px(ctx, ox, 0, 6, headY - 1 >= 0 ? headY - 1 : 0, 2, 1, '#3d281c'); // 삐침 머리

  // 눈 (귀여운 2등신)
  if (blink) {
    px(ctx, ox, 0, 6, headY + 4, 2, 1, '#221814');
    px(ctx, ox, 0, 9, headY + 4, 2, 1, '#221814');
  } else if (isHurt) {
    px(ctx, ox, 0, 6, headY + 3, 2, 1, '#221814');
    px(ctx, ox, 0, 7, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 9, headY + 3, 2, 1, '#221814');
    px(ctx, ox, 0, 9, headY + 4, 1, 1, '#221814');
  } else if (isCelebrate) {
    // 기쁜 웃는 눈 (^ ^)
    px(ctx, ox, 0, 6, headY + 3, 1, 1, '#221814');
    px(ctx, ox, 0, 5, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 7, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 9, headY + 3, 1, 1, '#221814');
    px(ctx, ox, 0, 8, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 10, headY + 4, 1, 1, '#221814');
    // 양손 만세!
    px(ctx, ox, 0, 3, bodyY - 3, 2, 4, '#e6e0cf');
    px(ctx, ox, 0, 3, bodyY - 4, 2, 1, '#f5cba7');
    px(ctx, ox, 0, 11, bodyY - 3, 2, 4, '#e6e0cf');
    px(ctx, ox, 0, 11, bodyY - 4, 2, 1, '#f5cba7');
  } else if (isMineUp) {
    // 위로 향한 시선
    px(ctx, ox, 0, 6, headY + 2, 1, 2, '#1e1918');
    px(ctx, ox, 0, 9, headY + 2, 1, 2, '#1e1918');
    px(ctx, ox, 0, 6, headY + 2, 1, 1, '#ffffff');
    px(ctx, ox, 0, 9, headY + 2, 1, 1, '#ffffff');
  } else if (isMineDown) {
    // 아래로 향한 집중 시선
    px(ctx, ox, 0, 6, headY + 4, 1, 2, '#1e1918');
    px(ctx, ox, 0, 9, headY + 4, 1, 2, '#1e1918');
    px(ctx, ox, 0, 6, headY + 4, 1, 1, '#ffffff');
    px(ctx, ox, 0, 9, headY + 4, 1, 1, '#ffffff');
  } else {
    px(ctx, ox, 0, 6, headY + 3, 1, 2, '#1e1918');
    px(ctx, ox, 0, 9, headY + 3, 1, 2, '#1e1918');
    px(ctx, ox, 0, 6, headY + 3, 1, 1, '#ffffff'); // 눈 반짝임
    px(ctx, ox, 0, 9, headY + 3, 1, 1, '#ffffff');
  }

  // 앞쪽 팔 (환호 프레임은 위에서 양손 만세를 이미 그림)
  if (!isCelebrate) {
    const ay = Math.max(2, Math.min(12, bodyY + 1 + armSwing));
    px(ctx, ox, 0, 10, ay, 2, 3, '#d9cfc0');
    px(ctx, ox, 0, 10, ay + 2, 2, 1, '#f5cba7');
  }
}

function colorToHex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

function drawHelmetSprite(ctx: CanvasRenderingContext2D, helmetId: ItemId): void {
  const def = HELMET_DEFS[helmetId];
  if (!def || def.tier === 0) return;

  const hat = colorToHex(def.hatColor);
  const band = colorToHex(def.bandColor);
  const lamp = colorToHex(def.lightColor);

  // 모자 돔
  px(ctx, 0, 0, 4, 1, 8, 3, hat);
  px(ctx, 0, 0, 5, 0, 6, 1, hat);
  // 하이라이트
  px(ctx, 0, 0, 5, 1, 3, 1, 'rgba(255,255,255,0.45)');
  // 챙
  px(ctx, 0, 0, 3, 3, 10, 1, band);
  // 중앙 헤드램프
  px(ctx, 0, 0, 9, 1, 3, 2, '#222a36');
  px(ctx, 0, 0, 10, 1, 2, 2, lamp);

  // 티어별 추가 디테일
  if (def.tier >= 3) {
    // 측면 보호대
    px(ctx, 0, 0, 3, 2, 1, 2, band);
  }
  if (def.tier === 5) {
    // 고대의 눈 — 중앙 신비한 청록 눈 문양
    px(ctx, 0, 0, 7, 0, 2, 2, '#ffd66b');
    px(ctx, 0, 0, 10, 1, 2, 2, '#7ef9ff');
  }
}

function drawPickaxeSprite(ctx: CanvasRenderingContext2D, pickId: ItemId): void {
  const def = PICKAXE_DEFS[pickId];
  if (!def) return;
  const head = colorToHex(def.color);
  const handle = colorToHex(def.accentColor);

  if (def.isDrill) {
    // 드릴 형태
    px(ctx, 0, 0, 3, 6, 5, 4, handle);
    px(ctx, 0, 0, 4, 7, 3, 2, '#1e293b');
    px(ctx, 0, 0, 8, 5, 3, 6, head);
    px(ctx, 0, 0, 11, 6, 2, 4, head);
    px(ctx, 0, 0, 13, 7, 2, 2, '#fffbe0');
    px(ctx, 0, 0, 9, 5, 1, 6, 'rgba(0,0,0,0.28)');
    px(ctx, 0, 0, 11, 6, 1, 4, 'rgba(0,0,0,0.28)');
    return;
  }

  // 곡괭이 형태 (오른쪽 위 방향 조준 기본값)
  px(ctx, 0, 0, 2, 12, 2, 2, handle);
  px(ctx, 0, 0, 4, 10, 2, 2, handle);
  px(ctx, 0, 0, 6, 8, 2, 2, handle);
  px(ctx, 0, 0, 8, 6, 2, 2, handle);
  // 곡괭이 날
  px(ctx, 0, 0, 6, 2, 6, 2, head);
  px(ctx, 0, 0, 10, 4, 2, 2, head);
  px(ctx, 0, 0, 12, 6, 2, 3, head);
  px(ctx, 0, 0, 8, 2, 3, 1, 'rgba(255,255,255,0.55)');
  px(ctx, 0, 0, 13, 8, 1, 1, 'rgba(255,255,255,0.75)');
}

/** 캐릭터/헬멧/곡괭이 텍스처 및 애니메이션 등록 */
export function generateCharacterTextures(scene: Phaser.Scene): void {
  const frameCount = 16;
  const c = document.createElement('canvas');
  c.width = 32 * frameCount;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < frameCount; i++) {
    drawPlayerFrame(ctx, i * 32, i);
  }

  const tex = scene.textures.addCanvas('player_sheet', c)!;
  for (let i = 0; i < frameCount; i++) {
    tex.add(i, 0, i * 32, 0, 32, 32);
  }

  // 애니메이션 등록 (중복 방지)
  if (!scene.anims.exists('player_idle')) {
    scene.anims.create({
      key: 'player_idle',
      frames: [
        { key: 'player_sheet', frame: 0, duration: 550 },
        { key: 'player_sheet', frame: 1, duration: 450 },
        { key: 'player_sheet', frame: 0, duration: 550 },
        { key: 'player_sheet', frame: 2, duration: 140 },
      ],
      repeat: -1,
    });
    scene.anims.create({
      key: 'player_walk',
      frames: [
        { key: 'player_sheet', frame: 3 },
        { key: 'player_sheet', frame: 4 },
        { key: 'player_sheet', frame: 5 },
        { key: 'player_sheet', frame: 6 },
      ],
      frameRate: 10,
      repeat: -1,
    });
    scene.anims.create({
      key: 'player_jump',
      frames: [{ key: 'player_sheet', frame: 7 }],
      frameRate: 6,
    });
    scene.anims.create({
      key: 'player_fall',
      frames: [{ key: 'player_sheet', frame: 8 }],
      frameRate: 6,
    });
    scene.anims.create({
      key: 'player_hurt',
      frames: [{ key: 'player_sheet', frame: 9 }],
      frameRate: 6,
    });
    scene.anims.create({
      key: 'player_mine_down',
      frames: [{ key: 'player_sheet', frame: 10 }],
      frameRate: 6,
    });
    scene.anims.create({
      key: 'player_mine_up',
      frames: [{ key: 'player_sheet', frame: 11 }],
      frameRate: 6,
    });
    scene.anims.create({
      key: 'player_land',
      frames: [{ key: 'player_sheet', frame: 12 }],
      frameRate: 6,
    });
    scene.anims.create({
      key: 'player_resonance',
      frames: [{ key: 'player_sheet', frame: 13 }],
      frameRate: 6,
    });
    scene.anims.create({
      key: 'player_celebrate',
      frames: [{ key: 'player_sheet', frame: 14 }],
      frameRate: 6,
    });
    scene.anims.create({
      key: 'player_dead',
      frames: [{ key: 'player_sheet', frame: 15 }],
      frameRate: 6,
    });
  }

  // 헬멧 오버레이 텍스처
  for (const helmetId of Object.keys(HELMET_DEFS) as ItemId[]) {
    const hc = document.createElement('canvas');
    hc.width = 32;
    hc.height = 32;
    const hctx = hc.getContext('2d')!;
    hctx.imageSmoothingEnabled = false;
    drawHelmetSprite(hctx, helmetId);
    scene.textures.addCanvas(`helmet_${helmetId}`, hc);
  }

  // 곡괭이/드릴 텍스처
  for (const pickId of Object.keys(PICKAXE_DEFS) as ItemId[]) {
    const pc = document.createElement('canvas');
    pc.width = 32;
    pc.height = 32;
    const pctx = pc.getContext('2d')!;
    pctx.imageSmoothingEnabled = false;
    drawPickaxeSprite(pctx, pickId);
    scene.textures.addCanvas(`tool_${pickId}`, pc);
  }
}
