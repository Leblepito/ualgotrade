"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addXP } from "@/lib/xp";
import { vibrate } from "@/lib/touch";
import { checkAchievements } from "@/lib/achievements";

const TUTORIAL_KEY = "u2algo_tutorial_completed";

export function isTutorialCompleted(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(TUTORIAL_KEY) === "true";
}

function completeTutorial(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TUTORIAL_KEY, "true");
}

interface StepProps {
  onNext: () => void;
  onSkip: () => void;
}

function Step1({ onNext, onSkip }: StepProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-6 text-center">
      <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-4xl font-bold text-white mb-6 animate-pulse-glow">
        U2
      </div>
      <h1 className="font-space text-3xl sm:text-4xl font-bold text-white mb-3">
        U2Algo Games&apos;e <span className="text-gradient">Hosgeldin!</span>
      </h1>
      <p className="text-slate-300 text-sm sm:text-base max-w-md mb-2">
        Trading kavramlarini oyunlarla ogren. XP kazan, seviye atla, u2Coin biriktir.
      </p>
      <p className="text-slate-500 text-xs mb-8">
        u2Coin = sanal para (oyun parasi) — gercek para degil.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => { vibrate(15); onNext(); }}
          className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-8 py-3 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors min-h-[48px]"
        >
          Basla
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm text-slate-400 hover:text-white hover:bg-white/10 transition-colors min-h-[48px]"
        >
          Atla
        </button>
      </div>
      <div className="flex gap-2 mt-8">
        <div className="w-8 h-1.5 rounded-full bg-cyan-400" />
        <div className="w-8 h-1.5 rounded-full bg-white/10" />
        <div className="w-8 h-1.5 rounded-full bg-white/10" />
      </div>
    </div>
  );
}

function Step2({ onNext, onSkip, router }: StepProps & { router: ReturnType<typeof useRouter> }) {
  const games = [
    { name: "Trading Arena", icon: "🐓", desc: "Market senaryolarinda Long/Short/Skip kararlar ver", href: "/trading-arena", color: "from-orange-500 to-red-600" },
    { name: "Bot Bet", icon: "🤖", desc: "Bot trade sonuclarini tahmin et, 2x odul kazan", href: "/bot-bet", color: "from-purple-500 to-indigo-600" },
    { name: "Bollinger Storm", icon: "BB", desc: "Bollinger Band durumlarini tani: Squeeze, Expansion, Normal", href: "/bollinger-storm", color: "from-cyan-400 to-blue-600" },
  ];

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-6 text-center">
      <h2 className="font-space text-2xl sm:text-3xl font-bold text-white mb-2">
        Ilk Oyununu <span className="text-gradient">Sec</span>
      </h2>
      <p className="text-slate-400 text-sm mb-6">Baslangic icin kolay 3 oyun:</p>

      <div className="grid gap-3 w-full max-w-md mb-8">
        {games.map((g) => (
          <button
            type="button"
            key={g.name}
            onClick={async () => { completeTutorial(); await addXP("daily_login"); router.push(g.href); }}
            className="glass-card rounded-xl p-4 flex items-center gap-4 text-left hover:border-cyan-500/30 transition-all min-h-[64px] w-full"
          >
            <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${g.color} flex items-center justify-center text-xl font-bold text-white shrink-0`}>
              {g.icon}
            </div>
            <div>
              <p className="text-sm font-bold text-white">{g.name}</p>
              <p className="text-xs text-slate-400">{g.desc}</p>
            </div>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => { vibrate(10); onNext(); }}
        className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-4"
      >
        Simdilik atla, once XP hakkinda oku →
      </button>

      <div className="flex gap-2">
        <div className="w-8 h-1.5 rounded-full bg-white/20" />
        <div className="w-8 h-1.5 rounded-full bg-cyan-400" />
        <div className="w-8 h-1.5 rounded-full bg-white/10" />
      </div>
    </div>
  );
}

function Step3({ onNext }: { onNext: () => void }) {
  const items = [
    { icon: "⭐", label: "XP", desc: "Her oyundan XP kazan. Gunluk limit: 5000 XP." },
    { icon: "🪙", label: "u2Coin", desc: "Sanal para — tahminler, bahisler, shop icin kullan." },
    { icon: "📈", label: "Seviye", desc: "XP ile seviye atla: Novice → Trader → Analyst → Master" },
    { icon: "🏆", label: "Rozetler", desc: "20 achievement rozeti — hepsini topla!" },
  ];

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-6 text-center">
      <h2 className="font-space text-2xl sm:text-3xl font-bold text-white mb-2">
        XP & <span className="text-gradient">u2Coin</span>
      </h2>
      <p className="text-slate-400 text-sm mb-6">Ilerleme sistemi nasil calisiyor:</p>

      <div className="grid gap-3 w-full max-w-sm mb-8">
        {items.map((item) => (
          <div key={item.label} className="glass-card rounded-xl p-4 flex items-center gap-3 text-left">
            <span className="text-2xl shrink-0">{item.icon}</span>
            <div>
              <p className="text-sm font-bold text-white">{item.label}</p>
              <p className="text-xs text-slate-400">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[10px] text-slate-600 mb-4">u2Coin gercek para degil — tamamen sanal oyun parasidir.</p>

      <button
        type="button"
        onClick={() => { vibrate(20); onNext(); }}
        className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-8 py-3 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors min-h-[48px]"
      >
        Oyunlara Basla!
      </button>

      <div className="flex gap-2 mt-8">
        <div className="w-8 h-1.5 rounded-full bg-white/20" />
        <div className="w-8 h-1.5 rounded-full bg-white/20" />
        <div className="w-8 h-1.5 rounded-full bg-cyan-400" />
      </div>
    </div>
  );
}

export default function TutorialPage() {
  const [step, setStep] = useState(0);
  const router = useRouter();

  const finish = async () => {
    completeTutorial();
    await addXP("daily_login"); // 10 XP welcome bonus
    checkAchievements();
    router.push("/");
  };

  const skip = () => {
    completeTutorial();
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-black">
      {step === 0 && <Step1 onNext={() => setStep(1)} onSkip={skip} />}
      {step === 1 && <Step2 onNext={() => setStep(2)} onSkip={skip} router={router} />}
      {step === 2 && <Step3 onNext={finish} />}
    </div>
  );
}
