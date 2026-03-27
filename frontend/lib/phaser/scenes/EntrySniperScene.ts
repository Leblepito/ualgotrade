/**
 * EntrySniperScene — Entry point selection game.
 * 10 rounds of OHLC bar charts. Player clicks on the price axis to set an
 * entry price; SL and TP lines are auto-drawn and an R:R ratio badge shown.
 *
 * Zone scoring:
 *   Green zone (ideal — support bounce / breakout retest)  → +20 XP
 *   Yellow zone (acceptable — within 3% of support)        → +10 XP
 *   Red zone (bad — within 1% of resistance)               → 0 + wrongAnswer()
 *
 * R:R >= 2.0 bonus: +5 extra XP
 *
 * Right sidebar: running avg R:R, accuracy %, best entry distance.
 */

import * as Phaser from "phaser";
import { BaseGameScene } from "./BaseGameScene";
import { COLORS, HEX_COLORS, FONTS, createParticleBurst } from "../utils/theme";
import { EventBus } from "../EventBus";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface OHLCBar {
  open: number;
  high: number;
  low: number;
  close: number;
}

type EntryQuality = "green" | "yellow" | "red";

interface ZoneBounds {
  quality: EntryQuality;
  priceTop: number;
  priceBot: number;
  label: string;
}

interface RoundState {
  bars: OHLCBar[];
  support: number;
  resistance: number;
  atr: number;
  zones: ZoneBounds[];
}

interface RunningStats {
  totalRR: number;
  rrCount: number;
  hits: number;         // green + yellow
  attempts: number;
  bestDistancePct: number | null;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TOTAL_ROUNDS = 10;
const BAR_COUNT = 30;
const SIDEBAR_WIDTH = 128;
const RR_BONUS_THRESHOLD = 2.0;
const RR_BONUS_XP = 5;

// ---------------------------------------------------------------------------
// Procedural generation helpers
// ---------------------------------------------------------------------------

function generateBars(seed: number): OHLCBar[] {
  const bars: OHLCBar[] = [];
  // Mix of uptrend + pullback pattern
  let price = 90 + (seed % 30);

  for (let i = 0; i < BAR_COUNT; i++) {
    // 3-bar up, 2-bar down rhythm with noise
    const phase = i % 5;
    const drift = phase < 3 ? 0.4 + Math.random() * 0.4 : -(0.3 + Math.random() * 0.5);
    const open = price;
    const close = price + drift + (Math.random() - 0.5) * 0.8;
    const high = Math.max(open, close) + Math.random() * 0.9;
    const low = Math.min(open, close) - Math.random() * 0.9;
    bars.push({ open, high, low, close });
    price = close;
  }
  return bars;
}

/** ATR over full bar set */
function calcATR(bars: OHLCBar[]): number {
  if (bars.length < 2) return 1;
  const trs = bars.map((b, i) => {
    if (i === 0) return b.high - b.low;
    const prev = bars[i - 1];
    return Math.max(b.high - b.low, Math.abs(b.high - prev.close), Math.abs(b.low - prev.close));
  });
  return trs.reduce((s, v) => s + v, 0) / trs.length;
}

/** Find swing low in last N bars */
function swingLow(bars: OHLCBar[], lookback = 10): number {
  const slice = bars.slice(-lookback);
  return Math.min(...slice.map(b => b.low));
}

/** Find swing high in last N bars */
function swingHigh(bars: OHLCBar[], lookback = 10): number {
  const slice = bars.slice(-lookback);
  return Math.max(...slice.map(b => b.high));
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
  barWidth: number;
}

function buildDims(W: number, H: number, bars: OHLCBar[]): ChartDimensions {
  const chartX = 24;
  const chartY = 80;
  const chartW = W - SIDEBAR_WIDTH - 32;
  const chartH = H * 0.70;

  const allPrices = bars.flatMap(b => [b.high, b.low]);
  const rawMin = Math.min(...allPrices);
  const rawMax = Math.max(...allPrices);
  const pad = (rawMax - rawMin) * 0.12;
  const priceMin = rawMin - pad;
  const priceMax = rawMax + pad;

  return {
    x: chartX,
    y: chartY,
    width: chartW,
    height: chartH,
    priceMin,
    priceMax,
    barWidth: chartW / bars.length,
  };
}

function priceToY(price: number, dim: ChartDimensions): number {
  const ratio = (price - dim.priceMin) / (dim.priceMax - dim.priceMin);
  return dim.y + dim.height - ratio * dim.height;
}

function yToPrice(y: number, dim: ChartDimensions): number {
  const ratio = 1 - (y - dim.y) / dim.height;
  return dim.priceMin + ratio * (dim.priceMax - dim.priceMin);
}

function barCenterX(idx: number, dim: ChartDimensions): number {
  return dim.x + idx * dim.barWidth + dim.barWidth / 2;
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export class EntrySniperScene extends BaseGameScene {
  // Round state
  private round = 0;
  private roundState!: RoundState;
  private chartDim!: ChartDimensions;
  private awaitingClick = false;

  // Graphics layers
  private chartGfx!: Phaser.GameObjects.Graphics;
  private overlayGfx!: Phaser.GameObjects.Graphics;   // SL / TP lines + zone overlays

  // Per-round container (cleared each round)
  private roundContainer!: Phaser.GameObjects.Container;

  // HUD
  private roundText!: Phaser.GameObjects.Text;
  private instructionText!: Phaser.GameObjects.Text;

  // Stats
  private stats: RunningStats = {
    totalRR: 0,
    rrCount: 0,
    hits: 0,
    attempts: 0,
    bestDistancePct: null,
  };
  private statTexts: {
    avgRR: Phaser.GameObjects.Text;
    accuracy: Phaser.GameObjects.Text;
    bestEntry: Phaser.GameObjects.Text;
  } | null = null;

  // Click zone (interactive area covering chart)
  private chartClickZone!: Phaser.GameObjects.Rectangle;

  constructor() {
    super({ key: "EntrySniperScene" });
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  override create(): void {
    this.timeLeft = TOTAL_ROUNDS * 25;

    // Background
    const bgGfx = this.add.graphics().setDepth(0);
    bgGfx.fillStyle(COLORS.bg, 1);
    bgGfx.fillRect(0, 0, this.scale.width, this.scale.height);

    // Sidebar background
    this.drawSidebarBg();

    // Graphics layers
    this.chartGfx = this.add.graphics().setDepth(5);
    this.overlayGfx = this.add.graphics().setDepth(7);

    // Per-round container
    this.roundContainer = this.add.container(0, 0).setDepth(20);

    this.buildStaticUI();
    this.buildStatsSidebar();

    // Base class HUD
    super.create();
    this.scoreText.setDepth(100);
    this.timerText.setDepth(100);

    this.round = 0;
    this.nextRound();
  }

  private buildStaticUI(): void {
    const W = this.scale.width;

    this.roundText = this.add
      .text(W / 2 - SIDEBAR_WIDTH / 2, 18, `Round 0 / ${TOTAL_ROUNDS}`, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.muted,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);

    this.instructionText = this.add
      .text(W / 2 - SIDEBAR_WIDTH / 2, 42, "Click on the chart to set your entry price", {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.white,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);
  }

  // ---------------------------------------------------------------------------
  // Sidebar
  // ---------------------------------------------------------------------------

  private drawSidebarBg(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const sideX = W - SIDEBAR_WIDTH;

    const gfx = this.add.graphics().setDepth(1);
    gfx.fillStyle(COLORS.cardBg, 0.7);
    gfx.fillRoundedRect(sideX - 2, 0, SIDEBAR_WIDTH + 4, H, 0);
    gfx.lineStyle(1, COLORS.border, 0.8);
    gfx.lineBetween(sideX - 2, 0, sideX - 2, H);
  }

  private buildStatsSidebar(): void {
    const W = this.scale.width;
    const sideX = W - SIDEBAR_WIDTH + 10;
    const topY = 90;

    this.add.text(sideX, topY, "STATS", {
      fontFamily: FONTS.mono,
      fontSize: `${FONTS.size.sm}px`,
      color: HEX_COLORS.cyan,
    }).setDepth(100);

    const labels = ["Avg R:R", "Accuracy", "Best Entry"];
    const labelY = topY + 24;
    labels.forEach((lbl, i) => {
      this.add.text(sideX, labelY + i * 52, lbl, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm - 2}px`,
        color: HEX_COLORS.muted,
      }).setDepth(100);
    });

    const avgRR = this.add.text(sideX, labelY + 16, "—", {
      fontFamily: FONTS.mono,
      fontSize: `${FONTS.size.md}px`,
      color: HEX_COLORS.white,
    }).setDepth(100);

    const accuracy = this.add.text(sideX, labelY + 68, "—", {
      fontFamily: FONTS.mono,
      fontSize: `${FONTS.size.md}px`,
      color: HEX_COLORS.white,
    }).setDepth(100);

    const bestEntry = this.add.text(sideX, labelY + 120, "—", {
      fontFamily: FONTS.mono,
      fontSize: `${FONTS.size.md}px`,
      color: HEX_COLORS.white,
    }).setDepth(100);

    this.statTexts = { avgRR, accuracy, bestEntry };
  }

  private updateStatsSidebar(): void {
    if (!this.statTexts) return;
    const { totalRR, rrCount, hits, attempts, bestDistancePct } = this.stats;

    const avgRR = rrCount > 0 ? (totalRR / rrCount).toFixed(2) : "—";
    const acc = attempts > 0 ? Math.round((hits / attempts) * 100) + "%" : "—";
    const best = bestDistancePct !== null ? bestDistancePct.toFixed(2) + "%" : "—";

    this.statTexts.avgRR.setText(avgRR);
    this.statTexts.accuracy.setText(acc);
    this.statTexts.bestEntry.setText(best);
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
    this.instructionText.setText("Click chart to set entry price");

    // Clear previous round objects
    this.roundContainer.removeAll(true);
    this.overlayGfx.clear();

    // Generate new round data
    const bars = generateBars(this.round * 31 + Math.floor(Math.random() * 200));
    const support = swingLow(bars, 12);
    const resistance = swingHigh(bars, 12);
    const atr = calcATR(bars);
    const zones = this.buildZones(support, resistance, atr);

    this.roundState = { bars, support, resistance, atr, zones };
    this.chartDim = buildDims(this.scale.width, this.scale.height, bars);

    // Draw chart
    this.drawBars(bars);

    // Draw support / resistance reference lines (subtle)
    this.drawSupportResistanceLines(support, resistance);

    // Set up click zone
    this.setupClickZone();

    this.awaitingClick = true;
  }

  // ---------------------------------------------------------------------------
  // Zone computation
  // ---------------------------------------------------------------------------

  private buildZones(support: number, resistance: number, _atr: number): ZoneBounds[] {
    const zones: ZoneBounds[] = [];

    // Green: within 1% of support (ideal bounce)
    zones.push({
      quality: "green",
      priceTop: support * 1.01,
      priceBot: support * 0.99,
      label: "Ideal Entry",
    });

    // Yellow: within 1-3% above support (acceptable)
    zones.push({
      quality: "yellow",
      priceTop: support * 1.03,
      priceBot: support * 1.01,
      label: "Acceptable Entry",
    });

    // Red: within 1% below resistance (buying the top)
    zones.push({
      quality: "red",
      priceTop: resistance * 1.005,
      priceBot: resistance * 0.99,
      label: "Bad Entry",
    });

    return zones;
  }

  private classifyEntry(entryPrice: number): { quality: EntryQuality; zone: ZoneBounds | null } {
    const { zones } = this.roundState;
    for (const zone of zones) {
      if (entryPrice >= zone.priceBot && entryPrice <= zone.priceTop) {
        return { quality: zone.quality, zone };
      }
    }
    // Outside all named zones — between support+3% and resistance-1%
    return { quality: "yellow", zone: null };
  }

  // ---------------------------------------------------------------------------
  // Chart rendering
  // ---------------------------------------------------------------------------

  private drawBars(bars: OHLCBar[]): void {
    const gfx = this.chartGfx;
    const dim = this.chartDim;

    gfx.clear();

    // Chart bg
    gfx.fillStyle(COLORS.cardBg, 0.55);
    gfx.fillRoundedRect(dim.x - 4, dim.y - 4, dim.width + 8, dim.height + 8, 8);
    gfx.lineStyle(1, COLORS.border, 0.7);
    gfx.strokeRoundedRect(dim.x - 4, dim.y - 4, dim.width + 8, dim.height + 8, 8);

    // Grid
    for (let g = 0; g <= 4; g++) {
      const gy = dim.y + (g / 4) * dim.height;
      gfx.lineStyle(1, 0x1e293b, 0.55);
      gfx.lineBetween(dim.x, gy, dim.x + dim.width, gy);

      // Price labels on right edge of chart
      const price = yToPrice(gy, dim);
      const priceLbl = this.add
        .text(dim.x + dim.width + 4, gy, price.toFixed(1), {
          fontFamily: FONTS.mono,
          fontSize: `${FONTS.size.sm - 2}px`,
          color: HEX_COLORS.muted,
        })
        .setOrigin(0, 0.5)
        .setDepth(10);
      this.roundContainer.add(priceLbl);
    }

    // OHLC bars
    const bodyW = Math.max(dim.barWidth * 0.5, 2);

    bars.forEach((bar, i) => {
      const cx = barCenterX(i, dim);
      const openY = priceToY(bar.open, dim);
      const closeY = priceToY(bar.close, dim);
      const highY = priceToY(bar.high, dim);
      const lowY = priceToY(bar.low, dim);

      const isGreen = bar.close >= bar.open;
      const color = isGreen ? COLORS.green : COLORS.red;

      // High-low line
      gfx.lineStyle(1, color, 0.7);
      gfx.lineBetween(cx, highY, cx, lowY);

      // Open/close tick marks (OHLC style)
      const bodyTop = Math.min(openY, closeY);
      const bodyH = Math.max(Math.abs(closeY - openY), 1.5);

      gfx.fillStyle(color, 0.85);
      gfx.fillRect(cx - bodyW / 2, bodyTop, bodyW, bodyH);
    });
  }

  private drawSupportResistanceLines(support: number, resistance: number): void {
    const gfx = this.overlayGfx;
    const dim = this.chartDim;

    const supY = priceToY(support, dim);
    const resY = priceToY(resistance, dim);

    // Support — subtle green dashed
    gfx.lineStyle(1, COLORS.green, 0.25);
    this.drawDashedLine(gfx, dim.x, supY, dim.x + dim.width, supY, 8, 5);

    // Resistance — subtle red dashed
    gfx.lineStyle(1, COLORS.red, 0.22);
    this.drawDashedLine(gfx, dim.x, resY, dim.x + dim.width, resY, 8, 5);

    // Labels
    const supLbl = this.add
      .text(dim.x + 4, supY - 14, "Support", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm - 2}px`,
        color: HEX_COLORS.green,
      })
      .setAlpha(0.5)
      .setDepth(8);

    const resLbl = this.add
      .text(dim.x + 4, resY + 2, "Resistance", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm - 2}px`,
        color: HEX_COLORS.red,
      })
      .setAlpha(0.5)
      .setDepth(8);

    this.roundContainer.add([supLbl, resLbl]);
  }

  private drawDashedLine(
    gfx: Phaser.GameObjects.Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    dashLen: number,
    gapLen: number,
  ): void {
    const totalLen = Math.hypot(x2 - x1, y2 - y1);
    const dirX = (x2 - x1) / totalLen;
    const dirY = (y2 - y1) / totalLen;
    let pos = 0;
    let drawing = true;

    while (pos < totalLen) {
      const segLen = Math.min(drawing ? dashLen : gapLen, totalLen - pos);
      if (drawing) {
        const sx = x1 + dirX * pos;
        const sy = y1 + dirY * pos;
        gfx.lineBetween(sx, sy, sx + dirX * segLen, sy + dirY * segLen);
      }
      pos += segLen;
      drawing = !drawing;
    }
  }

  // ---------------------------------------------------------------------------
  // Click interaction
  // ---------------------------------------------------------------------------

  private setupClickZone(): void {
    // Remove previous click zone if it exists
    if (this.chartClickZone) {
      this.chartClickZone.destroy();
    }

    const dim = this.chartDim;
    this.chartClickZone = this.add
      .rectangle(
        dim.x + dim.width / 2,
        dim.y + dim.height / 2,
        dim.width,
        dim.height,
        0x000000,
        0,
      )
      .setDepth(25)
      .setInteractive({ useHandCursor: true });

    this.chartClickZone.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (!this.awaitingClick) return;
      this.awaitingClick = false;
      this.chartClickZone.disableInteractive();
      this.handleChartClick(pointer.x, pointer.y);
    });

    // Crosshair on hover
    this.chartClickZone.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (!this.awaitingClick) return;
      const price = yToPrice(pointer.y, dim);
      this.instructionText.setText(`Entry: ${price.toFixed(2)}  — click to confirm`);
    });

    this.chartClickZone.on("pointerout", () => {
      if (this.awaitingClick) {
        this.instructionText.setText("Click chart to set entry price");
      }
    });
  }

  private handleChartClick(clickX: number, clickY: number): void {
    const dim = this.chartDim;
    const entryPrice = yToPrice(clickY, dim);
    const { support, atr, resistance: _resistance } = this.roundState;

    // Compute SL and TP
    const slPrice = support - atr * 1.0;
    const riskPerUnit = Math.abs(entryPrice - slPrice);
    const tpPrice = entryPrice + riskPerUnit * 2.5;
    const rr = riskPerUnit > 0.001 ? (tpPrice - entryPrice) / riskPerUnit : 0;

    // Classify
    const { quality } = this.classifyEntry(entryPrice);

    // Distance from support as %
    const distPct = Math.abs((entryPrice - support) / support) * 100;

    // Update stats
    this.stats.attempts++;
    if (quality === "green" || quality === "yellow") {
      this.stats.hits++;
    }
    if (rr > 0) {
      this.stats.totalRR += rr;
      this.stats.rrCount++;
    }
    if (this.stats.bestDistancePct === null || distPct < this.stats.bestDistancePct) {
      this.stats.bestDistancePct = distPct;
    }
    this.updateStatsSidebar();

    // Draw entry, SL, TP on overlay
    this.drawEntryLines(entryPrice, slPrice, tpPrice, clickY);

    // Show R:R badge
    this.showRRBadge(clickX, clickY - 20, rr);

    // Score + feedback
    let xp = 0;
    const rrBonus = rr >= RR_BONUS_THRESHOLD ? RR_BONUS_XP : 0;

    if (quality === "green") {
      xp = 20 + rrBonus;
      this.addScore(xp, clickX, clickY);
      createParticleBurst(this, clickX, clickY, COLORS.green, 8);
      this.showZoneFeedback(entryPrice, "IDEAL ENTRY!", HEX_COLORS.green);
    } else if (quality === "yellow") {
      xp = 10 + rrBonus;
      this.addScore(xp, clickX, clickY);
      this.showZoneFeedback(entryPrice, "Acceptable Entry", HEX_COLORS.amber);
    } else {
      this.wrongAnswer();
      this.showZoneFeedback(entryPrice, "Bad Entry — buying resistance", HEX_COLORS.red);
    }

    if (rrBonus > 0) {
      this.showFloatingLabel(clickX + 40, clickY - 50, `R:R Bonus +${rrBonus}`, HEX_COLORS.cyan);
    }

    // Advance to next round after delay
    this.time.delayedCall(2200, () => this.nextRound());
  }

  // ---------------------------------------------------------------------------
  // Entry / SL / TP line rendering
  // ---------------------------------------------------------------------------

  private drawEntryLines(
    entryPrice: number,
    slPrice: number,
    tpPrice: number,
    entryClickY: number,
  ): void {
    const gfx = this.overlayGfx;
    const dim = this.chartDim;
    const slY = priceToY(slPrice, dim);
    const tpY = priceToY(tpPrice, dim);
    const x1 = dim.x;
    const x2 = dim.x + dim.width;

    // Entry line — white solid
    gfx.lineStyle(2, COLORS.white, 0.9);
    gfx.lineBetween(x1, entryClickY, x2, entryClickY);

    // SL line — red dashed
    gfx.lineStyle(1, COLORS.red, 0.8);
    this.drawDashedLine(gfx, x1, slY, x2, slY, 10, 6);

    // TP line — green dashed
    gfx.lineStyle(1, COLORS.green, 0.8);
    this.drawDashedLine(gfx, x1, tpY, x2, tpY, 10, 6);

    // Risk shading (entry → SL)
    gfx.fillStyle(COLORS.red, 0.08);
    const riskTop = Math.min(entryClickY, slY);
    gfx.fillRect(x1, riskTop, dim.width, Math.abs(slY - entryClickY));

    // Reward shading (entry → TP)
    gfx.fillStyle(COLORS.green, 0.07);
    const rewardTop = Math.min(entryClickY, tpY);
    gfx.fillRect(x1, rewardTop, dim.width, Math.abs(tpY - entryClickY));

    // Line labels
    const slLbl = this.add
      .text(x2 + 4, slY, `SL ${slPrice.toFixed(1)}`, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm - 2}px`,
        color: HEX_COLORS.red,
      })
      .setOrigin(0, 0.5)
      .setDepth(30);

    const tpLbl = this.add
      .text(x2 + 4, tpY, `TP ${tpPrice.toFixed(1)}`, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm - 2}px`,
        color: HEX_COLORS.green,
      })
      .setOrigin(0, 0.5)
      .setDepth(30);

    const entryLbl = this.add
      .text(x2 + 4, entryClickY, `Entry ${entryPrice.toFixed(1)}`, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm - 2}px`,
        color: HEX_COLORS.white,
      })
      .setOrigin(0, 0.5)
      .setDepth(30);

    this.roundContainer.add([slLbl, tpLbl, entryLbl]);
  }

  // ---------------------------------------------------------------------------
  // R:R badge
  // ---------------------------------------------------------------------------

  private showRRBadge(x: number, y: number, rr: number): void {
    const rrStr = rr.toFixed(2);
    const color = rr >= RR_BONUS_THRESHOLD ? COLORS.green : rr >= 1 ? COLORS.amber : COLORS.red;
    const hexColor = "#" + color.toString(16).padStart(6, "0");

    const badgeBg = this.add.graphics().setDepth(40);
    badgeBg.fillStyle(COLORS.cardBg, 0.9);
    badgeBg.fillRoundedRect(x - 48, y - 14, 96, 28, 8);
    badgeBg.lineStyle(1, color, 0.7);
    badgeBg.strokeRoundedRect(x - 48, y - 14, 96, 28, 8);

    const badgeLbl = this.add
      .text(x, y, `R:R  ${rrStr}`, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: hexColor,
      })
      .setOrigin(0.5)
      .setDepth(41);

    this.roundContainer.add([badgeBg, badgeLbl]);

    // Animate in
    this.tweens.add({
      targets: [badgeBg, badgeLbl],
      scaleX: { from: 0.6, to: 1 },
      scaleY: { from: 0.6, to: 1 },
      duration: 200,
      ease: "Back.out",
    });
  }

  // ---------------------------------------------------------------------------
  // Feedback labels
  // ---------------------------------------------------------------------------

  private showZoneFeedback(entryPrice: number, message: string, color: string): void {
    const W = this.scale.width;
    const _H = this.scale.height;
    const dim = this.chartDim;
    const entryY = priceToY(entryPrice, dim);

    // Feedback label pinned below chart
    const lbl = this.add
      .text(W / 2 - SIDEBAR_WIDTH / 2, dim.y + dim.height + 18, message, {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.md}px`,
        color,
      })
      .setOrigin(0.5, 0)
      .setDepth(35);

    this.roundContainer.add(lbl);

    this.tweens.add({
      targets: lbl,
      alpha: 0,
      delay: 1500,
      duration: 500,
      onComplete: () => lbl.destroy(),
    });

    // Pulse entry line
    const pulseGfx = this.add.graphics().setDepth(9);
    const colorNum = parseInt(color.replace("#", ""), 16);
    pulseGfx.lineStyle(3, colorNum, 0.9);
    pulseGfx.lineBetween(dim.x, entryY, dim.x + dim.width, entryY);

    this.tweens.add({
      targets: pulseGfx,
      alpha: 0,
      delay: 600,
      duration: 800,
      onComplete: () => pulseGfx.destroy(),
    });
  }

  private showFloatingLabel(x: number, y: number, text: string, color: string): void {
    const lbl = this.add
      .text(x, y, text, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color,
      })
      .setOrigin(0.5)
      .setDepth(50);

    this.roundContainer.add(lbl);

    this.tweens.add({
      targets: lbl,
      y: y - 28,
      alpha: 0,
      duration: 1000,
      ease: "Power2",
      onComplete: () => lbl.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // Update loop (base handles global timer)
  // ---------------------------------------------------------------------------

  override update(time: number, delta: number): void {
    super.update(time, delta);
  }

  // ---------------------------------------------------------------------------
  // Cleanup
  // ---------------------------------------------------------------------------

  destroy(): void {
    EventBus.typedOff("pause-toggle");
    if (this.chartClickZone) {
      this.chartClickZone.destroy();
    }
  }
}
