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
