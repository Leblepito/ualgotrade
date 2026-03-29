# u2Algo — AI-Powered Trading & Education Platform

## Project Overview
u2Algo is an AI-powered crypto trading platform where users write prompts to generate strategies, backtest them, and deploy AI trading bots. Includes education hub with interactive math academy, u2coin economy, and prediction arena.

## Architecture
- **Frontend**: Next.js 16 + React 19 + TypeScript + Tailwind 4 (`frontend/`)
- **Backend**: .NET 9 + C# + PostgreSQL 15 (`backend/`)
- **AI Engine**: Python 3.12 + FastAPI (`ai-engine/`) — trading bots, signals, AI strategy generation, education services
- **Database**: PostgreSQL with 59 migrations (`database/postgres/`)
- **Virtual Office**: Supervisor + TUI + 3D Office (`office/`) — local dev orchestration
- **Games**: Next.js standalone service (`games/`) — 13 trading education games
- **School**: Next.js standalone service (`school/`) — academy modules, Dr. Wave AI tutor
- **COWORK Bridge**: Events → ireska.com 3D visualization (enabled by default)

## Virtual Office (IMPORTANT)
The Virtual Office runs as a background daemon via pm2. Check status:
```bash
cd office && npx pm2 status
```
- **Supervisor**: manages agent teams, runs on WebSocket :3334, health at :3335
- **3D Office**: React Three Fiber at http://localhost:3333
- **Master Consultant**: top-level oracle agent (trading + marketing expert)
- **Agent hierarchy**: Master → Supervisor → Team Agents → Sub-agents

If supervisor is not running:
```bash
cd office && npx tsc -p tsconfig.json && npx pm2 start ecosystem.config.cjs
```

## Deploy
- Platform: **Railway** (NOT Vercel)
- Deploy: `cd frontend && railway up` or push to main (GitHub auto-deploy)
- Services: frontend, backend, ai-engine, games, school, postgres

## Key Rules
- NEVER break the running backend/ai-engine — protect production systems
- Use superpowers skills BEFORE and AFTER every task
- All agents must follow blueprint rules (see office/supervisor/blueprints.ts)
- Backend changes allowed but be careful — no breaking changes to existing endpoints
- LLM uretilen kod ASLA dogrudan exec() ile calistirilmaz — sandbox + code_validator
- u2coin GERCEK PARA DEGIL — her yerde "sanal para" / "oyun parasi" ifadesi kullan

## Multi-Terminal Development (5 Paralel Oturum)

Terminal prompt'lari: `docs/terminal-prompts/` — her terminal kendi alaninda bagimsiz calisir.

- **FRONTEND** (`frontend/`), **BACKEND** (`backend/`), **AI-ENGINE** (`ai-engine/`), **GAMES** (`games/`), **SCHOOL** (`school/`)
- Her gorevde 3 faz ZORUNLU: Baslangic (brainstorm+plan) → Gelistirme (TDD+debug) → Dogrulama (verify+review+GYA)
- Kaynaklar: superpowers v5.0.2 (16 skill) + system-prompts-reference (rakip AI prompt koleksiyonu)
- Karar matrisi: her alan icin hangi rakip prompt'u referans alacagi `docs/terminal-prompts/README.md`'de

---

## Frontend Inventory (`frontend/`)

### Route Groups — `app/(platform)/`
| Route | Page | Description |
|-------|------|-------------|
| `/admin` | AdminPanel | Users, bots, config, audit, marketing, payments |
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

### API Routes — `app/api/` (19 BFF proxy endpoints)
`[...proxy]`, `academy`, `binance`, `bot`, `chat`, `cowork/positions`, `cowork/prices`, `cowork/signals`, `dr-wave`, `images`, `marketing`, `meshy`, `newsletter/subscribe`, `predictions`, `rooster-world/[...path]`, `smc-scanner`, `strategies`, `swarm`, `u2coin`

### Components (200+ files, 25 directories)
| Directory | Count | Key Components |
|-----------|-------|---------------|
| `ui/` | 23 | Badge, Button, Card, Dialog, Input, Modal, Select, Tabs, Tooltip |
| `landing/` | 18 | HeroSection, FeatureCards, FAQSection, CTABanner, ROICalculator, Testimonials |
| `rooster-world/` | 65+ | Arena, breeding, multiplayer, NPCs, quests, world zones, game UI |
| `education/` | 25 | Academy (6), Arena (7), Wallet (3), AchievementBadge, DailyChallenge |
| `chart/` | 10 | ChartCore, IndicatorOverlays, PositionOverlay, TradeHistoryOverlay |
| `trading/` | 7 | BotStatusCard, DrawdownGauge, RiskGauge, SignalCard, TradingTerminal |
| `strategy/` | 6 | StrategyCard, StrategyChat, StrategyCodePreview, StrategyParamEditor |
| `dashboard/` | 8 | WidgetGrid + 6 widgets (ActiveBots, AiSignals, LiveTrades, PnlSummary, PriceChart, RiskMonitor) |
| `shared/` | 7 | AnimatedCounter, GlassCard, MeshGradient, PexelsImage, ScrollReveal |
| `layout/` | 5 | Breadcrumbs, MobileNav, Navbar, PlatformShell, PlatformSidebar |
| `marketplace/` | 6 | PurchaseModal, ReviewForm, StrategyCompareTable, StarRating |
| `swarm/` | 3 | ActivityFeed, AgentStatusCard, ConsensusViewer |
| `bot-deploy/` | 5 | ActivityLog, EmergencyStop, ExchangeConnect, RiskSettings |
| `admin/` | 4 | AdminKPICard, AdminNav, RevenueChart, UserFunnelChart |
| `funding/` | 4 | FundingRatePanel, FundingMsbSetupPanel, FundingRateSubChart |

### Hooks (10)
`useActiveBets`, `useBinanceKline`, `useBinanceStream`, `useBotEvents`, `useCoinBalance`, `useCorrelationMatrix`, `useSMCScanner`, `useSwarmWebSocket`, `useUser`, `useWebSocket`

### Contexts (2)
`SwarmWebSocketContext` — agent health, signals, kill switch, toasts
`TradingContext` — symbol, timeframe, bot status, positions, demo mode

### Lib Utilities (21 files + 3 dirs)
`analytics`, `auth`, `blog`, `blog-data`, `cn`, `design-tokens`, `drawings`, `fetcher`, `game-engine`, `metadata`, `notifications`, `pexels`, `plan-config`, `publicEnv`, `rate-limit`, `schemas`, `site`, `swarm`, `u2coin-api`, `u2coin-types`, `utils` + `i18n/`, `phaser/`, `rooster-world/`

---

## Backend Inventory (`backend/`)

### Controllers (32)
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
| EducationController | `/api/education` | Courses, lessons, Dr. Wave AI tutor |
| PredictionController | `/api/predictions` | Prediction games |
| BotBetController | `/api/bot-bets` | Bot betting game |
| RoosterWorldController | `/api/rooster-world` | Multiplayer game |
| StripeController | `/api/stripe` | Checkout, subscriptions, webhooks |
| CryptoPaymentController | `/api/crypto-payment` | NOWPayments crypto |
| IyzicoController | `/api/iyzico` | Iyzico Turkish gateway |
| PayTrController | `/api/paytr` | PayTR Turkish gateway |
| WalletController | `/api/wallet` | u2Coin balance, transfer, burn |
| CoinPurchaseController | `/api/coin-purchase` | u2Coin store |
| FundingRateController | `/api/funding-rate` | Perpetual funding rates |
| ReferralController | `/api/referral` | Referral codes, stats |
| MarketplaceController | `/api/marketplace` | Strategy templates |
| NewsletterController | `/api/newsletter` | Email subscriptions |
| EmailController | `/api/email` | Verification, password reset |
| TwoFactorController | `/api/2fa` | 2FA setup, verify, disable |
| NotificationPreferenceController | `/api/notification-preferences` | Notification settings |
| CopyTradeController | `/api/copy-trade` | Copy trading |

### Middleware Pipeline
`ExceptionHandlerMiddleware` → `SecurityHeadersMiddleware` → `CsrfMiddleware` → `AuditMiddleware`

### Database: 59 Migrations (001-059)
auth, payments, backtests, alerts, agent swarm, portfolio, strategies, u2coin, order tracking, 2FA, audit log, kill switch, marketplace, referral, rooster world, copy trade, notification preferences

---

## AI Engine Inventory (`ai-engine/`)

### Endpoints (21)
`health`, `agents`, `signals`, `orchestrator`, `strategies`, `execution`, `events`, `admin`, `content`, `optimization`, `daily_analysis`, `smc_scanner`, `ws`, `setups`, `bot_deploy`, `education`, `drwave`, `indicators`, `learning`, `copy_trade`

### Agent Swarm (20+ agents)
**Core Trading (8):** alpha_scout, technical_analyst, risk_sentinel, quant_lab, hedge_agent, orchestrator, signal_team, base_agent
**Marketing (5):** analytics, content_creator, localization, seo_strategist, marketing_orchestrator
**Social Media (6):** twitter, facebook, instagram, tradingview, social_orchestrator, base_social

### Services (44)
**Trading:** ew_smc_bot, hedge_bot, order_gateway, order_manager, order_seal, position_tracker, reconciliation, risk_manager, trade_execution, signal_engine, smc_engine, binance_trading, binance_ws
**Bot Package:** orchestrator, executor, reconciler, lifecycle, order_placer, hedge_coord, position_mgmt, notifier, state
**Education:** academy_service, education_content_service, drwave_service, prediction_service
**Platform:** db, encryption, code_validator, sandbox_runner, llm_strategy, u2coin_service, paper_trade
**Notifications:** telegram_bot, telegram_notifier, discord_notifier, notification_service
**Other:** cowork_bridge, uptime_monitor, copy_trade_service, learning_insights_service

### Indicators (11)
`rsi`, `bollinger`, `macd`, `elliott_wave`, `smc`, `support_resistance`, `elliott_smc_setup`, `market_regime`, `rsi_divergence`, `multi_timeframe`

---

## Games Inventory (`games/`) — 13 pages
Block Master, Bollinger Storm, Bot Bet, Market Pacman, Predict, Rooster Arena (RPG + story chapters), Swing Tycoon, Trading Arena, Wallet, Leaderboard

## School Inventory (`school/`)
Pages: `/candle-quiz`, `/modules/*`
Components (8): DrWaveChat, InteractiveChart, ModuleCard, ProgressTracker, QuizComponent, QuizEngine, SiteFooter, SiteNav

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
| COWORK Bridge | `specs/cowork-army-bridge-design` | `plans/cowork-army-phase1-infrastructure` |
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
// free: 3 strategy/day, 3 backtest/day, 3 predictions/day
// pro: unlimited backtest + paper trade, 20 predictions/day
// premium: live trade bot, unlimited predictions
```

## Dev Commands
```bash
cd frontend && npx next dev                              # Frontend
cd frontend && npx playwright test                       # E2E (14 specs)
cd frontend && npm test                                  # Jest unit
cd backend && dotnet test src/FinancePlatform.Tests      # Backend (22 xUnit)
cd office && npx pm2 status                              # Supervisor
curl http://localhost:3335/health                        # Health
```

## Domain Structure
| Domain | Pages | Agent |
|--------|-------|-------|
| Trading | /bot, /signals, /analysis, /backtest, /performance, /indicators | trading-core |
| Strategies | /strategies, /strategies/new, /strategies/[id] | trading-core |
| Dashboard | /dashboard, /portfolio | trading-core |
| Platform | /admin/*, /settings, /auth, /marketplace, /pricing | platform-infra |
| Education | /education/*, /education/games/*, /education/school | education-games |
| Games | /block-master, /rooster-arena, /trading-arena, +7 | education-games |
| Marketing | /, /blog, /how-it-works, /swarm | marketing-seo |

## Skills
- **u2algo-feature-builder**: Mimari, pattern, scaffold. Her kod yazarken oku.
- **u2algo-gya**: GYA kalite dongusu. Her faz basinda otomatik uygula.
- **u2algo-trading-expert**: Trading domain bilgisi.
- **u2algo-bot-safety**: Bot deploy oncesi guvenlik kontrolu.
- **u2algo-blueprint-executor**: Superpowers spec/plan eslestirme ve TDD ile yurutme.
