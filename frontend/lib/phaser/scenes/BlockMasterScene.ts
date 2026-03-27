/**
 * BlockMasterScene — SMC order block recognition game.
 * 12 rounds. Players identify the correct block type from 3 coloured zones
 * drawn over a procedural OHLCV chart. Difficulty scales across rounds.
 *
 * Scoring:
 *   Correct identification  → +50 XP
 *   Speed bonus (< 5 s)     → +10 extra XP
 *   Wrong                   → wrongAnswer() + correct zone highlighted
 *
 * Round structure:
 *   Rounds 1-4:   single block (one zone visible)
 *   Rounds 5-8:   multiple blocks (two zones visible)
 *   Rounds 9-12:  overlapping blocks (zones partially overlap)
 */

import * as Phaser from "phaser";
import { BaseGameScene } from "./BaseGameScene";
import { COLORS, HEX_COLORS, FONTS, createParticleBurst } from "../utils/theme";
import { EventBus } from "../EventBus";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type BlockType = "order_block" | "breaker_block" | "mitigation_block";

interface OHLCVBar {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface BlockZone {
  type: BlockType;
  /** Candle index range [inclusive] */
  startIdx: number;
  endIdx: number;
  /** Price levels for the zone */
  priceTop: number;
  priceBot: number;
}

interface RoundData {
  candles: OHLCVBar[];
  /** The zone the question asks about */
  targetZone: BlockZone;
  /** All zones drawn (including distractors) */
  zones: BlockZone[];
  /** Index into zones[] that is the correct answer */
  correctZoneIdx: number;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TOTAL_ROUNDS = 12;
const ROUND_TIME_S = 15;
const CANDLE_COUNT = 40;
const BASE_XP = 50;
const SPEED_BONUS_XP = 10;
const SPEED_BONUS_THRESHOLD_MS = 5000;

const BLOCK_COLORS: Record<BlockType, number> = {
  order_block: COLORS.cyan,
  breaker_block: COLORS.amber,
  mitigation_block: COLORS.purple,
};

const BLOCK_LABELS: Record<BlockType, string> = {
  order_block: "Order Block",
  breaker_block: "Breaker Block",
  mitigation_block: "Mitigation Block",
};

const BLOCK_EXPLANATIONS: Record<BlockType, string> = {
  order_block: "Last candle before impulse move — institutions fill orders here.",
  breaker_block: "A failed order block that price breaks through — flips polarity.",
  mitigation_block: "Zone where price fills remaining orders before continuing.",
};

// Education card definitions (shown briefly between rounds)
const EDUCATION_CARDS: Record<BlockType, { title: string; body: string }> = {
  order_block: {
    title: "Order Block",
    body: "The last candle before a strong impulsive move.\nPrice often returns to this zone for order fulfilment.",
  },
  breaker_block: {
    title: "Breaker Block",
    body: "An order block that was violated by opposing price action.\nIt flips from support to resistance (or vice versa).",
  },
  mitigation_block: {
    title: "Mitigation Block",
    body: "When price revisits a previous order block and partially\nfills remaining institutional orders before resuming.",
  },
};

// ---------------------------------------------------------------------------
// Procedural data helpers
// ---------------------------------------------------------------------------

type TrendType = "uptrend" | "downtrend" | "range";

function generateTrend(count: number, trend: TrendType, seed: number): OHLCVBar[] {
  const bars: OHLCVBar[] = [];
  let price = 100 + (seed % 50);

  for (let i = 0; i < count; i++) {
    const drift =
      trend === "uptrend"
        ? 0.3 + Math.random() * 0.5
        : trend === "downtrend"
          ? -(0.3 + Math.random() * 0.5)
          : (Math.random() - 0.5) * 0.6;

    const open = price;
    const close = price + drift + (Math.random() - 0.5) * 1.5;
    const wickUp = Math.random() * 1.2;
    const wickDn = Math.random() * 1.2;
    const high = Math.max(open, close) + wickUp;
    const low = Math.min(open, close) - wickDn;
    const volume = 500 + Math.random() * 1500;

    bars.push({ open, high, low, close, volume });
    price = close;
  }
  return bars;
}

function pickTrend(round: number): TrendType {
  const patterns: TrendType[] = ["uptrend", "downtrend", "range", "uptrend", "downtrend", "range"];
  return patterns[(round - 1) % patterns.length];
}

/** Return an ordered array of 3 distinct block types, shuffled */
function shuffleBlockTypes(): BlockType[] {
  const types: BlockType[] = ["order_block", "breaker_block", "mitigation_block"];
  for (let i = types.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [types[i], types[j]] = [types[j], types[i]];
  }
  return types;
}

/**
 * Place a zone for a given block type within the candle data.
 * The zone spans a range of candles and a price range derived from those candles.
 */
function placeZone(
  candles: OHLCVBar[],
  type: BlockType,
  startIdx: number,
  width: number,
): BlockZone {
  const endIdx = Math.min(startIdx + width - 1, candles.length - 1);
  const slice = candles.slice(startIdx, endIdx + 1);
  const priceTop = Math.max(...slice.map(c => c.high));
  const priceBot = Math.min(...slice.map(c => c.low));
  return { type, startIdx, endIdx, priceTop, priceBot };
}

// ---------------------------------------------------------------------------
// Chart geometry helpers
// ---------------------------------------------------------------------------

interface ChartDimensions {
  x: number;
  y: number;
  width: number;
  height: number;
  priceMin: number;
  priceMax: number;
  candleWidth: number;
}

function buildChartDimensions(
  sceneW: number,
  sceneH: number,
  candles: OHLCVBar[],
): ChartDimensions {
  const chartX = 24;
  const chartY = 110;
  const chartW = sceneW - 48;
  const chartH = sceneH * 0.60;

  const allPrices = candles.flatMap(c => [c.high, c.low]);
  const priceMin = Math.min(...allPrices) - 1;
  const priceMax = Math.max(...allPrices) + 1;
  const candleWidth = chartW / candles.length;

  return {
    x: chartX,
    y: chartY,
    width: chartW,
    height: chartH,
    priceMin,
    priceMax,
    candleWidth,
  };
}

function priceToY(price: number, dim: ChartDimensions): number {
  const ratio = (price - dim.priceMin) / (dim.priceMax - dim.priceMin);
  return dim.y + dim.height - ratio * dim.height;
}

function candleCenterX(idx: number, dim: ChartDimensions): number {
  return dim.x + idx * dim.candleWidth + dim.candleWidth / 2;
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export class BlockMasterScene extends BaseGameScene {
  // Round state
  private round = 0;
  private roundData!: RoundData;
  private roundTimerActive = false;
  private roundTimerAcc = 0;
  private roundTimeLeft = ROUND_TIME_S;
  private roundStartTimeMs = 0;

  // Two-step selection: player first clicks zone on chart, then clicks type button
  // We skip zone-click for simplicity and go straight to button press per spec.
  // The question shown is "What block type is zone X?" where X is the highlighted zone.

  // Graphics layers
  private chartGfx!: Phaser.GameObjects.Graphics;
  private zoneGfx!: Phaser.GameObjects.Graphics;
  private roundContainer!: Phaser.GameObjects.Container;

  // HUD
  private roundText!: Phaser.GameObjects.Text;
  private questionText!: Phaser.GameObjects.Text;
  private streakBadge!: Phaser.GameObjects.Text;
  private roundTimerBar!: Phaser.GameObjects.Graphics;

  // Button references for this round
  private typeButtons: Phaser.GameObjects.Container[] = [];

  // Chart dims cached per round
  private chartDim!: ChartDimensions;

  // Education card overlay container
  private eduCardContainer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: "BlockMasterScene" });
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  override create(): void {
    this.timeLeft = TOTAL_ROUNDS * 20; // generous global timer

    // Background
    const bgGfx = this.add.graphics().setDepth(0);
    bgGfx.fillStyle(COLORS.bg, 1);
    bgGfx.fillRect(0, 0, this.scale.width, this.scale.height);

    // Persistent graphics layers
    this.chartGfx = this.add.graphics().setDepth(5);
    this.zoneGfx = this.add.graphics().setDepth(6);
    this.roundTimerBar = this.add.graphics().setDepth(15);

    // Per-round container (buttons, labels, etc.)
    this.roundContainer = this.add.container(0, 0).setDepth(20);

    this.buildStaticUI();

    // Base class creates scoreText, timerText, emits scene-ready
    super.create();
    this.scoreText.setDepth(100);
    this.timerText.setDepth(100);

    // Start first round
    this.round = 0;
    this.nextRound();
  }

  private buildStaticUI(): void {
    const W = this.scale.width;

    this.roundText = this.add
      .text(W / 2, 18, `Round 0 / ${TOTAL_ROUNDS}`, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.muted,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);

    this.questionText = this.add
      .text(W / 2, 44, "Which zone is the highlighted block type?", {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.white,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);

    this.streakBadge = this.add
      .text(W / 2, 70, "", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.amber,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);
  }

  // ---------------------------------------------------------------------------
  // Round flow
  // ---------------------------------------------------------------------------

  private nextRound(): void {
    if (this.round >= TOTAL_ROUNDS) {
      this.gameOver();
      return;
    }

    this.round++;
    this.roundText.setText(`Round ${this.round} / ${TOTAL_ROUNDS}`);
    this.streakBadge.setText(this.streak >= 3 ? `Streak ${this.streak}` : "");

    // Reset round timer
    this.roundTimeLeft = ROUND_TIME_S;
    this.roundTimerAcc = 0;
    this.roundTimerActive = true;
    this.roundStartTimeMs = this.time.now;
    this.redrawTimerBar(1);

    // Clear previous round objects
    this.roundContainer.removeAll(true);
    this.typeButtons = [];

    // Generate data
    const trend = pickTrend(this.round);
    const candles = generateTrend(CANDLE_COUNT, trend, this.round * 17 + Math.floor(Math.random() * 100));
    this.roundData = this.generateRoundData(candles, this.round);

    // Build chart dimensions
    this.chartDim = buildChartDimensions(this.scale.width, this.scale.height, candles);

    // Draw chart
    this.drawCandles(candles);

    // Draw zones
    this.drawAllZones();

    // Update question text
    const targetType = this.roundData.targetZone.type;
    this.questionText.setText(`Identify the  "${BLOCK_LABELS[targetType]}"  zone`);

    // Build type buttons
    this.buildTypeButtons();
  }

  // ---------------------------------------------------------------------------
  // Round data generation
  // ---------------------------------------------------------------------------

  private generateRoundData(candles: OHLCVBar[], round: number): RoundData {
    const types = shuffleBlockTypes();
    const zoneWidth = round <= 4 ? 5 : round <= 8 ? 4 : 3;
    const visibleCount = round <= 4 ? 1 : round <= 8 ? 2 : 3;

    // Spread zone start positions across the chart
    const step = Math.floor((CANDLE_COUNT - zoneWidth) / 3);
    const zones: BlockZone[] = types.map((t, i) => {
      // Slightly randomise start within each third
      const base = i * step + 2;
      const jitter = Math.floor(Math.random() * Math.min(step / 2, 4));
      const startIdx = Math.min(base + jitter, CANDLE_COUNT - zoneWidth - 1);
      return placeZone(candles, t, startIdx, zoneWidth);
    });

    // For overlapping rounds, shift zones to partially intersect
    if (round >= 9) {
      zones[1].startIdx = zones[0].endIdx - 1;
      zones[1].endIdx = zones[1].startIdx + zoneWidth - 1;
      if (zones[1].endIdx < candles.length) {
        const slice1 = candles.slice(zones[1].startIdx, zones[1].endIdx + 1);
        zones[1].priceTop = Math.max(...slice1.map(c => c.high));
        zones[1].priceBot = Math.min(...slice1.map(c => c.low));
      }
    }

    // Randomly pick one visible zone as the target
    const correctZoneIdx = Math.floor(Math.random() * visibleCount);
    const targetZone = zones[correctZoneIdx];

    return { candles, targetZone, zones, correctZoneIdx };
  }

  // ---------------------------------------------------------------------------
  // Chart rendering
  // ---------------------------------------------------------------------------

  private drawCandles(candles: OHLCVBar[]): void {
    const gfx = this.chartGfx;
    const dim = this.chartDim;

    gfx.clear();

    // Chart background
    gfx.fillStyle(COLORS.cardBg, 0.55);
    gfx.fillRoundedRect(dim.x - 4, dim.y - 4, dim.width + 8, dim.height + 8, 8);
    gfx.lineStyle(1, COLORS.border, 0.8);
    gfx.strokeRoundedRect(dim.x - 4, dim.y - 4, dim.width + 8, dim.height + 8, 8);

    // Grid lines (5 horizontal)
    const gridColor = 0x1e293b;
    for (let g = 0; g <= 4; g++) {
      const gy = dim.y + (g / 4) * dim.height;
      gfx.lineStyle(1, gridColor, 0.6);
      gfx.lineBetween(dim.x, gy, dim.x + dim.width, gy);
    }

    // Candles
    const bodyWidthPx = Math.max(dim.candleWidth * 0.55, 2);

    candles.forEach((bar, i) => {
      const cx = candleCenterX(i, dim);
      const openY = priceToY(bar.open, dim);
      const closeY = priceToY(bar.close, dim);
      const highY = priceToY(bar.high, dim);
      const lowY = priceToY(bar.low, dim);

      const isGreen = bar.close >= bar.open;
      const color = isGreen ? COLORS.green : COLORS.red;
      const bodyTop = Math.min(openY, closeY);
      const bodyH = Math.max(Math.abs(closeY - openY), 2);

      // Wick
      gfx.lineStyle(1, color, 0.75);
      gfx.lineBetween(cx, highY, cx, lowY);

      // Body
      gfx.fillStyle(color, isGreen ? 0.85 : 0.9);
      gfx.fillRect(cx - bodyWidthPx / 2, bodyTop, bodyWidthPx, bodyH);
    });
  }

  private drawAllZones(): void {
    const gfx = this.zoneGfx;
    const dim = this.chartDim;
    gfx.clear();

    const { zones, correctZoneIdx } = this.roundData;
    const visibleCount = this.round <= 4 ? 1 : this.round <= 8 ? 2 : 3;

    zones.slice(0, visibleCount).forEach((zone, idx) => {
      const color = BLOCK_COLORS[zone.type];
      const isTarget = idx === correctZoneIdx;

      const x1 = candleCenterX(zone.startIdx, dim) - dim.candleWidth / 2;
      const x2 = candleCenterX(zone.endIdx, dim) + dim.candleWidth / 2;
      const y1 = priceToY(zone.priceTop, dim);
      const y2 = priceToY(zone.priceBot, dim);

      this.drawZone(gfx, x1, x2, y1, y2, color, isTarget ? 0.22 : 0.12);

      // Zone label inside the rect
      const labelY = y1 + (y2 - y1) / 2;
      const labelX = x1 + (x2 - x1) / 2;
      const zoneLbl = this.add
        .text(labelX, labelY, String.fromCharCode(65 + idx), {
          fontFamily: FONTS.mono,
          fontSize: `${FONTS.size.sm}px`,
          color: isTarget ? HEX_COLORS.white : "#94a3b8",
        })
        .setOrigin(0.5)
        .setAlpha(0.85)
        .setDepth(8);
      this.roundContainer.add(zoneLbl);
    });
  }

  private drawZone(
    gfx: Phaser.GameObjects.Graphics,
    x1: number,
    x2: number,
    y1: number,
    y2: number,
    color: number,
    alpha: number,
  ): void {
    const w = x2 - x1;
    const h = Math.abs(y2 - y1);
    const topY = Math.min(y1, y2);

    // Fill
    gfx.fillStyle(color, alpha);
    gfx.fillRect(x1, topY, w, h);

    // Border
    gfx.lineStyle(1, color, alpha * 3.5);
    gfx.strokeRect(x1, topY, w, h);
  }

  /** Flash a zone with a given color (for correct/wrong feedback) */
  private flashZone(zone: BlockZone, color: number, duration = 600): void {
    const dim = this.chartDim;
    const x1 = candleCenterX(zone.startIdx, dim) - dim.candleWidth / 2;
    const x2 = candleCenterX(zone.endIdx, dim) + dim.candleWidth / 2;
    const y1 = priceToY(zone.priceTop, dim);
    const y2 = priceToY(zone.priceBot, dim);
    const topY = Math.min(y1, y2);

    const flashGfx = this.add.graphics().setDepth(9).setAlpha(0.55);
    flashGfx.fillStyle(color, 1);
    flashGfx.fillRect(x1, topY, x2 - x1, Math.abs(y2 - y1));
    flashGfx.lineStyle(2, color, 1);
    flashGfx.strokeRect(x1, topY, x2 - x1, Math.abs(y2 - y1));

    this.tweens.add({
      targets: flashGfx,
      alpha: 0,
      duration,
      ease: "Power2",
      onComplete: () => flashGfx.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // Type buttons
  // ---------------------------------------------------------------------------

  private buildTypeButtons(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    const allTypes: BlockType[] = ["order_block", "breaker_block", "mitigation_block"];
    const btnW = Math.min(Math.floor((W - 48 - 20) / 3), 170);
    const btnH = 46;
    const totalBtnW = btnW * 3 + 20;
    const startX = (W - totalBtnW) / 2 + btnW / 2;
    const btnY = H * 0.82;

    allTypes.forEach((type, i) => {
      const x = startX + i * (btnW + 10);
      const color = BLOCK_COLORS[type];
      const btn = this.createColorButton(
        x,
        btnY,
        BLOCK_LABELS[type],
        color,
        () => this.handleTypeSelect(type),
        btnW,
        btnH,
      );
      btn.setDepth(30);
      this.roundContainer.add(btn);
      this.typeButtons.push(btn);
    });

    // Legend below buttons
    const legendY = btnY + btnH / 2 + 18;
    const legendText = this.add
      .text(W / 2, legendY, "Click the button matching the labelled zone", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.muted,
      })
      .setOrigin(0.5, 0)
      .setDepth(30);
    this.roundContainer.add(legendText);
  }

  /** Create a button with a specific accent color (not always cyan) */
  private createColorButton(
    x: number,
    y: number,
    label: string,
    color: number,
    onClick: () => void,
    width = 170,
    height = 46,
  ): Phaser.GameObjects.Container {
    const hexColor = "#" + color.toString(16).padStart(6, "0");

    const bg = this.add.graphics();
    bg.fillStyle(color, 0.18);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 10);
    bg.lineStyle(1, color, 0.45);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 10);

    const text = this.add.text(0, 0, label, {
      fontFamily: FONTS.heading,
      fontSize: `${FONTS.size.sm}px`,
      color: hexColor,
    }).setOrigin(0.5);

    const container = this.add.container(x, y, [bg, text]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    container.on("pointerover", () => {
      this.tweens.add({ targets: container, scaleX: 1.06, scaleY: 1.06, duration: 90 });
    });
    container.on("pointerout", () => {
      this.tweens.add({ targets: container, scaleX: 1, scaleY: 1, duration: 90 });
    });
    container.on("pointerdown", onClick);

    return container;
  }

  // ---------------------------------------------------------------------------
  // Answer handling
  // ---------------------------------------------------------------------------

  private handleTypeSelect(selectedType: BlockType): void {
    if (!this.roundTimerActive) return;

    this.roundTimerActive = false;
    // Disable all buttons
    this.typeButtons.forEach(b => b.disableInteractive());

    const { targetZone } = this.roundData;
    const isCorrect = selectedType === targetZone.type;
    const elapsed = this.time.now - this.roundStartTimeMs;
    const speedBonus = isCorrect && elapsed < SPEED_BONUS_THRESHOLD_MS ? SPEED_BONUS_XP : 0;

    if (isCorrect) {
      const totalXP = BASE_XP + speedBonus;
      this.addScore(totalXP, this.scale.width / 2, this.scale.height * 0.75);
      this.flashZone(targetZone, COLORS.green, 1200);
      createParticleBurst(this, this.scale.width / 2, this.scale.height * 0.65, COLORS.green, 8);

      if (speedBonus > 0) {
        this.showFloatingLabel(
          this.scale.width / 2,
          this.scale.height * 0.70,
          `FAST! +${speedBonus}`,
          HEX_COLORS.amber,
        );
      }

      // Show explanation tooltip
      this.showExplanationTooltip(targetZone.type, true);
      this.time.delayedCall(1500, () => this.showEducationCard(targetZone.type));
    } else {
      this.wrongAnswer();
      this.flashZone(targetZone, COLORS.red, 800);
      this.flashCorrectZoneHighlight(targetZone);
      this.showExplanationTooltip(targetZone.type, false);
      this.time.delayedCall(1500, () => this.showEducationCard(targetZone.type));
    }
  }

  private flashCorrectZoneHighlight(zone: BlockZone): void {
    // Keep the correct zone visibly highlighted after wrong answer
    const dim = this.chartDim;
    const x1 = candleCenterX(zone.startIdx, dim) - dim.candleWidth / 2;
    const x2 = candleCenterX(zone.endIdx, dim) + dim.candleWidth / 2;
    const y1 = priceToY(zone.priceTop, dim);
    const y2 = priceToY(zone.priceBot, dim);
    const topY = Math.min(y1, y2);

    const highlightGfx = this.add.graphics().setDepth(9);
    highlightGfx.fillStyle(COLORS.green, 0.25);
    highlightGfx.fillRect(x1, topY, x2 - x1, Math.abs(y2 - y1));
    highlightGfx.lineStyle(2, COLORS.green, 0.9);
    highlightGfx.strokeRect(x1, topY, x2 - x1, Math.abs(y2 - y1));
    this.roundContainer.add(highlightGfx);
  }

  // ---------------------------------------------------------------------------
  // Feedback overlays
  // ---------------------------------------------------------------------------

  private showExplanationTooltip(type: BlockType, correct: boolean): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const tooltipY = H * 0.73;

    const prefix = correct ? "Correct! " : "That was: ";
    const explanation = prefix + BLOCK_EXPLANATIONS[type];
    const color = correct ? HEX_COLORS.green : HEX_COLORS.amber;

    const lbl = this.add
      .text(W / 2, tooltipY, explanation, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color,
        wordWrap: { width: W - 40, useAdvancedWrap: true },
        align: "center",
      })
      .setOrigin(0.5, 0)
      .setDepth(35);

    this.roundContainer.add(lbl);

    this.tweens.add({
      targets: lbl,
      alpha: 0,
      delay: 1200,
      duration: 400,
      onComplete: () => lbl.destroy(),
    });
  }

  private showFloatingLabel(x: number, y: number, text: string, color: string): void {
    const lbl = this.add
      .text(x, y, text, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.md}px`,
        color,
      })
      .setOrigin(0.5)
      .setDepth(50);

    this.tweens.add({
      targets: lbl,
      y: y - 36,
      alpha: 0,
      duration: 900,
      ease: "Power2",
      onComplete: () => lbl.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // Education card (3 s auto-dismiss)
  // ---------------------------------------------------------------------------

  private showEducationCard(type: BlockType): void {
    // Dismiss any previous card
    if (this.eduCardContainer) {
      this.eduCardContainer.destroy();
      this.eduCardContainer = null;
    }

    const W = this.scale.width;
    const H = this.scale.height;
    const cardW = Math.min(W - 48, 420);
    const cardH = 130;
    const cx = W / 2;
    const cy = H / 2;

    const card = this.add.graphics().setDepth(80);
    card.fillStyle(COLORS.cardBg, 0.96);
    card.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 14);
    card.lineStyle(2, BLOCK_COLORS[type], 0.55);
    card.strokeRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 14);

    const { title, body } = EDUCATION_CARDS[type];
    const hexColor = "#" + BLOCK_COLORS[type].toString(16).padStart(6, "0");

    const titleLbl = this.add
      .text(cx, cy - cardH / 2 + 22, title, {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.md}px`,
        color: hexColor,
      })
      .setOrigin(0.5, 0)
      .setDepth(81);

    const bodyLbl = this.add
      .text(cx, cy - cardH / 2 + 54, body, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.white,
        wordWrap: { width: cardW - 32, useAdvancedWrap: true },
        align: "center",
      })
      .setOrigin(0.5, 0)
      .setDepth(81);

    const dismissLbl = this.add
      .text(cx, cy + cardH / 2 - 18, "Next round in 3 s…", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm - 2}px`,
        color: HEX_COLORS.muted,
      })
      .setOrigin(0.5, 1)
      .setDepth(81);

    this.eduCardContainer = this.add.container(0, 0, [card, titleLbl, bodyLbl, dismissLbl]);
    this.eduCardContainer.setDepth(80);

    // Block input while card is visible — full-screen transparent interceptor
    const blocker = this.add.rectangle(cx, cy, W, H, 0x000000, 0.35).setDepth(79).setInteractive();
    this.eduCardContainer.add(blocker);

    this.time.delayedCall(3000, () => {
      if (this.eduCardContainer) {
        this.tweens.add({
          targets: this.eduCardContainer,
          alpha: 0,
          duration: 300,
          onComplete: () => {
            this.eduCardContainer?.destroy();
            this.eduCardContainer = null;
            this.nextRound();
          },
        });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Round timer bar
  // ---------------------------------------------------------------------------

  private redrawTimerBar(fraction: number): void {
    const W = this.scale.width;
    const barX = 24;
    const barY = 96;
    const barW = W - 48;
    const barH = 4;

    let color: number = COLORS.green;
    if (fraction < 0.5) color = COLORS.amber;
    if (fraction < 0.25) color = COLORS.red;

    this.roundTimerBar.clear();

    this.roundTimerBar.fillStyle(COLORS.border, 1);
    this.roundTimerBar.fillRect(barX, barY, barW, barH);

    this.roundTimerBar.fillStyle(color, 1);
    this.roundTimerBar.fillRect(barX, barY, Math.max(0, barW * fraction), barH);
  }

  // ---------------------------------------------------------------------------
  // Round timeout
  // ---------------------------------------------------------------------------

  private onRoundTimeout(): void {
    this.roundTimerActive = false;
    this.typeButtons.forEach(b => b.disableInteractive());
    this.wrongAnswer();

    const { targetZone } = this.roundData;
    this.flashCorrectZoneHighlight(targetZone);

    // "TIME!" burst
    const timeLbl = this.add
      .text(this.scale.width / 2, this.scale.height * 0.75, "TIME!", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.xl}px`,
        color: HEX_COLORS.amber,
      })
      .setOrigin(0.5)
      .setDepth(55);
    this.roundContainer.add(timeLbl);

    this.tweens.add({
      targets: timeLbl,
      scaleX: 1.4,
      scaleY: 1.4,
      alpha: 0,
      duration: 900,
      ease: "Power2",
    });

    this.time.delayedCall(1600, () => this.showEducationCard(targetZone.type));
  }

  // ---------------------------------------------------------------------------
  // Update loop
  // ---------------------------------------------------------------------------

  override update(time: number, delta: number): void {
    super.update(time, delta);

    if (this.isPaused || !this.roundTimerActive) return;

    this.roundTimerAcc += delta;
    if (this.roundTimerAcc >= 1000) {
      this.roundTimerAcc -= 1000;
      this.roundTimeLeft = Math.max(0, this.roundTimeLeft - 1);
    }

    this.redrawTimerBar(this.roundTimeLeft / ROUND_TIME_S);

    if (this.roundTimeLeft <= 0) {
      this.onRoundTimeout();
    }
  }

  // ---------------------------------------------------------------------------
  // Cleanup
  // ---------------------------------------------------------------------------

  destroy(): void {
    EventBus.typedOff("pause-toggle");
    if (this.eduCardContainer) {
      this.eduCardContainer.destroy();
      this.eduCardContainer = null;
    }
  }
}
