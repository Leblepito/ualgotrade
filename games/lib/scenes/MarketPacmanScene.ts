/**
 * Market Pacman — Phaser Scene
 * Trading-themed pacman: collect coins (u2Coin), avoid bear ghosts,
 * eat bull power-ups to chase bears. Maze represents market structure.
 * Features: keyboard + touch/swipe controls, programmatic SFX via WebAudio.
 */
import * as Phaser from "phaser";
import { createPhaserJoystick, isMobile, type JoystickOutput } from "@/lib/touch";

const TILE = 32;
const COLS = 19;
const ROWS = 13;

// 0=wall, 1=path, 2=coin, 3=power-up, 4=player-start, 5=ghost-start
const MAZE: number[][] = [
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,2,2,2,2,2,0,2,2,2,2,2,0,2,2,2,2,2,0],
  [0,2,0,0,0,2,0,2,0,0,0,2,0,2,0,0,0,2,0],
  [0,3,0,0,0,2,2,2,2,0,2,2,2,2,0,0,0,3,0],
  [0,2,2,2,2,2,0,0,2,0,2,0,0,2,2,2,2,2,0],
  [0,2,0,0,0,2,0,2,2,2,2,2,0,2,0,0,0,2,0],
  [0,2,0,0,0,2,0,2,5,5,5,2,0,2,0,0,0,2,0],
  [0,2,0,0,0,2,0,2,2,2,2,2,0,2,0,0,0,2,0],
  [0,2,2,2,2,2,2,2,0,0,0,2,2,2,2,2,2,2,0],
  [0,2,0,0,0,2,0,2,2,2,2,2,0,2,0,0,0,2,0],
  [0,2,2,2,2,2,0,2,0,0,0,2,0,2,2,2,2,2,0],
  [0,4,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
];

const COLORS = {
  wall: 0x1a1a2e, wallStroke: 0x00f0ff, path: 0x0a0e17,
  coin: 0xfcd34d, powerUp: 0x00ff88, player: 0x00f0ff,
  ghost: 0xff3366, ghostScared: 0x6366f1,
};

// -- Programmatic SFX via WebAudio (no asset files needed) --
class SFX {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== "undefined") {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  coin(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "sine"; osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.1);
  }

  powerUp(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "square"; osc.frequency.setValueAtTime(440, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.35);
  }

  eatGhost(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "sawtooth"; osc.frequency.setValueAtTime(200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.25);
  }

  death(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "sawtooth"; osc.frequency.setValueAtTime(400, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.5);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.6);
  }

  win(): void {
    const ctx = this.getCtx(); if (!ctx) return;
    [523, 659, 784, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine"; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.12;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.start(t); osc.stop(t + 0.2);
    });
  }
}

// Module-level singleton — survives scene restarts, prevents AudioContext leak
const sfx = new SFX();

export default class MarketPacmanScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Arc;
  private ghosts: Phaser.GameObjects.Arc[] = [];
  private coins: Phaser.GameObjects.Arc[] = [];
  private powerUps: Phaser.GameObjects.Arc[] = [];
  private walls: Phaser.GameObjects.Rectangle[] = [];

  private playerGrid = { col: 1, row: 11 };
  private ghostGrids: Array<{ col: number; row: number }> = [];
  private moveDir = { x: 0, y: 0 };
  private nextDir = { x: 0, y: 0 };

  private score = 0;
  private lives = 3;
  private powered = false;
  private poweredTimer?: Phaser.Time.TimerEvent;
  private gameOver = false;
  private totalCoins = 0;
  private collectedCoins = 0;
  private moveSpeed = 150;

  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;

  // Touch tracking
  private touchStartX = 0;
  private touchStartY = 0;
  private playerMoveTimer?: Phaser.Time.TimerEvent;
  private ghostMoveTimer?: Phaser.Time.TimerEvent;
  private joystick?: ReturnType<typeof createPhaserJoystick>;

  public onScoreUpdate?: (score: number, lives: number) => void;
  public onGameEnd?: (finalScore: number, won: boolean) => void;

  constructor() {
    super({ key: "MarketPacmanScene" });
  }

  create(): void {
    this.score = 0; this.lives = 3; this.powered = false; this.gameOver = false;
    this.collectedCoins = 0; this.totalCoins = 0;
    this.moveDir = { x: 0, y: 0 }; this.nextDir = { x: 0, y: 0 };
    this.ghosts = []; this.coins = []; this.powerUps = []; this.walls = []; this.ghostGrids = [];

    this.buildMaze();
    this.setupKeyboard();
    this.setupTouch();
    this.setupJoystick();

    this.scoreText = this.add.text(8, ROWS * TILE + 6, "Score: 0", {
      fontFamily: "monospace", fontSize: "13px", color: "#fcd34d",
    });
    this.livesText = this.add.text(COLS * TILE - 8, ROWS * TILE + 6, "Lives: 3", {
      fontFamily: "monospace", fontSize: "13px", color: "#00f0ff", align: "right",
    }).setOrigin(1, 0);
    this.messageText = this.add.text((COLS * TILE) / 2, (ROWS * TILE) / 2, "", {
      fontFamily: "sans-serif", fontSize: "18px", color: "#ffffff", align: "center",
    }).setOrigin(0.5).setDepth(10).setAlpha(0);

    this.playerMoveTimer = this.time.addEvent({ delay: this.moveSpeed, callback: () => this.movePlayer(), loop: true });
    this.ghostMoveTimer = this.time.addEvent({ delay: 300, callback: () => this.moveGhosts(), loop: true });
  }

  private buildMaze(): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = c * TILE + TILE / 2, y = r * TILE + TILE / 2;
        const cell = MAZE[r][c];
        if (cell === 0) {
          this.walls.push(this.add.rectangle(x, y, TILE - 1, TILE - 1, COLORS.wall).setStrokeStyle(1, COLORS.wallStroke, 0.15));
        } else {
          this.add.rectangle(x, y, TILE, TILE, COLORS.path);
          if (cell === 2) { this.coins.push(this.add.circle(x, y, 3, COLORS.coin)); this.totalCoins++; }
          else if (cell === 3) { this.powerUps.push(this.add.circle(x, y, 6, COLORS.powerUp).setAlpha(0.9)); this.totalCoins++; }
          else if (cell === 4) { this.playerGrid = { col: c, row: r }; this.player = this.add.circle(x, y, TILE * 0.38, COLORS.player).setDepth(5); }
          else if (cell === 5) { this.ghosts.push(this.add.circle(x, y, TILE * 0.35, COLORS.ghost).setDepth(4)); this.ghostGrids.push({ col: c, row: r }); }
        }
      }
    }
  }

  private setupKeyboard(): void {
    this.input.keyboard?.on("keydown-LEFT", () => { this.nextDir = { x: -1, y: 0 }; });
    this.input.keyboard?.on("keydown-RIGHT", () => { this.nextDir = { x: 1, y: 0 }; });
    this.input.keyboard?.on("keydown-UP", () => { this.nextDir = { x: 0, y: -1 }; });
    this.input.keyboard?.on("keydown-DOWN", () => { this.nextDir = { x: 0, y: 1 }; });
    this.input.keyboard?.on("keydown-A", () => { this.nextDir = { x: -1, y: 0 }; });
    this.input.keyboard?.on("keydown-D", () => { this.nextDir = { x: 1, y: 0 }; });
    this.input.keyboard?.on("keydown-W", () => { this.nextDir = { x: 0, y: -1 }; });
    this.input.keyboard?.on("keydown-S", () => { this.nextDir = { x: 0, y: 1 }; });
  }

  private setupTouch(): void {
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      this.touchStartX = pointer.x;
      this.touchStartY = pointer.y;
    });

    this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      const dx = pointer.x - this.touchStartX;
      const dy = pointer.y - this.touchStartY;
      const minSwipe = 20;

      if (Math.abs(dx) < minSwipe && Math.abs(dy) < minSwipe) return;

      if (Math.abs(dx) > Math.abs(dy)) {
        this.nextDir = { x: dx > 0 ? 1 : -1, y: 0 };
      } else {
        this.nextDir = { x: 0, y: dy > 0 ? 1 : -1 };
      }
    });
  }

  private setupJoystick(): void {
    if (!isMobile()) return;
    const jx = 70;
    const jy = ROWS * TILE + 50;
    this.joystick = createPhaserJoystick(this, {
      x: jx,
      y: jy,
      radius: 40,
      knobRadius: 18,
      baseAlpha: 0.2,
      onChange: (out: JoystickOutput) => {
        if (out.direction === "idle") return;
        switch (out.direction) {
          case "left":  this.nextDir = { x: -1, y: 0 }; break;
          case "right": this.nextDir = { x: 1, y: 0 }; break;
          case "up":    this.nextDir = { x: 0, y: -1 }; break;
          case "down":  this.nextDir = { x: 0, y: 1 }; break;
        }
      },
    });
  }

  private canMove(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    return MAZE[row][col] !== 0;
  }

  private movePlayer(): void {
    if (this.gameOver) return;

    const nc = this.playerGrid.col + this.nextDir.x;
    const nr = this.playerGrid.row + this.nextDir.y;
    if (this.canMove(nc, nr)) this.moveDir = { ...this.nextDir };

    const tc = this.playerGrid.col + this.moveDir.x;
    const tr = this.playerGrid.row + this.moveDir.y;
    if (!this.canMove(tc, tr)) return;

    this.playerGrid.col = tc; this.playerGrid.row = tr;
    this.tweens.add({
      targets: this.player,
      x: tc * TILE + TILE / 2, y: tr * TILE + TILE / 2,
      duration: this.moveSpeed * 0.8, ease: "Linear",
    });

    this.checkCollectibles();
    this.checkGhostCollision();
  }

  private checkCollectibles(): void {
    const px = this.playerGrid.col * TILE + TILE / 2;
    const py = this.playerGrid.row * TILE + TILE / 2;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];
      if (Math.abs(coin.x - px) < TILE / 2 && Math.abs(coin.y - py) < TILE / 2) {
        coin.destroy(); this.coins.splice(i, 1);
        this.score += 10; this.collectedCoins++;
        sfx.coin();
      }
    }

    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      if (Math.abs(pu.x - px) < TILE / 2 && Math.abs(pu.y - py) < TILE / 2) {
        pu.destroy(); this.powerUps.splice(i, 1);
        this.score += 50; this.collectedCoins++;
        sfx.powerUp();
        this.activatePowerUp();
      }
    }

    this.scoreText.setText(`Score: ${this.score}`);
    this.onScoreUpdate?.(this.score, this.lives);

    if (this.collectedCoins >= this.totalCoins) {
      this.gameOver = true;
      sfx.win();
      this.showMessage("YOU WIN!", "#00ff88");
      this.onGameEnd?.(this.score, true);
    }
  }

  private activatePowerUp(): void {
    this.powered = true;
    this.ghosts.forEach((g) => g.setFillStyle(COLORS.ghostScared));
    if (this.poweredTimer) this.poweredTimer.destroy();
    this.poweredTimer = this.time.delayedCall(5000, () => {
      this.powered = false;
      this.ghosts.forEach((g) => g.setFillStyle(COLORS.ghost));
    });
  }

  private moveGhosts(): void {
    if (this.gameOver) return;
    const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

    this.ghostGrids.forEach((gg, i) => {
      const ghost = this.ghosts[i];
      if (!ghost || !ghost.active) return;

      const dx = this.playerGrid.col - gg.col;
      const dy = this.playerGrid.row - gg.row;

      const sorted = [...dirs].sort((a, b) => {
        const da = (this.powered ? -1 : 1) * (Math.abs(dx - a.x) + Math.abs(dy - a.y));
        const db = (this.powered ? -1 : 1) * (Math.abs(dx - b.x) + Math.abs(dy - b.y));
        return da - db;
      });

      if (Math.random() < 0.25) {
        const ri = Math.floor(Math.random() * sorted.length);
        [sorted[0], sorted[ri]] = [sorted[ri], sorted[0]];
      }

      for (const d of sorted) {
        const nc = gg.col + d.x, nr = gg.row + d.y;
        if (this.canMove(nc, nr)) {
          gg.col = nc; gg.row = nr;
          this.tweens.add({ targets: ghost, x: nc * TILE + TILE / 2, y: nr * TILE + TILE / 2, duration: 250, ease: "Linear" });
          break;
        }
      }
    });
    this.checkGhostCollision();
  }

  private checkGhostCollision(): void {
    for (let i = 0; i < this.ghostGrids.length; i++) {
      const gg = this.ghostGrids[i];
      if (gg.col === this.playerGrid.col && gg.row === this.playerGrid.row) {
        if (this.powered) {
          this.score += 200;
          this.scoreText.setText(`Score: ${this.score}`);
          sfx.eatGhost();
          gg.col = 9; gg.row = 6;
          this.ghosts[i].setPosition(gg.col * TILE + TILE / 2, gg.row * TILE + TILE / 2);
        } else {
          this.lives--;
          this.livesText.setText(`Lives: ${this.lives}`);
          sfx.death();
          this.onScoreUpdate?.(this.score, this.lives);

          if (this.lives <= 0) {
            this.gameOver = true;
            this.showMessage("GAME OVER", "#ff3366");
            this.onGameEnd?.(this.score, false);
          } else {
            this.playerGrid = { col: 1, row: 11 };
            this.player.setPosition(1 * TILE + TILE / 2, 11 * TILE + TILE / 2);
            this.moveDir = { x: 0, y: 0 }; this.nextDir = { x: 0, y: 0 };
          }
        }
      }
    }
  }

  private showMessage(text: string, color: string): void {
    this.messageText.setText(text).setColor(color).setAlpha(1);
    this.add.rectangle((COLS * TILE) / 2, (ROWS * TILE) / 2, 200, 50, 0x000000, 0.7).setDepth(9);
  }

  shutdown(): void {
    this.joystick?.destroy();
    this.playerMoveTimer?.destroy();
    this.ghostMoveTimer?.destroy();
    this.poweredTimer?.destroy();
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.input.keyboard?.removeAllListeners();
    this.input.removeAllListeners();
  }
}
