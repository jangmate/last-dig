import { ALL_ITEM_IDS, ITEM_DEFS } from '../data/items';
import { RARITY_COLORS } from '../config';
import type { ItemId } from '../types';

// 아이템 24×24(12×12 논리 픽셀) 아이콘 및 UI 아이콘 생성기

const P = 2;

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x * P, y * P, w * P, h * P);
}

function drawItemIcon(ctx: CanvasRenderingContext2D, id: ItemId): void {
  const def = ITEM_DEFS[id];
  const rColor = RARITY_COLORS[def.rarity];

  switch (def.category) {
    case 'pickaxe': {
      const head =
        id === 'iron_pickaxe'
          ? '#cbd5e1'
          : id === 'steel_pickaxe'
            ? '#7dd3fc'
            : id === 'gold_pickaxe'
              ? '#ffd66b'
              : id === 'diamond_pickaxe'
                ? '#38e4ff'
                : id === 'electric_drill'
                  ? '#ff8c32'
                  : id === 'ancient_drill'
                    ? '#4fd1c5'
                    : '#8f98a6';
      if (id.includes('drill')) {
        px(ctx, 1, 4, 4, 4, '#334155');
        px(ctx, 5, 3, 3, 6, head);
        px(ctx, 8, 4, 2, 4, head);
        px(ctx, 10, 5, 1, 2, '#fff');
      } else {
        px(ctx, 2, 9, 2, 2, '#7c5132');
        px(ctx, 4, 7, 2, 2, '#7c5132');
        px(ctx, 6, 5, 2, 2, '#7c5132');
        px(ctx, 4, 2, 5, 2, head);
        px(ctx, 8, 3, 2, 4, head);
        px(ctx, 5, 2, 3, 1, '#fff');
      }
      break;
    }

    case 'helmet': {
      const hat =
        id === 'old_miner_hat'
          ? '#f4c430'
          : id === 'pro_miner_hat'
            ? '#ff8c32'
            : id === 'explorer_headlamp'
              ? '#3b82f6'
              : id === 'deep_helmet'
                ? '#9333ea'
                : id === 'ancient_eye'
                  ? '#0ea5e9'
                  : '#94a3b8';
      if (id === 'basic_light') {
        px(ctx, 4, 3, 4, 6, '#64748b');
        px(ctx, 5, 4, 2, 3, '#fff0a8');
        px(ctx, 3, 2, 6, 1, '#475569');
      } else {
        px(ctx, 2, 3, 8, 4, hat);
        px(ctx, 3, 2, 6, 1, hat);
        px(ctx, 1, 7, 10, 2, '#2d3748');
        px(ctx, 6, 4, 3, 2, id === 'ancient_eye' ? '#7ef9ff' : '#fff4b8');
      }
      break;
    }

    case 'mobility': {
      if (id === 'parachute') {
        px(ctx, 2, 2, 8, 4, '#ff6b6b');
        px(ctx, 4, 2, 4, 4, '#fff');
        px(ctx, 3, 6, 1, 3, '#cbd5e1');
        px(ctx, 8, 6, 1, 3, '#cbd5e1');
        px(ctx, 5, 9, 2, 2, '#8b5a2b');
      } else if (id === 'climbing_gloves') {
        px(ctx, 3, 3, 6, 6, '#d97706');
        px(ctx, 2, 5, 2, 3, '#b45309');
        px(ctx, 4, 2, 1, 2, '#f1f5f9');
        px(ctx, 6, 2, 1, 2, '#f1f5f9');
        px(ctx, 8, 2, 1, 2, '#f1f5f9');
      } else if (id === 'padded_boots') {
        px(ctx, 3, 3, 4, 5, '#4ade80');
        px(ctx, 3, 7, 7, 3, '#22c55e');
        px(ctx, 3, 9, 7, 2, '#fef08a'); // 충격 완충창
      } else {
        const boot =
          id === 'spring_boots'
            ? '#38bdf8'
            : id === 'double_jump_boots'
              ? '#c084fc'
              : id === 'gravity_boots'
                ? '#4fd1c5'
                : '#e11d48';
        px(ctx, 3, 2, 4, 6, boot);
        px(ctx, 3, 7, 7, 3, boot);
        px(ctx, 3, 9, 7, 1, '#fff');
      }
      break;
    }

    case 'relic': {
      const core =
        id === 'sun_shard'
          ? '#ffd66b'
          : id === 'moon_shard'
            ? '#38bdf8'
            : id === 'star_shard'
              ? '#c084fc'
              : '#ff456a';
      px(ctx, 5, 1, 2, 10, core);
      px(ctx, 3, 3, 6, 6, core);
      px(ctx, 1, 5, 10, 2, core);
      px(ctx, 5, 4, 2, 4, '#fffef0');
      break;
    }

    case 'ore': {
      const main =
        id === 'dirt_clump'
          ? '#8a5a36'
          : id === 'stone_chunk'
            ? '#7b8391'
            : id === 'coal_ore'
              ? '#272c36'
              : id === 'iron_ore'
                ? '#c29b7c'
                : id === 'gold_ore'
                  ? '#ffd240'
                  : id === 'diamond_gem'
                    ? '#38e4ff'
                    : id === 'crystal_shard'
                      ? '#22d3ee'
                      : id === 'ruin_fragment'
                        ? '#a89265'
                        : '#4fd1c5';
      if (id === 'diamond_gem' || id === 'crystal_shard') {
        px(ctx, 5, 1, 2, 10, main);
        px(ctx, 3, 3, 6, 6, main);
        px(ctx, 4, 3, 2, 3, '#e0faff');
      } else {
        px(ctx, 3, 3, 6, 6, main);
        px(ctx, 2, 5, 8, 3, main);
        px(ctx, 4, 4, 2, 2, 'rgba(255,255,255,0.45)');
      }
      break;
    }

    case 'consumable': {
      if (id === 'medkit') {
        px(ctx, 2, 3, 8, 6, '#f1f5f9');
        px(ctx, 4, 1, 4, 2, '#94a3b8');
        px(ctx, 5, 4, 2, 4, '#ef4444');
        px(ctx, 4, 5, 4, 2, '#ef4444');
      } else if (id === 'bandage') {
        px(ctx, 2, 4, 8, 4, '#f8fafc');
        px(ctx, 4, 4, 4, 4, '#cbd5e1');
        px(ctx, 5, 5, 2, 2, '#ef4444');
      } else if (id === 'mole_meat') {
        px(ctx, 2, 4, 7, 5, '#be4b4b');
        px(ctx, 3, 3, 5, 2, '#d66e6e');
        px(ctx, 4, 5, 2, 2, '#f8d2c8');
        px(ctx, 9, 5, 2, 2, '#f1f5f9'); // 뼈
      } else if (id === 'energy_drink') {
        px(ctx, 4, 2, 4, 8, '#22c55e');
        px(ctx, 4, 2, 4, 1, '#e2e8f0');
        px(ctx, 4, 9, 4, 1, '#e2e8f0');
        px(ctx, 5, 4, 2, 3, '#fde047');
      } else if (id === 'dynamite' || id === 'large_dynamite') {
        const w = id === 'large_dynamite' ? 6 : 3;
        px(ctx, id === 'large_dynamite' ? 3 : 4, 4, w, 6, '#ef4444');
        px(ctx, id === 'large_dynamite' ? 3 : 4, 6, w, 1, '#1e293b');
        px(ctx, 6, 2, 1, 2, '#cbd5e1');
        px(ctx, 7, 1, 2, 2, '#ffd66b');
      } else if (id === 'torch') {
        px(ctx, 5, 5, 2, 5, '#7c5132');
        px(ctx, 4, 2, 4, 3, '#ff6b1a');
        px(ctx, 5, 1, 2, 3, '#ffd66b');
      } else if (id === 'flare') {
        px(ctx, 5, 4, 2, 6, '#e11d48');
        px(ctx, 3, 2, 6, 3, '#fff7cc');
      } else if (id === 'ancient_clock') {
        px(ctx, 3, 2, 6, 8, '#ffd66b');
        px(ctx, 4, 3, 4, 6, '#1e293b');
        px(ctx, 5, 4, 1, 3, '#fff');
        px(ctx, 6, 6, 2, 1, '#fff');
      } else if (id === 'time_freeze') {
        px(ctx, 2, 2, 8, 8, '#38bdf8');
        px(ctx, 3, 3, 6, 6, '#0f172a');
        px(ctx, 5, 4, 2, 4, '#7dd3fc');
        px(ctx, 4, 5, 4, 2, '#7dd3fc');
      } else if (id === 'golden_mole') {
        px(ctx, 2, 4, 8, 5, '#fbbf24');
        px(ctx, 8, 5, 2, 2, '#ff6b6b');
        px(ctx, 3, 8, 2, 2, '#d97706');
        px(ctx, 7, 8, 2, 2, '#d97706');
      } else {
        // crust_heart
        px(ctx, 3, 3, 6, 6, '#ff456a');
        px(ctx, 4, 2, 4, 8, '#ff456a');
        px(ctx, 5, 4, 2, 4, '#ffd66b');
      }
      break;
    }

    default: {
      if (id === 'utility_belt') {
        px(ctx, 1, 4, 10, 3, '#784c28');
        px(ctx, 2, 6, 3, 3, '#9a6234');
        px(ctx, 7, 6, 3, 3, '#9a6234');
        px(ctx, 5, 4, 2, 3, '#ffd66b'); // 금색 버클
        break;
      }
      if (id === 'overheat_core') {
        // 불꽃처럼 과열된 고대 기계 코어
        px(ctx, 2, 2, 8, 8, '#3b1510');
        px(ctx, 3, 1, 6, 10, '#7c2d12');
        px(ctx, 1, 3, 10, 6, '#7c2d12');
        px(ctx, 3, 3, 6, 6, '#ff5a26');
        px(ctx, 4, 4, 4, 4, '#ffb347');
        px(ctx, 5, 5, 2, 2, '#fff8c4');
        px(ctx, 2, 5, 1, 2, '#ffd66b');
        px(ctx, 9, 5, 1, 2, '#ffd66b');
        px(ctx, 5, 2, 2, 1, '#ffd66b');
        px(ctx, 5, 9, 2, 1, '#ffd66b');
        break;
      }
      // 탐험/특수 장비
      px(ctx, 2, 2, 8, 8, '#1e293b');
      px(ctx, 3, 3, 6, 6, rColor);
      px(ctx, 4, 4, 4, 4, '#0f172a');
      px(ctx, 5, 5, 2, 2, '#ffffff');
      break;
    }
  }
}

/** 모든 아이템 및 HUD용 소형 픽셀 아이콘 등록 */
export function generateItemTextures(scene: Phaser.Scene): void {
  for (const id of ALL_ITEM_IDS) {
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 24;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    drawItemIcon(ctx, id);
    scene.textures.addCanvas(`item_${id}`, c);
  }

  // UI 하트 아이콘 (16×16)
  {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d')!;
    const h = (x: number, y: number, w: number, hh: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(x * 2, y * 2, w * 2, hh * 2);
    };
    h(1, 2, 2, 2, '#ff456a');
    h(5, 2, 2, 2, '#ff456a');
    h(0, 3, 8, 2, '#ff456a');
    h(1, 5, 6, 1, '#e11d48');
    h(2, 6, 4, 1, '#be123c');
    h(3, 7, 2, 1, '#9f1239');
    h(1, 2, 1, 1, '#ffccd5');
    scene.textures.addCanvas('ui_heart', c);
  }

  // UI 골드 코인 (16×16)
  {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d')!;
    const h = (x: number, y: number, w: number, hh: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(x * 2, y * 2, w * 2, hh * 2);
    };
    h(2, 1, 4, 6, '#f59e0b');
    h(1, 2, 6, 4, '#ffd66b');
    h(3, 2, 2, 4, '#fff4b8');
    scene.textures.addCanvas('ui_coin', c);
  }

  // UI 미사일 아이콘 (24×12)
  {
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 12;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ff8c32';
    ctx.fillRect(0, 4, 5, 4);
    ctx.fillStyle = '#ffd66b';
    ctx.fillRect(2, 5, 3, 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(5, 3, 13, 6);
    ctx.fillStyle = '#ff456a';
    ctx.fillRect(18, 4, 4, 4);
    ctx.fillRect(22, 5, 2, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(5, 1, 3, 2);
    ctx.fillRect(5, 9, 3, 2);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(13, 3, 2, 6);
    scene.textures.addCanvas('ui_missile', c);
  }

  // 파티클 4×4 사각 도트
  {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
    scene.textures.addCanvas('dot_px', c);
  }

  // 원형 부드러운 글로우 (빛/아이템 감지용)
  {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    scene.textures.addCanvas('glow_soft', c);
  }
}
