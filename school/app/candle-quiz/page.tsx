"use client";

import { useEffect, useState, useMemo } from "react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import type { Question } from "@/components/QuizComponent";
import QuizComponent from "@/components/QuizComponent";

const ALL_PATTERNS: Question[] = [
  { question: "A candle with a small body at the top and a long lower shadow. What is it?", options: ["Hammer", "Shooting Star", "Doji", "Engulfing"], correctIndex: 0, explanation: "Hammer appears at bottoms — small body, long lower wick, signals potential bullish reversal." },
  { question: "A candle with a small body at the bottom and a long upper shadow. What is it?", options: ["Hammer", "Inverted Hammer", "Shooting Star", "Hanging Man"], correctIndex: 2, explanation: "Shooting Star appears at tops — small body, long upper wick, signals bearish reversal." },
  { question: "A candle where open = close (or very close), forming a cross shape.", options: ["Marubozu", "Doji", "Spinning Top", "Hammer"], correctIndex: 1, explanation: "Doji shows market indecision — open and close are virtually equal." },
  { question: "A bullish candle that completely covers the previous bearish candle's body.", options: ["Morning Star", "Bullish Engulfing", "Piercing Line", "Three White Soldiers"], correctIndex: 1, explanation: "Bullish Engulfing: bullish body fully engulfs the prior bearish body — strong reversal signal." },
  { question: "A bearish candle that completely covers the previous bullish candle's body.", options: ["Bearish Engulfing", "Evening Star", "Dark Cloud Cover", "Three Black Crows"], correctIndex: 0, explanation: "Bearish Engulfing: bearish body fully engulfs the prior bullish body — reversal to the downside." },
  { question: "Three consecutive bullish candles with progressively higher closes.", options: ["Three White Soldiers", "Morning Star", "Rising Three Methods", "Bullish Engulfing"], correctIndex: 0, explanation: "Three White Soldiers: three long bullish candles — strong bullish continuation/reversal pattern." },
  { question: "Three consecutive bearish candles with progressively lower closes.", options: ["Three Black Crows", "Evening Star", "Falling Three Methods", "Bearish Engulfing"], correctIndex: 0, explanation: "Three Black Crows: three long bearish candles — strong bearish continuation pattern." },
  { question: "A three-candle pattern: bearish → small body/doji → bullish. What is it?", options: ["Evening Star", "Morning Star", "Three Inside Up", "Piercing Line"], correctIndex: 1, explanation: "Morning Star: bearish candle, small indecision candle, then bullish candle — bullish reversal at bottoms." },
  { question: "A three-candle pattern: bullish → small body/doji → bearish. What is it?", options: ["Morning Star", "Evening Star", "Three Inside Down", "Dark Cloud Cover"], correctIndex: 1, explanation: "Evening Star: bullish candle, small indecision candle, then bearish candle — bearish reversal at tops." },
  { question: "A long candle with no upper or lower shadows (full body).", options: ["Doji", "Marubozu", "Spinning Top", "Hammer"], correctIndex: 1, explanation: "Marubozu: no wicks — pure buying (bullish) or selling (bearish) pressure, very strong signal." },
  { question: "A candle with a small body and long shadows on both sides.", options: ["Doji", "Spinning Top", "Hammer", "Marubozu"], correctIndex: 1, explanation: "Spinning Top: small body with long upper and lower shadows — market indecision, less significant than Doji." },
  { question: "A bullish candle that opens below the prior bearish candle's close and closes above its midpoint.", options: ["Bullish Engulfing", "Piercing Line", "Morning Star", "Hammer"], correctIndex: 1, explanation: "Piercing Line: opens with a gap down but recovers to close above the prior candle's midpoint — bullish reversal." },
  { question: "A bearish candle that opens above the prior bullish candle's close and closes below its midpoint.", options: ["Bearish Engulfing", "Dark Cloud Cover", "Evening Star", "Shooting Star"], correctIndex: 1, explanation: "Dark Cloud Cover: opens with a gap up but falls to close below the prior candle's midpoint — bearish reversal." },
  { question: "A Doji with very long upper and lower shadows, resembling a plus sign.", options: ["Gravestone Doji", "Long-Legged Doji", "Dragonfly Doji", "Spinning Top"], correctIndex: 1, explanation: "Long-Legged Doji: extreme indecision with wide price range but unchanged close — potential reversal." },
  { question: "A Doji with a long upper shadow and no lower shadow.", options: ["Dragonfly Doji", "Gravestone Doji", "Hammer", "Shooting Star"], correctIndex: 1, explanation: "Gravestone Doji: opens/closes at the low, long upper wick — bearish reversal signal at tops." },
  { question: "A Doji with a long lower shadow and no upper shadow.", options: ["Gravestone Doji", "Hammer", "Dragonfly Doji", "Inverted Hammer"], correctIndex: 2, explanation: "Dragonfly Doji: opens/closes at the high, long lower wick — bullish reversal signal at bottoms." },
  { question: "A small candle inside the previous larger candle's range. What pattern?", options: ["Harami", "Engulfing", "Tweezer", "Inside Bar"], correctIndex: 0, explanation: "Harami (Inside Bar): second candle is contained within the first — signals potential reversal or consolidation." },
  { question: "Two candles with matching highs at a resistance level.", options: ["Tweezer Top", "Tweezer Bottom", "Double Top", "Evening Star"], correctIndex: 0, explanation: "Tweezer Top: two candles with equal highs — resistance confirmation, bearish reversal signal." },
  { question: "Two candles with matching lows at a support level.", options: ["Tweezer Top", "Tweezer Bottom", "Double Bottom", "Morning Star"], correctIndex: 1, explanation: "Tweezer Bottom: two candles with equal lows — support confirmation, bullish reversal signal." },
  { question: "A hammer-like candle at the top of an uptrend is called?", options: ["Hammer", "Hanging Man", "Shooting Star", "Inverted Hammer"], correctIndex: 1, explanation: "Hanging Man: same shape as hammer but at the top — bearish reversal warning signal." },
  { question: "A hammer-like candle with the body at the bottom and a long upper wick, found at a bottom.", options: ["Shooting Star", "Inverted Hammer", "Hanging Man", "Doji"], correctIndex: 1, explanation: "Inverted Hammer: long upper shadow at a bottom — potential bullish reversal, needs confirmation." },
  { question: "A bullish candle followed by a bearish candle that opens at the same high. Pattern?", options: ["Bearish Engulfing", "Dark Cloud Cover", "Tweezer Top", "Evening Doji Star"], correctIndex: 2, explanation: "This describes a Tweezer Top — matching highs signal strong resistance." },
  { question: "Five candles: long bullish → three small bearish inside range → long bullish. What pattern?", options: ["Rising Three Methods", "Three White Soldiers", "Bullish Flag", "Ascending Triangle"], correctIndex: 0, explanation: "Rising Three Methods: bullish continuation — three small pullback candles followed by another strong bullish candle." },
  { question: "A candle pattern where the second candle's close matches the first candle's open exactly.", options: ["Tweezer", "On-Neck Line", "In-Neck Line", "Thrusting"], correctIndex: 1, explanation: "On-Neck Line: bearish continuation — the bullish candle only recovers to the prior candle's close level." },
  { question: "Which pattern is most reliable when found at a key support level with high volume?", options: ["Spinning Top", "Doji", "Bullish Engulfing", "Marubozu"], correctIndex: 2, explanation: "Bullish Engulfing at support with volume confirmation is one of the highest-probability reversal signals." },
  // --- Additional 25 questions (26-50) ---
  { question: "Three consecutive dojis at resistance. What does this suggest?", options: ["Strong buying", "Strong selling", "Extreme indecision before breakdown", "Continuation up"], correctIndex: 2, explanation: "Tri-star doji at resistance = extreme indecision. Often precedes reversal. Wait for confirmation candle." },
  { question: "A candle gaps up but closes below the open — leaving a long upper shadow at the top of a rally.", options: ["Hanging Man", "Shooting Star", "Gravestone Doji", "Bearish Engulfing"], correctIndex: 1, explanation: "Shooting Star: gaps up (or opens high), closes near the low — sellers took control." },
  { question: "A bullish candle, then a small candle inside it, then another bullish candle above. Pattern?", options: ["Three Inside Up", "Morning Star", "Bullish Engulfing", "Rising Three Methods"], correctIndex: 0, explanation: "Three Inside Up: bullish → harami → confirmation bullish candle. Bullish reversal pattern." },
  { question: "A bearish candle, then a small candle inside it, then another bearish candle below. Pattern?", options: ["Three Inside Down", "Evening Star", "Bearish Engulfing", "Dark Cloud Cover"], correctIndex: 0, explanation: "Three Inside Down: bearish → harami → confirmation bearish candle. Bearish reversal pattern." },
  { question: "What is a 'Belt Hold' bullish pattern?", options: ["Opens at session low, closes near high with no lower shadow", "Doji at support", "Engulfing at trend start", "Hammer with gap"], correctIndex: 0, explanation: "Bullish Belt Hold: opens at the low, strong buying pushes price to close near the high — no lower shadow." },
  { question: "What distinguishes a 'Meeting Lines' pattern from Piercing Line?", options: ["Both candles close at the same level", "Second candle gaps past midpoint", "It requires three candles", "Volume must double"], correctIndex: 0, explanation: "Meeting Lines (Counterattack): both candles close at approximately the same price — neither penetrates the midpoint." },
  { question: "A series of candles with higher lows but the same highs. What is forming?", options: ["Ascending Triangle", "Falling Wedge", "Head and Shoulders", "Double Top"], correctIndex: 0, explanation: "Ascending Triangle: horizontal resistance + rising support. Bullish breakout pattern." },
  { question: "What does a 'Kicker' pattern look like?", options: ["Gap in opposite direction from prior candle", "Two same-color candles", "Doji followed by marubozu", "Three consecutive reversals"], correctIndex: 0, explanation: "Kicker: most powerful 2-candle pattern. Second candle gaps completely away from the first in opposite direction." },
  { question: "After a downtrend, a large green candle appears with no upper shadow and gaps above prior close.", options: ["Bullish Belt Hold", "Bullish Kicker", "Morning Star", "Three White Soldiers"], correctIndex: 1, explanation: "Bullish Kicker: massive gap-up marubozu after bearish candle — extreme sentiment shift." },
  { question: "A hammer with a body that is less than 1/3 of the total candle range. Is this ideal?", options: ["Yes, smaller body = stronger signal", "No, body should be half the range", "Body size doesn't matter", "Only if at support"], correctIndex: 0, explanation: "Ideal hammer: body is small relative to range, long lower wick (2-3x body). Smaller body = more rejection." },
  { question: "What makes a 'Concealing Baby Swallow' pattern?", options: ["Two marubozu, harami, then engulfing down", "Four candle bearish continuation", "Three dojis inside a channel", "Two engulfing patterns"], correctIndex: 0, explanation: "Rare four-candle bearish continuation: two black marubozu, small inside candle, then another large bearish." },
  { question: "A gap up followed by a doji, then a gap down bearish candle. Complete pattern name?", options: ["Abandoned Baby (Bearish)", "Evening Star", "Evening Doji Star", "Island Reversal"], correctIndex: 2, explanation: "Evening Doji Star: bullish → doji with gaps on both sides → bearish. Stronger than regular Evening Star." },
  { question: "What is the difference between Morning Star and Abandoned Baby?", options: ["Abandoned Baby has gaps on both sides of the middle candle", "Morning Star needs volume", "They are the same", "Abandoned Baby is bearish"], correctIndex: 0, explanation: "Abandoned Baby has gaps on BOTH sides of the middle candle (doji), making it rarer and more significant." },
  { question: "How do you confirm a Doji pattern?", options: ["Wait for the next candle's close", "Check volume only", "It's confirmed immediately", "RSI must be extreme"], correctIndex: 0, explanation: "Doji alone means indecision. Confirmation = next candle closes in the expected reversal direction." },
  { question: "A 'Ladder Bottom' consists of how many candles?", options: ["3", "4", "5", "2"], correctIndex: 2, explanation: "Ladder Bottom: 5-candle pattern — three declining bearish, then a candle with upper shadow, then bullish." },
  { question: "What is a 'Rickshaw Man'?", options: ["Long-legged doji with body at exact center", "Hammer at resistance", "Bearish spinning top", "Engulfing with gap"], correctIndex: 0, explanation: "Rickshaw Man: long-legged doji where the body is exactly centered — extreme equal indecision." },
  { question: "In a rising market, a small black body forms inside a large white body. Name the pattern.", options: ["Bearish Harami", "Bullish Harami", "Inside Day", "Dark Cloud Cover"], correctIndex: 0, explanation: "Bearish Harami in an uptrend: small bearish candle inside prior bullish body — warning of reversal." },
  { question: "What is the key difference between a Spinning Top and a Doji?", options: ["Spinning Top has a visible body; Doji has virtually no body", "They are identical", "Spinning Top is bearish only", "Doji requires more volume"], correctIndex: 0, explanation: "Spinning Top has a small but visible body. Doji has open ≈ close (no/minimal body). Both show indecision." },
  { question: "Two candles with identical lows after a downtrend. Name the pattern.", options: ["Tweezer Bottom", "Double Bottom", "Morning Star", "Bullish Engulfing"], correctIndex: 0, explanation: "Tweezer Bottom: two candles matching lows — support confirmed, bullish reversal signal." },
  { question: "A marubozu in the direction of the trend is typically a:", options: ["Continuation signal", "Reversal signal", "Indecision signal", "No significance"], correctIndex: 0, explanation: "Marubozu (no wicks) in trend direction = strong conviction. Continuation, not reversal." },
  { question: "What pattern is formed by: bearish → gap down doji → gap up bullish?", options: ["Morning Doji Star", "Abandoned Baby Bullish", "Three Inside Up", "Piercing Line"], correctIndex: 1, explanation: "Abandoned Baby Bullish: bearish → doji gapping below → bullish gapping above doji. Very rare, very strong." },
  { question: "How many candles form the 'Three Line Strike' pattern?", options: ["3", "4", "5", "2"], correctIndex: 1, explanation: "Three Line Strike: 3 trend candles + 1 large opposite candle that engulfs all 3. Four candles total." },
  { question: "What does 'closing marubozu' mean?", options: ["No shadow on the closing end of the candle", "Full body, no shadows at all", "A gap-up close", "Doji at close"], correctIndex: 0, explanation: "Closing Marubozu: no shadow at the close side. Bullish = no upper shadow. Bearish = no lower shadow." },
  { question: "In a bearish trend, a bullish candle opens below the prior close but closes above its midpoint. Pattern?", options: ["Piercing Line", "Bullish Engulfing", "On-Neck Line", "Three Inside Up"], correctIndex: 0, explanation: "Piercing Line: gaps down but closes above 50% of prior bearish candle. Must cross midpoint for validity." },
  { question: "What candlestick pattern is INVALID if Wave 4 overlaps Wave 1 in Elliott Wave?", options: ["Any pattern at Wave 4 top", "The impulse count itself is invalid", "Only reversal patterns", "Continuation patterns only"], correctIndex: 1, explanation: "If Wave 4 overlaps Wave 1's territory, the entire impulse count is invalid — reconsider the wave structure." },
];

export default function CandleQuizPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    (async () => { try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); } })();
  }, []);

  const questions = useMemo(() => {
    const shuffled = [...ALL_PATTERNS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 30);
  }, [started]);

  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;

  if (loading) return (<div className="min-h-screen flex flex-col"><SiteNav userLabel={userLabel} /><main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main><SiteFooter /></div>);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-3xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <a href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">&larr; Back to School</a>
            <p className="text-xs uppercase tracking-[0.2em] text-yellow-400/80 mb-2">Candlestick Pattern Quiz</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">Candle<span className="text-gradient">Quiz</span></h1>
            <p className="mt-2 text-sm text-slate-300">30 random questions from a pool of 50 candlestick patterns — Doji, Hammer, Engulfing, Morning Star, Kicker, and more.</p>
          </section>

          {!started ? (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-xl font-bold text-white mx-auto mb-4">CQ</div>
              <h2 className="text-xl font-bold text-white mb-2">50 Candlestick Patterns</h2>
              <p className="text-sm text-slate-300 mb-6 max-w-md mx-auto">
                30 random questions from a pool of 50. Test your knowledge of Japanese candlestick patterns. Each question includes an explanation.
              </p>
              <button type="button" onClick={() => setStarted(true)} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 px-8 py-3 text-sm font-bold text-slate-950 hover:from-yellow-400 hover:to-orange-400 transition-colors">
                Start Quiz
              </button>
            </section>
          ) : (
            <QuizComponent
              title="Candlestick Pattern Quiz"
              questions={questions}
              onComplete={(score, total) => {
                // Could award XP here via API
                console.log(`Quiz complete: ${score}/${total}`);
              }}
            />
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
