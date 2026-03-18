"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { addXP, getXP, getLevelInfo, XP_TABLE } from "@/lib/game-engine";

// ==========================================
// FIBONACCI & GAME CONSTANTS
// ==========================================
const FIBONACCI = [1, 1, 2, 3, 5, 8, 13, 21];
const COLS = 16;
const ROWS = 12;

// Isometric tile dimensions
const TILE_W = 64;
const TILE_H = 32;
const TILE_DEPTH = 18;

// Tile types
const T = {
  EMPTY: 0,
  WALL: 1,
  LIQUIDITY_TRAP: 2,    // Looks passable but is a trap (red)
  PLACED_BLOCK: 3,      // Player-placed chakra block (ice bridge)
  BREAKOUT_WALL: 4,     // Can be broken with hits
  FIB_TOKEN: 5,         // Fibonacci collectible
  CHAKRA_ORB: 6,        // Gives extra blocks
  GOLDEN_GEM: 7,        // Hidden at 0.618 positions
  DEAD_ZONE: 9,         // Stop-loss zone — instant reset
  ORDER_BLOCK: 10,      // Safe rest zone (green)
} as const;

// ==========================================
// LORE SCROLLS (5 levels — Trading Themed)
// ==========================================
type LoreScroll = {
  level: number;
  title: string;
  text: string;
  concept: string;
};

const LORE_SCROLLS: LoreScroll[] = [
  {
    level: 1,
    title: "1. Scroll: Awakening (F\u2083 = 2)",
    concept: "Fibonacci Retracement",
    text: "Everything starts with 1. You and your companion... In nature and markets, the first strong reaction always bounces from the Golden Ratio (0.618). Use your chakra blocks wisely.",
  },
  {
    level: 2,
    title: "2. Scroll: Impulse Wave (F\u2085 = 5)",
    concept: "Elliott Wave Theory",
    text: "The flowers of Shinsenkyo Island have 5 petals. Just like Elliott's Impulse waves in markets. Collect the 5 checkpoints in ORDER to master the wave structure.",
  },
  {
    level: 3,
    title: "3. Scroll: The Breakout (F\u2085 = 5)",
    concept: "Support & Resistance",
    text: "A wall that seems impenetrable can be broken with persistence. When both shinobi strike together, resistance crumbles instantly. This is the power of confluence!",
  },
  {
    level: 4,
    title: "4. Scroll: Smart Money (F\u2086 = 8)",
    concept: "Order Blocks & Liquidity",
    text: "Institutional traders leave footprints — Order Blocks. These safe zones are where smart money accumulates. But beware: liquidity traps HIDE in plain sight!",
  },
  {
    level: 5,
    title: "5. Scroll: Golden Ratio Mastery (F\u2087 = 13)",
    concept: "Complete Integration",
    text: "Perfect balance! 5 forward (Yang) and 3 back (Yin) steps. Total 8. The secret of the universe and markets lies in this geometry. You have proven your mastery!",
  },
];

// ==========================================
// LEVEL DEFINITIONS (5 LEVELS)
// ==========================================
type LevelDef = {
  id: number;
  name: string;
  fibIndexWait: number;
  fibIndexBlocks: number;
  fibTokenCount: number;
  orderedTokens: boolean; // Must collect in order?
  startP1: { x: number; y: number };
  startP2: { x: number; y: number };
  chest: { x: number; y: number };
  map: number[][];
};

const LEVELS: LevelDef[] = [
  // Level 1: Fibonacci Retracement — Simple maze with Fib tokens at 0.236, 0.382, 0.618 positions
  {
    id: 1,
    name: "Awakening",
    fibIndexWait: 3,   // F[3]=2s wait
    fibIndexBlocks: 4, // F[4]=3 blocks
    fibTokenCount: 3,
    orderedTokens: false,
    startP1: { x: 1, y: 1 },
    startP2: { x: 1, y: 2 },
    chest: { x: 14, y: 5 },
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,1,0,0,5,0,0,0,1,0,0,0,1],
      [1,0,0,0,1,0,2,2,2,2,0,1,0,7,0,1],
      [1,0,0,0,1,0,2,1,1,2,0,1,0,0,0,1],
      [1,0,2,2,0,5,0,1,1,0,5,0,2,0,0,1],
      [1,0,1,1,1,1,0,0,0,0,1,1,1,0,0,1],
      [1,0,2,2,0,0,0,1,1,0,0,0,2,0,0,1],
      [1,0,0,0,1,0,2,1,1,2,0,1,0,0,0,1],
      [1,0,6,0,1,0,2,2,2,2,0,1,0,0,0,1],
      [1,0,0,0,1,0,0,0,0,0,0,1,0,0,0,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },
  // Level 2: Elliott Wave — 5 tokens MUST be collected in order (1→2→3→4→5)
  {
    id: 2,
    name: "Impulse Wave",
    fibIndexWait: 5,   // F[5]=5s
    fibIndexBlocks: 5, // F[5]=5 blocks
    fibTokenCount: 5,
    orderedTokens: true,
    startP1: { x: 2, y: 9 },
    startP2: { x: 3, y: 9 },
    chest: { x: 13, y: 2 },
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,0,2,0,1,1,0,2,0,0,0,0,1],
      [1,0,1,1,0,0,5,1,1,5,0,0,1,0,0,1],
      [1,0,1,1,0,2,0,0,0,0,2,0,1,1,0,1],
      [1,0,5,0,0,1,1,9,9,1,1,0,0,5,0,1],
      [1,2,0,1,1,1,1,0,0,1,1,1,1,0,2,1],
      [1,2,0,1,1,1,1,0,0,1,1,1,1,0,2,1],
      [1,0,0,0,0,1,1,9,9,1,1,0,0,0,0,1],
      [1,0,1,1,0,2,0,0,0,0,2,0,1,1,0,1],
      [1,0,5,0,0,2,0,1,1,0,2,0,0,0,0,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },
  // Level 3: Support & Resistance — Breakout walls (type 4)
  {
    id: 3,
    name: "The Breakout",
    fibIndexWait: 5,   // F[5]=5s
    fibIndexBlocks: 6, // F[6]=8 blocks
    fibTokenCount: 5,
    orderedTokens: false,
    startP1: { x: 1, y: 1 },
    startP2: { x: 2, y: 1 },
    chest: { x: 14, y: 10 },
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,5,4,0,0,0,5,0,0,4,5,0,0,1],
      [1,0,0,0,4,0,1,1,1,1,0,4,0,0,0,1],
      [1,5,0,0,4,0,1,9,9,1,0,4,0,0,5,1],
      [1,0,0,0,4,0,0,0,0,0,0,4,0,0,0,1],
      [1,4,4,4,1,0,6,0,0,6,0,1,4,4,4,1],
      [1,0,0,0,0,0,0,7,7,0,0,0,0,0,0,1],
      [1,0,2,2,4,0,0,0,0,0,0,4,2,2,0,1],
      [1,0,2,2,4,0,1,0,0,1,0,4,2,2,0,1],
      [1,0,0,0,4,0,1,0,0,1,0,4,0,0,0,1],
      [1,0,5,0,0,0,0,0,0,0,0,0,0,5,0,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },
  // Level 4: Order Blocks & Liquidity — OB safe zones, hidden traps
  {
    id: 4,
    name: "Smart Money",
    fibIndexWait: 6,   // F[6]=8s
    fibIndexBlocks: 5, // F[5]=5 blocks
    fibTokenCount: 5,
    orderedTokens: false,
    startP1: { x: 1, y: 1 },
    startP2: { x: 1, y: 2 },
    chest: { x: 14, y: 9 },
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,5,0,2,0,0,0,0,2,0,5,0,0,1],
      [1,0,10,10,0,0,1,1,1,1,0,0,10,10,0,1],
      [1,0,10,6,0,0,1,2,2,1,0,0,6,10,0,1],
      [1,0,0,0,1,0,0,0,0,0,0,1,0,0,0,1],
      [1,5,0,0,1,2,1,7,7,1,2,1,0,0,5,1],
      [1,0,0,0,1,0,0,0,0,0,0,1,0,0,0,1],
      [1,0,10,6,0,0,1,2,2,1,0,0,6,10,0,1],
      [1,0,10,10,0,0,1,1,1,1,0,0,10,10,0,1],
      [1,0,0,5,0,2,0,0,0,0,2,0,5,0,0,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },
  // Level 5: Golden Ratio Mastery — All mechanics combined, very tight resources
  {
    id: 5,
    name: "Golden Ratio",
    fibIndexWait: 7,   // F[7]=13s
    fibIndexBlocks: 4, // F[4]=3 blocks (very limited!)
    fibTokenCount: 8,
    orderedTokens: false,
    startP1: { x: 1, y: 5 },
    startP2: { x: 1, y: 6 },
    chest: { x: 14, y: 5 },
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,9,0,5,4,0,2,0,0,2,0,4,5,0,9,1],
      [1,0,10,0,4,0,0,5,5,0,0,4,0,10,0,1],
      [1,5,6,0,1,0,1,9,9,1,0,1,0,6,5,1],
      [1,0,0,0,0,0,0,4,4,0,0,0,0,0,0,1],
      [1,0,0,0,4,7,0,0,0,0,7,4,0,0,0,1],
      [1,0,0,0,0,0,0,4,4,0,0,0,0,0,0,1],
      [1,5,6,0,1,0,1,9,9,1,0,1,0,6,5,1],
      [1,0,10,0,4,0,0,5,5,0,0,4,0,10,0,1],
      [1,9,0,5,4,0,2,0,0,2,0,4,5,0,9,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
  },
];

// ==========================================
// TYPES
// ==========================================
type Player = {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  color: string;
  glowColor: string;
  name: string;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
};

type EngineState = {
  level: LevelDef | null;
  map: number[][];
  p1: Player;
  p2: Player;
  sharedBlocks: number;
  chest: {
    x: number;
    y: number;
    waitTime: number;
    currentWait: number;
    isOccupied: boolean;
  };
  breakoutHits: Map<string, number>; // "x,y" → hit count
  collectedTokens: number;
  collectedOrder: number[];       // for ordered token collection
  particles: Particle[];
  lastFrameTime: number;
  floatPhase: number;             // for floating animation
};

type GameState = "lobby" | "matchmaking" | "playing" | "scroll_reveal" | "game_complete";

// ==========================================
// ISOMETRIC RENDERING HELPERS
// ==========================================
function toIso(
  gx: number,
  gy: number,
  offsetX: number,
  offsetY: number
): { sx: number; sy: number } {
  const sx = (gx - gy) * (TILE_W / 2) + offsetX;
  const sy = (gx + gy) * (TILE_H / 2) + offsetY;
  return { sx, sy };
}

function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  color: string,
  borderColor?: string
) {
  ctx.beginPath();
  ctx.moveTo(sx, sy - TILE_H / 2);
  ctx.lineTo(sx + TILE_W / 2, sy);
  ctx.lineTo(sx, sy + TILE_H / 2);
  ctx.lineTo(sx - TILE_W / 2, sy);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawIsoBlock(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  height: number,
  topColor: string,
  leftColor: string,
  rightColor: string
) {
  // Left face
  ctx.beginPath();
  ctx.moveTo(sx - TILE_W / 2, sy);
  ctx.lineTo(sx, sy + TILE_H / 2);
  ctx.lineTo(sx, sy + TILE_H / 2 + height);
  ctx.lineTo(sx - TILE_W / 2, sy + height);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();

  // Right face
  ctx.beginPath();
  ctx.moveTo(sx + TILE_W / 2, sy);
  ctx.lineTo(sx, sy + TILE_H / 2);
  ctx.lineTo(sx, sy + TILE_H / 2 + height);
  ctx.lineTo(sx + TILE_W / 2, sy + height);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();

  // Top face
  drawIsoDiamond(ctx, sx, sy, topColor);
}

function drawIsoPlayer(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  color: string,
  glowColor: string,
  time: number
) {
  const bobY = Math.sin(time / 300) * 2;

  // Shadow ellipse
  ctx.beginPath();
  ctx.ellipse(sx, sy + TILE_H / 2 + 2, 10, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fill();

  // Body sphere (gradient)
  const grad = ctx.createRadialGradient(sx - 3, sy - 8 + bobY, 2, sx, sy - 4 + bobY, 14);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.3, color);
  grad.addColorStop(1, glowColor);
  ctx.beginPath();
  ctx.arc(sx, sy - 4 + bobY, 12, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Shinobi headband
  ctx.fillStyle = "#fff";
  ctx.fillRect(sx - 8, sy - 8 + bobY, 16, 3);

  // Glow effect
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 15;
  ctx.beginPath();
  ctx.arc(sx, sy - 4 + bobY, 12, 0, Math.PI * 2);
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawCollectible(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  type: number,
  time: number,
  tokenIndex?: number
) {
  const floatY = Math.sin(time / 400 + (tokenIndex || 0) * 1.5) * 4;
  const scale = 0.8 + Math.sin(time / 600) * 0.1;

  ctx.save();
  ctx.translate(sx, sy - 8 + floatY);
  ctx.scale(scale, scale);

  if (type === T.FIB_TOKEN) {
    // Blue diamond
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fillStyle = "#38bdf8";
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    // Number label
    if (tokenIndex !== undefined) {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(tokenIndex + 1), 0, 0);
    }
  } else if (type === T.CHAKRA_ORB) {
    // Purple/black orb
    const orbGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 8);
    orbGrad.addColorStop(0, "#c084fc");
    orbGrad.addColorStop(0.5, "#7c3aed");
    orbGrad.addColorStop(1, "#1e1b4b");
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = orbGrad;
    ctx.shadowColor = "#7c3aed";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (type === T.GOLDEN_GEM) {
    // Golden star
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 15;
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const innerAngle = angle + Math.PI / 5;
      const ox = Math.cos(angle) * 9;
      const oy = Math.sin(angle) * 9;
      const ix = Math.cos(innerAngle) * 4;
      const iy = Math.sin(innerAngle) * 4;
      if (i === 0) ctx.moveTo(ox, oy);
      else ctx.lineTo(ox, oy);
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fillStyle = "#fbbf24";
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

// ==========================================
// MAIN COMPONENT
// ==========================================
export default function ShinobiTemplePage() {
  const [gameState, setGameState] = useState<GameState>("lobby");
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const [scrollData, setScrollData] = useState<LoreScroll | null>(null);
  const [sessionXp, setSessionXp] = useState(0);
  const [totalXp, setTotalXp] = useState(0);
  const [hudBlocks, setHudBlocks] = useState(0);
  const [hudTokens, setHudTokens] = useState(0);
  const [hudTokensTotal, setHudTokensTotal] = useState(0);
  const [notification, setNotification] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setTotalXp(getXP());
  }, []);

  const engineRef = useRef<EngineState>({
    level: null,
    map: [],
    p1: { x: 0, y: 0, targetX: 0, targetY: 0, color: "#f97316", glowColor: "#ea580c", name: "Fire" },
    p2: { x: 0, y: 0, targetX: 0, targetY: 0, color: "#e11d48", glowColor: "#be123c", name: "Blood" },
    sharedBlocks: 0,
    chest: { x: 0, y: 0, waitTime: 0, currentWait: 0, isOccupied: false },
    breakoutHits: new Map(),
    collectedTokens: 0,
    collectedOrder: [],
    particles: [],
    lastFrameTime: 0,
    floatPhase: 0,
  });

  // Show notification temporarily
  const showNotification = useCallback((msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 2000);
  }, []);

  // Initialize level
  const initLevel = useCallback(
    (idx: number) => {
      const lvl = LEVELS[idx];
      const st = engineRef.current;
      st.level = lvl;
      st.map = lvl.map.map((row) => [...row]);

      st.p1.x = lvl.startP1.x;
      st.p1.y = lvl.startP1.y;
      st.p1.targetX = lvl.startP1.x;
      st.p1.targetY = lvl.startP1.y;

      st.p2.x = lvl.startP2.x;
      st.p2.y = lvl.startP2.y;
      st.p2.targetX = lvl.startP2.x;
      st.p2.targetY = lvl.startP2.y;

      st.sharedBlocks = FIBONACCI[lvl.fibIndexBlocks];
      st.chest = {
        x: lvl.chest.x,
        y: lvl.chest.y,
        waitTime: FIBONACCI[lvl.fibIndexWait],
        currentWait: 0,
        isOccupied: false,
      };
      st.breakoutHits = new Map();
      st.collectedTokens = 0;
      st.collectedOrder = [];
      st.particles = [];
      st.lastFrameTime = 0;

      // Count tokens in map
      let tokenCount = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (st.map[r][c] === T.FIB_TOKEN) tokenCount++;
        }
      }

      setHudBlocks(st.sharedBlocks);
      setHudTokens(0);
      setHudTokensTotal(tokenCount);
    },
    []
  );

  // Matchmaking simulation
  const handleConnect = useCallback(() => {
    setGameState("matchmaking");
    setTimeout(() => {
      initLevel(0);
      setCurrentLevelIdx(0);
      setSessionXp(0);
      setGameState("playing");
    }, 2500);
  }, [initLevel]);

  // Spawn particles helper
  const spawnParticles = useCallback(
    (cx: number, cy: number, color: string, amount = 10) => {
      const st = engineRef.current;
      for (let i = 0; i < amount; i++) {
        st.particles.push({
          x: cx,
          y: cy,
          vx: (Math.random() - 0.5) * 5,
          vy: (Math.random() - 0.5) * 5 - 2,
          life: 1,
          color,
          size: Math.random() * 4 + 2,
        });
      }
    },
    []
  );

  // ==========================================
  // CANVAS RENDER LOOP
  // ==========================================
  useEffect(() => {
    if (gameState !== "playing") return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const st = engineRef.current;
    if (!st.level) return;

    // Canvas sizing
    const W = COLS * TILE_W;
    const H = (COLS + ROWS) * (TILE_H / 2) + TILE_DEPTH + 40;
    canvas.width = W;
    canvas.height = H;

    const offsetX = W / 2;
    const offsetY = 40;

    let animId: number;

    const drawLoop = (time: number) => {
      const dt = (time - st.lastFrameTime) / 1000 || 0;
      st.lastFrameTime = time;
      st.floatPhase = time;

      // 1. Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#0c0a1a");
      bgGrad.addColorStop(0.5, "#0f172a");
      bgGrad.addColorStop(1, "#1e1b4b");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Check chest occupation
      st.chest.isOccupied = false;
      [st.p1, st.p2].forEach((p) => {
        const atChest =
          Math.abs(p.x - st.chest.x) < 0.2 &&
          Math.abs(p.y - st.chest.y) < 0.2 &&
          Math.abs(p.x - p.targetX) < 0.1 &&
          Math.abs(p.y - p.targetY) < 0.1;
        if (atChest) {
          st.chest.isOccupied = true;
        }
      });

      if (st.chest.isOccupied) {
        st.chest.currentWait += dt;
        if (st.chest.currentWait >= st.chest.waitTime) {
          // Level clear!
          const xp = XP_TABLE.shinobi_level_clear;
          // Bonus for all tokens collected
          const allCollected = st.collectedTokens >= hudTokensTotal;
          const bonusXp = allCollected ? XP_TABLE.shinobi_all_tokens_bonus : 0;
          const totalGained = xp + bonusXp;
          addXP(totalGained);
          setSessionXp((x) => x + totalGained);
          setTotalXp(getXP());

          setScrollData(LORE_SCROLLS[currentLevelIdx]);
          setGameState("scroll_reveal");
          return;
        }
      } else {
        if (st.chest.currentWait > 0) {
          // Reset — moved away from chest
          const iso = toIso(st.chest.x, st.chest.y, offsetX, offsetY);
          spawnParticles(iso.sx, iso.sy, "#ef4444", 15);
          st.chest.currentWait = 0;
        }
      }

      // 3. Lerp players
      [st.p1, st.p2].forEach((p) => {
        p.x += (p.targetX - p.x) * 12 * dt;
        p.y += (p.targetY - p.y) * 12 * dt;
      });

      // 4. Isometric rendering (back to front)
      let tokenDrawIndex = 0;
      for (let gy = 0; gy < ROWS; gy++) {
        for (let gx = 0; gx < COLS; gx++) {
          const iso = toIso(gx, gy, offsetX, offsetY);
          const val = st.map[gy][gx];

          // Floor tile
          if (val !== T.WALL) {
            drawIsoDiamond(ctx, iso.sx, iso.sy, "#1a1a2e", "#2d2d44");
          }

          // Tile-specific rendering
          if (val === T.WALL) {
            drawIsoBlock(ctx, iso.sx, iso.sy, TILE_DEPTH, "#2d1b69", "#1e1145", "#251558");
          } else if (val === T.LIQUIDITY_TRAP) {
            // Pulsing red/green trap (looks like safe path)
            const glow = Math.sin(time / 400 + gx + gy) * 0.15 + 0.25;
            drawIsoDiamond(ctx, iso.sx, iso.sy, `rgba(239, 68, 68, ${glow})`, "rgba(239, 68, 68, 0.3)");
            // Fake "safe" appearance
            ctx.fillStyle = `rgba(52, 211, 153, ${glow * 0.3})`;
            ctx.fillRect(iso.sx - 4, iso.sy - 2, 8, 4);
          } else if (val === T.PLACED_BLOCK) {
            drawIsoBlock(ctx, iso.sx, iso.sy, TILE_DEPTH * 0.6, "#38bdf8", "#0ea5e9", "#0284c7");
          } else if (val === T.BREAKOUT_WALL) {
            const hits = st.breakoutHits.get(`${gx},${gy}`) || 0;
            const alpha = 1 - hits * 0.25;
            const crack = hits > 0 ? ` (${hits}/3)` : "";
            drawIsoBlock(
              ctx,
              iso.sx,
              iso.sy,
              TILE_DEPTH * alpha,
              `rgba(234, 179, 8, ${alpha})`,
              `rgba(161, 98, 7, ${alpha})`,
              `rgba(202, 138, 4, ${alpha})`
            );
            if (hits > 0) {
              ctx.fillStyle = "#fff";
              ctx.font = "bold 10px monospace";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(crack, iso.sx, iso.sy - TILE_DEPTH * alpha);
            }
          } else if (val === T.DEAD_ZONE) {
            drawIsoDiamond(ctx, iso.sx, iso.sy, "rgba(220, 38, 38, 0.4)", "#dc2626");
            ctx.fillStyle = "#fff";
            ctx.font = "bold 14px monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("\u2620", iso.sx, iso.sy);
          } else if (val === T.ORDER_BLOCK) {
            drawIsoDiamond(ctx, iso.sx, iso.sy, "rgba(34, 197, 94, 0.2)", "rgba(34, 197, 94, 0.5)");
            // OB label
            ctx.fillStyle = "rgba(34, 197, 94, 0.6)";
            ctx.font = "bold 8px monospace";
            ctx.textAlign = "center";
            ctx.fillText("OB", iso.sx, iso.sy + 2);
          }

          // Collectibles
          if (val === T.FIB_TOKEN || val === T.CHAKRA_ORB || val === T.GOLDEN_GEM) {
            drawCollectible(ctx, iso.sx, iso.sy, val, time, val === T.FIB_TOKEN ? tokenDrawIndex++ : undefined);
          }

          // Chest
          if (gx === st.chest.x && gy === st.chest.y) {
            const chestGlow = Math.sin(time / 200) * 0.3 + 0.7;
            ctx.shadowColor = "#fbbf24";
            ctx.shadowBlur = 15 * chestGlow;
            ctx.fillStyle = "#f59e0b";
            // Small isometric box for chest
            drawIsoBlock(ctx, iso.sx, iso.sy - 2, 10, "#f59e0b", "#d97706", "#b45309");
            ctx.shadowBlur = 0;
            // Scroll emoji
            ctx.font = "16px Arial";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("\u{1F4DC}", iso.sx, iso.sy - 14);

            // Progress ring when occupied
            if (st.chest.isOccupied && st.chest.currentWait > 0) {
              const progress = st.chest.currentWait / st.chest.waitTime;
              ctx.beginPath();
              ctx.arc(iso.sx, iso.sy - 8, 20, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
              ctx.strokeStyle = "#34d399";
              ctx.lineWidth = 3;
              ctx.stroke();
              // Timer text
              ctx.fillStyle = "#34d399";
              ctx.font = "bold 11px monospace";
              ctx.fillText(
                `${(st.chest.waitTime - st.chest.currentWait).toFixed(1)}s`,
                iso.sx,
                iso.sy - 28
              );
            }
          }

          // Draw players if they're on this tile
          [st.p1, st.p2].forEach((p) => {
            const px = Math.round(p.x);
            const py = Math.round(p.y);
            if (px === gx && py === gy) {
              const pIso = toIso(p.x, p.y, offsetX, offsetY);
              drawIsoPlayer(ctx, pIso.sx, pIso.sy, p.color, p.glowColor, time);
            }
          });
        }
      }

      // 5. Particles
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const p = st.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 3 * dt; // gravity
        p.life -= dt * 2;
        if (p.life <= 0) {
          st.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // 6. Mini-map (top-right)
      const mmSize = 3;
      const mmX = W - COLS * mmSize - 16;
      const mmY = 16;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(mmX - 4, mmY - 4, COLS * mmSize + 8, ROWS * mmSize + 8);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const v = st.map[r][c];
          let mc = "#1a1a2e";
          if (v === T.WALL) mc = "#4c1d95";
          else if (v === T.LIQUIDITY_TRAP) mc = "#dc2626";
          else if (v === T.PLACED_BLOCK) mc = "#38bdf8";
          else if (v === T.BREAKOUT_WALL) mc = "#eab308";
          else if (v === T.FIB_TOKEN) mc = "#38bdf8";
          else if (v === T.CHAKRA_ORB) mc = "#7c3aed";
          else if (v === T.GOLDEN_GEM) mc = "#fbbf24";
          else if (v === T.DEAD_ZONE) mc = "#ef4444";
          else if (v === T.ORDER_BLOCK) mc = "#22c55e";
          ctx.fillStyle = mc;
          ctx.fillRect(mmX + c * mmSize, mmY + r * mmSize, mmSize, mmSize);
        }
      }
      // Player dots on minimap
      ctx.fillStyle = st.p1.color;
      ctx.fillRect(mmX + Math.round(st.p1.x) * mmSize, mmY + Math.round(st.p1.y) * mmSize, mmSize + 1, mmSize + 1);
      ctx.fillStyle = st.p2.color;
      ctx.fillRect(mmX + Math.round(st.p2.x) * mmSize, mmY + Math.round(st.p2.y) * mmSize, mmSize + 1, mmSize + 1);
      // Chest dot
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(mmX + st.chest.x * mmSize, mmY + st.chest.y * mmSize, mmSize + 1, mmSize + 1);

      animId = requestAnimationFrame(drawLoop);
    };

    animId = requestAnimationFrame(drawLoop);
    return () => cancelAnimationFrame(animId);
  }, [gameState, currentLevelIdx, spawnParticles, hudTokensTotal]);

  // ==========================================
  // KEYBOARD CONTROLS
  // ==========================================
  useEffect(() => {
    if (gameState !== "playing") return;
    const st = engineRef.current;

    const attemptMove = (player: Player, dx: number, dy: number) => {
      // Wait for lerp to finish
      if (Math.abs(player.x - player.targetX) > 0.15 || Math.abs(player.y - player.targetY) > 0.15) return;

      const nextX = player.targetX + dx;
      const nextY = player.targetY + dy;

      // Bounds
      if (nextX < 0 || nextX >= COLS || nextY < 0 || nextY >= ROWS) return;

      const cell = st.map[nextY][nextX];

      // Hard wall — can't pass
      if (cell === T.WALL) return;

      // Breakout wall — needs hits
      if (cell === T.BREAKOUT_WALL) {
        const key = `${nextX},${nextY}`;
        const hits = (st.breakoutHits.get(key) || 0) + 1;

        // Cooperation: check if both players adjacent to same wall
        const otherPlayer = player === st.p1 ? st.p2 : st.p1;
        const otherAdjacent =
          Math.abs(Math.round(otherPlayer.x) - nextX) <= 1 &&
          Math.abs(Math.round(otherPlayer.y) - nextY) <= 1;

        const requiredHits = otherAdjacent ? 1 : 3;

        if (hits >= requiredHits) {
          st.breakoutHits.delete(key);
          st.map[nextY][nextX] = T.EMPTY;
          showNotification(otherAdjacent ? "\u26A1 CONFLUENCE BREAKOUT!" : "\u{1F4A5} Wall Broken!");
          const iso = toIso(nextX, nextY, canvasRef.current!.width / 2, 40);
          spawnParticles(iso.sx, iso.sy, "#eab308", 20);
        } else {
          st.breakoutHits.set(key, hits);
          showNotification(`Hit ${hits}/3 \u{1F94A}`);
        }
        return;
      }

      // Liquidity trap
      if (cell === T.LIQUIDITY_TRAP) {
        if (st.sharedBlocks > 0) {
          st.sharedBlocks -= 1;
          st.map[nextY][nextX] = T.PLACED_BLOCK;
          setHudBlocks(st.sharedBlocks);
          const iso = toIso(nextX, nextY, canvasRef.current!.width / 2, 40);
          spawnParticles(iso.sx, iso.sy, "#38bdf8", 15);
          showNotification(`Block placed! (${st.sharedBlocks} left)`);
        } else {
          // No blocks — reset to start!
          const lvl = st.level!;
          player.targetX = player === st.p1 ? lvl.startP1.x : lvl.startP2.x;
          player.targetY = player === st.p1 ? lvl.startP1.y : lvl.startP2.y;
          const iso = toIso(player.x, player.y, canvasRef.current!.width / 2, 40);
          spawnParticles(iso.sx, iso.sy, "#e11d48", 30);
          showNotification("\u{1F480} LIQUIDATED! No blocks left!");
          return;
        }
      }

      // Dead zone — instant reset
      if (cell === T.DEAD_ZONE) {
        const lvl = st.level!;
        player.targetX = player === st.p1 ? lvl.startP1.x : lvl.startP2.x;
        player.targetY = player === st.p1 ? lvl.startP1.y : lvl.startP2.y;
        const iso = toIso(player.x, player.y, canvasRef.current!.width / 2, 40);
        spawnParticles(iso.sx, iso.sy, "#dc2626", 30);
        showNotification("\u2620\uFE0F STOP-LOSS HIT! Reset.");
        return;
      }

      // Collectibles
      if (cell === T.FIB_TOKEN) {
        if (st.level?.orderedTokens) {
          // Must collect in sequence
          const expectedIdx = st.collectedOrder.length;
          // Count which token index this is
          let tokenIdx = 0;
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              if (LEVELS[currentLevelIdx].map[r][c] === T.FIB_TOKEN) {
                if (r === nextY && c === nextX) {
                  if (tokenIdx !== expectedIdx) {
                    showNotification("\u274C Wrong order! Collect in sequence!");
                    return;
                  }
                }
                tokenIdx++;
              }
            }
          }
        }
        st.map[nextY][nextX] = T.EMPTY;
        st.collectedTokens += 1;
        st.collectedOrder.push(st.collectedTokens);
        const xp = XP_TABLE.shinobi_fibonacci_token;
        addXP(xp);
        setSessionXp((x) => x + xp);
        setTotalXp(getXP());
        setHudTokens(st.collectedTokens);
        const iso = toIso(nextX, nextY, canvasRef.current!.width / 2, 40);
        spawnParticles(iso.sx, iso.sy, "#38bdf8", 12);
        showNotification(`\u{1F537} Fib Token! +${xp} XP`);
      } else if (cell === T.CHAKRA_ORB) {
        st.map[nextY][nextX] = T.EMPTY;
        st.sharedBlocks += 2;
        setHudBlocks(st.sharedBlocks);
        const xp = XP_TABLE.shinobi_chakra_orb;
        addXP(xp);
        setSessionXp((x) => x + xp);
        setTotalXp(getXP());
        const iso = toIso(nextX, nextY, canvasRef.current!.width / 2, 40);
        spawnParticles(iso.sx, iso.sy, "#7c3aed", 15);
        showNotification(`\u{1F52E} Chakra Orb! +2 Blocks +${xp} XP`);
      } else if (cell === T.GOLDEN_GEM) {
        st.map[nextY][nextX] = T.EMPTY;
        const xp = XP_TABLE.shinobi_golden_gem;
        addXP(xp);
        setSessionXp((x) => x + xp);
        setTotalXp(getXP());
        const iso = toIso(nextX, nextY, canvasRef.current!.width / 2, 40);
        spawnParticles(iso.sx, iso.sy, "#fbbf24", 20);
        showNotification(`\u2B50 Golden Gem! +${xp} XP`);
      }

      // Move
      player.targetX = nextX;
      player.targetY = nextY;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent page scroll with arrow keys
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
      }

      // P1: WASD (isometric mapping)
      if (e.key === "w" || e.key === "W") attemptMove(st.p1, 0, -1);
      if (e.key === "s" || e.key === "S") attemptMove(st.p1, 0, 1);
      if (e.key === "a" || e.key === "A") attemptMove(st.p1, -1, 0);
      if (e.key === "d" || e.key === "D") attemptMove(st.p1, 1, 0);

      // P2: Arrow keys (isometric mapping)
      if (e.key === "ArrowUp") attemptMove(st.p2, 0, -1);
      if (e.key === "ArrowDown") attemptMove(st.p2, 0, 1);
      if (e.key === "ArrowLeft") attemptMove(st.p2, -1, 0);
      if (e.key === "ArrowRight") attemptMove(st.p2, 1, 0);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gameState, currentLevelIdx, showNotification, spawnParticles]);

  // Next level transition
  const nextLevel = useCallback(() => {
    if (currentLevelIdx + 1 < LEVELS.length) {
      const next = currentLevelIdx + 1;
      setCurrentLevelIdx(next);
      initLevel(next);
      setGameState("playing");
    } else {
      setGameState("game_complete");
    }
  }, [currentLevelIdx, initLevel]);

  const lvlInfo = getLevelInfo(totalXp);

  // ==========================================
  // UI RENDERING
  // ==========================================
  return (
    <div className="min-h-screen bg-black text-slate-100">
      <Navbar />

      <div className="flex flex-col items-center justify-center p-4 pt-6">
        {/* Back link */}
        <div className="max-w-5xl w-full mb-4">
          <Link
            href="/education/games"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Trading Games
          </Link>
        </div>

        {/* ===================== LOBBY ===================== */}
        {gameState === "lobby" && (
          <div className="w-full max-w-3xl bg-[#0d1117] border border-indigo-500/20 p-8 sm:p-10 rounded-[2rem] shadow-[0_0_80px_rgba(30,27,75,0.9)] text-center relative overflow-hidden">
            {/* Background glow orbs */}
            <div className="absolute top-[-30%] left-[-10%] w-[60%] h-[60%] bg-[radial-gradient(circle,rgba(99,102,241,0.15)_0%,transparent_70%)] pointer-events-none" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-[radial-gradient(circle,rgba(244,63,94,0.1)_0%,transparent_70%)] pointer-events-none" />
            {/* Top accent bar */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 via-indigo-500 to-rose-500" />

            <div className="relative z-10">
              {/* Icon + tagline */}
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-3xl shadow-lg shadow-indigo-500/10">
                  {"\u26E9\uFE0F"}
                </div>
              </div>
              <p className="text-indigo-400 font-bold tracking-[0.4em] text-xs uppercase mb-2">
                Isometric 3D Co-Op Puzzle
              </p>
              <h1 className="text-4xl md:text-5xl font-black mb-3 text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-rose-500 to-indigo-400">
                JIGOKU NO SHINOBI
              </h1>
              <p className="text-base text-slate-400 font-light mb-1 italic">
                &ldquo;Follow the rhythm of Fibonacci to reach the Scroll of Truth.&rdquo;
              </p>
              <p className="text-xs text-slate-600 mb-6">
                5 levels &bull; Trading concepts &bull; Skill-based co-op puzzles
              </p>

              {/* Player XP badge */}
              <div className="inline-flex items-center gap-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-2 mb-8">
                <div className="w-6 h-6 rounded-md bg-amber-500/20 flex items-center justify-center">
                  <span className="text-xs">{"\u26A1"}</span>
                </div>
                <span className="text-sm font-bold text-amber-300">
                  Lv.{lvlInfo.level} — {lvlInfo.title}
                </span>
                <span className="text-xs text-slate-500 border-l border-slate-700 pl-2.5">{totalXp.toLocaleString()} XP</span>
              </div>

              {/* Controls */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 text-left">
                <div className="bg-[#161b22]/80 p-5 rounded-2xl border border-orange-500/20 hover:border-orange-500/40 transition-colors">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-base">
                      {"\u{1F525}"}
                    </div>
                    <h4 className="text-orange-400 font-bold">Player 1 — Fire</h4>
                  </div>
                  <p className="text-sm text-slate-400 mb-1">
                    Move: <span className="bg-slate-800 border border-slate-600 px-2 py-0.5 rounded text-white font-mono text-xs">W A S D</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-2">
                    Use chakra blocks to bridge liquidity traps safely.
                  </p>
                </div>
                <div className="bg-[#161b22]/80 p-5 rounded-2xl border border-rose-500/20 hover:border-rose-500/40 transition-colors">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-base">
                      {"\u{1FA78}"}
                    </div>
                    <h4 className="text-rose-400 font-bold">Player 2 — Blood</h4>
                  </div>
                  <p className="text-sm text-slate-400 mb-1">
                    Move: <span className="bg-slate-800 border border-slate-600 px-2 py-0.5 rounded text-white font-mono text-xs">Arrow Keys</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-2">
                    Sync with your partner to break resistance walls together.
                  </p>
                </div>
              </div>

              {/* Level concept cards */}
              <div className="grid grid-cols-5 gap-2 mb-8">
                {[
                  { name: "Fibonacci", icon: "\u{1F300}" },
                  { name: "Elliott", icon: "\u{1F4C8}" },
                  { name: "S/R", icon: "\u{1F9F1}" },
                  { name: "Order Blocks", icon: "\u{1F4A0}" },
                  { name: "Golden Ratio", icon: "\u2B50" },
                ].map((c, i) => (
                  <div
                    key={c.name}
                    className="bg-[#161b22]/60 border border-slate-700/40 hover:border-indigo-500/30 rounded-xl p-2 text-center transition-colors"
                  >
                    <p className="text-base mb-0.5">{c.icon}</p>
                    <p className="text-[9px] text-slate-600">Lv.{i + 1}</p>
                    <p className="text-[10px] font-bold text-indigo-300 leading-tight">{c.name}</p>
                  </div>
                ))}
              </div>

              <button
                onClick={handleConnect}
                className="relative overflow-hidden group px-12 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-2xl font-black text-lg tracking-wider transition-all active:scale-95 shadow-lg shadow-indigo-500/20"
              >
                <span className="relative z-10">ENTER THE TEMPLE {"\u26E9\uFE0F"}</span>
                <div className="absolute inset-0 h-full w-full scale-0 rounded-2xl transition-all duration-300 ease-out group-hover:scale-100 group-hover:bg-white/5" />
              </button>
              <p className="mt-3 text-xs text-slate-600">Local Co-Op &bull; 2 Players &bull; 1 Keyboard</p>
            </div>
          </div>
        )}

        {/* ===================== MATCHMAKING ===================== */}
        {gameState === "matchmaking" && (
          <div className="flex flex-col items-center justify-center space-y-5 py-24">
            <div className="relative">
              <div className="w-16 h-16 border-4 border-indigo-500/20 rounded-full" />
              <div className="absolute inset-0 w-16 h-16 border-4 border-indigo-400 border-t-transparent rounded-full animate-spin" />
            </div>
            <h2 className="text-xl font-bold text-indigo-300">Constructing Temple Geometry...</h2>
            <p className="text-sm text-slate-600">Weaving chakra networks. Fibonacci spirals aligning...</p>
          </div>
        )}

        {/* ===================== PLAYING ===================== */}
        {gameState === "playing" && (
          <div className="w-full max-w-5xl flex flex-col gap-4">
            {/* HUD */}
            <div className="flex flex-wrap justify-between items-center gap-3 bg-[#0d1117]/95 backdrop-blur-sm px-4 sm:px-6 py-3 rounded-2xl border border-indigo-500/15 shadow-xl">
              <div className="flex items-center gap-4 sm:gap-6">
                {/* Level */}
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                    <span className="text-xs font-black text-indigo-300">{currentLevelIdx + 1}</span>
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest">Level</p>
                    <p className="text-sm font-bold text-indigo-300">
                      {LEVELS[currentLevelIdx].name}
                    </p>
                  </div>
                </div>
                <div className="h-8 w-px bg-slate-800" />
                {/* Chakra Blocks */}
                <div>
                  <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest mb-1">
                    Chakra Blocks
                  </p>
                  <div className="flex gap-1">
                    {[...Array(FIBONACCI[LEVELS[currentLevelIdx].fibIndexBlocks])].map((_, i) => (
                      <div
                        key={i}
                        className={`w-4 h-4 rounded-sm transition-all ${
                          i < hudBlocks
                            ? "bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.8)]"
                            : "bg-slate-800 border border-slate-700"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="h-8 w-px bg-slate-800" />
                {/* Tokens */}
                <div>
                  <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest">Tokens</p>
                  <div className="flex items-center gap-1.5">
                    <span className="text-base font-bold text-cyan-400 tabular-nums">{hudTokens}</span>
                    <span className="text-slate-600 text-sm">/</span>
                    <span className="text-sm text-slate-400 tabular-nums">{hudTokensTotal}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 sm:gap-6">
                <div className="text-right">
                  <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest">Chest Wait</p>
                  <p className="text-sm font-black text-emerald-400">
                    {FIBONACCI[LEVELS[currentLevelIdx].fibIndexWait]}s
                    <span className="text-[9px] text-slate-600 font-normal ml-1">
                      F{LEVELS[currentLevelIdx].fibIndexWait}
                    </span>
                  </p>
                </div>
                <div className="h-8 w-px bg-slate-800" />
                <div className="text-right">
                  <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest">Session XP</p>
                  <p className="text-sm font-bold text-amber-400">+{sessionXp}</p>
                </div>
              </div>
            </div>

            {/* Canvas */}
            <div className="relative bg-slate-950 rounded-3xl shadow-[0_0_40px_rgba(0,0,0,1)] overflow-hidden border-2 border-slate-800 flex justify-center items-center">
              <canvas ref={canvasRef} className="block" />

              {/* Notification banner */}
              {notification && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur-sm px-6 py-2 rounded-full border border-slate-600 pointer-events-none z-10 animate-[fadeInOut_2s_ease-out]">
                  <p className="text-sm font-bold text-white">{notification}</p>
                </div>
              )}

              {/* Control hint */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/50 backdrop-blur-sm px-4 py-1.5 rounded-full border border-slate-700/50 pointer-events-none">
                <p className="text-xs text-slate-400">
                  <span className="text-orange-400 font-bold">P1 WASD</span>
                  {" \u2022 "}
                  <span className="text-[#ff3366] font-bold">P2 Arrows</span>
                  {" \u2022 Stand on "}{"\u{1F4DC}"}{" for "}
                  {FIBONACCI[LEVELS[currentLevelIdx].fibIndexWait]}s still
                </p>
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-2 justify-center">
              {[
                { icon: "\u{1F7E6}", label: "Fib Token", color: "text-cyan-400" },
                { icon: "\u{1F52E}", label: "Chakra Orb", color: "text-violet-400" },
                { icon: "\u2B50", label: "Golden Gem", color: "text-amber-400" },
                { icon: "\u{1F7E5}", label: "Liquidity Trap", color: "text-rose-400" },
                { icon: "\u{1F7E8}", label: "Breakout Wall", color: "text-yellow-400" },
                { icon: "\u2620\uFE0F", label: "Dead Zone", color: "text-red-500" },
                { icon: "\u{1F7E9}", label: "Order Block", color: "text-emerald-400" },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-1 bg-[#161b22]/60 border border-slate-800 rounded-lg px-2 py-1">
                  <span className="text-xs">{item.icon}</span>
                  <span className={`text-[10px] font-medium ${item.color}`}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===================== SCROLL REVEAL ===================== */}
        {gameState === "scroll_reveal" && scrollData && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center z-50 p-6 text-center animate-[fadeIn_0.8s_ease-out]">
            <div className="max-w-lg w-full bg-[#0d0e1a] border border-violet-500/30 p-0 rounded-2xl shadow-[0_0_80px_rgba(139,92,246,0.3)] relative overflow-hidden">
              {/* Scroll accent bars */}
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-600 via-yellow-300 to-amber-600" />
              <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-amber-600 via-yellow-300 to-amber-600" />
              {/* Corner glows */}
              <div className="absolute top-0 left-0 w-32 h-32 bg-violet-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="absolute bottom-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />

              <div className="p-8 relative z-10">
                {/* Icon */}
                <div className="flex justify-center mb-4">
                  <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-3xl">
                    {"\u{1F4DC}"}
                  </div>
                </div>

                {/* Concept badge */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-bold mb-3">
                  <span>{"\u{1F4A1}"}</span>
                  {scrollData.concept}
                </div>

                <h2 className="text-2xl font-black text-amber-300 mb-4 tracking-wide">
                  {scrollData.title}
                </h2>
                <div className="border-t border-b border-violet-900/40 py-5 mb-5">
                  <p className="text-sm text-slate-300 leading-relaxed italic">
                    &ldquo;{scrollData.text}&rdquo;
                  </p>
                </div>

                {/* XP summary */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-0.5">Session XP</p>
                    <p className="text-xl font-bold text-amber-300">+{sessionXp}</p>
                  </div>
                  <div className="bg-slate-800/40 border border-slate-700/40 rounded-xl p-3">
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-0.5">Total</p>
                    <p className="text-xl font-bold text-slate-200">{totalXp.toLocaleString()} XP</p>
                  </div>
                </div>

                <button
                  onClick={nextLevel}
                  className="w-full px-8 py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-black text-base rounded-xl transition-all active:scale-95 shadow-lg shadow-amber-500/20"
                >
                  {currentLevelIdx + 1 < LEVELS.length
                    ? `DESCEND TO FLOOR ${currentLevelIdx + 2} \u2B07\uFE0F`
                    : "MASTERY PROVEN \u26E9\uFE0F"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================== GAME COMPLETE ===================== */}
        {gameState === "game_complete" && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center z-50 p-6 text-center animate-[fadeIn_0.8s_ease-out]">
            <div className="max-w-lg w-full bg-[#0d1117] border border-amber-500/30 rounded-3xl shadow-[0_0_100px_rgba(251,191,36,0.25)] overflow-hidden relative">
              {/* Top accent */}
              <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-yellow-300 to-orange-500" />
              {/* Background glow */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(251,191,36,0.06)_0%,transparent_60%)] pointer-events-none" />

              <div className="p-8 relative z-10">
                {/* Trophy icon */}
                <div className="flex justify-center mb-4">
                  <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-4xl shadow-lg shadow-amber-500/10">
                    {"\u{1F3C6}"}
                  </div>
                </div>

                <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 mb-3">
                  TEMPLE MASTERED!
                </h2>
                <p className="text-sm text-slate-400 mb-6 max-w-xs mx-auto">
                  You conquered all 5 floors of the Fibonacci Temple and mastered the ancient trading arts.
                </p>

                {/* Stats grid */}
                <div className="grid grid-cols-3 gap-3 mb-6">
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Session XP</p>
                    <p className="text-2xl font-bold text-amber-300">+{sessionXp}</p>
                  </div>
                  <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-3">
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Total XP</p>
                    <p className="text-2xl font-bold text-cyan-300">{totalXp.toLocaleString()}</p>
                  </div>
                  <div className="bg-slate-800/60 border border-slate-700/40 rounded-xl p-3">
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Level</p>
                    <p className="text-2xl font-bold text-white">Lv.{lvlInfo.level}</p>
                  </div>
                </div>

                {/* Concept mastery list */}
                <div className="text-left bg-[#161b22]/40 border border-slate-800 rounded-xl p-4 mb-6">
                  <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">Concepts Mastered</p>
                  <div className="space-y-1.5">
                    {["Fibonacci Retracement", "Elliott Wave Theory", "Support & Resistance", "Order Blocks & Liquidity", "Golden Ratio Integration"].map((c, i) => (
                      <div key={c} className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
                          <span className="text-[9px] text-emerald-400">✓</span>
                        </div>
                        <span className="text-xs text-slate-300">Lv.{i+1} — {c}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setCurrentLevelIdx(0);
                      initLevel(0);
                      setSessionXp(0);
                      setGameState("playing");
                    }}
                    className="flex-1 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-xl font-bold text-white transition-colors text-sm"
                  >
                    Play Again
                  </button>
                  <Link
                    href="/education/games"
                    className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl font-bold text-white text-center transition-colors text-sm"
                  >
                    Back to Games
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Custom CSS animations */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes fadeInOut { 0% { opacity: 0; transform: translateX(-50%) translateY(-10px); } 20% { opacity: 1; transform: translateX(-50%) translateY(0); } 80% { opacity: 1; } 100% { opacity: 0; } }
      `,
        }}
      />
    </div>
  );
}
