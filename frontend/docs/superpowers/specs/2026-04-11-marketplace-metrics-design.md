# Marketplace Success Rate & Risk Score — Design Spec

**Date:** 2026-04-11
**Author:** Claude (CTO/Architect)
**Source:** Gemini CMO competitor analysis (Bybit/Pionex gap)
**Sprint:** S01
**Status:** Review v2 (5 issues fixed from spec-reviewer)

---

## Problem

Users browsing the u2Algo Marketplace cannot quickly assess strategy/bot quality from listing cards. They must navigate to detail pages to find performance data. Competitors (Bybit, Pionex) show standardized success metrics at the card level.

## Solution

Add two standardized metrics visible at both card and detail level:

1. **Success Rate** — derived from `winRate` (already exists in performance data)
2. **Risk Score** — composite 1-10 score derived from drawdown, Sharpe ratio, and win rate

## Approach: Frontend-First with Minimal Backend

- **Detail page:** Compute `successRate` and `riskScore` from existing performance endpoint data — no backend change
- **Card level:** Backend listing endpoint adds 2 nullable fields (`winRate`, `riskScore`) to `MarketplaceItem` response — minimal .NET change

## Architecture

### Data Flow

```
Backend (listing endpoint)
  → MarketplaceItem { ..., winRate?: number, riskScore?: number }
  → Frontend card renders metrics

Backend (performance endpoint, existing)
  → { winRate, worstDrawdown, sharpeRatio, profitFactor, ... }
  → Frontend detail page computes full Performance Summary
```

### Data Unit Conventions (FIX #2, #3)

**CRITICAL:** Backend returns mixed units. The metrics utility MUST normalize before calculation:

| Field | Source: livePerformance | Source: backtests | Normalized (for formula) |
|-------|------------------------|-------------------|-------------------------|
| `winRate` | 0-100 (e.g., `73.2`) | 0-1 decimal (e.g., `0.732`) | **0-100** |
| `worstDrawdown` | 0-1 decimal (e.g., `0.083` = 8.3%) | 0-1 decimal | **0-100 (percentage)** |
| `sharpeRatio` | number (e.g., `2.41`) | number | **as-is** |

Card-level `winRate` from backend listing endpoint: **0-100 scale** (same as livePerformance).

### Risk Score Formula

```typescript
/**
 * Normalize drawdown to 0-100 percentage.
 * Backend may return decimal (0.083) or percentage (8.3).
 * If value < 1, assume decimal and multiply by 100.
 */
function normalizeDrawdown(dd: number): number {
  return dd < 1 ? dd * 100 : dd;
}

/**
 * Normalize winRate to 0-100 scale.
 * If value <= 1, assume 0-1 decimal and multiply by 100.
 */
function normalizeWinRate(wr: number): number {
  return wr <= 1 ? wr * 100 : wr;
}

function calculateRiskScore(perf: {
  worstDrawdown?: number | null;
  sharpeRatio?: number | null;
  winRate?: number | null;
}): number | null {
  // If ALL inputs are null, return null (no data to score)
  if (perf.worstDrawdown == null && perf.sharpeRatio == null && perf.winRate == null) {
    return null;
  }

  const dd = normalizeDrawdown(perf.worstDrawdown ?? 0);  // 0-100%
  const wr = normalizeWinRate(perf.winRate ?? 50);          // 0-100%

  const drawdownScore = Math.min(10, dd / 5);               // 50% DD = 10
  const sharpeInverse = Math.max(0, 10 - (perf.sharpeRatio ?? 0) * 3); // Sharpe 3+ = 0
  const winRateInverse = Math.max(0, 10 - (wr / 10));       // 100% WR = 0

  const score = drawdownScore * 0.5 + sharpeInverse * 0.3 + winRateInverse * 0.2;
  return Math.round(Math.min(10, Math.max(1, score)));
}
```

**Weight rationale:**
- Drawdown 50%: Most direct measure of capital risk
- Sharpe inverse 30%: Risk-adjusted return quality
- Win rate inverse 20%: Consistency signal (lower weight because high win rate alone doesn't mean low risk)

### Risk Levels

| Score | Level | Color | Description |
| ----- | ------ | ----------- | -------------------------- |
| 1-3   | Low    | `#00ff88`   | Conservative, low drawdown |
| 4-6   | Medium | `#ffaa00`   | Balanced risk/reward       |
| 7-10  | High   | `#ff3366`   | Aggressive, high volatility |

## Critical Implementation Note (FIX #1)

**`MarketplaceClient.tsx` defines its own local `MarketplaceItem` interface (lines 17-34) that does NOT import from `types/marketplace.ts`.** The implementation MUST:

1. Remove the local `MarketplaceItem` interface from `MarketplaceClient.tsx`
2. Import `MarketplaceItem` from `@/types/marketplace`
3. Add `winRate?` and `riskScore?` to the shared type in `types/marketplace.ts`
4. Verify all existing field usage still compiles after the switch

This is a prerequisite before any UI changes.

## UI Design

### Card Level (MarketplaceClient.tsx)

Below existing metrics row (Users, Features), add:

```
[🎯 73% Success] [🛡️ Risk: ■■■□□□□□□□ 3/10 Low]
```

- Success Rate: `bg-[#00ff88]/10 text-[#00ff88] rounded-lg px-2 py-0.5 text-xs`
- Risk Score: 10-segment mini bar, colors from design tokens (`#00ff88`, `#ffaa00`, `#ff3366`)
- Null handling: Show "N/A" in `text-slate-600` when data unavailable
- Both wrapped in `flex items-center gap-2`

### Card Sort Options (new)

Add to existing sort dropdown:
- **"Best Performance"** → sort by `winRate` desc (nulls last)
- **"Lowest Risk"** → sort by `riskScore` asc (nulls last)

### Detail Page — Performance Summary Card (FIX #5)

**Placement:** Add as a NEW sibling `<div>` card BEFORE the existing Live Performance `<Card>` (which starts around line 369 in `MarketplaceDetailClient.tsx`). The existing performance card stays UNCHANGED — Performance Summary is a separate card above it.

```
┌─────────────────────────────────────────────┐
│  📊 Performance Summary                     │
│                                             │
│  Success Rate          Risk Assessment      │
│  ████████████░░  73%   ■■■□□□□□□□  3/10    │
│  Based on 156 trades   LOW RISK             │
│                                             │
│  Key Metrics:                               │
│  Sharpe: 2.41  |  Max DD: 8.3%  |  PF: 2.87│
└─────────────────────────────────────────────┘
```

- Container: `bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6`
- Success bar: gradient `from-[#00f0ff] to-[#00ff88]`
- Key Metrics: `text-slate-400 text-sm`
- All values null-safe with "—" fallback

### Comparison Table (StrategyCompareTable.tsx)

Add "Risk Score" column:
- Display: `{score}/10` with colored dot indicator
- Sort mode: `"min"` (lower is better, highlighted in green)

## File Changes

| File | Change | Est. Lines |
|------|--------|-----------|
| `types/marketplace.ts` | Add `winRate?`, `riskScore?` to `MarketplaceItem`. Add `RiskLevel` type. | +15 |
| `lib/marketplace-metrics.ts` | **New file.** `calculateRiskScore()`, `getRiskLevel()`, `getRiskColor()`, `formatSuccessRate()` | ~50 |
| `app/(platform)/marketplace/MarketplaceClient.tsx` | Metric badges on cards, 2 sort options, null handling | +40 |
| `app/(platform)/marketplace/[slug]/MarketplaceDetailClient.tsx` | Performance Summary card above Live Performance | +60 |
| `components/marketplace/StrategyCompareTable.tsx` | Risk Score column | +20 |

**Total:** ~185 lines added, 0 deleted.

## Backend Changes (Minimal)

.NET `MarketplaceController` listing response — add 2 nullable fields:

```csharp
public decimal? WinRate { get; set; }
public int? RiskScore { get; set; }
```

These should be computed from the latest performance snapshot during listing serialization. If no performance data exists, return null.

## Null Safety Rules

1. Every metric display MUST handle `null`/`undefined` gracefully
2. Risk Score bar shows empty (all gray) when null
3. Success Rate shows "N/A" in muted color when null
4. Sort treats nulls as last (worst position)
5. No `.toFixed()` without null guard (ref: PR #47 fix)

## i18n Translation Keys (FIX #4)

New keys to add across all 6 languages (`en`, `tr`, `th`, `ar`, `ru`, `zh`):

| Key | EN | TR |
| --- | -- | -- |
| `marketplace.successRate` | Success Rate | Başarı Oranı |
| `marketplace.riskScore` | Risk Score | Risk Skoru |
| `marketplace.riskLow` | Low Risk | Düşük Risk |
| `marketplace.riskMedium` | Medium Risk | Orta Risk |
| `marketplace.riskHigh` | High Risk | Yüksek Risk |
| `marketplace.performanceSummary` | Performance Summary | Performans Özeti |
| `marketplace.basedOnTrades` | Based on {count} trades | {count} işleme dayalı |
| `marketplace.keyMetrics` | Key Metrics | Temel Metrikler |
| `marketplace.sortBestPerformance` | Best Performance | En İyi Performans |
| `marketplace.sortLowestRisk` | Lowest Risk | En Düşük Risk |
| `marketplace.noData` | N/A | Veri Yok |

Remaining 4 languages (th, ar, ru, zh) translations will be added during implementation using existing i18n patterns.

## Testing Strategy

- Unit tests for `calculateRiskScore()` — edge cases: all nulls, extreme values, boundary scores
- Unit tests for `getRiskLevel()` — boundary testing (3→low, 4→medium, 6→medium, 7→high)
- Component smoke test: card renders without performance data (graceful degradation)
- Component smoke test: detail page with full performance data

## Out of Scope

- Backend-computed risk score (Sprint 2)
- Historical risk score tracking
- User-customizable risk weights
- Social proof / leaderboard (separate feature)
- DCA/Grid bot templates (separate feature from Gemini analysis)

## Success Criteria

1. Card-level metrics visible without clicking into detail
2. Risk Score accurately reflects drawdown severity
3. Zero crashes with null/undefined performance data
4. Consistent design token usage (u2Algo dark theme)
5. 6-language i18n support for new strings
