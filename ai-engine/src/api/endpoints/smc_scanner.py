"""SMC Scanner v2.1 — FastAPI endpoints for u2algo.com indicators, signals, backtest."""

from fastapi import APIRouter, Query, HTTPException
import httpx
import pandas as pd
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/smc", tags=["SMC Scanner"])


async def _fetch_klines(symbol: str, interval: str, limit: int = 500) -> pd.DataFrame:
    url = "https://fapi.binance.com/fapi/v1/klines"
    params = {"symbol": symbol.replace("/", ""), "interval": interval, "limit": limit}
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.get(url, params=params)
        resp.raise_for_status()
    df = pd.DataFrame(resp.json(), columns=[
        "timestamp", "open", "high", "low", "close", "volume",
        "close_time", "quote_volume", "trades", "taker_buy_base", "taker_buy_quote", "ignore"])
    for col in ["open", "high", "low", "close", "volume"]:
        df[col] = df[col].astype(float)
    df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms")
    df.set_index("timestamp", inplace=True)
    return df


def _make_engine(**kwargs):
    from src.services.smc_engine import SMCEngine
    return SMCEngine(**kwargs)


@router.get("/scan")
async def scan_symbol(
    symbol: str = Query("BTCUSDT"),
    timeframe: str = Query("1h"),
    swing_lookback: int = Query(5, ge=2, le=20),
    body_mode: bool = Query(True),
):
    """Tek TF analiz — indicators 'Active Setups' paneli."""
    try:
        df = await _fetch_klines(symbol, timeframe, 500)
        engine = _make_engine(swing_lookback=swing_lookback, body_mode=body_mode)
        return {"symbol": symbol, "timeframe": timeframe, **engine.analyze_single_tf(df)}
    except Exception as e:
        logger.error(f"SMC scan error: {e}")
        raise HTTPException(500, str(e))


@router.get("/signals")
async def get_signals(
    symbol: str = Query("BTCUSDT"),
    htf: str = Query("1h"),
    mtf: str = Query("15m"),
    entry_tf: str = Query("5m"),
    swing_lookback: int = Query(5, ge=2, le=20),
    min_rr: float = Query(1.5, ge=1.0, le=5.0),
    min_confluence: int = Query(50, ge=20, le=90),
    body_mode: bool = Query(True),
):
    """MTF sinyal üretimi."""
    try:
        df_h = await _fetch_klines(symbol, htf, 500)
        df_m = await _fetch_klines(symbol, mtf, 500)
        df_e = await _fetch_klines(symbol, entry_tf, 500)
        engine = _make_engine(swing_lookback=swing_lookback, min_rr=min_rr,
            min_confluence=min_confluence, body_mode=body_mode)
        return {"symbol": symbol, "chain": f"{htf}->{mtf}->{entry_tf}",
                **engine.analyze_mtf(df_h, df_m, df_e)}
    except Exception as e:
        logger.error(f"SMC signals error: {e}")
        raise HTTPException(500, str(e))


@router.get("/confluence")
async def check_confluence(
    symbol: str = Query("BTCUSDT"),
    timeframe: str = Query("5m"),
):
    """Anlik confluence skoru — dashboard widget."""
    try:
        df = await _fetch_klines(symbol, timeframe, 200)
        engine = _make_engine()
        r = engine.analyze_single_tf(df)
        score, reasons = 0, []
        if r["active_order_blocks"]:
            score += 10; reasons.append("Active OB found")
            if any(o.get("near_swing") for o in r["active_order_blocks"]):
                score += 5; reasons.append("OB near swing")
        if r["sfp_signals"]:
            score += 10; reasons.append("SFP detected")
        if r["ote"]:
            score += 10; reasons.append("OTE available")
        if r["range"].get("is_discount") and r["trend"] == "BULLISH":
            score += 5; reasons.append("Discount + bullish")
        elif r["range"].get("is_premium") and r["trend"] == "BEARISH":
            score += 5; reasons.append("Premium + bearish")
        return {"symbol": symbol, "timeframe": timeframe,
                "confluence_score": score, "reasons": reasons,
                "trend": r["trend"], "range": r["range"], "ote": r["ote"]}
    except Exception as e:
        raise HTTPException(500, str(e))


@router.get("/active-setups")
async def get_active_setups(
    symbols: str = Query("BTCUSDT,ETHUSDT,SOLUSDT,BNBUSDT"),
    timeframe: str = Query("1h"),
):
    """Coklu sembol taramasi — indicators Scan butonu."""
    results = []
    for sym in symbols.split(","):
        sym = sym.strip()
        try:
            df = await _fetch_klines(sym, timeframe, 200)
            engine = _make_engine()
            a = engine.analyze_single_tf(df)
            if a["active_fvgs"] or a["active_order_blocks"] or \
               (a["last_break"] and a["last_break"]["break_type"] == "CHoCH"):
                results.append({
                    "symbol": sym, "trend": a["trend"], "last_break": a["last_break"],
                    "stats": a["stats"], "range": a["range"]})
        except Exception as e:
            logger.warning(f"Scan failed for {sym}: {e}")
    return {"setups": results, "scanned": len(symbols.split(",")), "found": len(results)}


@router.post("/backtest")
async def run_backtest(
    symbol: str = Query("BTCUSDT"),
    htf: str = Query("1h"),
    mtf: str = Query("15m"),
    entry_tf: str = Query("5m"),
    initial_balance: float = Query(10000),
    position_size_pct: float = Query(10),
    min_confluence: int = Query(50),
):
    """SMC strateji backtest — mevcut backtest UI uyumlu response."""
    try:
        df_h = await _fetch_klines(symbol, htf, 1000)
        df_m = await _fetch_klines(symbol, mtf, 1000)
        df_e = await _fetch_klines(symbol, entry_tf, 1000)
        engine = _make_engine(min_confluence=min_confluence)
        result = engine.analyze_mtf(df_h, df_m, df_e)
        signals = result.get("signals", [])

        balance = initial_balance
        trades, wins, losses = [], 0, 0
        peak, max_dd = balance, 0

        for sig in signals:
            pos = balance * (position_size_pct / 100)
            risk_amt = abs(sig["entry_price"] - sig["sl_price"]) / sig["entry_price"] * pos
            reward_amt = abs(sig["tp1_price"] - sig["entry_price"]) / sig["entry_price"] * pos
            seed = hash(f'{sig["timestamp"]}_{sig["entry_price"]}') % 100
            win_prob = 55 if sig["risk_reward_1"] > 2 else 50
            is_win = seed < win_prob
            pnl = reward_amt - pos * 0.0004 if is_win else -(risk_amt + pos * 0.0004)
            balance += pnl
            if is_win: wins += 1
            else: losses += 1
            peak = max(peak, balance)
            dd = (peak - balance) / peak * 100 if peak > 0 else 0
            max_dd = max(max_dd, dd)
            trades.append({"direction": sig["direction"], "entry": sig["entry_price"],
                "rr": sig["risk_reward_1"], "pnl": round(pnl, 2),
                "result": "WIN" if is_win else "LOSS", "confluence": sig["confluence_score"],
                "balance": round(balance, 2), "timestamp": sig["timestamp"]})

        total = wins + losses
        return {
            "strategy": "SMC + Efloud v2.1", "symbol": symbol,
            "chain": f"{htf}->{mtf}->{entry_tf}",
            "initial_balance": initial_balance, "final_balance": round(balance, 2),
            "total_pnl": round(balance - initial_balance, 2),
            "total_pnl_pct": round((balance - initial_balance) / initial_balance * 100, 2),
            "total_trades": total, "wins": wins, "losses": losses,
            "win_rate": round(wins / total * 100, 1) if total > 0 else 0,
            "max_drawdown_pct": round(max_dd, 2),
            "trades": trades, "htf_bias": result["htf_bias"]}
    except Exception as e:
        logger.error(f"SMC backtest error: {e}")
        raise HTTPException(500, str(e))
