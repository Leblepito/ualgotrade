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
  page.tsx               # School hub: 8 lesson cards, auth UI, Dr. Wave button
  layout.tsx             # Root layout (fonts, metadata)
  globals.css            # Tailwind + glass-panel, glass-card, text-gradient
  health/                # Health check endpoint (backend + auth status)
  candle-quiz/           # 50 candlestick patterns, 30 randomized per session
  modules/
    bot-how-it-works/    # Elliott Wave + SMC dual scan, consensus, kill switch
    portfolio-theory/    # Correlation, Sharpe, Sortino, MPT, rebalancing
    risk-management/     # Position sizing, Kelly criterion, drawdown, 2% rule
  api/
    [...proxy]/route.ts  # Catch-all proxy to .NET backend
    drwave/route.ts      # Dr. Wave AI tutor chat endpoint
    pexels/route.ts      # Pexels image API proxy

components/
  DrWaveChat.tsx         # Floating AI tutor (localStorage, 50-msg history)
  SiteNav.tsx            # Top nav with auth, links to indicators/games
  SiteFooter.tsx         # Footer with branding, legal links
  QuizComponent.tsx      # Reusable quiz engine (MCQ, feedback, score)
  ModuleCard.tsx         # Lesson card with lock overlay for free users
  ProgressTracker.tsx    # Progress bars (overall + per-module)

lib/
  auth.ts                # JWT management (signIn, signUp, getMe, refresh)
  publicEnv.ts           # API base URL resolver (SSR-safe)
```

## Educational Modules (8 total)
| # | Module | Level | Key Concepts |
|---|--------|-------|--------------|
| 1 | Support & Resistance | Beginner | Bounce vs breakout, key levels |
| 2 | Fibonacci Retracements | Beginner | 38.2%, 50%, 61.8% zones, confluence |
| 3 | Elliott Wave Essentials | Intermediate | 1-5 impulse, A-B-C correction, invalidation |
| 4 | MACD & Divergence | Intermediate | Histogram, signal crossovers, hidden divergence |
| 5 | Risk Management | Intermediate | Position sizing, Kelly, drawdown, 2% rule |
| 6 | How the Bot Works | Intermediate | EW+SMC dual scan, consensus voting, kill switch |
| 7 | Portfolio Theory | Advanced | Correlation, Sharpe, Sortino, MPT, rebalancing |
| 8 | Market Structure (SMC) | Advanced | MSB, order blocks, breaker blocks |

## Quiz System
- **Per-module quizzes**: 10 MCQ questions with instant feedback + explanations
- **Candle Quiz**: 50 candlestick patterns, 30 randomized per session
- **Format**:
```tsx
const QUIZ: Question[] = [{
  question: "What is max recommended risk per trade?",
  options: ["5%", "10%", "2%", "1%"],
  correctIndex: 2,
  explanation: "Standard risk management: 2% per trade."
}]
```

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
| Route | Method | Purpose |
|-------|--------|---------|
| `/api/[...proxy]` | ALL | Forwards to .NET backend at `:8080` |
| `/api/drwave` | POST | AI tutor chat (proxies to backend → ai-engine) |
| `/api/pexels` | GET | Image search for lesson visuals |
| `/health` | GET | Health check (backend + auth API status) |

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
