"""Contract tests for efloud position lifecycle.

Pins invariant #7 (TP1 -> SL to breakeven) and the state machine.
"""


def _make_long(entry=100.0, sl=95.0, tp1=105.0, tp2=110.0):
    from src.services.bot.efloud.lifecycle import Position
    return Position(
        symbol="BTCUSDT",
        direction="long",
        entry_price=entry,
        stop_loss=sl,
        take_profit_1=tp1,
        take_profit_2=tp2,
    )


class TestLifecycle:
    def test_new_position_is_open(self):
        pos = _make_long()
        assert pos.state == "open"

    def test_tp1_moves_sl_to_breakeven(self):
        """Invariant #7: TP1 fill -> SL becomes entry price."""
        from src.services.bot.efloud.lifecycle import on_tp1_fill

        pos = _make_long(entry=100.0, sl=95.0)
        updated = on_tp1_fill(pos)
        assert updated.stop_loss == 100.0
        assert updated.state == "tp1_hit"

    def test_tp2_closes_position(self):
        from src.services.bot.efloud.lifecycle import on_tp2_fill

        pos = _make_long()
        assert on_tp2_fill(pos).state == "closed"

    def test_sl_closes_position(self):
        from src.services.bot.efloud.lifecycle import on_sl_fill

        pos = _make_long()
        assert on_sl_fill(pos).state == "closed"


class TestLivePositionProperties:
    def test_remaining_size_after_partial_exit(self):
        from src.services.bot.efloud.lifecycle import Entry, Exit, LivePosition

        pos = LivePosition(id="p1", symbol="BTCUSDT", direction="LONG",
                           entries=[Entry(id="e1", price=100.0, size=1.0, timestamp="t0")],
                           sl=95.0, tp1=105.0, tp2=110.0)
        pos.exits.append(Exit(id="x1", price=105.0, size=0.5,
                              timestamp="t1", reason="TP1", pnl=2.5))

        assert pos.total_size_entered == 1.0
        assert pos.total_size_exited == 0.5
        assert pos.remaining_size == 0.5
        assert pos.is_open is True

    def test_avg_entry_price_with_pyramid(self):
        from src.services.bot.efloud.lifecycle import Entry, LivePosition

        pos = LivePosition(id="p2", symbol="ETHUSDT", direction="LONG",
                           entries=[
                               Entry(id="e1", price=100.0, size=1.0, timestamp="t0"),
                               Entry(id="e2", price=110.0, size=1.0, timestamp="t1"),
                           ],
                           sl=95.0, tp1=120.0, tp2=130.0)
        # Weighted avg of (100, 1.0) and (110, 1.0) = 105
        assert pos.avg_entry_price == 105.0

    def test_unrealized_pnl_long(self):
        from src.services.bot.efloud.lifecycle import Entry, LivePosition

        pos = LivePosition(id="p3", symbol="BTCUSDT", direction="LONG",
                           entries=[Entry(id="e1", price=100.0, size=2.0, timestamp="t0")],
                           sl=95.0, tp1=110.0, tp2=120.0)
        # Current 105 → diff 5 × remaining 2.0 = 10
        assert pos.unrealized_pnl(105.0) == 10.0


class TestPositionLifecycleOpen:
    def test_open_creates_position_with_initial_entry(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        pos = lc.open_position(
            symbol="BTCUSDT", direction="LONG", entry_price=100.0,
            size=1.0, sl=95.0, tp1=105.0, tp2=110.0,
        )
        assert pos.symbol == "BTCUSDT"
        assert pos.direction == "LONG"
        assert len(pos.entries) == 1
        assert pos.entries[0].price == 100.0
        assert pos.is_open is True
        assert pos in lc.positions


class TestPyramidAndPartialClose:
    def test_add_to_position_appends_entry(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        pos = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        ok = lc.add_to_position(pos, price=102.0, size=0.5, reason="add_on_dip")

        assert ok is True
        assert len(pos.entries) == 2
        assert pos.entries[1].reason == "add_on_dip"

    def test_partial_close_tp1_moves_sl_to_breakeven(self):
        """Invariant #7 — rich path: TP1 fill (50%) → SL = avg entry."""
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        pos = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        lc.partial_close(pos, price=105.0, size_pct=0.5, reason="TP1")

        assert pos.tp1_hit is True
        assert pos.sl_moved_to_be is True
        assert pos.sl == 100.0  # avg entry == initial entry
        assert pos.remaining_size == 0.5

    def test_partial_close_records_pnl(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        pos = lc.open_position("BTCUSDT", "LONG", 100.0, 2.0, 95.0, 105.0, 110.0)
        lc.partial_close(pos, price=105.0, size_pct=0.5, reason="TP1")
        # 50% of 2.0 = 1.0 closed @ 105 from avg 100 = +5 pnl
        assert pos.exits[0].pnl == 5.0


class TestFullClose:
    def test_close_position_marks_closed(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        pos = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        lc.close_position(pos, price=110.0, reason="TP2")

        assert pos.is_open is False
        assert pos.closed_at is not None
        assert pos.realized_pnl == 10.0


class TestHedge:
    def test_open_hedge_links_main_and_creates_counter_position(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        main = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        hedge = lc.open_hedge(main, hedge_price=98.0, hedge_size=0.5,
                              sl=102.0, tp1=92.0, tp2=85.0)

        assert hedge is not None
        assert hedge.direction == "SHORT"
        assert main.hedge_id == hedge.id
        assert "hedge_of_" in hedge.scenario_id

    def test_double_hedge_rejected(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        main = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        lc.open_hedge(main, 98.0, 0.5, 102.0, 92.0, 85.0)
        second = lc.open_hedge(main, 97.0, 0.5, 102.0, 92.0, 85.0)
        assert second is None  # already has hedge


class TestOnTick:
    def test_sl_hit_closes_position(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        pos = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        lc.on_tick({"BTCUSDT": 94.0})
        assert pos.is_open is False

    def test_tp1_hit_partially_closes_and_moves_sl(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        pos = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        lc.on_tick({"BTCUSDT": 105.0})

        assert pos.tp1_hit is True
        assert pos.sl == 100.0  # breakeven
        assert pos.is_open is True

    def test_tp2_hit_closes_full(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        pos = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        lc.on_tick({"BTCUSDT": 110.0})
        assert pos.is_open is False


class TestQueries:
    def test_same_direction_open_finds_existing(self):
        from src.services.bot.efloud.lifecycle import PositionLifecycle

        lc = PositionLifecycle()
        long_pos = lc.open_position("BTCUSDT", "LONG", 100.0, 1.0, 95.0, 105.0, 110.0)
        # Should find it since no hedge scenario
        found = lc.same_direction_open("BTCUSDT", "LONG")
        assert found is long_pos
        assert lc.same_direction_open("BTCUSDT", "SHORT") is None
