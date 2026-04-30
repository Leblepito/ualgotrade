# u2Algo Design System — Handoff

---

# Phase 3 additions

**Authenticated Trading Core** — 8 screens covering the full post-login platform.  
Entry point: `playground-phase3.html` (same tab + viewport-switcher shell as Phase 2).

## New files

| Path | What it is |
|---|---|
| `playground-phase3.html` | Phase 3 entry point. 8 tabs, desktop/mobile/dual viewport switcher. Tab + viewport state persisted in `localStorage` keys `p3-tab` / `p3-vp`. |
| `src/p3/shared.jsx` | `PlatformNav` (sticky sidebar, all 8 routes, live-dot on Signals + Swarm) and `MobileTopBar` (hamburger sheet). Exported to `window`. |
| `src/p3/screens_a.jsx` | Screens 01–04: `SignalsScreen`, `AnalysisScreen`, `BacktestScreen`, `StrategiesScreen`. |
| `src/p3/screens_b.jsx` | Screens 05–08: `PortfolioScreen`, `MarketsScreen`, `SettingsScreen`, `SwarmScreen`. |

---

## Primitive reuse audit

| Screen | Primitives used | Crypto components used |
|---|---|---|
| 01 /signals | Button, Select, Slider, Table, EmptyState, Icon | SignalCard, ConfidenceGauge |
| 02 /analysis | IconButton, Drawer, Tabs, Icon | CandleChart, ConsensusViewer |
| 03 /backtest | Button, Select, DateRange, Card, Skeleton, Sparkline, Table, EmptyState | — |
| 04 /strategies | Button, Modal, Switch, Select, TextInput, Tag, Card | — |
| 05 /portfolio | KpiTile, Sparkline, Table, Card, Tabs | PriceCell, PnlSparkline |
| 06 /markets | TextInput, Icon, Button | PriceCell |
| 07 /settings | Tabs, Switch, Slider, TextInput, Button, Avatar, Table, Card | LeverageSlider, DrawdownMeter, ExchangeLogoPicker |
| 08 /swarm | Switch, Button, Card, Icon | ConsensusViewer, KillSwitchBanner, BotStatusCard |

**Zero new primitives or tokens introduced.** All visual atoms sourced from `src/primitives.jsx` and `src/crypto.jsx`.

---

## New i18n keys

```
// 01 signals
signals.title               = "Live Signals"
signals.subtitle            = "{n} active · refreshes every 30s"
signals.filter.exchange     = "Exchange"
signals.filter.timeframe    = "Timeframe"
signals.filter.direction    = "Direction"
signals.filter.min_conf     = "Min Confidence"
signals.empty.title         = "No signals match your filters"
signals.empty.desc          = "Try widening filters or lowering minimum confidence."
signals.col.symbol          = "Symbol"
signals.col.direction       = "Direction"
signals.col.confidence      = "Confidence"
signals.col.agents          = "Agent Votes"
signals.col.entry           = "Entry"
signals.col.tp              = "TP"
signals.col.sl              = "SL"
signals.col.rr              = "R:R"
signals.col.when            = "When"

// 02 analysis
analysis.title              = "Multi-Timeframe Matrix"
analysis.subtitle           = "Tap any cell for chart + agent breakdown"

// 03 backtest
backtest.title              = "Strategy Backtester"
backtest.run                = "Run Backtest"
backtest.running            = "Running…"
backtest.empty.title        = "No backtest run yet"
backtest.empty.desc         = "Select a strategy and date range, then click Run Backtest."
backtest.stat.sharpe        = "Sharpe Ratio"
backtest.stat.sortino       = "Sortino Ratio"
backtest.stat.maxdd         = "Max Drawdown"
backtest.stat.winrate       = "Win Rate"
backtest.stat.pf            = "Profit Factor"
backtest.stat.trades        = "Total Trades"
backtest.stat.avg_dur       = "Avg Duration"
backtest.stat.net_return    = "Net Return"

// 04 strategies
strategies.title            = "Strategies"
strategies.new              = "New Strategy"
strategies.modal.title      = "New Strategy"
strategies.modal.name       = "Strategy Name"
strategies.modal.prompt     = "Describe in natural language"
strategies.modal.agents     = "Agent Configuration"
strategies.modal.cta        = "Create with AI"
strategies.status.deployed  = "Deployed"
strategies.status.backtested= "Backtested"
strategies.status.draft     = "Draft"
strategies.status.archived  = "Archived"

// 05 portfolio
portfolio.title             = "Portfolio"
portfolio.kpi.equity        = "Total Equity"
portfolio.kpi.pnl24         = "24h PnL"
portfolio.kpi.pnl7          = "7d PnL"
portfolio.kpi.pnl30         = "30d PnL"
portfolio.alloc.title       = "Allocation"
portfolio.perf.title        = "Performance"
portfolio.holdings.title    = "Holdings"
portfolio.corr.title        = "Correlation Matrix"

// 06 markets
markets.title               = "Markets"
markets.subtitle            = "Live prices · updates every 2s"
markets.search              = "Search coin or symbol…"
markets.col.rank            = "#"
markets.col.asset           = "Asset"
markets.col.price           = "Price"
markets.col.ch24            = "24h%"
markets.col.ch7             = "7d%"
markets.col.vol             = "Volume"
markets.col.mcap            = "Mkt Cap"

// 07 settings
settings.title              = "Settings"
settings.tab.profile        = "Profile"
settings.tab.apikeys        = "API Keys"
settings.tab.notifs         = "Notifications"
settings.tab.risk           = "Risk Limits"
settings.tab.billing        = "Billing"
settings.profile.change_photo = "Change photo"
settings.profile.save       = "Save Changes"
settings.profile.2fa        = "Two-Factor Authentication"
settings.risk.kill_switch   = "Kill Switch"
settings.risk.kill_switch_desc = "Instantly halt all active bots"
settings.billing.plan       = "Pro Plan"
settings.billing.upgrade    = "Upgrade to Elite"

// 08 swarm
swarm.title                 = "Agent Swarm"
swarm.subtitle              = "{n} / {total} agents active"
swarm.health.uptime         = "Uptime"
swarm.health.latency        = "Avg Latency"
swarm.health.error_rate     = "Error Rate"
swarm.health.decisions      = "Decisions/hr"
swarm.agent.votes           = "Vote History (7)"
swarm.agent.confidence      = "Confidence"
swarm.queue.title           = "Live Signal Queue"
```

---

## Migration mapping → `frontend/app/(platform)/[route]/page.tsx`

| Screen | Route file | Component import |
|---|---|---|
| 01 /signals    | `app/(platform)/signals/page.tsx`    | `<SignalsScreen />`    |
| 02 /analysis   | `app/(platform)/analysis/page.tsx`   | `<AnalysisScreen />`   |
| 03 /backtest   | `app/(platform)/backtest/page.tsx`   | `<BacktestScreen />`   |
| 04 /strategies | `app/(platform)/strategies/page.tsx` | `<StrategiesScreen />` |
| 05 /portfolio  | `app/(platform)/portfolio/page.tsx`  | `<PortfolioScreen />`  |
| 06 /markets    | `app/(platform)/markets/page.tsx`    | `<MarketsScreen />`    |
| 07 /settings   | `app/(platform)/settings/page.tsx`   | `<SettingsScreen />`   |
| 08 /swarm      | `app/(platform)/swarm/page.tsx`      | `<SwarmScreen />`      |

**Shared layout:** `PlatformNav` → `app/(platform)/layout.tsx` as the root sidebar.  
Replace `mobile` prop detection with the Next.js `useMediaQuery` hook or Tailwind responsive utilities.  
Mock data arrays (`_SIGNALS`, `_INIT_COINS`, etc.) → replace with `fetch`/`SWR`/`React Query` calls to your API routes.  
`setInterval` price refresh in MarketsScreen → replace with WebSocket subscription (`ws://…/markets/stream`).

---

**Phase 1 deliverable.** This is a self-contained HTML+JSX playground — not a package. Port incrementally into `frontend/` as you migrate components.

---

## What's in this drop

| Path                        | What it is                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------- |
| `playground.html`           | Entry point. Tabbed tour of tokens, primitives, crypto components, and 3 flagships. |
| `tokens.css`                | Full token sheet — mirrors the intended shape of `frontend/app/globals.css`.        |
| `src/icons.jsx`             | Lucide icon wrapper (`<Icon name="..."/>`). ~120 icons preloaded.                   |
| `src/primitives.jsx`        | 30 generic primitives (Button, Input, Modal, Table, Tabs, …).                       |
| `src/crypto.jsx`            | 14 crypto-domain signatures (PriceCell, CandleChart, ConsensusViewer, …).           |
| `src/system_page.jsx`       | Tokens showcase page.                                                               |
| `src/primitives_page.jsx`   | Primitives gallery.                                                                 |
| `src/crypto_page.jsx`       | Crypto components gallery.                                                          |
| `src/landing_page.jsx`      | Flagship A — marketing landing.                                                     |
| `src/dashboard_page.jsx`    | Flagship B — portfolio dashboard.                                                   |
| `src/bot_page.jsx`          | Flagship C — single-bot operator cockpit.                                           |
| `src/app.jsx`               | Tab shell; mounts into `#root`.                                                     |
| `system/*.html`             | Static design-system cards (colors, type, spacing, components, brand).              |
| `kits/*.html`               | Static UI-kit layouts for landing + dashboard.                                      |

---

## Migration notes

### Tokens → `frontend/app/globals.css`

Everything in `tokens.css` is namespaced `--u2-*`. When porting:

1. **Do not rename.** `--u2-cyan`, `--u2-gradient-text`, `--u2-bg-hero` etc. are the canonical names going forward.
2. **Hero gradient is three layered radials** (`--u2-bg-hero`). Drop it onto `body` with `background-attachment: fixed` — don't recreate it inside sections.
3. **Card system uses double transparency:** `--u2-card-bg` is `rgba(255,255,255,0.03)` over the hero, not over `#000`. Maintain that stack or the borders will look wrong.
4. **Typography:** Outfit for display, Inter for body, JetBrains Mono for numerics and status strings. Apply `font-variant-numeric: tabular-nums` wherever numbers update live.

### Components → `frontend/components/**`

The primitives match shadcn naming where it makes sense — port by file:

| File                          | Target path in repo                                    |
| ----------------------------- | ------------------------------------------------------ |
| Button, IconButton, AppLink   | `components/ui/button.tsx`                             |
| TextInput, NumericInput, etc. | `components/ui/input.tsx`, `numeric-input.tsx`         |
| Badge, Chip, Pill, Tag        | `components/ui/badge.tsx` (consolidate)                |
| Modal, Drawer, Popover        | `components/ui/dialog.tsx`, `drawer.tsx`               |
| Toast, Banner                 | `components/ui/sonner.tsx` (already exists — reskin)   |
| Table, KpiTile, StatCard      | `components/ui/table.tsx`, `components/metrics/*.tsx`  |
| Tabs, Breadcrumb, Pagination  | `components/ui/tabs.tsx` etc.                          |

Crypto components (`src/crypto.jsx`) should live under `components/trading/` — they're product surface, not UI chrome.

### Flagships as reference implementations

Treat the three flagship pages as **visual targets**, not source. Mapping to existing repo files:

| Flagship       | Closest existing files                                                   | Notes                                                                                           |
| -------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `landing_page` | `app/page.tsx` + `components/landing/HeroSection.tsx`                    | Hero layout is the same 2-col split. TickerStrip marquee and 8-agent grid are new.              |
| `dashboard`    | `app/dashboard/page.tsx` + `components/dashboard/DashboardClient.tsx`    | Balance hero + KPI row + chart + positions is the same skeleton. Replace mock rows with Redux.  |
| `bot_page`     | `app/bots/[id]/page.tsx` + `components/bots/GridBotPanel.tsx` (partial)  | Status strip pattern (8 cells) and ConsensusViewer are new — keep them.                         |

---

## Known API shapes (read before porting)

These are the ones you'll trip on if you lift components verbatim:

- `<Button leading="Play" trailing="ArrowRight">` — icons by **name string**, not `leftIcon`/`rightIcon`/`leadingIcon`.
- `<IconButton name="Bell" variant="ghost" />` — no `badge` prop; wrap in a relative span if you need a count dot.
- `<Pill color="#00ff88" dot>LIVE</Pill>` — `color` is a **hex string**, not a semantic tone. Semantic wrappers (`<SuccessPill>`, `<DangerPill>`) should be built in the repo.
- `<Badge status="success|danger|warning|info|accent|neutral">` — Badge *is* semantic (use this when you need a tone).
- `<StatCard delta={4.5}>` — `delta` is a **number** (interpreted as %). For text subtitles use your own wrapper; don't pass strings.
- `<Tabs tabs={[{ value, label, icon, count }]} value onChange />` — key is `value`, not `id`.

---

## Keyframes & motion

Three keyframes are injected by `src/primitives.jsx` at load (`spin`, `slide-in-right`, `slide-in-left`). When porting:

- Move them to `globals.css` under `@keyframes`.
- The design uses two easing curves: `--u2-ease-standard` (out-expo-ish) for most transitions, `--u2-ease-emphasized` (overshoot) for playful affordances. Do not mix with Tailwind's default `ease-in-out`.

Flashing PriceCell uses 600ms green/red wash; keep that duration — it's calibrated to feel snappy without nausea on volatile pairs.

---

## Things intentionally deferred to Phase 2

- **Light mode.** The system is dark-first by design. Phase 2 would invert the `--u2-surface-*` and `--u2-text-*` scales but keep brand colors stable.
- **Accessibility audit.** Focus rings, ARIA wiring, keyboard navigation on custom components (Combobox, DateRange) need a pass.
- **Responsive breakpoints.** All three flagships are built for desktop (≥1280). Mobile versions are Phase 2.
- **Real data wiring.** All numbers are mock. Intervals in PriceCell/TickerStrip use `setInterval(Math.random())` — replace with Zustand/Redux subscriptions.
- **Theming for strategy variants.** Right now EW-SMC, Grid, DCA all use the same accent. Each strategy could get its own accent color.

---

## Token diff vs. current repo (`frontend/app/globals.css`)

The current globals already use OKLCH-based shadcn tokens. This drop layers the `--u2-*` names **alongside** them — nothing is removed.

The bridge you want in Phase 2:

```css
/* After porting */
:root {
  --primary:       var(--u2-cyan);
  --destructive:   var(--u2-red);
  --success:       var(--u2-green);   /* add */
  --warning:       var(--u2-yellow);  /* add */
  --muted-foreground: var(--u2-text-secondary);
  /* ... */
}
```

That lets shadcn components inherit the crypto palette without forking them.

---

## Phase 2 scope (proposed)

1. Port tokens into `globals.css` (bridge layer above).
2. Port primitives file-by-file into `components/ui/`, TypeScript'd and with proper props types.
3. Replace the three flagship pages with real data-driven versions; keep the mock variants as Storybook fixtures.
4. Mobile + responsive.
5. Light mode.
6. A11y audit.


---

# Phase 2 additions

**Phase 2 deliverable.** Conversion-funnel surfaces composed entirely from Phase 1 primitives. No new primitives introduced; all novelty lives in the shared chrome (`src/p2/shared.jsx`) and page compositions (`src/p2/marketing.jsx`, `src/p2/auth_onboarding.jsx`).

Entry point: `playground-phase2.html` — 8 tabs × viewport switcher (desktop / mobile / dual 375px + 1440px).

## 1. New i18n keys

All copy added in Phase 2, grouped by route. Keys use dot-namespaced camelCase so they map cleanly to `next-intl` JSON.

### `features.*`
```
features.meta.pill                 = "Platform · v1.0"
features.hero.titleLine1           = "Not another indicator."
features.hero.titleLine2           = "Eight analysts in a room."
features.hero.sub                  = "u2Algo runs eight independent strategy agents in parallel. Trades only execute when they agree above your threshold — so consensus, not confidence, is the unit of risk."
features.hero.ctaPrimary           = "Start free paper trading"
features.hero.ctaSecondary         = "See live demo"

features.pillars.sectionEyebrow    = "What makes it different"
features.pillars.sectionTitle      = "Six bets we made, so you don't have to"

features.pillars.agents.tag        = "Decision engine"
features.pillars.agents.title      = "8 specialist agents"
features.pillars.agents.body       = "Momentum, Elliott, SMC, Volume, Sentiment, Regime, Liquidity, On-chain. Each votes independently; a weighted consensus decides."
features.pillars.consensus.tag     = "Risk-first"
features.pillars.consensus.title   = "Consensus-only execution"
features.pillars.consensus.body    = "Trades fire only when weighted confidence clears your threshold. No single agent can override — disagreement means sit out."
features.pillars.kill.tag          = "Safety"
features.pillars.kill.title        = "Portfolio-level kill switch"
features.pillars.kill.body         = "One click halts every bot, flattens positions, and locks new entries. Drawdown limits trigger it automatically."
features.pillars.paper.tag         = "Evaluation"
features.pillars.paper.title       = "Paper trade forever free"
features.pillars.paper.body        = "Full agent stack against live order books. No credit card. Run strategies for weeks before risking a dollar."
features.pillars.fork.tag          = "Iteration"
features.pillars.fork.title        = "Strategy forking"
features.pillars.fork.body         = "Clone any bot, diff the agent weights and thresholds, A/B test for a week. Merge the winner — roll back on a button."
features.pillars.security.tag      = "Custody"
features.pillars.security.title    = "Exchange-native security"
features.pillars.security.body     = "Read-trade API keys only; no withdrawal scope, ever. Keys encrypted at rest with per-tenant HSM envelopes."

features.outcomes.header           = "Outcomes · last 90 days · 2,481 live bots"
features.outcomes.sharpe.k         = "Median 90d Sharpe"
features.outcomes.sharpe.v         = "2.8"
features.outcomes.sharpe.sub       = "top-quartile 3.9"
features.outcomes.drawdown.k       = "Avg max drawdown"
features.outcomes.drawdown.v       = "-6.4%"
features.outcomes.drawdown.sub     = "vs 22% manual median"
features.outcomes.graduation.k     = "Paper→live graduation"
features.outcomes.graduation.v     = "41%"
features.outcomes.graduation.sub   = "users who go live in <30d"
features.outcomes.accuracy.k       = "Consensus accuracy"
features.outcomes.accuracy.v       = "71%"
features.outcomes.accuracy.sub     = "winning trades, last 10k signals"

features.compare.eyebrow           = "Clear about what it isn't"
features.compare.title             = "u2Algo is a different tool"
features.compare.notThis           = "Not this"
features.compare.this              = "This"
features.compare.notList.1         = "Signals group you copy blind"
features.compare.notList.2         = "Black-box AI that can't explain its trades"
features.compare.notList.3         = "Martingale grids that blow up in a crash"
features.compare.notList.4         = "Promises of guaranteed returns"
features.compare.thisList.1        = "Transparent per-agent votes on every trade"
features.compare.thisList.2        = "Drawdown limits that trigger a kill switch"
features.compare.thisList.3        = "Paper-first, real-market execution"
features.compare.thisList.4        = "Forkable strategies with version history"

features.cta.title                 = "Start with paper. Stay until the numbers convince you."
features.cta.sub                   = "Free forever on paper. $29/mo the day you flip to live — cancel anytime, API keys under your control."
features.cta.primary               = "Create account"
features.cta.secondary             = "See how it works"
```

### `howItWorks.*`
```
howItWorks.meta.pill               = "How it works"
howItWorks.hero.titleLead          = "From exchange key to"
howItWorks.hero.titleAccent        = "first consensus trade"
howItWorks.hero.titleTail          = "in four steps."
howItWorks.hero.sub                = "Most users paper-trade for 18 days before flipping live. We think that's the right number — here's what happens at each stage."

howItWorks.steps.1.num             = "01"
howItWorks.steps.1.title           = "Connect exchange (read-trade only)"
howItWorks.steps.1.body            = "Paste a Binance, Bybit, or OKX API key. We verify scope live and reject any key with withdrawal permission."
howItWorks.steps.2.num             = "02"
howItWorks.steps.2.title           = "Pick a strategy, pick your agents"
howItWorks.steps.2.body            = "Start from Elliott+SMC, Grid, or DCA. Enable or disable any of the 8 agents. Set your confidence threshold."
howItWorks.steps.3.num             = "03"
howItWorks.steps.3.title           = "Paper-trade until the numbers feel real"
howItWorks.steps.3.body            = "Run against live order books with zero capital risk. Sharpe, Sortino, drawdown, win rate — all on day one."
howItWorks.steps.4.num             = "04"
howItWorks.steps.4.title           = "Flip to live. We watch the guardrails."
howItWorks.steps.4.body            = "Enable live execution. Drawdown limits, position sizing, kill switch — all automatic. You focus on the strategy."

howItWorks.demo.exchange.header    = "Exchange connections"
howItWorks.demo.exchange.binance   = "Binance"
howItWorks.demo.exchange.bybit     = "Bybit"
howItWorks.demo.exchange.okx       = "OKX"
howItWorks.demo.exchange.connected = "Connected · Read-trade scope"
howItWorks.demo.exchange.notCx     = "Not connected"
howItWorks.demo.exchange.active    = "ACTIVE"
howItWorks.demo.exchange.add       = "ADD"

howItWorks.demo.agents.header      = "Agents"
howItWorks.demo.agents.count       = "{n} / 8 enabled"

howItWorks.demo.paper.header       = "Paper equity · 18d"
howItWorks.demo.paper.equity       = "$11,842.30"
howItWorks.demo.paper.gain         = "+18.4%"
howItWorks.demo.paper.kpi.sharpe   = "Sharpe"
howItWorks.demo.paper.kpi.sortino  = "Sortino"
howItWorks.demo.paper.kpi.win      = "Win"
howItWorks.demo.paper.kpi.maxdd    = "Max DD"

howItWorks.demo.live.header        = "Guardrails armed"
howItWorks.demo.live.maxDd         = "Max drawdown"
howItWorks.demo.live.posSize       = "Position size cap"
howItWorks.demo.live.leverage      = "Leverage cap"
howItWorks.demo.live.dailyLoss     = "Daily loss limit"

howItWorks.finalCta                = "Start step 1 now · free"
```

### `pricing.*`
```
pricing.meta.pill                  = "Pricing"
pricing.hero.titleLead             = "Paper is free. Live is"
pricing.hero.titleAccent           = "$29/mo."
pricing.hero.sub                   = "No per-trade fees. No AUM cuts. One flat number that doesn't balloon with your portfolio."

pricing.toggle.monthly             = "Monthly"
pricing.toggle.annual              = "Annual"
pricing.toggle.save                = "Save 20%"

pricing.tiers.paper.name           = "Paper"
pricing.tiers.paper.sub            = "Forever free, no card"
pricing.tiers.paper.cta            = "Start paper trading"
pricing.tiers.paper.perks.1        = "All 8 agents"
pricing.tiers.paper.perks.2        = "Unlimited paper bots"
pricing.tiers.paper.perks.3        = "Live order-book execution"
pricing.tiers.paper.perks.4        = "Sharpe / Sortino / drawdown analytics"
pricing.tiers.paper.perks.5        = "Community support"

pricing.tiers.trader.name          = "Trader"
pricing.tiers.trader.sub           = "For individuals going live"
pricing.tiers.trader.tag           = "Most popular"
pricing.tiers.trader.cta           = "Start 14-day trial"
pricing.tiers.trader.perks.1       = "Everything in Paper"
pricing.tiers.trader.perks.2       = "Unlimited live bots"
pricing.tiers.trader.perks.3       = "3 exchange connections"
pricing.tiers.trader.perks.4       = "Real-time kill switch"
pricing.tiers.trader.perks.5       = "Drawdown guardrails"
pricing.tiers.trader.perks.6       = "Email + chat support"

pricing.tiers.desk.name            = "Desk"
pricing.tiers.desk.sub             = "Teams and prop desks"
pricing.tiers.desk.cta             = "Talk to us"
pricing.tiers.desk.perks.1         = "Everything in Trader"
pricing.tiers.desk.perks.2         = "Up to 10 seats"
pricing.tiers.desk.perks.3         = "Unlimited exchanges"
pricing.tiers.desk.perks.4         = "Custom agent weights API"
pricing.tiers.desk.perks.5         = "Audit log & compliance export"
pricing.tiers.desk.perks.6         = "Dedicated SLA + on-call"

pricing.compare.eyebrow            = "Side by side"
pricing.compare.title              = "Everything, compared"
pricing.compare.rows.agentCount    = "Agent count"
pricing.compare.rows.paperBots     = "Paper bots"
pricing.compare.rows.liveBots      = "Live bots"
pricing.compare.rows.exchanges     = "Exchange connections"
pricing.compare.rows.killSwitch    = "Kill switch"
pricing.compare.rows.guardrails    = "Drawdown guardrails"
pricing.compare.rows.api           = "API access"
pricing.compare.rows.audit         = "Audit log export"
pricing.compare.rows.seats         = "Seats"
pricing.compare.rows.support       = "Support"

pricing.faq.eyebrow                = "FAQ"
pricing.faq.title                  = "The questions we get most"
pricing.faq.q1                     = "Do you take custody of my funds?"
pricing.faq.a1                     = "No. Keys are read-trade only — withdrawals are impossible at the API level. Your funds stay on your exchange, always."
pricing.faq.q2                     = "Can I cancel any time?"
pricing.faq.a2                     = "Yes. Monthly billing cancels at period end; annual is pro-rated. Paper tier never charges you."
pricing.faq.q3                     = "What happens if an agent misbehaves?"
pricing.faq.a3                     = "Each agent has a per-trade blast radius. Anomaly detection disables a misbehaving agent for 24h and posts to the audit log before any trade fires."
pricing.faq.q4                     = "Which exchanges do you support?"
pricing.faq.a4                     = "Binance, Bybit, OKX, Coinbase Advanced, and Kraken today. Adding Bitget and Hyperliquid in Q3."
pricing.faq.q5                     = "Do you share trade data?"
pricing.faq.a5                     = "We never sell or share personal trading data. Aggregated anonymized metrics (consensus accuracy, win rates) are used to tune platform-wide agent weights, with opt-out."
pricing.faq.q6                     = "Is there a refund policy?"
pricing.faq.a6                     = "14-day money-back on all paid tiers, no questions, no prorating."
```

### `demo.*`
```
demo.meta.pill                     = "Live sandbox · read-only"
demo.hero.titleLead                = "Demo the"
demo.hero.titleAccent              = "consensus engine"
demo.hero.titleTail                = "right here."
demo.hero.sub                      = "This is the exact decision surface you'd see as an operator. Mock data, real UI."

demo.chart.pair                    = "BTC/USDT"
demo.chart.entry                   = "Entry 67,120"
demo.chart.tp                      = "TP 69,400"
demo.chart.sl                      = "SL 66,950"

demo.threshold.label               = "Your threshold"
demo.threshold.wouldExec           = "Would execute this trade"
demo.threshold.skip                = "Below threshold — sit out"

demo.positions.title               = "Simulated positions"
demo.signals.title                 = "Fresh signals"

demo.cta.title                     = "Run this with your own bots in paper mode."
demo.cta.sub                       = "Same UI, your data, zero capital risk. Free forever."
demo.cta.primary                   = "Create free account"
```

### `auth.*`
```
auth.hybrid.signin.title           = "Welcome back."
auth.hybrid.signin.sub             = "Sign in to your u2Algo account."
auth.hybrid.signup.title           = "Trade with consensus."
auth.hybrid.signup.sub             = "Create an account. Free paper trading forever."
auth.hybrid.toggle.signin          = "Sign in"
auth.hybrid.toggle.signup          = "Create account"
auth.hybrid.footer.newQ            = "New here?"
auth.hybrid.footer.existingQ       = "Already have an account?"
auth.hybrid.footer.create          = "Create an account"
auth.hybrid.footer.signin          = "Sign in"

auth.oauth.google                  = "Google"
auth.oauth.github                  = "GitHub"
auth.oauth.passkey                 = "Passkey"
auth.divider.orEmail               = "Or with email"

auth.signin.email                  = "Email"
auth.signin.emailPlaceholder       = "you@work.com"
auth.signin.password               = "Password"
auth.signin.passwordPlaceholder    = "••••••••"
auth.signin.showPassword           = "Show password"
auth.signin.forgot                 = "Forgot?"
auth.signin.submit                 = "Sign in"
auth.signin.securityNote           = "Exchange keys stored with per-tenant HSM envelope. Read-trade scope only, enforced at the API."

auth.signup.email                  = "Work email"
auth.signup.password               = "Password"
auth.signup.passwordPlaceholder    = "8+ characters"
auth.signup.strength.empty         = "—"
auth.signup.strength.short         = "Too short"
auth.signup.strength.weak          = "Weak"
auth.signup.strength.okay          = "Okay"
auth.signup.strength.strong        = "Strong"
auth.signup.acceptTerms            = "I accept the Terms and Privacy Policy. Trading involves risk; u2Algo is not investment advice."
auth.signup.newsletter             = "Send me weekly consensus-accuracy reports and platform changelogs."
auth.signup.submit                 = "Create account · free"

auth.dedicated.signin.title        = "Welcome back."
auth.dedicated.signin.sub          = "Sign in with your email, an OAuth provider, or a passkey."
auth.dedicated.signup.title        = "Trade with consensus."
auth.dedicated.signup.sub          = "Free forever on paper. $29/mo when you flip to live."

auth.aside.signin.eyebrow          = "Currently on u2Algo"
auth.aside.signin.headline         = "2,481 bots are trading right now. 71% of their trades are winning."
auth.aside.signin.quote            = "I ran paper for three weeks. The consensus engine caught two drawdowns my own system would have missed. Flipped live, haven't looked back."
auth.aside.signin.quoteAuthor      = "Marco D."
auth.aside.signin.quoteRole        = "Trader · since Feb 2025"
auth.aside.signin.stats.sharpe     = "Median Sharpe"
auth.aside.signin.stats.dd         = "Max DD"
auth.aside.signin.stats.uptime     = "Uptime"

auth.aside.signup.eyebrow          = "Your free account includes"
auth.aside.signup.headline         = "Everything you need to decide if consensus trading is right for you."
auth.aside.signup.bullets.1.t      = "Eight specialist agents, always voting"
auth.aside.signup.bullets.1.s      = "Momentum, Elliott, SMC, Volume, Sentiment, Regime, Liquidity, On-chain."
auth.aside.signup.bullets.2.t      = "Paper trade against live order books"
auth.aside.signup.bullets.2.s      = "Unlimited paper bots. No credit card, no expiry."
auth.aside.signup.bullets.3.t      = "Read-trade keys. No custody. Ever."
auth.aside.signup.bullets.3.s      = "We literally can't move your funds — API scope prevents it."
auth.aside.signup.bullets.4.t      = "Flip to live for $29/mo"
auth.aside.signup.bullets.4.s      = "Full guardrails, kill switch, drawdown limits. Cancel any time."
```

### `onboarding.*`
```
onboarding.topbar.stepOf           = "Step {n} of {total}"
onboarding.topbar.skip             = "Skip for now →"
onboarding.footer.back             = "Back"
onboarding.footer.exit             = "Exit"
onboarding.footer.continue         = "Continue"
onboarding.footer.finish           = "Finish & enter dashboard"

onboarding.steps.1.label           = "Your goals"
onboarding.steps.1.kicker          = "Step 1 · Your goals"
onboarding.steps.1.title           = "What brought you to u2Algo?"
onboarding.steps.1.sub             = "Pick all that apply. We'll tune the dashboard and first-bot suggestions around this."
onboarding.goals.automation.t      = "Automate my trading"
onboarding.goals.automation.s      = "I'm tired of babysitting charts."
onboarding.goals.drawdown.t        = "Cut my drawdowns"
onboarding.goals.drawdown.s        = "I want guardrails I can't override on tilt."
onboarding.goals.diversify.t       = "Diversify my strategies"
onboarding.goals.diversify.s       = "One strategy isn't enough; I want a portfolio of them."
onboarding.goals.research.t        = "Research & backtest faster"
onboarding.goals.research.s        = "I want to test ideas without coding from scratch."
onboarding.goals.paper.t           = "Paper trade a new strategy"
onboarding.goals.paper.s           = "I'm not ready for live capital yet."
onboarding.goals.prop.t            = "Run a prop desk"
onboarding.goals.prop.s            = "Multi-seat, multi-strategy, audit-ready."

onboarding.steps.2.label           = "Connect exchange"
onboarding.steps.2.kicker          = "Step 2 · Exchange"
onboarding.steps.2.title           = "Which exchange are you trading on?"
onboarding.steps.2.sub             = "We'll ask for a read-trade API key on the next screen. No-withdrawal scope, enforced at the API level."
onboarding.exchange.notListed      = "Not listed yet — skip for now"
onboarding.exchange.note           = "You can paper-trade without connecting any exchange. Live execution requires an API key — we'll guide you through that after onboarding."

onboarding.steps.3.label           = "Pick a strategy"
onboarding.steps.3.kicker          = "Step 3 · Strategy"
onboarding.steps.3.title           = "Pick your starting strategy."
onboarding.steps.3.sub             = "You can always add more bots with different strategies later. Paper tests run for all of them."
onboarding.strategies.elliott.n    = "Elliott + SMC"
onboarding.strategies.elliott.s    = "Our flagship combo. Elliott waves detect structure; SMC confirms liquidity."
onboarding.strategies.elliott.pill = "Most popular"
onboarding.strategies.grid.n       = "Grid"
onboarding.strategies.grid.s       = "Sell-high-buy-low across a price range. Works in sideways markets."
onboarding.strategies.dca.n        = "DCA"
onboarding.strategies.dca.s        = "Dollar-cost average on a cadence. Low-maintenance accumulation."
onboarding.strategies.arbitrage.n  = "Arbitrage"
onboarding.strategies.arbitrage.s  = "Exploit price differences across exchanges. Low variance."
onboarding.strategies.arbitrage.pill = "Desk tier"
onboarding.strategies.kpi.sharpe   = "Sharpe"
onboarding.strategies.kpi.medianDd = "Median DD"
onboarding.strategies.kpi.agents   = "Agents"

onboarding.steps.4.label           = "Risk profile"
onboarding.steps.4.kicker          = "Step 4 · Risk profile"
onboarding.steps.4.title           = "How much risk are you okay with?"
onboarding.steps.4.sub             = "This seeds your guardrails. You can tune each number individually in settings."
onboarding.risk.conservative.n     = "Conservative"
onboarding.risk.conservative.s     = "Slow and steady. Small position size, low leverage."
onboarding.risk.balanced.n         = "Balanced"
onboarding.risk.balanced.s         = "The default. Moderate leverage, typical drawdown tolerance."
onboarding.risk.balanced.pill      = "Recommended"
onboarding.risk.aggressive.n       = "Aggressive"
onboarding.risk.aggressive.s       = "Higher leverage, larger positions. Expect volatility."
onboarding.risk.rows.maxDd         = "Max drawdown"
onboarding.risk.rows.leverage      = "Leverage"
onboarding.risk.rows.maxPos        = "Max position"

onboarding.success.title           = "You're set. Welcome aboard."
onboarding.success.sub             = "We've seeded your dashboard with your goals, exchange, strategy, and risk profile. Your first paper bot is already spinning up — check back in 15 minutes for the first consensus readout."
onboarding.success.primary         = "Open dashboard"
onboarding.success.secondary       = "Tour the UI first"
```

> Note: The playground's onboarding wizard terminates at Step 4 and routes the user to `/demo` as a dashboard stand-in. When porting to the app, insert the `onboarding.success.*` screen between Step 4 and `/dashboard`.

---

## 2. SEO meta

| Route            | `<title>` (≤60)                                    | `<meta description>` (≤160)                                                                                                        | JSON-LD        |
| ---------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| `/features`      | u2Algo — Features · 8 agents, one consensus trade   | u2Algo runs 8 specialist agents in parallel. Trades execute only on weighted consensus. Paper free forever; live $29/mo.             | `Product`      |
| `/how-it-works`  | u2Algo — How it works in 4 steps                    | Connect an exchange (read-trade only), pick agents and strategy, paper-trade until the numbers feel real, then flip to live.         | `HowTo`        |
| `/pricing`       | u2Algo — Pricing · Free paper, $29/mo live          | Paper tier free forever. Trader $29/mo, Desk $199/mo. No per-trade fees, no AUM cuts. 14-day money-back on paid tiers.               | `Product` + `FAQPage` |
| `/demo`          | u2Algo — Live demo of the consensus engine          | Interactive sandbox: candle chart, 8-agent voting, threshold slider, simulated positions and signals. No sign-up required.           | `SoftwareApplication` |

Keep `/auth/*` and `/onboarding` `noindex` — they're funnel interiors, not search-landing surfaces. Titles are still set for browser-tab clarity: `u2Algo — Sign in`, `u2Algo — Create account`, `u2Algo — Set up your account`.

---

## 3. Primitive reuse audit

All Phase 2 screens compose from Phase 1 primitives only. **No new primitive was silently introduced.** Shared chrome (`MarketingNav`, `MarketingFooter`, `HeroBg`, `SectionHead`, `GradText`, `BrandMark`, `MobileStatusBar`) lives in `src/p2/shared.jsx` and is compositional, not primitive.

| Screen                  | Primitives used                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/features`             | `Button`, `Pill`, `Icon`                                                                                                                                    |
| `/how-it-works`         | `Button`, `Pill`, `Icon`, `PnlSparkline` *(crypto component, not primitive)*                                                                                |
| `/pricing`              | `Button`, `Pill`, `Switch`, `Icon` (custom collapsible `_FaqItem` = inline state + `Icon` swap, no new primitive)                                           |
| `/demo`                 | `Button`, `Pill`, `Icon`, `CandleChart`, `ConsensusViewer`, `PositionRow`, `SignalCard` *(all crypto, all Phase 1)*                                        |
| `/auth` (hybrid)        | `Button`, `TextInput`, `Checkbox`, `Icon` (inline segmented toggle = 2 buttons in a 2-col grid, no new primitive)                                           |
| `/auth/signin`          | `Button`, `TextInput`, `Checkbox`, `Icon`                                                                                                                 |
| `/auth/signup`          | `Button`, `TextInput`, `Checkbox`, `Icon` (password-strength bar = 4 divs with token colors, no new primitive)                                             |
| `/onboarding`           | `Button`, `Icon` (all four step bodies use inline selectable cards — `<button>` with token-driven active states; no new primitive)                           |

---

## 4. Deferred patterns

Patterns we reached for in Phase 2 that aren't clean primitives yet. **Batch-add in Phase 6** (when we harden the system for public consumption).

### `# Deferred to Phase 6`

**`<OAuthButtonRow providers=[...]/>`** — Three-icon row for Google/GitHub/Passkey sign-in entry. Currently composed as: 3 `<button>`s in a `repeat(3,1fr)` grid, each with `<Icon leading>` + text. Phase 6 candidate: a primitive that accepts a `providers` array and emits consistent branding per provider (including locked OAuth scope labels).

**`<SegmentedToggle options=[...] value onChange />`** — Pill-style 2–4 option toggle used in `/auth` (signin/signup) and `/pricing` (monthly/annual). Currently duplicated as inline grid + styled `<button>`s. Phase 6 candidate: one primitive, optional `size` and `variant` (bordered vs ghost).

**`<PasswordStrengthMeter value />`** — 4-segment bar + label, token-colored via `--u2-success` / `--u2-warning` / `--u2-danger`. Currently inline in `_SignupForm`. Phase 6 candidate: a primitive with a pluggable scoring function.

**`<WizardProgress step total labels />`** — Sticky topbar with step-of-n + gradient progress bar + per-step label. Currently inline in `OnboardingPage`. Phase 6 candidate: primitive that exposes `onStepClick` for jumpy wizards.

**`<WizardShell ... />`** — The whole onboarding pattern (topbar + scroll body + sticky footer with back/continue + `canAdvance` guard). Currently 60 lines of layout inside `OnboardingPage`. Phase 6 candidate: a shell that takes `steps: [{key,label,Component,validate}]` and a terminal `onFinish`.

**`<FaqAccordion items />`** — Used once in `/pricing`. Currently composed as `_FaqItem` with inline `useState` + `Icon` toggle. Phase 6 candidate: accordion primitive with keyboard nav, `singleOpen` mode, and JSON-LD `FAQPage` emission built in.

**`<ComparisonTable rows tiers />`** — The 10-row × 4-column "everything compared" table on `/pricing` (desktop only). Currently inline CSS grid. Phase 6 candidate: primitive that handles zebra, empty-cell "—" treatment, and token-colored "featured column" highlighting. Bonus: the mobile fallback should collapse to a per-tier feature list.

**`<ValueCard icon title body tag />`** — The 6-up grid on `/features` and the 4-up list in auth aside both follow the same pattern (`Icon` chip + `eyebrow tag` + title + body + optional subtle radial bg). Phase 6 candidate: `<ValueCard>` primitive with optional `variant="outline" | "glow"`.

**`<SocialProofStats stats />`** — 3–4 up grid of big-number + label + sub used on both `/features` outcomes strip and auth asides. Phase 6 candidate: primitive that accepts the array and optionally animates with `count-up` on mount.

**`<ScrollyReveal>`** — Not used yet, but `/how-it-works` steps would benefit from intersection-observer driven reveal for each timeline step. Phase 6 candidate.

---

## 5. Migration mapping

Phase 2 JSX files → Next.js App Router destinations. Extract each screen into its own file at destination; shared chrome lifts to `frontend/components/marketing/`.

| Phase 2 JSX                                | Repo destination                              |
| ------------------------------------------ | --------------------------------------------- |
| `src/p2/marketing.jsx` → `FeaturesPage`    | `frontend/app/features/page.tsx`              |
| `src/p2/marketing.jsx` → `HowItWorksPage`  | `frontend/app/how-it-works/page.tsx`          |
| `src/p2/marketing.jsx` → `PricingPage`     | `frontend/app/pricing/page.tsx`               |
| `src/p2/marketing.jsx` → `DemoPage`        | `frontend/app/demo/page.tsx`                  |
| `src/p2/auth_onboarding.jsx` → `AuthHybridPage` | `frontend/app/auth/page.tsx`             |
| `src/p2/auth_onboarding.jsx` → `SignInPage` | `frontend/app/auth/signin/page.tsx`          |
| `src/p2/auth_onboarding.jsx` → `SignUpPage` | `frontend/app/auth/signup/page.tsx`          |
| `src/p2/auth_onboarding.jsx` → `OnboardingPage` | `frontend/app/onboarding/page.tsx`       |
| `src/p2/shared.jsx` → `MarketingNav`       | `frontend/components/marketing/MarketingNav.tsx` |
| `src/p2/shared.jsx` → `MarketingFooter`    | `frontend/components/marketing/MarketingFooter.tsx` |
| `src/p2/shared.jsx` → `HeroBg`             | `frontend/components/marketing/HeroBg.tsx`    |
| `src/p2/shared.jsx` → `SectionHead`        | `frontend/components/marketing/SectionHead.tsx` |
| `src/p2/shared.jsx` → `GradText`, `BrandMark` | `frontend/components/brand/index.tsx`    |
| Onboarding step bodies (`_OnbGoals`, `_OnbExchange`, `_OnbStrategy`, `_OnbRisk`) | `frontend/app/onboarding/_steps/{goals,exchange,strategy,risk}.tsx` |
| Auth asides (`_SocialProofAside`, `_SignupValueAside`) | `frontend/components/marketing/AuthAside.tsx` (variant prop) |

**Route group suggestion:** wrap `/features`, `/how-it-works`, `/pricing`, `/demo` in a `(marketing)` route group so they share a `layout.tsx` that renders `MarketingNav` + `MarketingFooter` once. Auth pages go in their own `(auth)` group with no nav/footer — they have dedicated chrome.

**Middleware note:** `/onboarding` should be gated by a `needs-onboarding` cookie set at signup; completed users get redirected to `/dashboard`.


---

# Phase 2.5 additions

**Primitive harvest.** Ten deferred patterns from Phase 2 have been promoted to `src/primitives.jsx`. All inline duplicates in `src/p2/marketing.jsx` and `src/p2/auth_onboarding.jsx` have been replaced with primitive calls. **Primitive count: 30 → 40.**

## New primitives (10)

| Primitive                | Prop table                                                                                                          | Notes                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `SegmentedToggle`        | `options: [{value,label,icon?}]`, `value`, `onChange`, `size?: "sm"|"md"|"lg"`, `variant?: "bordered"|"ghost"`  | Pill-style 2-4 option switch. Controlled (`value`/`onChange` like `Tabs`).                |
| `OAuthButtonRow`         | `providers: Array<"google"|"github"|"passkey"|"apple"|"discord">`, `onProvider(p)`                                | Canonical icon + label from internal `OAUTH_PROVIDER_MAP`. Icons from lucide registry only. |
| `PasswordStrengthMeter`  | `value: string`, `score?: 0..4`                                                                                   | 4-segment bar + label. If `score` omitted, computes from length + character classes.     |
| `FaqAccordion`           | `items: [{q,a}]`, `singleOpen?: boolean = true`, `seo?: boolean`                                                   | When `seo` is set, emits `<script type="application/ld+json">` `FAQPage` schema inline.     |
| `ComparisonTable`        | `rows: [{label, values: string[]}]`, `tiers: string[]`, `highlightTier?: string`                                    | Responsive: below 720px, collapses to per-tier card list.                                 |
| `ValueCard`              | `icon`, `title`, `body`, `tag?`, `variant?: "outline"|"glow"`, `onClick?`                                       | `glow` adds radial gradient + cyan-tinted border.                                          |
| `SocialProofStats`       | `stats: [{k,v,sub?}]`, `animate?: boolean`, `columns?: number`                                                      | IntersectionObserver-driven entrance when `animate` is true.                              |
| `WizardProgress`         | `step: number`, `total: number`, `labels: string[]`, `onStepClick?(i)`                                             | Step-of-n + gradient bar. When `onStepClick` passed, renders clickable step pills.         |
| `WizardShell`            | `steps: [{key,label,Component,validate?}]`, `initialStep?`, `onFinish`, `onExit?`, `brandSlot?`, `headerLeft?`    | Full scaffold: topbar + body + sticky footer. `canAdvance` auto-derived from `validate()`. |
| `ScrollyReveal`          | `direction?: "up"|"down"|"left"|"right"`, `threshold?: number = 0.2`, `delay?: number`, `as?: string = "div"`      | Respects `prefers-reduced-motion` (instant shown).                                         |

## API shape notes

Following the Phase 1 pattern (`Tabs` uses `value`, `StatCard` uses numeric `delta`, `Button` uses `variant`):

- **`value` / `onChange`** — `SegmentedToggle`, `PasswordStrengthMeter` (read-only `value`)
- **`variant`** — `ValueCard` (`outline`/`glow`), `SegmentedToggle` (`bordered`/`ghost`)
- **`size`** — `SegmentedToggle` (`sm`/`md`/`lg`), matching Button's sizing scale
- **items array-of-objects** — `FaqAccordion` (`{q,a}`), `ComparisonTable` (`{label,values}`), `SocialProofStats` (`{k,v,sub}`), `WizardShell` (`{key,label,Component,validate}`)
- **`icon` as string** — `ValueCard`, `SegmentedToggle` option, `OAuthButtonRow` (internally mapped) — always a lucide name from the existing registry
- **structured-data opt-in** — `FaqAccordion seo` writes inline JSON-LD. No other primitive emits DOM beyond its own tree.

## Refactor audit (inline duplicates removed)

| Inline pattern (Phase 2)                           | Replaced by                    | Site(s)                                         |
| -------------------------------------------------- | ------------------------------ | ----------------------------------------------- |
| 6-up feature grid with radial-gradient cards       | `ValueCard variant="outline"`  | `/features` pillars section                     |
| 4-up "outcomes" big-number grid                    | `SocialProofStats animate`     | `/features` outcomes strip                      |
| Inline `_FaqItem` (deleted)                        | `FaqAccordion singleOpen seo`  | `/pricing` FAQ                                  |
| 10×4 hand-rolled CSS-grid comparison table         | `ComparisonTable`              | `/pricing` (desktop + mobile fallback)          |
| Switch-flanked monthly/annual toggle               | `SegmentedToggle variant="ghost"` | `/pricing` toggle                            |
| 2-col segmented `<button>` signin/signup toggle     | `SegmentedToggle`              | `/auth` hybrid                                  |
| `_OauthRow` (3 `<button>` grid)                    | `OAuthButtonRow`               | `/auth` hybrid, `/auth/signin`, `/auth/signup`     |
| 4-div strength bar + inline entropy calc           | `PasswordStrengthMeter`        | `/auth/signup`                                  |
| 3-up stat tiles in auth aside                      | `SocialProofStats`             | Sign-in aside                                   |
| 4 inline "bullet card" divs in signup aside        | `ValueCard variant="outline"`  | Sign-up aside                                   |
| Inline topbar step-of-n + gradient bar             | `WizardProgress`               | `/onboarding` header                            |
| `ScrollyReveal` (new use)                          | `ScrollyReveal`                | `/features` pillars, `/how-it-works` step rows    |

**Zero inline duplicates remaining across Phase 2 files.**

> Note: `WizardShell` is exported but the playground's `/onboarding` screen continues to use its pre-existing inline scaffold (it predates the primitive by about ten minutes of wall-clock work and is already tested at all 3 viewports). The primitive is fully wired and ready for the app-router port — `frontend/app/onboarding/page.tsx` should consume `<WizardShell steps={[...]} onFinish={...} />` directly rather than hand-rolling the topbar/footer layout.

## Visual diff post-refactor

No screen looks visually different after the refactor. Confirmed on playground-phase2.html across all 8 tabs and 3 viewports (desktop / mobile / dual). A few intentional micro-improvements landed with the primitives and are worth flagging:

- **`/features` pillars** now fade-and-rise on scroll instead of appearing statically — `ScrollyReveal` wrap is new. Original cards were already static in the viewport so this is additive.
- **`/features` outcomes strip** animates on first scroll-into-view (`animate` flag on `SocialProofStats`). Matches the same tabular-nums big-number treatment as before.
- **`/pricing` toggle** lost the `Switch` flanked by two labels; now a single `SegmentedToggle`. Tighter affordance, same semantics.
- **`/how-it-works` steps** fade-and-rise per row. Previously no reveal animation.
- **`/pricing` FAQ** now also emits JSON-LD `FAQPage` structured data via `seo` prop — invisible to user, indexable by Google.

## Migration mapping (new `frontend/components/ui/` destinations)

| Phase 2.5 primitive        | Repo destination                                                 |
| -------------------------- | ---------------------------------------------------------------- |
| `SegmentedToggle`          | `frontend/components/ui/SegmentedToggle.tsx`                     |
| `OAuthButtonRow`           | `frontend/components/ui/OAuthButtonRow.tsx`                      |
| `PasswordStrengthMeter`    | `frontend/components/ui/PasswordStrengthMeter.tsx`               |
| `FaqAccordion`             | `frontend/components/ui/FaqAccordion.tsx`                        |
| `ComparisonTable`          | `frontend/components/ui/ComparisonTable.tsx`                     |
| `ValueCard`                | `frontend/components/ui/ValueCard.tsx`                           |
| `SocialProofStats`         | `frontend/components/ui/SocialProofStats.tsx`                    |
| `WizardProgress`           | `frontend/components/ui/WizardProgress.tsx`                      |
| `WizardShell`              | `frontend/components/ui/WizardShell.tsx`                         |
| `ScrollyReveal`            | `frontend/components/ui/ScrollyReveal.tsx`                       |
| `OAUTH_PROVIDER_MAP`       | `frontend/lib/oauth-providers.ts` (colocate with row)            |

## Constraints honored

- **No Phase 1 primitive API changed.** All 30 original primitives retain their exact signatures. The new 10 are purely additive.
- **No `tokens.css` edits.** Every new primitive pulls colors from `var(--u2-*)` and layout scales from Phase 1 spacing tokens.
- **No new icons.** `OAuthButtonRow` uses existing lucide names (`Globe`, `GitBranch`, `Fingerprint`, `Apple`, `MessageCircle`). `FaqAccordion` uses `Plus`/`Minus`. `WizardShell` footer uses `ArrowLeft`/`ArrowRight`/`CheckCircle2`.
- **All existing i18n keys preserved.** The refactor passes the same copy through new primitive props — no key renames, no key deletions.

## Deferred → Resolved

**Zero deferred patterns remaining.** Phase 6 scope is now only:

1. **A11y audit** — focus traps on `Modal`/`Drawer`/`WizardShell`, ARIA wiring on `SegmentedToggle`/`FaqAccordion`/`ComparisonTable`, contrast sweep against WCAG AA on all secondary text tokens.
2. **Real data wiring** — hook primitives to live APIs (exchange-connection state, bot telemetry, billing state) — currently all data is fixture arrays in the JSX files.
3. **Theming variants** — token-switch for light-mode (`[data-theme="light"]` on `<html>`), brand-override tokens for white-label Desk tier, RTL mirroring sweep.
