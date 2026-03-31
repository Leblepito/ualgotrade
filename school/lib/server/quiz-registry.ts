/**
 * Server-side quiz question registry.
 * correctIndex is NEVER sent to the client.
 * All validation happens server-side via the /api/quiz/[moduleId] endpoint.
 */

export type ServerQuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  type?: "multiple-choice" | "true-false";
  xpValue?: number;
};

/** Client-safe question — correctIndex stripped */
export type ClientQuizQuestion = {
  question: string;
  options: string[];
  type?: "multiple-choice" | "true-false";
  xpValue?: number;
};

export function stripAnswers(questions: ServerQuizQuestion[]): ClientQuizQuestion[] {
  return questions.map(({ question, options, type, xpValue }) => ({
    question,
    options,
    ...(type ? { type } : {}),
    ...(xpValue ? { xpValue } : {}),
  }));
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const MACD_MASTERY: ServerQuizQuestion[] = [
  { question: "What does the MACD line represent?", options: ["EMA(12) minus EMA(26)", "SMA(12) minus SMA(26)", "RSI of price", "Bollinger Band width"], correctIndex: 0, explanation: "MACD line = EMA(12) - EMA(26). It uses Exponential Moving Averages, not Simple." },
  { question: "The signal line is calculated as:", options: ["SMA(9) of price", "EMA(9) of the MACD line", "EMA(26) of price", "Median of MACD"], correctIndex: 1, explanation: "Signal line = 9-period EMA of the MACD line itself, not of price." },
  { question: "MACD histogram shows:", options: ["Volume", "MACD line minus Signal line", "Price minus EMA(26)", "RSI value"], correctIndex: 1, explanation: "Histogram = MACD line - Signal line. It visualises the gap between them." },
  { question: "A bullish crossover occurs when:", options: ["MACD crosses below signal", "Signal crosses above MACD", "MACD crosses above signal", "Price crosses above EMA(26)"], correctIndex: 2, explanation: "Bullish crossover = MACD line crosses ABOVE the signal line, indicating upward momentum." },
  { question: "Regular bearish divergence means:", options: ["Price higher high + MACD higher high", "Price lower low + MACD higher low", "Price higher high + MACD lower high", "Price lower high + MACD lower high"], correctIndex: 2, explanation: "Regular bearish divergence: price makes a Higher High but MACD makes a Lower High — momentum is weakening." },
  { question: "Hidden bullish divergence indicates:", options: ["Trend reversal down", "Trend continuation up", "Range-bound market", "Volume spike"], correctIndex: 1, explanation: "Hidden divergence signals trend continuation. Hidden bullish = price Higher Low + MACD Lower Low." },
  { question: "Which crossover is typically a STRONGER buy signal?", options: ["MACD crossing above signal while both above zero", "MACD crossing above signal while both below zero", "Signal crossing above zero", "Histogram turning positive"], correctIndex: 1, explanation: "Crossover below zero catches the momentum shift earlier — the move from negative to positive territory often produces stronger moves." },
  { question: "MACD + RSI combo: best buy setup is:", options: ["RSI > 70 + MACD bullish cross", "RSI < 30 + MACD bearish cross", "RSI < 30 + MACD bullish cross", "RSI = 50 + MACD at zero"], correctIndex: 2, explanation: "RSI < 30 (oversold) + MACD bullish crossover = double confirmation of reversal." },
  { question: "Bollinger Band squeeze + MACD crossover suggests:", options: ["Market will stay range-bound", "Potential breakout", "False signal", "Need more indicators"], correctIndex: 1, explanation: "BB squeeze = low volatility compression. When volatility contracts, a breakout follows. MACD crossover confirms the direction." },
  { question: "Why might a MACD crossover be a false signal?", options: ["Market is strongly trending", "Volume is very high", "Market is ranging/choppy", "RSI confirms the signal"], correctIndex: 2, explanation: "In ranging/choppy markets, MACD oscillates around the signal line causing frequent false crossovers." },
];

const ADVANCED_STRATEGIES: ServerQuizQuestion[] = [
  { question: "ADX reading is 15. Which strategy is more appropriate?", options: ["Trend following with breakout entry", "Mean reversion with RSI extremes", "High-leverage momentum trading", "Elliott Wave impulse trading"], correctIndex: 1, explanation: "ADX < 20 means no strong trend. Mean reversion works best in range-bound (non-trending) markets." },
  { question: "RSI is 28, price touches lower Bollinger Band, MACD shows bullish crossover. This is:", options: ["A single indicator signal", "Triple confluence — high probability long", "A sell signal", "Meaningless without volume"], correctIndex: 1, explanation: "Three independent signals agreeing = high-probability setup." },
  { question: "Price breaks above resistance with 0.5x average volume. What is likely?", options: ["Strong breakout, enter immediately", "Likely a false breakout (fakeout)", "Volume does not matter for breakouts", "Sell signal"], correctIndex: 1, explanation: "Valid breakouts need above-average volume. Low volume = weak conviction = likely fakeout." },
  { question: "Why should you not use RSI and Stochastic together for confluence?", options: ["They are both momentum oscillators — not independent signals", "Stochastic is always wrong", "RSI is more accurate", "They cancel each other out mathematically"], correctIndex: 0, explanation: "RSI and Stochastic both measure momentum — they are redundant, not independent." },
  { question: "You are long BTC with $20,000 unrealized profit before FOMC. Best hedge approach:", options: ["Close the entire position", "Open a short at 25–50% of position size", "Add more to the long position", "Do nothing — hedging is always wrong"], correctIndex: 1, explanation: "Partial hedge preserves upside while protecting against downside risk during high-volatility events." },
  { question: "After a breakout, the conservative entry is:", options: ["Buy immediately on the breakout candle", "Wait for price to retest the broken level as support", "Buy on the next candle regardless of price", "Wait for a new all-time high"], correctIndex: 1, explanation: "Retest entries have better risk:reward because the SL is tighter." },
  { question: "A trend follower typically has:", options: ["High win rate with small winners", "Low win rate (35–45%) with large winners", "Exactly 50/50 win rate", "100% win rate in trending markets"], correctIndex: 1, explanation: "Trend following systems typically win 35–45% of trades but the winners are much larger than losers." },
  { question: "Bollinger Band squeeze means:", options: ["Price is trending strongly", "Volatility is compressing — a breakout is coming", "You should exit all positions immediately", "The bands are broken"], correctIndex: 1, explanation: "BB squeeze = low volatility. Volatility is mean-reverting — low volatility leads to high volatility (breakout)." },
  { question: "Hedging 100% of your position is equivalent to:", options: ["Perfect risk protection", "Closing the position but paying double fees", "Doubling your profit potential", "A market-neutral strategy"], correctIndex: 1, explanation: "A 100% hedge cancels out all P&L movement — same as being flat, but with 2x commission." },
  { question: "The correct stop loss placement for a long breakout trade is:", options: ["Fixed $100 below entry regardless of volatility", "Below the breakout level by approximately 1 ATR", "No stop loss is needed for breakouts", "At the previous day's closing price"], correctIndex: 1, explanation: "ATR-based SL adapts to volatility. Place below the breakout level + buffer to avoid noise." },
];

const TRADING_PSYCHOLOGY: ServerQuizQuestion[] = [
  { question: "BTC just pumped 12% in 1 hour. You had no position. What should you do?", options: ["Buy immediately — don't miss out!", "Wait for a pullback and proper entry setup", "Short it because it went up too fast", "Buy with maximum leverage"], correctIndex: 1, explanation: "Chasing pumps is FOMO. Wait for a proper setup with defined entry, SL, and TP." },
  { question: "You just lost 3 trades in a row. What's the correct response?", options: ["Double position size on next trade to recover", "Take a break, review trades objectively, reduce size", "Stop trading forever", "Switch to a completely different strategy"], correctIndex: 1, explanation: "After consecutive losses: reduce size, review objectively, take a break if emotional." },
  { question: "Your stop loss is about to get hit. You should:", options: ["Move the SL further away to give it room", "Cancel the SL entirely", "Let it execute as planned", "Add to the losing position"], correctIndex: 2, explanation: "Never move SL to avoid a loss. The SL was set for a reason — let it execute." },
  { question: "A trading plan should include all EXCEPT:", options: ["Entry criteria", "Stop loss level", "How you'll feel during the trade", "Position size calculation"], correctIndex: 2, explanation: "Trading plans are objective: entry, exit, position size, risk. Emotions are managed separately." },
  { question: "You've held a losing position for 3 days hoping it will recover. This is:", options: ["Patience", "Sunk cost fallacy", "Smart position management", "Dollar-cost averaging"], correctIndex: 1, explanation: "Holding losers hoping they recover is sunk cost fallacy — the money is already at risk." },
  { question: "Loss aversion means:", options: ["You avoid all losses perfectly", "Losing feels roughly 2x worse than an equal gain", "You always set stop losses", "You never take risks"], correctIndex: 1, explanation: "Kahneman & Tversky: losses feel approximately 2x more painful than equivalent gains feel good." },
  { question: "After 5 winning trades, you should:", options: ["Increase leverage — you're on a hot streak", "Maintain the same position size and risk rules", "Risk your entire account on the next trade", "Skip the next trade to lock in profits"], correctIndex: 1, explanation: "Each trade is independent. Winning streaks don't change the probability of the next trade." },
  { question: "The 'sleep test' for position sizing means:", options: ["Only trade during market hours", "If your position keeps you awake, it's too large", "Sleep 8 hours before trading", "Set alerts so you can sleep"], correctIndex: 1, explanation: "If your position size causes anxiety or sleep loss, it's too large for your risk tolerance." },
  { question: "How many demo trades should you complete before going live?", options: ["5–10", "20–30", "50", "At least 100"], correctIndex: 3, explanation: "100+ demo trades gives statistically meaningful data about your strategy's performance." },
  { question: "A trader with a 45% win rate and 2.5:1 reward-to-risk ratio is:", options: ["Losing money overall", "Profitable — expectancy is positive", "Breaking even", "It depends on the market"], correctIndex: 1, explanation: "Expectancy = (0.45 × 2.5) - (0.55 × 1) = 1.125 - 0.55 = +0.575. Positive expectancy = profitable." },
];

const MULTI_TIMEFRAME: ServerQuizQuestion[] = [
  { question: "Which timeframe pair is best for day trading?", options: ["Weekly + Daily", "Daily + 4H", "4H + 1H", "1m + 5m"], correctIndex: 2, explanation: "4H for trend direction + 1H for entry timing. Weekly/Daily too slow for day trading." },
  { question: "In top-down analysis, you start from:", options: ["The lowest timeframe", "The timeframe you trade on", "The highest timeframe", "Any timeframe"], correctIndex: 2, explanation: "Top-down: start high (daily/weekly) for trend direction, work down to entry timeframe." },
  { question: "Daily trend is bearish, 4H shows a bounce. You should:", options: ["Go long on the bounce", "Look for short entries on the bounce failure", "Switch to 1m for scalping", "Ignore all timeframes"], correctIndex: 1, explanation: "Trade with the higher TF trend. A bounce against the daily trend is an opportunity to sell." },
  { question: "3/3 timeframe alignment means:", options: ["Use maximum leverage", "All analyzed TFs show the same direction — A+ setup", "Three different indicators agree", "Enter on three timeframes simultaneously"], correctIndex: 1, explanation: "3/3 alignment = highest probability trade setup. All timeframes confirm the direction." },
  { question: "How do you determine if a timeframe is bullish?", options: ["Volume is increasing", "Price is above EMA(50)", "MACD is positive", "All of the above can indicate bullish bias"], correctIndex: 3, explanation: "Multiple signals can indicate bullish bias — EMA position, MACD, and volume all contribute." },
  { question: "For a 2/3 aligned setup (B grade), you should:", options: ["Trade full size", "Reduce position size by 50%", "Double position size", "Skip the trade entirely"], correctIndex: 1, explanation: "2/3 alignment = acceptable but not A+ grade. Reduce size to account for lower probability." },
  { question: "Stop loss should be placed based on:", options: ["Lower timeframe swing", "Higher timeframe structure", "Fixed dollar amount", "ATR of the entry timeframe"], correctIndex: 1, explanation: "SL on higher TF structure survives noise on lower TFs. Lower TF SL gets stopped out easily." },
  { question: "1 daily candle contains how many 4H candles?", options: ["4", "6", "12", "24"], correctIndex: 1, explanation: "24 hours ÷ 4 hours = 6 candles per day." },
  { question: "Best entry trigger on 1H when Daily trend is up and 4H is at support:", options: ["Short sell immediately", "Wait for 1H bullish crossover/reversal candle", "Buy at market open", "Wait for Daily candle close"], correctIndex: 1, explanation: "Entry on 1H after confirmation (crossover/reversal) at 4H support in daily uptrend = textbook MTF." },
  { question: "After TP1 is hit (60% position closed), you should:", options: ["Close the remaining position", "Move SL to breakeven", "Add to the position", "Remove all stop losses"], correctIndex: 1, explanation: "After TP1: SL to breakeven. This makes the remaining position risk-free." },
];

const BOT_HOW_IT_WORKS: ServerQuizQuestion[] = [
  { question: "What is the minimum average confidence threshold for a trade to pass consensus?", options: ["0.50", "0.65", "0.75", "0.80"], correctIndex: 1, explanation: "The bot requires ≥ 0.65 average confidence across agents before executing a trade." },
  { question: "What is the minimum risk:reward ratio required for a trade to be accepted?", options: ["1.0", "1.2", "1.5", "2.0"], correctIndex: 2, explanation: "Every trade must meet a minimum 1.5:1 risk-reward ratio to ensure positive expectancy." },
  { question: "What is the maximum risk per trade as a percentage of account balance?", options: ["1%", "2%", "5%", "10%"], correctIndex: 1, explanation: "Max risk = 2% per trade. This is a core risk management rule that the bot enforces." },
  { question: "At what drawdown percentage does the kill switch trigger?", options: ["5%", "10%", "15%", "20%"], correctIndex: 2, explanation: "Kill switch triggers at 15% drawdown — halts all trading until manually reviewed and reset." },
  { question: "When TP1 fills, what percentage of the position must be closed to trigger the SL move to breakeven?", options: ["25%", "40%", "50%", "60%"], correctIndex: 3, explanation: "60% of position closes at TP1, then SL moves to breakeven to protect remaining 40%." },
  { question: "How many agents must independently agree on a direction to meet the confluence threshold?", options: ["1", "2", "3", "All agents"], correctIndex: 1, explanation: "At least 2 agents must independently agree (confluence) before a trade is considered." },
  { question: "What is the maximum number of trades the bot can place per day?", options: ["5", "8", "10", "20"], correctIndex: 2, explanation: "Max 10 trades per day prevents overtrading and excessive exposure." },
  { question: "What is the maximum exposure allowed in a single asset at any time?", options: ["10%", "15%", "25%", "50%"], correctIndex: 2, explanation: "25% max exposure per asset prevents concentration risk." },
  { question: "What does the bot use ATR (Average True Range) for?", options: ["Predicting price direction", "Dynamic SL/TP sizing based on volatility", "Calculating position size only", "Determining trade frequency"], correctIndex: 1, explanation: "ATR measures volatility. The bot uses it for dynamic SL (1.5×ATR) and TP (2.0×ATR) placement." },
  { question: "Where is the kill switch state persisted to ensure it survives a server restart?", options: ["In-memory (RAM)", "Local file system", "Database", "Environment variable"], correctIndex: 2, explanation: "Kill switch state is persisted in the database. In-memory storage would reset on restart — dangerous." },
];

const RISK_MANAGEMENT: ServerQuizQuestion[] = [
  { question: "You have a $20,000 account and risk 1% per trade. SL is $3 away from entry. How many shares?", options: ["66", "200", "100", "33"], correctIndex: 0, explanation: "Position Size = (Account × Risk%) / SL distance = ($20,000 × 0.01) / $3 = $200 / $3 ≈ 66 shares." },
  { question: "What is the maximum recommended risk per trade?", options: ["5%", "10%", "2%", "1%"], correctIndex: 2, explanation: "Standard risk management: max 2% per trade. This survives losing streaks." },
  { question: "A 30% drawdown requires what gain to recover?", options: ["30%", "43%", "50%", "35%"], correctIndex: 1, explanation: "If you lose 30% ($10K→$7K), you need 43% gain on $7K to get back to $10K." },
  { question: "Kelly Criterion with 60% win rate and 1:1 risk:reward gives:", options: ["20%", "60%", "40%", "10%"], correctIndex: 0, explanation: "Kelly f = (bp - q) / b = (1×0.6 - 0.4) / 1 = 0.20 = 20%. (Half-Kelly = 10% recommended)." },
  { question: "Why use Half-Kelly instead of Full Kelly?", options: ["Reduces equity curve volatility", "Higher returns", "More trades per day", "Better win rate"], correctIndex: 0, explanation: "Full Kelly is mathematically optimal but produces extreme drawdowns. Half-Kelly gives smoother equity curve." },
  { question: "ATR-based position sizing uses ATR to determine:", options: ["Stop loss distance", "Entry price", "Win rate", "Timeframe"], correctIndex: 0, explanation: "ATR sets dynamic SL distance: SL = Entry - 1.5×ATR (long). Adapts to market volatility." },
  { question: "Your kill switch triggers at 15% drawdown. Account was $50K, now at:", options: ["$42,500", "$45,000", "$40,000", "$47,500"], correctIndex: 0, explanation: "$50,000 × (1 - 0.15) = $42,500. Kill switch halts all trading at this point." },
  { question: "Risk of ruin is highest when:", options: ["Risk per trade is too large relative to edge", "Using stop losses", "Trading trending markets", "Win rate > 60%"], correctIndex: 0, explanation: "High risk per trade with small edge = high probability of account destruction." },
  { question: "Consecutive losses with 2% risk per trade: how many to reach 20% drawdown?", options: ["10", "20", "11", "8"], correctIndex: 2, explanation: "Compound: 0.98^n ≤ 0.80. n = ln(0.80)/ln(0.98) ≈ 11 trades." },
  { question: "Which factor does NOT affect position sizing?", options: ["Account balance", "Stop loss distance", "Risk percentage", "Chart timeframe"], correctIndex: 3, explanation: "Position Size = (Account × Risk%) / SL distance. Timeframe affects SL distance indirectly, not directly." },
];

const PORTFOLIO_THEORY: ServerQuizQuestion[] = [
  { question: "What does a correlation of -0.5 between BTC and an asset mean?", options: ["They tend to move in opposite directions", "They move together", "No relationship", "Perfect inverse"], correctIndex: 0, explanation: "Negative correlation = inverse movement. -0.5 = moderate inverse relationship." },
  { question: "Sharpe Ratio of 1.5 with 10% stdev means the excess return is:", options: ["15%", "10%", "1.5%", "5%"], correctIndex: 0, explanation: "Sharpe = ExcessReturn / StdDev → 1.5 = ER / 10% → ER = 15%." },
  { question: "During a market crash, crypto correlations tend to:", options: ["Converge toward 1.0", "Drop to 0", "Become negative", "Stay the same"], correctIndex: 0, explanation: "In crisis, all risk assets sell off together — correlations spike toward 1.0." },
  { question: "What percentage of portfolio variance is explained by asset allocation?", options: ["90%", "50%", "10%", "75%"], correctIndex: 0, explanation: "Brinson-Hood-Beebower study: ~90% of portfolio variance comes from asset allocation decisions." },
  { question: "Sortino Ratio differs from Sharpe by using:", options: ["Downside deviation only", "Total variance", "Maximum drawdown", "Win rate"], correctIndex: 0, explanation: "Sortino uses only downside deviation — penalizes harmful volatility, not upside swings." },
  { question: "A Sharpe Ratio of 3.0 in a backtest most likely indicates:", options: ["Overfitting or data snooping", "Exceptional strategy", "Low volatility", "Perfect risk management"], correctIndex: 0, explanation: "Sharpe > 2.5 in backtest is usually too good to be true — likely overfitting to historical data." },
  { question: "Rebalancing a portfolio forces you to:", options: ["Buy low, sell high", "Buy high, sell low", "Hold forever", "Add more risk"], correctIndex: 0, explanation: "Rebalancing sells winners (high) and buys losers (low) to maintain target allocation." },
  { question: "Maximum single-asset allocation recommended is:", options: ["25%", "50%", "10%", "75%"], correctIndex: 0, explanation: "Max 25% in any single asset prevents concentration risk." },
  { question: "Adding a high-correlation (0.9) asset to your portfolio provides:", options: ["Minimal diversification benefit", "Maximum diversification", "Risk reduction of 50%", "Zero correlation benefit"], correctIndex: 0, explanation: "High correlation = assets move together = minimal diversification benefit." },
  { question: "Risk budgeting allocates what instead of just capital?", options: ["Risk contribution per asset", "Dollar amounts", "Number of trades", "Time in market"], correctIndex: 0, explanation: "Risk budgeting allocates risk (volatility/VaR contribution), not just capital." },
];

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const QUIZ_REGISTRY: Record<string, ServerQuizQuestion[]> = {
  "macd-mastery": MACD_MASTERY,
  "advanced-strategies": ADVANCED_STRATEGIES,
  "trading-psychology": TRADING_PSYCHOLOGY,
  "multi-timeframe": MULTI_TIMEFRAME,
  "bot-how-it-works": BOT_HOW_IT_WORKS,
  "risk-management": RISK_MANAGEMENT,
  "portfolio-theory": PORTFOLIO_THEORY,
};
