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
- **Testing**: Jest (unit) + Playwright (E2E, 14 spec files)
- **Fonts**: Inter (body), JetBrains Mono (code), Outfit (display)
- **i18n**: 6 languages (en, tr, th, ar-RTL, ru, zh)
- **Monitoring**: Sentry (PII-safe)
- **Deploy**: Railway (NOT Vercel)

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
  blog/                    # Blog/content (SEO)
  education/               # Education hub (academy, arena, games, school)
  pricing/                 # Subscription plans
  how-it-works/            # Product explainer
  api/                     # API routes (BFF proxy pattern)
    [...proxy]/            # Catch-all proxy to .NET backend
    swarm/, bot/, chat/    # Specific route handlers
  layout.tsx               # Root layout (I18n, Analytics, CookieConsent providers)
  page.tsx                 # Landing page
  globals.css              # Design tokens + animations
  middleware.ts            # CORS bridge for /api/cowork/*

components/                # 24+ subdirectories
  ui/                      # Base UI components (shadcn-style)
  landing/                 # Landing page sections
  layout/                  # SiteNav, SiteFooter, Sidebar
  swarm/                   # Agent swarm dashboard components
  bot/                     # Bot management UI
  trading/                 # Charts, signals, indicators
  education/               # Academy, arena, games
  admin/                   # Admin panel components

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
  useCoinBalance()         # u2Coin wallet balance (polls every 30s)
  useActiveBets()          # Active predictions + bot bets from u2coin system
  useSMCScanner()          # Smart Money Concepts scanner signals
  useCorrelationMatrix()   # Top 5 crypto pair correlations
  useWebSocket()           # Generic low-level WebSocket with reconnect (base hook)

lib/
  auth.ts                  # signIn, signUp, getMe, signOut, refresh
  fetcher.ts               # fetcher<T>(), postApi<T>(), patchApi<T>(), deleteApi<T>()
  design-tokens.ts         # Brand colors, spacing, radius, typography (synced with CSS vars)
  game-engine.ts           # XP system, daily limits, game IDs, localStorage
  i18n/                    # 6-language translation system (122KB translations)
  analytics.ts             # Sentry + custom analytics
  swarm.ts                 # SwarmStatus, TradingSignal fetch functions
  u2coin-api.ts            # getActivePredictions(), getActiveBotBets(), getWalletBalance()
  u2coin-types.ts          # Prediction, BotBet, WalletBalance types
  notifications.ts         # notifySignal() and notification helpers
  pexels.ts                # Pexels API query catalogs
  blog-data.ts             # Blog post metadata
  phaser/                  # Phaser game engine + 8 game scenes
  rooster-world/           # Rooster World MMORPG (14+ files: breeding, battles, clans)

types/                     # Shared TypeScript type definitions
e2e/                       # 14 Playwright spec files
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
// free: 3 strategy/day, 3 backtest/day, 3 predictions/day
// pro: unlimited backtest + paper trade, 20 predictions/day
// premium: live trade bot, unlimited predictions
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

### BFF API Routes (19 routes)
| Route | Purpose |
|-------|---------|
| `/api/[...proxy]` | Catch-all → .NET backend |
| `/api/academy` | AI Engine → education content |
| `/api/binance` | Multi-mirror Binance REST proxy |
| `/api/bot` | AI Engine → bot status, start/stop, scan |
| `/api/chat` | Claude + Gemini AI chat (Dr. Wave) |
| `/api/cowork/positions` | COWORK bridge → bot positions |
| `/api/cowork/prices` | COWORK bridge → live BTC/ETH prices |
| `/api/cowork/signals` | COWORK bridge → active signals |
| `/api/dr-wave` | Dr. Wave mentor (Gemini + Anthropic) |
| `/api/images` | Pexels API proxy |
| `/api/marketing` | AI Engine → marketing/analytics |
| `/api/meshy` | Meshy.ai 3D model generation |
| `/api/newsletter/subscribe` | Email capture (rate limited) |
| `/api/predictions` | AI Engine → price predictions |
| `/api/rooster-world/[...path]` | Backend proxy → Rooster World game |
| `/api/smc-scanner` | AI Engine → SMC scanner |
| `/api/strategies` | AI Engine → strategy CRUD + generate + backtest |
| `/api/swarm` | AI Engine → swarm signals, status |
| `/api/u2coin` | AI Engine → u2coin economy |

### Middleware
- `middleware.ts` — COWORK.ARMY CORS bridge for `/api/cowork/*` (preflight + header injection)

### Additional Pages (not in route groups)
- `/demo` — Demo trading ($10K virtual balance)
- `/features` — Feature showcase
- `/onboarding` — 4-step setup wizard
- `/status` — System status dashboard
- `/privacy-policy`, `/terms-of-service` — Legal pages
- `/education/*` — 21 subroutes (academy lessons, arena, games, kids, school, wallet)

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
- u2coin is virtual currency — always "sanal para" / "oyun parasi"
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
/* Education warm */     --u2-edu-surface, --u2-edu-accent, --u2-edu-warm, --u2-edu-fun
/* Trading pro */        --u2-trade-surface, --u2-trade-grid, --u2-trade-bullish/bearish
```

## Recent Additions (Phase 0-1 Redesign)
- `lib/design-tokens.ts` — TS constants: colors, spacing, radius, typography, effects, tw class helpers
- `components/shared/GlassCard.tsx` — Reusable glassmorphism card wrapper (server component)
- `components/trading/RiskGauge.tsx` → `DrawdownGauge` — Radial SVG arc for bot drawdown (ARIA role="meter")
- Landing page: SocialProofStrip (hero), cta-glow animation, NewsletterCapture + RiskDisclaimer wired
- Bot page: live drawdown fetch, glassmorphism panels, DrawdownGauge in header
- Signals page: confidence range slider (0-100%), staggered fade-in, signal count badge
- Dashboard: sparkline SVG in account card, glow hover on trades table, useId() gradient IDs

## API Route Template
```typescript
// app/api/[feature]/route.ts
export const dynamic = "force-dynamic";
const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
const AI_ENGINE_URL = process.env.AI_ENGINE_URL ||
  (isRailway ? "http://ai-engine.railway.internal:8000" : "http://localhost:8000");
// GET/POST with AbortSignal.timeout(10_000), error → 503
```

## DOKUNMA (Baska terminal'in sorumlulugunda)
- `ai-engine/` → AI-ENGINE terminal'i
- `backend/` → BACKEND terminal'i
- `games/` → GAMES terminal'i
- `school/` → SCHOOL terminal'i
- `office/` → Supervisor sistemi
