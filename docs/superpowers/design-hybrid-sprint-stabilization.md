# Design Doc: u2ALGO Hybrid Sprint Stabilization + Portfolio Analitik

**Date:** 2026-03-13
**Author:** Claude (Superpowers Brainstorming)
**Status:** Draft v2 — Post Spec Review

---

## 1. Problem Statement

u2ALGO is a functional AI-powered crypto trading platform with backend + frontend in production on Railway. However, it has critical gaps that pose financial, security, and reliability risks:

- **Zero test coverage** for backend (.NET) and frontend (Next.js)
- **No CI/CD pipeline** — deploys are manual, no automated checks
- **Security gaps** — AI engine has no auth, no rate limiting, kill switch is in-memory
- **Incomplete user flows** — email verification and password reset DB schema exists (migration 001) but no service layer or endpoints are wired
- **Portfolio analytics partially built** — `/portfolio` page, `EquityCurveLarge`, `PortfolioSummary`, `RiskGauge` components, and `ualgo_portfolio_snapshot` table (migration 009) exist, but trade history tracking, daily PnL breakdown, and Sortino ratio are missing

## 2. Goals

1. Stabilize the platform without breaking production
2. Each sprint delivers deployable value (incremental approach)
3. Reduce financial risk (security + kill switch persistence)
4. Enable developer velocity (CI/CD + tests)
5. Enhance portfolio analytics with trade history and advanced risk metrics

## 3. Non-Goals

- Rewriting existing working code
- Implementing the arbitrage bot
- Mobile app improvements
- Cockpit dashboard deployment
- AlphaScout feedback loop activation (future sprint)
- CI/CD for `school/`, `games/`, `cockpit/` services (lower risk, less frequently modified)
- WebSocket rate limiting
- End-to-end testing (Playwright)

## 4. Architecture Overview

No architectural changes — all work builds on existing Clean Architecture:

```
Browser → Next.js Frontend → .NET Backend → PostgreSQL
              ↓ (WebSocket)       ↓
         /ws/swarm          Python AI Engine (+ shared-secret auth NEW)
                                  ↓
                            Rate Limiter (NEW, both layers)

Out of scope: school, games, cockpit, bots services
```

New additions:
- Built-in `Microsoft.AspNetCore.RateLimiting` middleware in backend (.NET 9 native)
- Shared-secret header validation in AI engine
- `Resend` email service integration (service layer only — DB schema already exists)
- Portfolio analytics enhancements (delta on existing `/portfolio` page)
- xUnit test project + Jest tests
- GitHub Actions workflow

**Note:** `docker-compose.yml` already exists at project root with full stack. No changes needed unless new env vars are required.

---

## 5. Sprint Details

### Sprint 1 — Foundation (CI + Critical Safety)

#### 5.1.1 GitHub Actions CI
- Trigger on push to main + PR
- Jobs: build-backend (`dotnet build`), build-frontend (`npm run build`), build-ai-engine (`pip install` + `flake8`), lint (`ESLint`)
- No tests yet (Sprint 3 adds test step)
- Placeholder step for future test execution

#### 5.1.2 AI Engine Shared-Secret Auth
- New middleware in FastAPI: validate `X-Internal-Secret` header
- Secret stored in environment variable `AI_ENGINE_SECRET`
- Backend sends secret on all sidecar calls via `AiSidecarClient`
- Health endpoint (`/health`) and WebSocket endpoints exempted
- Add `AI_ENGINE_SECRET` to `docker-compose.yml` and `.env.example`

#### 5.1.3 Kill Switch PostgreSQL Persistence
- New table `ualgo_kill_switch_state` (active: bool, activated_at: timestamp, reason: text, activated_by: text, deactivated_at: timestamp nullable)
- **Startup behavior:** On AI engine boot, load last kill switch state from DB
- **Write behavior:** `_activate_kill_switch` and `deactivate_kill_switch` both write to DB synchronously before updating in-memory state
- **Read behavior:** On every `analyze()` call, use in-memory cache (not DB poll). DB is source of truth only on restart
- **Multi-instance note:** If Railway scales to multiple AI engine instances, kill switch changes in one instance will NOT propagate to others until restart. This is acceptable for current single-instance deployment. Future improvement: use PostgreSQL LISTEN/NOTIFY for real-time propagation
- Admin toggle endpoint: lives in .NET backend (`POST /api/admin/kill-switch`), authenticated via JWT admin role, calls AI engine's `deactivate_kill_switch` via sidecar. Audit logged to existing `user_audit_event` table

---

### Sprint 2 — Security + Auth Flows

#### 5.2.1 Rate Limiting
- Backend: .NET 9 built-in `Microsoft.AspNetCore.RateLimiting` (no third-party package needed)
  - Fixed window policies:
    - `general`: 100 req/min per IP
    - `auth`: 5 req/min per IP (brute force protection)
    - `ai-chat`: 10 req/min per user (plan-based)
    - `backtest`: 5 req/min per user
  - Applied via `[EnableRateLimiting("policy-name")]` attribute on controllers
- AI Engine: `slowapi` with per-IP limits
  - Scan endpoints: 2 req/min
  - Signal endpoints: 10 req/min

#### 5.2.2 Input Validation
- Add FluentValidation to backend
- Validators for: `SignupRequest`, `SigninRequest`, `BacktestRequest`, `AlertRequest`
- Global validation filter in API pipeline
- **Coexistence with existing validation:** FluentValidation handles request-level validation (field presence, format, length). Existing `AuthService.ValidatePassword()` and email normalization remain as business-rule validation in the service layer. No duplication — FluentValidation catches malformed requests before they reach services; service-layer validation enforces business rules (password strength, email uniqueness)

#### 5.2.3 Email Verification (Resend)
- **DB schema already exists** (migration 001): `user_email_verification_token` table, `is_email_verified` column on `app_user`. No new migration needed
- New `IEmailService` interface in Application layer
- `ResendEmailService` implementation in Infrastructure
- New endpoints in `AuthController`:
  - `POST /api/auth/verify-email?token=...` — validates token, marks user verified
  - `POST /api/auth/resend-verification` — generates new token, sends email
- Email template: verification link with 24h expiry
- Grandfather existing users: `is_email_verified` defaults remain unchanged, only new signups trigger verification flow
- Success criterion: signup → email received → click link → `is_email_verified = true`

#### 5.2.4 Password Reset
- **DB schema already exists** (migration 001): `user_password_reset_token` table. No new migration needed
- New endpoints in `AuthController`:
  - `POST /api/auth/forgot-password` — generates reset token, sends email via `IEmailService`
  - `POST /api/auth/reset-password` — validates token + sets new password (uses existing `ValidatePassword()`)
- Token: cryptographically random, 1h expiry, single-use (mark `consumed_at` after use)
- Rate limited: 3 reset requests per hour per email (uses `auth` rate limit policy)

---

### Sprint 3 — Test Coverage

#### 5.3.1 Backend Tests (xUnit)
- New project: `FinancePlatform.Tests`
- Unit tests for:
  - AuthService (signup, signin, token refresh, lockout)
  - Indicator calculations (RSI, SMA, Bollinger — known input/output pairs)
  - BacktestEngine (basic strategy simulation)
  - Rate limiting behavior
  - FluentValidation validators
  - Email verification token generation/validation
- Integration tests for:
  - Auth flow (signup → verify email → signin → refresh → signout)
  - Backtest API (create → get results)
- Use `WebApplicationFactory` for integration tests with in-memory PostgreSQL (or Testcontainers)
- Target: 60%+ coverage on critical paths (auth, trading, payment)

#### 5.3.2 Frontend Tests (Jest + React Testing Library)
- Configure Jest with Next.js
- Unit tests for:
  - Auth context (login/logout state management)
  - API client (request/response handling, error states)
  - Key components (PriceChart rendering, SignalCard, PositionCard)
- Target: Core component coverage

#### 5.3.3 CI Test Step
- Update GitHub Actions workflow (created in Sprint 1)
- Add `dotnet test` with coverage report
- Add `npm test` with coverage report
- Fail PR if tests fail

---

### Sprint 4 — Portfolio Analytics Enhancement

**Existing state (already built):**
- `/portfolio` page with `EquityCurveLarge`, `PortfolioSummary`, `RiskGauge`, `TradeTable`
- `ualgo_portfolio_snapshot` table (migration 009) with `total_value`, `total_pnl`, `sharpe_ratio`, `win_rate`, `max_drawdown`
- `/api/performance` endpoint proxying to AI engine's `/optimize/performance`

**What's missing (this sprint adds):**

#### 5.4.1 Database
- New migration: `022_trade_history.sql`
  - `ualgo_trade_history` — completed trade records (symbol, side, entry_price, exit_price, quantity, realized_pnl, fees, entry_time, exit_time, strategy, user_id)
  - Add `sortino_ratio` and `daily_pnl` columns to existing `ualgo_portfolio_snapshot` table
  - Indexes on `(user_id, exit_time)` for fast trade history queries
  - **No new snapshot/metrics tables** — extend existing `ualgo_portfolio_snapshot` instead

#### 5.4.2 Backend API
- New endpoints in existing `PerformanceController` (follows existing pattern of proxying to AI engine via `AiSidecarClient`):
  - `GET /api/performance/trades?page=1&size=20` — paginated trade history from `ualgo_trade_history`
  - `GET /api/performance/daily-pnl?period=30d` — daily PnL breakdown
  - `GET /api/performance/sortino` — Sortino ratio calculation
- **Note:** Follows existing pattern where `PerformanceController` uses `AiSidecarClient`. New trade history query can go direct to PostgreSQL via a new method in `AiSidecarClient` or a dedicated repository — depends on whether the calculation logic is better in Python or SQL

#### 5.4.3 Frontend Enhancement
- Enhance existing `/portfolio` page (not a new page):
  - Add `PnLCalendar` component — calendar heatmap of daily PnL (green/red)
  - Add `DrawdownChart` component — underwater chart showing drawdown periods
  - Enhance existing `TradeTable` with sorting, filtering, pagination
  - Add Sortino ratio to existing `RiskGauge` / `PortfolioSummary`
- Plan-based access: Free (7d history), Pro (90d), Premium (unlimited)

---

## 6. Tech Choices

| Need | Choice | Rationale |
|------|--------|-----------|
| Email service | Resend | Free tier (3k emails/month), great DX, React Email templates |
| Rate limiting (backend) | `Microsoft.AspNetCore.RateLimiting` | Built-in .NET 9, no third-party dependency, supports fixed/sliding window + per-IP/per-user |
| Rate limiting (AI engine) | slowapi | Built on limits library, native FastAPI support |
| Validation (backend) | FluentValidation | Separates request validation from business rules, composable |
| Backend tests | xUnit + Moq + WebApplicationFactory | .NET standard, built-in DI support |
| Frontend tests | Jest + React Testing Library | Next.js native support, component testing best practice |
| Charts (portfolio) | lightweight-charts | Already used in project, consistent UX |
| CI/CD | GitHub Actions | Free for public repos, excellent .NET/Node support |

## 7. Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Rate limiting breaks existing users | Start with generous limits, monitor 1 week, then tighten |
| Email verification blocks existing unverified users | Grandfather existing users, only enforce for new signups |
| Kill switch not propagated in multi-instance | Acceptable for current single-instance Railway deployment. Document limitation. Future: LISTEN/NOTIFY |
| Portfolio data backfill | Only track new trades, no historical backfill initially |
| FluentValidation conflicts with existing AuthService validation | Clear separation: FluentValidation = request format, AuthService = business rules |

## 8. Success Criteria

- [ ] GitHub Actions passes on every PR (build + lint)
- [ ] AI engine rejects requests without valid `X-Internal-Secret` header
- [ ] Kill switch state survives AI engine restart (verified by restarting service)
- [ ] Rate limiting returns 429 on excessive requests
- [ ] New users receive verification email after signup
- [ ] Password reset flow works end-to-end (forgot → email → reset → login)
- [ ] Backend test coverage > 60% on critical paths (auth, trading)
- [ ] Trade history displays on enhanced `/portfolio` page
- [ ] PnL calendar and drawdown chart render with real data
- [ ] All changes deployed incrementally without downtime

## 9. Out of Scope (Future Work)

- Arbitrage bot implementation
- AlphaScout feedback loop activation
- Mobile app auth flow
- Cockpit dashboard production deployment
- WebSocket rate limiting
- CI/CD for school, games, cockpit services
- End-to-end testing (Playwright)
- Performance optimization / caching layer
- Multi-instance kill switch propagation (LISTEN/NOTIFY)
