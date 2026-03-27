/**
 * ShinobiTempleScene — Isometric ninja adventure teaching trading concepts.
 * 5 levels: Fibonacci, Elliott Wave, Support/Resistance, RSI, Final Boss.
 * Extends BaseGameScene for score/timer/XP integration.
 */

import * as Phaser from "phaser";
import { BaseGameScene } from "./BaseGameScene";
import { COLORS, HEX_COLORS, FONTS, createParticleBurst } from "../utils/theme";
import { EventBus } from "../EventBus";

// ---------------------------------------------------------------------------
// Isometric constants
// ---------------------------------------------------------------------------
const TILE_W = 64;
const TILE_H = 32;
const GRID_COLS = 16;
const GRID_ROWS = 12;

function cartToIso(cx: number, cy: number): { x: number; y: number } {
  return {
    x: (cx - cy) * (TILE_W / 2),
    y: (cx + cy) * (TILE_H / 2),
  };
}

function isoToCart(ix: number, iy: number): { x: number; y: number } {
  return {
    x: (ix / (TILE_W / 2) + iy / (TILE_H / 2)) / 2,
    y: (iy / (TILE_H / 2) - ix / (TILE_W / 2)) / 2,
  };
}

// isoToCart is exported for potential external use (minimap, click-to-move extensions)
export { isoToCart };

// ---------------------------------------------------------------------------
// Tile types
// ---------------------------------------------------------------------------
enum TileType {
  EMPTY = 0,
  WALL = 1,
  LIQUIDITY_TRAP = 2,   // red, slows 2 s
  ORDER_BLOCK = 3,       // cyan, 5 s speed boost
  GOLDEN_GEM = 4,        // gold, +25 XP collectible
  DEAD_ZONE = 5,         // gray, damages HP
  CHAKRA_ORB = 6,        // purple, heals 1 HP
  FIBONACCI_TOKEN = 7,   // amber, +5 XP, collect in order
  EXIT = 8,              // green, level end
  WAVE_MARKER = 9,       // teal, Elliott wave point
  BREAKOUT_POINT = 10,   // lime, S/R breakout gap
}

// ---------------------------------------------------------------------------
// Direction map — used by AI/pathfinding extensions and diagonal input mapping
// ---------------------------------------------------------------------------
export const DIRECTIONS: Record<string, { dx: number; dy: number }> = {
  up:        { dx:  0, dy: -1 },
  down:      { dx:  0, dy:  1 },
  left:      { dx: -1, dy:  0 },
  right:     { dx:  1, dy:  0 },
  upLeft:    { dx: -1, dy: -1 },
  upRight:   { dx:  1, dy: -1 },
  downLeft:  { dx: -1, dy:  1 },
  downRight: { dx:  1, dy:  1 },
};

// ---------------------------------------------------------------------------
// Level data
// ---------------------------------------------------------------------------
interface LevelConfig {
  id: number;
  name: string;
  concept: string;
  lore: string;
  map: number[][];
  timeLimit: number; // seconds
  fibTokenCount?: number;
  waveMarkerCount?: number;
}

// 0=EMPTY, 1=WALL, 2=TRAP, 3=ORDER_BLOCK, 4=GOLDEN_GEM,
// 5=DEAD_ZONE, 6=CHAKRA_ORB, 7=FIBONACCI_TOKEN, 8=EXIT,
// 9=WAVE_MARKER, 10=BREAKOUT_POINT

const LEVEL_MAPS: LevelConfig[] = [
  // -----------------------------------------------------------------------
  // Level 1 — Fibonacci Dojo
  // -----------------------------------------------------------------------
  {
    id: 1,
    name: "Fibonacci Dojo",
    concept: "Fibonacci Retracement",
    lore: "Master the sacred ratios. The ancient traders mapped price by the Golden Spiral.\nCollect the Fibonacci tokens in order: 0.236 → 0.382 → 0.500 → 0.618 → 0.786.\nThe 0.618 token holds a golden gem. Find the EXIT to advance.",
    timeLimit: 90,
    fibTokenCount: 5,
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,7,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,0,1,1,1,0,0,0,0,3,0,0,0,1],
      [1,0,0,1,0,0,0,0,0,7,0,0,0,0,0,1],
      [1,0,0,1,0,7,0,0,1,0,0,0,0,2,0,1],
      [1,0,0,0,0,0,0,1,0,0,7,0,0,0,0,1],
      [1,0,2,0,0,0,1,0,0,0,0,0,4,0,0,1],
      [1,0,0,0,0,1,0,0,0,0,0,6,0,0,0,1],
      [1,0,0,3,1,0,0,0,7,0,0,0,0,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,8,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },

  // -----------------------------------------------------------------------
  // Level 2 — Wave Garden
  // -----------------------------------------------------------------------
  {
    id: 2,
    name: "Wave Garden",
    concept: "Elliott Wave Theory",
    lore: "Markets move in waves — 5 impulse waves followed by 3 corrections.\nVisit the Wave Markers in order: Wave 1 → 2 → 3 → 4 → 5.\nWave 3 is always the longest corridor. Watch for traps between waves.",
    timeLimit: 100,
    waveMarkerCount: 5,
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,9,0,0,1,0,0,0,1,0,0,0,1,0,0,1],
      [1,0,0,0,1,0,9,0,1,0,0,0,1,0,0,1],
      [1,0,2,0,1,0,0,0,1,0,9,0,1,0,0,1],
      [1,0,0,0,0,0,2,0,0,0,0,0,0,0,9,1],
      [1,0,3,0,0,0,0,0,0,0,3,0,0,0,0,1],
      [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,1],
      [1,0,2,0,1,0,0,0,1,0,0,0,1,0,0,1],
      [1,0,0,0,1,0,2,0,1,0,0,0,1,0,6,1],
      [1,9,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,0,0,0,0,0,4,0,0,6,0,0,8,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },

  // -----------------------------------------------------------------------
  // Level 3 — Support Castle
  // -----------------------------------------------------------------------
  {
    id: 3,
    name: "Support Castle",
    concept: "Support & Resistance",
    lore: "Price respects horizontal levels. Support holds buyers; resistance holds sellers.\nFind the Breakout Point — the gap in the resistance wall — to advance.\nBeware dead zones above resistance. Order blocks near support give speed.",
    timeLimit: 90,
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,5,5,5,5,5,5,5,5,5,5,5,5,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,1,1,1,1,10,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,2,0,0,0,0,0,2,0,0,0,4,0,1],
      [1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1],
      [1,0,3,0,0,0,0,0,0,0,0,3,0,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,6,0,0,0,0,0,0,6,0,0,0,8,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },

  // -----------------------------------------------------------------------
  // Level 4 — RSI Cavern
  // -----------------------------------------------------------------------
  {
    id: 4,
    name: "RSI Cavern",
    concept: "RSI — Relative Strength Index",
    lore: "The RSI tide rises and falls on a 14-period cycle.\nOverbought (>70): top rows become dangerous dead zones.\nOversold (<30): bottom rows are safe. Time your movement with the cycle.",
    timeLimit: 110,
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,2,0,0,0,0,0,0,2,0,0,0,0,1],
      [1,0,0,0,0,3,0,0,0,3,0,0,0,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,4,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,0,0,0,6,0,0,0,0,0,0,0,0,1],
      [1,0,0,2,0,0,0,0,0,0,2,0,0,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,6,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,8,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },

  // -----------------------------------------------------------------------
  // Level 5 — Final Boss
  // -----------------------------------------------------------------------
  {
    id: 5,
    name: "Final Sanctum",
    concept: "All Concepts",
    lore: "The Final Sanctum tests all your knowledge.\nCollect Fibonacci tokens in order, visit Wave Markers, find the Breakout,\nand time the RSI tide. 90 seconds. Prove your mastery.",
    timeLimit: 90,
    fibTokenCount: 3,
    waveMarkerCount: 3,
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,7,0,0,2,0,0,1,0,0,0,0,9,0,0,1],
      [1,0,0,1,0,0,0,1,0,7,0,0,0,0,2,1],
      [1,0,1,0,0,3,0,0,0,0,0,1,0,0,0,1],
      [1,1,1,1,10,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,0,0,9,0,0,0,0,5,5,5,0,1],
      [1,0,5,0,0,0,0,0,2,0,0,0,0,0,0,1],
      [1,0,0,0,7,0,0,0,0,0,3,0,0,9,0,1],
      [1,0,0,1,0,0,0,1,0,0,0,0,0,0,0,1],
      [1,0,2,0,0,0,0,0,0,6,0,0,4,0,0,1],
      [1,0,0,0,0,0,0,0,6,0,0,0,0,0,8,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },
];

// ---------------------------------------------------------------------------
// Fibonacci token labels (in order)
// ---------------------------------------------------------------------------
const FIB_LABELS = ["0.236", "0.382", "0.500", "0.618", "0.786"];
const WAVE_LABELS = ["W1", "W2", "W3", "W4", "W5"];

// ---------------------------------------------------------------------------
// Main Scene
// ---------------------------------------------------------------------------
export class ShinobiTempleScene extends BaseGameScene {
  // ---- State ---------------------------------------------------------------
  private currentLevel = 0; // index into LEVEL_MAPS
  private playerHP = 3;
  private playerGridX = 1;
  private playerGridY = 1;
  /** Current rendered iso position — used by minimap/overlay extensions */
  private playerIsoX = 0;
  private playerIsoY = 0;

  /** Expose iso position for external overlays (minimap, debug panel) */
  get playerIsoPosition(): { x: number; y: number } {
    return { x: this.playerIsoX, y: this.playerIsoY };
  }
  private isMoving = false;
  private moveSpeed = 150; // ms per tile (normal)
  private isBoosted = false;
  private isSlowed = false;
  private boostTimer?: Phaser.Time.TimerEvent;
  private slowTimer?: Phaser.Time.TimerEvent;

  // Elliott / Fibonacci collect state
  private fibNextIndex = 0;       // which fib token to collect next (0-4)
  private waveNextIndex = 0;      // which wave marker to collect next (0-4)
  private fibCollected = 0;
  private waveCollected = 0;
  private levelCollectibles = 0;
  private levelCollectiblesTotal = 0;

  // RSI cavern state (level 4)
  private rsiPhase = 0;           // 0=normal, 1=overbought, 2=oversold
  private rsiTimer = 0;           // ms accumulator
  private RSI_CYCLE_MS = 3000;

  // ---- Graphics objects ----------------------------------------------------
  /** Holds all tile drawables (both Graphics floor tiles and Container special tiles) */
  private tileGraphics: Array<Phaser.GameObjects.Container | Phaser.GameObjects.Graphics> = [];
  private tileObjects: Map<string, Phaser.GameObjects.Container> = new Map();
  private playerContainer!: Phaser.GameObjects.Container;
  private ninjaBody!: Phaser.GameObjects.Graphics;
  private ninjaHead!: Phaser.GameObjects.Graphics;
  private ninjaSword!: Phaser.GameObjects.Graphics;
  private isoContainer!: Phaser.GameObjects.Container; // holds all iso tiles + player

  // ---- HUD -----------------------------------------------------------------
  private hpIcons: Phaser.GameObjects.Text[] = [];
  private levelText!: Phaser.GameObjects.Text;
  private collectText!: Phaser.GameObjects.Text;
  private conceptText!: Phaser.GameObjects.Text;

  // ---- Input ---------------------------------------------------------------
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key };
  private inputCooldown = false;
  private mobileButtons: Phaser.GameObjects.Container[] = [];

  // ---- Overlay/state -------------------------------------------------------
  private gamePhase: "intro" | "playing" | "levelcomplete" | "gameover" = "intro";
  private overlayContainer?: Phaser.GameObjects.Container;
  private bobTween?: Phaser.Tweens.Tween;
  private walkAccum = 0;

  // ---- Depth constants -----------------------------------------------------
  private readonly DEPTH_TILES = 0;
  private readonly DEPTH_PLAYER = 50;
  private readonly DEPTH_HUD = 100;
  private readonly DEPTH_OVERLAY = 200;

  // -------------------------------------------------------------------------
  create(): void {
    // Set timer to level time limit before calling super (super creates HUD)
    this.timeLeft = LEVEL_MAPS[this.currentLevel].timeLimit;
    super.create();

    this.setupBackground();
    this.setupInput();
    this.buildHUD();

    // Create iso container centered
    this.isoContainer = this.add.container(
      this.scale.width / 2,
      this.scale.height / 2 - 40,
    ).setDepth(this.DEPTH_TILES);

    this.buildLevel(this.currentLevel);
    this.buildNinja();
    this.buildMobilePad();

    // Show intro overlay for level 1
    this.showIntroOverlay(LEVEL_MAPS[this.currentLevel]);

    // Override score text depth so it sits above iso container
    this.scoreText.setDepth(this.DEPTH_HUD);
    this.timerText.setDepth(this.DEPTH_HUD);
  }

  // -------------------------------------------------------------------------
  update(_time: number, delta: number): void {
    if (this.gamePhase !== "playing") return;
    super.update(_time, delta);
    if (this.isPaused) return;

    this.handleInput();

    // RSI tide for level 4
    if (this.currentLevel === 3) {
      this.updateRSITide(delta);
    }

    // Ninja walk bob
    if (this.isMoving) {
      this.walkAccum += delta;
    }
  }

  // =========================================================================
  // Background
  // =========================================================================
  private setupBackground(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    // Dark background
    this.add.rectangle(w / 2, h / 2, w, h, COLORS.bg, 1).setDepth(-10);

    // Subtle grid lines
    const gfx = this.add.graphics().setDepth(-9);
    gfx.lineStyle(1, 0x1a1a2e, 0.5);
    for (let i = 0; i < w; i += 40) {
      gfx.lineBetween(i, 0, i, h);
    }
    for (let j = 0; j < h; j += 40) {
      gfx.lineBetween(0, j, w, j);
    }
  }

  // =========================================================================
  // Input
  // =========================================================================
  private setupInput(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      W: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      A: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      S: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      D: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };
  }

  private handleInput(): void {
    if (this.isMoving || this.inputCooldown) return;

    const up    = this.cursors.up.isDown    || this.wasd.W.isDown;
    const down  = this.cursors.down.isDown  || this.wasd.S.isDown;
    const left  = this.cursors.left.isDown  || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;

    let dx = 0;
    let dy = 0;
    if (up)    dy -= 1;
    if (down)  dy += 1;
    if (left)  dx -= 1;
    if (right) dx += 1;

    if (dx !== 0 || dy !== 0) {
      this.tryMove(dx, dy);
    }
  }

  // =========================================================================
  // Level Building
  // =========================================================================
  private buildLevel(levelIndex: number): void {
    // Destroy old tiles
    for (const obj of this.tileGraphics) obj.destroy();
    this.tileGraphics = [];
    this.tileObjects.clear();

    this.fibNextIndex = 0;
    this.waveNextIndex = 0;
    this.fibCollected = 0;
    this.waveCollected = 0;
    this.levelCollectibles = 0;

    const config = LEVEL_MAPS[levelIndex];
    const map = config.map;

    // Count collectibles
    let total = 0;
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const t = map[row][col];
        if (t === TileType.GOLDEN_GEM || t === TileType.FIBONACCI_TOKEN ||
            t === TileType.CHAKRA_ORB || t === TileType.ORDER_BLOCK ||
            t === TileType.WAVE_MARKER || t === TileType.BREAKOUT_POINT) {
          total++;
        }
      }
    }
    this.levelCollectiblesTotal = total;

    // Track fib/wave counters for labeling
    let fibIdx = 0;
    let waveIdx = 0;

    // Sort tiles by isometric depth (painter's algorithm)
    const sortedTiles: Array<{ col: number; row: number; type: number; isoY: number }> = [];
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const iso = cartToIso(col, row);
        sortedTiles.push({ col, row, type: map[row][col], isoY: iso.y });
      }
    }
    sortedTiles.sort((a, b) => a.isoY - b.isoY || a.col - b.col);

    for (const tile of sortedTiles) {
      const { col, row, type } = tile;
      const iso = cartToIso(col, row);

      if (type === TileType.EMPTY) {
        const gfx = this.drawFloorTile(iso.x, iso.y, 0x16213e, 0x0f3460, 0.4);
        this.isoContainer.add(gfx);
        this.tileGraphics.push(gfx);
        continue;
      }

      const container = this.add.container(iso.x, iso.y);
      this.isoContainer.add(container);
      this.tileGraphics.push(container);

      let extraLabel = "";
      if (type === TileType.FIBONACCI_TOKEN) {
        extraLabel = fibIdx < FIB_LABELS.length ? FIB_LABELS[fibIdx] : "";
        fibIdx++;
      } else if (type === TileType.WAVE_MARKER) {
        extraLabel = waveIdx < WAVE_LABELS.length ? WAVE_LABELS[waveIdx] : "";
        waveIdx++;
      }

      this.drawTile(container, type, extraLabel);
      this.tileObjects.set(`${col},${row}`, container);

      // Set depth based on isoY for painter sorting within the container
      container.setDepth(tile.isoY);
    }

    // Find player start (first empty tile near top-left)
    this.playerGridX = 1;
    this.playerGridY = 1;
    this.placePlayerAtGrid(this.playerGridX, this.playerGridY);

    // Update HUD
    this.updateLevelHUD();
    this.updateConceptHUD();
  }

  // =========================================================================
  // Tile Drawing
  // =========================================================================
  private drawFloorTile(
    x: number,
    y: number,
    fillColor: number,
    borderColor: number,
    alpha: number,
  ): Phaser.GameObjects.Graphics {
    const gfx = this.add.graphics();
    gfx.x = x;
    gfx.y = y;
    gfx.fillStyle(fillColor, alpha);
    this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
    gfx.lineStyle(1, borderColor, 0.3);
    this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
    return gfx;
  }

  private drawTile(container: Phaser.GameObjects.Container, type: TileType, label = ""): void {
    const gfx = this.add.graphics();
    container.add(gfx);

    switch (type) {
      case TileType.WALL: {
        // Dark gray filled diamond with slight height illusion
        gfx.fillStyle(0x2a2a3e, 1);
        this.fillIsoDiamond(gfx, 0, -8, TILE_W, TILE_H);
        gfx.fillStyle(0x1a1a2e, 1);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(1, 0x3a3a5e, 0.8);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        break;
      }
      case TileType.LIQUIDITY_TRAP: {
        // Red pulsing tile
        gfx.fillStyle(0xff1133, 0.3);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(2, 0xff3366, 0.8);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        // Pulse tween
        this.tweens.add({ targets: gfx, alpha: 0.5, duration: 700, yoyo: true, repeat: -1 });
        const lbl = this.add.text(0, 4, "TRAP", {
          fontFamily: FONTS.mono, fontSize: "9px", color: HEX_COLORS.red,
        }).setOrigin(0.5);
        container.add(lbl);
        break;
      }
      case TileType.ORDER_BLOCK: {
        // Cyan diamond with glow
        gfx.fillStyle(COLORS.cyan, 0.2);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(2, COLORS.cyan, 0.9);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        this.tweens.add({ targets: gfx, alpha: 0.6, duration: 900, yoyo: true, repeat: -1 });
        const lbl = this.add.text(0, 4, "OB", {
          fontFamily: FONTS.mono, fontSize: "9px", color: HEX_COLORS.cyan,
        }).setOrigin(0.5);
        container.add(lbl);
        break;
      }
      case TileType.GOLDEN_GEM: {
        gfx.fillStyle(0x16213e, 0.4);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(1, 0x334155, 0.3);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        // Star shape
        const starGfx = this.add.graphics();
        container.add(starGfx);
        starGfx.fillStyle(COLORS.amber, 1);
        // Draw star manually (5 points)
        const starPoints: Phaser.Geom.Point[] = [];
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 12 : 5;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          starPoints.push(new Phaser.Geom.Point(Math.cos(a) * r, Math.sin(a) * r));
        }
        starGfx.fillPoints(starPoints, true);
        this.tweens.add({ targets: starGfx, angle: 360, duration: 3000, repeat: -1 });
        const lbl = this.add.text(0, 14, "GEM", {
          fontFamily: FONTS.mono, fontSize: "8px", color: HEX_COLORS.amber,
        }).setOrigin(0.5);
        container.add(lbl);
        break;
      }
      case TileType.DEAD_ZONE: {
        gfx.fillStyle(0x3a3a3a, 0.5);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(1, 0x555555, 0.6);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        // X pattern
        gfx.lineStyle(2, 0x666666, 0.8);
        gfx.lineBetween(-12, -4, 12, 4);
        gfx.lineBetween(12, -4, -12, 4);
        break;
      }
      case TileType.CHAKRA_ORB: {
        gfx.fillStyle(0x16213e, 0.4);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(1, 0x334155, 0.3);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        // Purple orb
        const orbGfx = this.add.graphics();
        container.add(orbGfx);
        orbGfx.fillStyle(COLORS.purple, 0.9);
        orbGfx.fillCircle(0, 0, 9);
        orbGfx.lineStyle(1, 0xd8b4fe, 0.6);
        orbGfx.strokeCircle(0, 0, 9);
        this.tweens.add({ targets: orbGfx, scaleX: 1.2, scaleY: 1.2, duration: 600, yoyo: true, repeat: -1 });
        const lbl = this.add.text(0, 14, "HP", {
          fontFamily: FONTS.mono, fontSize: "8px", color: "#a855f7",
        }).setOrigin(0.5);
        container.add(lbl);
        break;
      }
      case TileType.FIBONACCI_TOKEN: {
        gfx.fillStyle(COLORS.amber, 0.25);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(2, COLORS.amber, 0.9);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        const lbl = this.add.text(0, 2, label || "FIB", {
          fontFamily: FONTS.mono, fontSize: "10px", color: HEX_COLORS.amber,
        }).setOrigin(0.5);
        container.add(lbl);
        this.tweens.add({ targets: gfx, alpha: 0.7, duration: 1000, yoyo: true, repeat: -1 });
        break;
      }
      case TileType.EXIT: {
        gfx.fillStyle(COLORS.green, 0.3);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(2, COLORS.green, 1);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        this.tweens.add({ targets: gfx, alpha: 0.8, duration: 500, yoyo: true, repeat: -1 });
        const lbl = this.add.text(0, 4, "EXIT", {
          fontFamily: FONTS.mono, fontSize: "10px", color: HEX_COLORS.green,
        }).setOrigin(0.5);
        container.add(lbl);
        break;
      }
      case TileType.WAVE_MARKER: {
        gfx.fillStyle(0x00ccaa, 0.2);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(2, 0x00ccaa, 0.9);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        const lbl = this.add.text(0, 2, label || "WAVE", {
          fontFamily: FONTS.mono, fontSize: "10px", color: "#00ccaa",
        }).setOrigin(0.5);
        container.add(lbl);
        this.tweens.add({ targets: gfx, alpha: 0.7, duration: 800, yoyo: true, repeat: -1 });
        break;
      }
      case TileType.BREAKOUT_POINT: {
        gfx.fillStyle(0x84cc16, 0.25);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        gfx.lineStyle(2, 0x84cc16, 1);
        this.strokeIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
        this.tweens.add({ targets: gfx, alpha: 0.8, duration: 400, yoyo: true, repeat: -1 });
        const lbl = this.add.text(0, 2, "BRK", {
          fontFamily: FONTS.mono, fontSize: "9px", color: "#84cc16",
        }).setOrigin(0.5);
        container.add(lbl);
        break;
      }
      default:
        gfx.fillStyle(0x16213e, 0.4);
        this.fillIsoDiamond(gfx, 0, 0, TILE_W, TILE_H);
    }
  }

  // =========================================================================
  // Isometric Diamond Drawing Helpers
  // =========================================================================
  private fillIsoDiamond(gfx: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number): void {
    const hw = w / 2;
    const hh = h / 2;
    // Diamond shape (4-point polygon)
    gfx.fillPoints([
      { x: cx,      y: cy - hh },
      { x: cx + hw, y: cy      },
      { x: cx,      y: cy + hh },
      { x: cx - hw, y: cy      },
    ], true);
  }

  private strokeIsoDiamond(gfx: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number): void {
    const hw = w / 2;
    const hh = h / 2;
    gfx.strokePoints([
      { x: cx,      y: cy - hh },
      { x: cx + hw, y: cy      },
      { x: cx,      y: cy + hh },
      { x: cx - hw, y: cy      },
    ], true);
  }

  // =========================================================================
  // Ninja Character (procedural)
  // =========================================================================
  private buildNinja(): void {
    this.playerContainer = this.add.container(0, 0);
    this.isoContainer.add(this.playerContainer);
    this.playerContainer.setDepth(this.DEPTH_PLAYER);

    // Body — cyan diamond
    this.ninjaBody = this.add.graphics();
    this.ninjaBody.fillStyle(COLORS.cyan, 0.85);
    this.fillIsoDiamond(this.ninjaBody, 0, 0, 22, 11);
    this.ninjaBody.lineStyle(1, 0x00ffff, 1);
    this.strokeIsoDiamond(this.ninjaBody, 0, 0, 22, 11);
    this.playerContainer.add(this.ninjaBody);

    // Head — white circle
    this.ninjaHead = this.add.graphics();
    this.ninjaHead.fillStyle(COLORS.white, 1);
    this.ninjaHead.fillCircle(0, -14, 5);
    this.ninjaHead.lineStyle(1, COLORS.cyan, 0.6);
    this.ninjaHead.strokeCircle(0, -14, 5);
    this.playerContainer.add(this.ninjaHead);

    // Sword — amber line
    this.ninjaSword = this.add.graphics();
    this.ninjaSword.lineStyle(2, COLORS.amber, 1);
    this.ninjaSword.lineBetween(6, -16, 18, -8);
    this.playerContainer.add(this.ninjaSword);

    // Walk bob tween
    this.bobTween = this.tweens.add({
      targets: this.playerContainer,
      y: this.playerContainer.y - 3,
      duration: 200,
      yoyo: true,
      repeat: -1,
      paused: true,
    });

    this.placePlayerAtGrid(this.playerGridX, this.playerGridY);
  }

  private placePlayerAtGrid(gx: number, gy: number): void {
    const iso = cartToIso(gx, gy);
    this.playerIsoX = iso.x;
    this.playerIsoY = iso.y;
    if (this.playerContainer) {
      this.playerContainer.setPosition(iso.x, iso.y - TILE_H / 2);
      this.playerContainer.setDepth(iso.y + 100);
    }
  }

  // =========================================================================
  // Movement
  // =========================================================================
  private tryMove(dx: number, dy: number): void {
    const nx = this.playerGridX + dx;
    const ny = this.playerGridY + dy;

    if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) return;

    const map = LEVEL_MAPS[this.currentLevel].map;
    const targetType = map[ny][nx] as TileType;

    if (targetType === TileType.WALL) return;

    // DEAD_ZONE causes damage
    if (targetType === TileType.DEAD_ZONE) {
      this.takeDamage();
      if (this.playerHP <= 0) return;
    }

    // Move
    this.isMoving = true;
    this.playerGridX = nx;
    this.playerGridY = ny;

    const iso = cartToIso(nx, ny);
    const destX = iso.x;
    const destY = iso.y - TILE_H / 2;
    const moveDuration = this.isBoosted ? 80 : this.isSlowed ? 300 : this.moveSpeed;

    // Start bob
    if (this.bobTween) this.bobTween.resume();

    this.tweens.add({
      targets: this.playerContainer,
      x: destX,
      y: destY,
      duration: moveDuration,
      ease: "Linear",
      onComplete: () => {
        this.isMoving = false;
        this.playerIsoX = destX;
        this.playerIsoY = destY;
        this.playerContainer.setDepth(iso.y + 100);

        // Stop bob if no more input
        if (this.bobTween) this.bobTween.pause();

        this.handleTileInteraction(nx, ny, targetType);

        // Brief input cooldown to prevent sliding
        this.inputCooldown = true;
        this.time.delayedCall(30, () => { this.inputCooldown = false; });
      },
    });
  }

  private handleTileInteraction(gx: number, gy: number, type: TileType): void {
    const levelConfig = LEVEL_MAPS[this.currentLevel];

    switch (type) {
      case TileType.LIQUIDITY_TRAP: {
        this.showFloatingLabel(gx, gy, "SLOWED!", HEX_COLORS.red);
        this.applySlowEffect();
        break;
      }
      case TileType.ORDER_BLOCK: {
        this.showFloatingLabel(gx, gy, "BOOST!", HEX_COLORS.cyan);
        this.applyBoostEffect();
        this.collectTile(gx, gy);
        this.addScore(10, ...this.gridToScreen(gx, gy));
        break;
      }
      case TileType.GOLDEN_GEM: {
        this.showFloatingLabel(gx, gy, "+25 XP", HEX_COLORS.amber);
        createParticleBurst(this, ...this.gridToScreen(gx, gy), COLORS.amber, 10);
        this.collectTile(gx, gy);
        this.addScore(25, ...this.gridToScreen(gx, gy));
        this.levelCollectibles++;
        break;
      }
      case TileType.CHAKRA_ORB: {
        if (this.playerHP < 3) {
          this.playerHP = Math.min(3, this.playerHP + 1);
          this.updateHPIcons();
          this.showFloatingLabel(gx, gy, "HEAL +1", "#a855f7");
          createParticleBurst(this, ...this.gridToScreen(gx, gy), COLORS.purple, 8);
        }
        this.collectTile(gx, gy);
        this.addScore(5, ...this.gridToScreen(gx, gy));
        this.levelCollectibles++;
        break;
      }
      case TileType.FIBONACCI_TOKEN: {
        // Determine which fib token this is
        const tokenKey = `${gx},${gy}`;
        const tokenContainer = this.tileObjects.get(tokenKey);
        if (!tokenContainer) break;
        const tokenLabel = (tokenContainer.getAt(1) as Phaser.GameObjects.Text)?.text;
        const expectedLabel = FIB_LABELS[this.fibNextIndex];
        if (tokenLabel === expectedLabel || this.fibNextIndex >= FIB_LABELS.length) {
          this.showFloatingLabel(gx, gy, `${tokenLabel} ✓`, HEX_COLORS.amber);
          createParticleBurst(this, ...this.gridToScreen(gx, gy), COLORS.amber, 8);
          this.collectTile(gx, gy);
          this.fibNextIndex++;
          this.fibCollected++;
          this.addScore(20, ...this.gridToScreen(gx, gy));
          this.levelCollectibles++;
          // Bonus for 0.618
          if (tokenLabel === "0.618") {
            this.addScore(10, ...this.gridToScreen(gx, gy));
            this.showFloatingLabel(gx, gy, "GOLDEN RATIO!", HEX_COLORS.amber);
          }
        } else {
          this.showFloatingLabel(gx, gy, `Need ${expectedLabel} first!`, HEX_COLORS.red);
          this.wrongAnswer();
        }
        break;
      }
      case TileType.WAVE_MARKER: {
        const waveKey = `${gx},${gy}`;
        const waveContainer = this.tileObjects.get(waveKey);
        if (!waveContainer) break;
        const waveLabel = (waveContainer.getAt(1) as Phaser.GameObjects.Text)?.text;
        const expectedWave = WAVE_LABELS[this.waveNextIndex];
        if (waveLabel === expectedWave || this.waveNextIndex >= WAVE_LABELS.length) {
          this.showFloatingLabel(gx, gy, `${waveLabel} ✓`, "#00ccaa");
          createParticleBurst(this, ...this.gridToScreen(gx, gy), 0x00ccaa, 8);
          this.collectTile(gx, gy);
          this.waveNextIndex++;
          this.waveCollected++;
          this.addScore(20, ...this.gridToScreen(gx, gy));
          this.levelCollectibles++;
        } else {
          this.showFloatingLabel(gx, gy, `Need ${expectedWave} first!`, HEX_COLORS.red);
          this.wrongAnswer();
        }
        break;
      }
      case TileType.BREAKOUT_POINT: {
        this.showFloatingLabel(gx, gy, "BREAKOUT!", "#84cc16");
        createParticleBurst(this, ...this.gridToScreen(gx, gy), 0x84cc16, 10);
        this.collectTile(gx, gy);
        this.addScore(30, ...this.gridToScreen(gx, gy));
        this.levelCollectibles++;
        break;
      }
      case TileType.EXIT: {
        // Check if required collectibles are done
        const requiredFib = levelConfig.fibTokenCount ?? 0;
        const requiredWave = levelConfig.waveMarkerCount ?? 0;
        const fibOK = this.fibCollected >= requiredFib;
        const waveOK = this.waveCollected >= requiredWave;

        if (fibOK && waveOK) {
          this.completeLevelAnimation(gx, gy);
        } else {
          let hint = "Collect: ";
          if (!fibOK) hint += `${requiredFib - this.fibCollected} more Fib tokens `;
          if (!waveOK) hint += `${requiredWave - this.waveCollected} more Wave markers`;
          this.showFloatingLabel(gx, gy, hint.trim(), HEX_COLORS.amber);
        }
        break;
      }
      default:
        break;
    }

    this.updateCollectHUD();
  }

  private collectTile(gx: number, gy: number): void {
    const key = `${gx},${gy}`;
    const container = this.tileObjects.get(key);
    if (container) {
      this.tweens.add({
        targets: container,
        y: container.y - 20,
        alpha: 0,
        duration: 300,
        onComplete: () => {
          container.destroy();
          this.tileObjects.delete(key);
          // Mutate map so tile becomes empty
          LEVEL_MAPS[this.currentLevel].map[gy][gx] = TileType.EMPTY;
        },
      });
    }
  }

  // =========================================================================
  // Status Effects
  // =========================================================================
  private applyBoostEffect(): void {
    this.isBoosted = true;
    this.isSlowed = false;
    if (this.slowTimer) this.slowTimer.remove();
    if (this.boostTimer) this.boostTimer.remove();
    // Ninja tint
    this.ninjaBody.setAlpha(1);
    this.boostTimer = this.time.delayedCall(5000, () => {
      this.isBoosted = false;
    });
  }

  private applySlowEffect(): void {
    this.isSlowed = true;
    this.isBoosted = false;
    if (this.boostTimer) this.boostTimer.remove();
    if (this.slowTimer) this.slowTimer.remove();
    this.slowTimer = this.time.delayedCall(2000, () => {
      this.isSlowed = false;
    });
    // Camera shake
    this.cameras.main.shake(150, 0.004);
  }

  private takeDamage(): void {
    this.playerHP = Math.max(0, this.playerHP - 1);
    this.updateHPIcons();
    this.cameras.main.shake(200, 0.008);

    // Red flash
    const flash = this.add.rectangle(
      this.scale.width / 2, this.scale.height / 2,
      this.scale.width, this.scale.height,
      COLORS.red, 0.2,
    ).setDepth(this.DEPTH_OVERLAY - 1);
    this.tweens.add({ targets: flash, alpha: 0, duration: 300, onComplete: () => flash.destroy() });

    if (this.playerHP <= 0) {
      this.time.delayedCall(500, () => this.gameOver());
    }
  }

  // =========================================================================
  // RSI Tide (Level 4)
  // =========================================================================
  private updateRSITide(delta: number): void {
    this.rsiTimer += delta;
    if (this.rsiTimer >= this.RSI_CYCLE_MS) {
      this.rsiTimer = 0;
      this.rsiPhase = (this.rsiPhase + 1) % 3;
      this.applyRSITide();
    }
  }

  private applyRSITide(): void {
    const map = LEVEL_MAPS[3].map;
    // Phase 0 = normal, Phase 1 = overbought (rows 1-3 become dead zones visually)
    // Phase 2 = oversold (rows 8-10 safe, top rows revert)
    const rsiLabel = ["RSI: 50 (Normal)", "RSI: >70 OVERBOUGHT", "RSI: <30 OVERSOLD"];
    this.showRSIIndicator(rsiLabel[this.rsiPhase], this.rsiPhase);

    // Update dead zone visuals for affected rows
    for (let col = 1; col < GRID_COLS - 1; col++) {
      if (this.rsiPhase === 1) {
        // Rows 1-2 become danger during overbought
        for (let row = 1; row <= 2; row++) {
          if (map[row][col] === TileType.EMPTY) {
            const key = `${col},${row}`;
            const existing = this.tileObjects.get(key);
            if (existing) existing.destroy();
            const iso = cartToIso(col, row);
            const container = this.add.container(iso.x, iso.y);
            this.isoContainer.add(container);
            this.drawTile(container, TileType.DEAD_ZONE);
            container.setDepth(iso.y);
            this.tileObjects.set(key, container);
            // Temporarily mark as dead zone
            LEVEL_MAPS[3].map[row][col] = TileType.DEAD_ZONE;
          }
        }
      } else {
        // Revert overbought rows
        for (let row = 1; row <= 2; row++) {
          if (map[row][col] === TileType.DEAD_ZONE) {
            const key = `${col},${row}`;
            const existing = this.tileObjects.get(key);
            if (existing) { existing.destroy(); this.tileObjects.delete(key); }
            LEVEL_MAPS[3].map[row][col] = TileType.EMPTY;
          }
        }
      }
    }
  }

  private rsiIndicatorText?: Phaser.GameObjects.Text;
  private rsiBarGfx?: Phaser.GameObjects.Graphics;

  private showRSIIndicator(label: string, phase: number): void {
    const colors = [HEX_COLORS.white, HEX_COLORS.red, HEX_COLORS.green];
    if (!this.rsiIndicatorText) {
      this.rsiIndicatorText = this.add.text(
        this.scale.width / 2, this.scale.height - 50, label,
        { fontFamily: FONTS.mono, fontSize: "14px", color: colors[phase] },
      ).setOrigin(0.5).setDepth(this.DEPTH_HUD);
      this.rsiBarGfx = this.add.graphics().setDepth(this.DEPTH_HUD);
    }
    this.rsiIndicatorText.setText(label).setColor(colors[phase]);
    this.drawRSIBar(phase);
  }

  private drawRSIBar(phase: number): void {
    if (!this.rsiBarGfx) return;
    this.rsiBarGfx.clear();
    const bx = this.scale.width / 2 - 75;
    const by = this.scale.height - 38;
    const bw = 150;
    const bh = 10;
    this.rsiBarGfx.fillStyle(0x1a1a2e, 0.8);
    this.rsiBarGfx.fillRoundedRect(bx, by, bw, bh, 4);
    const fillW = phase === 1 ? bw : phase === 2 ? bw * 0.2 : bw * 0.5;
    const fillColor = phase === 1 ? COLORS.red : phase === 2 ? COLORS.green : COLORS.cyan;
    this.rsiBarGfx.fillStyle(fillColor, 0.8);
    this.rsiBarGfx.fillRoundedRect(bx, by, fillW, bh, 4);
    // Danger zone line at 70%
    this.rsiBarGfx.lineStyle(1, COLORS.red, 0.6);
    this.rsiBarGfx.lineBetween(bx + bw * 0.7, by - 2, bx + bw * 0.7, by + bh + 2);
    // Oversold line at 30%
    this.rsiBarGfx.lineStyle(1, COLORS.green, 0.6);
    this.rsiBarGfx.lineBetween(bx + bw * 0.3, by - 2, bx + bw * 0.3, by + bh + 2);
  }

  // =========================================================================
  // Level Complete / Transitions
  // =========================================================================
  private completeLevelAnimation(gx: number, gy: number): void {
    this.gamePhase = "levelcomplete";
    createParticleBurst(this, ...this.gridToScreen(gx, gy), COLORS.green, 20);

    const stars = this.calculateStars();
    const levelScore = this.score;

    // Bonus score for stars
    if (stars === 3) this.addScore(100);
    else if (stars === 2) this.addScore(50);

    this.time.delayedCall(600, () => {
      this.showLevelCompleteScreen(stars, levelScore);
    });
  }

  private calculateStars(): number {
    const config = LEVEL_MAPS[this.currentLevel];
    const elapsed = config.timeLimit - this.timeLeft;
    if (elapsed < 30) return 3;
    if (elapsed < 60) return 2;
    return 1;
  }

  private showLevelCompleteScreen(stars: number, levelScore: number): void {
    this.overlayContainer?.destroy();
    const w = this.scale.width;
    const h = this.scale.height;

    const overlay = this.add.container(w / 2, h / 2).setDepth(this.DEPTH_OVERLAY);
    this.overlayContainer = overlay;

    // Dark bg
    const bg = this.add.rectangle(0, 0, w, h, 0x000000, 0.8);
    overlay.add(bg);

    // Panel
    const panel = this.add.graphics();
    panel.fillStyle(COLORS.cardBg, 0.95);
    panel.fillRoundedRect(-220, -160, 440, 320, 16);
    panel.lineStyle(1, COLORS.cyan, 0.4);
    panel.strokeRoundedRect(-220, -160, 440, 320, 16);
    overlay.add(panel);

    const isLast = this.currentLevel >= LEVEL_MAPS.length - 1;
    const title = this.add.text(0, -130, isLast ? "DOJO COMPLETE!" : "LEVEL COMPLETE!", {
      fontFamily: FONTS.heading, fontSize: `${FONTS.size.xl}px`, color: HEX_COLORS.cyan,
    }).setOrigin(0.5);
    overlay.add(title);

    const levelName = this.add.text(0, -90, LEVEL_MAPS[this.currentLevel].name, {
      fontFamily: FONTS.mono, fontSize: `${FONTS.size.md}px`, color: HEX_COLORS.amber,
    }).setOrigin(0.5);
    overlay.add(levelName);

    // Stars
    const starStr = "★".repeat(stars) + "☆".repeat(3 - stars);
    const starText = this.add.text(0, -50, starStr, {
      fontFamily: FONTS.heading, fontSize: `${FONTS.size.xxl}px`,
      color: stars === 3 ? HEX_COLORS.amber : stars === 2 ? HEX_COLORS.white : HEX_COLORS.muted,
    }).setOrigin(0.5);
    overlay.add(starText);
    this.tweens.add({ targets: starText, scaleX: 1.1, scaleY: 1.1, duration: 300, yoyo: true });

    const scoreText = this.add.text(0, 10, `Score: ${levelScore}`, {
      fontFamily: FONTS.mono, fontSize: `${FONTS.size.md}px`, color: HEX_COLORS.white,
    }).setOrigin(0.5);
    overlay.add(scoreText);

    const conceptText = this.add.text(0, 45, `Concept: ${LEVEL_MAPS[this.currentLevel].concept}`, {
      fontFamily: FONTS.mono, fontSize: "13px", color: HEX_COLORS.muted,
    }).setOrigin(0.5);
    overlay.add(conceptText);

    if (isLast) {
      const nextBtn = this.createCyanButton(0, 110, "Finish Dojo", () => {
        this.overlayContainer?.destroy();
        this.gameOver();
      }, 200, 48);
      nextBtn.setDepth(this.DEPTH_OVERLAY + 1);
      overlay.add(nextBtn);
    } else {
      const nextBtn = this.createCyanButton(0, 110, "Next Level →", () => {
        this.overlayContainer?.destroy();
        this.advanceLevel();
      }, 200, 48);
      nextBtn.setDepth(this.DEPTH_OVERLAY + 1);
      overlay.add(nextBtn);
    }
  }

  private advanceLevel(): void {
    this.currentLevel++;
    if (this.currentLevel >= LEVEL_MAPS.length) {
      this.gameOver();
      return;
    }

    this.gamePhase = "intro";

    // Reset per-level state but keep cumulative score
    this.playerHP = 3;
    this.isBoosted = false;
    this.isSlowed = false;
    this.rsiPhase = 0;
    this.rsiTimer = 0;
    this.fibNextIndex = 0;
    this.waveNextIndex = 0;
    this.fibCollected = 0;
    this.waveCollected = 0;
    this.levelCollectibles = 0;

    // Reset timer
    this.timeLeft = LEVEL_MAPS[this.currentLevel].timeLimit;
    this.timerText.setText(this.formatTimePublic(this.timeLeft)).setColor(HEX_COLORS.white);

    this.updateHPIcons();

    // Rebuild level
    for (const obj of this.tileGraphics) obj.destroy();
    this.tileGraphics = [];
    this.tileObjects.clear();
    this.isoContainer.removeAll(false);

    this.buildLevel(this.currentLevel);

    // Rebuild ninja
    this.buildNinja();

    // Clean up RSI indicator
    this.rsiIndicatorText?.destroy();
    this.rsiIndicatorText = undefined;
    this.rsiBarGfx?.destroy();
    this.rsiBarGfx = undefined;

    this.showIntroOverlay(LEVEL_MAPS[this.currentLevel]);
  }

  // =========================================================================
  // Intro Overlay
  // =========================================================================
  private showIntroOverlay(config: LevelConfig): void {
    this.overlayContainer?.destroy();
    this.gamePhase = "intro";

    const w = this.scale.width;
    const h = this.scale.height;

    const overlay = this.add.container(w / 2, h / 2).setDepth(this.DEPTH_OVERLAY);
    this.overlayContainer = overlay;

    // Scroll background
    const scrollBg = this.add.graphics();
    scrollBg.fillStyle(0x0a0a1e, 0.95);
    scrollBg.fillRoundedRect(-260, -200, 520, 400, 20);
    scrollBg.lineStyle(1, COLORS.amber, 0.5);
    scrollBg.strokeRoundedRect(-260, -200, 520, 400, 20);
    overlay.add(scrollBg);

    // Decorative top line
    const topLine = this.add.graphics();
    topLine.lineStyle(2, COLORS.cyan, 0.6);
    topLine.lineBetween(-220, -175, 220, -175);
    overlay.add(topLine);

    const lvlBadge = this.add.text(-230, -188, `LEVEL ${config.id}`, {
      fontFamily: FONTS.mono, fontSize: "11px", color: HEX_COLORS.muted,
    });
    overlay.add(lvlBadge);

    const title = this.add.text(0, -145, config.name, {
      fontFamily: FONTS.heading, fontSize: `${FONTS.size.xl}px`, color: HEX_COLORS.cyan,
    }).setOrigin(0.5);
    overlay.add(title);

    const concept = this.add.text(0, -105, `Concept: ${config.concept}`, {
      fontFamily: FONTS.mono, fontSize: "14px", color: HEX_COLORS.amber,
    }).setOrigin(0.5);
    overlay.add(concept);

    // Lore text (word wrap)
    const lore = this.add.text(0, -20, config.lore, {
      fontFamily: FONTS.mono,
      fontSize: "13px",
      color: HEX_COLORS.white,
      align: "center",
      wordWrap: { width: 460 },
    }).setOrigin(0.5);
    overlay.add(lore);

    // Time hint
    const timeHint = this.add.text(0, 120, `Time Limit: ${config.timeLimit}s`, {
      fontFamily: FONTS.mono, fontSize: "12px", color: HEX_COLORS.muted,
    }).setOrigin(0.5);
    overlay.add(timeHint);

    // Controls hint
    const controls = this.add.text(0, 145, "WASD / Arrow keys to move", {
      fontFamily: FONTS.mono, fontSize: "11px", color: HEX_COLORS.muted,
    }).setOrigin(0.5);
    overlay.add(controls);

    // Start button
    const startBtn = this.createCyanButton(0, 180, "Begin Training", () => {
      overlay.destroy();
      this.overlayContainer = undefined;
      this.gamePhase = "playing";
    }, 200, 48);
    startBtn.setDepth(this.DEPTH_OVERLAY + 1);
    overlay.add(startBtn);

    // Scroll entrance animation
    overlay.setAlpha(0);
    overlay.setY(h / 2 + 30);
    this.tweens.add({ targets: overlay, alpha: 1, y: h / 2, duration: 400, ease: "Back.Out" });
  }

  // =========================================================================
  // HUD
  // =========================================================================
  private buildHUD(): void {
    // HP icons
    this.hpIcons = [];
    for (let i = 0; i < 3; i++) {
      const icon = this.add.text(16 + i * 28, 50, "♥", {
        fontFamily: FONTS.heading, fontSize: "22px", color: HEX_COLORS.red,
      }).setDepth(this.DEPTH_HUD);
      this.hpIcons.push(icon);
    }

    // Level label
    this.levelText = this.add.text(16, 80, "Level 1 / 5", {
      fontFamily: FONTS.mono, fontSize: "13px", color: HEX_COLORS.muted,
    }).setDepth(this.DEPTH_HUD);

    // Collectibles
    this.collectText = this.add.text(16, 100, "", {
      fontFamily: FONTS.mono, fontSize: "12px", color: HEX_COLORS.amber,
    }).setDepth(this.DEPTH_HUD);

    // Concept label (top-center)
    this.conceptText = this.add.text(this.scale.width / 2, 16, "", {
      fontFamily: FONTS.mono, fontSize: "13px", color: HEX_COLORS.muted,
      align: "center",
    }).setOrigin(0.5, 0).setDepth(this.DEPTH_HUD);
  }

  private updateHPIcons(): void {
    for (let i = 0; i < 3; i++) {
      this.hpIcons[i]?.setColor(i < this.playerHP ? HEX_COLORS.red : "#333355");
    }
  }

  private updateLevelHUD(): void {
    this.levelText?.setText(`Level ${this.currentLevel + 1} / ${LEVEL_MAPS.length}`);
  }

  private updateCollectHUD(): void {
    const config = LEVEL_MAPS[this.currentLevel];
    const parts: string[] = [];
    if ((config.fibTokenCount ?? 0) > 0) {
      parts.push(`Fib: ${this.fibCollected}/${config.fibTokenCount}`);
    }
    if ((config.waveMarkerCount ?? 0) > 0) {
      parts.push(`Wave: ${this.waveCollected}/${config.waveMarkerCount}`);
    }
    this.collectText?.setText(parts.join("  "));
  }

  private updateConceptHUD(): void {
    const config = LEVEL_MAPS[this.currentLevel];
    this.conceptText?.setText(config.concept);
  }

  // =========================================================================
  // Mobile D-Pad
  // =========================================================================
  private buildMobilePad(): void {
    const isMobile = !this.sys.game.device.os.desktop;
    if (!isMobile) return;

    const padButtons: Array<{ label: string; dx: number; dy: number; ox: number; oy: number }> = [
      { label: "↑", dx: 0, dy: -1, ox: 0, oy: -64 },
      { label: "↓", dx: 0, dy: 1, ox: 0, oy: 64 },
      { label: "←", dx: -1, dy: 0, ox: -64, oy: 0 },
      { label: "→", dx: 1, dy: 0, ox: 64, oy: 0 },
      { label: "↖", dx: -1, dy: -1, ox: -45, oy: -45 },
      { label: "↗", dx: 1, dy: -1, ox: 45, oy: -45 },
      { label: "↙", dx: -1, dy: 1, ox: -45, oy: 45 },
      { label: "↘", dx: 1, dy: 1, ox: 45, oy: 45 },
    ];

    const cx = this.scale.width / 2;
    const cy = this.scale.height - 90;

    for (const btn of padButtons) {
      const btnContainer = this.createCyanButton(
        cx + btn.ox,
        cy + btn.oy,
        btn.label,
        () => {
          if (this.gamePhase === "playing") this.tryMove(btn.dx, btn.dy);
        },
        48, 48,
      );
      btnContainer.setDepth(this.DEPTH_HUD + 10);
      this.mobileButtons.push(btnContainer);
    }
  }

  // =========================================================================
  // Floating Label
  // =========================================================================
  private showFloatingLabel(gx: number, gy: number, text: string, color: string): void {
    const [sx, sy] = this.gridToScreen(gx, gy);
    const lbl = this.add.text(sx, sy - 20, text, {
      fontFamily: FONTS.mono, fontSize: "13px", color,
    }).setOrigin(0.5).setDepth(this.DEPTH_OVERLAY - 10);

    this.tweens.add({
      targets: lbl,
      y: sy - 60,
      alpha: 0,
      duration: 1000,
      ease: "Power2",
      onComplete: () => lbl.destroy(),
    });
  }

  // =========================================================================
  // Coordinate Helpers
  // =========================================================================
  private gridToScreen(gx: number, gy: number): [number, number] {
    const iso = cartToIso(gx, gy);
    const cx = this.isoContainer.x + iso.x;
    const cy = this.isoContainer.y + iso.y;
    return [cx, cy];
  }

  private formatTimePublic(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  // =========================================================================
  // Game Over override
  // =========================================================================
  protected override gameOver(): void {
    this.gamePhase = "gameover";
    const xp = Math.floor(this.score * 0.5 + this.correct * 10 + this.currentLevel * 50);

    EventBus.typedEmit("game-over", {
      score: this.score,
      xp,
      correct: this.correct,
      total: this.total,
    });

    EventBus.typedEmit("xp-earned", {
      amount: xp,
      source: "ShinobiTempleScene",
    });

    this.scene.pause();
  }
}
