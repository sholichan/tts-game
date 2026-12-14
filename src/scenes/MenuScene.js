import Phaser from 'phaser';
import { LEVELS } from '../data/levels.js';
import { addGems, loadProgress } from '../game/storage.js';
import {
  COLORS,
  FONT_DISPLAY,
  FONT_SANS,
  GAME_HEIGHT,
  GAME_WIDTH,
} from '../game/theme.js';
import { drawGemIcon } from '../game/uiHelpers.js';

const LEVEL_TAGS = {
  1: { label: 'MUDAH', color: COLORS.blue },
  2: { label: 'SEDANG', color: COLORS.purpleBright },
  3: { label: 'SULIT', color: COLORS.orange },
  4: { label: 'TANTANGAN', color: 0xe11d48 },
};

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  init() {
    this.activeModal = null;
    this.claimAvailable = true;
    this.logoTapCount = 0;
    this.logoLastTapTime = 0;
  }

  preload() {
    if (!this.textures.exists('qyubit-logo')) {
      this.load.svg('qyubit-logo', 'svg/logo.svg', { width: 160, height: 160 });
    }
  }

  create() {
    this.cameras.main.setBackgroundColor(COLORS.bgDeepHex);
    this.progress = loadProgress();
    this.clearedCount = Object.keys(this.progress.completed).length;
    this.nextLevel =
      LEVELS.find((l) => !this.progress.completed[l.id]) || LEVELS[0];

    this._drawScenicQyubitBackground();
    this._buildTopBar();
    this._buildTitleLogo();
    this._buildCenterCircle();
    this._buildLeftSideIcons();
    this._buildProgressBars();
    this._buildMainPlayButton();
    this._buildBottomLeftButton();
  }

  // ---------------------------------------------------------------------------
  // SCENIC QYUBIT COSMIC-ARCADE BACKGROUND
  // ---------------------------------------------------------------------------
  _drawScenicQyubitBackground() {
    const g = this.add.graphics();

    // Deep midnight sky -> cosmic teal-indigo horizon
    g.fillGradientStyle(0x020624, 0x020624, 0x0a1f44, 0x0a1f44, 1);
    g.fillRect(0, 0, GAME_WIDTH, 560);

    g.fillGradientStyle(0x0a1f44, 0x0a1f44, 0x071329, 0x071329, 1);
    g.fillRect(0, 560, GAME_WIDTH, GAME_HEIGHT - 560);

    // Ambient Qyubit neon glows
    g.fillStyle(COLORS.blue, 0.14);
    g.fillCircle(GAME_WIDTH * 0.5, 330, 260);
    g.fillStyle(COLORS.bgGlowPurple, 0.35);
    g.fillCircle(GAME_WIDTH * 0.85, 480, 220);

    // Subtle cyber grid on upper sky
    g.lineStyle(1, COLORS.blueLight, 0.045);
    for (let x = 45; x < GAME_WIDTH; x += 45) {
      g.lineBetween(x, 0, x, 560);
    }
    for (let y = 45; y < 560; y += 45) {
      g.lineBetween(0, y, GAME_WIDTH, y);
    }

    // Back mountain silhouette (cosmic dark slate)
    g.fillStyle(0x0f2547, 0.92);
    g.beginPath();
    g.moveTo(0, 670);
    g.lineTo(75, 585);
    g.lineTo(135, 620);
    g.lineTo(220, 548);
    g.lineTo(310, 625);
    g.lineTo(410, 565);
    g.lineTo(485, 618);
    g.lineTo(GAME_WIDTH, 590);
    g.lineTo(GAME_WIDTH, 760);
    g.lineTo(0, 760);
    g.closePath();
    g.fillPath();

    // Mountain ridge neon highlight
    g.lineStyle(1.5, COLORS.blueLight, 0.32);
    g.beginPath();
    g.moveTo(0, 670);
    g.lineTo(75, 585);
    g.lineTo(135, 620);
    g.lineTo(220, 548);
    g.lineTo(310, 625);
    g.lineTo(410, 565);
    g.lineTo(485, 618);
    g.lineTo(GAME_WIDTH, 590);
    g.strokePath();

    // Mid dark ridge
    g.fillStyle(0x0b1630, 0.95);
    g.beginPath();
    g.moveTo(0, 735);
    g.lineTo(110, 678);
    g.lineTo(240, 718);
    g.lineTo(375, 668);
    g.lineTo(GAME_WIDTH, 720);
    g.lineTo(GAME_WIDTH, 810);
    g.lineTo(0, 810);
    g.closePath();
    g.fillPath();

    // Reflective cyber lake band
    g.fillGradientStyle(0x082a4c, 0x082a4c, 0x05142b, 0x05142b, 1);
    g.fillRect(0, 760, GAME_WIDTH, 110);

    // Subtle water shimmer lines
    g.lineStyle(1.5, 0x38bdf8, 0.16);
    g.lineBetween(70, 792, 230, 792);
    g.lineBetween(290, 814, 465, 814);
    g.lineBetween(120, 836, 360, 836);

    // Foreground valley bank
    g.fillStyle(0x070d20, 1);
    g.beginPath();
    g.moveTo(0, 825);
    g.lineTo(190, 855);
    g.lineTo(360, 845);
    g.lineTo(GAME_WIDTH, 820);
    g.lineTo(GAME_WIDTH, GAME_HEIGHT);
    g.lineTo(0, GAME_HEIGHT);
    g.closePath();
    g.fillPath();

    // Twinkling stars
    for (let i = 0; i < 22; i++) {
      const sx = ((i * 97 + 31) % (GAME_WIDTH - 40)) + 20;
      const sy = ((i * 73 + 55) % 440) + 30;
      const r = i % 4 === 0 ? 2 : 1.2;
      const star = this.add.circle(
        sx,
        sy,
        r,
        i % 3 === 0 ? 0x60a5fa : 0xffffff,
        0.45
      );
      this.tweens.add({
        targets: star,
        alpha: { from: 0.15, to: 0.78 },
        duration: 1400 + (i % 5) * 400,
        yoyo: true,
        repeat: -1,
        delay: i * 95,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // TOP BAR (GEMS, BONUS WORDS, LEVEL LIST BUTTON)
  // ---------------------------------------------------------------------------
  _buildTopBar() {
    // Gems pill
    const gemG = this.add.graphics();
    gemG.fillStyle(COLORS.surface, 0.9);
    gemG.fillRoundedRect(18, 28, 122, 36, 18);
    gemG.lineStyle(1.5, COLORS.borderBright, 0.65);
    gemG.strokeRoundedRect(18, 28, 122, 36, 18);
    drawGemIcon(gemG, 38, 46, 0.92);

    this.gemsText = this.add
      .text(58, 46, this.progress.gems.toLocaleString('id-ID'), {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
        color: COLORS.textWhite,
      })
      .setOrigin(0, 0.5);

    // Bonus Words (W) pill
    const wG = this.add.graphics();
    wG.fillStyle(COLORS.surface, 0.9);
    wG.fillRoundedRect(150, 28, 96, 36, 18);
    wG.lineStyle(1.5, COLORS.borderBright, 0.65);
    wG.strokeRoundedRect(150, 28, 96, 36, 18);
    wG.fillStyle(COLORS.blue, 1);
    wG.fillCircle(170, 46, 13);

    this.add
      .text(170, 46, 'W', {
        fontFamily: FONT_DISPLAY,
        fontSize: '15px',
        color: COLORS.textWhite,
      })
      .setOrigin(0.5);

    this.add
      .text(192, 46, String(this.progress.totalBonusWords), {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
        color: COLORS.textWhite,
      })
      .setOrigin(0, 0.5);

    // Top-right button (Daftar Level)
    const rightBtn = this.add.container(GAME_WIDTH - 46, 48);
    const rBg = this.add.graphics();
    const drawRight = (hovered) => {
      rBg.clear();
      rBg.fillStyle(COLORS.surface, 0.92);
      rBg.fillCircle(0, 0, 24);
      rBg.lineStyle(2, hovered ? COLORS.blueLight : COLORS.blue, 0.95);
      rBg.strokeCircle(0, 0, 24);
    };
    drawRight(false);
    rightBtn.add(rBg);

    rightBtn.add(
      this.add
        .text(0, 1, '☰', {
          fontFamily: FONT_SANS,
          fontSize: '20px',
          fontStyle: '800',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );

    const rHit = this.add.zone(0, 0, 52, 52).setInteractive({ useHandCursor: true });
    rightBtn.add(rHit);
    rHit.on('pointerover', () => drawRight(true));
    rHit.on('pointerout', () => drawRight(false));
    rHit.on('pointerup', () => this._openLevelListModal());
  }

  // ---------------------------------------------------------------------------
  // TITLE LOGO (QYUBIT SVG LOGO + CENTERED EMBLEM)
  // ---------------------------------------------------------------------------
  _buildTitleLogo() {
    // Soft glow behind Qyubit logo
    const glow = this.add.graphics();
    glow.fillStyle(COLORS.blue, 0.22);
    glow.fillCircle(GAME_WIDTH / 2, 112, 46);

    const logo = this.add
      .image(GAME_WIDTH / 2, 112, 'qyubit-logo')
      .setDisplaySize(68, 68)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const baseScale = logo.scaleX;
    logo.on('pointerdown', () => this._handleLogoTap(logo, baseScale));

    this.tweens.add({
      targets: logo,
      y: { from: 109, to: 115 },
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(GAME_WIDTH / 2, 174, 'TEKA-TEKI', {
        fontFamily: FONT_DISPLAY,
        fontSize: '34px',
        color: COLORS.textWhite,
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 214, 'SILANG', {
        fontFamily: FONT_DISPLAY,
        fontSize: '44px',
        color: COLORS.textBlue,
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    // Subtle Qyubit subtitle line
    this.add
      .text(GAME_WIDTH / 2, 244, 'QYUBIT ARCADE EDITION', {
        fontFamily: FONT_SANS,
        fontSize: '10.5px',
        fontStyle: '800',
        color: COLORS.textMuted,
        letterSpacing: 2.5,
      })
      .setOrigin(0.5);
  }

  // ---------------------------------------------------------------------------
  // CENTER FROSTED GLASS CIRCLE (JOURNEY / PROGRESS)
  // ---------------------------------------------------------------------------
  _buildCenterCircle() {
    const cx = GAME_WIDTH / 2;
    const cy = 368;
    const r = 90;

    const container = this.add.container(cx, cy);
    const g = this.add.graphics();
    const drawCircle = (hovered) => {
      g.clear();
      // Soft outer glow
      g.fillStyle(COLORS.blue, hovered ? 0.24 : 0.14);
      g.fillCircle(0, 0, r + 10);
      // Translucent frosted glass fill
      g.fillStyle(0x4a8dff, hovered ? 0.28 : 0.2);
      g.fillCircle(0, 0, r);
      g.lineStyle(2, hovered ? 0x93c5fd : COLORS.blueLight, 0.55);
      g.strokeCircle(0, 0, r);
    };
    drawCircle(false);
    container.add(g);

    container.add(
      this.add
        .text(0, -16, String(this.clearedCount), {
          fontFamily: FONT_DISPLAY,
          fontSize: '46px',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );

    container.add(
      this.add
        .text(0, 28, 'PERJALANAN', {
          fontFamily: FONT_SANS,
          fontSize: '14px',
          fontStyle: '800',
          color: COLORS.textLight,
          letterSpacing: 1.5,
        })
        .setOrigin(0.5)
    );

    const hit = this.add
      .zone(0, 0, r * 2, r * 2)
      .setInteractive({ useHandCursor: true });
    container.add(hit);
    hit.on('pointerover', () => drawCircle(true));
    hit.on('pointerout', () => {
      drawCircle(false);
      container.setScale(1);
    });
    hit.on('pointerdown', () => container.setScale(0.96));
    hit.on('pointerup', () => {
      container.setScale(1);
      this._openLevelListModal();
    });
  }

  // ---------------------------------------------------------------------------
  // LEFT SIDE FLOATING ICON BUTTONS (KLAIM & PENCAPAIAN)
  // ---------------------------------------------------------------------------
  _buildLeftSideIcons() {
    // 1. Upper-left: KLAIM Hadiah Permata
    this.claimBtn = this._createSideIconButton(56, 304, {
      icon: '🎁',
      label: 'KLAIM',
      ringColor: COLORS.emerald,
      pillColor: COLORS.emerald,
      pillTextColor: COLORS.textDark,
      badge: '1',
      onClick: () => this._handleClaimBonus(),
    });

    // 2. Lower-left: BARU / Statistik & Pencapaian
    this._createSideIconButton(56, 408, {
      icon: '🏆',
      label: 'BARU',
      ringColor: COLORS.orange,
      pillColor: COLORS.surface,
      pillTextColor: COLORS.textWhite,
      badge: '!',
      onClick: () => this._openStatsModal(),
    });
  }

  _createSideIconButton(x, y, opts) {
    const container = this.add.container(x, y);

    const bg = this.add.graphics();
    bg.fillStyle(COLORS.surface, 0.94);
    bg.fillCircle(0, 0, 29);
    bg.lineStyle(2.5, opts.ringColor, 0.95);
    bg.strokeCircle(0, 0, 29);
    container.add(bg);

    container.add(
      this.add.text(0, -2, opts.icon, { fontSize: '26px' }).setOrigin(0.5)
    );

    // Label pill underneath
    const pill = this.add.graphics();
    pill.fillStyle(opts.pillColor, 1);
    pill.fillRoundedRect(-35, 19, 70, 20, 10);
    pill.lineStyle(1.2, 0xffffff, 0.35);
    pill.strokeRoundedRect(-35, 19, 70, 20, 10);
    container.add(pill);

    const labelText = this.add
      .text(0, 29, opts.label, {
        fontFamily: FONT_SANS,
        fontSize: '10.5px',
        fontStyle: '800',
        color: opts.pillTextColor,
      })
      .setOrigin(0.5);
    container.add(labelText);

    // Red notification badge
    const badgeGroup = this.add.container(21, -21);
    const badgeBg = this.add.graphics();
    badgeBg.fillStyle(0xe11d48, 1);
    badgeBg.fillCircle(0, 0, 11);
    badgeBg.lineStyle(1.5, 0xffffff, 0.9);
    badgeBg.strokeCircle(0, 0, 11);
    badgeGroup.add(badgeBg);
    badgeGroup.add(
      this.add
        .text(0, 0, opts.badge, {
          fontFamily: FONT_SANS,
          fontSize: '11px',
          fontStyle: '800',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );
    container.add(badgeGroup);

    const hit = this.add.zone(0, 4, 72, 78).setInteractive({ useHandCursor: true });
    container.add(hit);
    hit.on('pointerdown', () => container.setScale(0.93));
    hit.on('pointerout', () => container.setScale(1));
    hit.on('pointerup', () => {
      container.setScale(1);
      opts.onClick();
    });

    return { container, badgeGroup, labelText };
  }

  // ---------------------------------------------------------------------------
  // TWO HORIZONTAL PROGRESS BARS (GIFT REWARD + CHAPTER PROGRESS)
  // ---------------------------------------------------------------------------
  _buildProgressBars() {
    const barX = 82;
    const barW = 352;
    const barH = 28;

    // Bar 1: Bonus Words / Chest Progress
    const bonusTarget = 10;
    const bonusProgress = Math.min(this.progress.totalBonusWords, bonusTarget);
    this._drawProgressBar(
      barX,
      528,
      barW,
      barH,
      bonusProgress / bonusTarget,
      `${bonusProgress}/${bonusTarget}`,
      COLORS.emerald
    );

    // Gift icon on right end of Bar 1
    this.add.text(barX + barW + 10, 538, '🎁', { fontSize: '36px' }).setOrigin(0.5);

    // Chapter label above Bar 2
    this.add
      .text(
        GAME_WIDTH / 2,
        594,
        `BAB ${this.nextLevel.id} · ${this.nextLevel.title.toUpperCase()}`,
        {
          fontFamily: FONT_DISPLAY,
          fontSize: '18px',
          color: COLORS.textWhite,
          letterSpacing: 1.5,
        }
      )
      .setOrigin(0.5);

    // Bar 2: Level Completion Progress
    this._drawProgressBar(
      barX,
      614,
      barW,
      barH,
      this.clearedCount / LEVELS.length,
      `${this.clearedCount}/${LEVELS.length}`,
      COLORS.blue
    );

    // Tilted mini-card badge on right end of Bar 2 (like postcard in screenshot)
    const card = this.add.container(barX + barW + 12, 628).setAngle(10);
    const cBg = this.add.graphics();
    cBg.fillStyle(COLORS.blue, 1);
    cBg.fillRoundedRect(-17, -23, 34, 46, 6);
    cBg.lineStyle(2, 0xffffff, 0.9);
    cBg.strokeRoundedRect(-17, -23, 34, 46, 6);
    cBg.fillStyle(COLORS.purple, 0.8);
    cBg.fillRect(-14, 4, 28, 16);
    card.add(cBg);
    card.add(
      this.add
        .text(0, -5, '✦', { fontSize: '15px', color: COLORS.textWhite })
        .setOrigin(0.5)
    );
  }

  _drawProgressBar(x, y, w, h, ratio, label, fillColor) {
    const g = this.add.graphics();
    // Dark glass track
    g.fillStyle(0x090f24, 0.9);
    g.fillRoundedRect(x, y, w, h, h / 2);
    g.lineStyle(1.8, COLORS.borderBright, 0.75);
    g.strokeRoundedRect(x, y, w, h, h / 2);

    // Progress fill
    const clamped = Phaser.Math.Clamp(ratio, 0, 1);
    if (clamped > 0) {
      const fillW = Math.max(h, Math.floor((w - 4) * clamped));
      g.fillStyle(fillColor, 1);
      g.fillRoundedRect(x + 2, y + 2, fillW, h - 4, (h - 4) / 2);
      // Top glossy highlight
      g.fillStyle(0xffffff, 0.22);
      g.fillRoundedRect(x + 6, y + 4, Math.max(12, fillW - 8), 6, 3);
    }

    this.add
      .text(x + w / 2, y + h / 2 + 1, label, {
        fontFamily: FONT_DISPLAY,
        fontSize: '16px',
        color: COLORS.textWhite,
      })
      .setOrigin(0.5);
  }

  // ---------------------------------------------------------------------------
  // BIG PRIMARY PLAY BUTTON (MATCHING SCREENSHOT'S "DIFÍCIL / NIVEL 100")
  // ---------------------------------------------------------------------------
  _buildMainPlayButton() {
    const cx = GAME_WIDTH / 2;
    const cy = 746;
    const w = 348;
    const h = 74;
    const tag = LEVEL_TAGS[this.nextLevel.id] || LEVEL_TAGS[1];

    const container = this.add.container(cx, cy);
    const bg = this.add.graphics();

    const drawBtn = (hovered) => {
      bg.clear();

      // Top difficulty tag trapezoid/pill attached above main button
      bg.fillStyle(tag.color, 1);
      bg.fillRoundedRect(-76, -h / 2 - 22, 152, 32, {
        tl: 14,
        tr: 14,
        bl: 0,
        br: 0,
      });

      // Outer neon glow
      bg.fillStyle(COLORS.emerald, hovered ? 0.34 : 0.2);
      bg.fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 42);

      // Outer border frame (matching tag color like the red border in screenshot)
      bg.fillStyle(tag.color, 1);
      bg.fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 40);

      // Inner vibrant emerald button body
      bg.fillStyle(hovered ? 0x22e84b : COLORS.emerald, 1);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 36);

      // Top glossy highlight strip
      bg.fillStyle(0xffffff, 0.2);
      bg.fillRoundedRect(-w / 2 + 24, -h / 2 + 6, w - 48, 16, 8);
    };
    drawBtn(false);
    container.add(bg);

    // Difficulty tag text
    container.add(
      this.add
        .text(0, -h / 2 - 8, tag.label, {
          fontFamily: FONT_DISPLAY,
          fontSize: '15px',
          color: COLORS.textWhite,
          letterSpacing: 1.5,
        })
        .setOrigin(0.5)
    );

    // Main CTA label
    container.add(
      this.add
        .text(0, 2, `LEVEL ${this.nextLevel.id}`, {
          fontFamily: FONT_DISPLAY,
          fontSize: '30px',
          color: COLORS.textWhite,
          letterSpacing: 1.5,
        })
        .setOrigin(0.5)
    );

    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    container.add(hit);
    hit.on('pointerover', () => drawBtn(true));
    hit.on('pointerout', () => {
      drawBtn(false);
      container.setScale(1);
    });
    hit.on('pointerdown', () => container.setScale(0.96));
    hit.on('pointerup', () => {
      container.setScale(1);
      this.scene.start('GameScene', { levelId: this.nextLevel.id });
    });

    // Gentle breathing animation
    this.tweens.add({
      targets: container,
      scale: { from: 1, to: 1.025 },
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ---------------------------------------------------------------------------
  // BOTTOM-LEFT HOME / LEVEL SELECT BUTTON
  // ---------------------------------------------------------------------------
  _buildBottomLeftButton() {
    const container = this.add.container(54, 870);
    const bg = this.add.graphics();
    const draw = (hovered) => {
      bg.clear();
      bg.fillStyle(hovered ? COLORS.surfaceLight : COLORS.surface, 0.92);
      bg.fillCircle(0, 0, 26);
      bg.lineStyle(2, hovered ? COLORS.blueLight : COLORS.borderBright, 0.9);
      bg.strokeCircle(0, 0, 26);
    };
    draw(false);
    container.add(bg);

    container.add(
      this.add
        .text(0, -1, '⌂', {
          fontFamily: FONT_SANS,
          fontSize: '26px',
          fontStyle: '700',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );

    const hit = this.add.zone(0, 0, 56, 56).setInteractive({ useHandCursor: true });
    container.add(hit);
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerup', () => this._openLevelListModal());
  }

  // ---------------------------------------------------------------------------
  // INTERACTIONS & MODALS
  // ---------------------------------------------------------------------------
  _handleLogoTap(logo, baseScale) {
    const now = this.time.now;
    if (now - this.logoLastTapTime > 1500) {
      this.logoTapCount = 0;
    }
    this.logoLastTapTime = now;
    this.logoTapCount += 1;

    this.tweens.killTweensOf(logo, ['scaleX', 'scaleY']);
    this.tweens.add({
      targets: logo,
      scaleX: { from: baseScale * 0.9, to: baseScale },
      scaleY: { from: baseScale * 0.9, to: baseScale },
      duration: 100,
      ease: 'Quad.easeOut',
    });

    if (this.logoTapCount >= 5) {
      this.logoTapCount = 0;
      this._toggleFullscreen();
    }
  }

  _toggleFullscreen() {
    const doc = document;
    const isFull = Boolean(doc.fullscreenElement || this.scale.isFullscreen);

    if (isFull) {
      if (doc.fullscreenElement && doc.exitFullscreen) {
        doc
          .exitFullscreen()
          .then(() => this._showToast('Keluar Mode Fullscreen', COLORS.surfaceLight))
          .catch(() => {
            if (this.scale.isFullscreen) this.scale.stopFullscreen();
          });
      } else if (this.scale.isFullscreen) {
        this.scale.stopFullscreen();
        this._showToast('Keluar Mode Fullscreen', COLORS.surfaceLight);
      }
    } else {
      const targetEl = doc.documentElement;
      if (targetEl && targetEl.requestFullscreen) {
        targetEl
          .requestFullscreen()
          .then(() =>
            this._showToast('Mode Fullscreen Aktif', COLORS.emeraldDark, COLORS.emerald)
          )
          .catch(() => {
            this.scale.startFullscreen();
          });
      } else {
        this.scale.startFullscreen();
        this._showToast('Mode Fullscreen Aktif', COLORS.emeraldDark, COLORS.emerald);
      }
    }
  }

  _handleClaimBonus() {
    if (this.activeModal) return;
    if (!this.claimAvailable) {
      this._showToast('Bonus harian sudah diklaim!', COLORS.surfaceLight);
      return;
    }
    this.claimAvailable = false;
    this.progress.gems = addGems(50);
    this.gemsText.setText(this.progress.gems.toLocaleString('id-ID'));
    this.claimBtn.badgeGroup.setVisible(false);
    this.claimBtn.labelText.setText('DIKLAIM');
    this._showToast('Selamat! +50 Permata', COLORS.emeraldDark, COLORS.emerald);
  }

  _openLevelListModal() {
    if (this.activeModal) return;
    const { overlay, card } = this._createModalShell(420, 480, 'PILIH LEVEL');

    LEVELS.forEach((level, idx) => {
      const done = Boolean(this.progress.completed[level.id]);
      const y = -132 + idx * 78;
      const row = this.add.container(0, y);

      const bg = this.add.graphics();
      const drawRow = (hovered) => {
        bg.clear();
        bg.fillStyle(hovered ? COLORS.surfaceLight : 0x101324, 1);
        bg.fillRoundedRect(-176, -30, 352, 60, 14);
        bg.lineStyle(
          1.5,
          hovered ? COLORS.blue : done ? COLORS.emerald : COLORS.border,
          0.95
        );
        bg.strokeRoundedRect(-176, -30, 352, 60, 14);
      };
      drawRow(false);
      row.add(bg);

      row.add(
        this.add
          .text(-146, 0, done ? '✓' : String(level.id), {
            fontFamily: FONT_DISPLAY,
            fontSize: '22px',
            color: done ? COLORS.textEmerald : COLORS.textBlue,
          })
          .setOrigin(0.5)
      );

      row.add(
        this.add
          .text(-116, -9, `${level.subtitle} · ${level.title}`, {
            fontFamily: FONT_DISPLAY,
            fontSize: '17px',
            color: COLORS.textWhite,
          })
          .setOrigin(0, 0.5)
      );

      row.add(
        this.add
          .text(
            -116,
            13,
            `${level.words.length} Kata · Huruf: ${level.letters.join(' ')}`,
            {
              fontFamily: FONT_SANS,
              fontSize: '11.5px',
              fontStyle: '600',
              color: COLORS.textMuted,
            }
          )
          .setOrigin(0, 0.5)
      );

      row.add(
        this.add
          .text(154, 0, '›', {
            fontFamily: FONT_DISPLAY,
            fontSize: '24px',
            color: COLORS.textMuted,
          })
          .setOrigin(0.5)
      );

      const hit = this.add
        .zone(0, 0, 352, 60)
        .setInteractive({ useHandCursor: true });
      row.add(hit);
      hit.on('pointerover', () => drawRow(true));
      hit.on('pointerout', () => drawRow(false));
      hit.on('pointerup', () => {
        this._closeModal();
        this.scene.start('GameScene', { levelId: level.id });
      });

      card.add(row);
    });

    card.add(
      this._createModalButton(0, 192, 240, 44, 'TUTUP', COLORS.blue, () =>
        this._closeModal()
      )
    );
    this.activeModal = overlay;
  }

  _openStatsModal() {
    if (this.activeModal) return;
    const { overlay, card } = this._createModalShell(380, 330, 'STATISTIK');

    const lines = [
      `Level Selesai: ${this.clearedCount} / ${LEVELS.length}`,
      `Total Permata: ${this.progress.gems.toLocaleString('id-ID')}`,
      `Kata Bonus Ditemukan: ${this.progress.totalBonusWords}`,
    ];

    lines.forEach((line, i) => {
      card.add(
        this.add
          .text(0, -56 + i * 44, line, {
            fontFamily: FONT_SANS,
            fontSize: '16px',
            fontStyle: '700',
            color: COLORS.textLight,
          })
          .setOrigin(0.5)
      );
    });

    card.add(
      this._createModalButton(0, 108, 240, 44, 'TUTUP', COLORS.blue, () =>
        this._closeModal()
      )
    );
    this.activeModal = overlay;
  }

  _closeModal() {
    if (this.activeModal) {
      this.activeModal.destroy();
      this.activeModal = null;
    }
  }

  _createModalShell(w, h, title) {
    const overlay = this.add.container(0, 0).setDepth(100);
    const dim = this.add
      .rectangle(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2,
        GAME_WIDTH,
        GAME_HEIGHT,
        0x000216,
        0.8
      )
      .setInteractive();
    overlay.add(dim);

    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    const bg = this.add.graphics();
    bg.fillStyle(COLORS.blue, 0.16);
    bg.fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 28);
    bg.fillStyle(COLORS.surface, 0.98);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    bg.lineStyle(2, COLORS.borderBright, 0.85);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
    card.add(bg);

    card.add(
      this.add
        .text(0, -h / 2 + 38, title, {
          fontFamily: FONT_DISPLAY,
          fontSize: '25px',
          color: COLORS.textWhite,
        })
        .setOrigin(0.5)
    );

    overlay.add(card);
    card.setScale(0.88);
    card.setAlpha(0);
    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 200,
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

  _showToast(message, bgColor, borderColor = COLORS.blue) {
    if (this._toast) this._toast.destroy();

    const toast = this.add.container(GAME_WIDTH / 2, 102).setDepth(60);
    const txt = this.add
      .text(0, 0, message, {
        fontFamily: FONT_SANS,
        fontSize: '13px',
        fontStyle: '700',
        color: COLORS.textWhite,
      })
      .setOrigin(0.5);

    const w = Math.max(180, txt.width + 32);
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
      y: 94,
      duration: 160,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.time.delayedCall(1400, () => {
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
}
