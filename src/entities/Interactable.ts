import { PIXEL_FONT, TILE_SIZE } from '../config';
import { RELIC_DEFS } from '../data/relics';
import type { RuinInstance } from '../types';

// 유물 제단 및 1,000m 최종 생존 시설 상호작용 오브젝트 매니저

export interface InteractableObject {
  ruin: RuinInstance;
  sprite: Phaser.GameObjects.Image;
  gemSprite?: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  barrierGfx?: Phaser.GameObjects.Graphics;
  promptText: Phaser.GameObjects.Text;
  x: number;
  y: number;
}

export class InteractableManager {
  readonly objects: InteractableObject[] = [];
  private time = 0;

  constructor(scene: Phaser.Scene, ruins: RuinInstance[]) {
    for (const ruin of ruins) {
      if (!ruin.isFacility && !ruin.relicId) continue;
      const x = ruin.pedestalTx * TILE_SIZE + TILE_SIZE / 2;
      const y = ruin.pedestalTy * TILE_SIZE + TILE_SIZE / 2;

      const isFac = !!ruin.isFacility;
      const sprite = scene.add
        .image(x, isFac ? y - 16 : y, isFac ? 'console_final' : 'pedestal_relic')
        .setDepth(12);

      const glowColor = isFac
        ? 0x4fd1c5
        : ruin.relicId
          ? RELIC_DEFS[ruin.relicId].color
          : 0xffd66b;

      const glow = scene.add
        .image(x, isFac ? y - 20 : y - 18, 'glow_soft')
        .setTint(glowColor)
        .setScale(isFac ? 2.6 : 1.35)
        .setAlpha(0.55)
        .setDepth(11)
        .setBlendMode(Phaser.BlendModes.ADD);

      let gemSprite: Phaser.GameObjects.Image | undefined;
      let barrierGfx: Phaser.GameObjects.Graphics | undefined;
      if (!isFac && ruin.relicId) {
        gemSprite = scene.add
          .image(x, y - 20, `item_${ruin.relicId}`)
          .setScale(1.0)
          .setDepth(13);
        if (ruin.unlocked === false) {
          barrierGfx = scene.add.graphics().setDepth(15).setBlendMode(Phaser.BlendModes.ADD);
        }
      }

      const initialPrompt = isFac
        ? '[E] 생존 장치 가동'
        : ruin.unlocked === false
          ? '[봉인됨] 바닥 문양 발판을 모두 밟으세요'
          : '[E] 유물 획득';
      const promptText = scene.add
        .text(x, isFac ? y - 62 : y - 50, initialPrompt, {
          fontFamily: PIXEL_FONT,
          fontSize: '11px',
          color: ruin.unlocked === false ? '#ff8c32' : '#ffd66b',
          backgroundColor: 'rgba(8,12,18,0.88)',
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(62)
        .setVisible(false);

      this.objects.push({
        ruin,
        sprite,
        gemSprite,
        glow,
        barrierGfx,
        promptText,
        x,
        y,
      });
    }
  }

  update(dt: number, playerX: number, playerY: number): InteractableObject | null {
    this.time += dt;
    let closest: InteractableObject | null = null;
    let closestDist = 66;

    for (const obj of this.objects) {
      if (obj.ruin.pedestalCollected && !obj.ruin.isFacility) {
        obj.gemSprite?.setVisible(false);
        obj.barrierGfx?.clear();
        obj.glow.setAlpha(0.12);
        obj.promptText.setVisible(false);
        continue;
      }

      const pulse = 0.75 + 0.25 * Math.sin(this.time * 3.5);
      obj.glow.setAlpha((obj.ruin.isFacility ? 0.6 : 0.55) * pulse);
      if (obj.gemSprite) {
        obj.gemSprite.y = obj.y - 20 + Math.sin(this.time * 3.2) * 4;
      }

      // 봉인 상태에 따른 배리어 및 안내 문구 갱신
      if (!obj.ruin.isFacility && obj.barrierGfx) {
        const g = obj.barrierGfx;
        g.clear();
        if (obj.ruin.unlocked === false) {
          const ba = 0.35 + 0.25 * Math.sin(this.time * 5.2);
          g.lineStyle(2, 0xff8c32, ba + 0.25);
          g.strokeRect(obj.x - 16, obj.y - 38, 32, 36);
          g.fillStyle(0xff8c32, ba * 0.3);
          g.fillRect(obj.x - 15, obj.y - 37, 30, 34);
          obj.promptText.setText('[봉인됨] 바닥 문양 발판을 모두 밟으세요');
          obj.promptText.setColor('#ff8c32');
        } else {
          obj.promptText.setText('[E] 유물 획득');
          obj.promptText.setColor('#ffd66b');
        }
      }

      const d = Math.hypot(playerX - obj.x, playerY - obj.y);
      const isNear = d < 66;
      obj.promptText.setVisible(isNear);
      if (isNear && d < closestDist) {
        closestDist = d;
        closest = obj;
      }
    }

    return closest;
  }

  destroy(): void {
    for (const obj of this.objects) {
      obj.sprite.destroy();
      obj.gemSprite?.destroy();
      obj.glow.destroy();
      obj.barrierGfx?.destroy();
      obj.promptText.destroy();
    }
    this.objects.length = 0;
  }
}
