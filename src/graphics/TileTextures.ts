import { BLOCK_COUNT, BLOCK_VARIANTS } from '../data/blocks';
import { BlockId } from '../types';
import { TILE_SIZE } from '../config';
import { SeededRandom } from '../utils/prng';

// 절차적 16-bit 픽셀아트 타일셋 및 균열/장식 텍스처 생성기
// 추후 실제 PNG 스프라이트시트로 교체하기 쉽도록 이 모듈에 집중 배치

const P = 2; // 16×16 논리 도트 → 32×32 실제 타일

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

function fillNoiseTile(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  rng: SeededRandom,
  base: string,
  shades: string[],
  speckleCount: number,
  bevelLight?: string,
  bevelDark?: string
): void {
  px(ctx, ox, oy, 0, 0, 16, 16, base);

  // 입체적 질감 패턴
  for (let i = 0; i < speckleCount; i++) {
    const x = rng.int(0, 15);
    const y = rng.int(0, 15);
    const w = rng.chance(0.4) ? 2 : 1;
    const h = rng.chance(0.35) ? 2 : 1;
    px(ctx, ox, oy, x, y, Math.min(w, 16 - x), Math.min(h, 16 - y), rng.pick(shades));
  }

  // 미세 상단/좌측 하이라이트 & 하단/우측 음영
  if (bevelLight) {
    px(ctx, ox, oy, 0, 0, 16, 1, bevelLight);
    px(ctx, ox, oy, 0, 0, 1, 15, bevelLight);
  }
  if (bevelDark) {
    px(ctx, ox, oy, 0, 15, 16, 1, bevelDark);
    px(ctx, ox, oy, 15, 1, 1, 15, bevelDark);
  }
}

function drawOreClusters(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  rng: SeededRandom,
  dark: string,
  mid: string,
  light: string,
  count: number
): void {
  for (let i = 0; i < count; i++) {
    const cx = rng.int(2, 12);
    const cy = rng.int(2, 12);
    px(ctx, ox, oy, cx, cy, 3, 2, dark);
    px(ctx, ox, oy, cx, cy, 2, 2, mid);
    px(ctx, ox, oy, cx + 1, cy - 1 >= 0 ? cy - 1 : 0, 1, 1, dark);
    px(ctx, ox, oy, cx, cy, 1, 1, light);
  }
}

function drawBlockVariant(
  ctx: CanvasRenderingContext2D,
  id: BlockId,
  variant: number,
  ox: number,
  oy: number
): void {
  const rng = new SeededRandom((id + 1) * 997 + variant * 131 + 42);

  switch (id) {
    case BlockId.AIR:
      // 투명
      break;

    case BlockId.GRASS: {
      // 흙 바탕 + 윗면 잔디 레이어 + 풀잎 + 작은 자갈
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#7a4e2f',
        ['#694126', '#8d5b37', '#5a361e', '#996741'],
        32,
        undefined,
        '#4f2f1a'
      );
      // 잔디 윗면
      px(ctx, ox, oy, 0, 0, 16, 4, '#47943a');
      px(ctx, ox, oy, 0, 0, 16, 2, '#62ba4a');
      px(ctx, ox, oy, 0, 0, 16, 1, '#84db63');
      for (let x = 0; x < 16; x++) {
        const drop = rng.int(0, 2);
        px(ctx, ox, oy, x, 3, 1, drop + 1, drop > 1 ? '#36752d' : '#47943a');
        if (rng.chance(0.3)) px(ctx, ox, oy, x, 0, 1, 1, '#a5f07d');
        if (rng.chance(0.25)) px(ctx, ox, oy, x, 2, 1, 1, '#3c8032');
      }
      // 작은 돌멩이
      px(ctx, ox, oy, rng.int(2, 12), rng.int(8, 13), 2, 1, '#6f655d');
      break;
    }

    case BlockId.DIRT: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#7f5232',
        ['#6c4327', '#94613c', '#5b371e', '#a16d46'],
        40,
        'rgba(255,210,165,0.10)',
        'rgba(25,12,5,0.28)'
      );
      // 가끔 작은 뿌리나 자갈
      if (variant % 2 === 0) {
        const rx = rng.int(2, 10);
        px(ctx, ox, oy, rx, 1, 1, 4, '#4f321e');
        px(ctx, ox, oy, rx + 1, 4, 2, 1, '#4f321e');
      } else {
        const sx = rng.int(3, 11);
        const sy = rng.int(5, 11);
        px(ctx, ox, oy, sx, sy, 2, 2, '#6d625a');
        px(ctx, ox, oy, sx, sy, 1, 1, '#8c8077');
      }
      break;
    }

    case BlockId.HARD_DIRT: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#5d3b26',
        ['#4c2f1d', '#6e472f', '#3d2415', '#7d5940'],
        44,
        'rgba(255,200,160,0.09)',
        'rgba(18,10,5,0.38)'
      );
      // 단단한 균열선
      const cy = rng.int(4, 11);
      px(ctx, ox, oy, 2, cy, 4, 1, '#331e12');
      px(ctx, ox, oy, 5, cy + 1, 3, 1, '#331e12');
      px(ctx, ox, oy, 10, rng.int(3, 10), 2, 2, '#73655a');
      break;
    }

    case BlockId.SAND: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#cbb06c',
        ['#bfa15c', '#dcc580', '#ad904e', '#e8d59b'],
        48,
        'rgba(255,250,210,0.2)',
        'rgba(120,90,35,0.25)'
      );
      // 바람 물결 무늬
      const wy = rng.int(3, 10);
      px(ctx, ox, oy, 1, wy, 5, 1, '#e6d395');
      px(ctx, ox, oy, 8, wy + 3, 6, 1, '#b59652');
      break;
    }

    case BlockId.STONE: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#626a78',
        ['#525966', '#727b8c', '#454c57', '#818b9c'],
        42,
        'rgba(210,225,255,0.12)',
        'rgba(18,22,30,0.35)'
      );
      // 암석 결/금
      const y1 = rng.int(3, 6);
      px(ctx, ox, oy, 2, y1, 5, 1, '#434a57');
      px(ctx, ox, oy, 6, y1 + 1, 4, 1, '#434a57');
      px(ctx, ox, oy, 10, rng.int(9, 13), 4, 1, '#7e8899');
      break;
    }

    case BlockId.GRANITE: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#4b3d4a',
        ['#3c303b', '#5d4c5b', '#2e242e', '#6f5c6c', '#373040'],
        48,
        'rgba(215,190,225,0.11)',
        'rgba(14,10,18,0.45)'
      );
      px(ctx, ox, oy, rng.int(2, 6), rng.int(2, 6), 4, 1, '#2b222c');
      px(ctx, ox, oy, rng.int(6, 11), rng.int(8, 12), 4, 1, '#735e70');
      break;
    }

    case BlockId.BEDROCK: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#1b1e26',
        ['#111318', '#272c38', '#0d0f14', '#343a4a'],
        52,
        'rgba(120,130,160,0.12)',
        'rgba(0,0,0,0.65)'
      );
      // X자 철갑 느낌 패턴
      px(ctx, ox, oy, 2, 2, 12, 1, '#2d3342');
      px(ctx, ox, oy, 2, 13, 12, 1, '#0e1014');
      px(ctx, ox, oy, 2, 2, 1, 12, '#2d3342');
      break;
    }

    case BlockId.COAL: {
      drawBlockVariant(ctx, BlockId.STONE, variant, ox, oy);
      drawOreClusters(ctx, ox, oy, rng, '#14171c', '#232830', '#48505e', 4);
      break;
    }

    case BlockId.IRON: {
      drawBlockVariant(ctx, BlockId.STONE, variant, ox, oy);
      drawOreClusters(ctx, ox, oy, rng, '#6e4c36', '#b88563', '#e6be9a', 4);
      break;
    }

    case BlockId.GOLD: {
      drawBlockVariant(ctx, BlockId.STONE, variant, ox, oy);
      drawOreClusters(ctx, ox, oy, rng, '#8a5d10', '#e0a826', '#fff099', 4);
      // 반짝임 도트
      px(ctx, ox, oy, rng.int(2, 13), rng.int(2, 13), 1, 1, '#fffbe0');
      break;
    }

    case BlockId.DIAMOND: {
      drawBlockVariant(ctx, BlockId.GRANITE, variant, ox, oy);
      drawOreClusters(ctx, ox, oy, rng, '#0e7490', '#22d3ee', '#cffafe', 4);
      px(ctx, ox, oy, rng.int(3, 12), rng.int(3, 12), 1, 1, '#ffffff');
      break;
    }

    case BlockId.GLOW_CRYSTAL: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#1b3042',
        ['#132330', '#254259', '#0e1b26'],
        28,
        'rgba(100,220,255,0.2)',
        'rgba(8,20,30,0.45)'
      );
      // 솟아오른 발광 수정 결정
      px(ctx, ox, oy, 4, 5, 4, 9, '#0891b2');
      px(ctx, ox, oy, 5, 3, 2, 11, '#22d3ee');
      px(ctx, ox, oy, 5, 4, 1, 6, '#e0faff');
      px(ctx, ox, oy, 9, 7, 4, 7, '#0e7490');
      px(ctx, ox, oy, 10, 5, 2, 8, '#38bdf8');
      px(ctx, ox, oy, 10, 6, 1, 4, '#cffafe');
      px(ctx, ox, oy, 2, 9, 3, 5, '#0284c7');
      px(ctx, ox, oy, 3, 8, 1, 4, '#bae6fd');
      break;
    }

    case BlockId.RUIN_BRICK: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#857350',
        ['#736243', '#96825c', '#635337'],
        24,
        'rgba(255,235,180,0.16)',
        'rgba(35,28,16,0.45)'
      );
      // 벽돌 줄눈
      px(ctx, ox, oy, 0, 7, 16, 1, '#4a3d28');
      px(ctx, ox, oy, 0, 15, 16, 1, '#4a3d28');
      px(ctx, ox, oy, 7, 0, 1, 7, '#4a3d28');
      px(ctx, ox, oy, 3, 8, 1, 7, '#4a3d28');
      px(ctx, ox, oy, 11, 8, 1, 7, '#4a3d28');
      // 윗선 하이라이트
      px(ctx, ox, oy, 0, 0, 7, 1, '#ad976d');
      px(ctx, ox, oy, 8, 0, 8, 1, '#ad976d');
      px(ctx, ox, oy, 4, 8, 7, 1, '#ad976d');
      // 이끼 / 균열
      if (variant === 1 || variant === 3) {
        px(ctx, ox, oy, rng.int(1, 11), rng.int(1, 4), 2, 2, '#5c7344');
      }
      if (variant >= 2) {
        px(ctx, ox, oy, 9, 2, 1, 4, '#382e1d');
      }
      break;
    }

    case BlockId.ANCIENT_METAL: {
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#29434d',
        ['#20363f', '#345561', '#1a2d34'],
        22,
        'rgba(120,240,230,0.18)',
        'rgba(8,18,22,0.55)'
      );
      // 패널 프레임 & 리벳
      px(ctx, ox, oy, 1, 1, 14, 14, '#31525e');
      px(ctx, ox, oy, 2, 2, 12, 12, '#243c45');
      px(ctx, ox, oy, 2, 2, 1, 1, '#73d4c8');
      px(ctx, ox, oy, 13, 2, 1, 1, '#73d4c8');
      px(ctx, ox, oy, 2, 13, 1, 1, '#73d4c8');
      px(ctx, ox, oy, 13, 13, 1, 1, '#73d4c8');
      // 은은한 청록 에너지 라인
      if (variant % 2 === 0) {
        px(ctx, ox, oy, 4, 7, 8, 2, '#17666b');
        px(ctx, ox, oy, 5, 7, 6, 1, '#4fd1c5');
      } else {
        px(ctx, ox, oy, 7, 4, 2, 8, '#17666b');
        px(ctx, ox, oy, 7, 5, 1, 6, '#4fd1c5');
      }
      break;
    }

    case BlockId.LAVA: {
      // 불타는 용암 (투명 상단 미세 파동 + 마그마 기포)
      px(ctx, ox, oy, 0, 0, 16, 16, '#c23414');
      px(ctx, ox, oy, 0, 2, 16, 14, '#d94816');
      for (let i = 0; i < 6; i++) {
        const bx = rng.int(0, 12);
        const by = rng.int(2, 12);
        px(ctx, ox, oy, bx, by, rng.int(2, 4), rng.int(1, 3), rng.pick(['#ff7a1a', '#ffa928', '#ffe36e']));
      }
      // 윗면 용암 거품
      px(ctx, ox, oy, 0, 0, 16, 2, '#ff8d24');
      px(ctx, ox, oy, (variant * 4) % 12, 0, 4, 1, '#ffe880');
      px(ctx, ox, oy, ((variant * 5) + 7) % 13, 1, 3, 1, '#ffcf4d');
      break;
    }

    case BlockId.CHEST: {
      // 배경 투명, 중앙에 놓인 입체 픽셀 보물상자
      px(ctx, ox, oy, 2, 13, 12, 2, 'rgba(0,0,0,0.4)');
      // 상자 본체
      px(ctx, ox, oy, 2, 6, 12, 8, '#5c3416');
      px(ctx, ox, oy, 3, 7, 10, 6, '#9c5a25');
      px(ctx, ox, oy, 3, 10, 10, 3, '#7d451a');
      // 윗뚜껑
      px(ctx, ox, oy, 2, 4, 12, 4, '#6e3f1a');
      px(ctx, ox, oy, 3, 5, 10, 2, '#b86c2c');
      // 황금 테두리 및 자물쇠
      px(ctx, ox, oy, 2, 8, 12, 1, '#e6b43c');
      px(ctx, ox, oy, 2, 4, 1, 10, '#d49c2a');
      px(ctx, ox, oy, 13, 4, 1, 10, '#d49c2a');
      px(ctx, ox, oy, 6, 7, 4, 4, '#ffd66b');
      px(ctx, ox, oy, 7, 8, 2, 2, '#8a5a12');
      px(ctx, ox, oy, 7, 7, 1, 1, '#fff8c4');
      break;
    }

    case BlockId.GLOW_MUSHROOM: {
      // 발광 버섯 군락 (배경 투명)
      px(ctx, ox, oy, 3, 14, 10, 1, 'rgba(0,0,0,0.35)');
      // 큰 버섯
      px(ctx, ox, oy, 5, 9, 2, 5, '#d6f5d6');
      px(ctx, ox, oy, 3, 6, 6, 3, '#4ade80');
      px(ctx, ox, oy, 4, 5, 4, 1, '#86efac');
      px(ctx, ox, oy, 4, 7, 1, 1, '#e8ffe8');
      px(ctx, ox, oy, 7, 6, 1, 1, '#bbf7d0');
      // 작은 버섯
      px(ctx, ox, oy, 10, 11, 2, 3, '#c8f0c8');
      px(ctx, ox, oy, 9, 9, 4, 2, '#22c55e');
      px(ctx, ox, oy, 10, 8, 2, 1, '#86efac');
      break;
    }

    case BlockId.RUIN_GLYPH: {
      drawBlockVariant(ctx, BlockId.RUIN_BRICK, variant, ox, oy);
      // 금빛 고대 문양 각인
      px(ctx, ox, oy, 4, 3, 8, 10, '#4f3f21');
      px(ctx, ox, oy, 5, 4, 6, 1, '#ffd66b');
      px(ctx, ox, oy, 5, 11, 6, 1, '#ffd66b');
      px(ctx, ox, oy, 7, 5, 2, 6, '#ffe58f');
      px(ctx, ox, oy, 5, 7, 6, 2, '#ffd66b');
      px(ctx, ox, oy, 7, 7, 2, 2, '#fff9d6');
      break;
    }

    case BlockId.GAS_POCKET: {
      // 어두운 혈암 속에 갇힌 붉은 고압 메탄가스 균열
      fillNoiseTile(
        ctx,
        ox,
        oy,
        rng,
        '#362328',
        ['#26181c', '#472c33', '#1f1316'],
        36,
        'rgba(255,95,70,0.2)',
        'rgba(10,4,6,0.55)'
      );
      // 빛나는 가스 균열선 & 기포
      px(ctx, ox, oy, 3, 4, 10, 2, '#b91c1c');
      px(ctx, ox, oy, 4, 6, 2, 6, '#dc2626');
      px(ctx, ox, oy, 10, 6, 2, 5, '#dc2626');
      px(ctx, ox, oy, 5, 9, 6, 2, '#f97316');
      px(ctx, ox, oy, 6, 5, 4, 4, '#ff456a');
      px(ctx, ox, oy, 7, 6, 2, 2, '#fff3b0');
      if (variant % 2 === 0) {
        px(ctx, ox, oy, 2, 11, 2, 2, '#fb923c');
        px(ctx, ox, oy, 12, 2, 2, 2, '#ff456a');
      } else {
        px(ctx, ox, oy, 2, 2, 2, 2, '#ff456a');
        px(ctx, ox, oy, 12, 11, 2, 2, '#fb923c');
      }
      break;
    }
  }
}

/** 타일셋 캔버스 및 균열/장식 텍스처 등록 */
export function generateTileTextures(scene: Phaser.Scene): void {
  // 1. 메인 블록 타일셋 (가로: 변형 4개, 세로: BLOCK_COUNT)
  const w = BLOCK_VARIANTS * TILE_SIZE;
  const h = BLOCK_COUNT * TILE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let row = 0; row < BLOCK_COUNT; row++) {
    for (let v = 0; v < BLOCK_VARIANTS; v++) {
      drawBlockVariant(ctx, row as BlockId, v, v * TILE_SIZE, row * TILE_SIZE);
    }
  }
  scene.textures.addCanvas('tileset_blocks', canvas);

  // 2. 채굴 균열 오버레이 (4단계: crack_0 ~ crack_3)
  for (let stage = 0; stage < 4; stage++) {
    const c = document.createElement('canvas');
    c.width = TILE_SIZE;
    c.height = TILE_SIZE;
    const cctx = c.getContext('2d')!;
    cctx.imageSmoothingEnabled = false;
    const lines = [
      [
        [7, 6, 2, 1],
        [8, 7, 1, 2],
      ],
      [
        [7, 5, 2, 1],
        [8, 6, 1, 3],
        [6, 8, 2, 1],
        [9, 8, 2, 1],
        [5, 9, 1, 2],
      ],
      [
        [7, 3, 2, 1],
        [8, 4, 1, 5],
        [4, 7, 4, 1],
        [9, 8, 3, 1],
        [5, 8, 1, 4],
        [11, 9, 1, 3],
        [3, 10, 2, 1],
      ],
      [
        [7, 1, 2, 2],
        [8, 3, 1, 6],
        [2, 6, 6, 1],
        [9, 7, 5, 1],
        [4, 7, 1, 6],
        [10, 8, 1, 5],
        [2, 11, 3, 1],
        [11, 12, 3, 1],
        [6, 10, 2, 3],
        [5, 2, 1, 3],
      ],
    ];
    for (const [x, y, rw, rh] of lines[stage]) {
      px(cctx, 0, 0, x, y, rw, rh, 'rgba(10,12,18,0.88)');
      px(cctx, 0, 0, x, Math.min(15, y + 1), rw, 1, 'rgba(255,255,255,0.16)');
    }
    scene.textures.addCanvas(`crack_${stage}`, c);
  }

  // 3. 설치형 횃불 스프라이트 (torch_world)
  {
    const tc = document.createElement('canvas');
    tc.width = TILE_SIZE;
    tc.height = TILE_SIZE;
    const tctx = tc.getContext('2d')!;
    px(tctx, 0, 0, 7, 7, 2, 8, '#6e4522');
    px(tctx, 0, 0, 7, 7, 1, 8, '#8f5d32');
    px(tctx, 0, 0, 6, 6, 4, 2, '#3a2b20');
    px(tctx, 0, 0, 6, 3, 4, 3, '#ff6b1a');
    px(tctx, 0, 0, 7, 2, 2, 4, '#ffbe2e');
    px(tctx, 0, 0, 7, 4, 2, 1, '#fff8c4');
    scene.textures.addCanvas('torch_world', tc);
  }

  // 4. 유적 제단 스프라이트 (pedestal_relic)
  {
    const pc = document.createElement('canvas');
    pc.width = TILE_SIZE;
    pc.height = TILE_SIZE;
    const pctx = pc.getContext('2d')!;
    px(pctx, 0, 0, 2, 13, 12, 3, '#6b5c3e');
    px(pctx, 0, 0, 3, 12, 10, 1, '#9c885c');
    px(pctx, 0, 0, 5, 7, 6, 5, '#82714c');
    px(pctx, 0, 0, 6, 8, 4, 3, '#4f432c');
    px(pctx, 0, 0, 4, 6, 8, 2, '#b8a170');
    px(pctx, 0, 0, 5, 6, 6, 1, '#ffd66b');
    scene.textures.addCanvas('pedestal_relic', pc);
  }

  // 5. 최종 생존 시설 콘솔 (console_final: 64x64)
  {
    const fc = document.createElement('canvas');
    fc.width = 64;
    fc.height = 64;
    const fctx = fc.getContext('2d')!;
    // 받침대
    px(fctx, 0, 0, 2, 28, 28, 4, '#243c47');
    px(fctx, 0, 0, 4, 26, 24, 2, '#3a5e6e');
    // 본체 아치
    px(fctx, 0, 0, 6, 8, 20, 18, '#1b2d36');
    px(fctx, 0, 0, 7, 9, 18, 16, '#2b4754');
    // 화면
    px(fctx, 0, 0, 9, 11, 14, 8, '#0b1e26');
    px(fctx, 0, 0, 10, 12, 12, 6, '#145a6b');
    px(fctx, 0, 0, 11, 14, 10, 1, '#4fd1c5');
    px(fctx, 0, 0, 14, 13, 4, 3, '#ffd66b');
    // 상단 유물 슬롯 3개
    px(fctx, 0, 0, 8, 5, 4, 3, '#3c4f5c');
    px(fctx, 0, 0, 14, 3, 4, 4, '#3c4f5c');
    px(fctx, 0, 0, 20, 5, 4, 3, '#3c4f5c');
    // 버튼
    px(fctx, 0, 0, 11, 21, 3, 2, '#4ade80');
    px(fctx, 0, 0, 15, 21, 3, 2, '#ff8c32');
    px(fctx, 0, 0, 19, 21, 3, 2, '#38bdf8');
    scene.textures.addCanvas('console_final', fc);
  }

  // 6. 금지된 거래(도박) 제단 (altar_gamble / altar_gamble_used)
  for (const used of [false, true]) {
    const ac = document.createElement('canvas');
    ac.width = TILE_SIZE;
    ac.height = TILE_SIZE;
    const actx = ac.getContext('2d')!;
    // 흑요석 받침
    px(actx, 0, 0, 2, 13, 12, 3, '#1f1629');
    px(actx, 0, 0, 3, 11, 10, 2, '#38254a');
    px(actx, 0, 0, 5, 7, 6, 4, '#291b38');
    px(actx, 0, 0, 3, 6, 10, 2, used ? '#475569' : '#c084fc');
    // 상단 떠 있는 주사위/눈 룬
    if (!used) {
      px(actx, 0, 0, 5, 1, 6, 5, '#4c1d95');
      px(actx, 0, 0, 6, 2, 4, 3, '#e879f9');
      px(actx, 0, 0, 6, 2, 1, 1, '#ffffff');
      px(actx, 0, 0, 9, 4, 1, 1, '#ffd66b');
      px(actx, 0, 0, 7, 3, 2, 1, '#1e1b4b');
    } else {
      px(actx, 0, 0, 6, 3, 4, 3, '#334155');
      px(actx, 0, 0, 7, 4, 2, 1, '#0f172a');
    }
    scene.textures.addCanvas(used ? 'altar_gamble_used' : 'altar_gamble', ac);
  }
}
