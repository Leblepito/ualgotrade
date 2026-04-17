# u2Algo.com Full Site Redesign — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign all 26 u2Algo.com page groups with context-adaptive aesthetics — cinematic landing, data-dense trading, warm education — building on the existing shadcn/ui + Tailwind 4 design system.

**Architecture:** Each phase targets an independent page group. Phase 0 (shared foundation) must complete first. Phases 1-8 can run in parallel after Phase 0. Each page redesign modifies existing files in-place, preserving all functionality while upgrading visual design.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Framer Motion (new), Inter + Outfit + JetBrains Mono + Playfair Display fonts, D3 (swarm only)

**Spec:** `docs/superpowers/specs/2026-03-25-full-site-redesign-design.md`

**Frontend root:** `frontend/`

---

## Chunk 1: Phase 0 — Shared Foundation

Phase 0 establishes design tokens, installs dependencies, and creates shared utility components that all subsequent phases depend on. **Must complete before any other phase begins.**

### Task 0.1: Install Animation Library

**Files:**

- Modify: `frontend/package.json`

- [ ] **Step 1: Install framer-motion**

```bash
cd frontend && npm install motion@latest
```

> `motion` is the tree-shakeable v11+ package of Framer Motion (~15KB gzipped). Do NOT install `framer-motion` (legacy, larger bundle).

- [ ] **Step 2: Verify installation**

```bash
cd frontend && node -e "require('motion')" && echo "OK"
```

Expected: OK (no errors)

- [ ] **Step 3: Commit**

```bash
cd frontend && git add package.json package-lock.json
git commit -m "chore(frontend): install motion library for scroll animations"
```

### Task 0.2: Add Contextual Design Tokens to globals.css

**Files:**

- Modify: `frontend/app/globals.css`

- [ ] **Step 1: Read current globals.css to find insertion point**

Read `frontend/app/globals.css` and locate the end of the existing `--u2-*` custom property block inside the `:root` or `@theme` section.

- [ ] **Step 2: Add new contextual tokens after existing u2 tokens**

Add these CSS custom properties inside the existing dark theme block:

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

- [ ] **Step 3: Add shared animation utilities at end of globals.css**

```css
/* Scroll-triggered animation base */
.scroll-reveal {
  opacity: 0;
  transform: translateY(20px);
  transition: opacity 0.6s ease-out, transform 0.6s ease-out;
}
.scroll-reveal.visible {
  opacity: 1;
  transform: translateY(0);
}

/* Reduced motion override */
@media (prefers-reduced-motion: reduce) {
  .scroll-reveal,
  .scroll-reveal.visible {
    opacity: 1;
    transform: none;
    transition: none;
  }
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

/* Trading mono numbers utility */
.font-mono-nums {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}

/* Grid dot background for trading pages */
.trading-grid-bg {
  background-image: radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px);
  background-size: 24px 24px;
}
```

- [ ] **Step 4: Verify build**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

Expected: Build succeeds without errors.

- [ ] **Step 5: Commit**

```bash
cd frontend && git add app/globals.css
git commit -m "feat(design-system): add contextual tokens for landing, education, trading"
```

### Task 0.3: Create Shared Animation Components

**Files:**

- Create: `frontend/components/shared/ScrollReveal.tsx`
- Create: `frontend/components/shared/AnimatedCounter.tsx`
- Create: `frontend/components/shared/MeshGradient.tsx`

- [ ] **Step 1: Create ScrollReveal component**

```tsx
// frontend/components/shared/ScrollReveal.tsx
"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export function ScrollReveal({ children, className = "", delay = 0 }: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Check reduced motion preference
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("visible");
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => el.classList.add("visible"), delay);
          observer.unobserve(el);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div ref={ref} className={`scroll-reveal ${className}`}>
      {children}
    </div>
  );
}
```

- [ ] **Step 2: Create AnimatedCounter component**

```tsx
// frontend/components/shared/AnimatedCounter.tsx
"use client";

import { useEffect, useRef, useState } from "react";

interface AnimatedCounterProps {
  target: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

export function AnimatedCounter({
  target,
  duration = 2000,
  suffix = "",
  prefix = "",
  className = "",
}: AnimatedCounterProps) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const startTime = performance.now();

          const animate = (currentTime: number) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            setCount(Math.floor(eased * target));

            if (progress < 1) {
              requestAnimationFrame(animate);
            }
          };

          requestAnimationFrame(animate);
          observer.unobserve(el);
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [target, duration]);

  return (
    <span ref={ref} className={`font-mono-nums ${className}`}>
      {prefix}{count.toLocaleString()}{suffix}
    </span>
  );
}
```

- [ ] **Step 3: Create MeshGradient component**

```tsx
// frontend/components/shared/MeshGradient.tsx
"use client";

export function MeshGradient({ className = "" }: { className?: string }) {
  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse at 20% 50%, var(--u2-hero-glow) 0%, transparent 50%),
            radial-gradient(ellipse at 80% 20%, rgba(99, 102, 241, 0.1) 0%, transparent 50%),
            radial-gradient(ellipse at 50% 80%, rgba(139, 92, 246, 0.08) 0%, transparent 50%),
            linear-gradient(180deg, var(--u2-hero-gradient-start), var(--u2-hero-gradient-mid), var(--u2-hero-gradient-end))
          `,
        }}
      />
    </div>
  );
}
```

- [ ] **Step 4: Verify components compile**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep -E "ScrollReveal|AnimatedCounter|MeshGradient" || echo "No type errors"
```

Expected: No type errors

- [ ] **Step 5: Commit**

```bash
cd frontend && git add components/shared/
git commit -m "feat(ui): add ScrollReveal, AnimatedCounter, MeshGradient shared components"
```

### Task 0.4: Ensure Outfit Font is Available

**Files:**

- Modify: `frontend/app/layout.tsx`

- [ ] **Step 1: Read layout.tsx to check current font setup**

Read `frontend/app/layout.tsx` and verify Outfit font is configured. If it was removed per v2-phase2, re-add it from `next/font/google` with `display: 'swap'` and variable `--font-display`. Ensure Inter (sans) and JetBrains Mono (mono) are present.

- [ ] **Step 2: Add Outfit if missing**

If Outfit is not present in layout.tsx, add:

```tsx
import { Outfit } from "next/font/google";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});
```

Add `outfit.variable` to the `<body>` className alongside existing font variables.

- [ ] **Step 3: Verify build**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

- [ ] **Step 4: Commit**

```bash
git add frontend/app/layout.tsx
git commit -m "feat(fonts): restore Outfit display font for landing/education headings"
```

---

## Chunk 2: Phase 1 — Landing + Auth + Marketing

**Pages:** `/` (532 lines), `/auth/*` (31 lines), `/how-it-works` (691 lines), `/pricing` (480 lines)
**Aesthetic:** Cinematic, high-impact, scroll-triggered animations, mesh gradients
**Can run in parallel with:** Phases 2-8 (after Phase 0)

### Task 1.1: Redesign Landing Page Hero Section

**Files:**

- Modify: `frontend/app/page.tsx` (lines 1-150 approximately — hero section)
- Uses: `components/shared/MeshGradient.tsx`, `components/shared/AnimatedCounter.tsx`, `components/shared/ScrollReveal.tsx`

- [ ] **Step 1: Read current landing page**

Read `frontend/app/page.tsx` fully to understand existing structure, imports, and which sections exist.

- [ ] **Step 2: Redesign hero section**

Replace the hero section with:

- Full-viewport container with MeshGradient background
- Outfit font headline: "Prompt Yaz. Strateji Uret. Bot'a Donustur." using `font-display text-5xl md:text-7xl font-bold text-white`
- Subtitle in `text-slate-400 text-lg md:text-xl max-w-2xl`
- Two CTAs: primary gradient button `bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white px-8 py-4 rounded-xl font-semibold` and secondary ghost `border border-white/[0.12] text-white px-8 py-4 rounded-xl hover:bg-white/[0.05]`
- AnimatedCounter stats row: "12,450+ Backtest | 890+ Bot | 45+ Strateji"
- Floating particle dots via CSS `::before` pseudo-elements (no JS)

Key classes for hero container:

```tsx
<section className="relative min-h-screen flex items-center justify-center overflow-hidden">
  <MeshGradient />
  <div className="relative z-10 text-center px-4 max-w-5xl mx-auto">
    {/* Content */}
  </div>
</section>
```

- [ ] **Step 3: Verify page renders**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

- [ ] **Step 4: Commit**

```bash
git add frontend/app/page.tsx
git commit -m "feat(landing): redesign hero section with mesh gradient and animated counters"
```

### Task 1.2: Redesign Landing Page Scroll Sections

**Files:**

- Modify: `frontend/app/page.tsx` (remaining sections after hero)
- Modify: `frontend/components/landing/Testimonials.tsx`
- Modify: `frontend/components/landing/FAQ.tsx`
- Modify: `frontend/components/landing/NewsletterCapture.tsx`
- Modify: `frontend/components/landing/RiskDisclaimer.tsx`
- Modify: `frontend/components/landing/TrustStrip.tsx`

- [ ] **Step 1: Read all landing components**

Read each file in `frontend/components/landing/` to understand current implementations.

- [ ] **Step 2: Wrap all sections in ScrollReveal**

Each section below the hero gets wrapped in `<ScrollReveal delay={N}>` with staggered delays (0, 100, 200, etc.).

- [ ] **Step 3: Redesign "How It Works" section**

3-column grid with numbered steps. Each step card:

```tsx
<div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-8 text-center">
  <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff] flex items-center justify-center text-white font-bold text-lg mx-auto mb-4">
    {stepNumber}
  </div>
  <h3 className="font-display text-xl font-semibold text-white mb-2">{title}</h3>
  <p className="text-slate-400">{description}</p>
</div>
```

- [ ] **Step 4: Redesign "AI Power" section**

Split layout: left text block + right code preview with dark `bg-[#0a0a0f]` terminal-style box showing strategy generation code with syntax highlighting colors.

- [ ] **Step 5: Redesign Testimonials component**

Horizontal scrollable cards in `frontend/components/landing/Testimonials.tsx`:

```tsx
<div className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-hide">
  {testimonials.map((t) => (
    <div key={t.id} className="min-w-[320px] snap-center bg-white/[0.02] border border-white/[0.06] rounded-xl p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff]" />
        <div>
          <p className="text-white font-medium">{t.name}</p>
          <p className="text-slate-500 text-sm">{t.role}</p>
        </div>
      </div>
      <p className="text-slate-300 text-sm">{t.quote}</p>
      {t.pnl && (
        <div className="mt-4 text-[#00ff88] font-mono-nums text-sm">+{t.pnl}%</div>
      )}
    </div>
  ))}
</div>
```

- [ ] **Step 6: Redesign FAQ with Schema.org markup**

Update `frontend/components/landing/FAQ.tsx` with accordion pattern and JSON-LD:

```tsx
// Add to head of page via next/head or metadata
const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": faqItems.map(item => ({
    "@type": "Question",
    "name": item.question,
    "acceptedAnswer": { "@type": "Answer", "text": item.answer }
  }))
};
```

Accordion items: `bg-white/[0.02] border border-white/[0.06] rounded-xl` with expand/collapse.

- [ ] **Step 7: Redesign Newsletter + Risk Disclaimer**

Update both components with dark footer-adjacent styling. Newsletter: input + gradient button inline. Risk disclaimer: muted `text-slate-500 text-xs` with multi-language support.

- [ ] **Step 8: Verify full landing page build**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

- [ ] **Step 9: Commit**

```bash
git add frontend/app/page.tsx frontend/components/landing/
git commit -m "feat(landing): redesign scroll sections with animations, testimonials, FAQ schema"
```

### Task 1.3: Redesign Auth Pages

**Files:**

- Modify: `frontend/app/auth/page.tsx` (21 lines)
- Modify: `frontend/app/auth/signin/page.tsx` (5 lines)
- Modify: `frontend/app/auth/signup/page.tsx` (5 lines)

- [ ] **Step 1: Read all auth pages**

Read all three auth page files to understand current structure.

- [ ] **Step 2: Redesign auth layout**

The main `/auth/page.tsx` should implement the split layout:

```tsx
<div className="min-h-screen flex">
  {/* Left branding panel — hidden on mobile */}
  <div className="hidden lg:flex lg:w-1/2 relative items-center justify-center">
    <MeshGradient />
    <div className="relative z-10 text-center px-12">
      <h1 className="font-display text-5xl font-bold text-white mb-4">u2Algo</h1>
      <p className="text-slate-400 text-lg">AI-Powered Trading Platform</p>
    </div>
  </div>
  {/* Right form panel */}
  <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-background">
    <div className="w-full max-w-md">
      {/* Form content — signin or signup */}
    </div>
  </div>
</div>
```

- Form card: `bg-card border border-white/[0.06] rounded-xl p-8`
- Social login buttons with brand colors
- Password strength meter: 4-segment bar with green/yellow/red gradient
- Tab switch between signin/signup with slide animation

- [ ] **Step 3: Verify build**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

- [ ] **Step 4: Commit**

```bash
git add frontend/app/auth/
git commit -m "feat(auth): redesign with split layout, mesh gradient branding panel"
```

### Task 1.4: Redesign How It Works Page

**Files:**

- Modify: `frontend/app/how-it-works/page.tsx` (691 lines)

- [ ] **Step 1: Read current how-it-works page**

Read `frontend/app/how-it-works/page.tsx` fully.

- [ ] **Step 2: Redesign with cinematic palette**

Apply landing page cinematic palette. 4 vertical sections with numbered steps:

1. **Write a Prompt** — prompt input mockup with glow border
2. **AI Generates Strategy** — animated code block with typing effect
3. **Backtest & Optimize** — equity curve chart mockup
4. **Deploy Bot** — bot card with live status indicators

Each section: full-width with alternating layout (left-right, right-left). ScrollReveal on each. Final CTA: gradient button "Hemen Basla".

- [ ] **Step 3: Verify build**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

- [ ] **Step 4: Commit**

```bash
git add frontend/app/how-it-works/page.tsx
git commit -m "feat(how-it-works): redesign with cinematic scroll sections and pipeline visualization"
```

### Task 1.5: Redesign Pricing Page

**Files:**

- Modify: `frontend/app/pricing/page.tsx` (480 lines)

- [ ] **Step 1: Read current pricing page**

Read `frontend/app/pricing/page.tsx` fully.

- [ ] **Step 2: Redesign pricing cards**

3-tier cards layout. Center card (Pro) elevated with "Popular" badge:

```tsx
<div className={cn(
  "bg-white/[0.02] border rounded-xl p-8 flex flex-col",
  isPopular
    ? "border-[#00f0ff]/30 shadow-[0_0_30px_rgba(0,240,255,0.1)] scale-105 relative"
    : "border-white/[0.06]"
)}>
  {isPopular && (
    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white text-xs font-semibold px-4 py-1 rounded-full">
      Popular
    </span>
  )}
  {/* Price, features, CTA */}
</div>
```

- Monthly/Annual toggle with savings badge
- Feature comparison table below cards
- Trust badges row at bottom
- FAQ accordion (reuse FAQ component)

- [ ] **Step 3: Verify build**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

- [ ] **Step 4: Commit**

```bash
git add frontend/app/pricing/page.tsx
git commit -m "feat(pricing): redesign with 3-tier cards, popular highlight, feature comparison"
```

---

## Chunk 3: Phase 2 — Dashboard

**Pages:** `/dashboard` (19 lines — thin wrapper)
**Aesthetic:** Bloomberg-dense, widget-based, data-first
**Can run in parallel with:** Phases 1, 3-8 (after Phase 0)

### Task 2.1: Redesign Dashboard Top Bar

**Files:**

- Modify: `frontend/app/(platform)/dashboard/page.tsx`
- Modify: `frontend/components/dashboard/WidgetGrid.tsx` (if exists)

- [ ] **Step 1: Read dashboard page and all dashboard components**

```
frontend/app/(platform)/dashboard/page.tsx
frontend/components/dashboard/
```

Understand the current widget system, imports, data flow.

- [ ] **Step 2: Add account summary top bar**

Above the widget grid, add a compact top bar:

```tsx
<div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
  <div className="flex items-center gap-8">
    <div>
      <p className="text-slate-400 text-xs uppercase tracking-wider">Account Value</p>
      <p className="font-mono-nums text-2xl text-white font-semibold">$12,450.00</p>
    </div>
    <div>
      <p className="text-slate-400 text-xs uppercase tracking-wider">Daily PnL</p>
      <p className="font-mono-nums text-lg text-[#00ff88]">+$245.30 (+2.01%)</p>
    </div>
  </div>
  <div className="flex items-center gap-4">
    {/* Risk meter, quick actions */}
  </div>
</div>
```

- [ ] **Step 3: Apply trading grid background**

Add `trading-grid-bg` class to the dashboard container for subtle dot grid pattern.

- [ ] **Step 4: Verify build**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

- [ ] **Step 5: Commit**

```bash
git add frontend/app/\(platform\)/dashboard/ frontend/components/dashboard/
git commit -m "feat(dashboard): add account summary top bar with mono numbers and grid bg"
```

### Task 2.2: Redesign Dashboard Widget Cards

**Files:**

- Modify: `frontend/components/dashboard/WidgetWrapper.tsx`
- Modify: `frontend/components/dashboard/widgets/PnlSummary.tsx`
- Modify: `frontend/components/dashboard/widgets/ActiveBots.tsx`
- Modify: `frontend/components/dashboard/widgets/AiSignals.tsx`
- Modify: `frontend/components/dashboard/widgets/RiskMonitor.tsx`
- Modify: `frontend/components/dashboard/widgets/LiveTrades.tsx`
- Modify: `frontend/components/dashboard/widgets/PriceChart.tsx`

- [ ] **Step 1: Read all widget components**

Read each widget file to understand data flow and current rendering.

- [ ] **Step 2: Standardize widget card styling**

All widgets should use consistent card pattern:

```tsx
// WidgetWrapper.tsx pattern
<div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden h-full">
  <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
    <h3 className="text-sm font-medium text-slate-300">{title}</h3>
    {actions}
  </div>
  <div className="p-4">{children}</div>
</div>
```

- [ ] **Step 3: Style PnL Summary widget**

Sparkline chart + tabs (Daily/Weekly/Monthly). Large mono number for total PnL. Green/red color based on value.

- [ ] **Step 4: Style Active Bots widget**

Compact cards with status dot (green pulsing = running), bot name, PnL in mono.

- [ ] **Step 5: Style remaining widgets**

Apply same trading-dense aesthetic to AiSignals (feed with confidence badges), RiskMonitor (gauge), LiveTrades (compact table), PriceChart (mini chart).

- [ ] **Step 6: Verify build**

```bash
cd frontend && npx next build 2>&1 | tail -5
```

- [ ] **Step 7: Commit**

```bash
git add frontend/components/dashboard/
git commit -m "feat(dashboard): redesign all widgets with Bloomberg-dense trading aesthetic"
```

---

## Chunk 4: Phase 3 — Trading Core

**Pages:** `/bot` (15), `/signals` (601), `/analysis` (727), `/indicators` (19), `/performance` (397), `/portfolio` (102)
**Aesthetic:** Professional, data-dense, cyan accents, mono numbers
**Can run in parallel with:** Phases 1, 2, 4-8 (after Phase 0)

### Task 3.1: Redesign Bot Page

**Files:**

- Modify: `frontend/app/(platform)/bot/page.tsx`
- Read and modify all `frontend/components/bot-deploy/` and `frontend/components/BotCard.tsx`, `BotGrid.tsx`

- [ ] **Step 1: Read bot page and all bot components**
- [ ] **Step 2: Redesign bot cards with trading aesthetic**

Each bot card: `bg-white/[0.03] border border-white/[0.06] rounded-xl`. Status dot (pulsing green=running, static red=stopped). PnL in mono. Win rate badge. Position count. Exchange status badge.

- [ ] **Step 3: Add emergency stop button**

Always visible red button: `bg-[#ff3366]/10 border border-[#ff3366]/30 text-[#ff3366] hover:bg-[#ff3366]/20 rounded-xl`. Requires double-click pattern (first click shows confirmation overlay).

- [ ] **Step 4: Apply trading-grid-bg to container**
- [ ] **Step 5: Verify build and commit**

```bash
git commit -m "feat(bot): redesign with command center layout, emergency stop, status dots"
```

### Task 3.2: Redesign Signals Page

**Files:**

- Modify: `frontend/app/(platform)/signals/page.tsx` (601 lines)

- [ ] **Step 1: Read signals page**
- [ ] **Step 2: Redesign as vertical timeline feed**

Signal cards with color-coded left border (green=bullish, red=bearish, yellow=neutral). Each card shows: symbol badge, direction arrow, confidence %, timeframe, indicators used. Live pulsing dot badge at top.

- [ ] **Step 3: Add filter bar**

Horizontal filter bar: symbol dropdown, timeframe pills, confidence slider, strategy filter.

- [ ] **Step 4: Add expandable analysis breakdown**

Click to expand: full indicator analysis, chart snippet placeholder.

- [ ] **Step 5: Verify build and commit**

```bash
git commit -m "feat(signals): redesign as timeline feed with filters and expandable analysis"
```

### Task 3.3: Redesign Analysis Page

**Files:**

- Modify: `frontend/app/(platform)/analysis/page.tsx` (727 lines)
- Related chart components in `frontend/components/`

- [ ] **Step 1: Read analysis page and chart components**
- [ ] **Step 2: Maximize chart real estate**

Full-width chart area. Compact toolbar above chart. Collapsible side panel for indicators/watchlist. Bottom tabbed panel for trade history/order book/funding rates.

- [ ] **Step 3: Apply trading surface colors**

`bg-[var(--u2-trade-surface)]` for chart container. Subtle borders. Compact padding.

- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(analysis): redesign with maximized chart layout and compact controls"
```

### Task 3.4: Redesign Indicators Page

**Files:**

- Modify: `frontend/app/(platform)/indicators/page.tsx` (19 lines)
- Related scanner components

- [ ] **Step 1: Read indicators page and scanner components**
- [ ] **Step 2: Redesign as scanner table**

Multi-column table with symbol, RSI value/status, MACD status, BB %B, SMC level. Color-coded cells: green=bullish, red=bearish, muted=neutral. Expandable rows with formula + chart.

- [ ] **Step 3: Add filter/sort controls**
- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(indicators): redesign as color-coded scanner table with expandable rows"
```

### Task 3.5: Redesign Performance Page

**Files:**

- Modify: `frontend/app/(platform)/performance/page.tsx` (397 lines)

- [ ] **Step 1: Read performance page**
- [ ] **Step 2: Redesign with analytics dashboard layout**

Large equity curve area chart. Stats row with big mono numbers (PnL, win rate, Sharpe, max DD). Monthly heatmap calendar. Trade distribution histogram. Bot comparison table. Date range picker with presets.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(performance): redesign with equity curve, heatmap calendar, analytics layout"
```

### Task 3.6: Redesign Portfolio Page

**Files:**

- Modify: `frontend/app/(platform)/portfolio/page.tsx` (102 lines)

- [ ] **Step 1: Read portfolio page**
- [ ] **Step 2: Redesign with wealth management aesthetic**

Allocation donut chart. Position list with unrealized PnL in mono. Exposure bar chart. Risk metrics mini-section.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(portfolio): redesign with allocation chart and exposure visualization"
```

---

## Chunk 5: Phase 4 — Strategies & Backtest

**Pages:** `/strategies` (15), `/strategies/new` (15), `/strategies/[id]` (15), `/strategies/[id]/deploy` (14), `/backtest` (15)
**Aesthetic:** Creative workspace + code editor + scientific results
**Can run in parallel with:** Phases 1-3, 5-8 (after Phase 0)

### Task 4.1: Redesign Strategies Library

**Files:**

- Modify: `frontend/app/(platform)/strategies/page.tsx`
- Related strategy components in `frontend/components/strategy/`

- [ ] **Step 1: Read strategies page and strategy components**
- [ ] **Step 2: Redesign as card grid**

Strategy cards with name, type badge (color-coded: trend-following=blue, mean-reversion=purple, scalping=cyan), backtest mini-chart sparkline, date created.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(strategies): redesign library with type badges and mini-charts"
```

### Task 4.2: Redesign Strategy Builder

**Files:**

- Modify: `frontend/app/(platform)/strategies/new/page.tsx`
- Related: `frontend/components/strategy/StrategyChat.tsx`, `StrategyCodePreview.tsx`

- [ ] **Step 1: Read strategy builder page and components**
- [ ] **Step 2: Redesign as split workspace**

Left panel: chat interface with prompt input and AI suggestion chips. Right panel: code preview with syntax highlighting. Bottom: parameter editor with sliders. Gradient accent on AI response bubbles.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(strategy-builder): redesign as split workspace with AI chat and code preview"
```

### Task 4.3: Redesign Strategy Detail + Deploy

**Files:**

- Modify: `frontend/app/(platform)/strategies/[id]/page.tsx`
- Modify: `frontend/app/(platform)/strategies/[id]/deploy/page.tsx`

- [ ] **Step 1: Read both pages**
- [ ] **Step 2: Strategy detail — full code view, backtest history, deploy button**
- [ ] **Step 3: Deploy page — step-by-step wizard (Exchange → Risk → Review → Deploy)**
- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(strategy-detail): redesign with code view and deploy wizard"
```

### Task 4.4: Redesign Backtest Page

**Files:**

- Modify: `frontend/app/(platform)/backtest/page.tsx`
- Related: `frontend/components/BacktestResults.tsx`, `BacktestSettings.tsx`

- [ ] **Step 1: Read backtest page and components**
- [ ] **Step 2: Redesign as split view**

Left: config form (strategy picker, date range, parameters). Right: results dashboard (equity curve, drawdown chart, stats grid in mono, trade log table). Progress bar during execution.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(backtest): redesign with split view, equity curve, and stats grid"
```

---

## Chunk 6: Phase 5 — Education Hub

**Pages:** `/education` (835), `/education/academy/*` (5 pages), `/education/games/*` (7 pages), `/education/school` (1275), `/education/kids` (451), `/education/arena/*` (2 pages), `/education/wallet` (52)
**Aesthetic:** Warm, approachable, gamified — `--u2-edu-*` tokens
**Can run in parallel with:** Phases 1-4, 6-8 (after Phase 0)

### Task 5.1: Redesign Education Hub Landing

**Files:**

- Modify: `frontend/app/education/page.tsx` (835 lines)

- [ ] **Step 1: Read education page**
- [ ] **Step 2: Redesign with warm palette**

Hero with purple→amber gradient shift. Track cards (Academy, Games, Arena, School) each with distinct icon and `--u2-edu-*` color accents. Daily challenge widget with countdown. Progress bar with XP/level. U2Coin balance badge. `bg-card` surfaces with `border-white/[0.08]`.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(education): redesign hub with warm palette, track cards, gamification"
```

### Task 5.2: Redesign Academy Pages

**Files:**

- Modify: `frontend/app/education/academy/page.tsx` (54 lines)
- Modify: `frontend/app/education/academy/probability/page.tsx` (100 lines)
- Modify: `frontend/app/education/academy/risk-reward/page.tsx` (101 lines)
- Modify: `frontend/app/education/academy/volatility/page.tsx` (101 lines)
- Modify: `frontend/app/education/academy/correlation-matrix/page.tsx` (102 lines)
- Modify: `frontend/app/education/academy/portfolio/page.tsx` (102 lines)

- [ ] **Step 1: Read all academy pages**
- [ ] **Step 2: Redesign academy home with lesson cards**

Cards with progress indicator, difficulty badge, u2coin reward. `bg-card` with warm accents.

- [ ] **Step 3: Style interactive tools with education palette**

All simulators/calculators: clean card containers, clear labels, `--u2-edu-accent` for interactive elements, visual feedback on interaction.

- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(academy): redesign with lesson cards and warm interactive tool styling"
```

### Task 5.3: Redesign Games Hub

**Files:**

- Modify: `frontend/app/education/games/page.tsx` (1300 lines)
- Modify each game page (6 games)

- [ ] **Step 1: Read games hub page**
- [ ] **Step 2: Redesign games grid**

Game cards with thumbnails, difficulty stars, high score, unique color accent per game. Leaderboard sidebar. Pulse animation on start button. Achievement badges.

- [ ] **Step 3: Apply education palette to individual game pages**

Each game page gets `--u2-edu-*` surface colors. Keep game logic unchanged — only style containers and chrome.

- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(games): redesign hub grid with unique game accents and leaderboard"
```

### Task 5.4: Redesign Arena Pages

**Files:**

- Modify: `frontend/app/education/arena/page.tsx` (118 lines)
- Modify: `frontend/app/education/arena/history/page.tsx` (86 lines)
- Related arena components

- [ ] **Step 1: Read arena pages and components**
- [ ] **Step 2: Redesign with sports-betting energy**

Active prediction cards with countdown timer (`role="timer"` + `aria-live="polite"`), direction badges, odds. Bet slip slide-in. Leaderboard with animated rank changes. History with win/loss record.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(arena): redesign with live predictions, countdown timers, leaderboard"
```

### Task 5.5: Redesign Wallet, School, Kids Pages

**Files:**

- Modify: `frontend/app/education/wallet/page.tsx` (52 lines)
- Modify: `frontend/app/education/school/page.tsx` (1275 lines)
- Modify: `frontend/app/education/kids/page.tsx` (451 lines)

- [ ] **Step 1: Read all three pages**
- [ ] **Step 2: Wallet — fintech clean layout**

Large animated balance, transaction history, XP converter slider, earning opportunity cards. All with `--u2-edu-*` palette.

- [ ] **Step 3: School — curriculum layout**

Lesson tracks with progress bars, chapter navigation. Warm palette.

- [ ] **Step 4: Kids — age-appropriate, simplified**

Larger text, more colorful, bigger touch targets, simpler navigation. Prominent gamification.

- [ ] **Step 5: Verify build and commit**

```bash
git commit -m "feat(education): redesign wallet, school, kids pages with warm palette"
```

---

## Chunk 7: Phase 6 — Marketplace + Pricing (already done in Phase 1)

**Pages:** `/marketplace` (486), `/marketplace/[slug]` (442), `/marketplace/publish` (275)
**Aesthetic:** App store grid
**Note:** Pricing page redesigned in Phase 1 (Task 1.5). This phase covers marketplace only.

### Task 6.1: Redesign Marketplace List Page

**Files:**

- Modify: `frontend/app/(platform)/marketplace/page.tsx` (486 lines)

- [ ] **Step 1: Read marketplace page**
- [ ] **Step 2: Redesign as app store grid**

Strategy cards: rating stars, price/free badge, backtest mini-chart sparkline, author avatar, verified badge. Filter sidebar: type, price range, rating, performance metrics. Featured strategies carousel at top.

Card pattern: `bg-white/[0.03] border border-white/[0.06] rounded-xl hover:border-[#00f0ff]/20`

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(marketplace): redesign list with app store grid, filters, featured carousel"
```

### Task 6.2: Redesign Marketplace Detail + Publish

**Files:**

- Modify: `frontend/app/(platform)/marketplace/[slug]/page.tsx` (442 lines)
- Modify: `frontend/app/(platform)/marketplace/publish/page.tsx` (275 lines)

- [ ] **Step 1: Read both pages**
- [ ] **Step 2: Detail page — full strategy info, reviews, backtest results, buy/deploy button**
- [ ] **Step 3: Publish page — form with live preview, pricing options**
- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(marketplace): redesign detail and publish pages"
```

---

## Chunk 8: Phase 7 — Admin + Settings

**Pages:** `/admin` (416), `/admin/users` (466), `/admin/bots` (369), `/admin/agents` (11), `/admin/payments` (255), `/admin/audit` (292), `/admin/marketing` (7), `/settings` (768), `/settings/notifications` (382)
**Aesthetic:** Minimal, utility-first, data-table heavy, indigo `--primary` accents

### Task 7.1: Redesign Admin Dashboard + Layout

**Files:**

- Modify: `frontend/app/(platform)/admin/page.tsx` (416 lines)
- Modify: `frontend/app/(platform)/admin/layout.tsx`

- [ ] **Step 1: Read admin dashboard and layout**
- [ ] **Step 2: Add collapsible sidebar navigation**

Icon + text sidebar with links to all admin sub-pages. Collapsible on mobile. `bg-card` surface.

- [ ] **Step 3: Redesign admin dashboard**

Key metrics cards (users, bots, revenue, errors) at top. Recent activity feed below. Clean `bg-card border border-white/[0.06]` cards.

- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(admin): redesign dashboard with sidebar nav and metrics cards"
```

### Task 7.2: Redesign Admin Data Tables

**Files:**

- Modify: `frontend/app/(platform)/admin/users/page.tsx` (466 lines)
- Modify: `frontend/app/(platform)/admin/bots/page.tsx` (369 lines)
- Modify: `frontend/app/(platform)/admin/payments/page.tsx` (255 lines)
- Modify: `frontend/app/(platform)/admin/audit/page.tsx` (292 lines)
- Modify: `frontend/app/(platform)/admin/agents/page.tsx` (11 lines)
- Modify: `frontend/app/(platform)/admin/marketing/page.tsx` (7 lines)

- [ ] **Step 1: Read all admin sub-pages**
- [ ] **Step 2: Standardize table styling across all admin pages**

Consistent table pattern: sortable headers, hover rows, pagination, filter bar. Batch action toolbar. Status badges standardized (green=active, red=inactive, yellow=pending). `bg-card` surface.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(admin): standardize data tables with sort, filter, batch actions"
```

### Task 7.3: Redesign Settings Pages

**Files:**

- Modify: `frontend/app/(platform)/settings/page.tsx` (768 lines)
- Modify: `frontend/app/(platform)/settings/notifications/page.tsx` (382 lines)

- [ ] **Step 1: Read settings pages**
- [ ] **Step 2: Redesign with tabbed form layout**

Tabs: Account, Notifications, API Keys, Security. Clean form groups with labels and descriptions. 2FA setup section. API key management table. Notification toggle grid. Password change with strength meter.

- [ ] **Step 3: Verify build and commit**

```bash
git commit -m "feat(settings): redesign with tabbed layout, 2FA setup, API key management"
```

---

## Chunk 9: Phase 8 — Blog + Swarm + Utility Pages

**Pages:** `/blog` (348), `/blog/[slug]` (379), `/swarm` (12), `/privacy-policy` (59), `/terms-of-service` (59), `/status` (127)

### Task 8.1: Redesign Blog Pages

**Files:**

- Modify: `frontend/app/blog/page.tsx` (348 lines)
- Modify: `frontend/app/blog/[slug]/page.tsx` (379 lines)

- [ ] **Step 1: Read blog pages**
- [ ] **Step 2: Add Playfair Display font**

In blog pages only, import Playfair Display via `next/font/google` with `display: 'swap'`. Use for article headings only.

- [ ] **Step 3: Redesign blog list**

Card grid: featured image, title (Playfair Display), excerpt, date, reading time badge. `bg-white/[0.02] border border-white/[0.06] rounded-xl`.

- [ ] **Step 4: Redesign blog article**

Centered max-width content (~680px). Playfair Display headings. Share buttons. Author card. Related articles at bottom. Table of contents sidebar (desktop only). Code blocks with syntax highlighting.

- [ ] **Step 5: Verify build and commit**

```bash
git commit -m "feat(blog): redesign with Playfair Display headings and editorial layout"
```

### Task 8.2: Redesign Swarm Page

**Files:**

- Modify: `frontend/app/(platform)/swarm/page.tsx` (12 lines)
- Related swarm components

- [ ] **Step 1: Read swarm page and components**
- [ ] **Step 2: Install D3 force module (lazy-loaded)**

```bash
cd frontend && npm install d3-force d3-selection @types/d3-force @types/d3-selection
```

- [ ] **Step 3: Redesign with network visualization**

D3 force-directed graph for agent topology. Agent cards with status, task, confidence. Consensus viewer bar chart. Activity feed. Glow effects on active agents. Lazy-load D3 with `dynamic(() => import(...), { ssr: false })`.

- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(swarm): redesign with D3 force-directed network and agent cards"
```

### Task 8.3: Redesign Utility Pages

**Files:**

- Modify: `frontend/app/privacy-policy/page.tsx` (59 lines)
- Modify: `frontend/app/terms-of-service/page.tsx` (59 lines)
- Modify: `frontend/app/status/page.tsx` (127 lines)

- [ ] **Step 1: Read all utility pages**
- [ ] **Step 2: Legal pages — centered prose with TOC**

Max-width content, sidebar table of contents, last-updated date. Minimal `bg-background` styling.

- [ ] **Step 3: Status page — service status cards**

Service cards (frontend, backend, ai-engine, database) with green/yellow/red status indicators. Uptime percentage. Incident history timeline.

- [ ] **Step 4: Verify build and commit**

```bash
git commit -m "feat(utility): redesign legal pages with TOC and status page with service cards"
```

---

## Final: Full Build Verification

After all phases complete:

- [ ] **Step 1: Full build test**

```bash
cd frontend && npx next build
```

- [ ] **Step 2: Lighthouse audit on key pages**

Run Lighthouse on: `/`, `/dashboard`, `/education`, `/bot`, `/blog`
Targets: Performance 90+, Accessibility 95+, SEO 95+

- [ ] **Step 3: Mobile responsiveness check**

Verify all pages at 375px, 768px, 1280px widths.

- [ ] **Step 4: Reduced motion check**

Enable `prefers-reduced-motion: reduce` in browser and verify no animations play.

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "feat(redesign): complete u2Algo.com full site redesign — 26 page groups"
```
