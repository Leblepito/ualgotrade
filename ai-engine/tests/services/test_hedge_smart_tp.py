"""Tests for HedgeBot._calculate_tp_split — smart TP based on range width."""


def _make_bot():
    """Create a bare HedgeBot without calling __init__."""
    from src.services.hedge_bot import HedgeBot

    bot = HedgeBot.__new__(HedgeBot)
    return bot


def test_narrow_range_single_tp():
    """range_pct < 2% → single TP at 100%."""
    bot = _make_bot()
    result = bot._calculate_tp_split(range_pct=1.5, qty=1.0)
    assert len(result) == 1
    assert result[0] == {"qty_pct": 100.0, "level": "tp1"}


def test_normal_range_two_tp():
    """2% <= range_pct <= 5% → two TPs: 60% / 40%."""
    bot = _make_bot()
    result = bot._calculate_tp_split(range_pct=3.0, qty=1.0)
    assert len(result) == 2
    assert result[0] == {"qty_pct": 60.0, "level": "tp1"}
    assert result[1] == {"qty_pct": 40.0, "level": "tp2"}


def test_wide_range_three_tp():
    """range_pct > 5% → three TPs: 50% / 30% / 20%."""
    bot = _make_bot()
    result = bot._calculate_tp_split(range_pct=6.0, qty=1.0)
    assert len(result) == 3
    assert result[0] == {"qty_pct": 50.0, "level": "tp1"}
    assert result[1] == {"qty_pct": 30.0, "level": "tp2"}
    assert result[2] == {"qty_pct": 20.0, "level": "tp3"}


def test_boundary_2pct():
    """range_pct == 2.0 → normal category (2 TPs)."""
    bot = _make_bot()
    result = bot._calculate_tp_split(range_pct=2.0, qty=1.0)
    assert len(result) == 2
    assert result[0] == {"qty_pct": 60.0, "level": "tp1"}
    assert result[1] == {"qty_pct": 40.0, "level": "tp2"}


def test_boundary_5pct():
    """range_pct == 5.0 → still normal category (2 TPs)."""
    bot = _make_bot()
    result = bot._calculate_tp_split(range_pct=5.0, qty=1.0)
    assert len(result) == 2
    assert result[0] == {"qty_pct": 60.0, "level": "tp1"}
    assert result[1] == {"qty_pct": 40.0, "level": "tp2"}
