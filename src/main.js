import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './game/theme.js';
import { MenuScene } from './scenes/MenuScene.js';
import { GameScene } from './scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: COLORS.bgDeepHex,
  antialias: true,
  roundPixels: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  scene: [MenuScene, GameScene],
};

// Wait briefly for web fonts if supported so Phaser text renders crisply
const startGame = () => {
  new Phaser.Game(config);
};

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(startGame).catch(startGame);
} else {
  startGame();
}
