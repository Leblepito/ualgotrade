"use client";

import { useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Radio,
  Wallet,
  Bot,
} from "lucide-react";
import { useTradingHub } from "@/contexts/TradingHubContext";
import { useI18n } from "@/lib/i18n/useI18n";
import { postApi } from "@/lib/fetcher";
import { useUser } from "@/hooks/useUser";
import TradingOverviewTab from "./TradingOverviewTab";
import TradingSignalsTab from "./TradingSignalsTab";
import TradingPositionsTab from "./TradingPositionsTab";
import TradingBotControlTab from "./TradingBotControlTab";

/* ── Tab definitions ───────────────────────────────────────────────── */

type TabKey = "overview" | "signals" | "positions" | "bot" | "settings";

const TAB_KEYS: { key: TabKey; i18nKey: string; icon: typeof LayoutDashboard }[] = [
  { key: "overview", i18nKey: "trading.hub.tab.overview", icon: LayoutDashboard },
  { key: "signals", i18nKey: "trading.hub.tab.signals", icon: Radio },
  { key: "positions", i18nKey: "trading.hub.tab.positions", icon: Wallet },
  { key: "bot", i18nKey: "trading.hub.tab.botControl", icon: Bot },
];

/* ── Main Component ────────────────────────────────────────────────── */

export default function TradingHubClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialTab = (searchParams.get("tab") as TabKey) || "overview";
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);

  const hub = useTradingHub();
  const { t } = useI18n();
  const { isAdmin } = useUser();

  const isTestnet = hub.isDemo;
  const [togglingMode, setTogglingMode] = useState(false);

  const toggleMode = useCallback(async () => {
    if (!isAdmin) return;
    setTogglingMode(true);
    try {
      await postApi("/api/bot?action=config", { binance_testnet: !isTestnet });
    } catch {
      // silent
    } finally {
      setTogglingMode(false);
    }
  }, [isAdmin, isTestnet]);

  const switchTab = useCallback(
    (tab: TabKey) => {
      setActiveTab(tab);
      const url = tab === "overview" ? "/trading" : `/trading?tab=${tab}`;
      router.replace(url, { scroll: false });
    },
    [router],
  );

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white font-display">
              {t("trading.hub.title")}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {t("trading.hub.subtitle")}
            </p>
          </div>

          {/* Status indicators */}
          <div className="hidden sm:flex items-center gap-3">
            {/* Paper / Live mode toggle — admin only */}
            {isAdmin && isTestnet !== undefined && (
              <div className="flex items-center gap-0.5 p-0.5 rounded-lg border border-white/[0.06] bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => { if (!isTestnet) toggleMode(); }}
                  disabled={togglingMode || !!isTestnet}
                  className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
                    isTestnet
                      ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                      : "text-slate-500 hover:text-slate-300"
                  } disabled:cursor-default`}
                >
                  PAPER
                </button>
                <button
                  type="button"
                  onClick={() => { if (isTestnet) toggleMode(); }}
                  disabled={togglingMode || !isTestnet}
                  className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
                    !isTestnet
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "text-slate-500 hover:text-slate-300"
                  } disabled:cursor-default`}
                >
                  LIVE
                </button>
              </div>
            )}

            {/* Bot status pill */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                hub.isBotRunning
                  ? "bg-[#00ff88]/10 text-[#00ff88] border-[#00ff88]/20"
                  : "bg-white/[0.03] text-slate-400 border-white/[0.06]"
              }`}
            >
              <div
                className={`w-1.5 h-1.5 rounded-full ${
                  hub.isBotRunning ? "bg-[#00ff88] animate-pulse" : "bg-slate-500"
                }`}
              />
              {hub.isBotRunning ? t("trading.hub.botRunning") : t("trading.hub.botStopped")}
            </div>

            {/* WS status pill */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                hub.wsStatus === "connected"
                  ? "bg-[#00f0ff]/10 text-[#00f0ff] border-[#00f0ff]/20"
                  : "bg-white/[0.03] text-slate-400 border-white/[0.06]"
              }`}
            >
              <div
                className={`w-1.5 h-1.5 rounded-full ${
                  hub.wsStatus === "connected" ? "bg-[#00f0ff]" : "bg-slate-500"
                }`}
              />
              {hub.wsStatus === "connected" ? t("trading.hub.live") : t("trading.hub.offline")}
            </div>

            {/* Signal count */}
            {hub.signalCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[10px] font-bold text-[#00f0ff] tabular-nums">
                {t("trading.hub.signals_count", { count: hub.signalCount })}
              </span>
            )}
          </div>
        </div>

        {/* ── Tab Navigation ── */}
        <div className="flex items-center gap-1 mb-6 p-1 rounded-xl bg-white/[0.02] border border-white/[0.06] overflow-x-auto">
          {TAB_KEYS.map(({ key, i18nKey, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => switchTab(key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === key
                  ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t(i18nKey)}
              {/* Badge for positions tab */}
              {key === "positions" && hub.openPositionCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#00ff88]/15 text-[#00ff88] text-[10px] font-bold tabular-nums">
                  {hub.openPositionCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── Kill Switch Banner ── */}
        {hub.killSwitch && (
          <div className="rounded-xl border border-[#ff3366]/30 bg-[#ff3366]/10 p-4 mb-6 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-[#ff3366] animate-pulse" />
            <div>
              <p className="text-sm font-bold text-[#ff3366]">{t("trading.hub.killSwitch")}</p>
              <p className="text-xs text-slate-400">
                {hub.botStatus?.kill_switch_reason || t("trading.hub.killSwitchDefault")}
              </p>
            </div>
          </div>
        )}

        {/* ── Paper Trading Banner ── */}
        {isTestnet && (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/30">
                PAPER
              </span>
              <p className="text-xs text-amber-400 font-medium">
                PAPER TRADING — Gercek para kullanilmiyor
              </p>
            </div>
            <span className="text-[10px] text-amber-500/60 hidden sm:block">
              Binance Testnet • Simule edilmis islemler
            </span>
          </div>
        )}

        {/* ── Tab Content ── */}
        <div className="min-h-[60vh]">
          {activeTab === "overview" && <TradingOverviewTab />}
          {activeTab === "signals" && <TradingSignalsTab />}
          {activeTab === "positions" && <TradingPositionsTab />}
          {activeTab === "bot" && <TradingBotControlTab />}
        </div>
      </div>
    </div>
  );
}
