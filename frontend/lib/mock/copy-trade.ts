export interface CopyTradeLeader {
  id: string;
  displayName: string;
  bio: string;
  avatar: string;
  totalPnlUsdt: number;
  winRate: number;
  totalTrades: number;
  avgRiskReward: number;
  maxDrawdownPct: number;
  sharpeRatio: number;
  avgHoldTimeHours: number;
  followerCount: number;
  lastTradeAt: string;
  pnlHistory: number[];
  topSymbols: string[];
  minPlan: "pro" | "premium";
}

export interface CopyTradeSubscription {
  id: string;
  leader: CopyTradeLeader;
  riskMultiplier: number;
  maxPositionUsdt: number;
  maxDrawdownPct: number;
  isActive: boolean;
  copiedTrades: number;
  totalPnl: number;
  createdAt: string;
}

export const MOCK_LEADERS: CopyTradeLeader[] = [
  {
    id: "l1",
    displayName: "CryptoWolf",
    bio: "EW+SMC swing trader. 3y experience in crypto futures.",
    avatar: "CW",
    totalPnlUsdt: 12847.32,
    winRate: 0.68,
    totalTrades: 342,
    avgRiskReward: 2.3,
    maxDrawdownPct: 8.2,
    sharpeRatio: 1.85,
    avgHoldTimeHours: 18.5,
    followerCount: 47,
    lastTradeAt: "2026-04-10T08:30:00Z",
    pnlHistory: [100, 280, 450, 320, 580, 750, 620, 890, 1100, 980, 1250, 1400],
    topSymbols: ["BTCUSDT", "ETHUSDT", "SOLUSDT"],
    minPlan: "pro",
  },
  {
    id: "l2",
    displayName: "AlphaHunter",
    bio: "Quantitative scalper. High frequency, tight SL.",
    avatar: "AH",
    totalPnlUsdt: 8234.18,
    winRate: 0.74,
    totalTrades: 1205,
    avgRiskReward: 1.5,
    maxDrawdownPct: 5.1,
    sharpeRatio: 2.12,
    avgHoldTimeHours: 2.3,
    followerCount: 89,
    lastTradeAt: "2026-04-10T11:15:00Z",
    pnlHistory: [50, 120, 200, 350, 300, 420, 510, 480, 600, 720, 810, 900],
    topSymbols: ["BTCUSDT", "ETHUSDT"],
    minPlan: "pro",
  },
  {
    id: "l3",
    displayName: "WaveRider",
    bio: "Pure Elliott Wave analysis. Patient entries, big moves.",
    avatar: "WR",
    totalPnlUsdt: 21530.45,
    winRate: 0.58,
    totalTrades: 98,
    avgRiskReward: 3.8,
    maxDrawdownPct: 14.3,
    sharpeRatio: 1.42,
    avgHoldTimeHours: 72.0,
    followerCount: 31,
    lastTradeAt: "2026-04-09T16:45:00Z",
    pnlHistory: [200, -100, 500, 800, 400, 1200, 900, 1800, 2200, 1600, 2800, 3200],
    topSymbols: ["BTCUSDT", "SOLUSDT", "AVAXUSDT"],
    minPlan: "premium",
  },
  {
    id: "l4",
    displayName: "SmartMoney_Pro",
    bio: "SMC + order flow. Institutional level analysis.",
    avatar: "SM",
    totalPnlUsdt: 6712.90,
    winRate: 0.63,
    totalTrades: 210,
    avgRiskReward: 2.1,
    maxDrawdownPct: 9.8,
    sharpeRatio: 1.55,
    avgHoldTimeHours: 8.0,
    followerCount: 56,
    lastTradeAt: "2026-04-10T09:00:00Z",
    pnlHistory: [80, 150, 90, 250, 380, 320, 470, 550, 600, 520, 680, 750],
    topSymbols: ["ETHUSDT", "BNBUSDT", "BTCUSDT"],
    minPlan: "pro",
  },
  {
    id: "l5",
    displayName: "DeltaNeutral",
    bio: "Funding rate arb + hedge strategies. Low risk, steady returns.",
    avatar: "DN",
    totalPnlUsdt: 4521.67,
    winRate: 0.82,
    totalTrades: 520,
    avgRiskReward: 1.2,
    maxDrawdownPct: 3.4,
    sharpeRatio: 2.85,
    avgHoldTimeHours: 4.0,
    followerCount: 112,
    lastTradeAt: "2026-04-10T10:30:00Z",
    pnlHistory: [30, 60, 90, 120, 150, 180, 220, 260, 300, 340, 380, 420],
    topSymbols: ["BTCUSDT", "ETHUSDT"],
    minPlan: "pro",
  },
  {
    id: "l6",
    displayName: "TrendSniper",
    bio: "Breakout trader. Catches big moves with tight stops.",
    avatar: "TS",
    totalPnlUsdt: 15280.33,
    winRate: 0.45,
    totalTrades: 178,
    avgRiskReward: 4.2,
    maxDrawdownPct: 18.5,
    sharpeRatio: 1.28,
    avgHoldTimeHours: 36.0,
    followerCount: 24,
    lastTradeAt: "2026-04-08T22:00:00Z",
    pnlHistory: [-200, 400, -100, 800, 1500, 600, 2200, 1800, 3000, 2400, 3500, 4100],
    topSymbols: ["SOLUSDT", "BTCUSDT", "DOGEUSDT"],
    minPlan: "premium",
  },
];

export const MOCK_SUBSCRIPTIONS: CopyTradeSubscription[] = [];
