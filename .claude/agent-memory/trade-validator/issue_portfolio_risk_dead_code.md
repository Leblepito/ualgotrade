---
name: issue_portfolio_risk_dead_code
description: PortfolioRiskManager (portfolio_risk.py) is never imported or called in any production source file — all its invariants are dead in production (FAIL)
type: project
---

`src/core/portfolio_risk.py` defines `PortfolioRiskManager` with `can_open_position`, `get_budget`, `update_drawdown`, `update_balance`, and `rebalance`. A grep across all of `ai-engine/src/` for `PortfolioRiskManager`, `can_open_position`, `get_budget`, `update_drawdown`, and `update_balance` returns zero matches outside the class definition itself and its test file.

**Production kill-switch path:** `position_mgmt.py::_check_kill_switch()` uses `self.config.max_drawdown_pct` (a per-bot config field, default 100.0). `PortfolioRiskManager.DRAWDOWN_KILL = 5.0` is never consulted.

**Production budget path:** `executor.py` sizes positions using `available_balance * (1 - reserved_balance_pct/100)`. No per-bot allocation percentage from `PortfolioRiskManager.get_budget()` is applied.

**Consequence:** The cross-bot budget isolation (EW-SMC 60% / Hedge 40% split) and the shared 3%/5% drawdown circuit breakers have no effect on live trading.

**Why:** Phase 2B/2C introduced the module but wiring to the actual bot loops was not implemented.

**How to apply:** Flag this in any validation session involving Phase 2B/2C or cross-bot risk allocation. The fix requires: (1) instantiate one `PortfolioRiskManager` at app startup (main.py), (2) call `update_drawdown` inside `_check_kill_switch`, (3) call `can_open_position` before each scan loop entry, (4) pass bot-specific budget from `get_budget()` to executor sizing.
