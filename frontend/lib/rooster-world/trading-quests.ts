// ============================================================
// Trading Education Quests — Learn real trading concepts through
// interactive in-game challenges. Completing these quests earns
// u2coin and special trading-themed badges.
// ============================================================

// ============================================================
// TYPES
// ============================================================

export type TradingGameType =
  | "rsi_meditation"
  | "fibonacci_temple"
  | "bollinger_storm"
  | "elliott_path"
  | "risk_dojo";

export interface TradingQuizQuestion {
  question: string;
  options: string[];
  correct: number; // 0-based index into options
  explanation: string;
}

export interface TradingQuestRewards {
  xp: number;
  gold: number;
  u2coin: number;
  badge?: string;
  items?: string[];
}

export interface TradingQuest {
  id: string;
  title: string;
  description: string;
  npcId: string;
  zone: string;
  requiredLevel: number;
  gameType: TradingGameType;
  rounds: number;
  passThreshold: number; // minimum score (0–100) to pass and claim rewards
  rewards: TradingQuestRewards;
  questions?: TradingQuizQuestion[];
  instructions: string;
}

// ============================================================
// TRADING QUESTS (5)
// ============================================================

export const TRADING_QUESTS: TradingQuest[] = [
  // ----------------------------------------------------------
  // 1. RSI MEDITATION
  // ----------------------------------------------------------
  {
    id: "trading_rsi_meditation",
    title: "RSI Meditation",
    description:
      "Sage Ryuu teaches that every warrior has momentum — and every momentum has a limit. In the trading world this is called RSI: the Relative Strength Index. Meditate inside the Shadow Temple and learn when a market is overbought or oversold.",
    npcId: "sage_ryuu",
    zone: "shadow_temple",
    requiredLevel: 10,
    gameType: "rsi_meditation",
    rounds: 5,
    passThreshold: 60,
    rewards: {
      xp: 1200,
      gold: 600,
      u2coin: 15,
      badge: "rsi_adept",
      items: ["dark_focus_crystal"],
    },
    instructions:
      "Watch the RSI gauge fill and drain on screen. When it crosses above 70 the market is overbought — press SELL. When it falls below 30 the market is oversold — press BUY. Score points for correct calls, lose points for wrong ones. Pass 60% to claim rewards.",
  },

  // ----------------------------------------------------------
  // 2. FIBONACCI TEMPLE
  // ----------------------------------------------------------
  {
    id: "trading_fibonacci_temple",
    title: "Fibonacci Temple",
    description:
      "Elder Longwei guards the ancient Fibonacci scrolls on Dragon Peak. The golden ratio governs the geometry of nature — and, the Elder insists, the geometry of price. Identify the correct Fibonacci retracement levels to open the temple doors.",
    npcId: "elder_longwei",
    zone: "dragon_peak",
    requiredLevel: 20,
    gameType: "fibonacci_temple",
    rounds: 6,
    passThreshold: 65,
    rewards: {
      xp: 1800,
      gold: 900,
      u2coin: 25,
      badge: "golden_ratio_scholar",
      items: ["ancient_scroll_replica"],
    },
    instructions:
      "A price chart is shown with a swing high and swing low marked. Drag the Fibonacci grid and place the key retracement levels: 23.6%, 38.2%, 50%, 61.8%, and 78.6%. The closer your placement the higher your score. Six rounds — pass 65% to win.",
  },

  // ----------------------------------------------------------
  // 3. BOLLINGER STORM
  // ----------------------------------------------------------
  {
    id: "trading_bollinger_storm",
    title: "Bollinger Storm",
    description:
      "Master Kang's forge teaches that steel expands in heat and contracts in cold — just like market volatility. Survive the Bollinger Storm mini-game by reading band squeezes and expansions before they explode.",
    npcId: "master_kang",
    zone: "bamboo_forge",
    requiredLevel: 15,
    gameType: "bollinger_storm",
    rounds: 8,
    passThreshold: 55,
    rewards: {
      xp: 1500,
      gold: 750,
      u2coin: 20,
      badge: "volatility_reader",
      items: ["tempered_steel_spur"],
    },
    instructions:
      "Storm clouds on screen represent Bollinger Bands. When the bands squeeze close together (low volatility), a breakout is coming — press READY. When the candle closes outside the upper band, press SELL. When it closes outside the lower band, press BUY. Eight rounds — pass 55% to win.",
  },

  // ----------------------------------------------------------
  // 4. ELLIOTT'S PATH
  // ----------------------------------------------------------
  {
    id: "trading_elliott_path",
    title: "Elliott's Path",
    description:
      "Sensei Tanaka says every battle has a rhythm — five attacking moves and three retreating moves, like waves on a shore. This is Elliott Wave Theory. Navigate the path by correctly labeling each wave.",
    npcId: "sensei_tanaka",
    zone: "niwatori_village",
    requiredLevel: 25,
    gameType: "elliott_path",
    rounds: 5,
    passThreshold: 60,
    rewards: {
      xp: 2000,
      gold: 1000,
      u2coin: 30,
      badge: "wave_navigator",
      items: ["secret_technique_scroll"],
    },
    instructions:
      "A price chart shows numbered turning points. Drag wave labels (1, 2, 3, 4, 5 for impulse; A, B, C for correction) onto the correct peaks and troughs. Remember: Wave 3 is always the longest impulse wave, and Wave 4 cannot overlap with Wave 1's price territory. Five rounds — pass 60% to win.",
  },

  // ----------------------------------------------------------
  // 5. RISK DOJO
  // ----------------------------------------------------------
  {
    id: "trading_risk_dojo",
    title: "Risk Dojo",
    description:
      "Nurse Hana teaches that survival is the first goal of any healer — and any trader. The Risk Dojo tests your knowledge of position sizing, stop-losses, and risk-reward ratios. Answer all 5 questions correctly to master the art of not losing.",
    npcId: "nurse_hana",
    zone: "lotus_springs",
    requiredLevel: 30,
    gameType: "risk_dojo",
    rounds: 5,
    passThreshold: 80,
    rewards: {
      xp: 2500,
      gold: 1250,
      u2coin: 40,
      badge: "risk_master",
      items: ["lotus_potion_large", "spring_tonic"],
    },
    instructions:
      "Five multiple-choice questions on trading risk management. Each question has one correct answer. You must score 80% or higher (4 out of 5 correct) to pass the Risk Dojo and claim your rewards. Read each formula explanation carefully — the answers are always in the math.",
    questions: [
      {
        question:
          "Your account is 10,000 gold. You want to risk 2% per trade. Your entry is at 100 and your stop-loss is at 95. What is your maximum position size?",
        options: [
          "20 units",
          "40 units",
          "100 units",
          "200 units",
        ],
        correct: 1,
        explanation:
          "Position Size = (Account × Risk%) / |Entry - Stop-Loss| = (10,000 × 0.02) / |100 - 95| = 200 / 5 = 40 units. The 2% rule means you can lose at most 200 gold on this trade. With a 5-gold stop distance, 40 units × 5 gold = 200 gold maximum loss.",
      },
      {
        question:
          "A trade has a 60% win rate. Each win yields 150 gold profit and each loss costs 100 gold. What is the expected value per trade?",
        options: [
          "+50 gold",
          "+90 gold",
          "+50 gold is wrong — it is actually -10 gold",
          "+130 gold",
        ],
        correct: 0,
        explanation:
          "Expected Value = (Win Rate × Win Amount) - (Loss Rate × Loss Amount) = (0.60 × 150) - (0.40 × 100) = 90 - 40 = +50 gold per trade. A positive EV means the strategy is profitable over many repetitions, even though individual trades can lose.",
      },
      {
        question:
          "What does a Risk-Reward ratio of 1:2 mean, and is it generally considered acceptable?",
        options: [
          "You risk 2 to gain 1 — this is acceptable",
          "You risk 1 to gain 2 — this is acceptable",
          "You risk 1 to gain 2 — this is too aggressive",
          "You risk 2 to gain 1 — this is too conservative",
        ],
        correct: 1,
        explanation:
          "A 1:2 Risk-Reward ratio means for every 1 unit risked you aim to gain 2 units. This is the minimum generally recommended ratio for active trading. At 1:2 you only need to win 34% of trades to break even, making it forgiving even with a low win rate.",
      },
      {
        question:
          "The kill switch triggers at 15% drawdown. Your account started at 10,000 gold. At what account value does trading stop?",
        options: [
          "8,000 gold",
          "8,500 gold",
          "9,000 gold",
          "7,500 gold",
        ],
        correct: 1,
        explanation:
          "Kill Switch Level = Starting Account × (1 - Max Drawdown%) = 10,000 × (1 - 0.15) = 10,000 × 0.85 = 8,500 gold. When your account hits 8,500 all trading halts automatically to prevent catastrophic loss. This must be stored in the database — never in memory only.",
      },
      {
        question:
          "Half-Kelly formula: f = max(0, ((b×p - q) / b) / 2). With a win rate p=0.55, loss rate q=0.45, and reward-risk ratio b=2, what fraction of capital should you risk?",
        options: [
          "16.25%",
          "32.5%",
          "8.125%",
          "25%",
        ],
        correct: 0,
        explanation:
          "Full Kelly: f_full = (b×p - q) / b = (2×0.55 - 0.45) / 2 = (1.10 - 0.45) / 2 = 0.65 / 2 = 0.325 (32.5%). Half-Kelly: f = 0.325 / 2 = 0.1625 = 16.25%. Half-Kelly is used because full Kelly causes extreme volatility. At 16.25% per trade you grow capital efficiently while surviving losing streaks.",
      },
    ],
  },
];

// ============================================================
// LOOKUP HELPERS
// ============================================================

export function getTradingQuestById(id: string): TradingQuest | undefined {
  return TRADING_QUESTS.find((q) => q.id === id);
}
