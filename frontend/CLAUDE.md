# u2Algo Frontend — Next.js 16 AI Trading Platform UI

## Quick Start
```bash
npm run dev          # Dev server with Turbopack (http://localhost:3000)
npm run build        # Production build
npm run lint         # ESLint check
npm test             # Jest unit tests
npm run test:e2e     # Playwright E2E tests (headless)
npm run test:e2e:ui  # Playwright UI mode
npm run analyze      # Bundle analysis (ANALYZE=true)
```

## Tech Stack
- **Framework**: Next.js 16 + React 19 + TypeScript 5.9
- **Styling**: Tailwind CSS 4 (OKLCH color space, CSS custom properties)
- **State**: SWR (auto-refetch, deduping) + React Context
- **Auth**: HTTP-only cookies + CSRF token validation
- **Charting**: TradingView Charting Library (private plugin, BinanceDatafeed)
- **Testing**: Jest (unit) + Playwright (E2E)
- **Fonts**: Inter (body), JetBrains Mono (code), Outfit (display)
- **i18n**: 6 languages (en, tr, th, ar-RTL, ru, zh)
- **Monitoring**: Sentry (PII-safe)
- **Deploy**: Railway — tüm servisler Railway'de

## Project Structure
```
app/
  (platform)/              # Authenticated route group
    admin/                 # Admin panel (users, bots, config)
    analysis/              # Market analysis
    backtest/              # Strategy backtesting
    bot/                   # Bot management & deployment
    dashboard/             # Main dashboard
    indicators/            # Technical indicators
    marketplace/           # Strategy marketplace
    performance/           # Trading performance
    portfolio/             # Portfolio overview
    settings/              # User settings (profile, 2FA, API keys)
    signals/               # Trading signals
    strategies/            # Strategy builder (prompt → AI code)
    swarm/                 # AI agent swarm dashboard
  auth/                    # Login, register, forgot password, 2FA
  pricing/                 # Subscription plans
  how-it-works/            # Product explainer
  features/                # Feature showcase
  api/                     # API routes (BFF proxy pattern)
    [...proxy]/            # Catch-all proxy to .NET backend
    binance/               # Multi-mirror Binance REST proxy (price, klines, exchangeInfo)
    bot/, chat/, swarm/    # Specific route handlers
    strategies/            # AI strategy CRUD + generate + backtest
    smc-scanner/           # SMC pattern scanning
  layout.tsx               # Root layout (I18n, Analytics, CookieConsent providers)
  page.tsx                 # Landing page
  globals.css              # Design tokens + animations

components/
  ui/                      # Base UI components (shadcn-style)
  chart/                   # TVChartContainer (TradingView wrapper)
  landing/                 # Landing page sections
  layout/                  # SiteNav, SiteFooter, Sidebar
  swarm/                   # Agent swarm dashboard components
  bot/                     # Bot management UI
  trading/                 # Charts, signals, indicators, DrawdownGauge
  admin/                   # Admin panel components
  dashboard/               # Widget grid + 6 widgets
  strategy/                # Strategy builder components
  marketplace/             # Marketplace UI

contexts/
  SwarmWebSocketContext    # Agent health, signals, kill switch, toasts
  TradingContext           # Symbol, timeframe, bot status, positions, demo mode

hooks/
  useSwarmWebSocket()      # → swarmStatus, signals, killSwitch, wsStatus
  useTradingContext()      # → selectedSymbol, timeframe, botStatus, isDemo
  useI18n()                # → locale, setLocale, t()
  useBinanceStream()       # Real-time market data (ticker streams)
  useBinanceKline()        # Kline/candlestick WebSocket stream with auto-reconnect
  useBotEvents()           # Bot lifecycle events via SSE (EventSource)
  useUser()                # SWR hook for authenticated user data (deduping)
  useSMCScanner()          # Smart Money Concepts scanner signals
  useCorrelationMatrix()   # Top 5 crypto pair correlations
  useWebSocket()           # Generic low-level WebSocket with reconnect (base hook)

lib/
  auth.ts                  # signIn, signUp, getMe, signOut, refresh
  fetcher.ts               # fetcher<T>(), postApi<T>(), patchApi<T>(), deleteApi<T>()
  design-tokens.ts         # Brand colors, spacing, radius, typography (synced with CSS vars)
  i18n/                    # 6-language translation system (122KB translations)
  analytics.ts             # Sentry + custom analytics
  swarm.ts                 # SwarmStatus, TradingSignal fetch functions
  notifications.ts         # notifySignal() and notification helpers
  tradingview/             # TradingView Charting Library integration
    datafeed.ts            # BinanceDatafeed (IBasicDataFeed) — REST + WS
    index.ts               # Barrel export

types/                     # Shared TypeScript type definitions
e2e/                       # Playwright spec files
__tests__/                 # Jest unit tests
```

## Design System (ZORUNLU)
```css
/* CSS Custom Properties (globals.css) */
--u2-cyan: #00f0ff;        /* Primary accent */
--u2-green: #00ff88;       /* Success / bullish */
--u2-red: #ff3366;         /* Danger / bearish */
--u2-yellow: #ffaa00;      /* Warning */

/* Tailwind utility classes */
.glass-panel    /* bg-slate-900/60 backdrop-blur-xl border-white/10 */
.glass-card     /* bg-slate-800/40 hover:border-cyan-500/30 */
.text-gradient  /* from-cyan-400 via-blue-500 to-purple-600 */
.bot-grid-bg    /* 40px grid pattern with cyan lines */
```

**Cards**: `bg-white/[0.03] border border-white/[0.06] rounded-xl`
**Gradient buttons**: `bg-gradient-to-r from-[#00f0ff] to-[#0080ff]`
**Surfaces**: Base / Raised / Overlay / Hover (with opacity variants)

## Auth & Plan Gating
```tsx
const { user, isPro, planCode } = useUser();
// free: 3 strategy/day, 3 backtest/day
// pro: unlimited backtest + paper trade
// premium: live trade bot, unlimited strategies
```
- HTTP-only cookies (XSS-safe)
- CSRF token on POST/PATCH/DELETE (double-submit cookie)
- Auto-refresh on 401
- 2FA support (TOTP + backup codes)
- Roles: User, Pro, Premium, Admin

## API Integration
```typescript
// lib/fetcher.ts — all API calls go through these
fetcher<T>(url)                    // GET with auth
postApi<T>(url, body)              // POST with CSRF
patchApi<T>(url, body)             // PATCH with CSRF
deleteApi<T>(url)                  // DELETE with CSRF
```
- Backend: `NEXT_PUBLIC_API_BASE_URL` (localhost:8080 dev, same-origin prod)
- AI Engine: proxied through backend or `/api/` BFF routes
- Error class: `ApiError` with status + message

### BFF API Routes
| Route | Purpose |
|-------|---------|
| `/api/[...proxy]` | Catch-all → .NET backend |
| `/api/binance` | Multi-mirror Binance REST proxy (price, klines, exchangeInfo, tickers) |
| `/api/bot` | AI Engine → bot status, start/stop, scan |
| `/api/chat` | Claude + Gemini AI chat |
| `/api/smc-scanner` | AI Engine → SMC scanner |
| `/api/strategies` | AI Engine → strategy CRUD + generate + backtest |
| `/api/swarm` | AI Engine → swarm signals, status |

### Additional Pages (not in route groups)
- `/demo` — Demo trading ($10K virtual balance)
- `/features` — Feature showcase
- `/onboarding` — 4-step setup wizard
- `/status` — System status dashboard
- `/privacy-policy`, `/terms-of-service` — Legal pages

## Internationalization (i18n)
- 6 languages: `en`, `tr`, `th`, `ar` (RTL), `ru`, `zh`
- Stored in `localStorage` as `u2algo_locale`
- Auto-detect browser language
- Usage: `const { t } = useI18n(); t("key")`

## Security (OWASP)
- CSP headers with nonce-based (no unsafe-inline)
- HSTS: max-age=63072000, includeSubDomains
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- Referrer-Policy: origin-when-cross-origin
- HTTP-only cookies prevent XSS token theft
- Input validation with Zod
- Sentry PII-safe error tracking

## Key Rules
- NEVER break production — test before pushing
- Follow design system exactly — no custom colors outside token set
- All pages SSR-safe — no `window`/`localStorage` at top level
- Use `"use client"` directive only where needed
- Keep bundle size in check — dynamic imports for heavy components
- Prefer `Edit` over full file rewrites for existing components
- SWR for data fetching (not raw useEffect + fetch)

## Environment Variables
```
NEXT_PUBLIC_API_BASE_URL     # Backend API base URL
NEXT_PUBLIC_WS_URL           # WebSocket endpoint
NEXT_PUBLIC_STRIPE_KEY       # Stripe publishable key
SENTRY_DSN                   # Error tracking
NEXT_PUBLIC_GA_ID            # Google Analytics
```

## Testing
```bash
npm test                        # Jest unit tests
npm run test:e2e                # Playwright headless
npm run test:e2e:ui             # Playwright UI mode
npm run test:e2e:headed         # Playwright with browser
```
**E2E specs (14)**: auth, bot, backtest, admin, security, swarm, education, etc.
**Jest**: jsdom, @testing-library/react, path aliases mapped

## Animations (globals.css)
Available utility classes:
- `.animate-fade-in`, `.animate-slide-up`, `.animate-slide-in`
- `.animate-glow-pulse`, `.animate-glow-border`, `.animate-cta-glow`
- `.animate-shimmer` (skeleton loading)
- `.animate-stagger-in`, `.animate-count-up`, `.animate-live-dot`
- All respect `@media (prefers-reduced-motion: reduce)`

## Contextual CSS Palettes (globals.css :root)
```css
/* Landing cinematic */  --u2-hero-gradient-start/mid/end, --u2-hero-glow, --u2-hero-accent
/* Trading pro */        --u2-trade-surface, --u2-trade-grid, --u2-trade-bullish/bearish
```

## TradingView Charting Library Integration

```typescript
// Usage — always dynamic import with ssr: false
import dynamic from "next/dynamic";
const TVChart = dynamic(
  () => import("@/components/chart/TVChartContainer").then(m => m.TVChartContainer),
  { ssr: false }
);
<TVChart symbol="BTCUSDT" interval="60" />
```

- **Datafeed**: `lib/tradingview/datafeed.ts` (BinanceDatafeed — IBasicDataFeed)
- **REST**: `/api/binance?action=klines` for historical data
- **WebSocket**: `wss://stream.binance.com:9443/ws/{symbol}@kline_{interval}` for real-time
- **Setup**: Private library → `npm run setup:charting-library` (copies to `public/static/charting_library/`)
- **15 resolutions**: 1m, 3m, 5m, 15m, 30m, 1h, 2h, 4h, 6h, 8h, 12h, 1D, 3D, 1W, 1M

## API Route Template
```typescript
// app/api/[feature]/route.ts
export const dynamic = "force-dynamic";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
const GO_ENGINE_URL = process.env.GO_ENGINE_URL || "http://localhost:8081";
// GET/POST with AbortSignal.timeout(10_000), error → 503
```

## DOKUNMA (Baska terminal'in sorumlulugunda)

- `ai-engine/` → AI-ENGINE terminal'i
- `backend/` → BACKEND terminal'i
