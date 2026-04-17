# u2Algo.com Full Site Redesign — Design Spec

**Date:** 2026-03-25
**Status:** Approved
**Depends on:** v2-phase2-ui-ux-overhaul (design system foundation)
**Supersedes:** Landing page sections (testimonials, FAQ, newsletter, risk disclaimer) from `2026-03-22-landing-conversion-quick-wins-design.md`. Analytics integration and cookie consent from that spec remain independently valid.
**Domain:** u2algo.com — all public and platform pages

---

## Goal

Redesign all u2Algo.com pages with a context-aware aesthetic: cinematic landing, data-dense trading, warm education. Build on the existing design system (shadcn/ui, Inter + JetBrains Mono, dark-first) while elevating visual quality to production-grade, distinctive, non-generic standards.

## Design Philosophy

**Tone D — Context-Adaptive:**
- **Landing & Marketing:** Cinematic, high-impact, "wow" factor — scroll-triggered animations, mesh gradients, bold typography
- **Trading Pages:** Bloomberg-dense, professional, data-first — compact grids, mono numbers, subtle glow accents
- **Education Pages:** Warm, approachable, gamified — softer colors, rounded shapes, illustrative elements
- **Admin & Settings:** Clean, functional, utility-first — data tables, minimal decoration

## Design System Extensions

### Color Palette (extends existing v2-phase2 tokens)

Existing tokens preserved. New contextual layers added:

```css
/* Landing cinematic palette */
--u2-hero-gradient-start: #0a0a1a;
--u2-hero-gradient-mid: #0d1b2a;
--u2-hero-gradient-end: #1b2838;
--u2-hero-glow: rgba(0, 240, 255, 0.15);
--u2-hero-accent: #00f0ff;

/* Education warm palette */
--u2-edu-surface: #1a1a2e;
--u2-edu-accent: #7c3aed;
--u2-edu-warm: #f59e0b;
--u2-edu-success: #22c55e;
--u2-edu-fun: #ec4899;

/* Trading pro palette */
--u2-trade-surface: #0a0a0f;
--u2-trade-grid: rgba(255, 255, 255, 0.02);
--u2-trade-bullish: #00ff88;
--u2-trade-bearish: #ff3366;
--u2-trade-neutral: #64748b;
```

### Typography Hierarchy

> **Note:** v2-phase2 spec removed Outfit in favor of Inter-only. This spec overrides that decision for display headings only (Landing hero, Education headers) because Inter lacks the geometric personality needed for cinematic/warm display text at 36-72px. Inter remains the sole UI body font. Outfit is used ONLY for `font-display` class at large sizes.

| Context | Display | Body | Numbers |
|---------|---------|------|---------|
| Landing | Outfit 48-72px bold (font-display) | Inter 16-18px | — |
| Trading | Inter 14-16px semibold | Inter 12-14px | JetBrains Mono 12-14px tabular-nums |
| Education | Outfit 24-36px (font-display) | Inter 15-16px | Inter 14px |
| Admin | Inter 14-16px medium | Inter 13-14px | JetBrains Mono 13px |
| Blog | Playfair Display 28-36px (serif headings) | Inter 16px | — |

### Color Usage by Context

| Context | Primary Accent | Interactive Elements | Status Colors |
|---------|---------------|---------------------|---------------|
| Landing | `--u2-hero-accent` (#00f0ff cyan) | Cyan gradient CTAs | — |
| Trading | `--u2-hero-accent` (#00f0ff cyan) | Cyan glow on hover, cyan active states | Bullish=#00ff88, Bearish=#ff3366 |
| Education | `--u2-edu-accent` (#7c3aed purple) | Purple accents, warm amber highlights | Success=#22c55e |
| Admin | `--primary` (indigo #6366f1) | Indigo buttons, standard shadcn | Standard shadcn tokens |
| Navigation | Cyan (#00f0ff) | Cyan underline active state (all contexts) | — |

> **Clarification:** CLAUDE.md's `text-[#00f0ff]` applies to Landing, Trading, and Navigation contexts. Education uses purple accent. Admin uses shadcn's indigo `--primary`. The `--primary` token (indigo) is the shadcn system default; `--u2-hero-accent` (cyan) is the u2Algo brand accent used in user-facing trading and marketing contexts.

### Card Styles by Context

| Context | Background | Border | Hover |
|---------|-----------|--------|-------|
| Trading | `bg-white/[0.03]` | `border border-white/[0.06]` | `hover:bg-white/[0.05]` |
| Landing | `bg-white/[0.02]` | `border border-white/[0.06]` | `hover:border-[#00f0ff]/20` |
| Education | `bg-card` (#12121a solid) | `border border-white/[0.08]` | `hover:bg-white/[0.05]` |
| Admin | `bg-card` (#12121a solid) | `border border-white/[0.06]` | `hover:bg-muted` |
| Dashboard | `bg-white/[0.03]` | `border border-white/[0.06]` | `hover:border-white/[0.12]` |

> Follows CLAUDE.md mandate: `bg-white/[0.03]`, `bg-white/[0.02]` with `border border-white/[0.06]`. Education and Admin use solid `bg-card` for better readability in content-heavy contexts.

### Motion System

| Context | Approach | Duration |
|---------|----------|----------|
| Landing | Scroll-triggered reveals, staggered fade-in, parallax, particle effects | 400-800ms ease-out |
| Trading | Micro-transitions only — number ticks, status changes, subtle hover | 150-200ms |
| Education | Playful bounces, progress celebrations, badge reveals | 300-500ms spring |
| Admin | Minimal — expand/collapse, tab transitions | 150ms |

---

## Page Designs

### 1. Landing Page (`/`)

**Aesthetic:** Cinematic dark, mesh gradient hero, floating 3D-like elements

**Hero Section:**
- Full-viewport mesh gradient background (dark blue → cyan → purple)
- Animated headline: "Prompt Yaz. Strateji Uret. Bot'a Donustur."
- 3-step pipeline animation: Prompt input → AI code generation → Live bot card
- Floating particle dots with subtle drift
- Primary CTA: gradient button (cyan → blue), secondary: ghost outline
- Live stats counter: "12,450+ Backtest | 890+ Bot | 45+ Strateji"

**Sections (scroll-triggered):**
1. **How It Works** — 3-column with numbered steps, icon animations on scroll
2. **AI Power** — Split layout: left text, right animated code preview showing strategy generation
3. **Platform Preview** — Dashboard mockup with glassmorphism frame, subtle parallax
4. **Education CTA** — Warm gradient shift, "Ogren, Dene, Kazan" with game thumbnails
5. **Testimonials** — Horizontal scroll cards with trader avatars and PnL badges
6. **Pricing** — 3-tier cards with feature comparison, popular plan highlighted
7. **FAQ** — Accordion with Schema.org markup
8. **Newsletter + Risk Disclaimer** — Footer-adjacent, dark

**Technical:**
- CSS-only animations where possible, Framer Motion for complex sequences
- Intersection Observer for scroll triggers
- `loading="lazy"` for below-fold images
- Lighthouse performance target: 90+

### 2. Auth Pages (`/auth/signin`, `/auth/signup`)

**Aesthetic:** Centered card on dark gradient, minimal distraction

- Split layout: left = branding panel with mesh gradient + logo + tagline, right = auth form
- Form card: `bg-card` with subtle border glow on focus
- Social login buttons (Google, GitHub) with brand icons
- Password strength meter with color gradient
- Smooth transition between signin/signup (slide animation)
- Mobile: full-width card, branding panel hidden

### 3. Dashboard (`/dashboard`)

**Aesthetic:** Bloomberg-dense, widget-based, data-first

- **Top bar:** Account value (large mono), daily PnL (green/red), risk meter
- **Widget grid** (react-grid-layout): drag, drop, resize
  - PnL Summary: sparkline + daily/weekly/monthly tabs
  - Active Bots: status cards with live PnL tick
  - AI Signals: feed with confidence badges
  - Risk Monitor: gauge + exposure bars
  - Live Trades: compact table with real-time updates
  - Price Chart: lightweight-charts mini-chart
- **Sidebar:** Quick actions (new strategy, deploy bot, view signals)
- All numbers in JetBrains Mono tabular-nums
- Subtle grid-dot background pattern
- Status indicators: pulsing dots (green=running, red=stopped, yellow=warning)

### 4. Bot Page (`/bot`)

**Aesthetic:** Command center, professional

- **Bot grid:** Cards with status, PnL, win rate, position count, uptime
- **Detail panel** (slide-in sheet): full bot metrics, activity log, position list
- **Controls:** Start/stop/pause with confirmation modals
- **Emergency stop:** Red button, always visible, requires double-click
- Exchange connection status badge in each card
- Real-time WebSocket PnL updates with number animation
- Hedge bot detail: dual position view (LONG/SHORT side-by-side)

### 5. Signals Page (`/signals`)

**Aesthetic:** Real-time feed, notification-center style

- **Signal feed:** Vertical timeline with entry/exit/alert types
- Each signal card: symbol, direction arrow (up/down), confidence %, timeframe, indicators used
- **Filter bar:** By symbol, timeframe, strategy, confidence threshold
- Color-coded borders: green=bullish, red=bearish, yellow=neutral
- Live badge with pulsing dot for real-time signals
- Click to expand: full analysis breakdown with chart snippet

### 6. Analysis Page (`/analysis`)

**Aesthetic:** Trading terminal, chart-heavy

- **Main chart area:** Full-width lightweight-charts candlestick
- **Chart toolbar:** Drawing tools, indicator selector, timeframe buttons
- **Side panel:** Active indicators list, symbol selector, watchlist
- **Bottom panel:** Tabbed — trade history, order book, funding rates
- Compact layout maximizing chart real estate
- Keyboard shortcuts for common actions

### 7. Backtest Page (`/backtest`)

**Aesthetic:** Scientific, results-oriented

- **Split view:** Left = config form (strategy, dates, params), Right = results
- **Results dashboard:** Equity curve, drawdown chart, trade markers on price chart
- **Stats grid:** Sharpe, Sortino, max DD, win rate, profit factor — all in mono
- **Trade log:** Scrollable table with entry/exit, PnL, duration
- Progress bar during backtest execution
- Compare mode: overlay two backtest results

### 8. Strategies Page (`/strategies`, `/strategies/new`, `/strategies/[id]`)

**Aesthetic:** Creative workspace meets code editor

- **Library view:** Card grid with strategy name, type badge, backtest results mini-chart
- **Strategy builder** (`/new`): Chat interface left, code preview right
  - Prompt input with AI suggestion chips
  - Real-time code generation with syntax highlighting
  - Parameter editor with sliders and inputs
- **Strategy detail** (`/[id]`): Full code view, backtest history, deploy button
- Strategy type badges: color-coded (trend-following=blue, mean-reversion=purple, scalping=cyan)

### 9. Indicators Page (`/indicators`)

**Aesthetic:** Reference/scanner hybrid

- **Scanner view:** Multi-column table with symbol, RSI, MACD, BB status, SMC levels
- **Indicator detail:** Expandable rows with formula, current values, chart
- **Filter/sort:** By indicator conditions (RSI oversold, BB squeeze, etc.)
- Color-coded cells: green=bullish condition, red=bearish, neutral=muted
- Auto-refresh with subtle flash on value change

### 10. Performance Page (`/performance`)

**Aesthetic:** Analytics dashboard, chart-heavy

- **Equity curve:** Large area chart with benchmark comparison
- **Stats row:** Total PnL, win rate, Sharpe, max DD — large mono numbers
- **Monthly breakdown:** Heatmap calendar (green=profit, red=loss)
- **Trade distribution:** Histogram by PnL range
- **Bot comparison:** Table with per-bot metrics
- Date range picker with presets (1W, 1M, 3M, YTD, ALL)

### 11. Portfolio Page (`/portfolio`)

**Aesthetic:** Wealth management dashboard

- **Allocation pie/donut chart** by asset
- **Position list:** Current positions with unrealized PnL
- **Exposure bar chart:** Per-asset exposure vs max allowed
- **Risk metrics:** Portfolio beta, correlation matrix mini-heatmap

### 12. Education Hub (`/education`)

**Aesthetic:** Warm, inviting, gamified — distinct from trading

- **Hero:** Gradient shift to warmer tones (purple → amber), welcoming headline
- **Track cards:** Academy, Games, Arena, School — each with distinct icon and color
- **Daily challenge widget:** Card with countdown, reward badge
- **Dr. Wave chat bubble:** Floating assistant, warm avatar
- **Progress bar:** XP/level across tracks
- **U2Coin balance:** Animated coin badge in corner
- Corners: `rounded-xl` (CLAUDE.md standard); warmth achieved through color/shadow, not radius

### 13. Academy Pages (`/education/academy/*`)

**Aesthetic:** Interactive learning tools

- **Lesson cards:** Progress indicator, difficulty badge, u2coin reward
- **Probability simulator:** Interactive histogram with drag controls
- **Risk calculator:** Input sliders with real-time visual output
- **Volatility chart:** Animated line chart with ATR overlay
- **Correlation matrix:** Heatmap with hover detail
- **Portfolio optimizer:** Efficient frontier scatter plot
- Each tool: clean card container, clear labels, visual feedback on interaction

### 14. Games Hub (`/education/games/*`)

**Aesthetic:** Arcade meets finance, playful

- **Game grid:** Cards with game thumbnail, difficulty stars, high score
- Each game gets its own color accent
- **Leaderboard sidebar:** Top players with avatars and u2coin earned
- Start button with pulse animation
- Achievement badges displayed on completion

### 15. Arena (`/education/arena`)

**Aesthetic:** Sports betting meets trading — exciting, live

- **Active predictions:** Cards with symbol, direction, countdown timer, odds
- **Bet slip:** Slide-in panel with u2coin input, potential payout
- **Leaderboard:** Animated rank changes, streak badges
- **History:** Win/loss record with PnL chart
- Live odds bar with real-time updates
- Celebration animation on win (confetti or glow burst)

### 16. Wallet (`/education/wallet`)

**Aesthetic:** Clean fintech wallet

- **Balance display:** Large animated number, u2coin icon
- **Transaction history:** Scrollable list with type icons (earn, spend, reward)
- **XP to coin converter:** Slider with conversion rate display
- **Earning opportunities:** Cards linking to games, predictions, lessons
- Coin animation on earn events

### 17. Marketplace (`/marketplace`)

**Aesthetic:** App store / marketplace grid

- **Strategy cards:** Rating stars, price/free badge, backtest mini-chart, author
- **Filter sidebar:** By type, price, rating, performance
- **Detail page:** Full strategy info, reviews, backtest results, buy/deploy button
- **Publish page:** Form with preview, pricing options
- Featured strategies carousel at top
- Verified author badges

### 18. Pricing Page (`/pricing`)

**Aesthetic:** Conversion-optimized, clear hierarchy

- **3-tier cards:** Free, Pro, Premium — center card elevated with "Popular" badge
- Feature comparison table below
- **Toggle:** Monthly/Annual with savings badge
- Gradient CTA on recommended plan
- Trust badges (security, uptime, support)
- FAQ accordion at bottom

### 19. Swarm Page (`/swarm`)

**Aesthetic:** Network visualization, sci-fi feel

- **Topology view:** D3 force-directed 2D network graph (lighter than Three.js, pairs with existing 3D Office at :3333)
- **Agent cards:** Status, current task, confidence level
- **Consensus viewer:** Stacked bar chart showing agent agreement
- **Activity feed:** Real-time agent actions
- Animated connections between agents
- Glow effects on active agents

### 20. Admin Pages (`/admin/*`)

**Aesthetic:** Minimal, utility-first, data-table heavy

- **Sidebar navigation:** Collapsible, icon + text
- **Dashboard:** Key metrics cards (users, bots, revenue, errors) + recent activity
- **Data tables:** Sortable, filterable, paginated — all pages (users, bots, agents, payments, audit)
- **Marketing tools:** Campaign list, analytics cards
- Consistent layout across all admin sub-pages
- Batch action toolbar for tables
- Status badges standardized across all tables

### 21. Settings Page (`/settings`)

**Aesthetic:** Clean form layout

- **Tabbed sections:** Account, Notifications, API Keys, Security
- Form groups with clear labels and descriptions
- 2FA setup with QR code display
- API key list with reveal/copy/delete
- Notification preferences with toggle grid
- Change password flow with strength meter

### 22. Blog (`/blog`, `/blog/[slug]`)

**Aesthetic:** Editorial, readable

- **List view:** Card grid with featured image, title, excerpt, date, reading time
- **Article view:** Centered max-width content, Playfair Display serif headings for editorial contrast
- Share buttons, author card, related articles
- Code blocks with syntax highlighting
- Table of contents sidebar for long articles

### 23. How It Works Page (`/how-it-works`)

**Aesthetic:** Marketing funnel, step-by-step storytelling

- 3-4 section vertical scroll with numbered steps
- Each step: icon + heading + paragraph + screenshot/mockup
- Pipeline visualization: Prompt → Strategy → Backtest → Bot
- Final CTA: "Hemen Basla" gradient button
- Reuses landing page cinematic palette

### 24. Strategy Deploy Page (`/strategies/[id]/deploy`)

**Aesthetic:** Guided wizard, trading-context

- Step-by-step wizard: Select Exchange → Configure Risk → Review → Deploy
- Exchange connection card with API key status
- Risk parameter sliders (position size, max DD, SL/TP ratios)
- Final review summary before deploy confirmation
- Success state with bot card preview

### 25. Education School & Kids (`/education/school`, `/education/kids`)

**Aesthetic:** Warm education palette, age-appropriate

- **School:** Curriculum-style layout with lesson tracks, progress bars, chapter navigation
- **Kids (7-12):** Larger text, more illustrations, colorful badges, simplified UI
- Both use `--u2-edu-*` warm palette tokens
- Gamification elements prominent (XP, coins, streaks)

### 26. Utility Pages (`/privacy-policy`, `/terms-of-service`, `/status`)

**Aesthetic:** Minimal, readable, utility

- **Legal pages:** Centered max-width prose, table of contents sidebar, last-updated date
- **Status page:** Service status cards (green/yellow/red), uptime percentage, incident history
- All use standard `bg-background` with minimal decoration

---

## Shared Components & Patterns

### Navigation
- **Desktop:** Top navbar with logo, main links, search, language switcher, theme toggle, user menu
- **Mobile:** Bottom tab bar (Dashboard, Bots, Signals, Education, More)
- Breadcrumbs on all platform pages
- Active state: cyan underline on desktop, filled icon on mobile

### Loading States
- Skeleton shimmer matching component layout
- Staggered skeleton reveal (not all at once)
- Trading pages: number placeholders with mono font skeleton

### Error States
- Friendly error illustrations (not generic browser errors)
- Retry button with exponential backoff indication
- Offline indicator in navbar

### Empty States
- Contextual illustrations + CTA
- "No bots yet? Create your first strategy" pattern

### Responsive Breakpoints
- xs: 0-479px (mobile portrait)
- sm: 480-767px (mobile landscape)
- md: 768-1023px (tablet)
- lg: 1024-1279px (desktop)
- xl: 1280px+ (wide desktop)

---

## Accessibility Requirements

- **ARIA live regions:** All real-time trading data (PnL, prices, signals) uses `aria-live="polite"` for screen reader announcements. Kill switch and emergency alerts use `aria-live="assertive"`.
- **Keyboard navigation:** Dashboard widget grid supports Tab to navigate between widgets, Enter to interact, Escape to deselect. All modals trap focus.
- **Color contrast:** Minimum WCAG AA (4.5:1 for text, 3:1 for large text). `text-slate-400` on dark backgrounds verified at 4.6:1 ratio.
- **Focus indicators:** `focus-visible:ring-3 focus-visible:ring-ring/50` on all interactive elements.
- **Education games:** All games provide keyboard-only fallbacks. Visual-only feedback paired with text alternatives.
- **Arena countdowns:** Use `aria-live="polite"` with `role="timer"` for countdown timers.
- **Reduced motion:** All animations wrapped in `prefers-reduced-motion` media query. Fallback: instant state changes, no transition.

## RTL Considerations

Platform supports 6 languages. RTL layout rules:

- **Split-layout pages** (auth, backtest, strategy builder): Panel order reverses in RTL
- **Navigation:** Active indicators and chevrons flip direction
- **Chart toolbars:** Maintain LTR (international financial convention)
- **Card grids:** Flow direction reverses (`dir="rtl"` on grid container)
- **Education cards:** Reading direction and progress bars reverse
- **Numbers:** Always LTR (`direction: ltr; unicode-bidi: embed` on numeric elements)
- Tailwind `rtl:` variant used for RTL-specific overrides

## Performance Budget

- Total added JS bundle for animation/visualization libraries: max 50KB gzipped
- Framer Motion: tree-shake to `motion` component only (~15KB gzipped)
- D3 (swarm page): lazy-loaded, force module only (~12KB gzipped)
- Playfair Display (blog font): loaded only on `/blog/*` routes via `next/font/google` with `display: swap`
- No new runtime dependencies without explicit justification
- `react-grid-layout`: React 19 compatibility test required; fallback: `react-grid-layout-19` fork

---

## Implementation Strategy

### Phase Order (by impact & dependency)
1. **Landing + Auth** — first impression, conversion gateway
2. **Dashboard** — core user experience
3. **Trading Core** — bot, signals, analysis, indicators, performance
4. **Strategies & Backtest** — creation pipeline
5. **Education Hub** — full education section
6. **Marketplace + Pricing** — monetization
7. **Admin + Settings** — internal tools
8. **Blog + Swarm** — content & visualization

### Technical Constraints
- No breaking changes to existing API routes
- Preserve all existing functionality during migration
- Mobile-first responsive design
- Lighthouse score targets: Performance 90+, Accessibility 95+, SEO 95+
- All animations respect `prefers-reduced-motion`
- i18n: All text through translation system (6 languages)

### File Structure Convention

Each page redesign follows the existing `(platform)` route group pattern:

```text
app/(platform)/[page]/page.tsx       — page component
components/[domain]/[Component].tsx  — domain-specific components
```

---

## Success Criteria

- Every page has a distinct, intentional aesthetic matching its context
- No "generic AI" look — each page feels custom-designed
- Trading pages: information density matches Bloomberg/TradingView
- Education pages: engagement and warmth matches Duolingo/Khan Academy
- Landing page: conversion-optimized with scroll-triggered storytelling
- Consistent design tokens across all contexts
- Full mobile responsiveness on all pages
- Smooth page transitions and contextual animations
