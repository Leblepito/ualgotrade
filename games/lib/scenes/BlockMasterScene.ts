import * as Phaser from "phaser";

type CandleType = "bullish" | "bearish";
type PatternType = "bullish_ob" | "bearish_ob" | "fvg_up" | "fvg_down" | "none";

interface CandleData {
  x: number;
  open: number;
  close: number;
  high: number;
  low: number;
  type: CandleType;
}

interface Challenge {
  candles: CandleData[];
  correctAnswer: PatternType;
  description: string;
}

const CHALLENGES: Challenge[] = [
  {
    candles: [
      { x: 0, open: 100, close: 95, high: 102, low: 93, type: "bearish" },
      { x: 1, open: 96, close: 91, high: 97, low: 89, type: "bearish" },
      { x: 2, open: 92, close: 87, high: 93, low: 85, type: "bearish" },
      { x: 3, open: 88, close: 98, high: 100, low: 86, type: "bullish" },
      { x: 4, open: 98, close: 108, high: 110, low: 97, type: "bullish" },
      { x: 5, open: 108, close: 115, high: 117, low: 107, type: "bullish" },
    ],
    correctAnswer: "bullish_ob",
    description: "Price drops, then reverses sharply upward.",
  },
  {
    candles: [
      { x: 0, open: 90, close: 96, high: 98, low: 89, type: "bullish" },
      { x: 1, open: 96, close: 102, high: 104, low: 95, type: "bullish" },
      { x: 2, open: 102, close: 108, high: 110, low: 101, type: "bullish" },
      { x: 3, open: 107, close: 97, high: 109, low: 95, type: "bearish" },
      { x: 4, open: 97, close: 88, high: 98, low: 86, type: "bearish" },
      { x: 5, open: 88, close: 82, high: 89, low: 80, type: "bearish" },
    ],
    correctAnswer: "bearish_ob",
    description: "Price rallies, then drops sharply.",
  },
  {
    candles: [
      { x: 0, open: 95, close: 98, high: 99, low: 94, type: "bullish" },
      { x: 1, open: 98, close: 100, high: 101, low: 97, type: "bullish" },
      { x: 2, open: 101, close: 112, high: 114, low: 100, type: "bullish" },
      { x: 3, open: 112, close: 115, high: 116, low: 110, type: "bullish" },
      { x: 4, open: 115, close: 113, high: 116, low: 111, type: "bearish" },
      { x: 5, open: 113, close: 116, high: 118, low: 112, type: "bullish" },
    ],
    correctAnswer: "fvg_up",
    description: "A large bullish candle leaves a gap.",
  },
  {
    candles: [
      { x: 0, open: 115, close: 112, high: 116, low: 111, type: "bearish" },
      { x: 1, open: 112, close: 110, high: 113, low: 109, type: "bearish" },
      { x: 2, open: 109, close: 98, high: 111, low: 96, type: "bearish" },
      { x: 3, open: 98, close: 95, high: 100, low: 93, type: "bearish" },
      { x: 4, open: 95, close: 97, high: 98, low: 94, type: "bullish" },
      { x: 5, open: 97, close: 94, high: 98, low: 92, type: "bearish" },
    ],
    correctAnswer: "fvg_down",
    description: "A large bearish candle creates a gap.",
  },
  {
    candles: [
      { x: 0, open: 100, close: 101, high: 102, low: 99, type: "bullish" },
      { x: 1, open: 101, close: 100, high: 102, low: 99, type: "bearish" },
      { x: 2, open: 100, close: 101, high: 102, low: 99, type: "bullish" },
      { x: 3, open: 101, close: 100, high: 102, low: 99, type: "bearish" },
      { x: 4, open: 100, close: 101, high: 102, low: 99, type: "bullish" },
      { x: 5, open: 101, close: 100, high: 102, low: 99, type: "bearish" },
    ],
    correctAnswer: "none",
    description: "Price moves sideways in a tight range.",
  },
];

const PATTERN_LABELS: Record<PatternType, string> = {
  bullish_ob: "Bullish OB",
  bearish_ob: "Bearish OB",
  fvg_up: "FVG Up",
  fvg_down: "FVG Down",
  none: "No Pattern",
};

export default class BlockMasterScene extends Phaser.Scene {
  private challenges: Challenge[] = [];
  private currentIdx = 0;
  private score = 0;
  private streak = 0;
  private buttons: Phaser.GameObjects.Container[] = [];
  private descText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;
  private candleGraphics!: Phaser.GameObjects.Graphics;

  // Callback to notify React of score changes
  public onScoreChange?: (score: number, streak: number, round: number, total: number) => void;
  public onGameOver?: (finalScore: number) => void;

  constructor() {
    super({ key: "BlockMasterScene" });
  }

  create(): void {
    const W = this.scale.width;

    // Score text
    this.scoreText = this.add.text(W - 20, 15, "Score: 0", {
      fontFamily: "monospace",
      fontSize: "14px",
      color: "#fcd34d",
      align: "right",
    }).setOrigin(1, 0);

    // Description text
    this.descText = this.add.text(20, 15, "", {
      fontFamily: "sans-serif",
      fontSize: "14px",
      color: "#94a3b8",
      wordWrap: { width: W - 200 },
    });

    // Candle graphics area
    this.candleGraphics = this.add.graphics();

    // Feedback text (centered)
    this.feedbackText = this.add.text(W / 2, this.scale.height - 20, "", {
      fontFamily: "sans-serif",
      fontSize: "16px",
      color: "#ffffff",
      align: "center",
    }).setOrigin(0.5, 1).setAlpha(0);

    this.startGame();
  }

  private startGame(): void {
    // Shuffle challenges
    this.challenges = [...CHALLENGES].sort(() => Math.random() - 0.5);
    this.currentIdx = 0;
    this.score = 0;
    this.streak = 0;
    this.showRound();
  }

  private showRound(): void {
    const challenge = this.challenges[this.currentIdx];
    if (!challenge) return;

    this.descText.setText(`${this.currentIdx + 1}/${this.challenges.length} — ${challenge.description}`);
    this.scoreText.setText(`Score: ${this.score}${this.streak > 0 ? `  (${this.streak}x)` : ""}`);
    this.feedbackText.setAlpha(0);

    this.drawCandles(challenge.candles);
    this.createAnswerButtons();

    this.onScoreChange?.(this.score, this.streak, this.currentIdx + 1, this.challenges.length);
  }

  private drawCandles(candles: CandleData[]): void {
    this.candleGraphics.clear();

    const W = this.scale.width;
    const chartTop = 50;
    const chartHeight = this.scale.height - 150;
    const padding = 40;

    const allValues = candles.flatMap((c) => [c.high, c.low]);
    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const range = maxVal - minVal || 1;
    const candleWidth = (W - padding * 2) / candles.length;

    const toY = (val: number) => chartTop + ((maxVal - val) / range) * chartHeight;

    // Grid
    this.candleGraphics.lineStyle(1, 0xffffff, 0.04);
    for (let y = chartTop; y < chartTop + chartHeight; y += 40) {
      this.candleGraphics.lineBetween(0, y, W, y);
    }

    for (const candle of candles) {
      const cx = padding + candle.x * candleWidth + candleWidth / 2;
      const bodyTop = toY(Math.max(candle.open, candle.close));
      const bodyBottom = toY(Math.min(candle.open, candle.close));
      const bodyH = Math.max(bodyBottom - bodyTop, 2);
      const wickTop = toY(candle.high);
      const wickBottom = toY(candle.low);

      const isBullish = candle.type === "bullish";
      const color = isBullish ? 0x00ff88 : 0xff3366;
      const bodyColor = isBullish ? 0x00ff88 : 0xff3366;

      // Wick
      this.candleGraphics.lineStyle(2, color, 0.8);
      this.candleGraphics.lineBetween(cx, wickTop, cx, wickBottom);

      // Body
      this.candleGraphics.fillStyle(bodyColor, 0.7);
      this.candleGraphics.fillRect(cx - candleWidth * 0.3, bodyTop, candleWidth * 0.6, bodyH);
      this.candleGraphics.lineStyle(1, color, 1);
      this.candleGraphics.strokeRect(cx - candleWidth * 0.3, bodyTop, candleWidth * 0.6, bodyH);
    }
  }

  private createAnswerButtons(): void {
    // Clear old buttons
    this.buttons.forEach((b) => b.destroy());
    this.buttons = [];

    const patterns: PatternType[] = ["bullish_ob", "bearish_ob", "fvg_up", "fvg_down", "none"];
    const W = this.scale.width;
    const Y = this.scale.height - 65;
    const btnWidth = (W - 40 - (patterns.length - 1) * 8) / patterns.length;

    patterns.forEach((pt, i) => {
      const x = 20 + i * (btnWidth + 8) + btnWidth / 2;
      const container = this.add.container(x, Y);

      const bg = this.add.rectangle(0, 0, btnWidth, 36, 0x1e293b, 0.8)
        .setStrokeStyle(1, 0xffffff, 0.15)
        .setInteractive({ useHandCursor: true });

      const label = this.add.text(0, 0, PATTERN_LABELS[pt], {
        fontFamily: "sans-serif",
        fontSize: "11px",
        color: "#e2e8f0",
        align: "center",
      }).setOrigin(0.5);

      container.add([bg, label]);

      bg.on("pointerover", () => bg.setFillStyle(0x334155, 1));
      bg.on("pointerout", () => bg.setFillStyle(0x1e293b, 0.8));
      bg.on("pointerdown", () => this.handleAnswer(pt));

      this.buttons.push(container);
    });
  }

  private handleAnswer(answer: PatternType): void {
    const challenge = this.challenges[this.currentIdx];
    if (!challenge) return;

    // Disable buttons
    this.buttons.forEach((b) => b.setAlpha(0.5));

    const correct = answer === challenge.correctAnswer;
    const points = correct ? 100 + this.streak * 25 : 0;

    if (correct) {
      this.score += points;
      this.streak++;
      this.feedbackText.setText(`Correct! +${points} pts`).setColor("#4ade80").setAlpha(1);
    } else {
      this.streak = 0;
      this.feedbackText.setText(`Wrong. Answer: ${PATTERN_LABELS[challenge.correctAnswer]}`).setColor("#f87171").setAlpha(1);
    }

    this.time.delayedCall(1500, () => {
      if (this.currentIdx + 1 < this.challenges.length) {
        this.currentIdx++;
        this.showRound();
      } else {
        this.onGameOver?.(this.score);
      }
    });
  }

  shutdown(): void {
    this.buttons.forEach((b) => b.destroy());
    this.buttons = [];
    this.candleGraphics?.destroy();
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.input.removeAllListeners();
  }
}
