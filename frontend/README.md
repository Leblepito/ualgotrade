# Frontend — Next.js 16 Trading Dashboard

The main trading interface built with Next.js 16, React 19, TypeScript, and Tailwind CSS. Includes a built-in API reverse proxy that forwards `/api/*` requests to the .NET backend via Railway's internal networking.

## Key Files

| File | Purpose |
|------|---------|
| `app/page.tsx` | Home/landing page |
| `app/layout.tsx` | Root layout with Navbar, i18n, theme, WebSocket providers |
| `lib/publicEnv.ts` | API URL resolution (same-origin in production) |
| `lib/auth.ts` | Auth client (signUp, signIn, refresh, getMe) |
| `lib/swarm.ts` | API client for swarm endpoints |
| `lib/i18n/` | Multi-language support (EN, TR, TH, AR, RU, ZH) |
| `Dockerfile` | Multi-stage Next.js production container |
| `railway.toml` | Railway deployment config |

## API Proxy

The catch-all route `app/api/[...proxy]/route.ts` forwards unmatched `/api/*` requests to the backend. Specific routes take precedence:

| Frontend Route | Target |
|---------------|--------|
| `/api/swarm` | AI Engine (Python) |
| `/api/bot` | AI Engine (Python) |
| `/api/chat` | Claude/Gemini API (direct) |
| `/api/dr-wave` | Claude/Gemini API (direct) |
| `/api/auth/*`, `/api/account/*`, etc. | .NET Backend (via proxy) |

## Pages

| Route | Description |
|-------|-------------|
| `/` | Landing page |
| `/auth` | Login / Register |
| `/indicators` | Technical indicators (S/R, Elliott Wave, Market Structure) |
| `/signals` | AI signal history |
| `/swarm` | AI Agent Swarm Dashboard |
| `/analysis` | Market analysis |
| `/backtest` | Strategy backtesting |
| `/bot` | Trading bot control |
| `/portfolio` | Portfolio performance |
| `/performance` | 90-day analysis |
| `/marketplace` | Indicator marketplace |
| `/pricing` | Subscription plans (Free/Pro/Premium) |
| `/education` | Trading education hub |
| `/education/school` | Structured courses |
| `/education/kids` | Kids trading education |
| `/education/games/*` | Interactive trading games |
| `/settings` | User settings |
| `/privacy-policy` | Privacy policy |
| `/terms-of-service` | Terms of service |

## Components (30+)

### AI & Swarm
`AgentStatusCard` · `SignalFeed` · `RiskGauge` · `PortfolioSummary` · `SwarmTopology` · `EquityCurveLarge` · `SignalNotificationTray` · `WSStatusIndicator`

### Trading & Charts
`FinancialChart` · `FundingRatePanel` · `FundingRateBanner` · `FundingRateSubChart` · `FundingMsbSetupPanel` · `ActiveIndicators` · `IndicatorPopup` · `SymbolSelector` · `TimeframeSelector` · `DrawingToolbar` · `Watchlist` · `TradeTable` · `BacktestSettings` · `BacktestResults` · `EquityChart`

### UI & Layout
`Navbar` · `Footer` · `AlertPanel` · `ExpertChat` · `ExpertChatWrapper` · `OnboardingWizard` · `UpgradeModal` · `NotificationBanner` · `ThemeToggle` · `Skeleton`

## Local Development

```bash
cd frontend
npm install --legacy-peer-deps
npm run dev
# Runs on http://localhost:3000
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_BASE_URL` | Backend API URL (build-time, optional — proxy handles it) |
| `BACKEND_INTERNAL_URL` | Backend internal URL for API proxy (runtime, default: Railway auto-detect) |
| `ANTHROPIC_API_KEY` | Claude API key for Dr. Wave / AI chat |
| `GEMINI_API_KEY` | Gemini API key for Dr. Wave |
| `NEXT_PUBLIC_WS_URL` | WebSocket URL for real-time data (optional) |
