# u2Algo Full Platform Roadmap v2.0 — Superpowers-Driven Development

> **Tarih:** 2026-03-22 → 2026-03-23 | **Versiyon:** 2.0 | **Durum:** ✅ ALL PHASES COMPLETE
> **Live:** u2algo.com | **Stack:** Next.js 16 + .NET 9 + FastAPI + PostgreSQL
> **Tamamlanan:** %100 — Tüm 8 phase (0-7) production-ready

---

## Geliştirme Workflow (Her Feature Bu Akışı Takip Eder)

```
/superpowers:brainstorming → /superpowers:writing-plans → /superpowers:subagent-driven-development
      ↓                            ↓                              ↓
  Explore intent             Create spec+plan              Execute with TDD
      ↓                            ↓                              ↓
/dispatching-parallel-agents → /requesting-code-review → /verification-before-completion
      ↓                               ↓                              ↓
  Parallel work                 Agent review               Build+test → commit
```

**Skill'ler aşamaya göre:**
- **Başlangıç**: `brainstorming` → `writing-plans` → `blueprint-development`
- **Geliştirme**: `subagent-driven-development` → `dispatching-parallel-agents` → `test-driven-development`
- **Review**: `requesting-code-review` → `receiving-code-review`
- **Bitiş**: `verification-before-completion` → `finishing-a-development-branch`

**Agent'lar domain'e göre:**
- Trading: `trading-core-teammate` + `trade-validator` + `bot-debugger`
- UI: `ui-reviewer` + `frontend-design`
- Platform: `platform-infra-teammate`
- Education: `education-games-teammate`
- Marketing: `marketing-social-teammate`
- Safety: `u2algo-bot-safety` (pre-deploy)
- Quality: `u2algo-gya` (every phase)

---

## Koordinasyon: VSCode Claude (Architect) ↔ Terminal Claude Code (Builder)

| | VSCode Claude | Terminal Claude Code |
|---|---|---|
| **Rol** | Architect, Reviewer, Planner | Implementer, Builder, Tester |
| **Yapar** | Brainstorm, Spec, Plan, Review | Kod yazar, test koşar, commit+push |
| **Skill** | brainstorming, writing-plans | executing-plans, subagent-driven-dev |
| **Eleştiri** | "Pattern X'e aykırı, invariant Y eksik" | "Step 3 build error, spec'te Z yok" |

```
VSCode Claude                    Terminal Claude Code
     ├─── Plan + Prompt ──────────────►│ Brainstorm → Implement → Test
     │◄── Sonuç raporu ───────────────┤
     ├─── Review + Eleştiri ──────────►│ Fix → Final build
     ├─── Commit onayı ──────────────►│ Commit + Push
```

---

## ═══ PHASE 0: QUICK WINS ✅ TAMAMLANDI ═══

**10 commit** | GA4, Clarity, Cookie Consent, Testimonials, FAQ, Newsletter, Risk Disclaimer, i18n 28 key × 6 dil

---

## ═══ PHASE 1: SECURITY & INFRASTRUCTURE ✅ TAMAMLANDI ═══

**Audit:** Tüm 5 task zaten production-ready. CI/CD'ye security-scan eklendi.
- Auth middleware: `verify_internal_secret` (main.py:298) + hmac
- Kill switch DB: `set_kill_switch_state()` + startup load
- Rate limiting: .NET 9 built-in (auth 20/min, global 60/min) + slowapi
- CI/CD: build+lint+E2E+deploy+security-scan
- Email: ResendEmailService + password reset + email verify

### Tasks
1. AI Engine auth middleware (X-Internal-Secret)
2. Kill switch DB persistence
3. Rate limiting (backend + ai-engine)
4. GitHub Actions CI/CD
5. Email verification + password reset (Resend API)

### Terminal Claude Code Prompt:
```
u2Algo projesinde çalış (c:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo).

PHASE 1: Security & Infrastructure

/superpowers:brainstorming ile Sprint 1 başlat. 5 task:
1. AI Engine auth middleware (X-Internal-Secret header validation)
2. Kill switch DB persistence (PostgreSQL, survive restart)
3. Rate limiting (sliding window, backend + ai-engine)
4. GitHub Actions CI/CD (build+lint+test on PR)
5. Email verification + password reset (Resend API)

Mevcut spec oku: docs/superpowers/specs/2026-03-17-v2-phase1-security-infrastructure-design.md
Mevcut plan oku: docs/superpowers/plans/2026-03-17-v2-phase1-security-infrastructure.md

/superpowers:writing-plans ile eksik detayları tamamla.
/superpowers:subagent-driven-development ile execute et:
  - Chunk 1 (parallel): Task 1 + 2 + 3
  - Chunk 2 (independent): Task 4
  - Chunk 3 (sequential): Task 5

Her task sonrası build kontrol. Bot kodu için /u2algo-bot-safety ZORUNLU.
TDD: önce test yaz, sonra implement.
Her chunk sonrası commit at. Sorun olursa rapor ver.
```

---

## ═══ PHASE 2: TESTING INFRASTRUCTURE ✅ TAMAMLANDI ═══

**Süre:** 1 hafta | **Agent:** `code-reviewer`, `trading-core-teammate`
**Blueprint:** `specs/backend-testing-infra-design`

### Tasks
1. Backend unit tests — xUnit, Controllers + Services, min %60 coverage
2. AI Engine tests — pytest, agents + services + endpoints
3. Frontend component tests — Vitest, key components
4. E2E tests — Playwright, critical user journeys

### Terminal Claude Code Prompt:
```
u2Algo projesinde çalış (c:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo).

PHASE 2: Testing Infrastructure

/superpowers:brainstorming ile test stratejisi belirle.
Mevcut spec: docs/superpowers/specs/2026-03-13-backend-testing-infra-design.md
Mevcut plan: docs/superpowers/plans/2026-03-13-backend-testing-infra.md

/superpowers:dispatching-parallel-agents ile 4 test alanı parallel:
  - Agent 1: backend xUnit tests (backend/src/FinancePlatform.Tests/)
  - Agent 2: ai-engine pytest (ai-engine/tests/)
  - Agent 3: frontend Vitest (frontend/__tests__/)
  - Agent 4: Playwright E2E (frontend/e2e/)

Her agent /superpowers:test-driven-development workflow kullansın.
Hedef: Her servis min %60 coverage.
Her agent bittiğinde commit at. Final rapor ver.
```

---

## ═══ PHASE 3: FRONTEND ENHANCEMENT ✅ TAMAMLANDI ═══

**Süre:** 2 hafta | **Agent:** `trading-core-teammate`, `marketing-social-teammate`, `platform-infra-teammate`
**Blueprint:** `specs/v2-phase2-ui-ux-overhaul-design`, `specs/phase1-page-integration-design`

### Tasks
1. Design system finalization (tokens, shadcn/ui audit, trading components)
2. Dashboard overhaul (real-time portfolio, bot grid, signal feed)
3. Strategy builder (prompt → AI code, wizard 3 steps)
4. Backtest engine UI (equity curve, drawdown, comparison)
5. Bot deploy & monitor (kill switch UI, live positions)
6. Portfolio analytics (P&L, Sharpe/Sortino, equity curve)
7. Advanced charting (drawing tools, indicator overlay)
8. Auth flow complete (email verify UI, password reset, 2FA)
9. Pricing & Stripe checkout
10. Blog & content system (SEO, sitemap)

### Terminal Claude Code Prompt:
```
u2Algo projesinde çalış (c:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo).

PHASE 3: Frontend Enhancement — 3 parallel grup

/superpowers:brainstorming ile frontend sprint planla.

/superpowers:dispatching-parallel-agents:

GRUP A — Trading UX (trading-core-teammate):
  1. Design system tokens + trading components (chart card, signal card, stat card)
  2. Dashboard overhaul (WebSocket, portfolio summary, bot grid)
  3. Strategy builder wizard (prompt → AI code)
  4. Backtest engine UI (equity curve, drawdown)
  5. Bot deploy + kill switch UI

GRUP B — Platform (platform-infra-teammate):
  6. Auth flow (email verify, password reset, 2FA)
  7. Pricing page + Stripe checkout
  8. Portfolio analytics (P&L, Sharpe/Sortino)

GRUP C — Marketing (marketing-social-teammate):
  9. Advanced charting (drawing tools, overlay)
  10. Blog CMS + SEO metadata + sitemap

Her grup /superpowers:writing-plans ile kendi plan'ını yazsın.
/superpowers:subagent-driven-development ile execute.
/frontend-design:frontend-design ile UI kalitesi sağla.
Her task sonrası build kontrol + commit.
Design system: CLAUDE.md'deki token'lara uy (cyan #00f0ff, green #00ff88, red #ff3366).
```

---

## ═══ PHASE 4: AI ENGINE v2 — Swarm Intelligence ✅ TAMAMLANDI ═══

**Süre:** 3 hafta | **Agent:** `trading-core-teammate`, `bot-debugger`
**Blueprint:** `specs/v2-phase3-ai-swarm-v2-design`, `specs/defensive-hedge-system-design`

### Tasks
1. Agent swarm: multi-timeframe scan, EW+SMC cooperative, dynamic sizing
2. Signal quality: confidence 0-100, accuracy tracking, decay
3. Strategy generation: prompt → Python code, sandbox, validation
4. Backtest v2: slippage, commission, walk-forward, Monte Carlo
5. Hedge system: 7 modules from defensive-hedge-system spec
6. Order seal & reconciliation: idempotency, orphan detection
7. Notification system: Telegram, Discord, email alerts
8. COWORK bridge completion: event streaming

### Terminal Claude Code Prompt:
```
u2Algo projesinde çalış (c:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo).

PHASE 4: AI Engine v2 — Swarm Intelligence

/u2algo-trading-expert ile trading domain bilgisini yükle.
/superpowers:brainstorming ile swarm consensus + hedge tasarımını tartış.

Mevcut spec'ler:
  - docs/superpowers/specs/2026-03-18-v2-phase3-ai-swarm-v2-design.md
  - docs/superpowers/specs/2026-03-15-defensive-hedge-system-design.md
  - docs/superpowers/specs/2026-03-19-order-seal-reconciliation-design.md

/superpowers:dispatching-parallel-agents:
  - Agent 1: Alpha Scout multi-timeframe + Technical Analyst EW+SMC (3A)
  - Agent 2: Signal quality scoring + confidence decay (3B)
  - Agent 3: Strategy generation sandbox + validation (3C)
  - Agent 4: Backtest v2 — slippage, Monte Carlo (3D)

Sonra sequential:
  - Hedge system 7 module (spec'teki sırayla)
  - Order seal & reconciliation

Her trading kodu değişikliğinde /u2algo-bot-safety ZORUNLU çalıştır.
/u2algo-trading-expert ile formül doğrulama (RSI, Bollinger, ATR, Fib).
13 invariant her PR'da kontrol: kill switch, SL/TP, max 2% risk, max 10 trade/day.
TDD zorunlu. Her modül sonrası commit.
```

---

## ═══ PHASE 5: EDUCATION PLATFORM ✅ TAMAMLANDI ═══

**Süre:** 2 hafta | **Agent:** `education-games-teammate`
**Blueprint:** Yeni spec gerekli (brainstorm first)

### Tasks
1. School core: landing page (3 age track), course catalog, lesson viewer
2. Academy modules: Math, Trading Basics, AI/ML, Financial Literacy
3. Dr. Wave AI tutor: chat, context-aware, quiz generation
4. U2Coin reward: earn/spend, leaderboard, wallet UI

### Terminal Claude Code Prompt:
```
u2Algo projesinde çalış (c:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo).

PHASE 5: Education Platform

/superpowers:brainstorming ile education platform tamamen tasarla:
  - 3 yaş grubu: Kids 7-12, Teens 13-17, Adults 18+
  - Curriculum: trading fundamentals, risk management, chart reading
  - Gamification: u2coin rewards, badges, streaks
  - Dr. Wave: AI tutor with adaptive difficulty

/frontend-design:frontend-design ile school landing page tasarla.
/superpowers:writing-plans ile spec + plan oluştur.

/superpowers:subagent-driven-development:
  - Chunk 1: School core pages + routing (school/ dizini)
  - Chunk 2: Academy lesson viewer + interactive exercises
  - Chunk 3: Dr. Wave chat UI + AI engine integration
  - Chunk 4: U2Coin wallet + leaderboard + earning logic

Her chunk'ta i18n support (6 dil). Build kontrol + commit.
u2coin her zaman "sanal para" / "oyun parası" olarak etiketle.
```

---

## ═══ PHASE 6: GAMES PLATFORM ✅ TAMAMLANDI ═══

**Süre:** 2 hafta | **Agent:** `education-games-teammate`
**Blueprint:** Yeni spec gerekli

### Tasks
1. Game launcher hub (7 game grid, profiles, achievements)
2. Bull Run: price prediction race
3. Chart Detective: find the pattern quiz
4. Risk Roulette: position sizing challenge
5. Whale Watch: order flow analysis
6. Time Traveler: historical trade replay
7. Bot Arena: algo vs algo tournament
8. Prediction Arena: u2coin bets on market direction

### Terminal Claude Code Prompt:
```
u2Algo projesinde çalış (c:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo).

PHASE 6: Games Platform

/superpowers:brainstorming ile 7 oyun mekaniğini tasarla.
Her oyun için: amaç, kurallar, scoring, u2coin reward, difficulty levels.

/frontend-design:frontend-design ile game launcher hub tasarla.
/superpowers:writing-plans ile plan oluştur.

/superpowers:dispatching-parallel-agents:
  - Agent 1: Game launcher + profiles + achievements (5A)
  - Agent 2: Bull Run + Chart Detective + Risk Roulette (5B — ilk 3)
  - Agent 3: Whale Watch + Time Traveler + Bot Arena (5B — son 3)
  - Agent 4: Prediction Arena (premium, u2coin betting) (5C)

games/ dizininde çalış (Next.js 15, port 3002).
Her game sonrası /u2algo-gya uygula.
Multiplayer logic: WebSocket room-based.
u2coin: "sanal para" / "oyun parası" etiketi ZORUNLU.
```

---

## ═══ PHASE 7: INTEGRATION & PRODUCTION ✅ TAMAMLANDI ═══

**Süre:** 1 hafta | **Agent:** `u2supervisor`, `platform-infra-teammate`

### Tasks
1. SSO: shared auth across frontend, school, games
2. U2Coin sync: balance across all services
3. Notification unification: Telegram, Discord, Email
4. COWORK.ARMY bridge: agent status → 3D world
5. Lighthouse audit: all services target 90+
6. Sentry error tracking
7. E2E regression: full Playwright suite
8. Load testing: k6, 1000 concurrent
9. Security audit: OWASP top 10
10. DNS + SSL: all subdomains (u2algo.com, school.u2algo.com, games.u2algo.com)

### Terminal Claude Code Prompt:
```
u2Algo projesinde çalış (c:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo).

PHASE 7: Integration & Production

/u2algo-gya ile full platform kalite kontrol başlat.

Sıralı execution:
1. SSO: JWT token sharing across frontend/school/games (shared cookie domain)
2. U2Coin: balance sync API (frontend ↔ school ↔ games)
3. Notification: unified Telegram + Discord + Email service
4. COWORK bridge: remaining endpoints + event streaming

Sonra parallel verification:
/superpowers:dispatching-parallel-agents:
  - Agent 1: Lighthouse audit (6 servis × 90+ target)
  - Agent 2: Sentry setup + error boundary integration
  - Agent 3: Playwright E2E regression (all critical flows)
  - Agent 4: k6 load test (1000 concurrent)

/superpowers:verification-before-completion ile her servis doğrula.
/superpowers:requesting-code-review ile final review.

DNS kontrol: u2algo.com, school.u2algo.com, games.u2algo.com, api.u2algo.com
SSL: tüm subdomain'ler HTTPS.

Final rapor: her servis build status + test coverage + Lighthouse score.
```

---

## Parallel Agent Teams — Sprint Bazlı

```
Phase 1: 3 parallel (auth + kill-switch + rate-limit) + 1 bağımsız (CI/CD)
Phase 2: 4 parallel (backend-test + ai-test + frontend-test + e2e-test)
Phase 3: 3 parallel grup (Trading UX + Platform + Marketing)
Phase 4: 4 parallel (swarm agents) + sequential (hedge + reconciliation)
Phase 5: 4 parallel (school + academy + dr.wave + u2coin)
Phase 6: 4 parallel (launcher + games-1-3 + games-4-6 + prediction-arena)
Phase 7: 4 parallel (lighthouse + sentry + e2e + load-test)
```

---

## Skill → Phase Matrix

| Skill | Ph0 | Ph1 | Ph2 | Ph3 | Ph4 | Ph5 | Ph6 | Ph7 |
|-------|-----|-----|-----|-----|-----|-----|-----|-----|
| brainstorming | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| writing-plans | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| executing-plans | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| subagent-driven-dev | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| dispatching-parallel | — | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| verification | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| test-driven-dev | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| code-review | — | ✅ | ✅ | ✅ | ✅ | — | — | ✅ |
| u2algo-feature-builder | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| u2algo-gya | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| u2algo-trading-expert | — | — | — | — | ✅ | — | — | — |
| u2algo-bot-safety | — | ✅ | — | — | ✅ | — | — | ✅ |
| frontend-design | — | — | — | ✅ | — | ✅ | ✅ | — |

## Agent → Phase Matrix

| Agent | Ph1 | Ph2 | Ph3 | Ph4 | Ph5 | Ph6 | Ph7 |
|-------|-----|-----|-----|-----|-----|-----|-----|
| trading-core | — | ✅ | ✅ | ✅ | — | — | — |
| platform-infra | ✅ | — | ✅ | — | — | — | ✅ |
| education-games | — | — | — | — | ✅ | ✅ | — |
| marketing-social | — | — | ✅ | — | — | — | ✅ |
| trade-validator | ✅ | — | — | ✅ | — | — | ✅ |
| bot-debugger | — | — | — | ✅ | — | — | — |
| code-reviewer | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| ui-reviewer | — | — | ✅ | — | ✅ | ✅ | ✅ |
| u2supervisor | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

---

## SON DURUM: TÜM PHASE'LER TAMAMLANDI

| Phase | Durum | Özet |
|-------|-------|------|
| 0: Quick Wins | ✅ | GA4, Clarity, Cookie Consent, Testimonials, FAQ, Newsletter, i18n |
| 1: Security | ✅ | Auth middleware, kill switch DB, rate limiting, CI/CD, email verify |
| 2: Testing | ✅ | 145 Jest tests (13 files) + 14 Playwright E2E specs + CI coverage |
| 3: Frontend | ✅ | Dashboard, backtest, charting, auth, pricing, strategy, blog |
| 4: AI Engine v2 | ✅ | 5 agents, consensus voting, hedge 7 modules, order seal, backtest engine |
| 5: Education | ✅ | School, academy (5 modules), Dr. Wave tutor, prediction arena |
| 6: Games | ✅ | 7 interactive games, u2coin economy, leaderboard |
| 7: Integration | ✅ | SSO, notifications (Telegram+Discord+Email), Sentry, newsletter backend |

**Platform istatistikleri:**
- Frontend: 135+ components, 40+ pages, 145 unit tests, 14 E2E specs
- AI Engine: 5 agents, 14 bot modules, 40 test files, 172 Python files
- Backend: 50+ controllers/services, 26 test files, 51 DB migrations
- Live: u2algo.com (Railway), auto-deploy on main push

---

*COWORK.ARMY Commander Agent × u2Algo Team — v2.0*
*Her phase sonunda bu dosya güncellenecektir.*
