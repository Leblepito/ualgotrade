#!/usr/bin/env python3
"""
Quick demo: Run the EW+SMC bot in paper mode against live Binance data.
Usage: python3 demo_bot.py
"""
import asyncio
import sys
import os
import time
import logging

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "ai-engine"))
os.environ.setdefault("U2ALGO_DATABASE_URL", "")
os.environ.setdefault("U2ALGO_BINANCE_API_KEY", "")
os.environ.setdefault("U2ALGO_BINANCE_API_SECRET", "")
os.environ.setdefault("U2ALGO_TELEGRAM_BOT_TOKEN", "")
os.environ.setdefault("U2ALGO_TELEGRAM_CHAT_ID", "")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("demo")


async def main():
    from src.services.ew_smc_bot import EWSMCBot, BotConfig, BotMode

    config = BotConfig(
        mode=BotMode.PAPER,
        symbols=["BTCUSDT", "ETHUSDT"],
        timeframes=["4h", "1h"],
        scan_interval_seconds=10,  # 10 sec for demo
        min_confidence=0.40,       # lower threshold for demo
        min_risk_reward=1.2,       # lower threshold for demo
        max_daily_trades=8,
        max_open_positions=3,
        max_drawdown_pct=5.0,
        monthly_target_pct=5.0,
    )

    bot = EWSMCBot(config)

    print()
    print("=" * 60)
    print("  EW+SMC Trading Bot - DEMO (Paper Mode)")
    print("=" * 60)
    print(f"  Symbols:    {', '.join(config.symbols)}")
    print(f"  Timeframes: {', '.join(config.timeframes)}")
    print(f"  Portfolio:  $10,000")
    print(f"  Mode:       PAPER (no real trades)")
    print(f"  Scan:       Every {config.scan_interval_seconds}s")
    print("=" * 60)
    print()

    # Start bot
    await bot.start(portfolio_usdt=10000.0)

    # Let it run for a few scans
    try:
        scans = 0
        while scans < 3:  # 3 scan cycles for demo
            await asyncio.sleep(config.scan_interval_seconds)
            scans += 1

            status = bot.get_status()
            print(f"\n--- Scan #{scans} ---")
            print(f"  Portfolio:  ${status['portfolio_usdt']:,.2f}")
            print(f"  Total PnL:  ${status['total_pnl']:+,.2f} ({status['total_pnl_pct']:+.2f}%)")
            print(f"  Daily PnL:  ${status['daily_pnl']:+,.2f}")
            print(f"  Monthly PnL:${status['monthly_pnl']:+,.2f}")
            print(f"  Win/Loss:   {status['win_count']}/{status['loss_count']} ({status['win_rate']:.1f}%)")
            print(f"  PF:         {status['profit_factor']:.2f}")
            print(f"  Active:     {status['active_trades']} | Closed: {status['closed_trades']}")
            print(f"  Signals:    {status['signals_generated']}")
            print(f"  Drawdown:   {status['current_drawdown_pct']:.2f}%")

            if status.get("setup_breakdown"):
                print("  Setup Breakdown:")
                for st, data in status["setup_breakdown"].items():
                    print(f"    {st}: {data['count']} trades, {data['win_rate']}% WR, ${data['pnl']:.2f}")

    except KeyboardInterrupt:
        print("\n\nStopping...")

    # Stop bot
    summary = await bot.stop()

    print()
    print("=" * 60)
    print("  FINAL RESULTS")
    print("=" * 60)
    print(f"  Trades:       {summary['total_trades']} (W:{summary['wins']} L:{summary['losses']})")
    print(f"  Win Rate:     {summary['win_rate']:.1f}%")
    print(f"  Total PnL:    ${summary['total_pnl']:+,.2f} ({summary['total_pnl_pct']:+.2f}%)")
    print(f"  Profit Factor:{summary['profit_factor']:.2f}")
    print(f"  Avg Win:      ${summary['avg_win']:.2f}")
    print(f"  Avg Loss:     ${summary['avg_loss']:.2f}")
    print(f"  Max Drawdown: {summary['max_drawdown_pct']:.2f}%")
    print(f"  Portfolio:    ${summary['portfolio_usdt']:,.2f}")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
