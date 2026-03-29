# u2Algo School — Next.js Interactive Trading Education

## Quick Start
```bash
npm run dev          # Dev server (http://localhost:3002)
npm run build        # Production build
```

## Tech Stack
- **Framework**: Next.js 15 + React 19 + TypeScript 5.8
- **Styling**: Tailwind CSS 4.1
- **Fonts**: Inter (body) + Space Grotesk (headings, `font-space`)
- **Deploy**: Railway (Dockerfile, standalone output)
- **Auth**: JWT via shared .NET backend

## Project Structure
```
app/
  page.tsx               # School hub: 9 module cards, auth UI, Dr. Wave FAB
  layout.tsx             # Root layout (Inter + Space Grotesk fonts, metadata)
  globals.css            # Tailwind + glass-panel, glass-card, text-gradient, animations
  health/                # Health check endpoint (backend + auth status)
  candle-quiz/           # 50 candlestick patterns, 30 randomized per session
  modules/
    advanced-strategies/  # Mean reversion, confluence, breakout, hedging (page.tsx + PageClient.tsx)
    bot-how-it-works/    # Elliott Wave + SMC dual scan, consensus, kill switch
    macd-mastery/        # MACD indicator: crossovers, divergence, combos (page.tsx + PageClient.tsx)
    multi-timeframe/     # Multi-TF analysis: top-down, alignment, entry timing (page.tsx + PageClient.tsx)
    portfolio-theory/    # Correlation, Sharpe, Sortino, MPT, rebalancing
    risk-management/     # Position sizing, Kelly criterion, drawdown, 2% rule
    trading-psychology/  # FOMO, FUD, revenge trading, discipline, loss aversion (page.tsx + PageClient.tsx)
  certificates/          # Certificate showcase page (page.tsx + PageClient.tsx)
  api/
    [...proxy]/route.ts      # Catch-all proxy to .NET backend
    drwave/route.ts          # Dr. Wave AI tutor chat endpoint
    drwave/hint/route.ts     # Quiz hint request → backend (question + wrong/correct answer)
    drwave/explain/route.ts  # Concept explanation → backend (term → detailed explain)
    pexels/route.ts          # Pexels image API proxy

components/
  DrWaveChat.tsx         # AI tutor: forwardRef, sendHint(), sendExplain(), 50-msg localStorage history
  QuizEngine.tsx         # Enhanced quiz: 30s timer, XP scoring, streak bonus, Dr. Wave hint, true/false support
  QuizComponent.tsx      # Legacy quiz (MCQ only, basic scoring) — kept for backward compat
  InteractiveChart.tsx   # SVG chart: candlestick, MACD, divergence, combo, multi-TF modes + sample data
  CertificateCard.tsx    # Certificate display card with X/LinkedIn share + clipboard download
  SiteNav.tsx            # Top nav with auth, links to indicators/games
  SiteFooter.tsx         # Footer with branding, legal links
  ModuleCard.tsx         # Lesson card with lock overlay for free users
  ProgressTracker.tsx    # Progress bars (overall + per-module)

lib/
  auth.ts                # JWT management (signIn, signUp, getMe, refresh)
  certification.ts       # Module progress tracking, certificate generation (localStorage)
  publicEnv.ts           # API base URL resolver (SSR-safe)
```

## Educational Modules (11 listed, 8 implemented)
| # | Module | Level | Status | Route | Pattern |
|---|--------|-------|--------|-------|---------|
| 1 | Support & Resistance | Beginner | Planned | — | — |
| 2 | Fibonacci Retracements | Beginner | Planned | — | — |
| 3 | Elliott Wave Essentials | Intermediate | Planned | — | — |
| 4 | MACD Mastery | Intermediate | **Live** | `/modules/macd-mastery` | page.tsx + PageClient.tsx |
| 5 | Risk Management | Intermediate | **Live** | `/modules/risk-management` | Single page.tsx |
| 6 | How the Bot Works | Intermediate | **Live** | `/modules/bot-how-it-works` | Single page.tsx |
| 7 | Multi-Timeframe Analysis | Intermediate | **Live** | `/modules/multi-timeframe` | page.tsx + PageClient.tsx |
| 8 | Trading Psychology | Intermediate | **Live** | `/modules/trading-psychology` | page.tsx + PageClient.tsx |
| 9 | Portfolio Theory | Advanced | **Live** | `/modules/portfolio-theory` | Single page.tsx |
| 10 | Advanced Strategies | Advanced | **Live** | `/modules/advanced-strategies` | page.tsx + PageClient.tsx |
| 11 | Market Structure (SMC) | Advanced | Planned | — | — |

### Module Architecture (Two Patterns)
**Legacy (single file):** `page.tsx` with `"use client"` — bot-how-it-works, portfolio-theory, risk-management
**New (split):** `page.tsx` (metadata + wrapper) + `PageClient.tsx` (`"use client"` UI) — macd-mastery, multi-timeframe

## Quiz System
### QuizEngine (Enhanced — current standard)
- **Timer**: 30s per question, visual countdown bar (cyan → amber → rose)
- **XP scoring**: base 10 + time bonus (+5/<10s, +3/<20s, +1/<30s) + streak bonus (+3 for 3+ correct)
- **Dr. Wave hint**: wrong answer → "Ask Dr. Wave" button → auto-opens chat with hint context
- **Question types**: multiple-choice (4 options) + true/false (2-column grid)
- **Result screen**: score, XP earned, performance breakdown, next module suggestion
- **Backward compat**: accepts existing `Question[]` arrays unchanged

### QuizComponent (Legacy)
- Basic MCQ only, no timer, no XP. Kept for `candle-quiz/` page.

### Quiz Data Format
```tsx
const QUIZ: Question[] = [{
  question: "What is max recommended risk per trade?",
  options: ["5%", "10%", "2%", "1%"],
  correctIndex: 2,
  explanation: "Standard risk management: 2% per trade.",
  type: "multiple-choice",  // optional, default
  xpValue: 10,              // optional, default 10
}]
```

## InteractiveChart Component
SVG-based, zero dependencies. Modes:
- `candlestick` — green/red OHLC bars with wicks
- `macd` — candlestick (60%) + MACD subplot (35%): MACD line (cyan), signal (amber), histogram
- `divergence` — MACD mode + dashed divergence lines (bullish green, bearish red)
- `combo` — MACD mode + crossover circles at detected signal crossings
- `multi-tf` — side-by-side mini charts (responsive grid: 1→3 columns)

Exported sample data: `SAMPLE_CANDLES_UPTREND`, `SAMPLE_CANDLES_DOWNTREND`, `SAMPLE_CANDLES_MACD_CROSS`, `SAMPLE_CANDLES_DIVERGENCE`, `SAMPLE_CANDLES_MULTI_TF`

## Dr. Wave AI Tutor
- **Chat panel**: right-side overlay, 50-message localStorage history per user
- **Imperative API** (via `forwardRef`):
  - `sendHint(question, wrongAnswer, correctAnswer)` — auto-opens chat, sends contextualized hint request
  - `sendExplain(term)` — auto-opens chat, asks for concept explanation
  - `open()` — just opens the panel
- **Suggested questions**: "What is RSI?", "Explain MACD divergence", "How does multi-timeframe analysis work?"
- **Offline fallback**: hardcoded responses for RSI, Elliott Wave, Fibonacci, S/R, MACD, Bollinger, SMC
- **Integration**: QuizEngine calls `onRequestHint` → module's `handleRequestHint` → `drWaveRef.current.sendHint()`

## Auth & Plan Gating
```tsx
const isPaid = me?.planCode === "pro" || me?.planCode === "premium";
// free: modules locked (show upgrade prompt)
// pro/premium: all modules unlocked
```
- JWT stored in `localStorage` as `ukeytr_school_access_token`
- Auto-refresh on 401 response
- Shared with main platform (same .NET backend)

## API Routes
| Route | Method | Purpose | Input Validation |
|-------|--------|---------|-----------------|
| `/api/[...proxy]` | ALL | Catch-all proxy → .NET backend `:8080` | — |
| `/api/drwave` | POST | AI tutor chat → backend → ai-engine | `{ message, history }` |
| `/api/drwave/hint` | POST | Quiz hint → backend Dr. Wave | `{ question, wrongAnswer, correctAnswer }` max 500/200/200 chars |
| `/api/drwave/explain` | POST | Concept explain → backend Dr. Wave | `{ term }` max 300 chars |
| `/api/pexels` | GET | Image search (Pexels API proxy) | `?query=&per_page=&page=` |
| `/health` | GET | Health check (backend + auth status) | — |

## Design System
```
Glass panel:  bg-slate-900/60 backdrop-blur-xl border border-white/10
Glass card:   bg-slate-800/40 hover:border-cyan-500/30
Text gradient: from-cyan-400 via-blue-500 to-purple-600
Primary:      #00f0ff (cyan)
Success:      #00ff88 (green)
Danger:       #ff3366 (red)
Warning:      #ffaa00 (yellow)
Corners:      rounded-xl (default), rounded-2xl (sections)
```

## Component Pattern
```tsx
"use client";
export default function ModulePage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      try { setMe(await getMe()); }
      catch { setMe(null); }
      finally { setLoading(false); }
    })();
  }, []);
  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={...} onSignOut={...} />
      <main className="flex-1">/* content */</main>
      <SiteFooter />
    </div>
  );
}
```

## Key Rules
- Educational content must be **mathematically accurate**:
  - Position Size = (Account * Risk%) / |Entry - SL|
  - Sharpe Ratio = (Rp - Rf) / StdDev(Rp)
  - Kelly: f = (bp - q) / b
  - Max risk/trade = 2%, max exposure/asset = 25%
- Avoid trading jargon without explanation — beginner-friendly
- Interactive elements (quizzes, simulations) preferred over static text
- u2Coin is virtual currency — always label as "sanal para" / "oyun parasi"
- Responsive design — must work on mobile
- Accessible — proper heading hierarchy, alt text, ARIA labels
- No direct database access — all data via backend API proxy

## Cross-Platform Links
- Main site: `https://u2algo.com`
- Indicators: `https://u2algo.com/indicators`
- Pricing/upgrade: `https://u2algo.com/pricing`
- Games: `https://games.u2algo.com`
- Auth: `https://u2algo.com/auth`

## DOKUNMA (Baska terminal'in sorumlulugunda)
- `frontend/` → FRONTEND terminal'i
- `backend/` → BACKEND terminal'i
- `ai-engine/` → AI-ENGINE terminal'i
- `games/` → GAMES terminal'i
- `office/` → Supervisor sistemi
