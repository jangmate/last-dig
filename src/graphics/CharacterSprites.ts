import { HELMET_DEFS, PICKAXE_DEFS } from '../data/equipment';
import type { CharacterDef, CharacterId, ItemId } from '../types';

// 3종 선택 가능 생존자 캐릭터 + 헬멧 오버레이 + 곡괭이/드릴 + 지하 몬스터(두더지/박쥐/심층 괴물) 스프라이트 생성

export const CHARACTER_DEFS: Record<CharacterId, CharacterDef> = {
  young_man: {
    id: 'young_man',
    name: '민수',
    role: '젊은 남자',
    description: '퇴근길에 사이렌을 들은 평범한 회사원',
    accentColor: '#38bdf8',
  },
  redhead_woman: {
    id: 'redhead_woman',
    name: '유진',
    role: '붉은머리 여자',
    description: '주황빛 머리가 눈에 띄는 당찬 사진기자',
    accentColor: '#ff8c32',
  },
  bearded_man: {
    id: 'bearded_man',
    name: '철수',
    role: '수염난 아저씨',
    description: '오래된 작업복을 입은 뚝심 있는 정비공',
    accentColor: '#4ade80',
  },
};

export const CHARACTER_ORDER: CharacterId[] = ['young_man', 'redhead_woman', 'bearded_man'];

interface CharacterPalette {
  hair: string;
  hairHi: string;
  shirt: string;
  overalls: string;
  straps: string;
  skin: string;
  pants: string;
  beard?: string;
  longHair?: boolean;
  pack: string;
}

const CHAR_PALETTES: Record<CharacterId, CharacterPalette> = {
  young_man: {
    hair: '#3d281c',
    hairHi: '#5c3c2a',
    shirt: '#e6e0cf',
    overalls: '#2d5380',
    straps: '#3b6ca3',
    skin: '#f5cba7',
    pants: '#2d4666',
    pack: '#6b472b',
  },
  redhead_woman: {
    hair: '#e05a1e',
    hairHi: '#ff9642',
    shirt: '#f8f1e5',
    overalls: '#27676e',
    straps: '#368a91',
    skin: '#fbd8bc',
    pants: '#2a4152',
    longHair: true,
    pack: '#7c4338',
  },
  bearded_man: {
    hair: '#2b2420',
    hairHi: '#4a3d35',
    shirt: '#c9a66b',
    overalls: '#3d4f38',
    straps: '#526b4b',
    skin: '#e8bc96',
    pants: '#343c32',
    beard: '#2b2420',
    pack: '#59422f',
  },
};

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

function drawPlayerFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  frame: number,
  pal: CharacterPalette
): void {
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

  if (isDead) {
    px(ctx, ox, 0, 1, 11, 3, 4, pal.pack);
    px(ctx, ox, 0, 3, 12, 4, 2, pal.pants);
    px(ctx, ox, 0, 1, 12, 2, 2, '#3b2c20');
    px(ctx, ox, 0, 6, 11, 5, 4, pal.overalls);
    px(ctx, ox, 0, 7, 11, 3, 2, pal.shirt);
    px(ctx, ox, 0, 9, 8, 6, 7, '#221814');
    px(ctx, ox, 0, 10, 9, 4, 5, pal.skin);
    px(ctx, ox, 0, 12, 8, 3, 7, pal.hair);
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
    armSwing = 2;
  } else if (isMineUp) {
    armSwing = -3;
  } else if (isLand) {
    leftLegX = 4;
    rightLegX = 10;
    armSwing = 1;
  } else if (isCelebrate) {
    leftLegY = 12;
    rightLegY = 12;
    armSwing = -3;
  }

  const crouch = isMineDown || isLand || isResonance ? 2 : isMineUp ? -1 : 0;
  const headY = Math.max(0, 1 + breathe + crouch);
  const bodyY = 8 + breathe + Math.max(0, crouch - (isLand ? 1 : 0));

  // 긴 주황빛 붉은머리 (뒤쪽 머릿결)
  if (pal.longHair) {
    px(ctx, ox, 0, 3, headY + 3, 2, 5, pal.hair);
    px(ctx, ox, 0, 11, headY + 3, 2, 5, pal.hair);
    px(ctx, ox, 0, 3, headY + 5, 1, 2, pal.hairHi);
  }

  // 배낭
  px(ctx, ox, 0, 2, bodyY, 3, 5, pal.pack);
  px(ctx, ox, 0, 3, bodyY + 1, 2, 3, pal.hairHi);
  px(ctx, ox, 0, 2, bodyY + 2, 1, 1, '#e6b43c');

  // 다리 / 작업화
  px(ctx, ox, 0, leftLegX, leftLegY, 2, 2, pal.pants);
  px(ctx, ox, 0, leftLegX, leftLegY + 2, 3, 1, '#3b2c20');
  px(ctx, ox, 0, rightLegX, rightLegY, 2, 2, pal.pants);
  px(ctx, ox, 0, rightLegX, rightLegY + 2, 3, 1, '#3b2c20');

  // 몸통
  const bodyH = isLand ? 4 : 5;
  px(ctx, ox, 0, 5, bodyY, 6, bodyH, isHurt ? '#ff6b6b' : pal.shirt);
  px(ctx, ox, 0, 5, bodyY + 2, 6, bodyH - 2, pal.overalls);
  px(ctx, ox, 0, 5, bodyY, 2, 3, pal.straps);
  px(ctx, ox, 0, 9, bodyY, 2, 3, pal.straps);
  px(ctx, ox, 0, 5, bodyY + 1, 1, 1, '#ffd66b');
  px(ctx, ox, 0, 10, bodyY + 1, 1, 1, '#ffd66b');

  // 머리 외곽선
  px(ctx, ox, 0, 4, headY, 8, 7, '#221814');
  // 얼굴 피부
  px(ctx, ox, 0, 5, headY + 2, 6, 4, isHurt ? '#ff9999' : pal.skin);

  if (!isHurt && !pal.beard) {
    px(ctx, ox, 0, 5, headY + 5, 1, 1, '#eb988a');
    px(ctx, ox, 0, 10, headY + 5, 1, 1, '#eb988a');
  }

  // 머리카락
  px(ctx, ox, 0, 4, headY, 8, 2, pal.hair);
  px(ctx, ox, 0, 3, headY + 1, 2, 2, pal.hair);
  px(ctx, ox, 0, 11, headY + 1, 1, 2, pal.hair);
  px(ctx, ox, 0, 5, headY + 1, 2, 1, pal.hairHi);
  px(ctx, ox, 0, 6, headY - 1 >= 0 ? headY - 1 : 0, 2, 1, pal.hair);

  // 수염난 아저씨 풍성한 수염
  if (pal.beard) {
    px(ctx, ox, 0, 5, headY + 5, 6, 2, pal.beard);
    px(ctx, ox, 0, 6, headY + 6, 4, 2, pal.beard);
    px(ctx, ox, 0, 4, headY + 4, 1, 2, pal.beard);
    px(ctx, ox, 0, 11, headY + 4, 1, 2, pal.beard);
  }

  // 눈
  if (blink) {
    px(ctx, ox, 0, 6, headY + 4, 2, 1, '#221814');
    px(ctx, ox, 0, 9, headY + 4, 2, 1, '#221814');
  } else if (isHurt) {
    px(ctx, ox, 0, 6, headY + 3, 2, 1, '#221814');
    px(ctx, ox, 0, 7, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 9, headY + 3, 2, 1, '#221814');
    px(ctx, ox, 0, 9, headY + 4, 1, 1, '#221814');
  } else if (isCelebrate) {
    px(ctx, ox, 0, 6, headY + 3, 1, 1, '#221814');
    px(ctx, ox, 0, 5, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 7, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 9, headY + 3, 1, 1, '#221814');
    px(ctx, ox, 0, 8, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 10, headY + 4, 1, 1, '#221814');
    px(ctx, ox, 0, 3, bodyY - 3, 2, 4, pal.shirt);
    px(ctx, ox, 0, 3, bodyY - 4, 2, 1, pal.skin);
    px(ctx, ox, 0, 11, bodyY - 3, 2, 4, pal.shirt);
    px(ctx, ox, 0, 11, bodyY - 4, 2, 1, pal.skin);
  } else if (isMineUp) {
    px(ctx, ox, 0, 6, headY + 2, 1, 2, '#1e1918');
    px(ctx, ox, 0, 9, headY + 2, 1, 2, '#1e1918');
    px(ctx, ox, 0, 6, headY + 2, 1, 1, '#ffffff');
    px(ctx, ox, 0, 9, headY + 2, 1, 1, '#ffffff');
  } else if (isMineDown) {
    px(ctx, ox, 0, 6, headY + 4, 1, 2, '#1e1918');
    px(ctx, ox, 0, 9, headY + 4, 1, 2, '#1e1918');
    px(ctx, ox, 0, 6, headY + 4, 1, 1, '#ffffff');
    px(ctx, ox, 0, 9, headY + 4, 1, 1, '#ffffff');
  } else {
    px(ctx, ox, 0, 6, headY + 3, 1, 2, '#1e1918');
    px(ctx, ox, 0, 9, headY + 3, 1, 2, '#1e1918');
    px(ctx, ox, 0, 6, headY + 3, 1, 1, '#ffffff');
    px(ctx, ox, 0, 9, headY + 3, 1, 1, '#ffffff');
  }

  if (!isCelebrate) {
    const ay = Math.max(2, Math.min(12, bodyY + 1 + armSwing));
    px(ctx, ox, 0, 10, ay, 2, 3, pal.shirt);
    px(ctx, ox, 0, 10, ay + 2, 2, 1, pal.skin);
  }
}

function registerCharAnims(scene: Phaser.Scene, prefix: string, texKey: string): void {
  if (scene.anims.exists(`${prefix}_idle`)) return;
  scene.anims.create({
    key: `${prefix}_idle`,
    frames: [
      { key: texKey, frame: 0, duration: 550 },
      { key: texKey, frame: 1, duration: 450 },
      { key: texKey, frame: 0, duration: 550 },
      { key: texKey, frame: 2, duration: 140 },
    ],
    repeat: -1,
  });
  scene.anims.create({
    key: `${prefix}_walk`,
    frames: [
      { key: texKey, frame: 3 },
      { key: texKey, frame: 4 },
      { key: texKey, frame: 5 },
      { key: texKey, frame: 6 },
    ],
    frameRate: 10,
    repeat: -1,
  });
  scene.anims.create({ key: `${prefix}_jump`, frames: [{ key: texKey, frame: 7 }], frameRate: 6 });
  scene.anims.create({ key: `${prefix}_fall`, frames: [{ key: texKey, frame: 8 }], frameRate: 6 });
  scene.anims.create({ key: `${prefix}_hurt`, frames: [{ key: texKey, frame: 9 }], frameRate: 6 });
  scene.anims.create({ key: `${prefix}_mine_down`, frames: [{ key: texKey, frame: 10 }], frameRate: 6 });
  scene.anims.create({ key: `${prefix}_mine_up`, frames: [{ key: texKey, frame: 11 }], frameRate: 6 });
  scene.anims.create({ key: `${prefix}_land`, frames: [{ key: texKey, frame: 12 }], frameRate: 6 });
  scene.anims.create({ key: `${prefix}_resonance`, frames: [{ key: texKey, frame: 13 }], frameRate: 6 });
  scene.anims.create({ key: `${prefix}_celebrate`, frames: [{ key: texKey, frame: 14 }], frameRate: 6 });
  scene.anims.create({ key: `${prefix}_dead`, frames: [{ key: texKey, frame: 15 }], frameRate: 6 });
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

  px(ctx, 0, 0, 4, 1, 8, 3, hat);
  px(ctx, 0, 0, 5, 0, 6, 1, hat);
  px(ctx, 0, 0, 5, 1, 3, 1, 'rgba(255,255,255,0.45)');
  px(ctx, 0, 0, 3, 3, 10, 1, band);
  px(ctx, 0, 0, 9, 1, 3, 2, '#222a36');
  px(ctx, 0, 0, 10, 1, 2, 2, lamp);

  if (def.tier >= 3) {
    px(ctx, 0, 0, 3, 2, 1, 2, band);
  }
  if (def.tier === 5) {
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
    px(ctx, 0, 0, 3, 6, 5, 4, handle);
    px(ctx, 0, 0, 4, 7, 3, 2, '#1e293b');
    px(ctx, 0, 0, 8, 5, 3, 6, head);
    px(ctx, 0, 0, 11, 6, 2, 4, head);
    px(ctx, 0, 0, 13, 7, 2, 2, '#fffbe0');
    px(ctx, 0, 0, 9, 5, 1, 6, 'rgba(0,0,0,0.28)');
    px(ctx, 0, 0, 11, 6, 1, 4, 'rgba(0,0,0,0.28)');
    return;
  }

  px(ctx, 0, 0, 2, 12, 2, 2, handle);
  px(ctx, 0, 0, 4, 10, 2, 2, handle);
  px(ctx, 0, 0, 6, 8, 2, 2, handle);
  px(ctx, 0, 0, 8, 6, 2, 2, handle);
  px(ctx, 0, 0, 6, 2, 6, 2, head);
  px(ctx, 0, 0, 10, 4, 2, 2, head);
  px(ctx, 0, 0, 12, 6, 2, 3, head);
  px(ctx, 0, 0, 8, 2, 3, 1, 'rgba(255,255,255,0.55)');
  px(ctx, 0, 0, 13, 8, 1, 1, 'rgba(255,255,255,0.75)');
}

function generateMonsterTextures(scene: Phaser.Scene): void {
  // 1) 두더지 (2프레임, 귀엽고 통통한 비적대 지하 생물)
  const mc = document.createElement('canvas');
  mc.width = 64;
  mc.height = 32;
  const mctx = mc.getContext('2d')!;
  mctx.imageSmoothingEnabled = false;
  for (let f = 0; f < 2; f++) {
    const ox = f * 32;
    const bounce = f === 1 ? 1 : 0;
    px(mctx, ox, 0, 3, 7 + bounce, 10, 6, '#5c4033');
    px(mctx, ox, 0, 4, 6 + bounce, 8, 2, '#755242');
    px(mctx, ox, 0, 4, 9 + bounce, 8, 4, '#9c735b'); // 배
    px(mctx, ox, 0, 11, 8 + bounce, 3, 2, '#f2a2a8'); // 분홍 코
    px(mctx, ox, 0, 9, 7 + bounce, 1, 1, '#111'); // 작은 눈
    px(mctx, ox, 0, 4, 13, 3, 2, '#d4b4a0'); // 앞발 발톱
    px(mctx, ox, 0, 9, 13 - bounce, 3, 2, '#d4b4a0');
  }
  const mtex = scene.textures.addCanvas('monster_mole', mc)!;
  mtex.add(0, 0, 0, 0, 32, 32);
  mtex.add(1, 0, 32, 0, 32, 32);
  if (!scene.anims.exists('mole_walk')) {
    scene.anims.create({
      key: 'mole_walk',
      frames: [
        { key: 'monster_mole', frame: 0 },
        { key: 'monster_mole', frame: 1 },
      ],
      frameRate: 5,
      repeat: -1,
    });
  }

  // 2) 협곡 박쥐 (2프레임, 날갯짓)
  const bc = document.createElement('canvas');
  bc.width = 64;
  bc.height = 32;
  const bctx = bc.getContext('2d')!;
  bctx.imageSmoothingEnabled = false;
  for (let f = 0; f < 2; f++) {
    const ox = f * 32;
    const wy = f === 0 ? 4 : 9;
    px(bctx, ox, 0, 1, wy, 5, 4, '#3b2c4a');
    px(bctx, ox, 0, 10, wy, 5, 4, '#3b2c4a');
    px(bctx, ox, 0, 5, 6, 6, 5, '#261a33');
    px(bctx, ox, 0, 6, 4, 1, 2, '#261a33');
    px(bctx, ox, 0, 9, 4, 1, 2, '#261a33');
    px(bctx, ox, 0, 6, 7, 1, 1, '#ff456a');
    px(bctx, ox, 0, 9, 7, 1, 1, '#ff456a');
  }
  const btex = scene.textures.addCanvas('monster_bat', bc)!;
  btex.add(0, 0, 0, 0, 32, 32);
  btex.add(1, 0, 32, 0, 32, 32);
  if (!scene.anims.exists('bat_fly')) {
    scene.anims.create({
      key: 'bat_fly',
      frames: [
        { key: 'monster_bat', frame: 0 },
        { key: 'monster_bat', frame: 1 },
      ],
      frameRate: 9,
      repeat: -1,
    });
  }

  // 3) 최심층 괴물 (붉은 안광을 번뜩이는 그림자 추적자)
  const ac = document.createElement('canvas');
  ac.width = 64;
  ac.height = 32;
  const actx = ac.getContext('2d')!;
  actx.imageSmoothingEnabled = false;
  for (let f = 0; f < 2; f++) {
    const ox = f * 32;
    const h = f === 0 ? 0 : 1;
    px(actx, ox, 0, 3, 2 + h, 10, 12, '#140b18');
    px(actx, ox, 0, 2, 5 + h, 12, 8, '#1e0f24');
    px(actx, ox, 0, 4, 1, 2, 2, '#3b1538'); // 뿔
    px(actx, ox, 0, 10, 1, 2, 2, '#3b1538');
    px(actx, ox, 0, 5, 5 + h, 2, 2, '#ff1f44'); // 붉은 안광
    px(actx, ox, 0, 9, 5 + h, 2, 2, '#ff1f44');
    px(actx, ox, 0, 5, 10 + h, 6, 1, '#fff'); // 이빨
    px(actx, ox, 0, 2, 13, 2, 2, '#4a1936'); // 발톱
    px(actx, ox, 0, 12, 13 - h, 2, 2, '#4a1936');
  }
  const atex = scene.textures.addCanvas('monster_abyss', ac)!;
  atex.add(0, 0, 0, 0, 32, 32);
  atex.add(1, 0, 32, 0, 32, 32);
  if (!scene.anims.exists('abyss_stalk')) {
    scene.anims.create({
      key: 'abyss_stalk',
      frames: [
        { key: 'monster_abyss', frame: 0 },
        { key: 'monster_abyss', frame: 1 },
      ],
      frameRate: 7,
      repeat: -1,
    });
  }
}

export const CITIZEN_COUNT = 5;

interface CitizenPalette {
  hair: string;
  skin: string;
  top: string;
  bottom: string;
  accent?: string;
  longHair?: boolean;
  cap?: string;
  pack?: string;
}

const CITIZEN_PALETTES: CitizenPalette[] = [
  // 0: 회색 정장 + 넥타이 직장인
  { hair: '#231c18', skin: '#f5cba7', top: '#475569', bottom: '#334155', accent: '#ef4444' },
  // 1: 빨간 후드티 + 배낭
  { hair: '#3d281c', skin: '#f7d5b8', top: '#dc2626', bottom: '#1e3a5f', pack: '#78502e' },
  // 2: 베이지 트렌치코트 + 긴 갈색 머리
  { hair: '#5c3824', skin: '#fbe0c7', top: '#d6bc8b', bottom: '#524438', longHair: true },
  // 3: 청록 점퍼 학생
  { hair: '#1f2937', skin: '#f0c4a0', top: '#0d9488', bottom: '#334155', accent: '#facc15' },
  // 4: 네이비 재킷 + 모자
  { hair: '#2d2420', skin: '#e8bc96', top: '#1e3a8a', bottom: '#27272a', cap: '#64748b' },
];

function generateCitizenTextures(scene: Phaser.Scene): void {
  CITIZEN_PALETTES.forEach((pal, idx) => {
    const key = `citizen_${idx}`;
    if (scene.textures.exists(key)) return;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    for (let f = 0; f < 2; f++) {
      const ox = f * 32;
      const bob = f === 1 ? 1 : 0;
      const headY = 1 + bob;
      const bodyY = 8 + bob;

      // 긴 머리 뒤쪽
      if (pal.longHair) {
        px(ctx, ox, 0, 3, headY + 3, 2, 5, pal.hair);
        px(ctx, ox, 0, 11, headY + 3, 2, 4, pal.hair);
      }

      // 배낭
      if (pal.pack) {
        px(ctx, ox, 0, 2, bodyY, 3, 5, pal.pack);
      }

      // 다리 달리기 교차
      const lX = f === 0 ? 4 : 9;
      const rX = f === 0 ? 10 : 4;
      const lY = f === 0 ? 12 : 13;
      const rY = f === 0 ? 13 : 12;
      px(ctx, ox, 0, lX, lY, 2, 3, pal.bottom);
      px(ctx, ox, 0, rX, rY, 2, 3, pal.bottom);
      px(ctx, ox, 0, lX, lY + 2, 3, 1, '#1e1b18');
      px(ctx, ox, 0, rX, rY + 2, 3, 1, '#1e1b18');

      // 상의 몸통
      px(ctx, ox, 0, 5, bodyY, 6, 5, pal.top);
      if (pal.accent) {
        px(ctx, ox, 0, 7, bodyY + 1, 2, 3, pal.accent);
      }

      // 당황해서 들어 올린 양팔!
      const armY = f === 0 ? bodyY - 2 : bodyY - 1;
      px(ctx, ox, 0, 3, armY, 2, 3, pal.top);
      px(ctx, ox, 0, 3, armY - 1, 2, 1, pal.skin);
      px(ctx, ox, 0, 11, armY + (f === 0 ? 1 : -1), 2, 3, pal.top);
      px(ctx, ox, 0, 11, armY + (f === 0 ? 0 : -2), 2, 1, pal.skin);

      // 머리 & 놀란 얼굴
      px(ctx, ox, 0, 4, headY, 8, 7, '#221814');
      px(ctx, ox, 0, 5, headY + 2, 6, 4, pal.skin);
      px(ctx, ox, 0, 4, headY, 8, 2, pal.hair);
      if (pal.cap) {
        px(ctx, ox, 0, 4, headY, 9, 2, pal.cap);
        px(ctx, ox, 0, 5, headY - 1 >= 0 ? headY - 1 : 0, 6, 1, pal.cap);
      }

      // 동그랗게 놀란 눈 & 벌린 입
      px(ctx, ox, 0, 6, headY + 3, 1, 1, '#111');
      px(ctx, ox, 0, 9, headY + 3, 1, 1, '#111');
      px(ctx, ox, 0, 7, headY + 5, 2, 1, '#7f1d1d');
    }

    const tex = scene.textures.addCanvas(key, c)!;
    tex.add(0, 0, 0, 0, 32, 32);
    tex.add(1, 0, 32, 0, 32, 32);
    if (!scene.anims.exists(`${key}_run`)) {
      scene.anims.create({
        key: `${key}_run`,
        frames: [
          { key, frame: 0 },
          { key, frame: 1 },
        ],
        frameRate: 8,
        repeat: -1,
      });
    }
  });
}

/** 3종 캐릭터 / 헬멧 / 곡괭이 / 몬스터 / 시민 텍스처 및 애니메이션 등록 */
export function generateCharacterTextures(scene: Phaser.Scene): void {
  const frameCount = 16;

  for (const charId of CHARACTER_ORDER) {
    const c = document.createElement('canvas');
    c.width = 32 * frameCount;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const pal = CHAR_PALETTES[charId];

    for (let i = 0; i < frameCount; i++) {
      drawPlayerFrame(ctx, i * 32, i, pal);
    }

    const texKey = `player_${charId}`;
    if (!scene.textures.exists(texKey)) {
      const tex = scene.textures.addCanvas(texKey, c)!;
      for (let i = 0; i < frameCount; i++) {
        tex.add(i, 0, i * 32, 0, 32, 32);
      }
    }
    registerCharAnims(scene, charId, texKey);

    // TitleScene 호환용 기본 별칭 (young_man -> player_sheet / player_idle)
    if (charId === 'young_man') {
      if (!scene.textures.exists('player_sheet')) {
        const aliasCanvas = document.createElement('canvas');
        aliasCanvas.width = c.width;
        aliasCanvas.height = c.height;
        aliasCanvas.getContext('2d')!.drawImage(c, 0, 0);
        const atex = scene.textures.addCanvas('player_sheet', aliasCanvas)!;
        for (let i = 0; i < frameCount; i++) {
          atex.add(i, 0, i * 32, 0, 32, 32);
        }
      }
      registerCharAnims(scene, 'player', 'player_sheet');
    }
  }

  // 헬멧 오버레이 텍스처
  for (const helmetId of Object.keys(HELMET_DEFS) as ItemId[]) {
    const key = `helmet_${helmetId}`;
    if (scene.textures.exists(key)) continue;
    const hc = document.createElement('canvas');
    hc.width = 32;
    hc.height = 32;
    const hctx = hc.getContext('2d')!;
    hctx.imageSmoothingEnabled = false;
    drawHelmetSprite(hctx, helmetId);
    scene.textures.addCanvas(key, hc);
  }

  // 곡괭이/드릴 텍스처
  for (const pickId of Object.keys(PICKAXE_DEFS) as ItemId[]) {
    const key = `tool_${pickId}`;
    if (scene.textures.exists(key)) continue;
    const pc = document.createElement('canvas');
    pc.width = 32;
    pc.height = 32;
    const pctx = pc.getContext('2d')!;
    pctx.imageSmoothingEnabled = false;
    drawPickaxeSprite(pctx, pickId);
    scene.textures.addCanvas(key, pc);
  }

  generateMonsterTextures(scene);
  generateCitizenTextures(scene);
  generateBossTextures(scene);
}

/** 보스 3종(거대 왕두더지, 방사능 거수, 지구의 핵) 픽셀아트 스프라이트 생성 */
function generateBossTextures(scene: Phaser.Scene): void {
  // 1) 거대 왕두더지 (64×48 × 2프레임)
  if (!scene.textures.exists('boss_mole_king')) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 48;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (let f = 0; f < 2; f++) {
      const ox = f * 64;
      const b = f === 1 ? 2 : 0;
      // 몸통
      ctx.fillStyle = '#4a3026';
      ctx.fillRect(ox + 8, 14 + b, 48, 28);
      ctx.fillStyle = '#6b4738';
      ctx.fillRect(ox + 12, 10 + b, 40, 26);
      // 배
      ctx.fillStyle = '#a37b63';
      ctx.fillRect(ox + 16, 22 + b, 32, 18);
      // 황금 왕관
      ctx.fillStyle = '#ffd66b';
      ctx.fillRect(ox + 18, 4 + b, 28, 8);
      ctx.fillRect(ox + 18, 0 + b, 6, 6);
      ctx.fillRect(ox + 29, 0 + b, 6, 6);
      ctx.fillRect(ox + 40, 0 + b, 6, 6);
      ctx.fillStyle = '#ff456a';
      ctx.fillRect(ox + 30, 5 + b, 4, 4);
      // 눈 & 흉터 & 분홍 코
      ctx.fillStyle = '#ff1f44';
      ctx.fillRect(ox + 42, 16 + b, 5, 4);
      ctx.fillStyle = '#f2a2a8';
      ctx.fillRect(ox + 52, 20 + b, 10, 8);
      // 거대 발톱
      ctx.fillStyle = '#e5d4c0';
      ctx.fillRect(ox + 12, 38, 12, 8 - b);
      ctx.fillRect(ox + 40, 38 - b, 14, 8);
    }
    const tex = scene.textures.addCanvas('boss_mole_king', c)!;
    tex.add(0, 0, 0, 0, 64, 48);
    tex.add(1, 0, 64, 0, 64, 48);
    if (!scene.anims.exists('boss_mole_king_anim')) {
      scene.anims.create({
        key: 'boss_mole_king_anim',
        frames: [
          { key: 'boss_mole_king', frame: 0 },
          { key: 'boss_mole_king', frame: 1 },
        ],
        frameRate: 5,
        repeat: -1,
      });
    }
  }

  // 2) 방사능 거수 (64×64 × 2프레임)
  if (!scene.textures.exists('boss_behemoth')) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (let f = 0; f < 2; f++) {
      const ox = f * 64;
      const b = f === 1 ? 2 : 0;
      // 거대 실루엣
      ctx.fillStyle = '#1f2933';
      ctx.fillRect(ox + 12, 10 + b, 40, 42);
      ctx.fillStyle = '#2d3b46';
      ctx.fillRect(ox + 8, 18 + b, 48, 28);
      // 방사능 등 뿔
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 16, 4 + b, 6, 10);
      ctx.fillRect(ox + 29, 2 + b, 6, 12);
      ctx.fillRect(ox + 42, 4 + b, 6, 10);
      // 방사능 균열 & 눈
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(ox + 22, 20 + b, 6, 4);
      ctx.fillRect(ox + 36, 20 + b, 6, 4);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ox + 26, 30 + b, 12, 12);
      ctx.fillStyle = '#d9f99d';
      ctx.fillRect(ox + 29, 33 + b, 6, 6);
      // 팔다리
      ctx.fillStyle = '#18222a';
      ctx.fillRect(ox + 4, 24 + b, 8, 26);
      ctx.fillRect(ox + 52, 24 - b, 8, 26);
      ctx.fillRect(ox + 14, 48, 12, 14 - b);
      ctx.fillRect(ox + 38, 48 - b, 12, 14);
    }
    const tex = scene.textures.addCanvas('boss_behemoth', c)!;
    tex.add(0, 0, 0, 0, 64, 64);
    tex.add(1, 0, 64, 0, 64, 64);
    if (!scene.anims.exists('boss_behemoth_anim')) {
      scene.anims.create({
        key: 'boss_behemoth_anim',
        frames: [
          { key: 'boss_behemoth', frame: 0 },
          { key: 'boss_behemoth', frame: 1 },
        ],
        frameRate: 4,
        repeat: -1,
      });
    }
  }

  // 3) 지구의 핵 (96×96 × 2프레임)
  if (!scene.textures.exists('boss_earth_core')) {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 96;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (let f = 0; f < 2; f++) {
      const ox = f * 96;
      const rShift = f === 1 ? 2 : 0;
      // 외곽 코로나
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.arc(ox + 48, 48, 42 + rShift, 0, Math.PI * 2);
      ctx.fill();
      // 중간 마그마 껍질
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(ox + 48, 48, 34, 0, Math.PI * 2);
      ctx.fill();
      // 고열 금빛 코어
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(ox + 48, 48, 22 + rShift, 0, Math.PI * 2);
      ctx.fill();
      // 백열 심장부
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(ox + 48, 48, 12, 0, Math.PI * 2);
      ctx.fill();
      // 검은 지각 균열 줄무늬
      ctx.fillStyle = '#290c06';
      ctx.fillRect(ox + 20, 44, 18, 6);
      ctx.fillRect(ox + 58, 40, 20, 6);
      ctx.fillRect(ox + 44, 16, 6, 16);
      ctx.fillRect(ox + 42, 62, 8, 18);
    }
    const tex = scene.textures.addCanvas('boss_earth_core', c)!;
    tex.add(0, 0, 0, 0, 96, 96);
    tex.add(1, 0, 96, 0, 96, 96);
    if (!scene.anims.exists('boss_earth_core_anim')) {
      scene.anims.create({
        key: 'boss_earth_core_anim',
        frames: [
          { key: 'boss_earth_core', frame: 0 },
          { key: 'boss_earth_core', frame: 1 },
        ],
        frameRate: 4,
        repeat: -1,
      });
    }
  }
}
