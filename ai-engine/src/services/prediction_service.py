"""Prediction market service — create/bet/resolve binary predictions.

Pool mechanics:
- YES pool and NO pool accumulate bets.
- On resolution 95% of the losing side's pool is distributed to winners
  proportional to their stake; 5% is retained as platform fee.
- If no one bet on the winning side, all bets are refunded.

Fallback: when db_pool is in-memory mode all data lives in dicts so tests
work without PostgreSQL.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

import httpx
import structlog

logger = logging.getLogger(__name__)
_slog = structlog.get_logger(__name__)

PLATFORM_FEE = Decimal("0.05")   # 5 %
PAYOUT_PCT = Decimal("0.95")     # 95 % of losing pool to winners

# ---------------------------------------------------------------------------
# In-memory fallback
# ---------------------------------------------------------------------------

class _InMemoryPredictionStore:
    def __init__(self):
        self._predictions: dict[str, dict] = {}
        self._bets: list[dict] = []
        self._lock = asyncio.Lock()

    async def create_prediction(self, pred: dict) -> dict:
        async with self._lock:
            self._predictions[pred["id"]] = dict(pred)
            return dict(pred)

    async def get_prediction(self, pred_id: str) -> Optional[dict]:
        async with self._lock:
            p = self._predictions.get(pred_id)
            return dict(p) if p else None

    async def get_active_predictions(self) -> list[dict]:
        async with self._lock:
            now = datetime.now(timezone.utc)
            return [
                dict(p) for p in self._predictions.values()
                if p["status"] == "open" and p["resolve_at"] > now
            ]

    async def add_bet(self, bet: dict) -> dict:
        async with self._lock:
            self._bets.append(dict(bet))
            pred = self._predictions.get(bet["prediction_id"])
            if pred:
                pool_key = "pool_yes" if bet["side"] == "yes" else "pool_no"
                pred[pool_key] = pred.get(pool_key, Decimal("0")) + bet["amount"]
            return dict(bet)

    async def get_bets_for_prediction(self, pred_id: str) -> list[dict]:
        async with self._lock:
            return [dict(b) for b in self._bets if b["prediction_id"] == pred_id]

    async def update_prediction(self, pred_id: str, **kwargs) -> None:
        async with self._lock:
            if pred_id in self._predictions:
                self._predictions[pred_id].update(kwargs)

    async def update_bet(self, bet_id: str, **kwargs) -> None:
        async with self._lock:
            for b in self._bets:
                if b["id"] == bet_id:
                    b.update(kwargs)
                    break

    async def get_user_bets(self, user_id: str, limit: int = 20) -> list[dict]:
        async with self._lock:
            bets = [b for b in self._bets if b["user_id"] == user_id]
            bets.sort(key=lambda b: b["created_at"], reverse=True)
            return bets[:limit]

    async def get_leaderboard(self, period: str) -> list[dict]:
        """Calculate leaderboard from bets (in-memory version)."""
        async with self._lock:
            stats: dict[str, dict] = {}
            for b in self._bets:
                if b["status"] not in ("won", "lost"):
                    continue
                uid = b["user_id"]
                if uid not in stats:
                    stats[uid] = {
                        "user_id": uid, "period": period,
                        "total_bets": 0, "total_won": 0,
                        "net_profit": Decimal("0"),
                    }
                s = stats[uid]
                s["total_bets"] += 1
                if b["status"] == "won":
                    s["total_won"] += 1
                    s["net_profit"] += (b.get("payout") or Decimal("0")) - b["amount"]
                else:
                    s["net_profit"] -= b["amount"]

            rows = list(stats.values())
            for r in rows:
                r["win_rate"] = (
                    round(r["total_won"] / r["total_bets"] * 100, 2)
                    if r["total_bets"] > 0 else 0.0
                )
            rows.sort(key=lambda r: r["net_profit"], reverse=True)
            for i, r in enumerate(rows):
                r["rank"] = i + 1
            return rows


_mem_store = _InMemoryPredictionStore()


# ---------------------------------------------------------------------------
# Binance price helper
# ---------------------------------------------------------------------------

async def _get_binance_price(symbol: str) -> Optional[float]:
    """Fetch latest price from Binance spot API."""
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            resp = await client.get(
                "https://api.binance.com/api/v3/ticker/price",
                params={"symbol": symbol},
            )
            if resp.status_code == 200:
                data = resp.json()
                return float(data["price"])
    except Exception as e:
        logger.warning("Binance price fetch failed for %s: %s", symbol, e)
    return None


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------

class PredictionService:
    """Binary prediction market — place bets, resolve outcomes, pay winners."""

    def _db_pool(self):
        from src.services.db import db_pool
        return db_pool

    # ------------------------------------------------------------------
    # create_prediction
    # ------------------------------------------------------------------

    async def create_prediction(
        self,
        type: str,
        symbol: str,
        question: str,
        reference_price: float,
        resolve_at: datetime,
        target_price: Optional[float] = None,
    ) -> dict:
        """Create a new open prediction."""
        db = self._db_pool()
        pred_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc)

        pred = {
            "id": pred_id,
            "type": type,
            "symbol": symbol,
            "question": question,
            "reference_price": Decimal(str(reference_price)),
            "target_price": Decimal(str(target_price)) if target_price else None,
            "resolve_at": resolve_at,
            "pool_yes": Decimal("0"),
            "pool_no": Decimal("0"),
            "status": "open",
            "result": None,
            "actual_price": None,
            "created_at": now,
            "resolved_at": None,
        }

        if db.is_in_memory:
            return await _mem_store.create_prediction(pred)

        await db.execute(
            """INSERT INTO predictions
               (id, type, symbol, question, reference_price, target_price,
                resolve_at, pool_yes, pool_no, status)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'open')""",
            pred_id, type, symbol, question,
            float(reference_price),
            float(target_price) if target_price else None,
            resolve_at,
            0.0, 0.0,
        )
        return {**pred, "reference_price": reference_price, "pool_yes": 0.0, "pool_no": 0.0}

    # ------------------------------------------------------------------
    # place_bet
    # ------------------------------------------------------------------

    async def place_bet(
        self,
        user_id: str,
        prediction_id: str,
        side: str,
        amount: float,
    ) -> dict:
        """Validate balance, debit u2coin, record bet in prediction pool.

        side must be 'yes' or 'no'.
        Returns the created bet record.
        """
        side = side.lower()
        if side not in ("yes", "no"):
            raise ValueError(f"side must be 'yes' or 'no', got: {side!r}")
        if amount <= 0:
            raise ValueError("amount must be positive")

        db = self._db_pool()

        # Fetch prediction
        if db.is_in_memory:
            pred = await _mem_store.get_prediction(prediction_id)
        else:
            row = await db.fetchrow(
                "SELECT * FROM predictions WHERE id = $1",
                uuid.UUID(prediction_id),
            )
            pred = dict(row) if row else None

        if not pred:
            raise ValueError(f"Prediction {prediction_id!r} not found")
        if pred["status"] != "open":
            raise ValueError(f"Prediction is not open (status={pred['status']!r})")

        now = datetime.now(timezone.utc)
        resolve_at = pred["resolve_at"]
        if hasattr(resolve_at, "tzinfo") and resolve_at.tzinfo is None:
            resolve_at = resolve_at.replace(tzinfo=timezone.utc)
        if now >= resolve_at:
            raise ValueError("Prediction has already passed its resolution time")

        # Calculate current odds (probability of this side winning)
        pool_yes = float(pred.get("pool_yes") or 0)
        pool_no = float(pred.get("pool_no") or 0)
        total = pool_yes + pool_no + amount
        if side == "yes":
            odds = round((pool_yes + amount) / total, 3) if total > 0 else 0.5
        else:
            odds = round((pool_no + amount) / total, 3) if total > 0 else 0.5

        # Debit u2coin first (fails fast if insufficient)
        from src.services.u2coin_service import u2coin_service
        bet_id = str(uuid.uuid4())
        await u2coin_service.debit(
            user_id, amount, source="prediction_bet", reference_id=bet_id,
        )

        bet = {
            "id": bet_id,
            "prediction_id": prediction_id,
            "user_id": user_id,
            "side": side,
            "amount": Decimal(str(amount)),
            "odds_at_bet": Decimal(str(odds)),
            "payout": None,
            "status": "active",
            "created_at": now,
        }

        if db.is_in_memory:
            return await _mem_store.add_bet(bet)

        await db.execute(
            """INSERT INTO prediction_bets
               (id, prediction_id, user_id, side, amount, odds_at_bet, status)
               VALUES ($1,$2,$3,$4,$5,$6,'active')""",
            uuid.UUID(bet_id),
            uuid.UUID(prediction_id),
            user_id, side, amount, odds,
        )
        # Update pool
        pool_col = "pool_yes" if side == "yes" else "pool_no"
        await db.execute(
            f"UPDATE predictions SET {pool_col} = {pool_col} + $2 WHERE id = $1",
            uuid.UUID(prediction_id), amount,
        )

        return {**bet, "amount": amount, "odds_at_bet": odds}

    # ------------------------------------------------------------------
    # get_active_predictions
    # ------------------------------------------------------------------

    async def get_active_predictions(self) -> list[dict]:
        """Return all open predictions that haven't reached resolve_at yet."""
        db = self._db_pool()
        if db.is_in_memory:
            return await _mem_store.get_active_predictions()

        rows = await db.fetch(
            """SELECT * FROM predictions
               WHERE status = 'open' AND resolve_at > now()
               ORDER BY resolve_at ASC""",
        )
        return [dict(r) for r in rows]

    async def get_prediction(self, prediction_id: str) -> Optional[dict]:
        """Fetch a single prediction by ID."""
        db = self._db_pool()
        if db.is_in_memory:
            return await _mem_store.get_prediction(prediction_id)
        row = await db.fetchrow(
            "SELECT * FROM predictions WHERE id = $1",
            uuid.UUID(prediction_id),
        )
        return dict(row) if row else None

    # ------------------------------------------------------------------
    # resolve_prediction
    # ------------------------------------------------------------------

    async def resolve_prediction(self, prediction_id: str) -> dict:
        """Fetch actual price, determine result, pay winners.

        Returns dict with: result, actual_price, total_payout, winners_paid, fee_retained.
        """
        db = self._db_pool()

        if db.is_in_memory:
            pred = await _mem_store.get_prediction(prediction_id)
        else:
            row = await db.fetchrow(
                "SELECT * FROM predictions WHERE id = $1",
                uuid.UUID(prediction_id),
            )
            pred = dict(row) if row else None

        if not pred:
            raise ValueError(f"Prediction {prediction_id!r} not found")
        if pred["status"] != "open":
            raise ValueError(f"Prediction already resolved (status={pred['status']!r})")

        # Fetch actual price
        actual_price = await _get_binance_price(pred["symbol"])
        if actual_price is None:
            raise RuntimeError(f"Could not fetch price for {pred['symbol']}")

        # Determine result: compare actual vs reference price
        ref = float(pred["reference_price"])
        result = "yes" if actual_price >= ref else "no"

        # Fetch bets
        if db.is_in_memory:
            bets = await _mem_store.get_bets_for_prediction(prediction_id)
        else:
            bet_rows = await db.fetch(
                "SELECT * FROM prediction_bets WHERE prediction_id = $1",
                uuid.UUID(prediction_id),
            )
            bets = [dict(b) for b in bet_rows]

        winning_bets = [b for b in bets if b["side"] == result]
        losing_bets = [b for b in bets if b["side"] != result]

        pool_losing = sum(float(b["amount"]) for b in losing_bets)
        pool_winning = sum(float(b["amount"]) for b in winning_bets)
        distributable = pool_losing * float(PAYOUT_PCT)
        fee_retained = pool_losing * float(PLATFORM_FEE)

        from src.services.u2coin_service import u2coin_service
        winners_paid = 0

        if pool_winning > 0 and distributable > 0:
            for bet in winning_bets:
                stake = float(bet["amount"])
                proportional_share = (stake / pool_winning) * distributable
                payout = stake + proportional_share  # return stake + winnings
                payout = round(payout, 2)

                bet_id = str(bet["id"]) if not isinstance(bet["id"], str) else bet["id"]

                await u2coin_service.credit(
                    bet["user_id"], payout,
                    source="prediction_win", reference_id=bet_id,
                )

                if db.is_in_memory:
                    await _mem_store.update_bet(bet_id, status="won", payout=Decimal(str(payout)))
                else:
                    await db.execute(
                        "UPDATE prediction_bets SET status='won', payout=$2 WHERE id=$1",
                        uuid.UUID(bet_id), payout,
                    )
                winners_paid += 1
        elif pool_winning == 0 and distributable > 0:
            # No winners — refund all bets
            for bet in bets:
                stake = float(bet["amount"])
                bet_id = str(bet["id"]) if not isinstance(bet["id"], str) else bet["id"]
                await u2coin_service.credit(
                    bet["user_id"], stake,
                    source="prediction_refund", reference_id=bet_id,
                )
                if db.is_in_memory:
                    await _mem_store.update_bet(bet_id, status="refunded", payout=Decimal(str(stake)))
                else:
                    await db.execute(
                        "UPDATE prediction_bets SET status='refunded', payout=$2 WHERE id=$1",
                        uuid.UUID(bet_id), stake,
                    )
            fee_retained = 0.0

        # Mark losers
        for bet in losing_bets:
            bet_id = str(bet["id"]) if not isinstance(bet["id"], str) else bet["id"]
            if db.is_in_memory:
                await _mem_store.update_bet(bet_id, status="lost")
            else:
                await db.execute(
                    "UPDATE prediction_bets SET status='lost' WHERE id=$1",
                    uuid.UUID(bet_id),
                )

        now = datetime.now(timezone.utc)

        if db.is_in_memory:
            await _mem_store.update_prediction(
                prediction_id,
                status="resolved",
                result=result,
                actual_price=Decimal(str(actual_price)),
                resolved_at=now,
            )
        else:
            await db.execute(
                """UPDATE predictions
                   SET status='resolved', result=$2, actual_price=$3, resolved_at=$4
                   WHERE id=$1""",
                uuid.UUID(prediction_id), result, actual_price, now,
            )

        # Update arena leaderboard
        await self._update_leaderboard(bets, result)

        logger.info(
            "Prediction resolved: id=%s result=%s actual_price=%.4f winners=%d fee=%.2f",
            prediction_id, result, actual_price, winners_paid, fee_retained,
        )

        return {
            "prediction_id": prediction_id,
            "result": result,
            "actual_price": actual_price,
            "distributable": round(distributable, 2),
            "winners_paid": winners_paid,
            "fee_retained": round(fee_retained, 2),
        }

    # ------------------------------------------------------------------
    # leaderboard
    # ------------------------------------------------------------------

    async def get_leaderboard(self, period: str = "all") -> list[dict]:
        """Return top users by net profit for the given period."""
        db = self._db_pool()
        if db.is_in_memory:
            return await _mem_store.get_leaderboard(period)

        rows = await db.fetch(
            """SELECT * FROM arena_leaderboard
               WHERE period = $1
               ORDER BY net_profit DESC
               LIMIT 50""",
            period,
        )
        return [dict(r) for r in rows]

    # ------------------------------------------------------------------
    # helpers
    # ------------------------------------------------------------------

    async def _update_leaderboard(self, bets: list[dict], result: str) -> None:
        """Upsert arena_leaderboard rows after resolution."""
        db = self._db_pool()
        if db.is_in_memory:
            return  # in-memory leaderboard is computed on demand

        for bet in bets:
            won = 1 if bet["side"] == result else 0
            profit = float(bet.get("payout") or 0) - float(bet["amount"]) if won else -float(bet["amount"])
            await db.execute(
                """INSERT INTO arena_leaderboard
                   (user_id, period, total_bets, total_won, net_profit)
                   VALUES ($1, 'all', 1, $2, $3)
                   ON CONFLICT (user_id, period)
                   DO UPDATE SET
                     total_bets = arena_leaderboard.total_bets + 1,
                     total_won = arena_leaderboard.total_won + EXCLUDED.total_won,
                     net_profit = arena_leaderboard.net_profit + EXCLUDED.net_profit,
                     win_rate = CASE
                       WHEN (arena_leaderboard.total_bets + 1) > 0
                       THEN ROUND((arena_leaderboard.total_won + EXCLUDED.total_won)::numeric
                            / (arena_leaderboard.total_bets + 1) * 100, 2)
                       ELSE 0 END""",
                bet["user_id"], won, profit,
            )


    # ------------------------------------------------------------------
    # resolve_expired_predictions — called by APScheduler every 60s
    # ------------------------------------------------------------------

    async def resolve_expired_predictions(self) -> None:
        """Find all active predictions past their resolve_at time and resolve them.

        For each expired prediction:
        1. Fetch current Binance price
        2. Determine winner (yes/no) based on price vs reference_price
        3. Distribute pool using ATOMIC TRANSACTION with SELECT FOR UPDATE
        4. Log results with structlog
        """
        db = self._db_pool()

        if db.is_in_memory:
            # In-memory fallback: gather expired open predictions
            now = datetime.now(timezone.utc)
            async with _mem_store._lock:
                expired_ids = [
                    pid for pid, p in _mem_store._predictions.items()
                    if p["status"] == "open" and p["resolve_at"] <= now
                ]
            for pred_id in expired_ids:
                try:
                    await self.resolve_prediction(pred_id)
                    _slog.info("auto_resolved_prediction", prediction_id=pred_id, mode="in_memory")
                except Exception as exc:
                    _slog.error("auto_resolve_failed", prediction_id=pred_id, error=str(exc))
            return

        # PostgreSQL path — find expired open predictions
        try:
            rows = await db.fetch(
                """SELECT id FROM predictions
                   WHERE status = 'active' AND resolve_at <= now()"""
            )
        except Exception as exc:
            _slog.error("auto_resolve_query_failed", error=str(exc))
            return

        if not rows:
            return

        pred_ids = [str(r["id"]) for r in rows]
        _slog.info("auto_resolve_found_expired", count=len(pred_ids))

        for pred_id in pred_ids:
            try:
                await self._resolve_with_atomic_transaction(pred_id)
            except Exception as exc:
                _slog.error("auto_resolve_failed", prediction_id=pred_id, error=str(exc))

    async def _resolve_with_atomic_transaction(self, prediction_id: str) -> None:
        """Resolve a single prediction atomically using SELECT FOR UPDATE.

        Uses asyncpg raw connection to guarantee transaction isolation.
        """
        db = self._db_pool()

        # Fetch price before acquiring the lock to minimise lock duration
        # We do a preliminary read to get the symbol
        pred_row = await db.fetchrow(
            "SELECT symbol, reference_price, status FROM predictions WHERE id = $1",
            uuid.UUID(prediction_id),
        )
        if not pred_row:
            _slog.warning("auto_resolve_not_found", prediction_id=prediction_id)
            return
        if pred_row["status"] != "active":
            _slog.debug("auto_resolve_skip_non_active",
                        prediction_id=prediction_id, status=pred_row["status"])
            return

        actual_price = await _get_binance_price(pred_row["symbol"])
        if actual_price is None:
            _slog.error("auto_resolve_price_fetch_failed",
                        prediction_id=prediction_id, symbol=pred_row["symbol"])
            return

        ref = float(pred_row["reference_price"])
        result = "yes" if actual_price >= ref else "no"

        # Atomic transaction: lock the prediction row, update pools, pay winners
        async with db.pool.acquire() as conn:
            async with conn.transaction():
                # Lock prediction row
                locked = await conn.fetchrow(
                    "SELECT * FROM predictions WHERE id = $1 FOR UPDATE",
                    uuid.UUID(prediction_id),
                )
                if not locked or locked["status"] != "active":
                    return  # Already resolved by another process

                now = datetime.now(timezone.utc)

                # Fetch all bets inside the transaction
                bets = await conn.fetch(
                    "SELECT * FROM prediction_bets WHERE prediction_id = $1",
                    uuid.UUID(prediction_id),
                )
                bets = [dict(b) for b in bets]

                winning_bets = [b for b in bets if b["side"] == result]
                losing_bets = [b for b in bets if b["side"] != result]

                pool_losing = sum(float(b["amount"]) for b in losing_bets)
                pool_winning = sum(float(b["amount"]) for b in winning_bets)
                distributable = pool_losing * float(PAYOUT_PCT)
                fee_retained = pool_losing * float(PLATFORM_FEE)

                from src.services.u2coin_service import u2coin_service
                winners_paid = 0

                if pool_winning > 0 and distributable > 0:
                    for bet in winning_bets:
                        stake = float(bet["amount"])
                        share = (stake / pool_winning) * distributable
                        payout = round(stake + share, 2)
                        bet_id = str(bet["id"])

                        await conn.execute(
                            "UPDATE prediction_bets SET status='won', payout=$2 WHERE id=$1",
                            uuid.UUID(bet_id), payout,
                        )
                        # Credit happens outside transaction row lock but within
                        # the same DB connection context — u2coin has its own TX
                        await u2coin_service.credit(
                            bet["user_id"], payout,
                            source="prediction_win", reference_id=bet_id,
                        )
                        winners_paid += 1
                elif pool_winning == 0 and (pool_losing + pool_winning) > 0:
                    # No winners — full refund
                    for bet in bets:
                        stake = float(bet["amount"])
                        bet_id = str(bet["id"])
                        await conn.execute(
                            "UPDATE prediction_bets SET status='refunded', payout=$2 WHERE id=$1",
                            uuid.UUID(bet_id), stake,
                        )
                        await u2coin_service.credit(
                            bet["user_id"], stake,
                            source="prediction_refund", reference_id=bet_id,
                        )
                    fee_retained = 0.0

                # Mark losers
                for bet in losing_bets:
                    await conn.execute(
                        "UPDATE prediction_bets SET status='lost' WHERE id=$1",
                        uuid.UUID(str(bet["id"])),
                    )

                # Resolve prediction row
                await conn.execute(
                    """UPDATE predictions
                       SET status='resolved', result=$2, actual_price=$3, resolved_at=$4
                       WHERE id=$1""",
                    uuid.UUID(prediction_id), result, actual_price, now,
                )

        # Update leaderboard outside transaction (non-critical)
        try:
            await self._update_leaderboard(bets, result)
        except Exception as exc:
            _slog.warning("leaderboard_update_failed",
                          prediction_id=prediction_id, error=str(exc))

        _slog.info(
            "prediction_auto_resolved",
            prediction_id=prediction_id,
            result=result,
            actual_price=actual_price,
            winners_paid=winners_paid,
            fee_retained=round(fee_retained, 2),
        )


prediction_service = PredictionService()
