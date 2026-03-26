export interface Author {
  name: string;
  avatar: string;
  bio: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: "Trading" | "Education" | "News" | "Tutorials";
  author: Author;
  date: string;
  readTime: number;
  imageGradient: string;
  imageQuery: string;
  featured: boolean;
}

const AUTHORS: Record<string, Author> = {
  drwave: { name: "Dr. Wave", avatar: "🌊", bio: "AI trading researcher specializing in Elliott Wave + SMC confluence." },
  team: { name: "u2Algo Team", avatar: "🤖", bio: "The u2Algo engineering and research team." },
  risk: { name: "RiskSentinel", avatar: "🛡️", bio: "Risk management specialist. Protecting capital since 2020." },
  algo: { name: "AlgoMaster", avatar: "🧠", bio: "Quantitative trader and strategy developer." },
};

const POSTS: BlogPost[] = [
  {
    slug: "how-to-use-rsi-for-crypto-trading",
    title: "How to Use RSI for Crypto Trading",
    excerpt: "A practical guide to the Relative Strength Index — how to identify overbought/oversold conditions, divergences, and high-probability setups in volatile crypto markets.",
    content: `## What is RSI?\n\nThe Relative Strength Index (RSI) is a momentum oscillator that measures the speed and magnitude of price changes. It oscillates between 0 and 100, with readings above 70 considered overbought and below 30 considered oversold.\n\n## How RSI Works in Crypto\n\nCrypto markets are more volatile than traditional markets, so RSI signals appear more frequently. The key is filtering false signals using confluence with other indicators.\n\n## Practical RSI Strategies\n\n**1. Oversold Bounce:** When RSI drops below 30 on the 4h chart and starts curving up, look for bullish candlestick patterns at support levels.\n\n**2. Bullish Divergence:** Price makes a lower low but RSI makes a higher low — this signals weakening bearish momentum and a potential reversal.\n\n**3. RSI + Support/Resistance:** Combine RSI signals with key S/R levels for higher probability entries. An oversold RSI at a major support level is a strong buy signal.`,
    category: "Trading",
    author: AUTHORS.drwave,
    date: "2026-03-24",
    readTime: 7,
    imageGradient: "linear-gradient(135deg, #00f0ff20, #0080ff15)",
    imageQuery: "cryptocurrency RSI trading chart dark",
    featured: true,
  },
  {
    slug: "dca-vs-grid-bot-which-strategy-wins",
    title: "DCA vs Grid Bot: Which Strategy Wins?",
    excerpt: "We backtested both strategies over 12 months on BTC, ETH, and SOL. The results might surprise you — here's the data-driven comparison.",
    content: `## The Experiment\n\nWe ran both DCA and Grid bots on identical $10,000 starting capital across three pairs: BTCUSDT, ETHUSDT, and SOLUSDT for 12 months (March 2025 - March 2026).\n\n## DCA Bot Results\n\nThe DCA bot consistently accumulated positions during dips, averaging down the entry price. Over 12 months, it delivered +38.2% returns with a maximum drawdown of just 8.3%.\n\n## Grid Bot Results\n\nThe Grid bot thrived during sideways markets but underperformed during strong trends. It delivered +29.7% returns with a maximum drawdown of 12.1%.\n\n## The Verdict\n\nDCA wins for trending markets. Grid wins for ranging markets. The best approach? Use both — DCA as your core strategy and Grid for range-bound periods. u2Algo lets you run multiple bots simultaneously.`,
    category: "Trading",
    author: AUTHORS.algo,
    date: "2026-03-22",
    readTime: 10,
    imageGradient: "linear-gradient(135deg, #00ff8820, #00f0ff15)",
    imageQuery: "trading bot strategy comparison chart",
    featured: false,
  },
  {
    slug: "elliott-wave-theory-complete-guide",
    title: "Elliott Wave Theory: Complete Guide",
    excerpt: "From basics to advanced patterns — learn how to count waves, identify impulse vs correction, and use Fibonacci extensions for precise targets.",
    content: `## Elliott Wave Basics\n\nElliott Wave Theory states that market prices move in predictable wave patterns. An impulse wave consists of 5 waves (1-2-3-4-5) in the trend direction, followed by a 3-wave correction (A-B-C).\n\n## The Rules\n\n1. Wave 2 never retraces more than 100% of Wave 1\n2. Wave 3 is never the shortest impulse wave\n3. Wave 4 never overlaps with the price territory of Wave 1\n\n## Using Fibonacci with Elliott Waves\n\nWave 3 typically extends to 161.8% of Wave 1. Wave 5 often equals Wave 1 in length. The A-B-C correction usually retraces to the 38.2% or 61.8% Fibonacci level of the entire impulse.\n\n## u2Algo's Auto-Count Feature\n\nOur AI automatically counts Elliott Waves on any timeframe, identifies the current wave position, and projects targets using Fibonacci extensions. No manual counting needed.`,
    category: "Education",
    author: AUTHORS.drwave,
    date: "2026-03-20",
    readTime: 15,
    imageGradient: "linear-gradient(135deg, #a855f720, #0080ff15)",
    imageQuery: "financial wave pattern analysis purple",
    featured: false,
  },
  {
    slug: "5-risk-management-rules-every-trader-needs",
    title: "5 Risk Management Rules Every Trader Needs",
    excerpt: "Position sizing, the 2% rule, kill switches, and more — the math behind protecting your capital while maximizing returns.",
    content: `## Rule 1: Never Risk More Than 2% Per Trade\n\nPosition Size = (Account × 0.02) / |Entry - Stop Loss|. This ensures no single trade can significantly damage your account.\n\n## Rule 2: Use a Kill Switch\n\nu2Algo's kill switch automatically stops all trading when your account drawdown exceeds 15%. This is persisted in the database — it survives restarts.\n\n## Rule 3: Risk-Reward Minimum 1:2.5\n\nOnly take trades where the potential reward is at least 2.5x the risk. This means you can be wrong 60% of the time and still be profitable.\n\n## Rule 4: Diversify Across Assets\n\nNever allocate more than 25% of your portfolio to a single asset. Spread across BTC, ETH, and altcoins.\n\n## Rule 5: Scale Out, Don't Exit All At Once\n\nClose 60% at TP1, move stop-loss to breakeven, let the remaining 40% run to TP2. This locks in profits while capturing larger moves.`,
    category: "Education",
    author: AUTHORS.risk,
    date: "2026-03-18",
    readTime: 6,
    imageGradient: "linear-gradient(135deg, #ffaa0020, #ff336615)",
    imageQuery: "risk management finance shield protection",
    featured: false,
  },
  {
    slug: "ai-trading-signals-explained",
    title: "AI Trading Signals Explained",
    excerpt: "How 5 AI agents analyze crypto markets and produce consensus signals with entry, stop-loss, and take-profit levels.",
    content: `## The Multi-Agent Approach\n\nu2Algo uses 5 specialized AI agents that independently analyze each market. When 3 or more agents agree on a direction, a consensus signal is generated.\n\n## The 5 Agents\n\n1. **AlphaScout** — Identifies order blocks and liquidity zones\n2. **ElliottAI** — Counts waves and projects extensions\n3. **SMCEngine** — Detects fair value gaps and market structure breaks\n4. **RiskSentinel** — Validates risk-reward ratios and position sizing\n5. **MomentumAI** — Analyzes RSI, MACD, and momentum divergences\n\n## How Consensus Works\n\nEach agent votes independently. A signal requires 3/5 agreement minimum. The confidence score (0-100%) reflects the strength of agreement. 5/5 consensus signals have historically achieved a 78% win rate.`,
    category: "News",
    author: AUTHORS.team,
    date: "2026-03-16",
    readTime: 5,
    imageGradient: "linear-gradient(135deg, #00f0ff20, #a855f715)",
    imageQuery: "artificial intelligence trading signals technology",
    featured: false,
  },
  {
    slug: "u2algo-vs-3commas-full-comparison-2026",
    title: "u2Algo vs 3Commas: Full Comparison 2026",
    excerpt: "Feature-by-feature comparison of u2Algo and 3Commas. Which platform is better for AI-powered trading in 2026?",
    content: `## Overview\n\nu2Algo and 3Commas are both crypto trading platforms, but they take fundamentally different approaches. 3Commas focuses on DCA and grid bots with manual configuration. u2Algo adds AI-powered signal generation, education, and multi-agent consensus.\n\n## Key Differences\n\n**AI Signals:** u2Algo has a 5-agent consensus engine. 3Commas relies on TradingView webhook signals.\n\n**Education:** u2Algo includes an interactive academy, games, and prediction arena. 3Commas has basic tutorials.\n\n**Bot Types:** Both offer DCA and Grid bots. u2Algo adds AI Strategy Bot (prompt-to-code) and Signal Bot.\n\n## Pricing\n\nu2Algo starts free. 3Commas starts at $29/month. u2Algo Pro ($29/mo) includes features that require 3Commas' $49/mo plan.\n\n## Verdict\n\nFor AI-powered trading with education, u2Algo wins. For simple DCA bot setup with TradingView integration, 3Commas is sufficient.`,
    category: "News",
    author: AUTHORS.team,
    date: "2026-03-14",
    readTime: 12,
    imageGradient: "linear-gradient(135deg, #00ff8815, #00f0ff20)",
    imageQuery: "crypto trading platform comparison technology",
    featured: false,
  },
  {
    slug: "bollinger-bands-squeeze-strategy",
    title: "Bollinger Bands Squeeze Strategy",
    excerpt: "Learn to detect low-volatility squeezes that precede explosive breakouts. Step-by-step strategy with entry, SL, and TP rules.",
    content: `## What is a Bollinger Squeeze?\n\nA Bollinger Squeeze occurs when the Bollinger Bandwidth (the distance between upper and lower bands) narrows to its lowest point in 120 periods. This signals that a big move is coming — but not the direction.\n\n## The Strategy\n\n1. **Identify the Squeeze:** Bandwidth below 20-period low\n2. **Wait for Breakout:** Price closes above upper band = long, below lower band = short\n3. **Confirm with Volume:** Breakout candle should have above-average volume\n4. **Entry:** On the close of the breakout candle\n5. **Stop Loss:** Opposite Bollinger Band\n6. **Take Profit:** 2x the Bollinger Bandwidth from entry\n\n## Results\n\nBacktested on BTCUSDT 4h over 12 months: 67% win rate, 2.1 profit factor, 1.8 Sharpe ratio.`,
    category: "Tutorials",
    author: AUTHORS.algo,
    date: "2026-03-12",
    readTime: 8,
    imageGradient: "linear-gradient(135deg, #a855f715, #ff336620)",
    imageQuery: "bollinger bands technical analysis chart",
    featured: false,
  },
  {
    slug: "how-to-backtest-your-first-strategy",
    title: "How to Backtest Your First Strategy",
    excerpt: "A beginner-friendly guide to backtesting. Set up your first test in u2Algo, interpret results, and avoid common pitfalls like look-ahead bias.",
    content: `## Why Backtest?\n\nBacktesting lets you validate a strategy against historical data before risking real money. It answers: "Would this strategy have been profitable in the past?"\n\n## Step 1: Define Your Strategy\n\nWrite clear rules: What indicator triggers entry? Where is the stop-loss? Where is take-profit? What position size?\n\n## Step 2: Set Up in u2Algo\n\nGo to /backtest, select your symbol and timeframe, describe your strategy in natural language, and let AI generate the code.\n\n## Step 3: Run and Analyze\n\nKey metrics to check:\n- **Win Rate:** Above 55% is good\n- **Profit Factor:** Above 1.5 is profitable\n- **Max Drawdown:** Below 15% is acceptable\n- **Sharpe Ratio:** Above 1.0 is decent, above 2.0 is excellent\n\n## Common Pitfalls\n\n1. **Look-ahead bias:** Using future data in calculations\n2. **Overfitting:** Strategy works on historical data but fails live\n3. **Ignoring slippage:** Real execution is never at exact prices\n\nu2Algo's backtester automatically accounts for slippage and commission.`,
    category: "Tutorials",
    author: AUTHORS.risk,
    date: "2026-03-10",
    readTime: 9,
    imageGradient: "linear-gradient(135deg, #ffaa0015, #00f0ff20)",
    imageQuery: "backtesting data analysis financial chart",
    featured: false,
  },
];

export function getAllPosts(): BlogPost[] {
  return POSTS;
}

export function getPostBySlug(slug: string): BlogPost | undefined {
  return POSTS.find(p => p.slug === slug);
}

export function getPostsByCategory(category: string): BlogPost[] {
  if (category === "All") return POSTS;
  return POSTS.filter(p => p.category === category);
}

export function getFeaturedPost(): BlogPost | undefined {
  return POSTS.find(p => p.featured);
}

export function getRelatedPosts(slug: string, limit = 3): BlogPost[] {
  const post = getPostBySlug(slug);
  if (!post) return POSTS.slice(0, limit);
  return POSTS.filter(p => p.slug !== slug && p.category === post.category).slice(0, limit);
}

export function getAllSlugs(): string[] {
  return POSTS.map(p => p.slug);
}

export const CATEGORIES = ["All", "Trading", "Education", "News", "Tutorials"] as const;
