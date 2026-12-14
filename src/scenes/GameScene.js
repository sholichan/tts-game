import Phaser from 'phaser';
import { LEVELS } from '../data/levels.js';
import { WordConnectEngine } from '../game/WordConnectEngine.js';
import {
  addGems,
  incrementBonusWords,
  loadProgress,
  markLevelCompleted,
  spendGems,
} from '../game/storage.js';
import {
  COLORS,
  FONT_DISPLAY,
  FONT_SANS,
  GAME_HEIGHT,
  GAME_WIDTH,
} from '../game/theme.js';
import {
  drawGemIcon,
  drawQyubitBackground,
  drawShuffleIcon,
} from '../game/uiHelpers.js';

const WHEEL_X = GAME_WIDTH / 2;
const WHEEL_Y = 762;
const WHEEL_RADIUS = 136;
const NODE_ORBIT = 92;
const NODE_RADIUS = 30;

const COST_HINT_RANDOM = 100;
const COST_HINT_TARGET = 200;
const GIFT_COOLDOWN_SEC = 20;
const GIFT_REWARD = 50;

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  init(data) {
    const levelId = data?.levelId ?? LEVELS[0].id;
    this.level = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    this.engine = new WordConnectEngine(this.level);

    const progress = loadProgress();
    this.gems = progress.gems;
    this.totalBonusWords = progress.totalBonusWords;

    this.wheelLetters = [...this.level.letters];
    this.wheelNodes = [];
    this.selectedIndices = [];
    this.isDragging = false;
    this.dragPoint = null;
    this.targetHintMode = false;
    this.isCompleted = false;
    this.giftSecondsLeft = GIFT_COOLDOWN_SEC;

    this.cellViews = new Map();
    this.activeModal = null;
  }

  create() {
    this.cameras.main.setBackgroundColor(COLORS.bgDeepHex);
    drawQyubitBackground(this);

    this._buildTopHUD();
    this._buildGrid();
    this._buildWordPreview();
    this._buildWheel();
    this._buildCornerButtons();
    this._bindInputs();

    // Gift countdown timer
    this.giftTimer = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.giftSecondsLeft > 0) {
          this.giftSecondsLeft -= 1;
          this._updateGiftBadge();
        }
      },
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this._keyHandler) {
        window.removeEventListener('keydown', this._keyHandler);
        this._keyHandler = null;
      }
    });

    this._renderGrid();
  }

  // ---------------------------------------------------------------------------
  // TOP HUD
  // ---------------------------------------------------------------------------
  _buildTopHUD() {
    // Gems pill
    const gemG = this.add.graphics();
    gemG.fillStyle(COLORS.surface, 0.92);
    gemG.fillRoundedRect(16, 18, 128, 38, 19);
    gemG.lineStyle(1.5, COLORS.border, 1);
    gemG.strokeRoundedRect(16, 18, 128, 38, 19);
    drawGemIcon(gemG, 38, 37, 0.9);

    this.gemsText = this.add
      .text(58, 37, this.gems.toLocaleString('id-ID'), {
        fontFamily: FONT_DISPLAY,
        fontSize: '19px',
        color: COLORS.textWhite,
      })
      .setOrigin(0, 0.5);

    // Bonus Words (W) pill
    const wG = this.add.graphics();
    wG.fillStyle(COLORS.surface, 0.92);
    wG.fillRoundedRect(154, 18, 96, 38, 19);
    wG.lineStyle(1.5, COLORS.border, 1);
    wG.strokeRoundedRect(154, 18, 96, 38, 19);
    wG.fillStyle(COLORS.blue, 1);
    wG.fillCircle(176, 37, 13);

    this.add
      .text(176, 37, 'W', {
        fontFamily: FONT_DISPLAY,
        fontSize: '15px',
        color: COLORS.textWhite,
      })
      .setOrigin(0.5);

    this.bonusCountText = this.add
      .text(197, 37, String(this.totalBonusWords), {
        fontFamily: FONT_DISPLAY,
        fontSize: '19px',
        color: COLORS.textWhite,
      })
      .setOrigin(0, 0.5);

    // Level pill (center-right)
    const lvBg = this.add.graphics();
    lvBg.fillStyle(COLORS.surfaceLight, 0.88);
    lvBg.fillRoundedRect(GAME_WIDTH - 168, 22, 92, 30, 15);
    lvBg.lineStyle(1.2, COLORS.blue, 0.7);
    lvBg.strokeRoundedRect(GAME_WIDTH - 168, 22, 92, 30, 15);

    this.add
      .text(GAME_WIDTH - 122, 37, `LEVEL ${this.level.id}`, {
        fontFamily: FONT_DISPLAY,
        fontSize: '14px',
        color: COLORS.textBlue,
      })
      .setOrigin(0.5);

    // Settings / Menu button (top right)
    const menuBtn = this.add.container(GAME_WIDTH - 38, 37);
    const menuBg = this.add.graphics();
    const drawMenuBtn = (hovered) => {
      menuBg.clear();
      menuBg.fillStyle(hovered ? COLORS.surfaceLight : COLORS.surface, 0.95);
      menuBg.fillCircle(0, 0, 21);
      menuBg.lineStyle(1.5, hovered ? COLORS.blue : COLORS.border, 1);
      menuBg.strokeCircle(0, 0, 21);
    };
    drawMenuBtn(false);
    menuBtn.add(menuBg);

    menuBtn.add(
      this.add
        .text(0, 0, '⚙', {
          fontFamily: FONT_SANS,
          fontSize: '21px',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );

    const hit = this.add.zone(0, 0, 44, 44).setInteractive({ useHandCursor: true });
    menuBtn.add(hit);
    hit.on('pointerover', () => drawMenuBtn(true));
    hit.on('pointerout', () => drawMenuBtn(false));
    hit.on('pointerup', () => this._openSettingsModal());
  }

  // ---------------------------------------------------------------------------
  // CROSSWORD GRID
  // ---------------------------------------------------------------------------
  _buildGrid() {
    const areaTop = 82;
    const areaHeight = 416;
    const maxWidth = GAME_WIDTH - 36;
    const gap = 5;

    const tileW = Math.floor(
      (maxWidth - (this.level.cols - 1) * gap) / this.level.cols
    );
    const tileH = Math.floor(
      (areaHeight - (this.level.rows - 1) * gap) / this.level.rows
    );
    this.tileSize = Math.min(tileW, tileH, 52);

    const gridW = this.level.cols * this.tileSize + (this.level.cols - 1) * gap;
    const gridH = this.level.rows * this.tileSize + (this.level.rows - 1) * gap;
    const startX = Math.floor((GAME_WIDTH - gridW) / 2);
    const startY = Math.floor(areaTop + (areaHeight - gridH) / 2);

    const letterFontSize = Math.max(20, Math.floor(this.tileSize * 0.56));

    for (let r = 0; r < this.level.rows; r++) {
      for (let c = 0; c < this.level.cols; c++) {
        const cell = this.engine.getCell(r, c);
        if (!cell.solution) continue;

        const cx = startX + c * (this.tileSize + gap) + this.tileSize / 2;
        const cy = startY + r * (this.tileSize + gap) + this.tileSize / 2;

        const container = this.add.container(cx, cy);
        const bg = this.add.graphics();
        container.add(bg);

        const letterText = this.add
          .text(0, 1, '', {
            fontFamily: FONT_DISPLAY,
            fontSize: `${letterFontSize}px`,
            color: COLORS.textWhite,
          })
          .setOrigin(0.5);
        container.add(letterText);

        const hit = this.add
          .zone(0, 0, this.tileSize, this.tileSize)
          .setInteractive({ useHandCursor: true });
        container.add(hit);

        hit.on('pointerdown', () => {
          if (this.targetHintMode && !this.isCompleted && !this.activeModal) {
            this._applyTargetHint(r, c);
          }
        });

        this.cellViews.set(`${r},${c}`, { container, bg, letterText });
      }
    }

    // Target hint helper banner (hidden until hammer mode active)
    this.targetBanner = this.add.container(GAME_WIDTH / 2, 514).setVisible(false);
    const tbBg = this.add.graphics();
    tbBg.fillStyle(COLORS.orange, 0.95);
    tbBg.fillRoundedRect(-176, -16, 352, 32, 16);
    this.targetBanner.add(tbBg);
    this.targetBanner.add(
      this.add
        .text(0, 0, '🔨 Ketuk kotak kosong untuk membuka huruf', {
          fontFamily: FONT_SANS,
          fontSize: '12.5px',
          fontStyle: '700',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );
  }

  _renderGrid() {
    const half = this.tileSize / 2;

    this.cellViews.forEach((view, key) => {
      const [r, c] = key.split(',').map(Number);
      const cell = this.engine.getCell(r, c);

      view.bg.clear();
      // Drop shadow
      view.bg.fillStyle(0x000000, 0.32);
      view.bg.fillRoundedRect(-half, -half + 3, this.tileSize, this.tileSize, 8);

      if (cell.solved) {
        // Solved tile: vibrant Qyubit purple with glowing rim
        view.bg.fillStyle(COLORS.tileSolved, 1);
        view.bg.fillRoundedRect(-half, -half, this.tileSize, this.tileSize, 8);
        view.bg.lineStyle(1.8, COLORS.tileSolvedBorder, 0.95);
        view.bg.strokeRoundedRect(-half, -half, this.tileSize, this.tileSize, 8);
        view.letterText.setText(cell.solution);
        view.letterText.setColor(COLORS.textWhite);
      } else if (cell.revealed) {
        // Single hint-revealed tile: crisp bright tile with dark letter (matches screenshot!)
        view.bg.fillStyle(COLORS.tileEmpty, 1);
        view.bg.fillRoundedRect(-half, -half, this.tileSize, this.tileSize, 8);
        view.bg.lineStyle(1.8, COLORS.blueLight, 1);
        view.bg.strokeRoundedRect(-half, -half, this.tileSize, this.tileSize, 8);
        view.letterText.setText(cell.solution);
        view.letterText.setColor(COLORS.textDark);
      } else {
        // Hidden empty tile
        const isTarget = this.targetHintMode;
        view.bg.fillStyle(isTarget ? 0xfff7ed : COLORS.tileEmpty, isTarget ? 1 : 0.92);
        view.bg.fillRoundedRect(-half, -half, this.tileSize, this.tileSize, 8);
        view.bg.lineStyle(
          isTarget ? 2.5 : 1.5,
          isTarget ? COLORS.tileTarget : COLORS.tileEmptyBorder,
          1
        );
        view.bg.strokeRoundedRect(-half, -half, this.tileSize, this.tileSize, 8);
        view.letterText.setText('');
      }
    });
  }

  // ---------------------------------------------------------------------------
  // LIVE WORD PREVIEW PILL
  // ---------------------------------------------------------------------------
  _buildWordPreview() {
    this.previewContainer = this.add.container(GAME_WIDTH / 2, 560).setDepth(20);
    this.previewBg = this.add.graphics();
    this.previewText = this.add
      .text(0, 1, '', {
        fontFamily: FONT_DISPLAY,
        fontSize: '26px',
        color: COLORS.textWhite,
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.previewContainer.add([this.previewBg, this.previewText]);
    this.previewContainer.setVisible(false);
  }

  _updateWordPreview(overrideColor = null) {
    const word = this.selectedIndices.map((i) => this.wheelLetters[i]).join('');
    if (!word) {
      this.previewContainer.setVisible(false);
      return;
    }

    this.previewContainer.setVisible(true);
    this.previewContainer.setAlpha(1);
    this.previewContainer.setX(GAME_WIDTH / 2);
    this.previewText.setText(word);

    const w = Math.max(84, this.previewText.width + 40);
    const h = 44;
    const fill = overrideColor ?? COLORS.blue;

    this.previewBg.clear();
    this.previewBg.fillStyle(fill, 0.28);
    this.previewBg.fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 26);
    this.previewBg.fillStyle(fill, 0.96);
    this.previewBg.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    this.previewBg.lineStyle(1.5, 0xffffff, 0.45);
    this.previewBg.strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
  }

  // ---------------------------------------------------------------------------
  // CIRCULAR LETTER WHEEL (DRAG-TO-CONNECT)
  // ---------------------------------------------------------------------------
  _buildWheel() {
    // Outer neon aura + dark glass wheel base
    const wheelBg = this.add.graphics();
    wheelBg.fillStyle(COLORS.blue, 0.14);
    wheelBg.fillCircle(WHEEL_X, WHEEL_Y, WHEEL_RADIUS + 18);
    wheelBg.fillStyle(COLORS.blue, 0.22);
    wheelBg.fillCircle(WHEEL_X, WHEEL_Y, WHEEL_RADIUS + 8);
    wheelBg.fillStyle(COLORS.wheelBg, 0.95);
    wheelBg.fillCircle(WHEEL_X, WHEEL_Y, WHEEL_RADIUS);
    wheelBg.lineStyle(3, COLORS.wheelRim, 0.95);
    wheelBg.strokeCircle(WHEEL_X, WHEEL_Y, WHEEL_RADIUS);

    // Subtle inner tech ring
    wheelBg.lineStyle(1.2, COLORS.border, 0.65);
    wheelBg.strokeCircle(WHEEL_X, WHEEL_Y, NODE_ORBIT);

    // Dynamic connector line layer (between wheel base and letter nodes)
    this.lineGraphics = this.add.graphics().setDepth(5);

    // Center shuffle button
    const shuffleBtn = this.add.container(WHEEL_X, WHEEL_Y).setDepth(10);
    const shBg = this.add.graphics();
    const drawSh = (hovered) => {
      shBg.clear();
      shBg.fillStyle(hovered ? COLORS.surfaceLight : 0x121426, 1);
      shBg.fillCircle(0, 0, 27);
      shBg.lineStyle(1.5, hovered ? COLORS.blue : COLORS.border, 0.9);
      shBg.strokeCircle(0, 0, 27);
    };
    drawSh(false);
    shuffleBtn.add(shBg);

    const shIcon = this.add.graphics();
    drawShuffleIcon(shIcon, 0x94a3b8);
    shuffleBtn.add(shIcon);

    const shHit = this.add.zone(0, 0, 56, 56).setInteractive({ useHandCursor: true });
    shuffleBtn.add(shHit);
    shHit.on('pointerover', () => drawSh(true));
    shHit.on('pointerout', () => drawSh(false));
    shHit.on('pointerdown', () => {
      if (this.isCompleted || this.activeModal) return;
      this.tweens.add({
        targets: shIcon,
        angle: shIcon.angle + 180,
        duration: 240,
        ease: 'Back.easeOut',
      });
      this._shuffleWheel();
    });

    // Create letter nodes around the circle
    const count = this.wheelLetters.length;
    this.wheelNodes = this.wheelLetters.map((letter, idx) => {
      const pos = this._getNodePosition(idx, count);
      const container = this.add.container(pos.x, pos.y).setDepth(12);

      const bg = this.add.graphics();
      container.add(bg);

      const txt = this.add
        .text(0, 2, letter, {
          fontFamily: FONT_DISPLAY,
          fontSize: '36px',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5);
      container.add(txt);

      const nodeObj = {
        index: idx,
        letter,
        x: pos.x,
        y: pos.y,
        container,
        bg,
        txt,
      };
      this._drawWheelNode(nodeObj, false);
      return nodeObj;
    });
  }

  _getNodePosition(idx, total) {
    // Start from top (-90 deg) and go clockwise
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / total;
    return {
      x: WHEEL_X + Math.cos(angle) * NODE_ORBIT,
      y: WHEEL_Y + Math.sin(angle) * NODE_ORBIT,
    };
  }

  _drawWheelNode(node, active) {
    node.bg.clear();
    if (active) {
      node.bg.fillStyle(COLORS.blue, 0.35);
      node.bg.fillCircle(0, 0, NODE_RADIUS + 6);
      node.bg.fillStyle(COLORS.wheelNodeActive, 1);
      node.bg.fillCircle(0, 0, NODE_RADIUS);
      node.bg.lineStyle(2.5, 0xffffff, 0.9);
      node.bg.strokeCircle(0, 0, NODE_RADIUS);
      node.txt.setColor(COLORS.textWhite);
    } else {
      node.bg.fillStyle(COLORS.surfaceLight, 0.95);
      node.bg.fillCircle(0, 0, NODE_RADIUS);
      node.bg.lineStyle(1.5, COLORS.border, 0.9);
      node.bg.strokeCircle(0, 0, NODE_RADIUS);
      node.txt.setColor(COLORS.textWhite);
    }
  }

  _shuffleWheel() {
    if (this.isDragging) return;
    // Fisher-Yates shuffle on positions
    const count = this.wheelNodes.length;
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    this.wheelNodes.forEach((node, idx) => {
      const target = this._getNodePosition(order[idx], count);
      node.x = target.x;
      node.y = target.y;
      this.tweens.add({
        targets: node.container,
        x: target.x,
        y: target.y,
        duration: 240,
        ease: 'Back.easeOut',
      });
    });
  }

  _drawConnectorLines() {
    this.lineGraphics.clear();
    if (this.selectedIndices.length === 0) return;

    // Outer glow stroke
    this.lineGraphics.lineStyle(14, COLORS.blue, 0.28);
    this.lineGraphics.beginPath();
    this.selectedIndices.forEach((idx, i) => {
      const n = this.wheelNodes[idx];
      if (i === 0) this.lineGraphics.moveTo(n.x, n.y);
      else this.lineGraphics.lineTo(n.x, n.y);
    });
    if (this.isDragging && this.dragPoint) {
      this.lineGraphics.lineTo(this.dragPoint.x, this.dragPoint.y);
    }
    this.lineGraphics.strokePath();

    // Crisp inner neon line
    this.lineGraphics.lineStyle(7, 0x38bdf8, 0.95);
    this.lineGraphics.beginPath();
    this.selectedIndices.forEach((idx, i) => {
      const n = this.wheelNodes[idx];
      if (i === 0) this.lineGraphics.moveTo(n.x, n.y);
      else this.lineGraphics.lineTo(n.x, n.y);
    });
    if (this.isDragging && this.dragPoint) {
      this.lineGraphics.lineTo(this.dragPoint.x, this.dragPoint.y);
    }
    this.lineGraphics.strokePath();
  }

  // ---------------------------------------------------------------------------
  // 4 CORNER ACTION BUTTONS AROUND WHEEL (MATCHING SCREENSHOT)
  // ---------------------------------------------------------------------------
  _buildCornerButtons() {
    // 1. Top-Left: Hammer / Target Hint (200 gems)
    this.hammerBtn = this._createRoundActionButton(58, 650, {
      icon: '🔨',
      cost: COST_HINT_TARGET,
      accent: COLORS.orange,
      onClick: () => this._toggleTargetHintMode(),
    });

    // 2. Top-Right: Lightbulb / Random Hint (100 gems)
    this._createRoundActionButton(GAME_WIDTH - 58, 650, {
      icon: '💡',
      cost: COST_HINT_RANDOM,
      accent: COLORS.blue,
      onClick: () => this._useRandomHint(),
    });

    // 3. Bottom-Left: Bonus Words (W) button
    this.bonusBtn = this.add.container(58, 892);
    const bBg = this.add.graphics();
    bBg.fillStyle(COLORS.surface, 0.95);
    bBg.fillCircle(0, 0, 30);
    bBg.lineStyle(2.5, COLORS.emerald, 0.95);
    bBg.strokeCircle(0, 0, 30);
    this.bonusBtn.add(bBg);

    this.bonusBtn.add(
      this.add
        .text(0, -4, 'W', {
          fontFamily: FONT_DISPLAY,
          fontSize: '22px',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );
    this.bonusLevelBadge = this.add
      .text(0, 14, `0/${this.level.bonusWords.length}`, {
        fontFamily: FONT_SANS,
        fontSize: '10px',
        fontStyle: '800',
        color: COLORS.textEmerald,
      })
      .setOrigin(0.5);
    this.bonusBtn.add(this.bonusLevelBadge);

    const bHit = this.add.zone(0, 0, 64, 64).setInteractive({ useHandCursor: true });
    this.bonusBtn.add(bHit);
    bHit.on('pointerup', () => this._openBonusWordsModal());

    // 4. Bottom-Right: Gift / Free Gems button (with 00:20 timer like screenshot)
    this.giftBtn = this.add.container(GAME_WIDTH - 58, 892);
    const gBg = this.add.graphics();
    gBg.fillStyle(COLORS.surface, 0.95);
    gBg.fillCircle(0, 0, 30);
    gBg.lineStyle(2, COLORS.purpleBright, 0.95);
    gBg.strokeCircle(0, 0, 30);
    this.giftBtn.add(gBg);

    this.giftBtn.add(
      this.add.text(0, -3, '🎁', { fontSize: '26px' }).setOrigin(0.5)
    );

    const gBadgeBg = this.add.graphics();
    gBadgeBg.fillStyle(COLORS.purple, 1);
    gBadgeBg.fillRoundedRect(-30, 18, 60, 20, 10);
    gBadgeBg.lineStyle(1.2, COLORS.purpleBright, 1);
    gBadgeBg.strokeRoundedRect(-30, 18, 60, 20, 10);
    this.giftBtn.add(gBadgeBg);

    this.giftBadgeText = this.add
      .text(0, 28, '00:20', {
        fontFamily: FONT_SANS,
        fontSize: '11px',
        fontStyle: '800',
        color: COLORS.textWhite,
      })
      .setOrigin(0.5);
    this.giftBtn.add(this.giftBadgeText);

    const gHit = this.add.zone(0, 0, 68, 72).setInteractive({ useHandCursor: true });
    this.giftBtn.add(gHit);
    gHit.on('pointerup', () => this._claimGift());
  }

  _createRoundActionButton(x, y, opts) {
    const container = this.add.container(x, y);
    const bg = this.add.graphics();
    const draw = (active) => {
      bg.clear();
      if (active) {
        bg.fillStyle(opts.accent, 0.3);
        bg.fillCircle(0, 0, 36);
      }
      bg.fillStyle(COLORS.surface, 0.95);
      bg.fillCircle(0, 0, 30);
      bg.lineStyle(2, active ? opts.accent : COLORS.borderBright, 0.95);
      bg.strokeCircle(0, 0, 30);
    };
    draw(false);
    container.add(bg);

    container.add(
      this.add.text(0, -2, opts.icon, { fontSize: '25px' }).setOrigin(0.5)
    );

    // Cost pill
    const pill = this.add.graphics();
    pill.fillStyle(0x0b1033, 0.95);
    pill.fillRoundedRect(-32, 19, 64, 21, 10);
    pill.lineStyle(1, COLORS.border, 1);
    pill.strokeRoundedRect(-32, 19, 64, 21, 10);
    drawGemIcon(pill, -18, 29, 0.52);
    container.add(pill);

    container.add(
      this.add
        .text(6, 29, String(opts.cost), {
          fontFamily: FONT_SANS,
          fontSize: '12px',
          fontStyle: '800',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );

    const hit = this.add.zone(0, 4, 68, 74).setInteractive({ useHandCursor: true });
    container.add(hit);
    hit.on('pointerdown', () => container.setScale(0.93));
    hit.on('pointerout', () => container.setScale(1));
    hit.on('pointerup', () => {
      container.setScale(1);
      opts.onClick();
    });

    return { container, draw };
  }

  // ---------------------------------------------------------------------------
  // INPUTS (TOUCH / MOUSE SWIPE + PHYSICAL KEYBOARD)
  // ---------------------------------------------------------------------------
  _bindInputs() {
    this.input.on('pointerdown', (pointer) => {
      if (this.isCompleted || this.activeModal) return;
      const hitNode = this._findNodeAt(pointer.x, pointer.y);
      if (hitNode) {
        if (this.targetHintMode) this._setTargetHintMode(false);
        this.isDragging = true;
        this.dragPoint = { x: pointer.x, y: pointer.y };
        this.selectedIndices = [hitNode.index];
        this._refreshWheelSelection();
      }
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.isDragging) return;
      this.dragPoint = { x: pointer.x, y: pointer.y };

      const hitNode = this._findNodeAt(pointer.x, pointer.y);
      if (hitNode) {
        const len = this.selectedIndices.length;
        // Backtrack to previous node -> undo last letter
        if (len >= 2 && this.selectedIndices[len - 2] === hitNode.index) {
          this.selectedIndices.pop();
          this._refreshWheelSelection();
        } else if (!this.selectedIndices.includes(hitNode.index)) {
          this.selectedIndices.push(hitNode.index);
          this.tweens.add({
            targets: hitNode.container,
            scale: { from: 1.18, to: 1 },
            duration: 120,
            ease: 'Quad.easeOut',
          });
          this._refreshWheelSelection();
        }
      }

      this._drawConnectorLines();
    });

    const finishDrag = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.dragPoint = null;
      this._submitCurrentSelection();
    };

    this.input.on('pointerup', finishDrag);
    this.input.on('pointerupoutside', finishDrag);

    // Physical keyboard support (type letters, Enter to submit, Backspace to undo, Space to shuffle)
    this._keyHandler = (e) => {
      if (this.isCompleted || this.activeModal) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key;
      if (/^[a-zA-Z]$/.test(k)) {
        const ch = k.toUpperCase();
        const available = this.wheelNodes.find(
          (n) => n.letter === ch && !this.selectedIndices.includes(n.index)
        );
        if (available) {
          e.preventDefault();
          this.selectedIndices.push(available.index);
          this._refreshWheelSelection();
        }
      } else if (k === 'Backspace' && this.selectedIndices.length > 0) {
        e.preventDefault();
        this.selectedIndices.pop();
        this._refreshWheelSelection();
      } else if (k === 'Enter' && this.selectedIndices.length > 0) {
        e.preventDefault();
        this._submitCurrentSelection();
      } else if (k === ' ') {
        e.preventDefault();
        this._shuffleWheel();
      }
    };
    window.addEventListener('keydown', this._keyHandler);
  }

  _findNodeAt(x, y) {
    const hitRadius = NODE_RADIUS + 8;
    for (const node of this.wheelNodes) {
      const dx = x - node.x;
      const dy = y - node.y;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        return node;
      }
    }
    return null;
  }

  _refreshWheelSelection() {
    this.wheelNodes.forEach((node) => {
      const isSelected = this.selectedIndices.includes(node.index);
      this._drawWheelNode(node, isSelected);
    });
    this._drawConnectorLines();
    this._updateWordPreview();
  }

  // ---------------------------------------------------------------------------
  // WORD SUBMISSION & FEEDBACK
  // ---------------------------------------------------------------------------
  _submitCurrentSelection() {
    const word = this.selectedIndices.map((i) => this.wheelLetters[i]).join('');
    this.lineGraphics.clear();
    this.wheelNodes.forEach((n) => this._drawWheelNode(n, false));

    if (word.length < 3) {
      this.selectedIndices = [];
      this.previewContainer.setVisible(false);
      return;
    }

    const result = this.engine.submitWord(word);

    if (result.status === 'solved') {
      this._updateWordPreview(COLORS.purple);
      this._renderGrid();

      // Pop wave animation on solved word tiles
      result.newlySolvedWords.forEach((w) => {
        w.cells.forEach(({ row, col }, i) => {
          const view = this.cellViews.get(`${row},${col}`);
          if (view) {
            this.tweens.add({
              targets: view.container,
              scale: { from: 1.24, to: 1 },
              duration: 240,
              delay: i * 55,
              ease: 'Back.easeOut',
            });
          }
        });
      });

      const reward = result.newlySolvedWords.length * 10;
      this._awardGems(reward, `+${reward} 💎`);
      this._fadeOutPreview(360);

      if (this.engine.isCompleted()) {
        this._onLevelComplete();
      }
    } else if (result.status === 'bonus') {
      this._updateWordPreview(COLORS.emerald);
      this.totalBonusWords = incrementBonusWords();
      this.bonusCountText.setText(String(this.totalBonusWords));
      this.bonusLevelBadge.setText(
        `${this.engine.foundBonusWords.length}/${this.level.bonusWords.length}`
      );
      this._awardGems(5, 'Kata Bonus! +5 💎');
      this.tweens.add({
        targets: this.bonusBtn,
        scale: { from: 1.22, to: 1 },
        duration: 260,
        ease: 'Back.easeOut',
      });
      this._fadeOutPreview(500);
    } else if (result.status === 'already_solved') {
      this._updateWordPreview(COLORS.orange);
      // Pulse the already-solved word on the grid
      result.word.cells.forEach(({ row, col }) => {
        const view = this.cellViews.get(`${row},${col}`);
        if (view) {
          this.tweens.add({
            targets: view.container,
            scale: { from: 1.15, to: 1 },
            duration: 180,
            yoyo: true,
          });
        }
      });
      this._shakeAndHidePreview();
    } else if (result.status === 'already_bonus') {
      this._updateWordPreview(COLORS.orange);
      this._showToast('Kata bonus sudah ditemukan', COLORS.surfaceLight);
      this._shakeAndHidePreview();
    } else {
      this._updateWordPreview(COLORS.danger);
      this._shakeAndHidePreview();
    }

    this.selectedIndices = [];
  }

  _fadeOutPreview(delay = 320) {
    this.time.delayedCall(delay, () => {
      if (this.selectedIndices.length > 0) return;
      this.tweens.add({
        targets: this.previewContainer,
        alpha: 0,
        duration: 180,
        onComplete: () => {
          if (this.selectedIndices.length === 0) {
            this.previewContainer.setVisible(false);
          }
        },
      });
    });
  }

  _shakeAndHidePreview() {
    this.tweens.add({
      targets: this.previewContainer,
      x: { from: GAME_WIDTH / 2 - 10, to: GAME_WIDTH / 2 + 10 },
      duration: 55,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        this.previewContainer.setX(GAME_WIDTH / 2);
        this._fadeOutPreview(140);
      },
    });
  }

  // ---------------------------------------------------------------------------
  // HINTS, GIFT, GEMS & TOASTS
  // ---------------------------------------------------------------------------
  _useRandomHint() {
    if (this.isCompleted || this.activeModal) return;
    if (this.targetHintMode) this._setTargetHintMode(false);

    if (this.gems < COST_HINT_RANDOM) {
      this._showToast('Permata belum cukup (butuh 100)', COLORS.danger);
      return;
    }

    const revealed = this.engine.revealRandomCell();
    if (!revealed) return;

    const spent = spendGems(COST_HINT_RANDOM);
    this.gems = spent.gems;
    this.gemsText.setText(this.gems.toLocaleString('id-ID'));

    this._renderGrid();
    this._animateHintReveal(revealed);

    if (this.engine.isCompleted()) {
      this._onLevelComplete();
    }
  }

  _toggleTargetHintMode() {
    if (this.isCompleted || this.activeModal) return;
    if (this.targetHintMode) {
      this._setTargetHintMode(false);
      return;
    }
    if (this.gems < COST_HINT_TARGET) {
      this._showToast('Permata belum cukup (butuh 200)', COLORS.danger);
      return;
    }
    this._setTargetHintMode(true);
  }

  _setTargetHintMode(enabled) {
    this.targetHintMode = enabled;
    this.hammerBtn.draw(enabled);
    this.targetBanner.setVisible(enabled);
    this._renderGrid();
  }

  _applyTargetHint(row, col) {
    const revealed = this.engine.revealSpecificCell(row, col);
    if (!revealed) return;

    const spent = spendGems(COST_HINT_TARGET);
    this.gems = spent.gems;
    this.gemsText.setText(this.gems.toLocaleString('id-ID'));

    this._setTargetHintMode(false);
    this._renderGrid();
    this._animateHintReveal(revealed);

    if (this.engine.isCompleted()) {
      this._onLevelComplete();
    }
  }

  _animateHintReveal(revealed) {
    const view = this.cellViews.get(`${revealed.row},${revealed.col}`);
    if (view) {
      this.tweens.add({
        targets: view.container,
        scale: { from: 1.3, to: 1 },
        duration: 240,
        ease: 'Back.easeOut',
      });
    }
  }

  _updateGiftBadge() {
    if (this.giftSecondsLeft <= 0) {
      this.giftBadgeText.setText('GRATIS!');
      this.giftBadgeText.setColor(COLORS.textEmerald);
    } else {
      const secs = String(this.giftSecondsLeft).padStart(2, '0');
      this.giftBadgeText.setText(`00:${secs}`);
      this.giftBadgeText.setColor(COLORS.textWhite);
    }
  }

  _claimGift() {
    if (this.activeModal) return;
    if (this.giftSecondsLeft > 0) {
      this._showToast(
        `Hadiah siap dalam ${this.giftSecondsLeft} detik`,
        COLORS.surfaceLight
      );
      return;
    }
    this.giftSecondsLeft = GIFT_COOLDOWN_SEC;
    this._updateGiftBadge();
    this._awardGems(GIFT_REWARD, `Hadiah +${GIFT_REWARD} 💎`);
    this.tweens.add({
      targets: this.giftBtn,
      scale: { from: 1.24, to: 1 },
      duration: 260,
      ease: 'Back.easeOut',
    });
  }

  _awardGems(amount, toastMessage) {
    this.gems = addGems(amount);
    this.gemsText.setText(this.gems.toLocaleString('id-ID'));
    if (toastMessage) {
      this._showToast(toastMessage, COLORS.emeraldDark, COLORS.emerald);
    }
  }

  _showToast(message, bgColor, borderColor = COLORS.blue) {
    if (this._toast) this._toast.destroy();

    const toast = this.add.container(GAME_WIDTH / 2, 514).setDepth(60);
    const txt = this.add
      .text(0, 0, message, {
        fontFamily: FONT_SANS,
        fontSize: '13px',
        fontStyle: '700',
        color: COLORS.textWhite,
      })
      .setOrigin(0.5);

    const w = Math.max(170, txt.width + 32);
    const bg = this.add.graphics();
    bg.fillStyle(bgColor, 0.96);
    bg.fillRoundedRect(-w / 2, -17, w, 34, 17);
    bg.lineStyle(1.5, borderColor, 0.9);
    bg.strokeRoundedRect(-w / 2, -17, w, 34, 17);

    toast.add([bg, txt]);
    toast.setAlpha(0);
    this._toast = toast;

    this.tweens.add({
      targets: toast,
      alpha: 1,
      y: 504,
      duration: 160,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.time.delayedCall(1250, () => {
          if (!toast.scene) return;
          this.tweens.add({
            targets: toast,
            alpha: 0,
            duration: 220,
            onComplete: () => toast.destroy(),
          });
        });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // MODALS (BONUS WORDS, SETTINGS, VICTORY)
  // ---------------------------------------------------------------------------
  _closeModal() {
    if (this.activeModal) {
      this.activeModal.destroy();
      this.activeModal = null;
    }
  }

  _openBonusWordsModal() {
    if (this.activeModal) return;
    const { overlay, card } = this._createModalShell(400, 360, 'KATA BONUS');

    const found = this.engine.foundBonusWords;
    card.add(
      this.add
        .text(
          0,
          -102,
          `Ditemukan ${found.length} dari ${this.level.bonusWords.length} kata bonus (+5 💎 per kata)`,
          {
            fontFamily: FONT_SANS,
            fontSize: '12.5px',
            fontStyle: '600',
            color: COLORS.textMuted,
          }
        )
        .setOrigin(0.5)
    );

    const listText =
      found.length > 0
        ? found.join('   ·   ')
        : 'Belum ada kata bonus.\nTemukan kata valid di luar papan!';
    card.add(
      this.add
        .text(0, 0, listText, {
          fontFamily: found.length > 0 ? FONT_DISPLAY : FONT_SANS,
          fontSize: found.length > 0 ? '22px' : '14px',
          color: found.length > 0 ? COLORS.textEmerald : COLORS.textMuted,
          align: 'center',
          wordWrap: { width: 330 },
          lineSpacing: 8,
        })
        .setOrigin(0.5)
    );

    card.add(
      this._createModalButton(0, 126, 260, 44, 'TUTUP', COLORS.blue, () =>
        this._closeModal()
      )
    );
    this.activeModal = overlay;
  }

  _openSettingsModal() {
    if (this.activeModal) return;
    const { overlay, card } = this._createModalShell(370, 320, 'MENU PERMAINAN');

    card.add(
      this._createModalButton(0, -46, 280, 46, 'LANJUTKAN', COLORS.blue, () =>
        this._closeModal()
      )
    );
    card.add(
      this._createModalButton(
        0,
        14,
        280,
        46,
        'ULANG LEVEL INI',
        COLORS.surfaceLight,
        () => {
          this._closeModal();
          this.scene.restart({ levelId: this.level.id });
        }
      )
    );
    card.add(
      this._createModalButton(
        0,
        74,
        280,
        46,
        'KEMBALI KE PILIH LEVEL',
        COLORS.purple,
        () => {
          this._closeModal();
          this.scene.start('MenuScene');
        }
      )
    );

    this.activeModal = overlay;
  }

  _onLevelComplete() {
    if (this.isCompleted) return;
    this.isCompleted = true;
    if (this.targetHintMode) this._setTargetHintMode(false);

    const { gems, reward } = markLevelCompleted(this.level.id, 50);
    this.gems = gems;
    this.gemsText.setText(this.gems.toLocaleString('id-ID'));

    this._spawnConfetti();
    this.time.delayedCall(550, () => this._openVictoryModal(reward));
  }

  _openVictoryModal(reward) {
    const { overlay, card } = this._createModalShell(410, 390, 'LEVEL SELESAI!');

    card.add(
      this.add.text(0, -96, '🏆', { fontSize: '48px' }).setOrigin(0.5)
    );

    card.add(
      this.add
        .text(0, -40, `${this.level.subtitle} · ${this.level.title}`, {
          fontFamily: FONT_SANS,
          fontSize: '15px',
          fontStyle: '700',
          color: COLORS.textLight,
        })
        .setOrigin(0.5)
    );

    const rewardPill = this.add.graphics();
    rewardPill.fillStyle(COLORS.emeraldDark, 1);
    rewardPill.fillRoundedRect(-110, -12, 220, 44, 22);
    rewardPill.lineStyle(1.5, COLORS.emerald, 1);
    rewardPill.strokeRoundedRect(-110, -12, 220, 44, 22);
    drawGemIcon(rewardPill, -68, 10, 0.85);
    card.add(rewardPill);

    card.add(
      this.add
        .text(12, 10, `+${reward} PERMATA`, {
          fontFamily: FONT_DISPLAY,
          fontSize: '20px',
          color: COLORS.textEmerald,
        })
        .setOrigin(0.5)
    );

    const nextLevel = LEVELS.find((l) => l.id === this.level.id + 1);
    if (nextLevel) {
      card.add(
        this._createModalButton(
          0,
          82,
          300,
          48,
          `LANJUT LEVEL ${nextLevel.id}  ›`,
          COLORS.blue,
          () => this.scene.start('GameScene', { levelId: nextLevel.id })
        )
      );
    }

    card.add(
      this._createModalButton(
        0,
        nextLevel ? 142 : 108,
        300,
        44,
        'PILIH LEVEL LAIN',
        COLORS.surfaceLight,
        () => this.scene.start('MenuScene')
      )
    );

    this.activeModal = overlay;
  }

  _createModalShell(w, h, title) {
    const overlay = this.add.container(0, 0).setDepth(100);
    const dim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000216, 0.78)
      .setInteractive();
    overlay.add(dim);

    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    const bg = this.add.graphics();
    bg.fillStyle(COLORS.blue, 0.16);
    bg.fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 28);
    bg.fillStyle(COLORS.surface, 0.98);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    bg.lineStyle(2, COLORS.borderBright, 0.8);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
    card.add(bg);

    card.add(
      this.add
        .text(0, -h / 2 + 38, title, {
          fontFamily: FONT_DISPLAY,
          fontSize: '26px',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );

    overlay.add(card);
    card.setScale(0.86);
    card.setAlpha(0);
    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });

    return { overlay, card };
  }

  _createModalButton(x, y, w, h, label, bgColor, onClick) {
    const container = this.add.container(x, y);
    const bg = this.add.graphics();
    const draw = (hovered) => {
      bg.clear();
      bg.fillStyle(bgColor, hovered ? 1 : 0.92);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
      bg.lineStyle(1.5, hovered ? 0xffffff : COLORS.border, 0.5);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    };
    draw(false);
    container.add(bg);

    container.add(
      this.add
        .text(0, 1, label, {
          fontFamily: FONT_DISPLAY,
          fontSize: '18px',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );

    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    container.add(hit);
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerup', () => onClick());
    return container;
  }

  _spawnConfetti() {
    const palette = [
      COLORS.blue,
      COLORS.purpleBright,
      COLORS.emerald,
      COLORS.orange,
      0x38bdf8,
    ];
    for (let i = 0; i < 46; i++) {
      const x = Phaser.Math.Between(30, GAME_WIDTH - 30);
      const y = Phaser.Math.Between(-50, 140);
      const size = Phaser.Math.Between(7, 13);
      const rect = this.add
        .rectangle(x, y, size, size * 0.6, Phaser.Utils.Array.GetRandom(palette))
        .setDepth(95);

      this.tweens.add({
        targets: rect,
        y: GAME_HEIGHT + 40,
        x: x + Phaser.Math.Between(-90, 90),
        angle: Phaser.Math.Between(-360, 360),
        duration: Phaser.Math.Between(1400, 2300),
        delay: Phaser.Math.Between(0, 420),
        ease: 'Cubic.easeIn',
        onComplete: () => rect.destroy(),
      });
    }
  }
}
