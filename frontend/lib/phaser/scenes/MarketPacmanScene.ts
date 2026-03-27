/**
 * MarketPacmanScene — Pac-Man style maze game with trading theme.
 * Collect dots (price ticks), grab Order Block power-ups, avoid Bear Ghosts.
 * Extends BaseGameScene for score/timer/XP wiring.
 */

import * as Phaser from "phaser";
import { BaseGameScene } from "./BaseGameScene";
import { COLORS, HEX_COLORS, FONTS, createParticleBurst } from "../utils/theme";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TILE = 32; // px per grid cell
const COLS = 15;
const ROWS = 15;

// 0 = path, 1 = wall
const MAZE_TEMPLATE: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

// Order Block power-up grid positions [col, row]
const POWER_UP_POSITIONS: [number, number][] = [
  [1, 1],
  [13, 1],
  [1, 13],
];

// FVG portal pairs [[col,row], [col,row]]
const PORTAL_PAIRS: [[number, number], [number, number]][] = [
  [
    [0, 7],
    [14, 7],
  ],
];

// Liquidity trap [col, row, w, h] (in tiles)
const TRAP_ZONE: [number, number, number, number] = [6, 6, 3, 3];

// Ghost start positions [col, row] and tint colors
const GHOST_CONFIGS: { col: number; row: number; color: number; name: string }[] = [
  { col: 1, row: 3, color: 0xff4444, name: "Bear" },
  { col: 13, row: 3, color: 0xff8800, name: "Dump" },
  { col: 1, row: 11, color: 0xff44ff, name: "FUD" },
  { col: 13, row: 11, color: 0x44ffff, name: "Whale" },
];

// Directions as velocity vectors
const DIR_VECTORS: Record<string, { dx: number; dy: number }> = {
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  none: { dx: 0, dy: 0 },
};

// Pixel speed: tiles per second
const PACMAN_SPEED_TILES = 5; // tiles/sec at normal speed
const GHOST_SPEED_TILES = 3.5;
const GHOST_SPEED_FAST = 5.0; // level 3
const FRENZY_DURATION = 5000; // ms
const INVINCIBLE_DURATION = 2000; // ms
const TRAP_SLOW_DURATION = 2000; // ms
const GHOST_RESPAWN_DELAY = 3000; // ms

// ---------------------------------------------------------------------------
// Helper types
// ---------------------------------------------------------------------------

interface Ghost {
  body: Phaser.GameObjects.Graphics; // filled circle
  leftEye: Phaser.GameObjects.Arc;
  rightEye: Phaser.GameObjects.Arc;
  container: Phaser.GameObjects.Container;
  physics: Phaser.Physics.Arcade.Image; // invisible physics body
  col: number;
  row: number;
  dir: string;
  color: number;
  isDead: boolean;
  isFleeing: boolean;
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export class MarketPacmanScene extends BaseGameScene {
  // ------ maze ------
  private maze: number[][] = [];
  private mazeOffsetX = 0;
  private mazeOffsetY = 0;

  // ------ game objects ------
  private pacmanGfx!: Phaser.GameObjects.Graphics;
  private pacmanPhysics!: Phaser.Physics.Arcade.Image;
  private pacmanMouth = 0.3; // radians of mouth opening
  private pacmanMouthDir = -1; // tween direction
  private pacmanFacing = "right";

  private dots!: Phaser.Physics.Arcade.StaticGroup;
  private powerUps!: Phaser.Physics.Arcade.StaticGroup;
  private portals!: Phaser.Physics.Arcade.StaticGroup;
  private trapZonePhysics!: Phaser.Physics.Arcade.StaticGroup;

  private ghosts: Ghost[] = [];

  // ------ pacman movement (grid-snap) ------
  private pacCol = 7;
  private pacRow = 7;
  private pacTargetCol = 7;
  private pacTargetRow = 7;
  private pacDir = "none";
  private pacQueuedDir = "none";
  private pacMoving = false;
  private pacSpeed = PACMAN_SPEED_TILES; // tiles per second

  // ------ state ------
  private lives = 3;
  private level = 1;
  private totalDots = 0;
  private dotsRemaining = 0;
  private isFrenzy = false;
  private frenzyTimer = 0;
  private isInvincible = false;
  private invincibleTimer = 0;
  private isTrapped = false;
  private trapTimer = 0;
  private gameEnded = false;

  // ------ UI ------
  private livesContainer!: Phaser.GameObjects.Container;
  private levelText!: Phaser.GameObjects.Text;
  private frenzyText!: Phaser.GameObjects.Text;

  // ------ input ------
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };

  // ------ virtual joystick ------
  private joystickOuter!: Phaser.GameObjects.Arc;
  private joystickInner!: Phaser.GameObjects.Arc;
  private joystickActive = false;
  private joystickBaseX = 0;
  private joystickBaseY = 0;

  // =========================================================================
  // Lifecycle
  // =========================================================================

  constructor() {
    super({ key: "MarketPacmanScene" });
  }

  create(): void {
    // Set 120s timer before calling super
    this.timeLeft = 120;

    super.create();

    // Score/timer from base sit on top — push timer text down a bit to avoid overlap with lives
    this.scoreText.setY(20);
    this.timerText.setY(20);

    // Calculate maze offset to center it
    const mazePixelW = COLS * TILE;
    const mazePixelH = ROWS * TILE;
    this.mazeOffsetX = Math.floor((this.scale.width - mazePixelW) / 2);
    this.mazeOffsetY = Math.floor((this.scale.height - mazePixelH) / 2);

    // Background
    this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, COLORS.bg, 1)
      .setOrigin(0, 0)
      .setDepth(0);

    // Deep copy maze template
    this.maze = MAZE_TEMPLATE.map((row) => [...row]);

    // Physics groups
    this.dots = this.physics.add.staticGroup();
    this.powerUps = this.physics.add.staticGroup();
    this.portals = this.physics.add.staticGroup();
    this.trapZonePhysics = this.physics.add.staticGroup();

    this.drawMaze();
    this.placeDots();
    this.placePowerUps();
    this.placePortals();
    this.placeTrap();
    this.createPacman();
    this.createGhosts();
    this.createUI();
    this.setupInput();
    this.setupVirtualJoystick();
    this.setupOverlaps();
  }

  update(_time: number, delta: number): void {
    super.update(_time, delta);

    if (this.isPaused || this.gameEnded || this.timeLeft <= 0) return;

    // Timers
    if (this.isFrenzy) {
      this.frenzyTimer -= delta;
      if (this.frenzyTimer <= 0) {
        this.deactivateFrenzy();
      }
    }

    if (this.isInvincible) {
      this.invincibleTimer -= delta;
      if (this.invincibleTimer <= 0) {
        this.isInvincible = false;
        this.pacmanGfx.setAlpha(1);
      }
    }

    if (this.isTrapped) {
      this.trapTimer -= delta;
      if (this.trapTimer <= 0) {
        this.isTrapped = false;
        this.pacSpeed = PACMAN_SPEED_TILES;
      }
    }

    // Pacman movement
    this.updatePacman(delta);

    // Ghost movement
    this.updateGhosts(delta);

    // Mouth animation
    this.animateMouth(delta);

    // Sync graphics to physics positions
    this.syncPacmanGraphics();
    this.syncGhostGraphics();
  }

  // =========================================================================
  // Maze drawing
  // =========================================================================

  private drawMaze(): void {
    const gfx = this.add.graphics().setDepth(1);

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const px = this.mazeOffsetX + col * TILE;
        const py = this.mazeOffsetY + row * TILE;

        if (this.maze[row][col] === 1) {
          // Wall: dark navy with subtle cyan border
          gfx.fillStyle(COLORS.cardBg, 1);
          gfx.fillRect(px, py, TILE, TILE);
          gfx.lineStyle(1, COLORS.cyan, 0.12);
          gfx.strokeRect(px, py, TILE, TILE);
        } else {
          // Path: slightly lighter than bg
          gfx.fillStyle(0x0d0d1a, 1);
          gfx.fillRect(px, py, TILE, TILE);
        }
      }
    }
  }

  // =========================================================================
  // Dots
  // =========================================================================

  private placeDots(): void {
    this.totalDots = 0;
    this.dotsRemaining = 0;

    // Skip power-up cells, portal cells, trap zone cells, and pacman start
    const skipSet = new Set<string>();
    POWER_UP_POSITIONS.forEach(([c, r]) => skipSet.add(`${c},${r}`));
    PORTAL_PAIRS.forEach(([a, b]) => {
      skipSet.add(`${a[0]},${a[1]}`);
      skipSet.add(`${b[0]},${b[1]}`);
    });
    // Skip 3x3 center area around pacman start
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        skipSet.add(`${7 + dc},${7 + dr}`);
      }
    }

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (this.maze[row][col] === 0 && !skipSet.has(`${col},${row}`)) {
          const cx = this.tileToPixelX(col);
          const cy = this.tileToPixelY(row);

          // Use invisible arcade image as physics body, draw visual separately
          const img = this.physics.add.image(cx, cy, "__DEFAULT").setVisible(false).setDepth(5);
          (img as Phaser.Physics.Arcade.Image & { dotGfx?: Phaser.GameObjects.Arc }).dotGfx =
            this.add.circle(cx, cy, 3, COLORS.amber, 1).setDepth(5);

          img.setData("col", col);
          img.setData("row", row);
          this.dots.add(img);
          this.totalDots++;
          this.dotsRemaining++;
        }
      }
    }
  }

  // =========================================================================
  // Power-ups (Order Blocks)
  // =========================================================================

  private placePowerUps(): void {
    POWER_UP_POSITIONS.forEach(([col, row]) => {
      if (this.maze[row][col] !== 0) return;

      const cx = this.tileToPixelX(col);
      const cy = this.tileToPixelY(row);

      const img = this.physics.add.image(cx, cy, "__DEFAULT").setVisible(false).setDepth(6);
      img.setData("col", col);
      img.setData("row", row);
      this.powerUps.add(img);

      // Visual: pulsing cyan square
      const gfx = this.add.graphics().setDepth(6);
      gfx.fillStyle(COLORS.cyan, 0.8);
      gfx.fillRect(cx - 8, cy - 8, 16, 16);
      gfx.lineStyle(2, COLORS.cyan, 1);
      gfx.strokeRect(cx - 10, cy - 10, 20, 20);
      img.setData("gfx", gfx);

      // Label
      this.add
        .text(cx, cy - 18, "OB", {
          fontFamily: FONTS.mono,
          fontSize: "9px",
          color: HEX_COLORS.cyan,
        })
        .setOrigin(0.5)
        .setDepth(6);

      // Pulse tween on the gfx
      this.tweens.add({
        targets: gfx,
        alpha: { from: 1, to: 0.4 },
        duration: 700,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  // =========================================================================
  // Portals (FVG)
  // =========================================================================

  private placePortals(): void {
    PORTAL_PAIRS.forEach(([posA, posB], pairIndex) => {
      [[posA, posB], [posB, posA]].forEach(([from, to], i) => {
        const cx = this.tileToPixelX(from[0]);
        const cy = this.tileToPixelY(from[1]);

        const img = this.physics.add.image(cx, cy, "__DEFAULT").setVisible(false).setDepth(6);
        img.setData("destCol", to[0]);
        img.setData("destRow", to[1]);
        img.setData("pairIndex", pairIndex);
        img.setData("side", i);
        this.portals.add(img);

        // Visual: purple swirling circle
        const arc = this.add.arc(cx, cy, 10, 0, 360, false, COLORS.purple, 0.9).setDepth(6);
        this.tweens.add({
          targets: arc,
          scale: { from: 0.8, to: 1.2 },
          duration: 800,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });

        this.add
          .text(cx, cy - 18, "FVG", {
            fontFamily: FONTS.mono,
            fontSize: "9px",
            color: "#a855f7",
          })
          .setOrigin(0.5)
          .setDepth(6);
      });
    });
  }

  // =========================================================================
  // Liquidity Trap
  // =========================================================================

  private placeTrap(): void {
    const [tc, tr, tw, th] = TRAP_ZONE;
    const px = this.mazeOffsetX + tc * TILE;
    const py = this.mazeOffsetY + tr * TILE;
    const pw = tw * TILE;
    const ph = th * TILE;

    // Visual overlay
    const gfx = this.add.graphics().setDepth(4);
    gfx.fillStyle(COLORS.red, 0.12);
    gfx.fillRect(px, py, pw, ph);
    gfx.lineStyle(1, COLORS.red, 0.4);
    gfx.strokeRect(px, py, pw, ph);

    this.add
      .text(px + pw / 2, py + ph / 2, "TRAP", {
        fontFamily: FONTS.mono,
        fontSize: "10px",
        color: HEX_COLORS.red,
      })
      .setOrigin(0.5)
      .setAlpha(0.6)
      .setDepth(4);

    // Physics body covering the trap zone center tile
    const cx = this.mazeOffsetX + (tc + Math.floor(tw / 2)) * TILE + TILE / 2;
    const cy = this.mazeOffsetY + (tr + Math.floor(th / 2)) * TILE + TILE / 2;
    const img = this.physics.add.image(cx, cy, "__DEFAULT").setVisible(false).setDepth(4);
    img.setDisplaySize(pw, ph);
    (img.body as Phaser.Physics.Arcade.StaticBody).setSize(pw, ph);
    this.trapZonePhysics.add(img);
  }

  // =========================================================================
  // Pacman
  // =========================================================================

  private createPacman(): void {
    this.pacCol = 7;
    this.pacRow = 7;
    this.pacTargetCol = 7;
    this.pacTargetRow = 7;
    this.pacDir = "none";
    this.pacQueuedDir = "none";
    this.pacMoving = false;

    const cx = this.tileToPixelX(this.pacCol);
    const cy = this.tileToPixelY(this.pacRow);

    // Invisible physics image
    this.pacmanPhysics = this.physics.add.image(cx, cy, "__DEFAULT").setVisible(false).setDepth(10);
    this.pacmanPhysics.setCircle(12);

    // Visual graphics
    this.pacmanGfx = this.add.graphics().setDepth(10);
    this.drawPacman(cx, cy);
  }

  private drawPacman(cx: number, cy: number): void {
    this.pacmanGfx.clear();
    this.pacmanGfx.fillStyle(COLORS.amber, 1);

    // Rotation based on facing direction
    const rotMap: Record<string, number> = {
      right: 0,
      down: Math.PI / 2,
      left: Math.PI,
      up: (3 * Math.PI) / 2,
    };
    const rot = rotMap[this.pacmanFacing] ?? 0;

    const startAngle = rot + this.pacmanMouth;
    const endAngle = rot + Math.PI * 2 - this.pacmanMouth;

    this.pacmanGfx.beginPath();
    this.pacmanGfx.moveTo(cx, cy);
    this.pacmanGfx.arc(cx, cy, 12, startAngle, endAngle, false);
    this.pacmanGfx.closePath();
    this.pacmanGfx.fillPath();
  }

  private animateMouth(delta: number): void {
    const speed = 0.008; // radians per ms
    this.pacmanMouth += this.pacmanMouthDir * speed * delta;
    if (this.pacmanMouth <= 0.05) {
      this.pacmanMouth = 0.05;
      this.pacmanMouthDir = 1;
    } else if (this.pacmanMouth >= 0.3) {
      this.pacmanMouth = 0.3;
      this.pacmanMouthDir = -1;
    }
  }

  private syncPacmanGraphics(): void {
    const cx = this.pacmanPhysics.x;
    const cy = this.pacmanPhysics.y;
    this.drawPacman(cx, cy);

    // Invincibility flash
    if (this.isInvincible) {
      const flash = Math.floor(this.invincibleTimer / 100) % 2 === 0;
      this.pacmanGfx.setAlpha(flash ? 0.3 : 1);
    }
  }

  // =========================================================================
  // Pacman movement (grid-snap)
  // =========================================================================

  private updatePacman(delta: number): void {
    this.readDirectionInput();

    const pxPerMs = (this.pacSpeed * TILE) / 1000;
    const step = pxPerMs * delta;

    if (!this.pacMoving) {
      // Try queued direction first, then current direction
      const tryDirs = [this.pacQueuedDir, this.pacDir].filter((d) => d !== "none");
      let moved = false;

      for (const dir of tryDirs) {
        const { dx, dy } = DIR_VECTORS[dir];
        const nextCol = this.pacCol + dx;
        const nextRow = this.pacRow + dy;

        if (this.isWalkable(nextCol, nextRow)) {
          this.pacTargetCol = nextCol;
          this.pacTargetRow = nextRow;
          this.pacDir = dir;
          this.pacQueuedDir = "none";
          this.pacFacing = dir;
          this.pacMoving = true;
          moved = true;
          break;
        }
      }

      if (!moved) {
        // Stay still — no valid move
        return;
      }
    }

    // Move toward target tile
    const targetX = this.tileToPixelX(this.pacTargetCol);
    const targetY = this.tileToPixelY(this.pacTargetRow);

    const dx = targetX - this.pacmanPhysics.x;
    const dy = targetY - this.pacmanPhysics.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= step) {
      // Snap to target
      this.pacmanPhysics.setPosition(targetX, targetY);
      this.pacCol = this.pacTargetCol;
      this.pacRow = this.pacTargetRow;
      this.pacMoving = false;

      // Check collectibles at this tile
      this.checkTilePickups(this.pacCol, this.pacRow);
    } else {
      // Interpolate
      this.pacmanPhysics.setPosition(
        this.pacmanPhysics.x + (dx / dist) * step,
        this.pacmanPhysics.y + (dy / dist) * step,
      );
    }
  }

  private get pacFacing(): string {
    return this.pacmanFacing;
  }
  private set pacFacing(d: string) {
    this.pacmanFacing = d;
  }

  private readDirectionInput(): void {
    // Keyboard
    if (this.cursors.left.isDown || this.wasd.left.isDown) {
      this.pacQueuedDir = "left";
    } else if (this.cursors.right.isDown || this.wasd.right.isDown) {
      this.pacQueuedDir = "right";
    } else if (this.cursors.up.isDown || this.wasd.up.isDown) {
      this.pacQueuedDir = "up";
    } else if (this.cursors.down.isDown || this.wasd.down.isDown) {
      this.pacQueuedDir = "down";
    }
  }

  private isWalkable(col: number, row: number): boolean {
    // Wrap portals (row 7 wraps horizontally)
    if (row === 7 && (col < 0 || col >= COLS)) return true;
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    return this.maze[row][col] === 0;
  }

  // =========================================================================
  // Tile pickups (checked at center of each tile)
  // =========================================================================

  private checkTilePickups(col: number, row: number): void {
    // Dots
    this.dots.getChildren().forEach((child) => {
      const img = child as Phaser.Physics.Arcade.Image & { dotGfx?: Phaser.GameObjects.Arc };
      if (img.getData("col") === col && img.getData("row") === row && img.active) {
        if (img.dotGfx) img.dotGfx.destroy();
        img.destroy();
        this.dotsRemaining--;
        this.addScore(1, img.x, img.y);

        if (this.dotsRemaining <= 0) {
          this.levelComplete();
        }
      }
    });

    // Power-ups
    this.powerUps.getChildren().forEach((child) => {
      const img = child as Phaser.Physics.Arcade.Image;
      if (img.getData("col") === col && img.getData("row") === row && img.active) {
        const gfx = img.getData("gfx") as Phaser.GameObjects.Graphics | undefined;
        if (gfx) gfx.destroy();
        img.destroy();
        this.addScore(5, img.x, img.y);
        this.activateFrenzy();
      }
    });

    // Portals
    this.portals.getChildren().forEach((child) => {
      const img = child as Phaser.Physics.Arcade.Image;
      if (img.getData("col") === col && img.getData("row") === row && img.active) {
        const destCol = img.getData("destCol") as number;
        const destRow = img.getData("destRow") as number;
        this.teleportPacman(destCol, destRow);
      }
    });

    // Trap
    const [tc, tr, tw, th] = TRAP_ZONE;
    if (col >= tc && col < tc + tw && row >= tr && row < tr + th && !this.isTrapped) {
      this.activateTrap();
    }

    // Ghost collision check at tile
    this.ghosts.forEach((ghost) => {
      if (!ghost.isDead && ghost.col === col && ghost.row === row) {
        this.handleGhostCollision(ghost);
      }
    });
  }

  private handleGhostCollision(ghost: Ghost): void {
    if (this.isFrenzy && !ghost.isDead) {
      // Eat the ghost
      this.eatGhost(ghost);
    } else if (!this.isInvincible && !ghost.isDead) {
      // Lose a life
      this.loseLife();
    }
  }

  // =========================================================================
  // Ghosts
  // =========================================================================

  private createGhosts(): void {
    this.ghosts = [];

    GHOST_CONFIGS.forEach((cfg) => {
      const cx = this.tileToPixelX(cfg.col);
      const cy = this.tileToPixelY(cfg.row);

      // Draw ghost body
      const body = this.add.graphics().setDepth(9);
      this.drawGhostBody(body, 0, 0, cfg.color, false);

      // Eyes
      const leftEye = this.add.arc(-4, -3, 3, 0, 360, false, COLORS.white, 1).setDepth(10);
      const rightEye = this.add.arc(4, -3, 3, 0, 360, false, COLORS.white, 1).setDepth(10);

      // Invisible physics image
      const physics = this.physics.add.image(cx, cy, "__DEFAULT").setVisible(false).setDepth(9);

      // Container for visual
      const container = this.add.container(cx, cy, [body, leftEye, rightEye]).setDepth(9);

      const ghost: Ghost = {
        body,
        leftEye,
        rightEye,
        container,
        physics,
        col: cfg.col,
        row: cfg.row,
        dir: "up",
        color: cfg.color,
        isDead: false,
        isFleeing: false,
      };

      this.ghosts.push(ghost);
    });
  }

  private drawGhostBody(
    gfx: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    color: number,
    fleeing: boolean,
  ): void {
    gfx.clear();
    const c = fleeing ? COLORS.muted : color;
    gfx.fillStyle(c, 0.9);

    // Body: half circle top + wavy bottom
    gfx.beginPath();
    gfx.arc(ox, oy - 2, 10, Math.PI, 0, false);
    // Wavy bottom
    gfx.lineTo(ox + 10, oy + 8);
    gfx.lineTo(ox + 6, oy + 5);
    gfx.lineTo(ox + 2, oy + 8);
    gfx.lineTo(ox - 2, oy + 5);
    gfx.lineTo(ox - 6, oy + 8);
    gfx.lineTo(ox - 10, oy + 5);
    gfx.lineTo(ox - 10, oy + 8);
    gfx.closePath();
    gfx.fillPath();

    if (fleeing) {
      // Draw scared "face"
      gfx.lineStyle(1.5, COLORS.white, 0.6);
      gfx.beginPath();
      gfx.moveTo(ox - 4, oy + 1);
      gfx.lineTo(ox - 2, oy - 1);
      gfx.lineTo(ox, oy + 1);
      gfx.lineTo(ox + 2, oy - 1);
      gfx.lineTo(ox + 4, oy + 1);
      gfx.strokePath();
    }
  }

  private syncGhostGraphics(): void {
    this.ghosts.forEach((ghost) => {
      if (ghost.isDead) return;
      ghost.container.setPosition(ghost.physics.x, ghost.physics.y);
      ghost.leftEye.setPosition(ghost.physics.x - 4, ghost.physics.y - 3);
      ghost.rightEye.setPosition(ghost.physics.x + 4, ghost.physics.y - 3);

      // Eye visibility
      const showEyes = !ghost.isFleeing;
      ghost.leftEye.setVisible(showEyes);
      ghost.rightEye.setVisible(showEyes);
    });
  }

  // Ghost data stores movement progress between tiles
  private ghostMoveData: Array<{
    moving: boolean;
    targetCol: number;
    targetRow: number;
    progress: number; // 0..1
  }> = [];

  private initGhostMoveData(): void {
    this.ghostMoveData = this.ghosts.map((g) => ({
      moving: false,
      targetCol: g.col,
      targetRow: g.row,
      progress: 0,
    }));
  }

  private updateGhosts(delta: number): void {
    // Lazy init
    if (this.ghostMoveData.length !== this.ghosts.length) {
      this.initGhostMoveData();
    }

    const speedTiles = this.level >= 3 ? GHOST_SPEED_FAST : GHOST_SPEED_TILES;
    const pxPerMs = (speedTiles * TILE) / 1000;
    const step = pxPerMs * delta;

    this.ghosts.forEach((ghost, i) => {
      if (ghost.isDead) return;

      const md = this.ghostMoveData[i];

      if (!md.moving) {
        // Pick a new direction
        const dir = this.pickGhostDir(ghost);
        const { dx, dy } = DIR_VECTORS[dir];
        const nextCol = ghost.col + dx;
        const nextRow = ghost.row + dy;

        if (this.isWalkable(nextCol, nextRow)) {
          ghost.dir = dir;
          md.targetCol = nextCol;
          md.targetRow = nextRow;
          md.moving = true;
          md.progress = 0;
        }
        return;
      }

      // Move toward target
      const targetX = this.tileToPixelX(md.targetCol);
      const targetY = this.tileToPixelY(md.targetRow);
      const dx = targetX - ghost.physics.x;
      const dy = targetY - ghost.physics.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= step) {
        ghost.physics.setPosition(targetX, targetY);
        ghost.col = md.targetCol;
        ghost.row = md.targetRow;
        md.moving = false;

        // Check pacman collision after arriving
        if (!ghost.isDead && ghost.col === this.pacCol && ghost.row === this.pacRow) {
          this.handleGhostCollision(ghost);
        }
      } else {
        ghost.physics.setPosition(
          ghost.physics.x + (dx / dist) * step,
          ghost.physics.y + (dy / dist) * step,
        );
      }
    });
  }

  private pickGhostDir(ghost: Ghost): string {
    const validDirs = (["left", "right", "up", "down"] as const).filter((dir) => {
      const { dx, dy } = DIR_VECTORS[dir];
      return this.isWalkable(ghost.col + dx, ghost.row + dy);
    });

    if (validDirs.length === 0) return ghost.dir;

    // Avoid reversing unless forced
    const reverseMap: Record<string, string> = {
      left: "right",
      right: "left",
      up: "down",
      down: "up",
    };
    const nonReverse = validDirs.filter((d) => d !== reverseMap[ghost.dir]);
    const choices = nonReverse.length > 0 ? nonReverse : validDirs;

    // Chase bias when within 5 tiles (only in non-fleeing mode)
    if (!ghost.isFleeing) {
      const colDiff = this.pacCol - ghost.col;
      const rowDiff = this.pacRow - ghost.row;
      const distance = Math.abs(colDiff) + Math.abs(rowDiff);

      if (distance <= 5 && Math.random() < 0.65) {
        // Bias toward pacman
        const preferred: string[] = [];
        if (colDiff < 0 && choices.includes("left")) preferred.push("left");
        if (colDiff > 0 && choices.includes("right")) preferred.push("right");
        if (rowDiff < 0 && choices.includes("up")) preferred.push("up");
        if (rowDiff > 0 && choices.includes("down")) preferred.push("down");
        if (preferred.length > 0) {
          return preferred[Math.floor(Math.random() * preferred.length)];
        }
      }
    } else {
      // Flee: bias AWAY from pacman
      const colDiff = this.pacCol - ghost.col;
      const rowDiff = this.pacRow - ghost.row;
      const fleeDirs = choices.filter((d) => {
        const { dx, dy } = DIR_VECTORS[d];
        return dx * colDiff + dy * rowDiff < 0;
      });
      if (fleeDirs.length > 0) {
        return fleeDirs[Math.floor(Math.random() * fleeDirs.length)];
      }
    }

    return choices[Math.floor(Math.random() * choices.length)];
  }

  // =========================================================================
  // Teleport
  // =========================================================================

  private teleportPacman(destCol: number, destRow: number): void {
    this.pacCol = destCol;
    this.pacRow = destRow;
    this.pacTargetCol = destCol;
    this.pacTargetRow = destRow;
    this.pacMoving = false;

    const cx = this.tileToPixelX(destCol);
    const cy = this.tileToPixelY(destRow);
    this.pacmanPhysics.setPosition(cx, cy);

    createParticleBurst(this, cx, cy, COLORS.purple, 8);
  }

  // =========================================================================
  // Frenzy mode
  // =========================================================================

  private activateFrenzy(): void {
    this.isFrenzy = true;
    this.frenzyTimer = FRENZY_DURATION;

    this.ghosts.forEach((ghost) => {
      if (!ghost.isDead) {
        ghost.isFleeing = true;
        this.drawGhostBody(ghost.body, 0, 0, ghost.color, true);
      }
    });

    this.frenzyText.setVisible(true);
    this.frenzyText.setText("ORDER BLOCK ACTIVE!");

    // Flash screen cyan
    const flash = this.add.rectangle(
      this.scale.width / 2,
      this.scale.height / 2,
      this.scale.width,
      this.scale.height,
      COLORS.cyan,
      0.12,
    ).setDepth(150);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 300,
      onComplete: () => flash.destroy(),
    });
  }

  private deactivateFrenzy(): void {
    this.isFrenzy = false;
    this.frenzyText.setVisible(false);

    this.ghosts.forEach((ghost) => {
      if (!ghost.isDead) {
        ghost.isFleeing = false;
        this.drawGhostBody(ghost.body, 0, 0, ghost.color, false);
      }
    });
  }

  // =========================================================================
  // Eat ghost
  // =========================================================================

  private eatGhost(ghost: Ghost): void {
    ghost.isDead = true;
    ghost.isFleeing = false;
    ghost.container.setVisible(false);
    ghost.physics.setActive(false).setVisible(false);

    this.addScore(20, ghost.physics.x, ghost.physics.y);
    createParticleBurst(this, ghost.physics.x, ghost.physics.y, ghost.color, 10);

    // Respawn ghost after delay
    this.time.delayedCall(GHOST_RESPAWN_DELAY, () => {
      const startCfg = GHOST_CONFIGS[this.ghosts.indexOf(ghost)];
      const cx = this.tileToPixelX(startCfg.col);
      const cy = this.tileToPixelY(startCfg.row);

      ghost.col = startCfg.col;
      ghost.row = startCfg.row;
      ghost.isDead = false;
      ghost.isFleeing = this.isFrenzy;
      ghost.physics.setPosition(cx, cy);
      ghost.physics.setActive(true);
      ghost.container.setPosition(cx, cy);
      ghost.container.setVisible(true);
      this.drawGhostBody(ghost.body, 0, 0, ghost.color, ghost.isFleeing);

      const md = this.ghostMoveData[this.ghosts.indexOf(ghost)];
      if (md) {
        md.moving = false;
        md.targetCol = startCfg.col;
        md.targetRow = startCfg.row;
      }
    });
  }

  // =========================================================================
  // Life loss
  // =========================================================================

  private loseLife(): void {
    if (this.isInvincible) return;

    this.lives--;
    this.updateLivesDisplay();
    this.wrongAnswer(); // camera shake + red flash

    if (this.lives <= 0) {
      this.gameEnded = true;
      this.gameOver();
      return;
    }

    // Respawn pacman
    this.isInvincible = true;
    this.invincibleTimer = INVINCIBLE_DURATION;

    const cx = this.tileToPixelX(7);
    const cy = this.tileToPixelY(7);
    this.pacCol = 7;
    this.pacRow = 7;
    this.pacTargetCol = 7;
    this.pacTargetRow = 7;
    this.pacMoving = false;
    this.pacDir = "none";
    this.pacQueuedDir = "none";
    this.pacmanPhysics.setPosition(cx, cy);
  }

  // =========================================================================
  // Trap
  // =========================================================================

  private activateTrap(): void {
    if (this.isTrapped) return;
    this.isTrapped = true;
    this.trapTimer = TRAP_SLOW_DURATION;
    this.pacSpeed = PACMAN_SPEED_TILES * 0.5;

    // Amber flash
    const flash = this.add.rectangle(
      this.scale.width / 2,
      this.scale.height / 2,
      this.scale.width,
      this.scale.height,
      COLORS.amber,
      0.15,
    ).setDepth(150);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 300,
      onComplete: () => flash.destroy(),
    });

    const warn = this.add
      .text(this.scale.width / 2, this.scale.height / 2 - 60, "LIQUIDITY TRAP!", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.amber,
      })
      .setOrigin(0.5)
      .setDepth(160);
    this.tweens.add({
      targets: warn,
      alpha: 0,
      y: warn.y - 40,
      duration: 1500,
      onComplete: () => warn.destroy(),
    });
  }

  // =========================================================================
  // Level complete
  // =========================================================================

  private levelComplete(): void {
    if (this.level >= 3) {
      this.gameEnded = true;
      this.addScore(50); // completion bonus
      this.gameOver();
      return;
    }

    this.level++;
    this.levelText.setText(`LVL ${this.level}`);

    // Clear and rebuild maze
    this.dots.clear(true, true);
    this.powerUps.clear(true, true);
    this.portals.clear(true, true);
    this.trapZonePhysics.clear(true, true);
    this.ghosts.forEach((g) => {
      g.container.destroy();
      g.physics.destroy();
    });
    this.ghosts = [];
    this.ghostMoveData = [];

    // Remove all existing game graphics except score/timer/UI
    this.children.list.forEach((child) => {
      if (
        ("depth" in child ? (child as { depth: number }).depth : 0) < 100 &&
        child !== this.pacmanGfx &&
        child !== this.pacmanPhysics
      ) {
        // We only destroy Graphics/Arc/Text that were maze visuals
        if (
          child instanceof Phaser.GameObjects.Graphics ||
          child instanceof Phaser.GameObjects.Arc
        ) {
          child.destroy();
        }
      }
    });

    // Brief flash then rebuild
    const overlay = this.add.rectangle(
      this.scale.width / 2,
      this.scale.height / 2,
      this.scale.width,
      this.scale.height,
      COLORS.green,
      0.2,
    ).setDepth(200);

    const msg = this.add
      .text(this.scale.width / 2, this.scale.height / 2, `LEVEL ${this.level}!`, {
        fontFamily: FONTS.heading,
        fontSize: `${FONTS.size.xxl}px`,
        color: HEX_COLORS.green,
      })
      .setOrigin(0.5)
      .setDepth(201);

    this.time.delayedCall(1200, () => {
      overlay.destroy();
      msg.destroy();
      this.maze = MAZE_TEMPLATE.map((row) => [...row]);
      this.drawMaze();
      this.placeDots();
      this.placePowerUps();
      this.placePortals();
      this.placeTrap();
      this.createGhosts();

      // Reset pacman to center
      const cx = this.tileToPixelX(7);
      const cy = this.tileToPixelY(7);
      this.pacCol = 7;
      this.pacRow = 7;
      this.pacTargetCol = 7;
      this.pacTargetRow = 7;
      this.pacMoving = false;
      this.pacDir = "none";
      this.pacmanPhysics.setPosition(cx, cy);
    });
  }

  // =========================================================================
  // UI
  // =========================================================================

  private createUI(): void {
    // Lives display (below score)
    this.livesContainer = this.add.container(16, 48).setDepth(100);
    this.updateLivesDisplay();

    // Level text (top center)
    this.levelText = this.add
      .text(this.scale.width / 2, 20, `LVL ${this.level}`, {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.muted,
      })
      .setOrigin(0.5, 0)
      .setDepth(100);

    // Frenzy indicator (hidden initially)
    this.frenzyText = this.add
      .text(this.scale.width / 2, this.scale.height - 30, "ORDER BLOCK ACTIVE!", {
        fontFamily: FONTS.mono,
        fontSize: `${FONTS.size.sm}px`,
        color: HEX_COLORS.cyan,
      })
      .setOrigin(0.5)
      .setDepth(100)
      .setVisible(false);

    this.tweens.add({
      targets: this.frenzyText,
      alpha: { from: 1, to: 0.4 },
      duration: 400,
      yoyo: true,
      repeat: -1,
    });

    // Mini-legend bottom right
    const legendX = this.scale.width - 8;
    const legendY = this.scale.height - 80;
    [
      { color: HEX_COLORS.amber, label: "Dot = +1" },
      { color: HEX_COLORS.cyan, label: "OB = +5 + Frenzy" },
      { color: "#a855f7", label: "FVG = Portal" },
      { color: HEX_COLORS.red, label: "Trap = Slow" },
    ].forEach(({ color, label }, i) => {
      this.add
        .text(legendX, legendY + i * 16, label, {
          fontFamily: FONTS.mono,
          fontSize: "10px",
          color,
        })
        .setOrigin(1, 0)
        .setDepth(100)
        .setAlpha(0.7);
    });
  }

  private updateLivesDisplay(): void {
    this.livesContainer.removeAll(true);
    for (let i = 0; i < this.lives; i++) {
      const heart = this.add.arc(i * 18, 0, 6, 0, 360, false, COLORS.red, 1);
      this.livesContainer.add(heart);
    }
  }

  // =========================================================================
  // Input
  // =========================================================================

  private setupInput(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      up: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };
  }

  // =========================================================================
  // Virtual joystick
  // =========================================================================

  private setupVirtualJoystick(): void {
    const jx = 80;
    const jy = this.scale.height - 80;
    this.joystickBaseX = jx;
    this.joystickBaseY = jy;

    // Outer ring
    this.joystickOuter = this.add.arc(jx, jy, 40, 0, 360, false, COLORS.muted, 0.15).setDepth(110);
    this.add
      .arc(jx, jy, 40, 0, 360, false, 0x000000, 0)
      .setDepth(110)
      .setStrokeStyle(1, COLORS.muted, 0.3);

    // Inner knob
    this.joystickInner = this.add.arc(jx, jy, 15, 0, 360, false, COLORS.cyan, 0.7).setDepth(111);

    // Pointer events
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (ptr: Phaser.Input.Pointer) => {
      const dist = Phaser.Math.Distance.Between(ptr.x, ptr.y, jx, jy);
      if (dist < 60) {
        this.joystickActive = true;
      }
    });

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (ptr: Phaser.Input.Pointer) => {
      if (!this.joystickActive) return;
      const dx = ptr.x - this.joystickBaseX;
      const dy = ptr.y - this.joystickBaseY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const clampDist = Math.min(dist, 30);
      const angle = Math.atan2(dy, dx);
      const kx = this.joystickBaseX + Math.cos(angle) * clampDist;
      const ky = this.joystickBaseY + Math.sin(angle) * clampDist;
      this.joystickInner.setPosition(kx, ky);

      // Determine direction from angle
      if (dist > 10) {
        const deg = Phaser.Math.RadToDeg(angle);
        if (deg > -45 && deg <= 45) {
          this.pacQueuedDir = "right";
        } else if (deg > 45 && deg <= 135) {
          this.pacQueuedDir = "down";
        } else if (deg > 135 || deg <= -135) {
          this.pacQueuedDir = "left";
        } else {
          this.pacQueuedDir = "up";
        }
      }
    });

    this.input.on(Phaser.Input.Events.POINTER_UP, () => {
      this.joystickActive = false;
      this.joystickInner.setPosition(this.joystickBaseX, this.joystickBaseY);
    });
  }

  // =========================================================================
  // Overlaps (Arcade physics — used as fallback collision safety net)
  // =========================================================================

  private setupOverlaps(): void {
    // Primary collision is tile-based (checkTilePickups), but we also add
    // physics overlaps for any missed contacts between tile snaps.
    this.physics.add.overlap(this.pacmanPhysics, this.dots, (_pac, dotImg) => {
      const img = dotImg as Phaser.Physics.Arcade.Image & { dotGfx?: Phaser.GameObjects.Arc };
      if (!img.active) return;
      if (img.dotGfx) img.dotGfx.destroy();
      img.destroy();
      this.dotsRemaining--;
      this.addScore(1, img.x, img.y);
      if (this.dotsRemaining <= 0) this.levelComplete();
    });

    this.physics.add.overlap(this.pacmanPhysics, this.powerUps, (_pac, puImg) => {
      const img = puImg as Phaser.Physics.Arcade.Image;
      if (!img.active) return;
      const gfx = img.getData("gfx") as Phaser.GameObjects.Graphics | undefined;
      if (gfx) gfx.destroy();
      img.destroy();
      this.addScore(5, img.x, img.y);
      this.activateFrenzy();
    });

    this.physics.add.overlap(this.pacmanPhysics, this.portals, (_pac, portalImg) => {
      const img = portalImg as Phaser.Physics.Arcade.Image;
      this.teleportPacman(img.getData("destCol"), img.getData("destRow"));
    });
  }

  // =========================================================================
  // Utility
  // =========================================================================

  /** Convert grid column to pixel center X */
  private tileToPixelX(col: number): number {
    return this.mazeOffsetX + col * TILE + TILE / 2;
  }

  /** Convert grid row to pixel center Y */
  private tileToPixelY(row: number): number {
    return this.mazeOffsetY + row * TILE + TILE / 2;
  }
}
