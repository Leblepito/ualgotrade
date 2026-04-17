"""initial tables

Revision ID: 001
Revises:
Create Date: 2026-03-01
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # === signals ===
    op.create_table(
        "signals",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("symbol", sa.String(20), nullable=False, index=True),
        sa.Column("signal_type", sa.String(20), nullable=False),
        sa.Column("direction", sa.String(10)),
        sa.Column("ew_score", sa.Float(), default=0),
        sa.Column("smc_score", sa.Float(), default=0),
        sa.Column("ai_confidence", sa.Float(), default=0),
        sa.Column("final_score", sa.Float(), default=0),
        sa.Column("current_price", sa.Float()),
        sa.Column("entry_price", sa.Float()),
        sa.Column("stop_loss", sa.Float()),
        sa.Column("take_profit", sa.Float()),
        sa.Column("position_size", sa.Float()),
        sa.Column("details", sa.JSON()),
        sa.Column("created_at", sa.DateTime(), index=True),
    )
    op.create_index("ix_signals_symbol_created", "signals", ["symbol", "created_at"])

    # === trades ===
    op.create_table(
        "trades",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("position_id", sa.String(50), unique=True, index=True),
        sa.Column("signal_id", sa.Integer(), sa.ForeignKey("signals.id"), nullable=True),
        sa.Column("symbol", sa.String(20), nullable=False, index=True),
        sa.Column("side", sa.String(10), nullable=False),
        sa.Column("entry_price", sa.Float(), nullable=False),
        sa.Column("exit_price", sa.Float()),
        sa.Column("size", sa.Float(), nullable=False),
        sa.Column("notional_value", sa.Float()),
        sa.Column("pnl", sa.Float(), default=0),
        sa.Column("pnl_pct", sa.Float(), default=0),
        sa.Column("stop_loss", sa.Float()),
        sa.Column("take_profit", sa.Float()),
        sa.Column("status", sa.String(20), default="OPEN", index=True),
        sa.Column("exit_reason", sa.String(50)),
        sa.Column("ew_score", sa.Float()),
        sa.Column("smc_score", sa.Float()),
        sa.Column("final_score", sa.Float()),
        sa.Column("opened_at", sa.DateTime()),
        sa.Column("closed_at", sa.DateTime()),
    )
    op.create_index("ix_trades_symbol_status", "trades", ["symbol", "status"])
    op.create_index("ix_trades_opened", "trades", ["opened_at"])

    # === performance_snapshots ===
    op.create_table(
        "performance_snapshots",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("balance", sa.Float(), nullable=False),
        sa.Column("total_pnl", sa.Float(), default=0),
        sa.Column("total_return_pct", sa.Float(), default=0),
        sa.Column("total_trades", sa.Integer(), default=0),
        sa.Column("win_rate", sa.Float(), default=0),
        sa.Column("max_drawdown_pct", sa.Float(), default=0),
        sa.Column("open_positions", sa.Integer(), default=0),
        sa.Column("sharpe_ratio", sa.Float()),
        sa.Column("profit_factor", sa.Float()),
        sa.Column("avg_win", sa.Float()),
        sa.Column("avg_loss", sa.Float()),
        sa.Column("timestamp", sa.DateTime(), index=True),
    )

    # === bot_config ===
    op.create_table(
        "bot_config",
        sa.Column("key", sa.String(100), primary_key=True),
        sa.Column("value", sa.Text(), nullable=False),
        sa.Column("description", sa.String(255)),
        sa.Column("updated_at", sa.DateTime()),
    )


def downgrade() -> None:
    op.drop_table("bot_config")
    op.drop_table("performance_snapshots")
    op.drop_table("trades")
    op.drop_table("signals")
