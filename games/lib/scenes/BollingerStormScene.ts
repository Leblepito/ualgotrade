/**
 * Bollinger Storm — Phaser Scene
 * Identify Bollinger Band states: Squeeze, Expansion, Normal.
 * Renders price line + bands using Phaser Graphics.
 */
import * as Phaser from "phaser";
import { isMobile } from "@/lib/touch";

type BandState = "squeeze" | "expansion" | "normal";

interface Round {
  prices: number[];
  upper: number[];
  lower: number[];
  mid: number[];
  answer: BandState;
  desc: string;
}

const LABELS: Record<BandState, string> = { squeeze: "Squeeze", expansion: "Expansion", normal: "Normal" };

function sma(arr: number[], p: number): number {
  if (arr.length < p) return arr[arr.length - 1];
  const s = arr.slice(-p);
  return s.reduce((a, b) => a + b, 0) / p;
}

function stdev(arr: number[], p: number): number {
  if (arr.length < p) return 0;
  const s = arr.slice(-p);
  const m = s.reduce((a, b) => a + b, 0) / p;
  return Math.sqrt(s.reduce((sum, v) => sum + (v - m) ** 2, 0) / (p - 1));
}

function buildBands(prices: number[]): { upper: number[]; lower: number[]; mid: number[] } {
  const P = 10, M = 2;
  const upper: number[] = [], lower: number[] = [], mid: number[] = [];
  for (let i = 0; i < prices.length; i++) {
    const sl = prices.slice(0, i + 1);
    const m = sma(sl, P), s = stdev(sl, P);
    mid.push(m); upper.push(m + M * s); lower.push(m - M * s);
  }
  return { upper, lower, mid };
}

function genRounds(): Round[] {
  const rounds: Round[] = [];

  // Squeeze
  const sq = Array.from({ length: 30 }, (_, i) => 100 + Math.sin(i * 0.3) * 0.5 + (Math.random() - 0.5) * 0.3);
  const sqB = buildBands(sq);
  rounds.push({ prices: sq, ...sqB, answer: "squeeze", desc: "Bands are very tight. What state?" });

  // Expansion up
  const eu: number[] = [];
  for (let i = 0; i < 30; i++) eu.push(i < 15 ? 100 + Math.sin(i * 0.2) * 0.5 : 100 + (i - 15) * 2 + (Math.random() - 0.5) * 2);
  const euB = buildBands(eu);
  rounds.push({ prices: eu, ...euB, answer: "expansion", desc: "Bands widen after a price move." });

  // Normal
  const nm = Array.from({ length: 30 }, (_, i) => 100 + Math.sin(i * 0.5) * 3 + (Math.random() - 0.5) * 1.5);
  const nmB = buildBands(nm);
  rounds.push({ prices: nm, ...nmB, answer: "normal", desc: "Moderate band width, typical movement." });

  // Squeeze 2
  const sq2 = Array.from({ length: 30 }, (_, i) => 50 + Math.cos(i * 0.4) * 0.3 + (Math.random() - 0.5) * 0.2);
  const sq2B = buildBands(sq2);
  rounds.push({ prices: sq2, ...sq2B, answer: "squeeze", desc: "Almost flat price, narrow bandwidth." });

  // Expansion down
  const ed: number[] = [];
  for (let i = 0; i < 30; i++) ed.push(i < 12 ? 80 + (Math.random() - 0.5) : 80 - (i - 12) * 1.8 + (Math.random() - 0.5) * 1.5);
  const edB = buildBands(ed);
  rounds.push({ prices: ed, ...edB, answer: "expansion", desc: "Sharp sell-off widens the bands." });

  for (let i = rounds.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rounds[i], rounds[j]] = [rounds[j], rounds[i]]; }
  return rounds;
}

export default class BollingerStormScene extends Phaser.Scene {
  private gfx!: Phaser.GameObjects.Graphics;
  private rounds: Round[] = [];
  private idx = 0;
  private score = 0;
  private streak = 0;
  private btns: Phaser.GameObjects.Container[] = [];
  private descText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;
  private locked = false;

  public onScoreChange?: (score: number, streak: number, round: number, total: number) => void;
  public onGameOver?: (finalScore: number) => void;

  constructor() { super({ key: "BollingerStormScene" }); }

  create(): void {
    const W = this.scale.width;
    this.gfx = this.add.graphics();
    this.descText = this.add.text(20, 10, "", { fontFamily: "sans-serif", fontSize: "13px", color: "#94a3b8", wordWrap: { width: W - 150 } });
    this.scoreText = this.add.text(W - 15, 10, "Score: 0", { fontFamily: "monospace", fontSize: "13px", color: "#fcd34d", align: "right" }).setOrigin(1, 0);
    this.feedbackText = this.add.text(W / 2, this.scale.height - 15, "", { fontFamily: "sans-serif", fontSize: "14px", color: "#fff" }).setOrigin(0.5, 1).setAlpha(0);

    this.rounds = genRounds();
    this.idx = 0; this.score = 0; this.streak = 0;
    this.showRound();
  }

  private showRound(): void {
    this.locked = false;
    const r = this.rounds[this.idx]; if (!r) return;
    this.descText.setText(`${this.idx + 1}/${this.rounds.length} — ${r.desc}`);
    this.scoreText.setText(`Score: ${this.score}${this.streak > 0 ? ` (${this.streak}x)` : ""}`);
    this.feedbackText.setAlpha(0);
    this.drawChart(r);
    this.createButtons();
    this.onScoreChange?.(this.score, this.streak, this.idx + 1, this.rounds.length);
  }

  private drawChart(r: Round): void {
    this.gfx.clear();
    const W = this.scale.width, H = this.scale.height - 80;
    const top = 35, n = r.prices.length;
    const all = [...r.prices, ...r.upper, ...r.lower];
    const mn = Math.min(...all), mx = Math.max(...all), rng = mx - mn || 1;
    const toX = (i: number) => 20 + (i / (n - 1)) * (W - 40);
    const toY = (v: number) => top + ((mx - v) / rng) * H;

    // Band fill
    this.gfx.beginPath();
    for (let i = 0; i < n; i++) { const x = toX(i); i === 0 ? this.gfx.moveTo(x, toY(r.upper[i])) : this.gfx.lineTo(x, toY(r.upper[i])); }
    for (let i = n - 1; i >= 0; i--) this.gfx.lineTo(toX(i), toY(r.lower[i]));
    this.gfx.closePath(); this.gfx.fillStyle(0x00f0ff, 0.06); this.gfx.fillPath();

    // Upper/lower lines
    this.gfx.lineStyle(1.5, 0x00f0ff, 0.4);
    this.gfx.beginPath();
    for (let i = 0; i < n; i++) { const x = toX(i); i === 0 ? this.gfx.moveTo(x, toY(r.upper[i])) : this.gfx.lineTo(x, toY(r.upper[i])); }
    this.gfx.strokePath();
    this.gfx.beginPath();
    for (let i = 0; i < n; i++) { const x = toX(i); i === 0 ? this.gfx.moveTo(x, toY(r.lower[i])) : this.gfx.lineTo(x, toY(r.lower[i])); }
    this.gfx.strokePath();

    // Price line
    this.gfx.lineStyle(2, 0xffffff, 0.9);
    this.gfx.beginPath();
    for (let i = 0; i < n; i++) { const x = toX(i); i === 0 ? this.gfx.moveTo(x, toY(r.prices[i])) : this.gfx.lineTo(x, toY(r.prices[i])); }
    this.gfx.strokePath();
  }

  private createButtons(): void {
    this.btns.forEach((b) => b.destroy()); this.btns = [];
    const states: BandState[] = ["squeeze", "expansion", "normal"];
    const W = this.scale.width;
    const mobile = isMobile();
    // Mobile: taller buttons (min 44px touch target), more padding
    const btnH = mobile ? 44 : 32;
    const fontSize = mobile ? "14px" : "12px";
    const Y = this.scale.height - (mobile ? 50 : 45);
    const bw = (W - 50 - 16) / 3;

    states.forEach((st, i) => {
      const x = 25 + i * (bw + 8) + bw / 2;
      const c = this.add.container(x, Y);
      const bg = this.add.rectangle(0, 0, bw, btnH, 0x1e293b, 0.8).setStrokeStyle(1, 0xffffff, 0.15).setInteractive({ useHandCursor: true });
      const lbl = this.add.text(0, 0, LABELS[st], { fontFamily: "sans-serif", fontSize, color: "#e2e8f0" }).setOrigin(0.5);
      c.add([bg, lbl]);
      bg.on("pointerover", () => bg.setFillStyle(0x334155, 1));
      bg.on("pointerout", () => bg.setFillStyle(0x1e293b, 0.8));
      bg.on("pointerdown", () => this.handleAnswer(st));
      this.btns.push(c);
    });
  }

  private handleAnswer(ans: BandState): void {
    if (this.locked) return;
    this.locked = true;
    const r = this.rounds[this.idx]; if (!r) return;
    const ok = ans === r.answer;
    const pts = ok ? 100 + this.streak * 25 : 0;
    if (ok) { this.score += pts; this.streak++; this.feedbackText.setText(`Correct! ${LABELS[r.answer]} +${pts}`).setColor("#4ade80").setAlpha(1); }
    else { this.streak = 0; this.feedbackText.setText(`Wrong. ${LABELS[r.answer]}`).setColor("#f87171").setAlpha(1); }

    this.btns.forEach((b) => b.setAlpha(0.4));
    this.time.delayedCall(1500, () => {
      if (this.idx + 1 < this.rounds.length) { this.idx++; this.showRound(); }
      else { this.onGameOver?.(this.score); }
    });
  }

  shutdown(): void {
    this.btns.forEach((b) => b.destroy());
    this.btns = [];
    this.gfx?.destroy();
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.input.removeAllListeners();
  }
}
