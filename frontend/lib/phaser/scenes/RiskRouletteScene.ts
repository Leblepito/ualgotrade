/**
 * RiskRouletteScene — Risk management quiz with a spinning roulette wheel.
 * Players answer 10 questions on position sizing, drawdown, and kill-switch rules.
 * Correct answers spin the wheel for bonus XP (10–50). Wrong answers shake the wheel.
 * Global timer: 120 s.
 */

import * as Phaser from "phaser";
import { BaseGameScene } from "./BaseGameScene";
import { COLORS, HEX_COLORS, FONTS, createParticleBurst } from "../utils/theme";
import { EventBus } from "../EventBus";

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

interface Question {
  text: string;
  options: string[];
  correct: number;
  explanation: string;
}

const QUESTIONS: Question[] = [
  {
    text: "Account $10,000, risk 2% per trade. Max loss per trade?",
    options: ["$100", "$200", "$500", "$1,000"],
    correct: 1,
    explanation: "Position Risk = Account × Risk% = $10,000 × 2% = $200",
  },
  {
    text: "Entry $50,000, SL $49,000. Position size for $200 risk?",
    options: ["0.1 BTC", "0.2 BTC", "0.5 BTC", "1.0 BTC"],
    correct: 1,
    explanation: "Size = Risk / |Entry - SL| = $200 / $1,000 = 0.2 BTC",
  },
  {
    text: "Win rate 60%, avg win $300, avg loss $200. Profit Factor?",
    options: ["0.90", "1.50", "2.25", "3.00"],
    correct: 2,
    explanation: "PF = (WR × AvgWin) / ((1-WR) × AvgLoss) = (0.6×300)/(0.4×200) = 2.25",
  },
  {
    text: "Portfolio $50K, max 25% exposure per asset. Max position?",
    options: ["$5,000", "$10,000", "$12,500", "$25,000"],
    correct: 2,
    explanation: "Max Exposure = Portfolio × 25% = $50,000 × 0.25 = $12,500",
  },
  {
    text: "3 consecutive 2% losses. Total drawdown?",
    options: ["6.00%", "5.88%", "5.50%", "4.00%"],
    correct: 1,
    explanation: "Compound: 1 - (0.98)³ = 1 - 0.9412 = 5.88%",
  },
  {
    text: "Kelly criterion: 60% WR, 2:1 R:R. Half-Kelly fraction?",
    options: ["10%", "15%", "20%", "30%"],
    correct: 2,
    explanation: "Kelly = (bp-q)/b = (2×0.6-0.4)/2 = 0.4. Half-Kelly = 20%",
  },
  {
    text: "ATR = 500, multiplier 1.5×. Dynamic SL distance?",
    options: ["250", "500", "750", "1,000"],
    correct: 2,
    explanation: "SL Distance = ATR × Multiplier = 500 × 1.5 = 750",
  },
  {
    text: "TP1 filled at 60% position. Move SL to?",
    options: ["Original SL", "Breakeven", "TP1 level", "Close all"],
    correct: 1,
    explanation:
      "Standard risk management: TP1 fill → move SL to breakeven to protect remaining 40%",
  },
  {
    text: "8/10 daily trades used, 2 losers. What to do?",
    options: ["Stop trading", "Continue (2 left)", "Double next size", "Revenge trade"],
    correct: 1,
    explanation:
      "2 trades remaining within daily limit. Losses are normal. Continue with discipline.",
  },
  {
    text: "15% portfolio drawdown hit. Kill switch action?",
    options: ["Reduce size 50%", "Stop all trading", "Hedge positions", "Wait for recovery"],
    correct: 1,
    explanation:
      "15% drawdown = kill switch trigger. Stop ALL trading. Review strategy before resuming.",
  },
];

/** XP awarded per wheel slice (index 0-7, outermost slice first) */
const SLICE_XP = [10, 15, 20, 25, 30, 35, 40, 50];

/** Fill colours for each wheel slice */
const SLICE_COLORS: number[] = [
  COLORS.cyan,
  COLORS.green,
  COLORS.red,
  COLORS.amber,
  COLORS.purple,
  COLORS.white,
  COLORS.muted,
  COLORS.cardBg,
];

const SLICE_COUNT = 8;
const SLICE_ANGLE = (Math.PI * 2) / SLICE_COUNT;

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export class RiskRouletteScene extends BaseGameScene {
  // Question state
  private questionIdx = 0;
  private answering = false; // block input during spin / feedback

  // Wheel rendering
  private wheelGfx!: Phaser.GameObjects.Graphics;
  private wheelContainer!: Phaser.GameObjects.Container;
  private wheelRotation = 0; // current rotation in radians

  // Pointer graphic (triangle at top, static)
  private pointerGfx!: Phaser.GameObjects.Graphics;

  // UI containers rebuilt per question
  private questionContainer!: Phaser.GameObjects.Container;

  // Static HUD elements
  private questionCounterText!: Phaser.GameObjects.Text;

  // Wheel geometry (computed in create based on viewport)
  private wheelCX = 0;
  private wheelCY = 0;
  private wheelRadius = 0;

  constructor() {
    super({ key: "RiskRouletteScene" });
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  override create(): void {
    this.timeLeft = 120;

    const W = this.scale.width;
    const H = this.scale.height;

    // Background
    const bg = this.add.graphics().setDepth(0);
    bg.fillStyle(COLORS.bg, 1);
    bg.fillRect(0, 0, W, H);

    // Compute wheel geometry — upper ~45% of screen, capped at 130px radius
    this.wheelRadius = Math.min(Math.floor(Math.min(W, H) * 0.24), 130);
    this.wheelCX = W / 2;
    this.wheelCY = 60 + this.wheelRadius + 16;

    // Container that rotates (the wheel sits inside)
    this.wheelContainer = this.add.container(this.wheelCX, this.wheelCY).setDepth(20);
    this.wheelGfx = this.add.graphics().setDepth(20);
    this.wheelContainer.add(this.wheelGfx);

    // Draw initial wheel
    this.redrawWheel(0);

    // Pointer (static, above wheel container)
    this.pointerGfx = this.add.graphics().setDepth(30);
    this.drawPointer();

    // Question container
    this.questionContainer = this.add.container(0, 0).setDepth(10);

    // Question counter (top centre, below base HUD)
    this.questionCounterText = this.add
      .text(W / 2, 18, "Q1 / 10", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.muted,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);

    // Base HUD (score + timer)
    super.create();
    this.scoreText.setDepth(110);
    this.timerText.setDepth(110);

    // Resize handler
    this.scale.on("resize", () => this.onResize());

    // Show first question
    this.questionIdx = 0;
    this.showQuestion(this.questionIdx);
  }

  // ---------------------------------------------------------------------------
  // Resize
  // ---------------------------------------------------------------------------

  private onResize(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    this.wheelRadius = Math.min(Math.floor(Math.min(W, H) * 0.24), 130);
    this.wheelCX = W / 2;
    this.wheelCY = 60 + this.wheelRadius + 16;

    this.wheelContainer.setPosition(this.wheelCX, this.wheelCY);
    this.redrawWheel(this.wheelRotation);
    this.drawPointer();
    this.questionCounterText.setX(W / 2);
  }

  // ---------------------------------------------------------------------------
  // Wheel rendering
  // ---------------------------------------------------------------------------

  /**
   * Redraw wheel slices + labels + border + center circle.
   * rotation — offset in radians applied to all slices.
   */
  private redrawWheel(rotation: number): void {
    this.wheelGfx.clear();

    const r = this.wheelRadius;

    for (let i = 0; i < SLICE_COUNT; i++) {
      const startAngle = rotation + i * SLICE_ANGLE - Math.PI / 2;
      const endAngle = startAngle + SLICE_ANGLE;

      // Slice fill
      this.wheelGfx.fillStyle(SLICE_COLORS[i], 1);
      this.wheelGfx.beginPath();
      this.wheelGfx.moveTo(0, 0);
      this.wheelGfx.arc(0, 0, r, startAngle, endAngle, false);
      this.wheelGfx.closePath();
      this.wheelGfx.fillPath();

      // Slice border
      this.wheelGfx.lineStyle(1.5, COLORS.bg, 0.7);
      this.wheelGfx.beginPath();
      this.wheelGfx.moveTo(0, 0);
      this.wheelGfx.arc(0, 0, r, startAngle, endAngle, false);
      this.wheelGfx.closePath();
      this.wheelGfx.strokePath();
    }

    // Outer ring
    this.wheelGfx.lineStyle(2, COLORS.white, 0.5);
    this.wheelGfx.strokeCircle(0, 0, r);

    // Center circle
    this.wheelGfx.fillStyle(COLORS.bg, 1);
    this.wheelGfx.fillCircle(0, 0, 20);
    this.wheelGfx.lineStyle(1.5, COLORS.cyan, 0.6);
    this.wheelGfx.strokeCircle(0, 0, 20);

    // XP labels on slices — rendered as separate text children
    // Remove old label children (everything after the graphics object)
    while (this.wheelContainer.length > 1) {
      const child = this.wheelContainer.getAt(1) as Phaser.GameObjects.GameObject;
      this.wheelContainer.remove(child, true);
    }

    for (let i = 0; i < SLICE_COUNT; i++) {
      const midAngle = rotation + i * SLICE_ANGLE - Math.PI / 2 + SLICE_ANGLE / 2;
      const labelR = r * 0.65;
      const lx = Math.cos(midAngle) * labelR;
      const ly = Math.sin(midAngle) * labelR;

      // Pick a contrasting text colour
      const isLight =
        SLICE_COLORS[i] === COLORS.white ||
        SLICE_COLORS[i] === COLORS.muted ||
        SLICE_COLORS[i] === COLORS.amber;
      const textColor = isLight ? HEX_COLORS.bg : HEX_COLORS.white;

      const lbl = this.add
        .text(lx, ly, `+${SLICE_XP[i]}`, {
          fontFamily: FONTS.mono,
          fontSize: `${FONTS.size.sm}px`,
          color: textColor,
        })
        .setOrigin(0.5);

      this.wheelContainer.add(lbl);
    }
  }

  /** Draw a red filled triangle pointer just above the wheel center top */
  private drawPointer(): void {
    this.pointerGfx.clear();

    const tipX = this.wheelCX;
    const tipY = this.wheelCY - this.wheelRadius - 2;
    const halfBase = 10;
    const pointerH = 18;

    this.pointerGfx.fillStyle(COLORS.red, 1);
    this.pointerGfx.beginPath();
    this.pointerGfx.moveTo(tipX, tipY);
    this.pointerGfx.lineTo(tipX - halfBase, tipY - pointerH);
    this.pointerGfx.lineTo(tipX + halfBase, tipY - pointerH);
    this.pointerGfx.closePath();
    this.pointerGfx.fillPath();

    this.pointerGfx.lineStyle(1, COLORS.white, 0.7);
    this.pointerGfx.strokeTriangle(
      tipX,
      tipY,
      tipX - halfBase,
      tipY - pointerH,
      tipX + halfBase,
      tipY - pointerH,
    );
  }

  // ---------------------------------------------------------------------------
  // Question flow
  // ---------------------------------------------------------------------------

  private showQuestion(idx: number): void {
    this.answering = false;

    // Update counter
    this.questionCounterText.setText(`Q${idx + 1} / ${QUESTIONS.length}`);

    // Clear previous question UI
    this.questionContainer.removeAll(true);

    const W = this.scale.width;
    const _H = this.scale.height;
    const q = QUESTIONS[idx];

    // Question text panel — positioned below wheel
    const panelTop = this.wheelCY + this.wheelRadius + 18;
    const panelW = Math.min(W - 32, 480);
    const panelX = W / 2;

    const questionPanel = this.add.graphics();
    questionPanel.fillStyle(COLORS.cardBg, 0.8);
    questionPanel.fillRoundedRect(panelX - panelW / 2, panelTop, panelW, 70, 12);
    questionPanel.lineStyle(1, COLORS.cyan, 0.18);
    questionPanel.strokeRoundedRect(panelX - panelW / 2, panelTop, panelW, 70, 12);

    const questionText = this.add
      .text(panelX, panelTop + 35, q.text, {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.white,
        wordWrap: { width: panelW - 24, useAdvancedWrap: true },
        align: "center",
      })
      .setOrigin(0.5);

    this.questionContainer.add([questionPanel, questionText]);

    // Re-measure actual text height and resize panel to fit
    const textH = questionText.height;
    if (textH > 50) {
      const newH = textH + 20;
      questionPanel.clear();
      questionPanel.fillStyle(COLORS.cardBg, 0.8);
      questionPanel.fillRoundedRect(panelX - panelW / 2, panelTop, panelW, newH, 12);
      questionPanel.lineStyle(1, COLORS.cyan, 0.18);
      questionPanel.strokeRoundedRect(panelX - panelW / 2, panelTop, panelW, newH, 12);
      questionText.setY(panelTop + newH / 2);
    }

    // Option buttons — 2×2 grid
    const textBottom = panelTop + Math.max(70, questionText.height + 20);
    const gridTop = textBottom + 14;

    const btnW = Math.min(Math.floor((W - 48) / 2), 210);
    const btnH = Math.max(52, 48); // touch-friendly min 48px
    const colGap = 10;
    const rowGap = 10;

    const positions = [
      { x: W / 2 - btnW / 2 - colGap / 2, y: gridTop + btnH / 2 },
      { x: W / 2 + btnW / 2 + colGap / 2, y: gridTop + btnH / 2 },
      { x: W / 2 - btnW / 2 - colGap / 2, y: gridTop + btnH + rowGap + btnH / 2 },
      { x: W / 2 + btnW / 2 + colGap / 2, y: gridTop + btnH + rowGap + btnH / 2 },
    ];

    const buttons: Phaser.GameObjects.Container[] = [];

    q.options.forEach((label, i) => {
      const { x, y } = positions[i];
      const btn = this.createCyanButton(x, y, label, () => this.handleAnswer(i, buttons), btnW, btnH);
      btn.setDepth(30);
      this.questionContainer.add(btn);
      buttons.push(btn);
    });

    // Fade in
    this.questionContainer.setAlpha(0);
    this.tweens.add({
      targets: this.questionContainer,
      alpha: 1,
      duration: 200,
      ease: "Linear",
    });
  }

  // ---------------------------------------------------------------------------
  // Answer handling
  // ---------------------------------------------------------------------------

  private handleAnswer(selectedIdx: number, buttons: Phaser.GameObjects.Container[]): void {
    if (this.answering) return;
    this.answering = true;

    // Disable all buttons immediately
    buttons.forEach((b) => b.disableInteractive());

    const q = QUESTIONS[this.questionIdx];

    if (selectedIdx === q.correct) {
      this.onCorrectAnswer(selectedIdx, buttons, q.explanation);
    } else {
      this.onWrongAnswer(selectedIdx, q.correct, buttons, q.explanation);
    }
  }

  private onCorrectAnswer(
    selectedIdx: number,
    buttons: Phaser.GameObjects.Container[],
    explanation: string,
  ): void {
    // Flash selected button green
    this.flashButton(buttons[selectedIdx], COLORS.green, true);

    // Spin the wheel — land on a random slice
    const extraSpins = 3 + Math.random(); // 3–4 full rotations
    const targetRotation = this.wheelRotation + Math.PI * 2 * extraSpins;
    const snappedTarget =
      targetRotation + Math.floor(Math.random() * SLICE_COUNT) * SLICE_ANGLE;

    const spinProxy = { value: this.wheelRotation };

    this.tweens.add({
      targets: spinProxy,
      value: snappedTarget,
      duration: 2500,
      ease: "Cubic.easeOut",
      onUpdate: () => {
        this.wheelRotation = spinProxy.value;
        this.wheelContainer.setRotation(spinProxy.value);
      },
      onComplete: () => {
        this.wheelRotation = snappedTarget % (Math.PI * 2);
        this.wheelContainer.setRotation(this.wheelRotation);

        // Determine landing slice — pointer is at top (–π/2)
        // The pointer points at angle 0 relative to canvas top.
        // Slice i covers [i*SLICE_ANGLE, (i+1)*SLICE_ANGLE) in local coords,
        // starting from –π/2 before rotation.
        const normalised =
          (((-this.wheelRotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
        const sliceIdx = Math.floor(normalised / SLICE_ANGLE) % SLICE_COUNT;
        const bonusXP = SLICE_XP[sliceIdx];

        // Score: 25 base + bonus from wheel
        this.addScore(25 + bonusXP, this.wheelCX, this.wheelCY);

        // Particle burst at wheel center
        createParticleBurst(this, this.wheelCX, this.wheelCY, COLORS.cyan, 10);

        // Show explanation then advance
        this.showExplanation(explanation, true, () => {
          this.nextQuestion();
        });
      },
    });

    // Motion blur trail: alpha pulses on wheelContainer during spin
    this.tweens.add({
      targets: this.wheelContainer,
      alpha: 0.75,
      yoyo: true,
      repeat: 5,
      duration: 200,
      ease: "Linear",
    });
  }

  private onWrongAnswer(
    selectedIdx: number,
    correctIdx: number,
    buttons: Phaser.GameObjects.Container[],
    explanation: string,
  ): void {
    this.wrongAnswer(); // base: camera shake + red flash

    // Flash wrong button red
    this.flashButton(buttons[selectedIdx], COLORS.red, false);

    // Highlight correct button green
    this.flashButton(buttons[correctIdx], COLORS.green, true);

    // Wheel shake tween (brief horizontal oscillation)
    this.tweens.add({
      targets: this.wheelContainer,
      x: this.wheelCX + 6,
      yoyo: true,
      repeat: 3,
      duration: 60,
      ease: "Linear",
      onComplete: () => {
        this.wheelContainer.setX(this.wheelCX);
      },
    });

    // Show explanation then advance after 2s total
    this.showExplanation(explanation, false, () => {
      this.nextQuestion();
    });
  }

  // ---------------------------------------------------------------------------
  // Explanation card
  // ---------------------------------------------------------------------------

  private showExplanation(text: string, correct: boolean, onDone: () => void): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const panelW = Math.min(W - 32, 420);
    const panelH = 80;
    const panelX = W / 2;
    const panelY = H - panelH - 16;

    const borderColor = correct ? COLORS.green : COLORS.red;
    const hexBorder = correct ? HEX_COLORS.green : HEX_COLORS.red;

    const card = this.add.graphics().setDepth(80);
    card.fillStyle(COLORS.cardBg, 0.95);
    card.fillRoundedRect(panelX - panelW / 2, panelY, panelW, panelH, 12);
    card.lineStyle(1.5, borderColor, 0.6);
    card.strokeRoundedRect(panelX - panelW / 2, panelY, panelW, panelH, 12);

    const label = this.add
      .text(panelX, panelY + panelH / 2, text, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: hexBorder,
        wordWrap: { width: panelW - 24, useAdvancedWrap: true },
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(81);

    // Grow card if text overflows
    const textH = label.height;
    if (textH > panelH - 16) {
      const newH = textH + 20;
      card.clear();
      card.fillStyle(COLORS.cardBg, 0.95);
      card.fillRoundedRect(panelX - panelW / 2, panelY, panelW, newH, 12);
      card.lineStyle(1.5, borderColor, 0.6);
      card.strokeRoundedRect(panelX - panelW / 2, panelY, panelW, newH, 12);
      label.setY(panelY + newH / 2);
    }

    const delay = correct ? 1500 : 2000;

    this.time.delayedCall(delay, () => {
      this.tweens.add({
        targets: [card, label],
        alpha: 0,
        duration: 200,
        onComplete: () => {
          card.destroy();
          label.destroy();
          onDone();
        },
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Question progression
  // ---------------------------------------------------------------------------

  private nextQuestion(): void {
    this.questionIdx++;

    if (this.questionIdx >= QUESTIONS.length) {
      this.gameOver();
      return;
    }

    // Fade out current question UI then show next
    this.tweens.add({
      targets: this.questionContainer,
      alpha: 0,
      duration: 200,
      ease: "Linear",
      onComplete: () => {
        this.showQuestion(this.questionIdx);
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Button flash helper (mirrors CandleQuizScene pattern)
  // ---------------------------------------------------------------------------

  private flashButton(
    btn: Phaser.GameObjects.Container,
    color: number,
    persistent: boolean,
  ): void {
    const bg = btn.getAt(0) as Phaser.GameObjects.Graphics | undefined;
    if (!bg) return;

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
  }

  // ---------------------------------------------------------------------------
  // Cleanup
  // ---------------------------------------------------------------------------

  destroy(): void {
    EventBus.typedOff("pause-toggle");
  }
}
