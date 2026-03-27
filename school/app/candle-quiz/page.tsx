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
    return shuffled.slice(0, 25);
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
            <p className="mt-2 text-sm text-slate-300">25 questions on candlestick patterns — Doji, Hammer, Engulfing, Morning Star, and more.</p>
          </section>

          {!started ? (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-xl font-bold text-white mx-auto mb-4">CQ</div>
              <h2 className="text-xl font-bold text-white mb-2">25 Candlestick Patterns</h2>
              <p className="text-sm text-slate-300 mb-6 max-w-md mx-auto">
                Test your knowledge of Japanese candlestick patterns. Each question includes an explanation after you answer.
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
