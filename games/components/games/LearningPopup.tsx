"use client";

import { useEffect, useState } from "react";
import { vibrate } from "@/lib/touch";

// ---------------------------------------------------------------------------
// Learning content per game
// ---------------------------------------------------------------------------

interface LearningContent {
  title: string;
  body: string;
  example: string;
  schoolLink: string;
  schoolLabel: string;
}

const GAME_LEARNING: Record<string, LearningContent> = {
  trading_arena: {
    title: "Bid/Ask Spread Nedir?",
    body: "Bid (alis) ve Ask (satis) fiyati arasindaki fark spread'dir. Dar spread = likit piyasa, genis spread = dusuk likidite. Spread, her trade'de odediginiz gorulmez maliyet.",
    example: "BTC Bid: $60,000 | Ask: $60,010 → Spread: $10 (0.017%)",
    schoolLink: "/education/school",
    schoolLabel: "Support & Resistance modulu",
  },
  fibonacci_tower: {
    title: "Fibonacci Retracement Nedir?",
    body: "Fibonacci seviyeleri (23.6%, 38.2%, 50%, 61.8%, 78.6%) fiyatin bir hareketin ne kadarini geri cekecegtoi tahmin eder. 61.8% 'altin oran' olarak bilinir — en guclu destek/direniz seviyesi.",
    example: "BTC $50K → $60K rallisi sonrasi %38.2 geri cekilme = $56,180",
    schoolLink: "/education/school",
    schoolLabel: "Fibonacci Retracements modulu",
  },
  bollinger_storm: {
    title: "Bollinger Bandi Nasil Okunur?",
    body: "Bollinger Bandi = SMA(20) ± 2 standart sapma. Squeeze (daralan bant) = dusuk volatilite, patlama beklenir. Expansion (genisleyen bant) = yuksek volatilite, trend baslamis.",
    example: "Squeeze → Expansion yukariya = guclu yukselis trendi",
    schoolLink: "/education/school",
    schoolLabel: "Fibonacci Retracements modulu",
  },
  swing_tycoon: {
    title: "Swing Trading Nedir?",
    body: "Swing trading, fiyat 'swing'lerinden (dalgalanmalar) kar elde etme stratejisidir. Pozisyonlar saatlerden gunlere kadar tutulur. Destek'te al, direnc'te sat. SL/TP ile risk yonet.",
    example: "Destek: $58K'da alis → TP: $62K → SL: $57K (R:R = 4:1)",
    schoolLink: "/education/school",
    schoolLabel: "Risk Management modulu",
  },
  block_master: {
    title: "Order Block (OB) Nedir?",
    body: "Order Block, buyuk oyuncularin (bankalar, fonlar) yigin halinde emir biraktigi bolgedir. Fiyat bu bolgeye dondugunde guclu tepki verir. SMC (Smart Money Concepts) temel yapitasidir.",
    example: "Dusus oncesi son yukselis mumu = Bearish OB → fiyat dondugunde sat",
    schoolLink: "/education/school",
    schoolLabel: "Market Structure (SMC) modulu",
  },
  market_pacman: {
    title: "Piyasa Yapisi (Market Structure)",
    body: "Fiyat Higher High (HH) + Higher Low (HL) yaparsa yukselis trendi, Lower High (LH) + Lower Low (LL) yaparsa dusus trendi. Trend kirildigi an = Market Structure Break (MSB).",
    example: "HH → HL → HH → HL = Yukselis. LL yaptiginde trend kirilir.",
    schoolLink: "/education/school",
    schoolLabel: "Elliott Wave modulu",
  },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface LearningPopupProps {
  gameId: string;
}

const DISMISS_PREFIX = "u2algo_learning_dismissed_";

export default function LearningPopup({ gameId }: LearningPopupProps) {
  const [visible, setVisible] = useState(false);
  const content = GAME_LEARNING[gameId];

  useEffect(() => {
    if (!content) return;
    if (typeof window === "undefined") return;
    const key = DISMISS_PREFIX + gameId;
    if (localStorage.getItem(key) === "true") return;
    if (sessionStorage.getItem(key) === "true") return;
    // Show after a short delay so the page renders first
    const timer = setTimeout(() => setVisible(true), 800);
    return () => clearTimeout(timer);
  }, [gameId, content]);

  if (!visible || !content) return null;

  const dismiss = (permanent: boolean) => {
    vibrate(10);
    setVisible(false);
    if (typeof window === "undefined") return;
    if (permanent) {
      localStorage.setItem(DISMISS_PREFIX + gameId, "true");
    } else {
      // Session-scoped dismiss — survives Play Again but not tab close
      sessionStorage.setItem(DISMISS_PREFIX + gameId, "true");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass-panel rounded-2xl p-5 sm:p-7 max-w-md w-full space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-lg">
            📚
          </div>
          <div>
            <p className="text-xs text-cyan-400 uppercase tracking-wider">Ogrenme Noktasi</p>
            <h3 className="text-base font-bold text-white">{content.title}</h3>
          </div>
        </div>

        {/* Body */}
        <p className="text-sm text-slate-300 leading-relaxed">{content.body}</p>

        {/* Example */}
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Ornek</p>
          <p className="text-xs text-cyan-300 font-mono">{content.example}</p>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <a
            href={content.schoolLink}
            className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-2.5 text-center text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors min-h-[44px] flex items-center justify-center"
          >
            Daha Fazla Ogren → {content.schoolLabel}
          </a>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => dismiss(false)}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 py-2 text-xs text-slate-300 hover:bg-white/10 transition-colors min-h-[40px]"
            >
              Anladim, kapat
            </button>
            <button
              type="button"
              onClick={() => dismiss(true)}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 py-2 text-xs text-slate-500 hover:bg-white/10 transition-colors min-h-[40px]"
            >
              Bir daha gosterme
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
