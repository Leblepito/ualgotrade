/**
 * Fibonacci Tower — Phaser Scene
 * Identify correct Fibonacci retracement level from a price chart.
 * Correct = tower grows. 3 wrong = tower collapses. 10 rounds.
 * Teaches: 23.6%, 38.2%, 50%, 61.8%, 78.6% Fibonacci levels.
 */
import * as Phaser from "phaser";
import { isMobile } from "@/lib/touch";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const FIB_LEVELS = [23.6, 38.2, 50, 61.8, 78.6] as const;
const FIB_LABELS = ["23.6%", "38.2%", "50%", "61.8%", "78.6%"];
const TOTAL_ROUNDS = 10;
const MAX_MISTAKES = 3;

const C = {
  bg: 0x070b12,
  grid: 0x1a1a2e,
  price: 0xffffff,
  fibLine: 0x00f0ff,
  fibLabel: 0x94a3b8,
  tower: 0x00f0ff,
  towerGlow: 0x00ff88,
  towerDamage: 0xff3366,
  swingHigh: 0x00ff88,
  swingLow: 0xff3366,
  correct: 0x00ff88,
  wrong: 0xff3366,
};

// ---------------------------------------------------------------------------
// Price chart generator
// ---------------------------------------------------------------------------

interface RoundData {
  prices: number[];
  swingHigh: number;
  swingLow: number;
  targetLevel: number; // index into FIB_LEVELS
  isUpswing: boolean;  // low→high or high→low
}

function generateRound(roundNum: number): RoundData {
  const isUpswing = Math.random() > 0.5;
  const swingLow = 60 + Math.random() * 20;
  const swingRange = 20 + Math.random() * 30;
  const swingHigh = swingLow + swingRange;

  const targetLevel = Math.floor(Math.random() * FIB_LEVELS.length);
  const fibValue = FIB_LEVELS[targetLevel] / 100;

  // Noise decreases with difficulty
  const noiseScale = roundNum <= 3 ? 1.0 : roundNum <= 7 ? 0.5 : 0.2;

  // Generate price series
  const prices: number[] = [];
  const n = 40;

  if (isUpswing) {
    // Low → High → Retracement
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      prices.push(swingLow + t * swingRange + (Math.random() - 0.5) * noiseScale * 2);
    }
    // Retracement phase
    const retraceTo = swingHigh - fibValue * swingRange;
    for (let i = 0; i < 25; i++) {
      const t = i / 24;
      const base = swingHigh - t * (swingHigh - retraceTo);
      prices.push(base + (Math.random() - 0.5) * noiseScale * 1.5);
    }
  } else {
    // High → Low → Retracement
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      prices.push(swingHigh - t * swingRange + (Math.random() - 0.5) * noiseScale * 2);
    }
    // Retracement phase (bouncing up)
    const retraceTo = swingLow + fibValue * swingRange;
    for (let i = 0; i < 25; i++) {
      const t = i / 24;
      const base = swingLow + t * (retraceTo - swingLow);
      prices.push(base + (Math.random() - 0.5) * noiseScale * 1.5);
    }
  }

  return { prices, swingHigh, swingLow, targetLevel, isUpswing };
}

// ---------------------------------------------------------------------------
// SFX
// ---------------------------------------------------------------------------

/** Module-level singleton AudioContext — prevents leak on scene restart */
let _sharedAudioCtx: AudioContext | null = null;
function getSharedAudioCtx(): AudioContext | null {
  if (!_sharedAudioCtx && typeof AudioContext !== "undefined") _sharedAudioCtx = new AudioContext();
  if (_sharedAudioCtx?.state === "suspended") void _sharedAudioCtx.resume();
  return _sharedAudioCtx;
}

class TowerSFX {
  private getCtx(): AudioContext | null {
    return getSharedAudioCtx();
  }

  correct(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    [523, 659, 784].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine"; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.08;
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.start(t); osc.stop(t + 0.12);
    });
  }

  wrong(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "sawtooth"; osc.frequency.setValueAtTime(200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.35);
  }

  collapse(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    [200, 150, 100, 60].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sawtooth"; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.15;
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.start(t); osc.stop(t + 0.2);
    });
  }
}

const sfx = new TowerSFX();

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export default class FibonacciTowerScene extends Phaser.Scene {
  private gfx!: Phaser.GameObjects.Graphics;
  private roundData!: RoundData;
  private roundNum = 0;
  private score = 0;
  private streak = 0;
  private mistakes = 0;
  private towerHeight = 0;
  private locked = false;
  private btns: Phaser.GameObjects.Container[] = [];

  // Tower blocks
  private towerBlocks: Phaser.GameObjects.Rectangle[] = [];
  private towerLabel: Phaser.GameObjects.Text | null = null;

  // UI
  private roundText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private mistakeText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;

  // Callbacks
  public onScoreChange?: (score: number, round: number, total: number, mistakes: number) => void;
  public onGameOver?: (finalScore: number, towerHeight: number, perfect: boolean) => void;

  constructor() {
    super({ key: "FibonacciTowerScene" });
  }

  create(): void {
    const W = this.scale.width;
    this.gfx = this.add.graphics();
    this.roundNum = 0;
    this.score = 0;
    this.streak = 0;
    this.mistakes = 0;
    this.towerHeight = 0;
    this.towerBlocks = [];

    // HUD
    this.roundText = this.add.text(10, 6, "", { fontFamily: "monospace", fontSize: "12px", color: "#94a3b8" });
    this.scoreText = this.add.text(W - 10, 6, "", { fontFamily: "monospace", fontSize: "12px", color: "#fcd34d" }).setOrigin(1, 0);
    this.mistakeText = this.add.text(W / 2, 6, "", { fontFamily: "monospace", fontSize: "12px", color: "#ff3366" }).setOrigin(0.5, 0);
    this.feedbackText = this.add.text(W / 2, this.scale.height / 2, "", { fontFamily: "sans-serif", fontSize: "16px", color: "#fff" }).setOrigin(0.5).setAlpha(0).setDepth(10);
    this.hintText = this.add.text(W / 2, 22, "", { fontFamily: "sans-serif", fontSize: "11px", color: "#64748b" }).setOrigin(0.5, 0);

    this.nextRound();
  }

  private nextRound(): void {
    this.roundNum++;
    if (this.roundNum > TOTAL_ROUNDS) {
      const perfect = this.towerHeight === TOTAL_ROUNDS;
      this.onGameOver?.(this.score, this.towerHeight, perfect);
      return;
    }

    this.locked = false;
    this.roundData = generateRound(this.roundNum);
    this.feedbackText.setAlpha(0);
    this.drawChart();
    this.createButtons();
    this.updateHUD();
    this.hintText.setText(this.roundData.isUpswing ? "Upswing → Retracement. Which Fibonacci level?" : "Downswing → Bounce. Which Fibonacci level?");
  }

  // ---------------------------------------------------------------------------
  // Chart Drawing
  // ---------------------------------------------------------------------------

  private drawChart(): void {
    this.gfx.clear();
    const W = this.scale.width;
    const H = this.scale.height;
    const mobile = isMobile();
    const chartTop = 36;
    const chartBottom = H - (mobile ? 65 : 55);
    const chartH = chartBottom - chartTop;
    const chartLeft = 10;
    const chartRight = W * 0.6; // Leave space for tower
    const chartW = chartRight - chartLeft;

    const { prices, swingHigh, swingLow } = this.roundData;
    const mn = swingLow - 5;
    const mx = swingHigh + 5;
    const rng = mx - mn || 1;
    const toX = (i: number) => chartLeft + (i / (prices.length - 1)) * chartW;
    const toY = (v: number) => chartTop + ((mx - v) / rng) * chartH;

    // Grid
    this.gfx.lineStyle(1, C.grid, 0.15);
    for (let i = 0; i < 5; i++) {
      const y = chartTop + (i / 4) * chartH;
      this.gfx.beginPath(); this.gfx.moveTo(chartLeft, y); this.gfx.lineTo(chartRight, y); this.gfx.strokePath();
    }

    // Fibonacci level lines
    for (let i = 0; i < FIB_LEVELS.length; i++) {
      const fv = FIB_LEVELS[i] / 100;
      const price = this.roundData.isUpswing
        ? swingHigh - fv * (swingHigh - swingLow)
        : swingLow + fv * (swingHigh - swingLow);
      const y = toY(price);

      // Dashed line
      this.gfx.lineStyle(1, C.fibLine, 0.2);
      for (let x = chartLeft; x < chartRight; x += 8) {
        this.gfx.beginPath(); this.gfx.moveTo(x, y); this.gfx.lineTo(x + 4, y); this.gfx.strokePath();
      }
    }

    // Swing high/low markers
    this.gfx.lineStyle(1, C.swingHigh, 0.4);
    const highY = toY(swingHigh);
    this.gfx.beginPath(); this.gfx.moveTo(chartLeft, highY); this.gfx.lineTo(chartRight, highY); this.gfx.strokePath();

    this.gfx.lineStyle(1, C.swingLow, 0.4);
    const lowY = toY(swingLow);
    this.gfx.beginPath(); this.gfx.moveTo(chartLeft, lowY); this.gfx.lineTo(chartRight, lowY); this.gfx.strokePath();

    // Price line
    this.gfx.lineStyle(2, C.price, 0.9);
    this.gfx.beginPath();
    for (let i = 0; i < prices.length; i++) {
      const x = toX(i);
      const y = toY(prices[i]);
      i === 0 ? this.gfx.moveTo(x, y) : this.gfx.lineTo(x, y);
    }
    this.gfx.strokePath();

    // Draw tower
    this.drawTower();
  }

  private drawTower(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const towerX = W * 0.72;
    const towerW = W * 0.2;
    const blockH = 20;
    const baseY = H - 60;

    // Clear old blocks
    this.towerBlocks.forEach((b) => b.destroy());
    this.towerBlocks = [];

    for (let i = 0; i < this.towerHeight; i++) {
      const y = baseY - (i + 1) * blockH;
      const hue = (i / TOTAL_ROUNDS) * 0.3;
      const color = Phaser.Display.Color.HSLToColor(0.52 + hue, 0.8, 0.5).color;
      const block = this.add.rectangle(towerX + towerW / 2, y + blockH / 2, towerW - 4, blockH - 2, color, 0.7)
        .setStrokeStyle(1, 0xffffff, 0.2);
      this.towerBlocks.push(block);
    }

    // Base
    this.gfx.fillStyle(0x1e293b, 0.8);
    this.gfx.fillRect(towerX - 4, baseY, towerW + 8, 4);

    // Tower label
    this.towerLabel?.destroy();
    this.towerLabel = null;
    if (this.towerBlocks.length === 0) {
      this.towerLabel = this.add.text(towerX + towerW / 2, baseY - 10, "Tower", {
        fontFamily: "monospace", fontSize: "10px", color: "#475569",
      }).setOrigin(0.5);
    }
  }

  // ---------------------------------------------------------------------------
  // Buttons
  // ---------------------------------------------------------------------------

  private createButtons(): void {
    this.btns.forEach((b) => b.destroy());
    this.btns = [];

    const W = this.scale.width;
    const H = this.scale.height;
    const mobile = isMobile();
    const btnH = mobile ? 44 : 34;
    const Y = H - btnH / 2 - 6;
    const totalBtnW = W - 20;
    const bw = (totalBtnW - (FIB_LEVELS.length - 1) * 6) / FIB_LEVELS.length;

    for (let i = 0; i < FIB_LEVELS.length; i++) {
      const x = 10 + i * (bw + 6) + bw / 2;
      const c = this.add.container(x, Y);
      const bg = this.add.rectangle(0, 0, bw, btnH, 0x1e293b, 0.8)
        .setStrokeStyle(1, 0xffffff, 0.15)
        .setInteractive({ useHandCursor: true });
      const lbl = this.add.text(0, 0, FIB_LABELS[i], {
        fontFamily: "monospace", fontSize: mobile ? "13px" : "12px", color: "#e2e8f0",
      }).setOrigin(0.5);
      c.add([bg, lbl]);

      bg.on("pointerover", () => bg.setFillStyle(0x334155, 1));
      bg.on("pointerout", () => bg.setFillStyle(0x1e293b, 0.8));
      bg.on("pointerdown", () => this.handleAnswer(i));
      this.btns.push(c);
    }
  }

  // ---------------------------------------------------------------------------
  // Answer handling
  // ---------------------------------------------------------------------------

  private handleAnswer(selectedIdx: number): void {
    if (this.locked) return;
    this.locked = true;

    const correct = selectedIdx === this.roundData.targetLevel;
    const correctLabel = FIB_LABELS[this.roundData.targetLevel];

    if (correct) {
      this.score += 100 + this.streak * 25;
      this.streak++;
      this.towerHeight++;
      sfx.correct();
      this.feedbackText.setText(`Correct! ${correctLabel}`).setColor("#4ade80").setAlpha(1);

      // Animate tower growth
      this.drawChart();
      if (this.towerBlocks.length > 0) {
        const top = this.towerBlocks[this.towerBlocks.length - 1];
        this.tweens.add({
          targets: top, scaleX: 1.1, scaleY: 1.1, duration: 150, yoyo: true, ease: "Sine.easeInOut",
        });
      }
    } else {
      this.streak = 0;
      this.mistakes++;
      this.score = Math.max(0, this.score - 50);
      sfx.wrong();
      this.feedbackText.setText(`Wrong! Answer: ${correctLabel}`).setColor("#f87171").setAlpha(1);

      // Shake tower
      if (this.towerBlocks.length > 0) {
        this.towerBlocks.forEach((b) => {
          this.tweens.add({
            targets: b, x: b.x + 4, duration: 50, yoyo: true, repeat: 3, ease: "Sine.easeInOut",
          });
        });
      }

      // Check collapse
      if (this.mistakes >= MAX_MISTAKES) {
        sfx.collapse();
        this.feedbackText.setText("TOWER COLLAPSED!").setColor("#ff3366").setAlpha(1);

        // Animate collapse
        this.towerBlocks.forEach((b, i) => {
          this.tweens.add({
            targets: b,
            y: b.y + 200,
            angle: (Math.random() - 0.5) * 90,
            alpha: 0,
            duration: 500,
            delay: i * 50,
            ease: "Bounce.easeIn",
          });
        });

        this.time.delayedCall(1500, () => {
          this.onGameOver?.(this.score, this.towerHeight, false);
        });
        return;
      }
    }

    this.btns.forEach((b) => b.setAlpha(0.4));
    this.onScoreChange?.(this.score, this.roundNum, TOTAL_ROUNDS, this.mistakes);

    this.time.delayedCall(1500, () => this.nextRound());
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------

  private updateHUD(): void {
    this.roundText.setText(`Round ${this.roundNum}/${TOTAL_ROUNDS}`);
    this.scoreText.setText(`Score: ${this.score}${this.streak > 1 ? ` (${this.streak}x)` : ""}`);
    const hearts = "❤️".repeat(MAX_MISTAKES - this.mistakes) + "🖤".repeat(this.mistakes);
    this.mistakeText.setText(hearts);
    this.onScoreChange?.(this.score, this.roundNum, TOTAL_ROUNDS, this.mistakes);
  }

  shutdown(): void {
    this.btns.forEach((b) => b.destroy());
    this.towerBlocks.forEach((b) => b.destroy());
    this.towerLabel?.destroy();
    this.gfx?.destroy();
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.input.removeAllListeners();
  }
}
