"""Bot Telegram notifications — all alert message builders.

Single place for all bot alert formatting. No business logic here,
only message construction and send_alert calls.
"""

import logging

from src.services.telegram_notifier import send_alert

logger = logging.getLogger(__name__)


async def notify_new_trade(
    trade, setup: dict, config, sl_tp_ok: bool,
    actual_sl: float, actual_tp1: float, actual_tp2: float,
    timeframe: str,
):
    """Alert for a new bot-generated trade with full algorithm details and reasoning."""
    try:
        from datetime import datetime, timezone
        from src.config import settings

        # Filter: only send high-quality trade alerts to Telegram
        _confidence = setup.get("confidence", 0)
        _ep_check = trade.entry_price
        _sl_check = actual_sl or 0
        _tp1_check = actual_tp1 or 0
        _sl_dist = abs(_sl_check - _ep_check) / max(0.0001, _ep_check) * 100 if _sl_check else 0
        _tp1_dist = abs(_tp1_check - _ep_check) / max(0.0001, _ep_check) * 100 if _tp1_check else 0
        _rr_check = _tp1_dist / max(0.01, _sl_dist) if _sl_dist > 0 else 0
        from src.services.telegram_notifier import should_send_to_telegram
        if not await should_send_to_telegram(trade.symbol, _confidence, _rr_check):
            return

        _dir = setup["direction"]
        _is_long = _dir == "LONG"
        de = "\U0001f4c8" if _is_long else "\U0001f4c9"
        coin = trade.symbol.replace("USDT", "").replace("USDC", "")
        _ep = trade.entry_price
        _sl_pct = abs(actual_sl - _ep) / max(0.0001, _ep) * 100 if actual_sl else 0
        _tp1_pct = abs(actual_tp1 - _ep) / max(0.0001, _ep) * 100 if actual_tp1 else 0
        _tp2_pct = abs(actual_tp2 - _ep) / max(0.0001, _ep) * 100 if actual_tp2 else 0
        _rr = _tp1_pct / max(0.01, _sl_pct) if _sl_pct > 0 else 0
        _notional = trade.quantity * _ep
        _sl_sign = "-" if _is_long else "+"
        _tp_sign = "+" if _is_long else "-"
        _now = datetime.now(timezone.utc).strftime("%H:%M UTC")

        # Reasoning — detailed breakdown
        _reasons = setup.get("reasoning", [])
        _setup_type = setup.get("setup_type", "unknown")

        # Build human-readable entry explanation
        _entry_explanation = _build_entry_explanation(_setup_type, _dir, _reasons, timeframe, _ep)

        # Build SL/TP explanation
        _sl_explanation = _build_sl_explanation(_setup_type, _dir, actual_sl, _ep, _sl_pct, sl_tp_ok)
        _tp_explanation = _build_tp_explanation(_setup_type, _dir, actual_tp1, actual_tp2, _ep, _tp1_pct, _tp2_pct)

        _reason_text = "\n".join(f"  \u2022 {r}" for r in _reasons[:5]) if _reasons else "  (no reasoning)"
        _indicators = ", ".join(config.enabled_indicators) if config.enabled_indicators else "default"
        _hedge_info = f"\nHedge Mode: <code>{trade.position_side}</code>" if config.hedge_mode else ""
        _sl_src = "EW+SMC analysis" if sl_tp_ok else "fallback %"

        _active_count = 0
        _portfolio = 0
        try:
            from src.services.ew_smc_bot import _bot_instance
            if _bot_instance:
                _active_count = len(_bot_instance.state.active_trades)
                _portfolio = _bot_instance.state.portfolio_usdt
        except Exception:
            pass

        msg = (
            f"{de} <b>NEW {_dir} {trade.symbol} ({timeframe}) \u2014 {_now}</b>\n"
            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
            f"\U0001f9e0 <b>Neden girdim?</b>\n"
            f"{_entry_explanation}\n"
            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
            f"<b>Algorithm:</b> <code>{_setup_type}</code>\n"
            f"<b>Confidence:</b> <code>{setup['confidence']:.0%}</code> | R:R: <code>{_rr:.1f}x</code>\n"
            f"<b>Score:</b> <code>{setup.get('score', 0):.1f}</code>\n"
            f"<b>Indicators:</b> <code>{_indicators}</code>\n"
            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
            f"Entry: <code>${_ep:,.4f}</code>\n"
            f"Size: <code>{trade.quantity:.4f} {coin} (${_notional:,.2f})</code>\n"
            f"Leverage: <code>{config.leverage}x</code> | Market: <code>{config.market_type}</code>{_hedge_info}\n"
            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
            f"\U0001f6e1 <b>Neden bu seviyelere emir attim?</b>\n"
            f"{_sl_explanation}\n"
            f"{_tp_explanation}\n"
            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
            f"SL: <code>${actual_sl:,.4f} ({_sl_sign}{_sl_pct:.1f}%)</code> [{_sl_src}]\n"
        )
        if actual_tp1:
            msg += f"TP1: <code>${actual_tp1:,.4f} ({_tp_sign}{_tp1_pct:.1f}%)</code> \u2014 60%\n"
        if actual_tp2:
            msg += f"TP2: <code>${actual_tp2:,.4f} ({_tp_sign}{_tp2_pct:.1f}%)</code> \u2014 40%\n"
        msg += (
            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
            f"<b>Teknik Analiz:</b>\n{_reason_text}\n"
            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
            f"Portfolio: <code>${_portfolio:,.2f}</code> | Active: <code>{_active_count}</code>\n"
            f"{'\u2705 SL+TP OK' if sl_tp_ok else '\u26a0\ufe0f NO SL/TP'} | "
            f"{'\U0001f52c TESTNET' if settings.binance_testnet else '\U0001f4b9 LIVE'}"
        )
        await send_alert(msg)
    except Exception as e:
        logger.warning("notify_new_trade failed: %s", e)


def _build_entry_explanation(setup_type: str, direction: str, reasons: list, tf: str, entry: float) -> str:
    """Build human-readable explanation of why this trade was entered."""
    parts = []
    st = setup_type.lower()

    if "wave3" in st or "wave_3" in st:
        parts.append(f"  Elliott Wave 3 impulse tespit edildi ({tf} timeframe)")
        parts.append(f"  Wave 3 en guclu hareket dalgasidir \u2014 {direction} yonunde momentum var")
    elif "wave5" in st or "wave_5" in st:
        parts.append(f"  Elliott Wave 5 tamamlanma sinyali ({tf} timeframe)")
        parts.append(f"  Son impulse dalgasi \u2014 trend devami bekleniyor")
    elif "corrective" in st or "fvg" in st:
        parts.append(f"  Fair Value Gap (FVG) duzeltme bolgesi ({tf} timeframe)")
        parts.append(f"  Fiyat dengesizlik bolgesine geri dondu \u2014 {direction} tepki bekleniyor")
    elif "breaker" in st:
        parts.append(f"  Breaker Block tespit edildi ({tf} timeframe)")
        parts.append(f"  Kirilmis destek/direnc bolgesi yeniden test ediliyor")
    elif "ob" in st or "order_block" in st:
        parts.append(f"  Order Block bolgesi ({tf} timeframe)")
        parts.append(f"  Buyuk oyuncularin emir biraktigi bolge \u2014 {direction} tepki bekleniyor")
    else:
        parts.append(f"  EW+SMC konfluans sinyali ({tf} timeframe)")
        parts.append(f"  Coklu gosterge uyumu ile {direction} giris yapildi")

    # Add context from reasoning list
    for r in (reasons or [])[:2]:
        if isinstance(r, str) and len(r) > 5:
            parts.append(f"  \u2192 {r}")

    return "\n".join(parts)


def _build_sl_explanation(setup_type: str, direction: str, sl: float, entry: float, sl_pct: float, from_analysis: bool) -> str:
    """Build explanation for SL placement."""
    if not from_analysis:
        return f"  SL: Fallback %3 mesafe \u2014 analiz SL hesaplayamadi"
    st = setup_type.lower()
    if "wave" in st:
        return f"  SL: Wave invalidation noktasi \u2014 dalga yapisi bozulursa ({sl_pct:.1f}% risk)"
    elif "ob" in st or "order_block" in st or "breaker" in st:
        return f"  SL: Order Block/Breaker altina \u2014 bolge kirilirsa setup gecersiz ({sl_pct:.1f}% risk)"
    elif "fvg" in st:
        return f"  SL: FVG bolgesinin altina \u2014 dengesizlik dolmazsa ({sl_pct:.1f}% risk)"
    return f"  SL: EW+SMC analiz seviyesi ({sl_pct:.1f}% risk)"


def _build_tp_explanation(setup_type: str, direction: str, tp1: float, tp2: float, entry: float, tp1_pct: float, tp2_pct: float) -> str:
    """Build explanation for TP placement."""
    st = setup_type.lower()
    if "wave" in st:
        return (
            f"  TP1: Bir sonraki dalga hedefi ({tp1_pct:.1f}% kar) \u2014 pozisyonun %60'i\n"
            f"  TP2: Dalga uzantisi hedefi ({tp2_pct:.1f}% kar) \u2014 pozisyonun %40'i"
        )
    elif "ob" in st or "breaker" in st or "fvg" in st:
        return (
            f"  TP1: Yakin likidite bolgesi ({tp1_pct:.1f}% kar) \u2014 pozisyonun %60'i\n"
            f"  TP2: Uzak likidite bolgesi ({tp2_pct:.1f}% kar) \u2014 pozisyonun %40'i"
        )
    return (
        f"  TP1: Analiz hedef seviyesi ({tp1_pct:.1f}% kar) \u2014 pozisyonun %60'i\n"
        f"  TP2: Uzatilmis hedef ({tp2_pct:.1f}% kar) \u2014 pozisyonun %40'i"
    )


async def notify_manual_trade(
    trade, direction: str, amount_usdt: float, actual_price: float,
    sl_auto: bool, tp_auto: bool, config, pos_side: str,
):
    """Alert for a manual trade from web UI."""
    try:
        from src.config import settings
        de = "📈" if direction.upper() == "LONG" else "📉"
        _sl_source = "auto (EW+SMC analysis)" if sl_auto else "manual"
        _tp_source = "auto (EW+SMC analysis)" if tp_auto else "manual"
        if sl_auto and trade.stop_loss == (actual_price * 0.97 if direction.upper() == "LONG" else actual_price * 1.03):
            _sl_source = "auto (fallback ±3%)"
        if tp_auto and trade.take_profit_1 == (actual_price * 1.04 if direction.upper() == "LONG" else actual_price * 0.96):
            _tp_source = "auto (fallback ±4%)"
        _hedge_info = f"\nHedge Mode: <code>{pos_side}</code>" if config.hedge_mode else ""
        await send_alert(
            f"{de} <b>MANUAL {direction.upper()} {trade.symbol}</b>\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"<b>Source:</b> <code>Web UI (manual)</code>\n"
            f"Entry: <code>${actual_price:,.4f}</code>\n"
            f"Size: <code>{trade.quantity:.4f} (${amount_usdt:,.2f})</code>\n"
            f"Leverage: <code>{config.leverage}x</code> | Market: <code>{config.market_type}</code>{_hedge_info}\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"SL: <code>${trade.stop_loss:,.4f}</code> [{_sl_source}]\n"
            f"TP1: <code>${trade.take_profit_1:,.4f}</code> [{_tp_source}]\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"Orders: <code>1 SL + 2 TP = 3 orders</code>\n"
            f"{'🔬 TESTNET' if settings.binance_testnet else '💹 LIVE'}"
        )
    except Exception:
        pass


async def notify_close(trade, fill_price: float):
    """Alert for full position close."""
    try:
        from src.services.telegram_notifier import _refresh_tg_top_volume_coins
        top_coins = await _refresh_tg_top_volume_coins()
        if top_coins and trade.symbol not in top_coins:
            return
        pnl_icon = "🟢" if trade.pnl_usdt >= 0 else "🔴"
        await send_alert(
            f"{pnl_icon} <b>CLOSED {trade.direction} {trade.symbol}</b>\n"
            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${fill_price:,.4f}</code>\n"
            f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
        )
    except Exception:
        pass


async def notify_partial_close(trade, filled_qty: float, remaining_qty: float, percent: int):
    """Alert for partial position close."""
    try:
        await send_alert(
            f"📊 <b>PARTIAL CLOSE {trade.direction} {trade.symbol} ({percent}%)</b>\n"
            f"Closed: <code>{filled_qty:.4f}</code> | Remaining: <code>{remaining_qty:.4f}</code>"
        )
    except Exception:
        pass


async def notify_adopted(symbol: str, direction: str, entry_price: float, pos_amt: float, config):
    """Alert when an orphan Binance position is adopted."""
    try:
        from src.config import settings
        _notional = entry_price * pos_amt
        _hedge_info = f"\nHedge Mode: <code>YES</code>" if config.hedge_mode else ""
        await send_alert(
            f"🔗 <b>ADOPTED {direction} {symbol}</b>\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"<b>Source:</b> <code>Binance position (no bot trade)</code>\n"
            f"Entry: <code>${entry_price:,.4f}</code>\n"
            f"Size: <code>{pos_amt:.4f} (${_notional:,.2f})</code>\n"
            f"Leverage: <code>{config.leverage}x</code>{_hedge_info}\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"SL/TP: <code>will be set by EW+SMC analysis or fallback %</code>\n"
            f"{'🔬 TESTNET' if settings.binance_testnet else '💹 LIVE'}"
        )
    except Exception:
        pass


async def notify_sl_tp_placed(trade, position_qty: float, sl_source: str):
    """Alert when SL/TP orders are placed for an unprotected position."""
    try:
        await send_alert(
            f"🛡️ <b>SL/TP PLACED {trade.symbol}</b>\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"<b>Reason:</b> <code>Position had no protection orders</code>\n"
            f"<b>SL source:</b> <code>{sl_source}</code>\n"
            f"SL: <code>${trade.stop_loss:,.4f}</code>\n"
            f"TP1: <code>${trade.take_profit_1:,.4f}</code>\n"
            f"Qty: <code>{position_qty:.4f}</code>\n"
            f"Setup: <code>{trade.setup_type}</code>"
        )
    except Exception:
        pass


async def notify_trailing(trade, pnl_pct: float):
    """Alert when trailing profit moves SL/TP."""
    try:
        _trail_pnl_usdt = trade.position_size_usdt * pnl_pct / 100
        await send_alert(
            f"📊 <b>TRAILING PROFIT {trade.symbol}</b>\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"P&amp;L: <code>{pnl_pct:+.2f}% (${_trail_pnl_usdt:+,.2f})</code>\n"
            f"SL moved to breakeven: <code>${trade.stop_loss:,.4f}</code>\n"
            f"TP raised: <code>${trade.take_profit_1:,.4f}</code>\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"Position protected ✓"
        )
    except Exception:
        pass


async def notify_orders_reset(positions_count: int, orders_placed: int):
    """Alert after startup order reset."""
    try:
        await send_alert(
            f"🔄 <b>Orders Reset</b>\n"
            f"Positions: {positions_count}\n"
            f"Orders placed: {orders_placed}"
        )
    except Exception:
        pass
