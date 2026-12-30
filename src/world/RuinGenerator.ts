import { SURFACE_Y, TARGET_DEPTH, WORLD_HEIGHT, WORLD_WIDTH } from '../config';
import { RELIC_DEFS } from '../data/relics';
import { BlockId, type RelicId, type RuinInstance } from '../types';
import { SeededRandom } from '../utils/prng';
import type { WorldState } from './WorldState';

// 고대 유적(핵심 유물 3곳), 히든 코어 금고, 1,000m 최종 생존 시설 생성기

function carveRuinChamber(
  world: WorldState,
  rng: SeededRandom,
  x: number,
  y: number,
  w: number,
  h: number,
  wallBlock: BlockId,
  glyphChance = 0.22
): void {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (!world.inBounds(tx, ty)) continue;
      const isBorder = dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1;
      if (isBorder) {
        const useGlyph = dy === 0 || (dy === Math.floor(h / 2) && (dx === 0 || dx === w - 1));
        world.setTile(
          tx,
          ty,
          useGlyph && rng.chance(glyphChance + 0.2) ? BlockId.RUIN_GLYPH : wallBlock,
          rng.int(0, 3)
        );
      } else {
        world.setTile(tx, ty, BlockId.AIR);
      }
    }
  }
  // 좌우 접근 가능한 출입구 구멍 뚫기
  const midY = y + h - 3;
  world.setTile(x, midY, BlockId.AIR);
  world.setTile(x, midY + 1, BlockId.AIR);
  world.setTile(x + w - 1, midY, BlockId.AIR);
  world.setTile(x + w - 1, midY + 1, BlockId.AIR);
  // 천장 중앙 입구도 표시
  const midX = x + Math.floor(w / 2);
  world.setTile(midX, y, BlockId.RUIN_GLYPH, 0);
}

export function generateRuinsAndFacility(world: WorldState, rng: SeededRandom): void {
  const coreRelics: RelicId[] = ['sun_shard', 'moon_shard', 'star_shard'];

  // 1. 핵심 유물 유적 3곳
  coreRelics.forEach((relicId, i) => {
    const def = RELIC_DEFS[relicId];
    const w = 12;
    const h = 7;
    const x = rng.int(6, WORLD_WIDTH - w - 6);
    const depth = rng.int(def.minDepth + 20, def.maxDepth - 25);
    const y = SURFACE_Y + depth;

    carveRuinChamber(
      world,
      rng,
      x,
      y,
      w,
      h,
      relicId === 'star_shard' ? BlockId.ANCIENT_METAL : BlockId.RUIN_BRICK,
      0.28
    );

    const ptx = x + Math.floor(w / 2);
    const pty = y + h - 2;

    // 보물상자 1개 동반 배치 (스위치와 겹치지 않도록 좌측 안쪽에 배치)
    world.setTile(x + 1, pty, BlockId.CHEST, 0);
    world.hiddenItems.set(world.toIndex(x + 1, pty), {
      tx: x + 1,
      ty: pty,
      itemId: i === 0 ? 'ancient_clock' : i === 1 ? 'energy_drink' : 'large_dynamite',
      rarity: i === 0 ? 'legendary' : i === 1 ? 'uncommon' : 'rare',
      amount: 1,
      revealed: false,
      sourceBlock: 'chest',
    });

    // 제단 위치에 유물 빛 감지 스팟 등록
    world.hiddenItems.set(world.toIndex(ptx, pty), {
      tx: ptx,
      ty: pty,
      itemId: relicId,
      rarity: 'relic',
      amount: 1,
      revealed: false,
      sourceBlock: 'relic',
    });

    // 양쪽 기둥 마커
    world.propMarkers.push({ tx: x + 4, ty: pty, kind: 'pillar' });
    world.propMarkers.push({ tx: x + w - 5, ty: pty, kind: 'pillar' });

    const ruin: RuinInstance = {
      id: `ruin_${relicId}`,
      name: def.ruinName,
      subtitle: def.memoryLines[0],
      relicId,
      x,
      y,
      width: w,
      height: h,
      discovered: false,
      pedestalTx: ptx,
      pedestalTy: pty,
      pedestalCollected: false,
      unlocked: false,
      switches: [
        { id: `sw_${relicId}_l`, tx: x + 2, ty: pty, activated: false },
        { id: `sw_${relicId}_r`, tx: x + w - 3, ty: pty, activated: false },
      ],
      traps: [
        { tx: ptx - 2, ty: pty, period: 3.4, phaseOffset: 0 },
        { tx: ptx + 2, ty: pty, period: 3.4, phaseOffset: 1.7 },
      ],
    };
    world.ruins.push(ruin);
  });

  // 2. 히든 유물 금고 (고대 문명의 코어)
  {
    const def = RELIC_DEFS.ancient_core;
    const w = 10;
    const h = 6;
    const x = rng.int(6, WORLD_WIDTH - w - 6);
    const y = SURFACE_Y + rng.int(def.minDepth, def.maxDepth);
    carveRuinChamber(world, rng, x, y, w, h, BlockId.ANCIENT_METAL, 0.35);

    const ptx = x + Math.floor(w / 2);
    const pty = y + h - 2;
    world.hiddenItems.set(world.toIndex(ptx, pty), {
      tx: ptx,
      ty: pty,
      itemId: 'ancient_core',
      rarity: 'mythic',
      amount: 1,
      revealed: false,
      sourceBlock: 'relic',
    });

    const coreRuin: RuinInstance = {
      id: 'ruin_ancient_core',
      name: def.ruinName,
      subtitle: '오래된 봉인의 흔적이 남아 있다.',
      relicId: 'ancient_core',
      x,
      y,
      width: w,
      height: h,
      discovered: false,
      isCoreVault: true,
      pedestalTx: ptx,
      pedestalTy: pty,
      pedestalCollected: false,
      unlocked: false,
      switches: [
        { id: 'sw_core_l', tx: x + 2, ty: pty, activated: false },
        { id: 'sw_core_r', tx: x + w - 3, ty: pty, activated: false },
      ],
      traps: [
        { tx: ptx - 2, ty: pty, period: 3.4, phaseOffset: 0.4 },
        { tx: ptx + 2, ty: pty, period: 3.4, phaseOffset: 2.1 },
      ],
    };
    world.ruins.push(coreRuin);
    world.coreVaultRuin = coreRuin;
  }

  // 3. 소형 폐광 쉼터 2곳 (다양성 및 탐색 재미)
  for (let i = 0; i < 2; i++) {
    const x = rng.int(6, WORLD_WIDTH - 16);
    const y = SURFACE_Y + (i === 0 ? rng.int(110, 170) : rng.int(210, 260));
    for (let dy = 0; dy < 5; dy++) {
      for (let dx = 0; dx < 9; dx++) {
        world.setTile(x + dx, y + dy, BlockId.AIR);
      }
    }
    world.propMarkers.push({ tx: x + 1, ty: y + 4, kind: 'beam' });
    world.propMarkers.push({ tx: x + 7, ty: y + 4, kind: 'beam' });
    world.placedTorches.add(world.toIndex(x + 4, y + 3));
  }

  // 4. 지하 1,000m 최종 고대 생존 시설
  {
    const w = 22;
    const h = 9;
    const x = Math.floor((WORLD_WIDTH - w) / 2);
    const y = SURFACE_Y + TARGET_DEPTH - 5; // 995 ~ 1004m 구간
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        const isFloor = dy === h - 1;
        const isWall = dx === 0 || dx === w - 1;
        const isCeil = dy === 0;
        if (isFloor) {
          world.setTile(tx, ty, BlockId.BEDROCK, 0);
        } else if (isWall) {
          world.setTile(tx, ty, dy % 2 === 0 ? BlockId.RUIN_GLYPH : BlockId.ANCIENT_METAL, 0);
        } else if (isCeil) {
          // 중앙 4칸은 위에서 바로 내려올 수 있도록 열어둠
          if (dx >= 9 && dx <= 12) {
            world.setTile(tx, ty, BlockId.AIR);
          } else {
            world.setTile(tx, ty, dx % 3 === 0 ? BlockId.RUIN_GLYPH : BlockId.ANCIENT_METAL, 1);
          }
        } else {
          world.setTile(tx, ty, BlockId.AIR);
        }
      }
    }

    // 시설 조명용 문양/수정 배치
    world.setTile(x + 2, y + 2, BlockId.GLOW_CRYSTAL, 0);
    world.setTile(x + w - 3, y + 2, BlockId.GLOW_CRYSTAL, 0);
    world.placedTorches.add(world.toIndex(x + 6, y + h - 3));
    world.placedTorches.add(world.toIndex(x + w - 7, y + h - 3));

    const ptx = x + Math.floor(w / 2);
    const pty = y + h - 2;

    const facility: RuinInstance = {
      id: 'final_facility',
      name: '최후의 생존 시설',
      subtitle: '이전 인류가 남긴 지하 방주의 문이 열려 있다.',
      x,
      y,
      width: w,
      height: h,
      discovered: false,
      isFacility: true,
      pedestalTx: ptx,
      pedestalTy: pty,
      pedestalCollected: false,
      unlocked: true,
    };
    world.ruins.push(facility);
    world.facilityRuin = facility;

    // 최하단 기반암 마감
    for (let ty = WORLD_HEIGHT - 4; ty < WORLD_HEIGHT; ty++) {
      for (let tx = 0; tx < WORLD_WIDTH; tx++) {
        world.setTile(tx, ty, BlockId.BEDROCK, (tx + ty) % 4);
      }
    }
  }

  // 5. 금지된 거래(도박) 제단 소형 방 7곳 (어둠 속 보라색 영웅 등급 빛으로 유혹!)
  // 첫 번째 거대 단층(62~75m) 아래(85m~)부터 배치
  const altarDepthBands: [number, number][] = [
    [85, 145],
    [160, 250],
    [290, 390],
    [420, 520],
    [550, 650],
    [680, 770],
    [790, 870],
  ];
  altarDepthBands.forEach(([minD, maxD], idx) => {
    const w = 5;
    const h = 4;
    const x = rng.int(5, WORLD_WIDTH - w - 5);
    const y = SURFACE_Y + rng.int(minD, maxD);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        const isBorder = dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1;
        if (isBorder) {
          if (world.getTile(tx, ty) === BlockId.AIR) {
            world.setTile(tx, ty, BlockId.RUIN_BRICK, rng.int(0, 3));
          }
        } else {
          world.setTile(tx, ty, BlockId.AIR);
        }
      }
    }
    const atx = x + 2;
    const aty = y + 2;
    world.gambleAltars.push({
      id: `altar_${idx}`,
      tx: atx,
      ty: aty,
      used: false,
    });
    // 벽 너머에서도 보라색 빛이 새어 나오도록 hiddenItems에 등록
    world.hiddenItems.set(world.toIndex(atx, aty), {
      tx: atx,
      ty: aty,
      itemId: 'lucky_coin',
      rarity: 'epic',
      amount: 1,
      revealed: false,
      sourceBlock: 'relic',
    });
  });
}
