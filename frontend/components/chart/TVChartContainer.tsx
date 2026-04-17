"use client";

/**
 * TVChartContainer — TradingView Charting Library wrapper for u2Algo.
 *
 * Prerequisites:
 *   1. Get access to the private TradingView charting_library repo
 *   2. Run: npm run setup:charting-library (copies files to public/static/)
 *   3. The library files must exist at public/static/charting_library/
 *
 * Usage:
 *   import dynamic from "next/dynamic";
 *   const TVChart = dynamic(
 *     () => import("@/components/chart/TVChartContainer").then(m => m.TVChartContainer),
 *     { ssr: false }
 *   );
 *   <TVChart symbol="BTCUSDT" interval="60" />
 */

import { useEffect, useRef, useState } from "react";
import { BinanceDatafeed } from "@/lib/tradingview/datafeed";

interface TVChartContainerProps {
  symbol?: string;
  interval?: string;
  theme?: "Dark" | "Light";
  className?: string;
  autosize?: boolean;
  onReady?: () => void;
}

// Singleton datafeed instance (shared across chart instances)
let sharedDatafeed: BinanceDatafeed | null = null;

function getDatafeed(): BinanceDatafeed {
  if (!sharedDatafeed) {
    sharedDatafeed = new BinanceDatafeed();
  }
  return sharedDatafeed;
}

export function TVChartContainer({
  symbol = "BTCUSDT",
  interval = "60",
  theme = "Dark",
  className = "",
  autosize = true,
  onReady,
}: TVChartContainerProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const tvWidgetRef = useRef<{ remove: () => void; setSymbol: (symbol: string, interval: string) => void; onChartReady: (cb: () => void) => void } | null>(null);
  const [libraryReady, setLibraryReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if the library files exist
  useEffect(() => {
    fetch("/static/charting_library/charting_library.js", { method: "HEAD" })
      .then((res) => {
        if (res.ok) {
          setLibraryReady(true);
        } else {
          setError(
            "TradingView Charting Library not found. Run: npm run setup:charting-library",
          );
        }
      })
      .catch(() => {
        setError(
          "TradingView Charting Library not found at /static/charting_library/",
        );
      });
  }, []);

  // Initialize the widget
  useEffect(() => {
    if (!libraryReady || !chartContainerRef.current) return;

    let cancelled = false;

    async function initWidget() {
      try {
        // Dynamic import — variable path bypasses TS module resolution
        // (library is private, not available at build time)
        const libPath = "/static/charting_library/charting_library.esm.js";
        const mod = await import(/* webpackIgnore: true */ libPath);
        const widget = mod.widget ?? mod.default?.widget ?? mod.default;

        if (cancelled || !chartContainerRef.current) return;

        const widgetOptions = {
          container: chartContainerRef.current,
          library_path: "/static/charting_library/",
          datafeed: getDatafeed(),
          symbol,
          interval,
          locale: "en",
          theme,
          autosize,
          fullscreen: false,

          // u2Algo dark theme overrides
          overrides: {
            "paneProperties.background": "#0a0a0f",
            "paneProperties.backgroundType": "solid",
            "paneProperties.vertGridProperties.color": "rgba(255,255,255,0.03)",
            "paneProperties.horzGridProperties.color": "rgba(255,255,255,0.03)",
            "scalesProperties.textColor": "#94a3b8",
            "scalesProperties.lineColor": "rgba(255,255,255,0.06)",
            "mainSeriesProperties.candleStyle.upColor": "#00ff88",
            "mainSeriesProperties.candleStyle.downColor": "#ff3366",
            "mainSeriesProperties.candleStyle.borderUpColor": "#00ff88",
            "mainSeriesProperties.candleStyle.borderDownColor": "#ff3366",
            "mainSeriesProperties.candleStyle.wickUpColor": "#00ff88",
            "mainSeriesProperties.candleStyle.wickDownColor": "#ff3366",
          },

          // Toolbar and features
          disabled_features: [
            "use_localstorage_for_settings",
            "header_symbol_search", // We provide our own symbol selector
            "header_compare",
            "header_undo_redo",
            "border_around_the_chart",
          ],
          enabled_features: [
            "study_templates",
            "side_toolbar_in_fullscreen_mode",
            "hide_left_toolbar_by_default",
          ],

          // Time zone
          timezone: "Etc/UTC",

          // Studies (built-in indicators)
          studies_overrides: {
            "volume.volume.color.0": "#ff336640",
            "volume.volume.color.1": "#00ff8840",
          },

          // Custom CSS for u2Algo branding
          custom_css_url: "/static/tradingview-custom.css",

          // Save/load (optional — can be connected to backend later)
          charts_storage_url: undefined,
          charts_storage_api_version: undefined,
          client_id: "u2algo",
          user_id: "public_user",

          // Loading screen
          loading_screen: {
            backgroundColor: "#0a0a0f",
            foregroundColor: "#00f0ff",
          },
        };

        const tvWidget = new widget(widgetOptions) as { remove: () => void; setSymbol: (symbol: string, interval: string) => void; onChartReady: (cb: () => void) => void };
        tvWidgetRef.current = tvWidget;

        tvWidget.onChartReady(() => {
          if (cancelled) return;
          onReady?.();
        });
      } catch (err) {
        if (!cancelled) {
          setError(`Failed to load TradingView widget: ${err}`);
        }
      }
    }

    initWidget();

    return () => {
      cancelled = true;
      if (tvWidgetRef.current) {
        try {
          tvWidgetRef.current.remove();
        } catch {
          // Widget already removed
        }
        tvWidgetRef.current = null;
      }
    };
  }, [libraryReady, symbol, interval, theme, autosize, onReady]);

  // Update symbol without recreating widget
  useEffect(() => {
    if (tvWidgetRef.current && libraryReady) {
      try {
        tvWidgetRef.current.setSymbol(symbol, interval);
      } catch {
        // Widget not ready yet
      }
    }
  }, [symbol, interval, libraryReady]);

  if (error) {
    return (
      <div
        className={`flex items-center justify-center bg-white/[0.02] border border-white/[0.06] rounded-xl p-8 ${className}`}
      >
        <div className="text-center space-y-3 max-w-md">
          <div className="text-2xl">📊</div>
          <h3 className="text-white font-display font-semibold">
            TradingView Chart
          </h3>
          <p className="text-slate-400 text-sm leading-relaxed">{error}</p>
          <div className="text-[10px] text-slate-500 font-mono bg-black/30 rounded-lg p-3 text-left">
            <div>1. Get access: tradingview.com/charting-library</div>
            <div>
              2. Add to package.json: &quot;charting_library&quot;:
              &quot;git@github.com:tradingview/charting_library.git&quot;
            </div>
            <div>3. Run: npm run setup:charting-library</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={chartContainerRef}
      className={`w-full h-full min-h-[400px] ${className}`}
    />
  );
}

export default TVChartContainer;
