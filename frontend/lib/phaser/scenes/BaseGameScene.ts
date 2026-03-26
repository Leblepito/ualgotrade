/**
 * BaseGameScene — Abstract base class for all u2Algo Phaser game scenes.
 * Provides: score tracking, streak, timer, pause, floating score text, camera shake.
 */

import Phaser from "phaser";
import { EventBus } from "../EventBus";
import { COLORS, HEX_COLORS, FONTS, createParticleBurst } from "../utils/theme";

export abstract class BaseGameScene extends Phaser.Scene {
  /** Current score */
  protected score = 0;
  /** Current streak count */
  protected streak = 0;
  /** Correct answers count */
  protected correct = 0;
  /** Total questions/attempts */
  protected total = 0;
  /** Remaining time in seconds */
  protected timeLeft = 60;
  /** Whether game is paused */
  protected isPaused = false;
  /** Score display text */
  protected scoreText!: Phaser.GameObjects.Text;
  /** Timer display text */
  protected timerText!: Phaser.GameObjects.Text;
  /** Internal timer tracking */
  private timerAccumulator = 0;

  create(): void {
    // Score text (top left)
    this.scoreText = this.add.text(16, 16, "Score: 0", {
      fontFamily: FONTS.mono,
      fontSize: `${FONTS.size.lg}px`,
      color: HEX_COLORS.cyan,
    }).setDepth(100);

    // Timer text (top right)
    this.timerText = this.add.text(
      this.scale.width - 16,
      16,
      this.formatTime(this.timeLeft),
      {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.md}px`,
        color: HEX_COLORS.white,
      },
    ).setOrigin(1, 0).setDepth(100);

    // Resize handler
    this.scale.on("resize", (gameSize: Phaser.Structs.Size) => {
      this.timerText.setX(gameSize.width - 16);
    });

    // Pause listener
    EventBus.on("pause-toggle", (data: { paused: boolean }) => {
      this.isPaused = data.paused;
      if (this.isPaused) {
        this.scene.pause();
      } else {
        this.scene.resume();
      }
    });

    // Notify React that scene is ready
    EventBus.typedEmit("scene-ready", this);
  }

  update(_time: number, delta: number): void {
    if (this.isPaused || this.timeLeft <= 0) return;

    this.timerAccumulator += delta;
    if (this.timerAccumulator >= 1000) {
      this.timerAccumulator -= 1000;
      this.timeLeft--;
      this.timerText.setText(this.formatTime(this.timeLeft));

      EventBus.typedEmit("timer-update", { timeLeft: this.timeLeft });

      // Warning color
      if (this.timeLeft <= 10) {
        this.timerText.setColor(HEX_COLORS.red);
      } else if (this.timeLeft <= 30) {
        this.timerText.setColor(HEX_COLORS.amber);
      }

      if (this.timeLeft <= 0) {
        this.gameOver();
      }
    }
  }

  /** End the game and emit game-over event */
  protected gameOver(): void {
    const xp = Math.floor(this.score * 0.5 + this.correct * 10);

    EventBus.typedEmit("game-over", {
      score: this.score,
      xp,
      correct: this.correct,
      total: this.total,
    });

    EventBus.typedEmit("xp-earned", {
      amount: xp,
      source: this.scene.key,
    });

    this.scene.pause();
  }

  /** Add points to score with floating text animation */
  protected addScore(points: number, x?: number, y?: number): void {
    this.score += points;
    this.streak++;
    this.correct++;
    this.total++;

    this.scoreText.setText(`Score: ${this.score}`);

    EventBus.typedEmit("score-update", {
      score: this.score,
      streak: this.streak,
    });

    // Floating score text
    const posX = x ?? this.scale.width / 2;
    const posY = y ?? this.scale.height / 2;
    const streakMultiplier = this.streak >= 5 ? ` x${Math.min(this.streak, 10)}` : "";
    const floatingText = this.add.text(posX, posY, `+${points}${streakMultiplier}`, {
      fontFamily: FONTS.mono,
      fontSize: `${FONTS.size.md}px`,
      color: HEX_COLORS.green,
    }).setOrigin(0.5).setDepth(200);

    this.tweens.add({
      targets: floatingText,
      y: posY - 40,
      alpha: 0,
      duration: 800,
      ease: "Power2",
      onComplete: () => floatingText.destroy(),
    });

    // Particles on streak
    if (this.streak >= 3) {
      createParticleBurst(this, posX, posY, COLORS.green, 6);
    }
  }

  /** Handle wrong answer — reset streak, shake camera, red flash */
  protected wrongAnswer(): void {
    this.streak = 0;
    this.total++;

    // Camera shake
    this.cameras.main.shake(100, 0.005);

    // Red flash overlay
    const flash = this.add.rectangle(
      this.scale.width / 2,
      this.scale.height / 2,
      this.scale.width,
      this.scale.height,
      COLORS.red,
      0.15,
    ).setDepth(150);

    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 200,
      onComplete: () => flash.destroy(),
    });

    EventBus.typedEmit("score-update", {
      score: this.score,
      streak: 0,
    });
  }

  /** Create a styled interactive button */
  protected createCyanButton(
    x: number,
    y: number,
    label: string,
    onClick: () => void,
    width = 180,
    height = 48,
  ): Phaser.GameObjects.Container {
    const bg = this.add.graphics();
    bg.fillStyle(COLORS.cyan, 0.2);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 10);
    bg.lineStyle(1, COLORS.cyan, 0.5);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 10);

    const text = this.add.text(0, 0, label, {
      fontFamily: FONTS.heading,
      fontSize: `${FONTS.size.sm}px`,
      color: HEX_COLORS.cyan,
    }).setOrigin(0.5);

    const container = this.add.container(x, y, [bg, text]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    container.on("pointerover", () => {
      this.tweens.add({ targets: container, scaleX: 1.05, scaleY: 1.05, duration: 100 });
    });
    container.on("pointerout", () => {
      this.tweens.add({ targets: container, scaleX: 1, scaleY: 1, duration: 100 });
    });
    container.on("pointerdown", onClick);

    return container;
  }

  private formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }
}
