import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './theme.js';

/**
 * Draws the Qyubit-inspired cosmic dark arcade background:
 * deep midnight navy (#000216), layered electric blue & purple ambient glows,
 * subtle tech grid lines, and twinkling star particles.
 */
export function drawQyubitBackground(scene) {
  const bg = scene.add.graphics();

  // Deep cosmic gradient bands
  bg.fillGradientStyle(0x020624, 0x020624, 0x000216, 0x000216, 1);
  bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Ambient electric blue glow behind top/grid
  bg.fillStyle(COLORS.blue, 0.14);
  bg.fillCircle(GAME_WIDTH * 0.5, 220, 270);
  bg.fillStyle(COLORS.blue, 0.08);
  bg.fillCircle(GAME_WIDTH * 0.5, 220, 340);

  // Ambient neon purple glow behind bottom/wheel
  bg.fillStyle(COLORS.bgGlowPurple, 0.52);
  bg.fillCircle(GAME_WIDTH * 0.5, 760, 290);
  bg.fillStyle(COLORS.blue, 0.12);
  bg.fillCircle(GAME_WIDTH * 0.5, 760, 210);

  // Subtle Qyubit cyber grid lines
  bg.lineStyle(1, COLORS.blueLight, 0.055);
  const step = 45;
  for (let x = step; x < GAME_WIDTH; x += step) {
    bg.lineBetween(x, 0, x, GAME_HEIGHT);
  }
  for (let y = step; y < GAME_HEIGHT; y += step) {
    bg.lineBetween(0, y, GAME_WIDTH, y);
  }

  // Subtle geometric arcade horizon waves at bottom
  bg.fillStyle(0x0b1033, 0.72);
  bg.beginPath();
  bg.moveTo(0, 660);
  bg.lineTo(120, 610);
  bg.lineTo(250, 665);
  bg.lineTo(410, 600);
  bg.lineTo(GAME_WIDTH, 650);
  bg.lineTo(GAME_WIDTH, GAME_HEIGHT);
  bg.lineTo(0, GAME_HEIGHT);
  bg.closePath();
  bg.fillPath();

  bg.lineStyle(1.5, COLORS.blue, 0.25);
  bg.beginPath();
  bg.moveTo(0, 660);
  bg.lineTo(120, 610);
  bg.lineTo(250, 665);
  bg.lineTo(410, 600);
  bg.lineTo(GAME_WIDTH, 650);
  bg.strokePath();

  // Twinkling stars
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 97 + 43) % (GAME_WIDTH - 40)) + 20;
    const sy = ((i * 151 + 70) % (GAME_HEIGHT - 120)) + 60;
    const r = i % 4 === 0 ? 2.2 : 1.3;
    const star = scene.add.circle(sx, sy, r, i % 3 === 0 ? 0x60a5fa : 0xffffff, 0.45);
    scene.tweens.add({
      targets: star,
      alpha: { from: 0.15, to: 0.75 },
      duration: 1400 + (i % 5) * 450,
      yoyo: true,
      repeat: -1,
      delay: i * 110,
    });
  }
}

/**
 * Draws a crisp vector emerald gem icon centered at (0, 0).
 */
export function drawGemIcon(graphics, x = 0, y = 0, scale = 1) {
  const s = scale;
  graphics.fillStyle(0x1bd741, 1);
  graphics.beginPath();
  graphics.moveTo(x, y - 11 * s);
  graphics.lineTo(x + 10 * s, y - 4 * s);
  graphics.lineTo(x + 7 * s, y + 9 * s);
  graphics.lineTo(x, y + 12 * s);
  graphics.lineTo(x - 7 * s, y + 9 * s);
  graphics.lineTo(x - 10 * s, y - 4 * s);
  graphics.closePath();
  graphics.fillPath();

  // Highlight facet
  graphics.fillStyle(0x86efac, 0.75);
  graphics.beginPath();
  graphics.moveTo(x, y - 11 * s);
  graphics.lineTo(x + 5 * s, y - 3 * s);
  graphics.lineTo(x, y + 1 * s);
  graphics.lineTo(x - 5 * s, y - 3 * s);
  graphics.closePath();
  graphics.fillPath();
}

/**
 * Draws a crisp vector shuffle icon centered at (0, 0).
 */
export function drawShuffleIcon(graphics, color = 0x94a3b8) {
  graphics.lineStyle(3.2, color, 1);
  // Path 1: bottom-left to top-right
  graphics.beginPath();
  graphics.moveTo(-14, 9);
  graphics.lineTo(-4, 9);
  graphics.lineTo(5, -9);
  graphics.lineTo(14, -9);
  graphics.strokePath();

  // Path 2: top-left to bottom-right
  graphics.beginPath();
  graphics.moveTo(-14, -9);
  graphics.lineTo(-4, -9);
  graphics.lineTo(5, 9);
  graphics.lineTo(14, 9);
  graphics.strokePath();

  // Arrowheads
  graphics.fillStyle(color, 1);
  graphics.fillTriangle(11, -14, 18, -9, 11, -4);
  graphics.fillTriangle(11, 4, 18, 9, 11, 14);
}
