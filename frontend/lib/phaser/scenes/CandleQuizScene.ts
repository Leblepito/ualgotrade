/**
 * CandleQuizScene — 10-round candle pattern recognition quiz.
 * Players identify candlestick patterns drawn procedurally with Phaser Graphics.
 * Scoring: +10 per correct, +25 bonus when streak reaches 5+.
 * Per-round timer: 15 s. Global timer: 60 s.
 */

import * as Phaser from "phaser";
import { BaseGameScene } from "./BaseGameScene";
import { COLORS, HEX_COLORS, FONTS } from "../utils/theme";
import { EventBus } from "../EventBus";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface CandlePattern {
  name: string;
  draw: (
    gfx: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    bw: number,
    bh: number,
  ) => void;
}

// ---------------------------------------------------------------------------
// Internal draw helper
// ---------------------------------------------------------------------------

/**
 * Draw one candle body + wicks onto a Graphics object.
 * @param gfx      - target Graphics object (already created, not cleared here)
 * @param cx       - horizontal center of this candle
 * @param cy       - vertical reference center
 * @param bodyW    - body width in px
 * @param bodyTop  - y-offset of top edge of body relative to cy (negative = above cy)
 * @param bodyH    - body height in px
 * @param wickTop  - upper wick length in px
 * @param wickBot  - lower wick length in px
 * @param color    - fill / line color (COLORS.*)
 */
function drawCandle(
  gfx: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  bodyW: number,
  bodyTop: number,
  bodyH: number,
  wickTop: number,
  wickBot: number,
  color: number,
): void {
  const topY = cy + bodyTop;
  const botY = topY + bodyH;

  // Wicks
  if (wickTop > 0) {
    gfx.lineStyle(2, color, 0.85);
    gfx.lineBetween(cx, topY, cx, topY - wickTop);
  }
  if (wickBot > 0) {
    gfx.lineStyle(2, color, 0.85);
    gfx.lineBetween(cx, botY, cx, botY + wickBot);
  }

  // Body
  gfx.fillStyle(color, 1);
  gfx.fillRect(cx - bodyW / 2, topY, bodyW, bodyH);
}

// ---------------------------------------------------------------------------
// 15 candle patterns
// ---------------------------------------------------------------------------

const CANDLE_PATTERNS: CandlePattern[] = [
  // 1. Doji
  {
    name: "Doji",
    draw(gfx, cx, cy) {
      const wickLen = 55;
      gfx.lineStyle(2, COLORS.white, 0.9);
      gfx.lineBetween(cx, cy - wickLen, cx, cy + wickLen);
      // Tiny 2 px body centred at cy
      gfx.fillStyle(COLORS.white, 0.9);
      gfx.fillRect(cx - 20, cy - 1, 40, 2);
    },
  },

  // 2. Hammer
  {
    name: "Hammer",
    draw(gfx, cx, cy, bw) {
      // Small body near top, long lower wick
      drawCandle(gfx, cx, cy, bw, -44, 22, 4, 66, COLORS.green);
    },
  },

  // 3. Shooting Star
  {
    name: "Shooting Star",
    draw(gfx, cx, cy, bw) {
      // Small body near bottom, long upper wick
      drawCandle(gfx, cx, cy, bw, 22, 22, 66, 4, COLORS.red);
    },
  },

  // 4. Bullish Engulfing
  {
    name: "Bullish Engulfing",
    draw(gfx, cx, cy) {
      const sp = 34;
      drawCandle(gfx, cx - sp, cy, 22, -15, 28, 6, 6, COLORS.red);   // small red
      drawCandle(gfx, cx + sp, cy, 34, -40, 70, 7, 7, COLORS.green); // large green
    },
  },

  // 5. Bearish Engulfing
  {
    name: "Bearish Engulfing",
    draw(gfx, cx, cy) {
      const sp = 34;
      drawCandle(gfx, cx - sp, cy, 22, -15, 28, 6, 6, COLORS.green); // small green
      drawCandle(gfx, cx + sp, cy, 34, -40, 70, 7, 7, COLORS.red);   // large red
    },
  },

  // 6. Morning Star
  {
    name: "Morning Star",
    draw(gfx, cx, cy) {
      const sp = 42;
      drawCandle(gfx, cx - sp, cy,      28, -40, 65, 5, 5, COLORS.red);   // big red
      drawCandle(gfx, cx,      cy + 28, 18, -10, 18, 12, 12, COLORS.white); // doji below
      drawCandle(gfx, cx + sp, cy,      28, -40, 65, 5, 5, COLORS.green); // big green
    },
  },

  // 7. Evening Star
  {
    name: "Evening Star",
    draw(gfx, cx, cy) {
      const sp = 42;
      drawCandle(gfx, cx - sp, cy,      28, -40, 65, 5, 5, COLORS.green); // big green
      drawCandle(gfx, cx,      cy - 28, 18, -10, 18, 12, 12, COLORS.white); // doji above
      drawCandle(gfx, cx + sp, cy,      28, -40, 65, 5, 5, COLORS.red);   // big red
    },
  },

  // 8. Three White Soldiers
  {
    name: "Three White Soldiers",
    draw(gfx, cx, cy) {
      const sp = 38;
      drawCandle(gfx, cx - sp, cy + 18, 24, -42, 58, 5, 5, COLORS.green);
      drawCandle(gfx, cx,      cy,      24, -42, 58, 5, 5, COLORS.green);
      drawCandle(gfx, cx + sp, cy - 18, 24, -42, 58, 5, 5, COLORS.green);
    },
  },

  // 9. Three Black Crows
  {
    name: "Three Black Crows",
    draw(gfx, cx, cy) {
      const sp = 38;
      drawCandle(gfx, cx - sp, cy - 18, 24, -42, 58, 5, 5, COLORS.red);
      drawCandle(gfx, cx,      cy,      24, -42, 58, 5, 5, COLORS.red);
      drawCandle(gfx, cx + sp, cy + 18, 24, -42, 58, 5, 5, COLORS.red);
    },
  },

  // 10. Spinning Top
  {
    name: "Spinning Top",
    draw(gfx, cx, cy, bw) {
      drawCandle(gfx, cx, cy, bw, -12, 24, 44, 44, COLORS.amber);
    },
  },

  // 11. Marubozu Bullish
  {
    name: "Marubozu Bullish",
    draw(gfx, cx, cy, bw) {
      drawCandle(gfx, cx, cy, bw, -55, 110, 0, 0, COLORS.green);
    },
  },

  // 12. Marubozu Bearish
  {
    name: "Marubozu Bearish",
    draw(gfx, cx, cy, bw) {
      drawCandle(gfx, cx, cy, bw, -55, 110, 0, 0, COLORS.red);
    },
  },

  // 13. Inverted Hammer
  {
    name: "Inverted Hammer",
    draw(gfx, cx, cy, bw) {
      // Small green body near bottom, long upper wick
      drawCandle(gfx, cx, cy, bw, 22, 22, 66, 4, COLORS.green);
    },
  },

  // 14. Hanging Man
  {
    name: "Hanging Man",
    draw(gfx, cx, cy, bw) {
      // Small red body near top, long lower wick (bearish)
      drawCandle(gfx, cx, cy, bw, -44, 22, 4, 66, COLORS.red);
    },
  },

  // 15. Dragonfly Doji
  {
    name: "Dragonfly Doji",
    draw(gfx, cx, cy) {
      // T-shape: horizontal crossbar + long lower wick only
      gfx.lineStyle(2, COLORS.cyan, 1);
      gfx.lineBetween(cx - 18, cy, cx + 18, cy);
      gfx.lineBetween(cx, cy, cx, cy + 72);
    },
  },
];

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export class CandleQuizScene extends BaseGameScene {
  // Round tracking
  private round = 0;
  private readonly TOTAL_ROUNDS = 10;
  private usedIndices = new Set<number>();
  private currentPatternIdx = 0;

  // Holds all per-round GameObjects (cleared each round)
  private roundContainer!: Phaser.GameObjects.Container;

  // Static header elements
  private roundText!: Phaser.GameObjects.Text;
  private streakBadge!: Phaser.GameObjects.Text;

  // Per-round countdown bar
  private readonly ROUND_TIME_S = 15;
  private roundTimeLeft = 15;
  private roundTimerAcc = 0;
  private roundTimerActive = false;
  private roundTimerBar!: Phaser.GameObjects.Graphics;

  // The shuffled-button index that maps to the correct answer this round
  private correctButtonIdx = 0;

  constructor() {
    super({ key: "CandleQuizScene" });
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  override create(): void {
    this.timeLeft = 60;

    // Full-scene background
    const bg = this.add.graphics().setDepth(0);
    bg.fillStyle(COLORS.bg, 1);
    bg.fillRect(0, 0, this.scale.width, this.scale.height);

    // Persistent round timer bar (drawn over bg, under HUD)
    this.roundTimerBar = this.add.graphics().setDepth(15);

    // Container for all per-round objects
    this.roundContainer = this.add.container(0, 0).setDepth(10);

    // Static header labels
    this.buildStaticUI();

    // Call base (renders scoreText + timerText, emits scene-ready)
    super.create();

    // Ensure HUD is above everything else
    this.scoreText.setDepth(100);
    this.timerText.setDepth(100);

    // Start
    this.round = 0;
    this.usedIndices.clear();
    this.nextRound();
  }

  private buildStaticUI(): void {
    const W = this.scale.width;

    this.roundText = this.add
      .text(W / 2, 18, "Round 0 / 10", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.muted,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);

    this.add
      .text(W / 2, 50, "What pattern is this?", {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.md}px`,
        color: HEX_COLORS.white,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);

    this.streakBadge = this.add
      .text(W / 2, 75, "", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.amber,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);
  }

  // ---------------------------------------------------------------------------
  // Round timer bar
  // ---------------------------------------------------------------------------

  private redrawTimerBar(fraction: number): void {
    const W = this.scale.width;
    const barX = 16;
    const barY = 100;
    const barW = W - 32;
    const barH = 5;

    let color: number = COLORS.green;
    if (fraction < 0.5) color = COLORS.amber;
    if (fraction < 0.25) color = COLORS.red;

    this.roundTimerBar.clear();

    // Track
    this.roundTimerBar.fillStyle(COLORS.border, 1);
    this.roundTimerBar.fillRect(barX, barY, barW, barH);

    // Fill
    this.roundTimerBar.fillStyle(color, 1);
    this.roundTimerBar.fillRect(barX, barY, Math.max(0, barW * fraction), barH);
  }

  // ---------------------------------------------------------------------------
  // Round flow
  // ---------------------------------------------------------------------------

  private nextRound(): void {
    if (this.round >= this.TOTAL_ROUNDS) {
      this.gameOver();
      return;
    }

    this.round++;
    this.roundText.setText(`Round ${this.round} / ${this.TOTAL_ROUNDS}`);
    this.streakBadge.setText(this.streak >= 3 ? `Streak ${this.streak}` : "");

    // Reset per-round timer
    this.roundTimeLeft = this.ROUND_TIME_S;
    this.roundTimerAcc = 0;
    this.roundTimerActive = true;
    this.redrawTimerBar(1);

    // Wipe previous round objects
    this.roundContainer.removeAll(true);

    // Pick pattern
    this.currentPatternIdx = this.pickPattern();

    // Draw candle graphic
    this.drawPattern();

    // Build option buttons — returns the correct-button index in shuffled layout
    this.correctButtonIdx = this.buildOptions();
  }

  private pickPattern(): number {
    // Build pool of unused indices
    let pool: number[] = [];
    for (let i = 0; i < CANDLE_PATTERNS.length; i++) {
      if (!this.usedIndices.has(i)) pool.push(i);
    }
    if (pool.length === 0) {
      this.usedIndices.clear();
      pool = CANDLE_PATTERNS.map((_, i) => i);
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.usedIndices.add(chosen);
    return chosen;
  }

  // ---------------------------------------------------------------------------
  // Pattern rendering
  // ---------------------------------------------------------------------------

  private drawPattern(): void {
    const W = this.scale.width;
    const cx = W / 2;
    const cy = this.scale.height * 0.35;
    const bw = 40;  // body width hint
    const bh = 80;  // body height hint (patterns use their own sizing)

    // Panel backdrop
    const panel = this.add.graphics();
    panel.fillStyle(COLORS.cardBg, 0.7);
    panel.fillRoundedRect(cx - 115, cy - 110, 230, 215, 14);
    panel.lineStyle(1, COLORS.cyan, 0.18);
    panel.strokeRoundedRect(cx - 115, cy - 110, 230, 215, 14);

    // Candle graphic
    const candleGfx = this.add.graphics();
    CANDLE_PATTERNS[this.currentPatternIdx].draw(candleGfx, cx, cy, bw, bh);

    this.roundContainer.add([panel, candleGfx]);
  }

  // ---------------------------------------------------------------------------
  // Option buttons
  // Returns the index (0-3) of the button that holds the correct answer.
  // ---------------------------------------------------------------------------

  private buildOptions(): number {
    const W = this.scale.width;
    const H = this.scale.height;

    const correctName = CANDLE_PATTERNS[this.currentPatternIdx].name;

    // Build wrong answers pool (excluding current pattern)
    const wrongPool = CANDLE_PATTERNS
      .filter((_, i) => i !== this.currentPatternIdx)
      .map(p => p.name);

    // Fisher-Yates shuffle wrong pool
    for (let i = wrongPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wrongPool[i], wrongPool[j]] = [wrongPool[j], wrongPool[i]];
    }

    // 4 options: 1 correct + 3 wrong
    const options = [correctName, wrongPool[0], wrongPool[1], wrongPool[2]];

    // Shuffle options to randomise button position
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }

    const correctIdx = options.indexOf(correctName);

    // Layout: 2x2 grid centred in the lower half
    const btnW = Math.min(Math.floor((W - 48) / 2), 210);
    const btnH = 52;
    const colGap = 10;
    const rowGap = 10;
    const gridCenterX = W / 2;
    const gridTopY = H * 0.63;

    const positions = [
      { x: gridCenterX - btnW / 2 - colGap / 2, y: gridTopY + btnH / 2 },
      { x: gridCenterX + btnW / 2 + colGap / 2, y: gridTopY + btnH / 2 },
      { x: gridCenterX - btnW / 2 - colGap / 2, y: gridTopY + btnH + rowGap + btnH / 2 },
      { x: gridCenterX + btnW / 2 + colGap / 2, y: gridTopY + btnH + rowGap + btnH / 2 },
    ];

    // Keep references to each button so we can highlight the correct one on wrong/timeout
    const buttons: Phaser.GameObjects.Container[] = [];

    options.forEach((label, i) => {
      const { x, y } = positions[i];
      const btn = this.createCyanButton(
        x,
        y,
        label,
        () => this.handleAnswer(i, correctIdx, buttons),
        btnW,
        btnH,
      );
      btn.setDepth(30);
      this.roundContainer.add(btn);
      buttons.push(btn);
    });

    return correctIdx;
  }

  // ---------------------------------------------------------------------------
  // Answer evaluation
  // ---------------------------------------------------------------------------

  private handleAnswer(
    selectedIdx: number,
    correctIdx: number,
    buttons: Phaser.GameObjects.Container[],
  ): void {
    // Disable all buttons immediately
    this.roundTimerActive = false;
    buttons.forEach(b => b.disableInteractive());

    if (selectedIdx === correctIdx) {
      // Streak is currently N; addScore will increment it to N+1.
      // Award +25 bonus if streak will reach 5 (current streak is 4).
      const bonus = this.streak >= 4 ? 25 : 0;
      this.addScore(10 + bonus, buttons[selectedIdx].x, buttons[selectedIdx].y);

      this.flashButton(buttons[selectedIdx], COLORS.green, false);

      if (bonus > 0) {
        this.showBonusLabel(buttons[selectedIdx].x, buttons[selectedIdx].y - 30, `+${bonus} BONUS!`);
      }

      this.time.delayedCall(800, () => this.nextRound());
    } else {
      this.wrongAnswer();
      this.flashButton(buttons[selectedIdx], COLORS.red, false);
      this.flashButton(buttons[correctIdx], COLORS.green, true);  // keep correct lit
      this.time.delayedCall(1500, () => this.nextRound());
    }
  }

  private showBonusLabel(x: number, y: number, text: string): void {
    const lbl = this.add
      .text(x, y, text, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.amber,
      })
      .setOrigin(0.5)
      .setDepth(60);
    this.roundContainer.add(lbl);
    this.tweens.add({
      targets: lbl,
      y: y - 30,
      alpha: 0,
      duration: 900,
      ease: "Power2",
      onComplete: () => lbl.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // Button highlight
  // ---------------------------------------------------------------------------

  /**
   * Repaint a button's background graphics in a given colour.
   * @param btn        - Container from createCyanButton
   * @param color      - Fill/stroke colour (COLORS.*)
   * @param persistent - If false, button scales briefly then settles
   */
  private flashButton(
    btn: Phaser.GameObjects.Container,
    color: number,
    persistent: boolean,
  ): void {
    const bg = btn.getAt(0) as Phaser.GameObjects.Graphics | undefined;
    if (!bg) return;

    // Recover width/height from the container's hit area (set by createCyanButton)
    const hitArea = btn.input?.hitArea as Phaser.Geom.Rectangle | undefined;
    const bW = hitArea?.width ?? 180;
    const bH = hitArea?.height ?? 52;

    bg.clear();
    bg.fillStyle(color, persistent ? 0.35 : 0.5);
    bg.fillRoundedRect(-bW / 2, -bH / 2, bW, bH, 10);
    bg.lineStyle(2, color, 0.9);
    bg.strokeRoundedRect(-bW / 2, -bH / 2, bW, bH, 10);

    if (!persistent) {
      this.tweens.add({
        targets: btn,
        scaleX: 1.08,
        scaleY: 1.08,
        yoyo: true,
        duration: 120,
        ease: "Power2",
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Update loop
  // ---------------------------------------------------------------------------

  override update(time: number, delta: number): void {
    super.update(time, delta);

    if (this.isPaused || !this.roundTimerActive) return;

    // Per-round countdown
    this.roundTimerAcc += delta;
    if (this.roundTimerAcc >= 1000) {
      this.roundTimerAcc -= 1000;
      this.roundTimeLeft = Math.max(0, this.roundTimeLeft - 1);
    }

    this.redrawTimerBar(this.roundTimeLeft / this.ROUND_TIME_S);

    if (this.roundTimeLeft <= 0) {
      this.onRoundTimeout();
    }
  }

  private onRoundTimeout(): void {
    this.roundTimerActive = false;

    // Disable every button in the container
    this.roundContainer.each((obj: Phaser.GameObjects.GameObject) => {
      if (obj instanceof Phaser.GameObjects.Container) {
        obj.disableInteractive();
      }
    });

    this.wrongAnswer();

    // Collect button references again (they're children after panel + candleGfx)
    const btns: Phaser.GameObjects.Container[] = [];
    this.roundContainer.each((obj: Phaser.GameObjects.GameObject) => {
      if (obj instanceof Phaser.GameObjects.Container) {
        btns.push(obj as Phaser.GameObjects.Container);
      }
    });

    if (btns[this.correctButtonIdx]) {
      this.flashButton(btns[this.correctButtonIdx], COLORS.green, true);
    }

    // "TIME!" label
    const lbl = this.add
      .text(this.scale.width / 2, this.scale.height * 0.57, "TIME!", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.xl}px`,
        color: HEX_COLORS.amber,
      })
      .setOrigin(0.5)
      .setDepth(55);
    this.roundContainer.add(lbl);
    this.tweens.add({
      targets: lbl,
      scaleX: 1.4,
      scaleY: 1.4,
      alpha: 0,
      duration: 900,
      ease: "Power2",
    });

    this.time.delayedCall(1500, () => this.nextRound());
  }

  // ---------------------------------------------------------------------------
  // Cleanup
  // ---------------------------------------------------------------------------

  destroy(): void {
    EventBus.typedOff("pause-toggle");
  }
}
