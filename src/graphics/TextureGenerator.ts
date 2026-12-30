import { generateTileTextures } from './TileTextures';
import { generateCharacterTextures } from './CharacterSprites';
import { generateItemTextures } from './ItemSprites';

// 모든 절차적 픽셀아트 텍스처 일괄 생성 엔트리포인트
export function generateAllTextures(scene: Phaser.Scene): void {
  generateTileTextures(scene);
  generateCharacterTextures(scene);
  generateItemTextures(scene);
}
