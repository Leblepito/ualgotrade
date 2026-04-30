# u2Algo — AI-Powered Crypto Trading Platform

## Project Overview
u2Algo is an AI-powered crypto trading platform where users write prompts to generate strategies, backtest them, and deploy AI trading bots. Pure trading focus: signals, analysis, bot management, marketplace.

## Architecture
- **Frontend**: Next.js 16 + React 19 + TypeScript + Tailwind 4 (`frontend/`)
- **Backend**: net9.0 (5 csproj) + C# + PostgreSQL 15 (`backend/`) — **.NET 10 LTS migration açık track** (evo-2026-W17). Bump 5 csproj + integration test + Railway runner update gerektirir; mimar onayı bekliyor.
- **AI Engine**: Python 3.12 + FastAPI (`ai-engine/`) — trading bots, signals, AI strategy generation
- **Database**: PostgreSQL 15 with 64 migrations (`database/postgres/`)

## Deploy
- **🚧 Migration in progress (2026-04-30): Railway → AWS EC2 + Docker Compose.** Plan: `~/.claude/plans/med-ui-tra-railway-to-aws-migration.md`. Yeni deploy hedefi: tek EC2 t3.xlarge sunucu, eu-central-1, Caddy reverse proxy + auto-SSL.
- Eski Railway konfig dosyaları (`railway.toml`) silindi; deployment env-var bazlı, deploy-yer bağımsız.
- Faz 2-4 tamamlanana kadar Railway hala canlı olabilir (rollback için).

## Key Rules
- NEVER break the running backend/ai-engine — protect production systems
- Use superpowers skills BEFORE and AFTER every task
- Backend changes allowed but be careful — no breaking changes to existing endpoints
- LLM uretilen kod ASLA dogrudan exec() ile calistirilmaz — sandbox + code_validator

## Multi-Terminal Development (3 Paralel Oturum)

- **FRONTEND** (`frontend/`), **BACKEND** (`backend/`), **AI-ENGINE** (`ai-engine/`)
- Her gorevde 3 faz ZORUNLU: Baslangic (brainstorm+plan) → Gelistirme (TDD+debug) → Dogrulama (verify+review+GYA)

---

## Frontend Inventory (`frontend/`)

### Route Groups — `app/(platform)/`
| Route | Page | Description |
|-------|------|-------------|
| `/admin` | AdminPanel | Users, bots, config, audit, payments |
| `/analysis` | AnalysisClient | Multi-timeframe market analysis |
| `/backtest` | BacktestClient | Strategy backtesting engine |
| `/bot` | BotPageClient | Bot command center (EW-SMC, Hedge, AI bots) |
| `/dashboard` | DashboardClient | KPI cards, bot status, signals, trades table |
| `/indicators` | IndicatorsClient | Chart workbench with technical indicators |
| `/marketplace` | MarketplaceClient | Strategy marketplace + publish |
| `/performance` | PerformanceClient | Portfolio performance, PnL, heatmaps |
| `/portfolio` | PortfolioClient | Portfolio overview |
| `/settings` | SettingsClient | Profile, 2FA, API keys, notifications |
| `/signals` | SignalsClient | AI consensus signals with filters |
| `/strategies` | StrategiesClient | Strategy builder (prompt → AI code → deploy) |
| `/swarm` | SwarmClient | AI agent swarm dashboard |
| `/trading` | TradingHub | Unified trading command center (NEW — PR #42) |

### API Routes — `app/api/`
| Route | Purpose |
|-------|---------|
| `/api/[...proxy]` | Catch-all → .NET backend |
| `/api/binance` | Multi-mirror Binance REST proxy (price, klines, exchangeInfo, tickers) |
| `/api/bot` | AI Engine → bot status, start/stop, scan |
| `/api/chat` | Claude + Gemini AI chat |
| `/api/cockpit` | Trading command center (NEW) |
| `/api/copy-trade` | Copy trading features (NEW) |
| `/api/signals-v2` | Enhanced signal endpoints (NEW) |
| `/api/smc-scanner` | AI Engine → SMC scanner |
| `/api/strategies` | AI Engine → strategy CRUD + generate + backtest |
| `/api/swarm` | AI Engine → swarm signals, status |
| `/api/trading` | Trading Hub unified endpoints (NEW) |

### Components
| Directory | Key Components |
|-----------|---------------|
| `ui/` | Badge, Button, Card, Dialog, Input, Modal, Select, Tabs, Tooltip |
| `landing/` | HeroSection, FeatureCards, FAQSection, CTABanner, ROICalculator, Testimonials |
| `chart/` | TVChartContainer (TradingView), ChartCore, IndicatorOverlays, PositionOverlay |
| `trading/` | BotStatusCard, DrawdownGauge, RiskGauge, SignalCard, TradingTerminal |
| `strategy/` | StrategyCard, StrategyChat, StrategyCodePreview, StrategyParamEditor |
| `dashboard/` | WidgetGrid + 6 widgets (ActiveBots, AiSignals, LiveTrades, PnlSummary, PriceChart, RiskMonitor) |
| `shared/` | AnimatedCounter, GlassCard, MeshGradient, ScrollReveal |
| `layout/` | Breadcrumbs, MobileNav, Navbar, PlatformShell, PlatformSidebar |
| `marketplace/` | PurchaseModal, ReviewForm, StrategyCompareTable, StarRating |
| `swarm/` | ActivityFeed, AgentStatusCard, ConsensusViewer |
| `bot-deploy/` | ActivityLog, EmergencyStop, ExchangeConnect, RiskSettings |
| `admin/` | AdminKPICard, AdminNav, RevenueChart, UserFunnelChart |
| `funding/` | FundingRatePanel, FundingMsbSetupPanel, FundingRateSubChart |

### Hooks (8)
`useBinanceKline`, `useBinanceStream`, `useBotEvents`, `useCorrelationMatrix`, `useSMCScanner`, `useSwarmWebSocket`, `useUser`, `useWebSocket`

### Contexts (2)
`SwarmWebSocketContext` — agent health, signals, kill switch, toasts
`TradingContext` — symbol, timeframe, bot status, positions, demo mode

### Lib Utilities
`analytics`, `auth`, `cn`, `design-tokens`, `drawings`, `fetcher`, `metadata`, `notifications`, `plan-config`, `publicEnv`, `rate-limit`, `schemas`, `site`, `swarm`, `utils` + `i18n/`, `tradingview/`

---

## Backend Inventory (`backend/`)

### Controllers (22)
| Controller | Route | Purpose |
|-----------|-------|---------|
| AuthController | `/api/auth` | Signup, login, refresh, logout, 2FA |
| AccountController | `/api/account` | Profile, subscription, settings |
| AdminController | `/api/admin` | Grant premium, audit log, user management |
| AIController | `/api/ai` | Claude/Gemini streaming chat |
| AgentSwarmController | `/api/swarm` | Python AI engine proxy |
| BacktestController | `/api/backtest` | Strategy backtesting (rate limited 5/min) |
| IndicatorsController | `/api/indicators` | SMA, RSI, Elliott Wave calculations |
| AlertController | `/api/alerts` | Price/level alert CRUD |
| CompositeAlertController | `/api/composite-alerts` | Multi-condition alert rules |
| MarketDataController | `/api/market-data` | Klines, tickers, funding rates |
| PerformanceController | `/api/performance` | Portfolio, daily PnL, metrics |
| TradeSetupController | `/api/trade-setups` | SMC/Elliott Wave setup CRUD |
| AnalysisController | `/api/analysis` | Multi-timeframe market analysis |
| DailyAnalysisController | `/api/daily-analysis` | Daily market reports |
| StripeController | `/api/stripe` | Checkout, subscriptions, webhooks |
| CryptoPaymentController | `/api/crypto-payment` | NOWPayments crypto |
| IyzicoController | `/api/iyzico` | Iyzico Turkish gateway |
| PayTrController | `/api/paytr` | PayTR Turkish gateway |
| FundingRateController | `/api/funding-rate` | Perpetual funding rates |
| MarketplaceController | `/api/marketplace` | Strategy templates |
| EmailController | `/api/email` | Verification, password reset |
| TwoFactorController | `/api/2fa` | 2FA setup, verify, disable |

### Middleware Pipeline
`ExceptionHandlerMiddleware` → `SecurityHeadersMiddleware` → `CsrfMiddleware` → `AuditMiddleware`

### Database: 64 Migrations (001-064)
auth, payments, backtests, alerts, agent swarm, portfolio, strategies, order tracking, 2FA, audit log, kill switch, marketplace, notification preferences

---

## AI Engine Inventory (`ai-engine/`)

### Endpoints
`health`, `agents`, `signals`, `orchestrator`, `strategies`, `execution`, `events`, `admin`, `optimization`, `daily_analysis`, `smc_scanner`, `ws`, `setups`, `bot_deploy`, `indicators`

### Agent Swarm (8 core trading agents)
alpha_scout, technical_analyst, risk_sentinel, quant_lab, hedge_agent, orchestrator, signal_team, base_agent

### Services
**Trading:** ew_smc_bot, hedge_bot, order_gateway, order_manager, order_seal, position_tracker, reconciliation, risk_manager, trade_execution, signal_engine, smc_engine, binance_trading, binance_ws
**Bot Package:** orchestrator, executor, reconciler, lifecycle, order_placer, hedge_coord, position_mgmt, notifier, state
**Platform:** db, encryption, code_validator, sandbox_runner, llm_strategy, paper_trade
**Notifications:** telegram_bot, telegram_notifier, notification_service

### Indicators (11)
`rsi`, `bollinger`, `macd`, `elliott_wave`, `smc`, `support_resistance`, `elliott_smc_setup`, `market_regime`, `rsi_divergence`, `multi_timeframe`

---

## Trading Domain Expertise (ZORUNLU BILGI)

### Teknik Indikatorler
- **RSI**: Overbought >70, oversold <30, Wilder smoothing, divergence patterns
- **Bollinger Bands**: Squeeze detection, %B (0=alt, 1=ust), SMA(20) +/- 2*stdev
- **Elliott Wave**: 5-dalga impulse + 3-dalga correction, Wave 3 en uzun
- **SMC**: Order blocks, FVG, liquidity sweep, MSB
- **Fibonacci**: Retracement: 23.6/38.2/50/61.8/78.6 | Extension: 127.2/161.8/261.8
- **ATR**: SL = entry - 1.5*ATR, TP = entry + 2.0*ATR
- **MACD**: EMA(12)-EMA(26), signal=EMA(macd,9), histogram crossover
- **VWAP**: cumsum(typical_price * volume) / cumsum(volume)

### Risk Yonetimi Formulleri (ASLA IHLAL ETME)
```
Position Size = (Hesap * Risk%) / |Entry - SL|
Max risk/trade = %2    |  Max exposure/asset = %25
Kill switch = %15 drawdown (DB-backed, ASLA in-memory)
TP1 fill (%60) → SL breakeven'a tasi
Max 10 trade/gun  |  Half-Kelly: f = max(0, ((b*p - q) / b) / 2)
```

### Bot Guvenlik Invariant'lari (KRITIK — 13 madde)
1. Kill switch DB'de persist — restart'ta kaybolmamali
2. Reconciler ASLA mevcut order'i yeniden olusturmaz (idempotent)
3. Her pozisyona TAM 1 SL + max 2 TP — duplicate YASAK
4. Hedge mode: (symbol, positionSide) tuple ile key'lenmeli
5. WebSocket kopma: otomatik reconnect + state recovery
6. Exchange API hata: exponential backoff, max 5 retry
7. TP1-TP2 arasi pozisyon 0 olursa: graceful handle
8. Order seal: bir kez yerlestirildiyse tekrar yerlestirilmez
9. live_pos_map key: (symbol, positionSide) tuple
10. Hedge cooldown: 5dk ayni symbol'e hedge YASAK
11. Hedge pozisyon sayisi <= max_hedge_positions (default 3)
12. Cancel operations positionSide-aware olmali
13. Max risk/trade = %2, max exposure/asset = %25

## Superpowers Blueprint Sistemi

Tum gelistirme `docs/superpowers/` blueprint'lerine bagli.

### Blueprint Arama Tablosu
| Alan | Spec | Plan |
|---|---|---|
| Bot trading logic | `specs/defensive-hedge-system-design` | `plans/defensive-hedge-system` |
| Order execution | — | `plans/trade-execution-pipeline` |
| Bot refactoring | `specs/bot-modular-refactor-design` | `plans/bot-modular-refactor` |
| Hedge entegrasyon | `specs/hedge-full-integration-design` | `plans/hedge-full-integration` |
| Security/Auth | `specs/v2-phase1-security-infrastructure-design` | `plans/v2-phase1-security-infrastructure` |
| Testing | `specs/backend-testing-infra-design` | `plans/backend-testing-infra` |
| AI Swarm | `specs/v2-phase3-ai-swarm-v2-design` | `plans/v2-phase3-ai-swarm-v2` |
| Charts | `specs/v2-phase3b-advanced-chart-design` | `plans/v2-phase3b-advanced-chart` |
| UI/UX | `specs/v2-phase2-ui-ux-overhaul-design` | `plans/v2-phase2-ui-ux-overhaul` |
| Marketplace | `specs/v2-phase4-marketplace-subscription-design` | `plans/phase4-pricing-admin-plan` |
| WebSocket | `specs/websocket-realtime-design` | `plans/websocket-realtime` |
| E2E Test | — | `plans/day1-e2e-test-playwright` |
| Landing Conversion | `specs/landing-conversion-quick-wins-design` | `plans/landing-conversion-quick-wins` |
| Site Redesign | `specs/full-site-redesign-design` | `plans/full-site-redesign` |

## Trading Guvenlik Kurallari
- Exchange API key/secret ASLA source code'da — Fernet AES-256 encryption at rest
- Sidecar auth: X-Internal-Secret header tum dahili cagrilarda
- LLM uretilen kod: ASLA exec() — sandbox + code_validator zorunlu
- Tum trading endpoint'lerinde rate limiting (sliding window, Redis-backed)
- Audit log: order placement, position change, kill switch trigger
- Double Submit Cookie for CSRF, CSP nonce-based (no unsafe-inline)

## Design System (ZORUNLU)
- Card bg: `bg-white/[0.03]`, `bg-white/[0.02]` with `border border-white/[0.06]`
- Primary accent: `text-[#00f0ff]` (cyan)
- Success/bullish: `text-[#00ff88]`, Danger/bearish: `text-[#ff3366]`
- Warning: `text-[#ffaa00]`, Muted: `text-slate-400`, Heading: `text-white font-display`
- Corners: `rounded-xl`, Gradient btn: `bg-gradient-to-r from-[#00f0ff] to-[#0080ff]`
- Glass: `backdrop-blur-sm`, CTA glow: `animate-cta-glow`
- Tokens: `lib/design-tokens.ts` (TS) synced with `globals.css` (CSS custom properties)

## Auth & Plan Gating
```tsx
const { user, isPro, planCode } = useUser();
// free: 3 strategy/day, 3 backtest/day
// pro: unlimited backtest + paper trade
// premium: live trade bot, unlimited strategies
```

## Dev Commands
```bash
cd frontend && npx next dev                              # Frontend
cd frontend && npx playwright test                       # E2E
cd frontend && npm test                                  # Jest unit
cd backend && dotnet test src/FinancePlatform.Tests      # Backend xUnit
```

## Domain Structure
| Domain | Pages | Agent |
|--------|-------|-------|
| Trading | /bot, /signals, /analysis, /backtest, /performance, /indicators | trading-core |
| Strategies | /strategies, /strategies/new, /strategies/[id] | trading-core |
| Dashboard | /dashboard, /portfolio | trading-core |
| Platform | /admin/*, /settings, /auth, /marketplace, /pricing | platform-infra |
| Landing | /, /how-it-works, /features, /swarm | marketing-seo |

## Skills
- **u2algo-feature-builder**: Mimari, pattern, scaffold. Her kod yazarken oku.
- **u2algo-gya**: GYA kalite dongusu. Her faz basinda otomatik uygula.
- **u2algo-trading-expert**: Trading domain bilgisi.
- **u2algo-bot-safety**: Bot deploy oncesi guvenlik kontrolu.
- **u2algo-blueprint-executor**: Superpowers spec/plan eslestirme ve TDD ile yurutme.

## SuperAgent MCP (23 tools)

SuperAgent MCP server: workflow orchestration, multi-provider AI delegation, prompt patterns, persistent memory, Codex bridge + u2Algo custom tools.

### MCP Servers (4)
| Server | Purpose |
|--------|---------|
| context7 | Library documentation lookup |
| playwright | Browser automation, E2E testing |
| sequential-thinking | Complex multi-step reasoning |
| superagent | 23-tool workflow + delegation + memory + codex |

### Core Tools (19)
| Tool | Purpose |
|------|---------|
| `workflow_brainstorm` | Structured brainstorming before coding |
| `workflow_plan` | Spec -> TDD implementation plan |
| `workflow_code_review` | Code review against spec |
| `delegate_to_ai` | Delegate tasks to any AI provider (7 providers) |
| `delegate_code_review` | Independent 2nd opinion from different AI |
| `provider_list` | List configured AI providers |
| `skill_create/read/list/update` | Runtime skill management |
| `prompt_pattern_list/get` | 20 distilled prompt patterns |
| `memory_save/get/list/delete` | Cross-session persistent memory |
| `codex_task/review/adversarial_review` | Codex CLI bridge |

### u2Algo Custom Tools (4)
| Tool | Purpose |
|------|---------|
| `u2algo_trading_workflow` | Trading-aware brainstorm with domain context |
| `u2algo_bot_safety_check` | 17-invariant safety audit for bot code |
| `u2algo_strategy_review` | Strategy review with quant metrics |
| `u2algo_save_blueprint` | Save brainstorm/plan as superpowers spec/plan |

### Memory Keys (permanent)
- `u2algo_tech_stack` — Architecture reference
- `u2algo_bot_invariants_count` — 17 safety invariant summary
- `u2algo_mcp_servers` — MCP server inventory
- `u2algo_design_system` — Design tokens reference

---

## Memory Sistemi (.claude/memory/)

Her oturum başında `.claude/memory/MEMORY.md` okunur. Kalıcı bağlam sağlar.

| Dosya | İçerik |
|-------|--------|
| `MEMORY.md` | Index — proje özeti, aktif çalışma, kritik kurallar |
| `project_status.md` | Railway deploy durumu, bilinen sorunlar, sprint durumu |
| `tech_decisions.md` | Proxy pattern, Railway URL, Binance WS, fetchWithRetry |
| `trading_patterns.md` | Sinyal formatları, bot lifecycle, 13 güvenlik invariantı |
| `design_system.md` | Dark theme, cyan accent, token referansı |

**Ne zaman güncelle:** Yeni mimari karar alındığında, sorun çözüldüğünde veya önemli pattern değiştiğinde ilgili dosyayı güncelle.

---

## Permission Rules (.claude/settings.json)

### Allow (otomatik izin)
- `npm run dev/build/lint/test/typecheck`
- `npm:*`, `npx:*`
- `git status/diff/log/branch/fetch/add`
- `dotnet build/test/restore`
- `python3:*`, `python -m pytest:*`
- Tüm SuperAgent MCP tools

### Deny (onaysız yapılamaz)
- `rm -rf` (herhangi bir varyant)
- `git push --force origin main`
- `git reset --hard`
- `railway up` veya `railway deploy` — production deploy sadece push to main
- `.env` dosyalarına yazma
- API key veya secret içeren komutlar

---

## Error Handling Pattern (fetchWithRetry)

`frontend/lib/fetchWithRetry.ts` — tüm AI Engine proxy çağrılarında kullan.

```typescript
import { fetchWithRetry, retryErrorToNextResponse } from "@/lib/fetchWithRetry";

// GET handler örneği
try {
  const res = await fetchWithRetry(`${AI_ENGINE_URL}/endpoint`, {
    headers: engineHeaders(),
    // timeoutMs varsayılan: GET=10s, POST=30s
  });
  if (!res.ok) return NextResponse.json({ error: `Engine ${res.status}` }, { status: res.status });
  return NextResponse.json(await res.json());
} catch (e) {
  return retryErrorToNextResponse(e);
}

// POST / uzun işlem
const res = await fetchWithRetry(url, {
  method: "POST",
  headers: engineHeaders(),
  body: JSON.stringify(payload),
  timeoutMs: 60_000,  // custom timeout
});
```

### Retry Mantığı
| Durum | Davranış |
|-------|---------|
| 429 Too Many Requests | `Retry-After` header'dan süre al (default 2s), retry |
| 529 Overloaded | Exponential backoff ile retry |
| Network/DNS hatası | Exponential backoff: 1s → 2s → 4s (max 3 retry) |
| Timeout | Throw `FetchRetryError` (code: TIMEOUT), retry YOK |
| Diğer HTTP hataları | Direkt dön — caller handle eder |

### Son güncelleme: 2026-04-15

---

## Superpowers Workflow (ZORUNLU AKIS)

Her gelistirme gorevi su sekilde yurur:

### 1. Baslangic
- `brainstorming` skill: Konu analiz, 2-3 yaklasim sun, ONAY al
- `writing-plans` skill: Gorevi alt gorevlere bol, docs/superpowers/plans/ kaydet

### 2. Gelistirme
- `test-driven-development` skill: Once test (RED), sonra kod (GREEN), sonra temizle (REFACTOR)
- `subagent-driven-development` skill: Her gorev icin implementer + reviewer dispatch

### 3. Dogrulama
- `verification-before-completion` skill: Build + test + lint ciktisi goster, ANCAK O ZAMAN bitti de
- `systematic-debugging` skill: Bug ciktiginda REPRODUCE -> IZOLE -> KOK NEDEN -> FIX -> DOGRULA

### Skill Listesi (.claude/skills/)
| Skill | Komut | Tetikleyici |
|-------|-------|------------|
| brainstorming | Skill({skill:"brainstorming"}) | Her yeni feature oncesi |
| writing-plans | Skill({skill:"writing-plans"}) | Spec onaylandiktan sonra |
| subagent-driven-development | Skill({skill:"subagent-driven-development"}) | Plan hazirken |
| test-driven-development | Skill({skill:"test-driven-development"}) | Kod yazmadan once |
| verification-before-completion | Skill({skill:"verification-before-completion"}) | Bitti demeden once |
| systematic-debugging | Skill({skill:"systematic-debugging"}) | Her bug ile karsilastiginda |

### Design Spec Kaydetme
```
docs/superpowers/specs/YYYY-MM-DD-konu-design.md
docs/superpowers/plans/YYYY-MM-DD-feature-plan.md
```
