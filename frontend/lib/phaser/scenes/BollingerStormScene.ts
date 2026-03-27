/**
 * BollingerStormScene — Bollinger Band squeeze prediction game.
 * 20 rounds. Detect the squeeze, pick direction UP or DOWN.
 */

import * as Phaser from "phaser";
import { BaseGameScene } from "./BaseGameScene";
import { COLORS, HEX_COLORS, FONTS, createParticleBurst } from "../utils/theme";

// ---------------------------------------------------------------------------
// Pure helpers (no scene dependency)
// ---------------------------------------------------------------------------

function generatePriceData(length: number, basePrice: number = 100): number[] {
  const data: number[] = [basePrice];
  for (let i = 1; i < length; i++) {
    const trend = Math.sin(i * 0.05) * 2;
    const noise = (Math.random() - 0.5) * 3;
    data.push(data[i - 1] + trend + noise);
  }
  return data;
}

interface BBResult {
  sma: number[];
  upper: number[];
  lower: number[];
  bandwidth: number[];
}

function calculateBB(
  data: number[],
  period: number = 20,
  multiplier: number = 2,
): BBResult {
  const sma: number[] = [];
  const upper: number[] = [];
  const lower: number[] = [];
  const bandwidth: number[] = [];

  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      sma.push(NaN);
      upper.push(NaN);
      lower.push(NaN);
      bandwidth.push(NaN);
      continue;
    }
    const slice = data.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period;
    const stdev = Math.sqrt(variance);

    const u = mean + multiplier * stdev;
    const l = mean - multiplier * stdev;
    const bw = mean !== 0 ? ((u - l) / mean) * 100 : 0;

    sma.push(mean);
    upper.push(u);
    lower.push(l);
    bandwidth.push(bw);
  }

  return { sma, upper, lower, bandwidth };
}

/** Get squeeze threshold multiplier per round (1-20). Lower = easier. */
function squeezeThresholdForRound(round: number): number {
  if (round <= 5) return 0.30;
  if (round <= 10) return 0.50;
  if (round <= 15) return 0.70;
  return 0.85;
}

/** Price movement magnitude after squeeze for direction reveal */
function revealMagnitudeForRound(round: number): number {
  if (round <= 5) return 5 + Math.random() * 3;
  if (round <= 10) return 3 + Math.random() * 2;
  if (round <= 15) return 2 + Math.random() * 1.5;
  return 1 + Math.random();
}

/** Bias toward "up" being correct in early rounds */
function correctDirectionForRound(round: number): "up" | "down" {
  const bias = round <= 10 ? 0.55 : 0.50;
  return Math.random() < bias ? "up" : "down";
}

// ---------------------------------------------------------------------------
// Scene constants
// ---------------------------------------------------------------------------

const CHART_HEIGHT_RATIO = 0.65;
const CHART_PADDING = { left: 50, right: 140, top: 10, bottom: 40 };
const BB_PERIOD = 20;
const PRICE_SCROLL_MS = 400;
const MAX_ROUNDS = 20;
const SCORE_PER_CORRECT = 30;
const SCORE_PENALTY = 10;
const COUNTDOWN_SECONDS = 3;

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export class BollingerStormScene extends BaseGameScene {
  // Round state
  private round = 0;
  private maxRounds = MAX_ROUNDS;
  private waitingForInput = false;
  private correctDirection: "up" | "down" = "up";
  private roundActive = false;

  // Chart data
  private priceData: number[] = [];
  private bbData!: BBResult;
  private visibleLength = 60;

  // Layout
  private chartX = 0;
  private chartY = 0;
  private chartW = 0;
  private chartH = 0;

  // Graphics objects
  private chartGfx!: Phaser.GameObjects.Graphics;
  private bwBarGfx!: Phaser.GameObjects.Graphics;
  private yAxisLabels: Phaser.GameObjects.Text[] = [];
  private bwLabelObj: Phaser.GameObjects.Text | null = null;

  // Stats panel texts
  private correctText!: Phaser.GameObjects.Text;
  private wrongText!: Phaser.GameObjects.Text;
  private streakText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;

  // Round UI
  private squeezeLabel!: Phaser.GameObjects.Text;
  private upButton!: Phaser.GameObjects.Container;
  private downButton!: Phaser.GameObjects.Container;
  private countdownText!: Phaser.GameObjects.Text;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private countdownRemaining = COUNTDOWN_SECONDS;

  // Scroll animation
  private scrollEvent!: Phaser.Time.TimerEvent;

  // Wrong counter (separate from streak-based total)
  private wrongCount = 0;

  constructor() {
    super({ key: "BollingerStormScene" });
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  create(): void {
    super.create();

    this.timeLeft = 90;
    this.round = 0;
    this.wrongCount = 0;

    this.setupLayout();
    this.createBackground();
    this.createChartArea();
    this.createStatsPanel();
    this.createRoundUI();

    // Init price data
    this.priceData = generatePriceData(this.visibleLength);
    this.bbData = calculateBB(this.priceData, BB_PERIOD);
    this.drawChart();
    this.drawBandwidthBar(this.currentBandwidth(), false);

    // Start first round after brief orientation pause
    this.time.delayedCall(2000, () => this.startRound());
  }

  override update(_time: number, delta: number): void {
    super.update(_time, delta);
    // Stats panel stays live
    this.streakText.setText(`Streak: ${this.streak}`);
  }

  // ---------------------------------------------------------------------------
  // Layout setup
  // ---------------------------------------------------------------------------

  private setupLayout(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    // Chart area occupies top 65% minus stats panel on right
    this.chartX = CHART_PADDING.left;
    this.chartY = 50; // below score/timer
    this.chartW = W - CHART_PADDING.left - CHART_PADDING.right;
    this.chartH = H * CHART_HEIGHT_RATIO - CHART_PADDING.top - CHART_PADDING.bottom;
  }

  // ---------------------------------------------------------------------------
  // Background
  // ---------------------------------------------------------------------------

  private createBackground(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    this.add.rectangle(W / 2, H / 2, W, H, COLORS.bg, 1).setDepth(0);
  }

  // ---------------------------------------------------------------------------
  // Chart area frame
  // ---------------------------------------------------------------------------

  private createChartArea(): void {
    const frame = this.add.graphics().setDepth(1);
    frame.lineStyle(1, COLORS.border, 1);
    frame.strokeRect(
      this.chartX,
      this.chartY,
      this.chartW,
      this.chartH + CHART_PADDING.bottom,
    );

    // Bandwidth bar frame — sits just below chart
    const bwY = this.chartY + this.chartH + CHART_PADDING.bottom + 6;
    const bwH = 12;
    frame.fillStyle(COLORS.cardBg, 1);
    frame.fillRect(this.chartX, bwY, this.chartW, bwH);
    frame.lineStyle(1, COLORS.border, 0.8);
    frame.strokeRect(this.chartX, bwY, this.chartW, bwH);

    // Label
    this.add.text(this.chartX, bwY - 14, "BANDWIDTH", {
      fontFamily: FONTS.mono,
      fontSize: "10px",
      color: HEX_COLORS.muted,
    }).setDepth(2);

    // Graphics objects for dynamic content
    this.chartGfx = this.add.graphics().setDepth(3);
    this.bwBarGfx = this.add.graphics().setDepth(3);
  }

  // ---------------------------------------------------------------------------
  // Stats panel (right side)
  // ---------------------------------------------------------------------------

  private createStatsPanel(): void {
    const W = this.scale.width;
    const panelX = W - CHART_PADDING.right + 10;
    const panelY = this.chartY;

    const panelGfx = this.add.graphics().setDepth(2);
    panelGfx.fillStyle(COLORS.cardBg, 0.8);
    panelGfx.fillRoundedRect(panelX, panelY, CHART_PADDING.right - 14, 130, 8);
    panelGfx.lineStyle(1, COLORS.border, 0.6);
    panelGfx.strokeRoundedRect(panelX, panelY, CHART_PADDING.right - 14, 130, 8);

    this.correctText = this.add.text(panelX + 10, panelY + 10, "Correct: 0", {
      fontFamily: FONTS.mono,
      fontSize: "13px",
      color: HEX_COLORS.green,
    }).setDepth(3);

    this.wrongText = this.add.text(panelX + 10, panelY + 36, "Wrong: 0", {
      fontFamily: FONTS.mono,
      fontSize: "13px",
      color: HEX_COLORS.red,
    }).setDepth(3);

    this.streakText = this.add.text(panelX + 10, panelY + 62, "Streak: 0", {
      fontFamily: FONTS.mono,
      fontSize: "13px",
      color: HEX_COLORS.amber,
    }).setDepth(3);

    this.roundText = this.add.text(panelX + 10, panelY + 100, "Round 0/20", {
      fontFamily: FONTS.mono,
      fontSize: "12px",
      color: HEX_COLORS.cyan,
    }).setDepth(3);
  }

  // ---------------------------------------------------------------------------
  // Round overlay UI
  // ---------------------------------------------------------------------------

  private createRoundUI(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    // "SQUEEZE DETECTED!" label — hidden initially
    this.squeezeLabel = this.add
      .text(W / 2, this.chartY + this.chartH * 0.5, "SQUEEZE DETECTED!", {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.xl}px`,
        color: HEX_COLORS.red,
        stroke: "#000000",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setAlpha(0)
      .setScale(0);

    // UP button
    this.upButton = this.buildDirectionButton(
      W / 2 - 120,
      H * 0.82,
      "UP",
      COLORS.green,
      HEX_COLORS.green,
      () => this.handlePick("up"),
    );
    this.upButton.setAlpha(0).setScale(0);

    // DOWN button
    this.downButton = this.buildDirectionButton(
      W / 2 + 120,
      H * 0.82,
      "DOWN",
      COLORS.red,
      HEX_COLORS.red,
      () => this.handlePick("down"),
    );
    this.downButton.setAlpha(0).setScale(0);

    // Countdown text
    this.countdownText = this.add
      .text(W / 2, H * 0.73, "", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.xl}px`,
        color: HEX_COLORS.amber,
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setAlpha(0);
  }

  private buildDirectionButton(
    x: number,
    y: number,
    label: string,
    color: number,
    hexColor: string,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const W = 200;
    const H = 64;

    const bg = this.add.graphics();
    bg.fillStyle(color, 0.18);
    bg.fillRoundedRect(-W / 2, -H / 2, W, H, 12);
    bg.lineStyle(2, color, 0.8);
    bg.strokeRoundedRect(-W / 2, -H / 2, W, H, 12);

    const arrow = label === "UP" ? "  UP" : "  DOWN";
    const prefix = label === "UP" ? "▲" : "▼";
    const txt = this.add
      .text(0, 0, `${prefix}${arrow}`, {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.md}px`,
        color: hexColor,
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [bg, txt]);
    container.setSize(W, H);
    container.setInteractive({ useHandCursor: true });
    container.setDepth(60);

    container.on("pointerover", () => {
      this.tweens.add({ targets: container, scaleX: 1.06, scaleY: 1.06, duration: 80 });
    });
    container.on("pointerout", () => {
      this.tweens.add({ targets: container, scaleX: 1, scaleY: 1, duration: 80 });
    });
    container.on("pointerdown", () => {
      if (this.waitingForInput) onClick();
    });

    return container;
  }

  // ---------------------------------------------------------------------------
  // Round logic
  // ---------------------------------------------------------------------------

  private startRound(): void {
    if (this.roundActive) return;
    this.round++;
    this.roundActive = true;
    this.roundText.setText(`Round ${this.round}/${this.maxRounds}`);

    // Fresh price data (keep last 40 as context, generate 20 more)
    const seed = this.priceData[this.priceData.length - 1] ?? 100;
    const newPoints = generatePriceData(20, seed);
    // Splice in squeeze: force bandwidth down near center
    const squeezeData = this.injectSqueeze(newPoints);

    // Determine correct direction before we build the reveal segment
    this.correctDirection = correctDirectionForRound(this.round);
    const magnitude = revealMagnitudeForRound(this.round);
    const revealPoints = this.buildRevealPoints(squeezeData, magnitude);

    // Full data = history tail + squeeze approach + squeeze + reveal
    const combined = [
      ...this.priceData.slice(-40),
      ...squeezeData,
      ...revealPoints,
    ];

    // We'll scroll through combined data. Identify the squeeze point index.
    this.priceData = combined.slice(0, this.visibleLength);
    this.bbData = calculateBB(this.priceData, BB_PERIOD);
    this.drawChart();
    this.drawBandwidthBar(this.currentBandwidth(), false);

    // Animate new bars scrolling in up to squeeze point
    const squeezeIdx = this.visibleLength + squeezeData.length - 1;

    let pointer = this.visibleLength;
    this.scrollEvent = this.time.addEvent({
      delay: PRICE_SCROLL_MS,
      repeat: squeezeData.length + 5,
      callback: () => {
        if (pointer < combined.length) {
          // Roll window
          this.priceData = combined.slice(
            Math.max(0, pointer - this.visibleLength + 1),
            pointer + 1,
          );
          this.bbData = calculateBB(this.priceData, BB_PERIOD);
          this.drawChart();
          const bw = this.currentBandwidth();
          const isSqueeze = pointer >= squeezeIdx;
          this.drawBandwidthBar(bw, isSqueeze);

          if (isSqueeze && !this.waitingForInput) {
            this.scrollEvent.remove();
            this.triggerSqueezeUI();
          }
          pointer++;
        }
      },
    });
  }

  /** Inject a squeeze pattern into price data by compressing variance */
  private injectSqueeze(data: number[]): number[] {
    const thresholdRatio = squeezeThresholdForRound(this.round);
    const result: number[] = [...data];
    const mid = data[Math.floor(data.length / 2)];
    // Pull points toward the mean to create tight band
    for (let i = 0; i < result.length; i++) {
      const compression = 1 - thresholdRatio;
      result[i] = mid + (result[i] - mid) * compression * 0.4;
    }
    return result;
  }

  /** Build 15 points after the squeeze that move in correctDirection */
  private buildRevealPoints(seed: number[], magnitude: number): number[] {
    const last = seed[seed.length - 1];
    const dir = this.correctDirection === "up" ? 1 : -1;
    const points: number[] = [];
    for (let i = 0; i < 15; i++) {
      const prev = points.length > 0 ? points[points.length - 1] : last;
      points.push(prev + dir * (magnitude / 15) + (Math.random() - 0.5) * 0.3);
    }
    return points;
  }

  // ---------------------------------------------------------------------------
  // Squeeze UI
  // ---------------------------------------------------------------------------

  private triggerSqueezeUI(): void {
    this.waitingForInput = true;

    // Border pulse
    this.flashBorder();

    // "SQUEEZE DETECTED!" pop
    this.squeezeLabel.setAlpha(1).setScale(0);
    this.tweens.add({
      targets: this.squeezeLabel,
      scale: 1,
      duration: 300,
      ease: "Back.easeOut",
    });

    // Show buttons
    this.showButtons();

    // Countdown
    this.countdownRemaining = COUNTDOWN_SECONDS;
    this.countdownText.setText(`${this.countdownRemaining}`).setAlpha(1);
    this.startCountdown();
  }

  private flashBorder(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const border = this.add.graphics().setDepth(200);
    border.lineStyle(4, COLORS.red, 1);
    border.strokeRect(2, 2, W - 4, H - 4);

    this.tweens.add({
      targets: border,
      alpha: 0,
      duration: 600,
      yoyo: true,
      repeat: 1,
      onComplete: () => border.destroy(),
    });
  }

  private showButtons(): void {
    for (const btn of [this.upButton, this.downButton]) {
      btn.setAlpha(0).setScale(0);
      this.tweens.add({
        targets: btn,
        alpha: 1,
        scale: 1,
        duration: 250,
        ease: "Back.easeOut",
      });
    }
  }

  private startCountdown(): void {
    if (this.countdownTimer) clearInterval(this.countdownTimer);

    this.countdownTimer = setInterval(() => {
      this.countdownRemaining--;
      if (this.countdownRemaining > 0) {
        this.countdownText.setText(`${this.countdownRemaining}`);
      } else {
        clearInterval(this.countdownTimer!);
        this.countdownTimer = null;
        if (this.waitingForInput) {
          // Time out — count as wrong
          this.countdownText.setText("TIME!").setColor(HEX_COLORS.red);
          this.resolveRound(null);
        }
      }
    }, 1000);
  }

  // ---------------------------------------------------------------------------
  // Input handling
  // ---------------------------------------------------------------------------

  private handlePick(direction: "up" | "down"): void {
    if (!this.waitingForInput) return;
    this.waitingForInput = false;
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    this.resolveRound(direction);
  }

  // ---------------------------------------------------------------------------
  // Round resolution
  // ---------------------------------------------------------------------------

  private resolveRound(picked: "up" | "down" | null): void {
    const isCorrect = picked === this.correctDirection;
    const W = this.scale.width;
    const H = this.scale.height;

    // Hide buttons and countdown
    this.tweens.add({
      targets: [this.upButton, this.downButton, this.countdownText],
      alpha: 0,
      duration: 200,
    });

    // Hide squeeze label
    this.tweens.add({
      targets: this.squeezeLabel,
      alpha: 0,
      scale: 0,
      duration: 200,
    });

    if (isCorrect) {
      this.addScore(SCORE_PER_CORRECT, W / 2, H * 0.75);
      this.correctText.setText(`Correct: ${this.correct}`);
      createParticleBurst(this, W / 2, H * 0.75, COLORS.green, 12);
      this.showResultLabel("CORRECT! +30", HEX_COLORS.green);
    } else {
      this.wrongCount++;
      this.wrongAnswer();
      this.score = Math.max(0, this.score - SCORE_PENALTY);
      this.scoreText.setText(`Score: ${this.score}`);
      this.wrongText.setText(`Wrong: ${this.wrongCount}`);
      const dirLabel = this.correctDirection.toUpperCase();
      this.showResultLabel(`WRONG! It was ${dirLabel}`, HEX_COLORS.red);
    }

    // Animate price continuation in correct direction
    this.animateReveal();

    // Next round after pause
    this.roundActive = false;
    this.time.delayedCall(1800, () => {
      if (this.round >= this.maxRounds) {
        this.gameOver();
      } else {
        this.startRound();
      }
    });
  }

  private showResultLabel(msg: string, color: string): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const label = this.add
      .text(W / 2, H * 0.68, msg, {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.lg}px`,
        color,
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(100)
      .setAlpha(0);

    this.tweens.add({
      targets: label,
      alpha: 1,
      y: H * 0.64,
      duration: 300,
      ease: "Power2",
      onComplete: () => {
        this.tweens.add({
          targets: label,
          alpha: 0,
          duration: 600,
          delay: 700,
          onComplete: () => label.destroy(),
        });
      },
    });
  }

  private animateReveal(): void {
    // Add a few more price points in the correct direction so the chart
    // visually confirms the breakout
    const magnitude = revealMagnitudeForRound(this.round);
    const dir = this.correctDirection === "up" ? 1 : -1;
    const steps = 5;

    let step = 0;
    const evt = this.time.addEvent({
      delay: 150,
      repeat: steps - 1,
      callback: () => {
        const last = this.priceData[this.priceData.length - 1];
        const next = last + dir * (magnitude / steps) + (Math.random() - 0.5) * 0.2;
        this.priceData.push(next);
        if (this.priceData.length > this.visibleLength) {
          this.priceData.shift();
        }
        this.bbData = calculateBB(this.priceData, BB_PERIOD);
        this.drawChart();
        this.drawBandwidthBar(this.currentBandwidth(), false);
        step++;
        if (step >= steps) evt.remove();
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Chart drawing
  // ---------------------------------------------------------------------------

  private mapToScreen(
    value: number,
    minVal: number,
    maxVal: number,
    idx: number,
    len: number,
  ): { x: number; y: number } {
    const range = maxVal - minVal || 1;
    const x = this.chartX + (idx / (len - 1)) * this.chartW;
    const y =
      this.chartY +
      this.chartH -
      ((value - minVal) / range) * this.chartH;
    return { x, y };
  }

  private drawChart(): void {
    this.chartGfx.clear();

    const data = this.priceData;
    const bb = this.bbData;
    const len = data.length;
    if (len < 2) return;

    // Determine min/max including BB bands (skip NaN)
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = 0; i < len; i++) {
      const vals = [
        data[i],
        isNaN(bb.upper[i]) ? data[i] : bb.upper[i],
        isNaN(bb.lower[i]) ? data[i] : bb.lower[i],
      ];
      for (const v of vals) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
    }
    const padding = (maxVal - minVal) * 0.1;
    minVal -= padding;
    maxVal += padding;

    // --- Price axis labels ---
    this.chartGfx.lineStyle(0, 0, 0);
    // (drawn separately; skip text in graphics)

    // --- BB fill (upper ↔ lower band area) ---
    const validStart = bb.upper.findIndex((v) => !isNaN(v));
    if (validStart >= 0) {
      this.chartGfx.fillStyle(COLORS.cyan, 0.07);
      this.chartGfx.beginPath();
      // Upper line forward
      for (let i = validStart; i < len; i++) {
        const { x, y } = this.mapToScreen(bb.upper[i], minVal, maxVal, i, len);
        if (i === validStart) this.chartGfx.moveTo(x, y);
        else this.chartGfx.lineTo(x, y);
      }
      // Lower line backward
      for (let i = len - 1; i >= validStart; i--) {
        const { x, y } = this.mapToScreen(bb.lower[i], minVal, maxVal, i, len);
        this.chartGfx.lineTo(x, y);
      }
      this.chartGfx.closePath();
      this.chartGfx.fillPath();
    }

    // --- BB upper band ---
    this.chartGfx.lineStyle(1, COLORS.cyan, 0.7);
    this.chartGfx.beginPath();
    let upperStarted = false;
    for (let i = 0; i < len; i++) {
      if (isNaN(bb.upper[i])) continue;
      const { x, y } = this.mapToScreen(bb.upper[i], minVal, maxVal, i, len);
      if (!upperStarted) { this.chartGfx.moveTo(x, y); upperStarted = true; }
      else this.chartGfx.lineTo(x, y);
    }
    this.chartGfx.strokePath();

    // --- BB lower band ---
    this.chartGfx.lineStyle(1, COLORS.cyan, 0.7);
    this.chartGfx.beginPath();
    let lowerStarted = false;
    for (let i = 0; i < len; i++) {
      if (isNaN(bb.lower[i])) continue;
      const { x, y } = this.mapToScreen(bb.lower[i], minVal, maxVal, i, len);
      if (!lowerStarted) { this.chartGfx.moveTo(x, y); lowerStarted = true; }
      else this.chartGfx.lineTo(x, y);
    }
    this.chartGfx.strokePath();

    // --- SMA dashed line ---
    const dashLen = 6;
    const gapLen = 4;
    let dashAccum = 0;
    let drawing = true;
    this.chartGfx.lineStyle(1, COLORS.muted, 0.45);
    for (let i = 1; i < len; i++) {
      if (isNaN(bb.sma[i]) || isNaN(bb.sma[i - 1])) continue;
      const prev = this.mapToScreen(bb.sma[i - 1], minVal, maxVal, i - 1, len);
      const curr = this.mapToScreen(bb.sma[i], minVal, maxVal, i, len);
      const segLen = Math.sqrt((curr.x - prev.x) ** 2 + (curr.y - prev.y) ** 2);
      let traveled = 0;
      while (traveled < segLen) {
        const t = traveled / segLen;
        const x = prev.x + (curr.x - prev.x) * t;
        const y = prev.y + (curr.y - prev.y) * t;
        if (drawing) {
          // eslint-disable-next-line @typescript-eslint/no-unused-expressions
          if (dashAccum === 0) this.chartGfx.beginPath(), this.chartGfx.moveTo(x, y);
          dashAccum += 1;
          if (dashAccum >= dashLen) {
            this.chartGfx.lineTo(x, y);
            this.chartGfx.strokePath();
            dashAccum = 0;
            drawing = false;
          }
        } else {
          dashAccum += 1;
          if (dashAccum >= gapLen) {
            dashAccum = 0;
            drawing = true;
          }
        }
        traveled += 2;
      }
    }

    // --- Price line ---
    this.chartGfx.lineStyle(2, COLORS.white, 0.9);
    this.chartGfx.beginPath();
    for (let i = 0; i < len; i++) {
      const { x, y } = this.mapToScreen(data[i], minVal, maxVal, i, len);
      if (i === 0) this.chartGfx.moveTo(x, y);
      else this.chartGfx.lineTo(x, y);
    }
    this.chartGfx.strokePath();

    // --- Latest price dot ---
    const last = this.mapToScreen(data[len - 1], minVal, maxVal, len - 1, len);
    this.chartGfx.fillStyle(COLORS.cyan, 1);
    this.chartGfx.fillCircle(last.x, last.y, 3);

    // --- Y-axis price labels ---
    // Destroy previous labels before creating new ones
    for (const lbl of this.yAxisLabels) lbl.destroy();
    this.yAxisLabels = [];

    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const val = minVal + ((maxVal - minVal) * s) / steps;
      const yPos = this.chartY + this.chartH - (s / steps) * this.chartH;
      const label = this.add
        .text(this.chartX - 4, yPos, val.toFixed(1), {
          fontFamily: FONTS.mono,
          fontSize: "9px",
          color: HEX_COLORS.muted,
        })
        .setOrigin(1, 0.5)
        .setDepth(4);
      this.yAxisLabels.push(label);
    }
  }

  // ---------------------------------------------------------------------------
  // Bandwidth bar
  // ---------------------------------------------------------------------------

  private currentBandwidth(): number {
    const validBW = this.bbData.bandwidth.filter((v) => !isNaN(v));
    return validBW.length > 0 ? validBW[validBW.length - 1] : 10;
  }

  private drawBandwidthBar(bwValue: number, isSqueeze: boolean): void {
    this.bwBarGfx.clear();

    const bwY = this.chartY + this.chartH + CHART_PADDING.bottom + 6;
    const bwH = 12;

    // Normalise: typical BW range 2–30, map to 0–1
    const normalised = Math.min(1, Math.max(0, (bwValue - 2) / 28));
    const fillW = this.chartW * normalised;

    const color = isSqueeze ? COLORS.red : COLORS.cyan;
    const alpha = isSqueeze ? 0.9 : 0.6;

    this.bwBarGfx.fillStyle(color, alpha);
    this.bwBarGfx.fillRect(this.chartX, bwY, fillW, bwH);

    // BW value text — destroy previous instance first
    if (this.bwLabelObj) {
      this.bwLabelObj.destroy();
      this.bwLabelObj = null;
    }
    this.bwLabelObj = this.add
      .text(
        this.chartX + this.chartW + 6,
        bwY,
        `BW: ${bwValue.toFixed(1)}`,
        {
          fontFamily: FONTS.mono,
          fontSize: "10px",
          color: isSqueeze ? HEX_COLORS.red : HEX_COLORS.muted,
        },
      )
      .setDepth(4);

    // Pulse bar red if squeeze
    if (isSqueeze) {
      this.tweens.add({
        targets: this.bwBarGfx,
        alpha: 0.3,
        duration: 200,
        yoyo: true,
        repeat: 2,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Cleanup
  // ---------------------------------------------------------------------------

  shutdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.scrollEvent) {
      this.scrollEvent.remove();
    }
    for (const lbl of this.yAxisLabels) lbl.destroy();
    this.yAxisLabels = [];
    if (this.bwLabelObj) {
      this.bwLabelObj.destroy();
      this.bwLabelObj = null;
    }
    // @ts-expect-error Phaser Scene lifecycle method
    if (typeof super["shutdown"] === "function") (super["shutdown"] as () => void)();
  }
}
