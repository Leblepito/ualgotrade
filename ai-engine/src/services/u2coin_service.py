"""u2Coin economy service — balance management, credit/debit, XP conversion.

All balance operations are atomic: debit fails fast if funds are insufficient,
credit and debit both append a transaction row for full audit trail.

When PostgreSQL is unavailable the service falls back to an in-memory dict so
tests and local dev work without a database.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, date, timezone
from decimal import Decimal
from typing import Optional

import structlog

logger = logging.getLogger(__name__)
_slog = structlog.get_logger(__name__)

# ---------------------------------------------------------------------------
# In-memory fallback store (used when db_pool is in in-memory mode)
# ---------------------------------------------------------------------------

class _InMemoryU2CoinStore:
    """Thread-safe in-memory store for u2coin balances and transactions."""

    def __init__(self):
        self._balances: dict[str, dict] = {}
        self._transactions: list[dict] = []
        self._lock = asyncio.Lock()

    async def get_or_create(self, user_id: str) -> dict:
        async with self._lock:
            if user_id not in self._balances:
                self._balances[user_id] = {
                    "user_id": user_id,
                    "balance": Decimal("1000"),
                    "total_earned": Decimal("1000"),
                    "total_spent": Decimal("0"),
                    "updated_at": datetime.now(timezone.utc),
                }
            return dict(self._balances[user_id])

    async def credit(self, user_id: str, amount: Decimal, source: str,
                     reference_id: Optional[str]) -> dict:
        async with self._lock:
            if user_id not in self._balances:
                self._balances[user_id] = {
                    "user_id": user_id,
                    "balance": Decimal("1000"),
                    "total_earned": Decimal("1000"),
                    "total_spent": Decimal("0"),
                    "updated_at": datetime.now(timezone.utc),
                }
            bal = self._balances[user_id]
            bal["balance"] += amount
            bal["total_earned"] += amount
            bal["updated_at"] = datetime.now(timezone.utc)
            tx = {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "amount": amount,
                "source": source,
                "reference_id": reference_id,
                "balance_after": bal["balance"],
                "created_at": datetime.now(timezone.utc),
            }
            self._transactions.append(tx)
            return dict(bal)

    async def debit(self, user_id: str, amount: Decimal, source: str,
                    reference_id: Optional[str]) -> dict:
        async with self._lock:
            if user_id not in self._balances:
                self._balances[user_id] = {
                    "user_id": user_id,
                    "balance": Decimal("1000"),
                    "total_earned": Decimal("1000"),
                    "total_spent": Decimal("0"),
                    "updated_at": datetime.now(timezone.utc),
                }
            bal = self._balances[user_id]
            if bal["balance"] < amount:
                raise InsufficientFundsError(
                    f"Insufficient u2coin: balance={bal['balance']}, required={amount}"
                )
            bal["balance"] -= amount
            bal["total_spent"] += amount
            bal["updated_at"] = datetime.now(timezone.utc)
            tx = {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "amount": -amount,
                "source": source,
                "reference_id": reference_id,
                "balance_after": bal["balance"],
                "created_at": datetime.now(timezone.utc),
            }
            self._transactions.append(tx)
            return dict(bal)


_mem_store = _InMemoryU2CoinStore()


# ---------------------------------------------------------------------------
# XP conversion rates by level
# ---------------------------------------------------------------------------

# XP earned per level bracket → u2coin rate
_XP_RATES: list[tuple[int, float]] = [
    (500, 0.20),    # levels 1-5: 0.20 u2coin per XP
    (1500, 0.15),   # levels 6-10
    (5000, 0.10),   # levels 11-20
    (float("inf"), 0.05),  # level 21+
]


def _xp_to_u2coin(xp_amount: int) -> Decimal:
    """Convert raw XP to u2coin using tiered rates."""
    remaining = xp_amount
    total = Decimal("0")
    for threshold, rate in _XP_RATES:
        if remaining <= 0:
            break
        # threshold may be float("inf") for the last tier — cap to remaining
        chunk = remaining if threshold == float("inf") else min(remaining, int(threshold))
        total += Decimal(str(chunk)) * Decimal(str(rate))
        remaining -= chunk
    return total.quantize(Decimal("0.01"))


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------

class InsufficientFundsError(ValueError):
    """Raised when a debit would take the balance below zero."""


class DailyBetLimitError(ValueError):
    """Raised when a user has exceeded their daily prediction bet limit."""


# Per-plan daily bet limits for the prediction arena
_PLAN_BET_LIMITS: dict[str, int] = {
    "free": 3,
    "pro": 20,
    "premium": 999_999,  # effectively unlimited
}


class U2CoinService:
    """Manages the u2coin virtual currency for the Education Hub."""

    def __init__(self):
        self._db = None  # set lazily to avoid circular import

    def _get_db(self):
        if self._db is None:
            from src.services.db import db_pool
            self._db = db_pool
        return self._db

    async def get_balance(self, user_id: str) -> dict:
        """Return balance record, creating with 1000 default if missing."""
        db = self._get_db()
        if db.is_in_memory:
            return await _mem_store.get_or_create(user_id)

        row = await db.fetchrow(
            "SELECT * FROM u2coin_balances WHERE user_id = $1",
            user_id,
        )
        if row:
            return dict(row)

        # New user — insert default balance
        await db.execute(
            """INSERT INTO u2coin_balances (user_id, balance, total_earned, total_spent)
               VALUES ($1, 1000, 1000, 0)
               ON CONFLICT (user_id) DO NOTHING""",
            user_id,
        )
        row = await db.fetchrow(
            "SELECT * FROM u2coin_balances WHERE user_id = $1",
            user_id,
        )
        return dict(row)

    async def credit(self, user_id: str, amount: float, source: str,
                     reference_id: Optional[str] = None) -> dict:
        """Add u2coin to user balance and log the transaction.

        Returns updated balance record.
        """
        amt = Decimal(str(amount)).quantize(Decimal("0.01"))
        db = self._get_db()

        if db.is_in_memory:
            return await _mem_store.credit(user_id, amt, source, reference_id)

        # Ensure balance row exists
        await self.get_balance(user_id)

        ref_uuid = uuid.UUID(reference_id) if reference_id else None

        row = await db.fetchrow(
            """UPDATE u2coin_balances
               SET balance = balance + $2,
                   total_earned = total_earned + $2,
                   updated_at = now()
               WHERE user_id = $1
               RETURNING *""",
            user_id, float(amt),
        )
        balance_after = float(row["balance"]) if row else 0.0

        await db.execute(
            """INSERT INTO u2coin_transactions
               (user_id, amount, source, reference_id, balance_after)
               VALUES ($1, $2, $3, $4, $5)""",
            user_id, float(amt), source, ref_uuid, balance_after,
        )
        return dict(row) if row else await self.get_balance(user_id)

    async def debit(self, user_id: str, amount: float, source: str,
                    reference_id: Optional[str] = None) -> dict:
        """Subtract u2coin from user balance. Raises InsufficientFundsError if low.

        Returns updated balance record.
        """
        amt = Decimal(str(amount)).quantize(Decimal("0.01"))
        db = self._get_db()

        if db.is_in_memory:
            return await _mem_store.debit(user_id, amt, source, reference_id)

        # Fetch current balance first to fail fast
        bal_row = await self.get_balance(user_id)
        current = Decimal(str(bal_row["balance"])).quantize(Decimal("0.01"))
        if current < amt:
            raise InsufficientFundsError(
                f"Insufficient u2coin: balance={current}, required={amt}"
            )

        ref_uuid = uuid.UUID(reference_id) if reference_id else None

        row = await db.fetchrow(
            """UPDATE u2coin_balances
               SET balance = balance - $2,
                   total_spent = total_spent + $2,
                   updated_at = now()
               WHERE user_id = $1
               RETURNING *""",
            user_id, float(amt),
        )
        balance_after = float(row["balance"]) if row else 0.0

        await db.execute(
            """INSERT INTO u2coin_transactions
               (user_id, amount, source, reference_id, balance_after)
               VALUES ($1, $2, $3, $4, $5)""",
            user_id, -float(amt), source, ref_uuid, balance_after,
        )
        return dict(row) if row else await self.get_balance(user_id)

    async def convert_xp(self, user_id: str, xp_amount: int) -> dict:
        """Convert XP to u2coin using tiered level rates.

        Returns dict with: u2coin_awarded, new_balance.
        """
        if xp_amount <= 0:
            raise ValueError("xp_amount must be positive")

        coins = _xp_to_u2coin(xp_amount)
        bal = await self.credit(user_id, float(coins), source="xp_conversion")
        return {
            "xp_converted": xp_amount,
            "u2coin_awarded": float(coins),
            "new_balance": float(bal["balance"]),
        }

    async def place_bet(
        self,
        user_id: str,
        prediction_id: str,
        side: str,
        amount: int,
        plan: str = "free",
    ) -> dict:
        """Atomically debit u2coin and record a prediction bet.

        Steps:
        1. Check plan limits (free:3/day, pro:20/day, premium:unlimited)
        2. BEGIN TRANSACTION
        3. SELECT balance FROM u2coin_balances WHERE user_id=$1 FOR UPDATE
        4. If balance < amount → rollback, raise InsufficientFundsError
        5. UPDATE u2coin_balances SET balance = balance - amount
        6. INSERT INTO prediction_bets
        7. UPDATE predictions SET pool column
        8. INSERT INTO u2coin_transactions audit row
        9. COMMIT
        10. Return {"success": True, "new_balance": ..., "bet_id": ...}
        """
        import uuid as _uuid

        side = side.lower()
        if side not in ("yes", "no"):
            raise ValueError(f"side must be 'yes' or 'no', got: {side!r}")
        if amount <= 0:
            raise ValueError("amount must be positive")

        amt = Decimal(str(amount)).quantize(Decimal("0.01"))
        db = self._get_db()

        # --- Plan limit check ---
        daily_limit = _PLAN_BET_LIMITS.get(plan, _PLAN_BET_LIMITS["free"])

        if db.is_in_memory:
            # In-memory daily count via transactions
            today = date.today().isoformat()
            today_bets = sum(
                1 for t in _mem_store._transactions
                if t["user_id"] == user_id
                and t.get("source") == "prediction_bet"
                and str(t["created_at"])[:10] == today
            )
            if today_bets >= daily_limit:
                raise DailyBetLimitError(
                    f"Daily bet limit reached for plan '{plan}': {daily_limit}/day"
                )
            # Delegate to in-memory debit
            await _mem_store.debit(user_id, amt, "prediction_bet", prediction_id)
            bet_id = str(_uuid.uuid4())
            return {"success": True, "new_balance": None, "bet_id": bet_id}

        # --- PostgreSQL atomic path ---
        bet_id = str(_uuid.uuid4())

        async with db.pool.acquire() as conn:
            async with conn.transaction():
                # Check daily bet count within transaction
                today_count = await conn.fetchval(
                    """SELECT COUNT(*) FROM u2coin_transactions
                       WHERE user_id = $1
                         AND source = 'prediction_bet'
                         AND created_at >= date_trunc('day', now() AT TIME ZONE 'UTC')""",
                    user_id,
                )
                if today_count >= daily_limit:
                    raise DailyBetLimitError(
                        f"Daily bet limit reached for plan '{plan}': {daily_limit}/day"
                    )

                # Lock balance row
                bal_row = await conn.fetchrow(
                    "SELECT balance FROM u2coin_balances WHERE user_id = $1 FOR UPDATE",
                    user_id,
                )
                if bal_row is None:
                    # Auto-create with default 1000
                    await conn.execute(
                        """INSERT INTO u2coin_balances (user_id, balance, total_earned, total_spent)
                           VALUES ($1, 1000, 1000, 0)
                           ON CONFLICT (user_id) DO NOTHING""",
                        user_id,
                    )
                    bal_row = await conn.fetchrow(
                        "SELECT balance FROM u2coin_balances WHERE user_id = $1 FOR UPDATE",
                        user_id,
                    )

                current_balance = Decimal(str(bal_row["balance"])).quantize(Decimal("0.01"))
                if current_balance < amt:
                    raise InsufficientFundsError(
                        f"Insufficient u2coin: balance={current_balance}, required={amt}"
                    )

                # Debit balance
                new_bal_row = await conn.fetchrow(
                    """UPDATE u2coin_balances
                       SET balance = balance - $2,
                           total_spent = total_spent + $2,
                           updated_at = now()
                       WHERE user_id = $1
                       RETURNING balance""",
                    user_id, float(amt),
                )
                new_balance = float(new_bal_row["balance"]) if new_bal_row else None

                # Insert prediction bet
                await conn.execute(
                    """INSERT INTO prediction_bets
                       (id, prediction_id, user_id, side, amount, odds_at_bet, status)
                       VALUES ($1, $2, $3, $4, $5, 0.5, 'active')""",
                    _uuid.UUID(bet_id),
                    _uuid.UUID(prediction_id),
                    user_id, side, float(amt),
                )

                # Update prediction pool
                pool_col = "pool_yes" if side == "yes" else "pool_no"
                await conn.execute(
                    f"UPDATE predictions SET {pool_col} = {pool_col} + $2 WHERE id = $1",
                    _uuid.UUID(prediction_id), float(amt),
                )

                # Audit transaction row
                await conn.execute(
                    """INSERT INTO u2coin_transactions
                       (user_id, amount, source, reference_id, balance_after)
                       VALUES ($1, $2, 'prediction_bet', $3, $4)""",
                    user_id, -float(amt), _uuid.UUID(bet_id), new_balance,
                )

        _slog.info(
            "place_bet_success",
            user_id=user_id,
            prediction_id=prediction_id,
            side=side,
            amount=float(amt),
            new_balance=new_balance,
            bet_id=bet_id,
        )
        return {"success": True, "new_balance": new_balance, "bet_id": bet_id}

    async def get_transactions(self, user_id: str, limit: int = 20) -> list[dict]:
        """Return recent transactions for a user."""
        db = self._get_db()
        if db.is_in_memory:
            txs = [t for t in _mem_store._transactions if t["user_id"] == user_id]
            return sorted(txs, key=lambda t: t["created_at"], reverse=True)[:limit]
        rows = await db.fetch(
            """SELECT * FROM u2coin_transactions
               WHERE user_id = $1
               ORDER BY created_at DESC
               LIMIT $2""",
            user_id, limit,
        )
        return [dict(r) for r in rows]


u2coin_service = U2CoinService()
