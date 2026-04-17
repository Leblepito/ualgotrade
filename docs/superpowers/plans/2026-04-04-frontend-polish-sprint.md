# u2Algo Frontend Polish Sprint — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:executing-plans to implement. Steps use checkbox (`- [ ]`) syntax.

**Date:** 2026-04-04
**Goal:** Sıfır hata, tam i18n coverage, design token adoption, UX polish — frontend'i production-grade kaliteye taşı.
**Spec:** `docs/superpowers/specs/2026-03-25-full-site-redesign-design.md` (design system foundation)
**Depends on:** HomeClient.tsx temizliği ✅ (tamamlandı)
**Frontend root:** `frontend/`

---

## Analiz Özeti

### Mevcut Durum: 7.5/10
- ✅ Landing page excellent (16 component, i18n, responsive)
- ✅ 258 Jest test pass, 14 E2E spec, %76 coverage
- ✅ Design tokens tanımlı (`lib/design-tokens.ts` + `globals.css`)
- ✅ 6 dil, 1000+ translation key
- ❌ Dashboard/Bot/Admin sayfaları hardcoded İngilizce
- ❌ Design tokens tanımlı ama kullanılmıyor (140+ component bypass)
- ❌ API route'larda generic error, eksik timeout
- ❌ Loading skeleton yok, fallback UI eksik
- ❌ Mobile responsiveness gaps (tablo, form)

### Hedef: 9.5/10
Her sayfa: tam i18n + design token + loading state + error fallback + mobile responsive

---

## Chunk 1: i18n Coverage Tamamlama (KRİTİK — %60 → %95)

> Hardcoded İngilizce text kaldırılması. 6 dil kullanıcı tabanının %83'ünü etkiler.

### Task 1.1: Dashboard i18n

**Files:**
- Modify: `frontend/app/(platform)/dashboard/DashboardClient.tsx`
- Modify: `frontend/lib/i18n/locales/en.ts`
- Modify: `frontend/lib/i18n/locales/tr.ts`
- Modify: `frontend/lib/i18n/locales/ru.ts`
- Modify: `frontend/lib/i18n/locales/th.ts`
- Modify: `frontend/lib/i18n/locales/ar.ts`
- Modify: `frontend/lib/i18n/locales/zh.ts`

- [ ] **Step 1:** Read `DashboardClient.tsx` — tüm hardcoded string'leri listele
- [ ] **Step 2:** Translation key'leri belirle:
  ```
  dashboard.greeting.morning → "Good morning" / "Günaydın" / ...
  dashboard.greeting.afternoon → "Good afternoon" / "İyi öğleden sonra" / ...
  dashboard.greeting.evening → "Good evening" / "İyi akşamlar" / ...
  dashboard.kpi.totalPnl → "Total PnL"
  dashboard.kpi.activeBots → "Active Bots"
  dashboard.kpi.winRate → "Win Rate"
  dashboard.kpi.openPositions → "Open Positions"
  dashboard.recentTrades → "Recent Trades"
  dashboard.noTrades → "No trades yet"
  dashboard.quickActions → "Quick Actions"
  ```
- [ ] **Step 3:** 6 locale dosyasına key'leri ekle (her dil native speaker kalitesinde)
- [ ] **Step 4:** `DashboardClient.tsx`'e `useI18n()` import et, tüm hardcoded string'leri `t("key")` ile değiştir
- [ ] **Step 5:** Build check: `cd frontend && npx next build 2>&1 | head -30` — sıfır hata

### Task 1.2: Bot Page i18n

**Files:**
- Modify: `frontend/app/(platform)/bot/BotPageClient.tsx`
- Modify: 6 locale dosyası

- [ ] **Step 1:** Read `BotPageClient.tsx` — hardcoded string'leri listele:
  ```
  bot.loading → "Loading AI bots..."
  bot.empty.title → "No AI bots deployed yet"
  bot.empty.subtitle → "Deploy Your First Strategy"
  bot.emergency.stop → "Emergency Stop"
  bot.emergency.confirm → "Click Again to Confirm"
  bot.status.running → "Running"
  bot.status.stopped → "Stopped"
  bot.status.error → "Error"
  bot.hedge.title → "Hedge Details"
  bot.tabs.overview → "Overview"
  bot.tabs.trades → "Trades"
  bot.tabs.settings → "Settings"
  ```
- [ ] **Step 2:** 6 locale dosyasına key'leri ekle
- [ ] **Step 3:** `BotPageClient.tsx`'i `t()` ile güncelle
- [ ] **Step 4:** Build check

### Task 1.3: Admin Pages i18n

**Files:**
- Modify: `frontend/app/(platform)/admin/AdminDashboardClient.tsx`
- Modify: `frontend/app/(platform)/admin/users/page.tsx`
- Modify: `frontend/app/(platform)/admin/bots/page.tsx`
- Modify: `frontend/app/(platform)/admin/payments/page.tsx`
- Modify: `frontend/app/(platform)/admin/audit/page.tsx`
- Modify: 6 locale dosyası

- [ ] **Step 1:** Tüm admin sayfalarını oku — hardcoded label'ları çıkar
- [ ] **Step 2:** `admin.*` namespace altında key'leri tanımla
- [ ] **Step 3:** Her sayfaya `useI18n()` ekle, hardcoded text'leri değiştir
- [ ] **Step 4:** Build check

### Task 1.4: Kalan Sayfalar i18n Taraması

**Files:**
- Check: `frontend/app/(platform)/indicators/IndicatorsClient.tsx`
- Check: `frontend/app/(platform)/analysis/AnalysisClient.tsx`
- Check: `frontend/app/(platform)/performance/PerformanceClient.tsx`
- Check: `frontend/app/(platform)/portfolio/PortfolioClient.tsx`
- Check: `frontend/app/(platform)/backtest/BacktestClient.tsx`

- [ ] **Step 1:** Her dosyayı oku, hardcoded string varsa listele
- [ ] **Step 2:** Eksik key'leri locale dosyalarına ekle
- [ ] **Step 3:** Güncelle + build check
- [ ] **Step 4:** Full i18n coverage raporu çıkar — hedef %95+

---

## Chunk 2: API Route Hardening

> Timeout düzeltmeleri + error context ekleme. Core feature'lar (backtest, scanner) timeout'tan kırılıyor.

### Task 2.1: Timeout Düzeltmeleri

**Files:**
- Modify: `frontend/app/api/strategies/route.ts`
- Modify: `frontend/app/api/smc-scanner/route.ts`
- Modify: `frontend/app/api/bot/route.ts`
- Modify: `frontend/app/api/chat/route.ts`

- [ ] **Step 1:** Read each route, document current timeout values
- [ ] **Step 2:** Update timeouts per operation type:
  ```typescript
  // Quick lookups: 10s (default)
  signal: AbortSignal.timeout(10_000)
  
  // Strategy generation / backtest: 120s
  signal: AbortSignal.timeout(120_000)
  
  // SMC scanner: 60s
  signal: AbortSignal.timeout(60_000)
  
  // Chat streaming: 90s
  signal: AbortSignal.timeout(90_000)
  ```
- [ ] **Step 3:** Build check

### Task 2.2: Error Context Enhancement

**Files:**
- Modify: `frontend/app/api/bot/route.ts`
- Modify: `frontend/app/api/smc-scanner/route.ts`
- Modify: `frontend/app/api/chat/route.ts`
- Modify: `frontend/app/api/[...proxy]/route.ts`

- [ ] **Step 1:** Read each route's catch block
- [ ] **Step 2:** Replace generic errors with context-aware responses:
  ```typescript
  } catch (e: unknown) {
    const isTimeout = e instanceof DOMException && e.name === "TimeoutError";
    const isNetwork = e instanceof TypeError && e.message.includes("fetch");
    
    if (isTimeout) {
      return NextResponse.json(
        { error: "timeout", message: "İşlem zaman aşımına uğradı. Tekrar deneyin.", code: "TIMEOUT" },
        { status: 504 }
      );
    }
    if (isNetwork) {
      return NextResponse.json(
        { error: "unreachable", message: "Servis şu anda erişilemiyor.", code: "SERVICE_DOWN" },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "unknown", message: "Beklenmeyen hata.", code: "INTERNAL", details: String(e) },
      { status: 500 }
    );
  }
  ```
- [ ] **Step 3:** Build check
- [ ] **Step 4:** Test: `curl http://localhost:3000/api/bot?action=status` — structured error dönmeli

---

## Chunk 3: Design Token Adoption (Phase 1 — High-Traffic Pages)

> 140+ component'te hardcoded hex color var. Phase 1: en çok kullanılan 6 sayfa.

### Task 3.1: Design Token Utility Import Pattern

**Files:**
- Read: `frontend/lib/design-tokens.ts`

- [ ] **Step 1:** Read `design-tokens.ts` — mevcut `tw.*` utility'lerini document et
- [ ] **Step 2:** Kullanım pattern'i belirle:
  ```typescript
  // Option A: tw utilities (zaten tanımlı)
  import { tw } from "@/lib/design-tokens";
  className={tw.card}  // "bg-white/[0.03] border border-white/[0.06] rounded-xl"
  
  // Option B: CSS custom properties (globals.css'te tanımlı)
  className="bg-[var(--u2-trade-surface)]"
  ```
- [ ] **Step 3:** Hangi pattern daha uygun karar ver (tw vs CSS vars vs hybrid)

### Task 3.2: Dashboard Token Migration

**Files:**
- Modify: `frontend/app/(platform)/dashboard/DashboardClient.tsx`
- Modify: Dashboard widget components in `frontend/components/dashboard/`

- [ ] **Step 1:** Read dashboard — hardcoded color hex'leri listele
- [ ] **Step 2:** Her `text-[#00f0ff]` → `text-[var(--u2-hero-accent)]` veya `tw.accentText`
- [ ] **Step 3:** Her `bg-white/[0.03]` kart → `tw.card` import
- [ ] **Step 4:** Build + visual check

### Task 3.3: Bot Page Token Migration

**Files:**
- Modify: `frontend/app/(platform)/bot/BotPageClient.tsx`
- Modify: `frontend/components/trading/BotStatusCard.tsx`

- [ ] **Step 1-4:** Aynı pattern — hex → token migration

### Task 3.4: Signals Page Token Migration

**Files:**
- Modify: `frontend/app/(platform)/signals/SignalsClient.tsx`
- Modify: `frontend/components/trading/SignalCard.tsx`

- [ ] **Step 1-4:** Aynı pattern

---

## Chunk 4: Loading & Error States

> Boş sayfa → skeleton → content geçişi. Kullanıcı perceived performance iyileştirmesi.

### Task 4.1: Reusable Skeleton Components

**Files:**
- Create: `frontend/components/ui/Skeleton.tsx` (eğer yoksa)
- Create: `frontend/components/ui/ErrorFallback.tsx`
- Create: `frontend/components/ui/RetryButton.tsx`

- [ ] **Step 1:** Check if skeleton component exists: `frontend/components/ui/`
- [ ] **Step 2:** Create minimal skeleton:
  ```tsx
  // Skeleton.tsx
  export function Skeleton({ className }: { className?: string }) {
    return <div className={cn("animate-pulse bg-white/[0.06] rounded-lg", className)} />;
  }
  
  // CardSkeleton — for dashboard/bot/signals cards
  export function CardSkeleton() {
    return (
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6 space-y-3">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }
  ```
- [ ] **Step 3:** Create ErrorFallback:
  ```tsx
  export function ErrorFallback({ message, onRetry }: { message: string; onRetry?: () => void }) {
    return (
      <div className="bg-white/[0.03] border border-red-500/20 rounded-xl p-6 text-center">
        <p className="text-red-400">{message}</p>
        {onRetry && <button onClick={onRetry} className={tw.ghostBtn}>Tekrar Dene</button>}
      </div>
    );
  }
  ```
- [ ] **Step 4:** Build check

### Task 4.2: Dashboard Loading States

**Files:**
- Modify: `frontend/app/(platform)/dashboard/DashboardClient.tsx`
- Modify: `frontend/components/dashboard/` widget components

- [ ] **Step 1:** Her widget'a loading prop veya Suspense boundary ekle
- [ ] **Step 2:** KPI kartları için `CardSkeleton` grid
- [ ] **Step 3:** Recent trades tablosu için table skeleton
- [ ] **Step 4:** Build + test

### Task 4.3: Bot Page Loading & Error States

**Files:**
- Modify: `frontend/app/(platform)/bot/BotPageClient.tsx`

- [ ] **Step 1:** "Loading AI bots..." → `CardSkeleton` grid (3 skeleton)
- [ ] **Step 2:** Fetch error → `ErrorFallback` with retry button
- [ ] **Step 3:** Build + test

### Task 4.4: Indicators & Performance Loading

**Files:**
- Modify: `frontend/app/(platform)/indicators/IndicatorsClient.tsx`
- Modify: `frontend/app/(platform)/performance/PerformanceClient.tsx`
- Modify: `frontend/app/(platform)/marketplace/MarketplaceClient.tsx`

- [ ] **Step 1:** Her sayfaya loading skeleton ekle
- [ ] **Step 2:** Build check

---

## Chunk 5: Mobile Responsiveness Fixes

> Tablo overflow, form input, gauge chart — mobil'de kırılan bileşenler.

### Task 5.1: Table Horizontal Scroll

**Files:**
- Modify: `frontend/components/landing/ComparisonTable.tsx`
- Modify: Tüm `<table>` içeren platform sayfaları

- [ ] **Step 1:** Grep tüm `<table` kullanımlarını bul
- [ ] **Step 2:** Her tablo wrapper'ına `overflow-x-auto` ekle:
  ```tsx
  <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
    <table className="min-w-[600px] w-full">...</table>
  </div>
  ```
- [ ] **Step 3:** ROICalculator mobile input — `text-base` (iOS zoom fix) + touch-friendly size
- [ ] **Step 4:** Test: Chrome DevTools → iPhone SE (320px), iPad (768px)

### Task 5.2: Gauge & Chart Mobile Fix

**Files:**
- Modify: `frontend/components/trading/DrawdownGauge.tsx`
- Modify: `frontend/components/trading/RiskGauge.tsx`

- [ ] **Step 1:** Read gauge components — check SVG viewBox responsive scaling
- [ ] **Step 2:** Ensure `max-w-[200px] mx-auto sm:max-w-none` pattern
- [ ] **Step 3:** Build + mobile test

---

## Chunk 6: Verification & Quality Gate

### Task 6.1: Full Build Verification

- [ ] **Step 1:** `cd frontend && npx next build 2>&1` — SIFIR HATA
- [ ] **Step 2:** `cd frontend && npm test -- --passWithNoTests` — tüm testler pass
- [ ] **Step 3:** `cd frontend && npx next lint` — sıfır warning (veya sadece pre-existing)

### Task 6.2: i18n Coverage Report

- [ ] **Step 1:** Grep `"[A-Z][a-z]+ [a-z]+"` pattern ile kalan hardcoded İngilizce text'leri bul
- [ ] **Step 2:** Her sayfa için coverage raporu:
  ```
  Landing:     ✅ 95%
  Auth:        ✅ 90%
  Dashboard:   ✅ 95%  (was 60%)
  Bot:         ✅ 95%  (was 30%)
  Admin:       ✅ 85%  (was 20%)
  Settings:    ✅ 85%
  Strategies:  ✅ 90%
  Others:      ✅ 85%
  TOTAL:       ✅ 90%+ (was ~65%)
  ```

### Task 6.3: Agent Review

- [ ] **Step 1:** `ui-reviewer` agent ile tüm değişiklikleri review et
- [ ] **Step 2:** `code-reviewer` agent ile kod kalitesi check
- [ ] **Step 3:** Bulunan issue'ları fix et
- [ ] **Step 4:** Final build check

---

## Execution Order

```
Chunk 1 (i18n) ──────────────────────────┐
                                          ├─→ Chunk 6 (Verification)
Chunk 2 (API Routes) ──────┐             │
                            ├─→ Chunk 4 ──┤
Chunk 3 (Design Tokens) ───┘   (Loading) │
                                          │
Chunk 5 (Mobile) ────────────────────────┘
```

- **Chunk 1 + 2 + 3 + 5 paralel çalışabilir** (bağımsız dosyalar)
- **Chunk 4** → Chunk 3'e bağımlı (token import pattern kararı)
- **Chunk 6** → Tümü tamamlandıktan sonra

## Tahmini Scope

| Chunk | Task Sayısı | Dosya Sayısı |
|-------|-------------|--------------|
| 1 - i18n | 4 task, 16 step | ~25 dosya |
| 2 - API | 2 task, 8 step | ~5 dosya |
| 3 - Tokens | 4 task, 16 step | ~10 dosya |
| 4 - Loading | 4 task, 12 step | ~8 dosya |
| 5 - Mobile | 2 task, 6 step | ~5 dosya |
| 6 - Verify | 3 task, 8 step | — |
| **TOPLAM** | **19 task, 66 step** | **~53 dosya** |
