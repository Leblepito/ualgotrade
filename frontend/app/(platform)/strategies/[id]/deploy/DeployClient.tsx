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
import { fetcher, postApi } from "@/lib/fetcher";

type Step = "plan-check" | "exchange" | "risk" | "review" | "active";

const STEP_CONFIG = [
  { id: "exchange" as const, label: "Connect Exchange", icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
    </svg>
  )},
  { id: "risk" as const, label: "Risk Settings", icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  )},
  { id: "review" as const, label: "Review & Deploy", icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
    </svg>
  )},
];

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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isPremium) setStep("exchange");
  }, [isPremium]);

  useEffect(() => {
    fetcher<{ name?: string }>(`/api/strategies/${strategyId}`)
      .then((d) => { if (d?.name) setStrategyName(d.name); })
      .catch(() => {});
  }, [strategyId]);

  const handleStartBot = async () => {
    try {
      const data = await postApi<{ bot_id: string }>("/api/bot-deploy/bots/start", {
        strategy_id: strategyId,
        connection_id: isPaper ? null : connectionId,
        is_paper: isPaper,
        ...riskSettings,
      });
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

  const currentStepIndex = STEP_CONFIG.findIndex((s) => s.id === step);

  return (
    <>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Back link */}
        <Link href={`/strategies/${strategyId}`} className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 mb-6 transition-colors">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to Strategy
        </Link>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white font-display mb-1">Deploy as Trading Bot</h1>
          {strategyName && (
            <p className="text-sm text-slate-400">Strategy: <span className="text-[#00f0ff] font-medium">{strategyName}</span></p>
          )}
        </div>

        {/* Progress Steps - Elevated wizard */}
        <div className="flex items-center gap-0 mb-10 bg-white/[0.02] border border-white/[0.06] rounded-xl p-4">
          {STEP_CONFIG.map((stepCfg, i) => {
            const isActive = currentStepIndex >= i;
            const isCurrent = currentStepIndex === i;
            return (
              <div key={stepCfg.id} className="flex items-center flex-1">
                <div className="flex items-center gap-3 flex-1">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                    isCurrent
                      ? "bg-gradient-to-br from-[#00f0ff] to-[#0080ff] text-black shadow-lg shadow-[#00f0ff]/20"
                      : isActive
                        ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20"
                        : "bg-white/[0.04] text-slate-500 border border-white/[0.06]"
                  }`}>
                    {isActive && !isCurrent ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    ) : (
                      stepCfg.icon
                    )}
                  </div>
                  <div className="hidden sm:block">
                    <span className={`text-xs font-bold block ${isCurrent ? "text-white" : isActive ? "text-slate-300" : "text-slate-500"}`}>
                      Step {i + 1}
                    </span>
                    <span className={`text-[10px] ${isCurrent ? "text-[#00f0ff]" : "text-slate-500"}`}>
                      {stepCfg.label}
                    </span>
                  </div>
                </div>
                {i < STEP_CONFIG.length - 1 && (
                  <div className={`hidden sm:block w-12 h-px mx-2 ${isActive ? "bg-[#00f0ff]/30" : "bg-white/[0.06]"}`} />
                )}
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
            <h2 className="text-lg font-bold text-white mb-4 font-display">Review & Deploy</h2>
            <p className="text-slate-400 text-sm">Deploying...</p>
          </div>
        )}
      </main>
    </>
  );
}
