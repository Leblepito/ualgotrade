/**
 * TradingView Charting Library integration for u2Algo.
 *
 * Usage:
 *   import dynamic from "next/dynamic";
 *   const TVChart = dynamic(
 *     () => import("@/components/chart/TVChartContainer").then(m => m.TVChartContainer),
 *     { ssr: false }
 *   );
 *
 * Setup:
 *   1. Get access: https://tradingview.com/charting-library-docs/latest
 *   2. npm install charting_library@git@github.com:tradingview/charting_library.git
 *   3. bash scripts/setup-charting-library.sh
 */

export { BinanceDatafeed } from "./datafeed";
