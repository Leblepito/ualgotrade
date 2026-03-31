/**
 * Swing Trader Tycoon — Phaser Scene
 * Simulated market: buy/sell on procedurally generated price chart.
 * Drag SL/TP lines, 5 rounds x 60s. Score = PnL + best trade - drawdown.
 * u2Coin = sanal para (virtual currency) — NOT real money.
 */
import * as Phaser from "phaser";
import { isMobile } from "@/lib/touch";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TICKS_PER_ROUND = 300;
const ROUND_DURATION_MS = 60_000;
const TOTAL_ROUNDS = 5;
const TICK_INTERVAL = ROUND_DURATION_MS / TICKS_PER_ROUND; // 200ms

const C = {
  bg: 0x070b12,
  grid: 0x1a1a2e,
  priceLine: 0xffffff,
  buyLine: 0x00f0ff,
  slLine: 0xff3366,
  tpLine: 0x00ff88,
  posLong: 0x00f0ff,
  posShort: 0xff3366,
  profit: 0x00ff88,
  loss: 0xff3366,
};

// ---------------------------------------------------------------------------
// Price Generator
// ---------------------------------------------------------------------------

interface RoundConfig {
  amplitude: number;
  drift: number;
  volatility: number;
  frequency: number;
  base: number;
}

function randomRoundConfig(): RoundConfig {
  return {
    amplitude: 5 + Math.random() * 15,
    drift: (Math.random() - 0.5) * 0.08,
    volatility: 0.5 + Math.random() * 2,
    frequency: 0.015 + Math.random() * 0.025,
    base: 80 + Math.random() * 40,
  };
}

function generatePrice(config: RoundConfig, tick: number): number {
  const trend = Math.sin(tick * config.frequency) * config.amplitude;
  const drift = config.drift * tick;
  const noise = (Math.random() - 0.5) * config.volatility;
  return config.base + trend + drift + noise;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Position {
  side: "long" | "short";
  entry: number;
  sl: number;
  tp: number;
  entryTick: number;
}

interface TradeResult {
  pnl: number;
  side: "long" | "short";
  entry: number;
  exit: number;
  exitTick: number;
}

// ---------------------------------------------------------------------------
// Programmatic SFX
// ---------------------------------------------------------------------------

/** Module-level singleton AudioContext — prevents leak on scene restart */
let _sharedAudioCtx: AudioContext | null = null;
function getSharedAudioCtx(): AudioContext | null {
  if (!_sharedAudioCtx && typeof AudioContext !== "undefined") {
    _sharedAudioCtx = new AudioContext();
  }
  if (_sharedAudioCtx?.state === "suspended") void _sharedAudioCtx.resume();
  return _sharedAudioCtx;
}

class TycoonSFX {
  private getCtx(): AudioContext | null {
    return getSharedAudioCtx();
  }

  buy(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "sine"; osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.1);
  }

  sell(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "sawtooth"; osc.frequency.setValueAtTime(440, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.15);
  }

  profit(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    [523, 659, 784].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine"; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.08;
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.start(t); osc.stop(t + 0.15);
    });
  }

  loss(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "sawtooth"; osc.frequency.setValueAtTime(300, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.35);
  }
}

const sfx = new TycoonSFX();

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export default class SwingTycoonScene extends Phaser.Scene {
  // Chart
  private gfx!: Phaser.GameObjects.Graphics;
  private prices: number[] = [];
  private config!: RoundConfig;
  private currentTick = 0;
  private tickTimer?: Phaser.Time.TimerEvent;

  // Position
  private position: Position | null = null;
  private trades: TradeResult[] = [];
  private roundPnL = 0;

  // SL/TP drag
  private slLine: Phaser.GameObjects.Line | null = null;
  private tpLine: Phaser.GameObjects.Line | null = null;
  private entryLine: Phaser.GameObjects.Line | null = null;
  private dragging: "sl" | "tp" | null = null;

  // UI
  private priceText!: Phaser.GameObjects.Text;
  private pnlText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;
  private posText!: Phaser.GameObjects.Text;
  private buyBtn!: Phaser.GameObjects.Container;
  private sellBtn!: Phaser.GameObjects.Container;
  private closeBtn!: Phaser.GameObjects.Container;

  // Game state
  private round = 0;
  private totalPnL = 0;
  private bestTrade = 0;
  private maxDrawdown = 0;
  private peakPnL = 0;
  private roundActive = false;

  // Callbacks
  public onRoundEnd?: (round: number, roundPnL: number, totalPnL: number) => void;
  public onGameEnd?: (finalScore: number, totalPnL: number, bestTrade: number, maxDrawdown: number) => void;
  public onStateUpdate?: (price: number, pnl: number, timeLeft: number, round: number) => void;

  constructor() {
    super({ key: "SwingTycoonScene" });
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    this.gfx = this.add.graphics();
    this.prices = [];
    this.trades = [];
    this.round = 0;
    this.totalPnL = 0;
    this.bestTrade = 0;
    this.maxDrawdown = 0;
    this.peakPnL = 0;

    // Top HUD
    this.roundText = this.add.text(10, 6, "", { fontFamily: "monospace", fontSize: "12px", color: "#94a3b8" });
    this.timerText = this.add.text(W / 2, 6, "", { fontFamily: "monospace", fontSize: "12px", color: "#fcd34d" }).setOrigin(0.5, 0);
    this.priceText = this.add.text(W - 10, 6, "", { fontFamily: "monospace", fontSize: "13px", color: "#ffffff" }).setOrigin(1, 0);

    // Bottom HUD
    const mobile = isMobile();
    const btnH = mobile ? 44 : 34;
    const btnW = mobile ? 72 : 64;
    const btnY = H - btnH / 2 - 8;

    this.pnlText = this.add.text(10, H - 52, "", { fontFamily: "monospace", fontSize: "11px", color: "#94a3b8" });
    this.posText = this.add.text(W / 2, H - 52, "", { fontFamily: "monospace", fontSize: "11px", color: "#94a3b8" }).setOrigin(0.5, 0);

    // Buy button
    this.buyBtn = this.createButton(W / 2 - btnW - 8, btnY, btnW, btnH, "BUY", 0x00f0ff, () => this.openPosition("long"));
    // Sell button
    this.sellBtn = this.createButton(W / 2, btnY, btnW, btnH, "SELL", 0xff3366, () => this.openPosition("short"));
    // Close button
    this.closeBtn = this.createButton(W / 2 + btnW + 8, btnY, btnW, btnH, "CLOSE", 0xfcd34d, () => this.closePosition());
    this.closeBtn.setVisible(false);

    // Drag handling for SL/TP
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => this.handleDragStart(p));
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => this.handleDragMove(p));
    this.input.on("pointerup", () => { this.dragging = null; });
    this.input.on("pointercancel", () => { this.dragging = null; });

    this.startRound();
  }

  // ---------------------------------------------------------------------------
  // Round lifecycle
  // ---------------------------------------------------------------------------

  private startRound(): void {
    this.round++;
    this.config = randomRoundConfig();
    this.prices = [this.config.base];
    this.currentTick = 0;
    this.roundPnL = 0;
    this.trades = [];
    this.position = null;
    this.roundActive = true;
    this.clearLines();
    this.closeBtn.setVisible(false);
    this.buyBtn.setVisible(true);
    this.sellBtn.setVisible(true);

    this.tickTimer = this.time.addEvent({
      delay: TICK_INTERVAL,
      callback: () => this.tick(),
      loop: true,
    });
  }

  private tick(): void {
    if (!this.roundActive) return;
    this.currentTick++;
    const price = generatePrice(this.config, this.currentTick);
    this.prices.push(price);

    // Check SL/TP hit
    if (this.position) {
      const pnl = this.calcUnrealizedPnL(price);
      if (this.position.side === "long") {
        if (price <= this.position.sl) this.closePosition(price, "SL hit");
        else if (price >= this.position.tp) this.closePosition(price, "TP hit");
      } else {
        if (price >= this.position.sl) this.closePosition(price, "SL hit");
        else if (price <= this.position.tp) this.closePosition(price, "TP hit");
      }
    }

    // Track drawdown
    const currentTotal = this.totalPnL + this.roundPnL + (this.position ? this.calcUnrealizedPnL(price) : 0);
    if (currentTotal > this.peakPnL) this.peakPnL = currentTotal;
    const dd = this.peakPnL - currentTotal;
    if (dd > this.maxDrawdown) this.maxDrawdown = dd;

    this.drawChart();
    this.updateHUD();

    const timeLeft = Math.max(0, ROUND_DURATION_MS - this.currentTick * TICK_INTERVAL);
    this.onStateUpdate?.(price, this.roundPnL + (this.position ? this.calcUnrealizedPnL(price) : 0), timeLeft, this.round);

    // Round end
    if (this.currentTick >= TICKS_PER_ROUND) {
      this.endRound();
    }
  }

  private endRound(): void {
    this.roundActive = false;
    this.tickTimer?.destroy();

    // Force close any open position
    if (this.position) {
      this.closePosition(this.prices[this.prices.length - 1], "Round end");
    }

    this.totalPnL += this.roundPnL;
    this.onRoundEnd?.(this.round, this.roundPnL, this.totalPnL);

    if (this.round >= TOTAL_ROUNDS) {
      // Game over
      const score = Math.round(this.totalPnL * 100 + this.bestTrade * 50 - this.maxDrawdown * 30);
      this.onGameEnd?.(score, this.totalPnL, this.bestTrade, this.maxDrawdown);
    } else {
      // Next round after 2s
      this.time.delayedCall(2000, () => this.startRound());
    }
  }

  // ---------------------------------------------------------------------------
  // Trading
  // ---------------------------------------------------------------------------

  private openPosition(side: "long" | "short"): void {
    if (this.position || !this.roundActive) return;
    const price = this.prices[this.prices.length - 1];
    const atr = this.calcATR();

    this.position = {
      side,
      entry: price,
      sl: side === "long" ? price - atr * 1.5 : price + atr * 1.5,
      tp: side === "long" ? price + atr * 2.5 : price - atr * 2.5,
      entryTick: this.currentTick,
    };

    side === "long" ? sfx.buy() : sfx.sell();
    this.closeBtn.setVisible(true);
    this.buyBtn.setVisible(false);
    this.sellBtn.setVisible(false);
  }

  private closePosition(exitPrice?: number, reason?: string): void {
    if (!this.position) return;
    const price = exitPrice ?? this.prices[this.prices.length - 1];
    const pnl = this.calcPnL(this.position, price);

    this.trades.push({
      pnl,
      side: this.position.side,
      entry: this.position.entry,
      exit: price,
      exitTick: this.currentTick,
    });

    this.roundPnL += pnl;
    if (pnl > this.bestTrade) this.bestTrade = pnl;

    pnl >= 0 ? sfx.profit() : sfx.loss();

    this.position = null;
    this.clearLines();
    this.closeBtn.setVisible(false);
    if (this.roundActive) {
      this.buyBtn.setVisible(true);
      this.sellBtn.setVisible(true);
    }
  }

  private calcPnL(pos: Position, exitPrice: number): number {
    return pos.side === "long" ? exitPrice - pos.entry : pos.entry - exitPrice;
  }

  private calcUnrealizedPnL(currentPrice: number): number {
    if (!this.position) return 0;
    return this.calcPnL(this.position, currentPrice);
  }

  private calcATR(): number {
    if (this.prices.length < 10) return this.config.volatility * 3;
    const slice = this.prices.slice(-20);
    let sum = 0;
    for (let i = 1; i < slice.length; i++) sum += Math.abs(slice[i] - slice[i - 1]);
    return sum / (slice.length - 1);
  }

  // ---------------------------------------------------------------------------
  // Chart Drawing
  // ---------------------------------------------------------------------------

  private drawChart(): void {
    this.gfx.clear();
    const W = this.scale.width;
    const H = this.scale.height;
    const chartTop = 24;
    const chartBottom = H - 60;
    const chartH = chartBottom - chartTop;

    if (this.prices.length < 2) return;

    const mn = Math.min(...this.prices) - 2;
    const mx = Math.max(...this.prices) + 2;
    const rng = mx - mn || 1;
    const toX = (i: number) => (i / TICKS_PER_ROUND) * W;
    const toY = (v: number) => chartTop + ((mx - v) / rng) * chartH;

    // Grid
    this.gfx.lineStyle(1, C.grid, 0.15);
    for (let i = 0; i < 5; i++) {
      const y = chartTop + (i / 4) * chartH;
      this.gfx.beginPath();
      this.gfx.moveTo(0, y);
      this.gfx.lineTo(W, y);
      this.gfx.strokePath();
    }

    // Price line
    this.gfx.lineStyle(2, C.priceLine, 0.9);
    this.gfx.beginPath();
    for (let i = 0; i < this.prices.length; i++) {
      const x = toX(i);
      const y = toY(this.prices[i]);
      i === 0 ? this.gfx.moveTo(x, y) : this.gfx.lineTo(x, y);
    }
    this.gfx.strokePath();

    // Position lines
    if (this.position) {
      const entryY = toY(this.position.entry);
      const slY = toY(this.position.sl);
      const tpY = toY(this.position.tp);

      // Entry
      this.gfx.lineStyle(1, C.buyLine, 0.6);
      this.gfx.beginPath(); this.gfx.moveTo(0, entryY); this.gfx.lineTo(W, entryY); this.gfx.strokePath();

      // SL (dashed effect)
      this.gfx.lineStyle(2, C.slLine, 0.7);
      for (let x = 0; x < W; x += 10) {
        this.gfx.beginPath(); this.gfx.moveTo(x, slY); this.gfx.lineTo(x + 5, slY); this.gfx.strokePath();
      }

      // TP (dashed effect)
      this.gfx.lineStyle(2, C.tpLine, 0.7);
      for (let x = 0; x < W; x += 10) {
        this.gfx.beginPath(); this.gfx.moveTo(x, tpY); this.gfx.lineTo(x + 5, tpY); this.gfx.strokePath();
      }

      // Labels
      this.gfx.fillStyle(C.slLine, 0.8);
      this.gfx.fillRect(W - 42, slY - 7, 40, 14);
      this.gfx.fillStyle(C.tpLine, 0.8);
      this.gfx.fillRect(W - 42, tpY - 7, 40, 14);

      // Unrealized PnL shading
      const curY = toY(this.prices[this.prices.length - 1]);
      const pnl = this.calcUnrealizedPnL(this.prices[this.prices.length - 1]);
      this.gfx.fillStyle(pnl >= 0 ? C.profit : C.loss, 0.08);
      const y1 = Math.min(entryY, curY);
      const y2 = Math.max(entryY, curY);
      this.gfx.fillRect(toX(this.position.entryTick), y1, toX(this.currentTick) - toX(this.position.entryTick), y2 - y1);
    }

    // Closed trade markers
    for (const t of this.trades) {
      const color = t.pnl >= 0 ? C.profit : C.loss;
      this.gfx.fillStyle(color, 0.3);
      this.gfx.fillCircle(toX(t.exitTick), toY(t.exit), 4);
    }
  }

  // ---------------------------------------------------------------------------
  // SL/TP Drag
  // ---------------------------------------------------------------------------

  private handleDragStart(pointer: Phaser.Input.Pointer): void {
    if (!this.position) return;
    const H = this.scale.height;
    const chartTop = 24;
    const chartBottom = H - 60;
    const chartH = chartBottom - chartTop;
    const mn = Math.min(...this.prices) - 2;
    const mx = Math.max(...this.prices) + 2;
    const rng = mx - mn || 1;
    const toY = (v: number) => chartTop + ((mx - v) / rng) * chartH;

    const slY = toY(this.position.sl);
    const tpY = toY(this.position.tp);
    const threshold = 20;

    if (Math.abs(pointer.y - slY) < threshold) this.dragging = "sl";
    else if (Math.abs(pointer.y - tpY) < threshold) this.dragging = "tp";
  }

  private handleDragMove(pointer: Phaser.Input.Pointer): void {
    if (!this.dragging || !this.position || !pointer.isDown) return;
    const H = this.scale.height;
    const chartTop = 24;
    const chartBottom = H - 60;
    const chartH = chartBottom - chartTop;
    const mn = Math.min(...this.prices) - 2;
    const mx = Math.max(...this.prices) + 2;
    const rng = mx - mn || 1;
    const fromY = (y: number) => mx - ((y - chartTop) / chartH) * rng;

    const newPrice = fromY(pointer.y);

    if (this.dragging === "sl") {
      // SL must be below entry for long, above for short
      if (this.position.side === "long" && newPrice < this.position.entry) {
        this.position.sl = newPrice;
      } else if (this.position.side === "short" && newPrice > this.position.entry) {
        this.position.sl = newPrice;
      }
    } else if (this.dragging === "tp") {
      // TP must be above entry for long, below for short
      if (this.position.side === "long" && newPrice > this.position.entry) {
        this.position.tp = newPrice;
      } else if (this.position.side === "short" && newPrice < this.position.entry) {
        this.position.tp = newPrice;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // UI Helpers
  // ---------------------------------------------------------------------------

  private updateHUD(): void {
    const price = this.prices[this.prices.length - 1];
    const timeLeft = Math.max(0, Math.ceil((ROUND_DURATION_MS - this.currentTick * TICK_INTERVAL) / 1000));

    this.roundText.setText(`Round ${this.round}/${TOTAL_ROUNDS}`);
    this.timerText.setText(`${timeLeft}s`);
    this.priceText.setText(`$${price.toFixed(2)}`);

    const unrealized = this.position ? this.calcUnrealizedPnL(price) : 0;
    const roundTotal = this.roundPnL + unrealized;
    this.pnlText.setText(`PnL: ${roundTotal >= 0 ? "+" : ""}${roundTotal.toFixed(2)} | Total: ${this.totalPnL >= 0 ? "+" : ""}${this.totalPnL.toFixed(2)}`);
    this.pnlText.setColor(roundTotal >= 0 ? "#00ff88" : "#ff3366");

    if (this.position) {
      const uPnL = unrealized;
      this.posText.setText(`${this.position.side.toUpperCase()} @ ${this.position.entry.toFixed(2)} | ${uPnL >= 0 ? "+" : ""}${uPnL.toFixed(2)}`);
      this.posText.setColor(uPnL >= 0 ? "#00ff88" : "#ff3366");
    } else {
      this.posText.setText("No position");
      this.posText.setColor("#94a3b8");
    }
  }

  private createButton(
    x: number, y: number, w: number, h: number,
    label: string, color: number, onClick: () => void,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(50);
    const bg = this.add.rectangle(0, 0, w, h, color, 0.2)
      .setStrokeStyle(1, color, 0.6)
      .setInteractive({ useHandCursor: true });
    const txt = this.add.text(0, 0, label, {
      fontFamily: "monospace", fontSize: "12px", color: "#ffffff", fontStyle: "bold",
    }).setOrigin(0.5);
    c.add([bg, txt]);
    bg.on("pointerdown", onClick);
    bg.on("pointerover", () => bg.setFillStyle(color, 0.4));
    bg.on("pointerout", () => bg.setFillStyle(color, 0.2));
    return c;
  }

  private clearLines(): void {
    this.slLine?.destroy(); this.slLine = null;
    this.tpLine?.destroy(); this.tpLine = null;
    this.entryLine?.destroy(); this.entryLine = null;
  }

  shutdown(): void {
    this.tickTimer?.destroy();
    this.clearLines();
    this.gfx?.destroy();
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.input.removeAllListeners();
  }
}
