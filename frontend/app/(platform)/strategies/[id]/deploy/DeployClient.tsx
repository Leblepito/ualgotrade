"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { useUser } from "@/hooks/useUser";
import { UpgradeModal } from "@/components/UpgradeModal";
import ExchangeConnect from "@/components/bot-deploy/ExchangeConnect";
import RiskSettings from "@/components/bot-deploy/RiskSettings";
import BotDashboardPanel from "@/components/bot-deploy/BotDashboardPanel";
import Link from "next/link";

type Step = "plan-check" | "exchange" | "risk" | "review" | "active";

export default function DeployClient() {
  const params = useParams();
  const router = useRouter();
  const { isPremium } = useUser();
  const strategyId = params?.id as string;

  const [step, setStep] = useState<Step>("plan-check");
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [isPaper, setIsPaper] = useState(true);
  const [botId, setBotId] = useState<string | null>(null);
  const [strategyName, setStrategyName] = useState("");
  const [riskSettings, setRiskSettings] = useState({
    maxPositionSize: 50,
    stopLossPct: 2,
    takeProfitPct: 4,
    maxDailyLoss: 50,
    maxOpenPositions: 1,
    symbol: "BTCUSDT",
    timeframe: "1h",
  });

  useEffect(() => {
    if (isPremium) setStep("exchange");
  }, [isPremium]);

  useEffect(() => {
    fetch(`/api/strategies/${strategyId}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.name) setStrategyName(d.name); })
      .catch(() => {});
  }, [strategyId]);

  const handleStartBot = async () => {
    try {
      const res = await fetch("/api/bot-deploy/bots/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy_id: strategyId,
          connection_id: isPaper ? null : connectionId,
          is_paper: isPaper,
          ...riskSettings,
        }),
      });
      if (!res.ok) throw new Error("Failed to start bot");
      const data = await res.json();
      setBotId(data.bot_id);
      setStep("active");
    } catch {
      // Error handled in UI
    }
  };

  if (!isPremium && step === "plan-check") {
    return (
      <>
        <Navbar />
        <UpgradeModal
          open={true}
          title="Bot Trading Requires Premium"
          description="Deploy AI trading bots with live or paper trading. Upgrade to Premium to unlock this feature."
          onClose={() => router.back()}
        />
      </>
    );
  }

  if (step === "active" && botId) {
    return (
      <>
        <Navbar />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <BotDashboardPanel botId={botId} isPaper={isPaper} strategyName={strategyName} />
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <Link href={`/strategies/${strategyId}`} className="text-xs text-slate-500 hover:text-slate-300 mb-4 inline-block">
          &larr; Back to Strategy
        </Link>
        <h1 className="text-2xl font-bold text-white font-display mb-1">Deploy as Trading Bot</h1>
        {strategyName && (
          <p className="text-sm text-slate-400 mb-6">Strategy: <span className="text-[#00f0ff]">{strategyName}</span></p>
        )}

        {/* Progress Steps */}
        <div className="flex items-center gap-2 mb-8">
          {["Exchange", "Risk Settings", "Review & Deploy"].map((label, i) => {
            const stepMap: Step[] = ["exchange", "risk", "review"];
            const isActive = stepMap.indexOf(step as Step) >= i;
            return (
              <div key={label} className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  isActive ? "bg-[#00f0ff] text-black" : "bg-white/[0.06] text-slate-500"
                }`}>
                  {i + 1}
                </div>
                <span className={`text-xs font-medium ${isActive ? "text-white" : "text-slate-500"}`}>{label}</span>
                {i < 2 && <div className={`w-8 h-px ${isActive ? "bg-[#00f0ff]/40" : "bg-white/[0.06]"}`} />}
              </div>
            );
          })}
        </div>

        {step === "exchange" && (
          <ExchangeConnect
            onConnect={(connId, paper) => {
              setConnectionId(connId);
              setIsPaper(paper);
              setStep("risk");
            }}
          />
        )}

        {step === "risk" && (
          <RiskSettings
            settings={riskSettings}
            onChange={setRiskSettings}
            isPaper={isPaper}
            onBack={() => setStep("exchange")}
            onDeploy={handleStartBot}
          />
        )}

        {step === "review" && (
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-4">Review & Deploy</h2>
            <p className="text-slate-400 text-sm">Deploying...</p>
          </div>
        )}
      </main>
    </>
  );
}
