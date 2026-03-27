"use client";

import { useState, useEffect, useCallback } from "react";
import {
  TrendingUp,
  Zap,
  GraduationCap,
  Check,
  ChevronRight,
  ChevronLeft,
  Play,
  Rocket,
  FileText,
  Lock,
  ArrowRight,
  Shield,
  BarChart3,
  Activity,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface OnboardingData {
  style: "passive" | "active" | "learning";
  exchange: string;
  apiKey: string;
  apiSecret: string;
  strategy: "conservative" | "balanced" | "aggressive";
  deployMode: "live" | "paper";
}

interface OnboardingWizardProps {
  onComplete?: (data: OnboardingData) => void;
}

type StyleOption = "passive" | "active" | "learning" | null;
type StrategyOption = "conservative" | "balanced" | "aggressive" | null;

interface ExchangeInfo {
  id: string;
  label: string;
  short: string;
  color: string;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const STEP_LABELS = ["Style", "Exchange", "Strategy", "Launch"] as const;

const EXCHANGES: ExchangeInfo[] = [
  { id: "binance", label: "Binance", short: "BN", color: "#F0B90B" },
  { id: "okx", label: "OKX", short: "OK", color: "#FFFFFF" },
  { id: "bybit", label: "Bybit", short: "BY", color: "#F7A600" },
  { id: "kucoin", label: "KuCoin", short: "KC", color: "#23AF91" },
  { id: "gateio", label: "Gate.io", short: "GT", color: "#2354E6" },
  { id: "mexc", label: "MEXC", short: "MX", color: "#2ECC71" },
  { id: "kraken", label: "Kraken", short: "KR", color: "#5741D9" },
];

/* ------------------------------------------------------------------ */
/*  Helper: Risk Meter                                                 */
/* ------------------------------------------------------------------ */

function RiskMeter({ level, color }: { level: number; color: string }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-3 w-5 rounded-sm transition-colors"
          style={{
            backgroundColor: i < level ? color : "rgba(255,255,255,0.08)",
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Helper: Fade wrapper                                               */
/* ------------------------------------------------------------------ */

function FadeIn({ show, children }: { show: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (show) {
      const t = setTimeout(() => setMounted(true), 20);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(false);
  }, [show]);

  if (!show) return null;

  return (
    <div
      className="transition-all duration-500 ease-out"
      style={{
        opacity: mounted ? 1 : 0,
        transform: mounted ? "translateY(0)" : "translateY(12px)",
      }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Progress Bar                                                       */
/* ------------------------------------------------------------------ */

function ProgressBar({ step }: { step: number }) {
  return (
    <div className="mb-10">
      {/* Dots + lines */}
      <div className="flex items-center justify-center gap-0">
        {STEP_LABELS.map((label, i) => {
          const stepNum = i + 1;
          const isCompleted = step > stepNum;
          const isActive = step === stepNum;
          const isFuture = step < stepNum;

          return (
            <div key={label} className="flex items-center">
              {/* Dot */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div
                    className={`
                      flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-all duration-300
                      ${isCompleted ? "border-[#00ff88] bg-[#00ff88]/20 text-[#00ff88]" : ""}
                      ${isActive ? "border-[#00f0ff] bg-[#00f0ff]/20 text-[#00f0ff]" : ""}
                      ${isFuture ? "border-white/20 bg-white/[0.03] text-slate-500" : ""}
                    `}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : stepNum}
                  </div>
                  {isActive && (
                    <div className="absolute inset-0 animate-ping rounded-full border-2 border-[#00f0ff] opacity-30" />
                  )}
                </div>
                <span
                  className={`mt-2 text-[11px] font-medium tracking-wide ${
                    isCompleted
                      ? "text-[#00ff88]"
                      : isActive
                        ? "text-[#00f0ff]"
                        : "text-slate-500"
                  }`}
                >
                  {label}
                </span>
              </div>

              {/* Connecting line */}
              {i < STEP_LABELS.length - 1 && (
                <div
                  className={`mx-2 h-0.5 w-10 rounded-full transition-colors duration-300 sm:w-16 md:w-24 ${
                    step > stepNum + 1
                      ? "bg-[#00ff88]"
                      : step > stepNum
                        ? "bg-[#00ff88]"
                        : "bg-white/10"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  /* ---- state ---- */
  const [step, setStep] = useState<number>(1);
  const [style, setStyle] = useState<StyleOption>(null);
  const [exchange, setExchange] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string>("");
  const [apiSecret, setApiSecret] = useState<string>("");
  const [strategy, setStrategy] = useState<StrategyOption>(null);

  const [connectionStatus, setConnectionStatus] = useState<
    "idle" | "testing" | "connected"
  >("idle");
  const [visibleStep, setVisibleStep] = useState<number>(1);

  /* ---- step transitions ---- */
  const goNext = useCallback(() => {
    setVisibleStep(0);
    setTimeout(() => {
      setStep((s) => Math.min(s + 1, 4));
      setVisibleStep((s) => s + 1);
    }, 150);
    setTimeout(() => {
      setVisibleStep((prev) => prev); // trigger re-render for fade
    }, 170);
  }, []);

  const goBack = useCallback(() => {
    setVisibleStep(0);
    setTimeout(() => {
      setStep((s) => Math.max(s - 1, 1));
      setVisibleStep((s) => s - 1);
    }, 150);
  }, []);

  /* keep visibleStep in sync */
  useEffect(() => {
    setVisibleStep(step);
  }, [step]);

  /* ---- test connection mock ---- */
  const testConnection = useCallback(() => {
    setConnectionStatus("testing");
    setTimeout(() => setConnectionStatus("connected"), 1500);
  }, []);

  /* ---- complete ---- */
  const handleComplete = useCallback(
    (mode: "live" | "paper") => {
      if (!style || !strategy) return;
      onComplete?.({
        style,
        exchange: exchange ?? "demo",
        apiKey,
        apiSecret,
        strategy,
        deployMode: mode,
      });
    },
    [style, exchange, apiKey, apiSecret, strategy, onComplete],
  );

  /* ---- can-advance checks ---- */
  const canAdvance: Record<number, boolean> = {
    1: style !== null,
    2: exchange !== null,
    3: strategy !== null,
  };

  /* ---------------------------------------------------------------- */
  /*  STEP 1 — Choose Your Style                                      */
  /* ---------------------------------------------------------------- */

  const styleCards: {
    id: StyleOption;
    title: string;
    icon: React.ReactNode;
    color: string;
    description: string;
    bestFor: string;
  }[] = [
    {
      id: "passive",
      title: "Passive Income",
      icon: <TrendingUp className="h-7 w-7" />,
      color: "#00ff88",
      description: "Set it and forget it. DCA bots trade for you 24/7.",
      bestFor: "Long-term holders",
    },
    {
      id: "active",
      title: "Active Trading",
      icon: <Zap className="h-7 w-7" />,
      color: "#00f0ff",
      description: "Get real-time AI signals and execute manually.",
      bestFor: "Day/swing traders",
    },
    {
      id: "learning",
      title: "Learning First",
      icon: <GraduationCap className="h-7 w-7" />,
      color: "#ffaa00",
      description:
        "Master trading through games and academy before risking capital.",
      bestFor: "Beginners",
    },
  ];

  const renderStep1 = () => (
    <div>
      <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">
        Choose Your Style
      </h2>
      <p className="mb-8 text-center text-sm text-slate-400">
        How do you want to start your trading journey?
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {styleCards.map((card) => {
          const selected = style === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setStyle(card.id)}
              className={`
                group relative rounded-xl border p-6 text-left transition-all duration-300
                ${
                  selected
                    ? "border-current bg-white/[0.06]"
                    : "border-white/[0.06] bg-white/[0.03] hover:border-white/[0.12] hover:bg-white/[0.05]"
                }
              `}
              style={{
                borderColor: selected ? card.color : undefined,
                boxShadow: selected
                  ? `0 0 24px ${card.color}20, 0 0 48px ${card.color}10`
                  : undefined,
              }}
            >
              {/* Checkmark */}
              {selected && (
                <div
                  className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full"
                  style={{ backgroundColor: card.color }}
                >
                  <Check className="h-3.5 w-3.5 text-black" />
                </div>
              )}

              {/* Icon */}
              <div
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: `${card.color}15`,
                  color: card.color,
                }}
              >
                {card.icon}
              </div>

              {/* Content */}
              <h3 className="mb-2 text-lg font-semibold text-white">
                {card.title}
              </h3>
              <p className="mb-3 text-sm leading-relaxed text-slate-400">
                {card.description}
              </p>
              <p className="text-xs text-slate-500">
                <span className="font-medium text-slate-400">Best for:</span>{" "}
                {card.bestFor}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );

  /* ---------------------------------------------------------------- */
  /*  STEP 2 — Connect Exchange                                       */
  /* ---------------------------------------------------------------- */

  const renderStep2 = () => (
    <div>
      <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">
        Connect Exchange
      </h2>
      <p className="mb-8 text-center text-sm text-slate-400">
        Link your exchange or start with demo mode.
      </p>

      {/* Exchange grid */}
      <div className="mx-auto mb-6 grid max-w-xl grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-7">
        {EXCHANGES.map((ex) => {
          const selected = exchange === ex.id;
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                setExchange(ex.id);
                setConnectionStatus("idle");
              }}
              className={`
                flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all duration-200
                ${
                  selected
                    ? "border-[#00f0ff] bg-[#00f0ff]/10"
                    : "border-white/[0.06] bg-white/[0.03] hover:border-white/[0.12] hover:bg-white/[0.05]"
                }
              `}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-lg text-xs font-black"
                style={{
                  backgroundColor: `${ex.color}18`,
                  color: ex.color,
                }}
              >
                {ex.short}
              </div>
              <span className="text-[11px] font-medium text-slate-300">
                {ex.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* API credentials (shown when exchange selected and not demo) */}
      {exchange && exchange !== "demo" && (
        <div className="mx-auto max-w-md space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-5">
          <div>
            <label
              htmlFor="api-key"
              className="mb-1.5 block text-xs font-medium text-slate-400"
            >
              API Key
            </label>
            <input
              id="api-key"
              type="text"
              placeholder="Enter API Key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-[#00f0ff]/50 focus:bg-white/[0.06]"
            />
          </div>
          <div>
            <label
              htmlFor="api-secret"
              className="mb-1.5 block text-xs font-medium text-slate-400"
            >
              API Secret
            </label>
            <input
              id="api-secret"
              type="password"
              placeholder="Enter API Secret"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-[#00f0ff]/50 focus:bg-white/[0.06]"
            />
          </div>

          {/* Test Connection button */}
          <button
            type="button"
            onClick={testConnection}
            disabled={connectionStatus === "testing"}
            className={`
              flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all
              ${
                connectionStatus === "connected"
                  ? "border-[#00ff88]/30 bg-[#00ff88]/10 text-[#00ff88]"
                  : "border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]"
              }
              ${connectionStatus === "testing" ? "animate-pulse cursor-wait" : ""}
            `}
          >
            {connectionStatus === "idle" && (
              <>
                <Activity className="h-4 w-4" /> Test Connection
              </>
            )}
            {connectionStatus === "testing" && "Testing..."}
            {connectionStatus === "connected" && (
              <>
                <Check className="h-4 w-4" /> Connected
              </>
            )}
          </button>

          {/* Security note */}
          <div className="flex items-start gap-2 rounded-lg bg-white/[0.02] p-3">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00f0ff]" />
            <p className="text-[11px] leading-relaxed text-slate-500">
              Read-only keys supported. We never withdraw funds. AES-256
              encrypted.
            </p>
          </div>
        </div>
      )}

      {/* OR divider */}
      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/[0.06]" />
        <span className="text-xs font-medium text-slate-500">OR</span>
        <div className="h-px flex-1 bg-white/[0.06]" />
      </div>

      {/* Demo mode button */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            setExchange("demo");
            setApiKey("");
            setApiSecret("");
            setConnectionStatus("idle");
          }}
          className={`
            flex items-center gap-2 rounded-xl border px-6 py-3 text-sm font-medium transition-all
            ${
              exchange === "demo"
                ? "border-[#00f0ff] bg-[#00f0ff]/10 text-[#00f0ff]"
                : "border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]"
            }
          `}
        >
          <Play className="h-4 w-4" />
          Skip — Use Demo Mode
        </button>
      </div>
    </div>
  );

  /* ---------------------------------------------------------------- */
  /*  STEP 3 — Pick a Strategy                                        */
  /* ---------------------------------------------------------------- */

  const strategyCards: {
    id: StrategyOption;
    title: string;
    color: string;
    riskLevel: number;
    monthlyReturn: string;
    maxDrawdown: string;
    bestBot: string;
    description: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "conservative",
      title: "Conservative",
      color: "#00ff88",
      riskLevel: 1,
      monthlyReturn: "5-15%",
      maxDrawdown: "~8%",
      bestBot: "DCA Bot",
      description:
        "Steady growth with minimal risk. Dollar-cost averaging into blue chips.",
      icon: <Shield className="h-6 w-6" />,
    },
    {
      id: "balanced",
      title: "Balanced",
      color: "#00f0ff",
      riskLevel: 3,
      monthlyReturn: "15-40%",
      maxDrawdown: "~15%",
      bestBot: "Signal Bot",
      description:
        "AI-driven entries with moderate risk. Best risk-reward balance.",
      icon: <BarChart3 className="h-6 w-6" />,
    },
    {
      id: "aggressive",
      title: "Aggressive",
      color: "#ff3366",
      riskLevel: 5,
      monthlyReturn: "40%+",
      maxDrawdown: "~25%",
      bestBot: "Grid + Signal combo",
      description:
        "Maximum returns with higher volatility. For experienced traders.",
      icon: <Activity className="h-6 w-6" />,
    },
  ];

  const renderStep3 = () => (
    <div>
      <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">
        Pick a Strategy
      </h2>
      <p className="mb-8 text-center text-sm text-slate-400">
        Choose a risk profile that matches your goals.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {strategyCards.map((card) => {
          const selected = strategy === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setStrategy(card.id)}
              className={`
                group relative rounded-xl border p-6 text-left transition-all duration-300
                ${
                  selected
                    ? "bg-white/[0.06]"
                    : "border-white/[0.06] bg-white/[0.03] hover:border-white/[0.12] hover:bg-white/[0.05]"
                }
              `}
              style={{
                borderColor: selected ? card.color : undefined,
                boxShadow: selected
                  ? `0 0 24px ${card.color}20, 0 0 48px ${card.color}10`
                  : undefined,
              }}
            >
              {/* Checkmark */}
              {selected && (
                <div
                  className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full"
                  style={{ backgroundColor: card.color }}
                >
                  <Check className="h-3.5 w-3.5 text-black" />
                </div>
              )}

              {/* Icon */}
              <div
                className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: `${card.color}15`,
                  color: card.color,
                }}
              >
                {card.icon}
              </div>

              {/* Title */}
              <h3 className="mb-3 text-lg font-semibold text-white">
                {card.title}
              </h3>

              {/* Risk meter */}
              <div className="mb-4">
                <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Risk Level
                </span>
                <RiskMeter level={card.riskLevel} color={card.color} />
              </div>

              {/* Stats */}
              <div className="mb-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Monthly return</span>
                  <span className="font-medium text-white">
                    {card.monthlyReturn}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Max drawdown</span>
                  <span className="font-medium text-white">
                    {card.maxDrawdown}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Best bot</span>
                  <span
                    className="font-medium"
                    style={{ color: card.color }}
                  >
                    {card.bestBot}
                  </span>
                </div>
              </div>

              {/* Description */}
              <p className="text-xs leading-relaxed text-slate-400">
                {card.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );

  /* ---------------------------------------------------------------- */
  /*  STEP 4 — Launch                                                  */
  /* ---------------------------------------------------------------- */

  const getStyleMeta = () => {
    const map: Record<
      string,
      { icon: React.ReactNode; label: string; color: string }
    > = {
      passive: {
        icon: <TrendingUp className="h-5 w-5" />,
        label: "Passive Income",
        color: "#00ff88",
      },
      active: {
        icon: <Zap className="h-5 w-5" />,
        label: "Active Trading",
        color: "#00f0ff",
      },
      learning: {
        icon: <GraduationCap className="h-5 w-5" />,
        label: "Learning First",
        color: "#ffaa00",
      },
    };
    return style ? map[style] : null;
  };

  const getStrategyMeta = () => {
    const card = strategyCards.find((c) => c.id === strategy);
    return card
      ? { label: card.title, risk: card.riskLevel, color: card.color }
      : null;
  };

  const getExchangeLabel = () => {
    if (!exchange) return "None";
    if (exchange === "demo") return "Demo Mode";
    const ex = EXCHANGES.find((e) => e.id === exchange);
    return ex?.label ?? exchange;
  };

  const renderStep4 = () => {
    const styleMeta = getStyleMeta();
    const strategyMeta = getStrategyMeta();
    const isDemo = exchange === "demo";

    return (
      <div>
        <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">
          Ready to Launch
        </h2>
        <p className="mb-8 text-center text-sm text-slate-400">
          Review your setup and start trading.
        </p>

        {/* Summary card */}
        <div className="mx-auto mb-8 max-w-md rounded-xl border border-white/[0.06] bg-white/[0.03] p-6">
          {/* Style */}
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm text-slate-400">Trading Style</span>
            <div className="flex items-center gap-2">
              {styleMeta && (
                <span style={{ color: styleMeta.color }}>{styleMeta.icon}</span>
              )}
              <span className="font-medium text-white">
                {styleMeta?.label ?? "—"}
              </span>
            </div>
          </div>

          {/* Exchange */}
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm text-slate-400">Exchange</span>
            <span
              className={`font-medium ${isDemo ? "text-[#ffaa00]" : "text-white"}`}
            >
              {getExchangeLabel()}
            </span>
          </div>

          {/* Strategy */}
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm text-slate-400">Strategy</span>
            <div className="flex items-center gap-3">
              <span
                className="font-medium"
                style={{ color: strategyMeta?.color }}
              >
                {strategyMeta?.label ?? "—"}
              </span>
              {strategyMeta && (
                <RiskMeter
                  level={strategyMeta.risk}
                  color={strategyMeta.color}
                />
              )}
            </div>
          </div>

          {/* Divider */}
          <div className="my-5 h-px bg-white/[0.06]" />

          {/* Action buttons */}
          <div className="space-y-3">
            <button
              type="button"
              disabled={isDemo}
              onClick={() => handleComplete("live")}
              className={`
                flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition-all
                ${
                  isDemo
                    ? "cursor-not-allowed bg-white/[0.05] text-slate-500"
                    : "bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white shadow-lg shadow-[#00f0ff]/20 hover:shadow-[#00f0ff]/30"
                }
              `}
            >
              <Rocket className="h-4 w-4" />
              Deploy Live Bot
            </button>

            <button
              type="button"
              onClick={() => handleComplete("paper")}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-6 py-3.5 text-sm font-semibold text-slate-200 transition-all hover:bg-white/[0.1]"
            >
              <FileText className="h-4 w-4" />
              Start Paper Trading
            </button>
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            You can always switch later
          </p>
        </div>
      </div>
    );
  };

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      {/* Progress */}
      <ProgressBar step={step} />

      {/* Step content */}
      <FadeIn show={visibleStep === 1 && step === 1}>{renderStep1()}</FadeIn>
      <FadeIn show={visibleStep === 2 && step === 2}>{renderStep2()}</FadeIn>
      <FadeIn show={visibleStep === 3 && step === 3}>{renderStep3()}</FadeIn>
      <FadeIn show={visibleStep === 4 && step === 4}>{renderStep4()}</FadeIn>

      {/* Navigation footer */}
      <div className="mt-8 flex items-center justify-between">
        {/* Back */}
        <div>
          {step > 1 && step < 4 && (
            <button
              type="button"
              onClick={goBack}
              className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-slate-300 transition-all hover:bg-white/[0.1]"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          )}
          {step === 4 && (
            <button
              type="button"
              onClick={goBack}
              className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-slate-300 transition-all hover:bg-white/[0.1]"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          )}
        </div>

        {/* Skip to Dashboard */}
        <button
          type="button"
          onClick={() =>
            onComplete?.({
              style: style ?? "passive",
              exchange: exchange ?? "demo",
              apiKey: "",
              apiSecret: "",
              strategy: strategy ?? "balanced",
              deployMode: "paper",
            })
          }
          className="flex items-center gap-1 text-xs text-slate-500 transition-colors hover:text-slate-300"
        >
          Skip to Dashboard <ArrowRight className="h-3 w-3" />
        </button>

        {/* Next */}
        <div>
          {step < 4 && (
            <button
              type="button"
              disabled={!canAdvance[step]}
              onClick={goNext}
              className={`
                flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all
                ${
                  canAdvance[step]
                    ? "bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white shadow-lg shadow-[#00f0ff]/20 hover:shadow-[#00f0ff]/30"
                    : "cursor-not-allowed bg-white/[0.05] text-slate-500"
                }
              `}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default OnboardingWizard;
