import Phaser from 'phaser';
import './style.css';
import { BootScene } from './scenes/BootScene';
import { CollectionScene } from './scenes/CollectionScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { EndingScene } from './scenes/EndingScene';
import { GameScene } from './scenes/GameScene';
import { IntroScene } from './scenes/IntroScene';
import { PreloadScene } from './scenes/PreloadScene';
import { StashScene } from './scenes/StashScene';
import { TitleScene } from './scenes/TitleScene';
import { UIScene } from './scenes/UIScene';
import { UpgradeScene } from './scenes/UpgradeScene';
import { getTargetViewportSize } from './utils/viewport';

// LAST DIG (최후의 굴착) Phaser 3 엔트리포인트

const initialVp = getTargetViewportSize();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: initialVp.w,
  height: initialVp.h,
  backgroundColor: '#080a0f',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  input: {
    activePointers: 4,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    PreloadScene,
    TitleScene,
    IntroScene,
    GameScene,
    UIScene,
    CutsceneScene,
    UpgradeScene,
    StashScene,
    CollectionScene,
    EndingScene,
  ],
};

// 브라우저 기본 우클릭 방지 (아이템 사용 조작 보호)
new Phaser.Game(config);
