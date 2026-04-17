# Marketplace Success Rate & Risk Score — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Success Rate and Risk Score metrics to Marketplace cards and detail pages so users can assess strategy quality at a glance.

**Architecture:** Frontend-first approach. New `lib/marketplace-metrics.ts` utility computes risk scores from existing performance data. Shared types extended with 2 nullable fields. Cards and detail page render metrics with null-safe guards. Hex color tokens from design system.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Tailwind CSS 4, Jest (unit tests)

**Spec:** `docs/superpowers/specs/2026-04-11-marketplace-metrics-design.md`

---

## File Structure

| File | Action | Responsibility |
| ---- | ------ | -------------- |
| `types/marketplace.ts` | Modify | Add `winRate?`, `riskScore?` to `MarketplaceItem`, add `RiskLevel` type |
| `lib/marketplace-metrics.ts` | Create | Pure functions: `normalizeDrawdown`, `normalizeWinRate`, `calculateRiskScore`, `getRiskLevel`, `getRiskColor` |
| `__tests__/marketplace-metrics.test.ts` | Create | Unit tests for all metric functions |
| `app/(platform)/marketplace/MarketplaceClient.tsx` | Modify | Import shared type, add metric badges to cards, add 2 sort options |
| `app/(platform)/marketplace/[slug]/MarketplaceDetailClient.tsx` | Modify | Add Performance Summary card above Live Performance |
| `components/marketplace/StrategyCompareTable.tsx` | Modify | Add Risk Score column |
| `lib/i18n/translations.ts` | Modify | Add 11 new marketplace keys × 6 languages |

---

## Chunk 1: Types + Utility Functions + Tests

### Task 1: Extend shared MarketplaceItem type

**Files:**
- Modify: `types/marketplace.ts`

- [ ] **Step 1: Add new fields and type to `types/marketplace.ts`**

```typescript
// After line 1 (after MarketplaceCategory)
export type RiskLevel = "low" | "medium" | "high";

// Add to MarketplaceItem interface (after downloadCount, before isOwned):
  winRate: number | null;
  riskScore: number | null;
```

- [ ] **Step 2: Verify types compile**

Run: `cd u2Algo/frontend && npx tsc --noEmit 2>&1 | head -20`
Expected: Compilation errors in `MarketplaceClient.tsx` (expected — local type doesn't have new fields yet)

- [ ] **Step 3: Commit**

```bash
git add types/marketplace.ts
git commit -m "feat(marketplace): add winRate, riskScore fields and RiskLevel type"
```

---

### Task 2: Create marketplace-metrics utility with TDD

**Files:**
- Create: `lib/marketplace-metrics.ts`
- Create: `__tests__/marketplace-metrics.test.ts`

- [ ] **Step 1: Write failing tests**

Create `__tests__/marketplace-metrics.test.ts`:

```typescript
import {
  normalizeDrawdown,
  normalizeWinRate,
  calculateRiskScore,
  getRiskLevel,
  getRiskColor,
  formatSuccessRate,
} from "@/lib/marketplace-metrics";

describe("normalizeDrawdown", () => {
  it("converts decimal fraction to percentage", () => {
    expect(normalizeDrawdown(0.083)).toBeCloseTo(8.3);
  });
  it("keeps percentage as-is", () => {
    expect(normalizeDrawdown(8.3)).toBe(8.3);
  });
  it("handles zero", () => {
    expect(normalizeDrawdown(0)).toBe(0);
  });
  it("handles exactly 1 (100%)", () => {
    expect(normalizeDrawdown(1)).toBe(100);
  });
});

describe("normalizeWinRate", () => {
  it("converts decimal to percentage", () => {
    expect(normalizeWinRate(0.732)).toBeCloseTo(73.2);
  });
  it("keeps 0-100 as-is", () => {
    expect(normalizeWinRate(73.2)).toBe(73.2);
  });
  it("handles zero", () => {
    expect(normalizeWinRate(0)).toBe(0);
  });
  it("handles exactly 1 (edge: treat as 100%)", () => {
    expect(normalizeWinRate(1)).toBe(100);
  });
});

describe("calculateRiskScore", () => {
  it("returns null when all inputs are null", () => {
    expect(calculateRiskScore({ worstDrawdown: null, sharpeRatio: null, winRate: null })).toBeNull();
  });
  it("returns low risk for conservative strategy", () => {
    const score = calculateRiskScore({ worstDrawdown: 0.03, sharpeRatio: 2.5, winRate: 75 });
    expect(score).toBeGreaterThanOrEqual(1);
    expect(score).toBeLessThanOrEqual(3);
  });
  it("returns high risk for aggressive strategy", () => {
    const score = calculateRiskScore({ worstDrawdown: 0.4, sharpeRatio: 0.5, winRate: 35 });
    expect(score).toBeGreaterThanOrEqual(7);
    expect(score).toBeLessThanOrEqual(10);
  });
  it("clamps to minimum 1", () => {
    const score = calculateRiskScore({ worstDrawdown: 0, sharpeRatio: 5, winRate: 100 });
    expect(score).toBe(1);
  });
  it("clamps to maximum 10", () => {
    const score = calculateRiskScore({ worstDrawdown: 0.9, sharpeRatio: -1, winRate: 10 });
    expect(score).toBe(10);
  });
  it("handles partial nulls gracefully", () => {
    const score = calculateRiskScore({ worstDrawdown: 0.1, sharpeRatio: null, winRate: null });
    expect(score).toBeGreaterThanOrEqual(1);
    expect(score).toBeLessThanOrEqual(10);
  });
});

describe("getRiskLevel", () => {
  it("returns low for score 1-3", () => {
    expect(getRiskLevel(1)).toBe("low");
    expect(getRiskLevel(3)).toBe("low");
  });
  it("returns medium for score 4-6", () => {
    expect(getRiskLevel(4)).toBe("medium");
    expect(getRiskLevel(6)).toBe("medium");
  });
  it("returns high for score 7-10", () => {
    expect(getRiskLevel(7)).toBe("high");
    expect(getRiskLevel(10)).toBe("high");
  });
});

describe("formatSuccessRate", () => {
  it("returns formatted percentage for valid winRate", () => {
    expect(formatSuccessRate(73.2)).toBe("73.2%");
  });
  it("normalizes decimal winRate", () => {
    expect(formatSuccessRate(0.732)).toBe("73.2%");
  });
  it("returns N/A for null", () => {
    expect(formatSuccessRate(null)).toBe("N/A");
  });
  it("returns N/A for undefined", () => {
    expect(formatSuccessRate(undefined)).toBe("N/A");
  });
});

describe("getRiskColor", () => {
  it("returns green hex for low", () => {
    expect(getRiskColor("low")).toBe("#00ff88");
  });
  it("returns yellow hex for medium", () => {
    expect(getRiskColor("medium")).toBe("#ffaa00");
  });
  it("returns red hex for high", () => {
    expect(getRiskColor("high")).toBe("#ff3366");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd u2Algo/frontend && npm test -- --testPathPattern=marketplace-metrics --no-coverage 2>&1 | tail -10`
Expected: FAIL — module not found

- [ ] **Step 3: Implement marketplace-metrics.ts**

Create `lib/marketplace-metrics.ts`:

```typescript
import type { RiskLevel } from "@/types/marketplace";

/**
 * Normalize drawdown to 0-100 percentage.
 * Backend returns decimal fraction (0.083 = 8.3%).
 * Values <= 1 are treated as decimal and multiplied by 100.
 * Values > 1 are treated as already percentage.
 */
export function normalizeDrawdown(dd: number): number {
  if (dd === 0) return 0;
  return dd <= 1 ? dd * 100 : dd;
}

/**
 * Normalize winRate to 0-100 scale.
 * Values <= 1 treated as 0-1 decimal and multiplied by 100.
 * Values > 1 treated as already 0-100 percentage.
 */
export function normalizeWinRate(wr: number): number {
  if (wr === 0) return 0;
  return wr <= 1 ? wr * 100 : wr;
}

/**
 * Format success rate for display.
 * Returns formatted string like "73.2%" or "N/A" for null.
 */
export function formatSuccessRate(winRate: number | null | undefined): string {
  if (winRate == null) return "N/A";
  return `${normalizeWinRate(winRate).toFixed(1)}%`;
}

/**
 * Calculate composite risk score (1-10) from performance data.
 * Returns null if all inputs are null (no data to score).
 *
 * Weights: Drawdown 50%, Sharpe inverse 30%, WinRate inverse 20%
 */
export function calculateRiskScore(perf: {
  worstDrawdown?: number | null;
  sharpeRatio?: number | null;
  winRate?: number | null;
}): number | null {
  if (perf.worstDrawdown == null && perf.sharpeRatio == null && perf.winRate == null) {
    return null;
  }

  const dd = normalizeDrawdown(perf.worstDrawdown ?? 0);
  const wr = normalizeWinRate(perf.winRate ?? 50);

  const drawdownScore = Math.min(10, dd / 5);                          // 50% DD = 10
  const sharpeInverse = Math.max(0, 10 - (perf.sharpeRatio ?? 0) * 3); // Sharpe 3+ = 0
  const winRateInverse = Math.max(0, 10 - wr / 10);                    // 100% WR = 0

  const score = drawdownScore * 0.5 + sharpeInverse * 0.3 + winRateInverse * 0.2;
  return Math.round(Math.min(10, Math.max(1, score)));
}

export function getRiskLevel(score: number): RiskLevel {
  if (score <= 3) return "low";
  if (score <= 6) return "medium";
  return "high";
}

const RISK_COLORS: Record<RiskLevel, string> = {
  low: "#00ff88",
  medium: "#ffaa00",
  high: "#ff3366",
};

export function getRiskColor(level: RiskLevel): string {
  return RISK_COLORS[level];
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd u2Algo/frontend && npm test -- --testPathPattern=marketplace-metrics --no-coverage 2>&1 | tail -15`
Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add lib/marketplace-metrics.ts __tests__/marketplace-metrics.test.ts
git commit -m "feat(marketplace): add risk score calculation with TDD tests"
```

---

## Chunk 2: Card UI (MarketplaceClient.tsx)

### Task 3: Replace local MarketplaceItem with shared type + add metric badges

**Files:**
- Modify: `app/(platform)/marketplace/MarketplaceClient.tsx`

- [ ] **Step 1: Remove local interface and import shared type**

In `MarketplaceClient.tsx`, replace lines 17-34:

```typescript
// DELETE the local MarketplaceItem interface (lines 17-34)

// ADD import at top (after existing imports, ~line 8):
import type { MarketplaceItem } from "@/types/marketplace";
```

- [ ] **Step 2: Extend SortOption type**

In `MarketplaceClient.tsx` line 14, replace the SortOption type:

```typescript
// OLD:
type SortOption = "Popular" | "Newest" | "Top Rated" | "Price Low";

// NEW:
type SortOption = "Popular" | "Newest" | "Top Rated" | "Price Low" | "Best Performance" | "Lowest Risk";
```

Then search for the sort `<select>` element (around line 300-320, look for `onChange` handler that sets `sort`). Inside its `<option>` elements, add two new options after the last existing one:

```tsx
<option value="Best Performance">{t("marketplace.sortBestPerformance")}</option>
<option value="Lowest Risk">{t("marketplace.sortLowestRisk")}</option>
```

- [ ] **Step 3: Add sort cases in the useMemo filter**

In the `switch (sort)` block (~line 197-210), add before the closing `}`:

```typescript
      case "Best Performance":
        result.sort((a, b) => (b.winRate ?? -1) - (a.winRate ?? -1));
        break;
      case "Lowest Risk":
        result.sort((a, b) => (a.riskScore ?? 999) - (b.riskScore ?? 999));
        break;
```

- [ ] **Step 4: Add metric badges to card**

Import at top of file (after the `MarketplaceItem` import):

```typescript
import { getRiskLevel, getRiskColor, formatSuccessRate } from "@/lib/marketplace-metrics";
```

After the existing metrics row (after line 386, before `{/* Price + Rating */}`), add:

```typescript
              {/* Performance metrics row */}
              {(item.winRate != null || item.riskScore != null) && (
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  {item.winRate != null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88]">
                      🎯 {item.winRate.toFixed(0)}% {t("marketplace.successRate")}
                    </span>
                  )}
                  {item.riskScore != null && (() => {
                    const level = getRiskLevel(item.riskScore);
                    const color = getRiskColor(level);
                    return (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold"
                        style={{ backgroundColor: `${color}15`, color }}
                      >
                        🛡️ {item.riskScore}/10 {t(`marketplace.risk${level.charAt(0).toUpperCase() + level.slice(1)}`)}
                      </span>
                    );
                  })()}
                </div>
              )}
```

- [ ] **Step 5: Verify TypeScript compiles**

Run: `cd u2Algo/frontend && npx tsc --noEmit 2>&1 | head -20`
Expected: No errors (or only pre-existing unrelated errors)

- [ ] **Step 6: Commit**

```bash
git add app/(platform)/marketplace/MarketplaceClient.tsx
git commit -m "feat(marketplace): add success rate and risk score badges to cards"
```

---

## Chunk 3: Detail Page + Compare Table + i18n

### Task 4: Add Performance Summary card to detail page

**Files:**
- Modify: `app/(platform)/marketplace/[slug]/MarketplaceDetailClient.tsx`

- [ ] **Step 1: Add imports**

At top of `MarketplaceDetailClient.tsx`:

```typescript
import { calculateRiskScore, getRiskLevel, getRiskColor, normalizeWinRate, normalizeDrawdown } from "@/lib/marketplace-metrics";
```

- [ ] **Step 2: Add Performance Summary card**

The component already fetches performance data into a state variable (search for `setPerfData` around line 140-145). The variable is typically named `perfData` and contains `{ winRate, worstDrawdown, sharpeRatio, profitFactor, totalTrades, ... }`. Find the Live Performance section (around line 369 where `perfData.winRate` or `livePerformance` rendering starts). Add BEFORE it:

```typescript
              {/* Performance Summary Card */}
              {perfData && (
                <div className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 mb-6">
                  <h3 className="text-sm font-bold text-white mb-4">📊 {t("marketplace.performanceSummary")}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Success Rate */}
                    <div>
                      <p className="text-xs text-slate-500 mb-2">{t("marketplace.successRate")}</p>
                      {perfData.winRate != null ? (
                        <>
                          <div className="w-full h-3 rounded-full bg-white/[0.06] overflow-hidden mb-1">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] to-[#00ff88]"
                              style={{ width: `${Math.min(100, normalizeWinRate(perfData.winRate))}%` }}
                            />
                          </div>
                          <p className="text-lg font-bold text-white tabular-nums">{normalizeWinRate(perfData.winRate).toFixed(1)}%</p>
                          {perfData.totalTrades != null && (
                            <p className="text-[10px] text-slate-500">
                              {t("marketplace.basedOnTrades").replace("{count}", String(perfData.totalTrades))}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-sm text-slate-600">{t("marketplace.noData")}</p>
                      )}
                    </div>
                    {/* Risk Assessment */}
                    <div>
                      <p className="text-xs text-slate-500 mb-2">{t("marketplace.riskScore")}</p>
                      {(() => {
                        const score = calculateRiskScore({
                          worstDrawdown: perfData.worstDrawdown ?? null,
                          sharpeRatio: perfData.sharpeRatio ?? null,
                          winRate: perfData.winRate ?? null,
                        });
                        if (score == null) return <p className="text-sm text-slate-600">{t("marketplace.noData")}</p>;
                        const level = getRiskLevel(score);
                        const color = getRiskColor(level);
                        return (
                          <>
                            <div className="flex items-center gap-1 mb-1">
                              {Array.from({ length: 10 }).map((_, i) => (
                                <div
                                  key={i}
                                  className="w-3 h-3 rounded-sm"
                                  style={{ backgroundColor: i < score ? color : "rgba(255,255,255,0.06)" }}
                                />
                              ))}
                            </div>
                            <p className="text-lg font-bold tabular-nums" style={{ color }}>
                              {score}/10
                            </p>
                            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color }}>
                              {t(`marketplace.risk${level.charAt(0).toUpperCase() + level.slice(1)}`)}
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                  {/* Key Metrics Row */}
                  <div className="flex items-center gap-4 mt-4 pt-4 border-t border-white/[0.06] text-xs text-slate-400">
                    <span>{t("marketplace.keyMetrics")}:</span>
                    {perfData.sharpeRatio != null && <span>Sharpe: <span className="text-white font-bold">{perfData.sharpeRatio.toFixed(2)}</span></span>}
                    {perfData.worstDrawdown != null && <span>Max DD: <span className="text-[#ffaa00] font-bold">{normalizeDrawdown(perfData.worstDrawdown).toFixed(1)}%</span></span>}
                    {perfData.profitFactor != null && <span>PF: <span className="text-white font-bold">{perfData.profitFactor.toFixed(2)}</span></span>}
                  </div>
                </div>
              )}
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `cd u2Algo/frontend && npx tsc --noEmit 2>&1 | head -20`
Expected: Clean or only pre-existing errors

- [ ] **Step 4: Commit**

```bash
git add "app/(platform)/marketplace/[slug]/MarketplaceDetailClient.tsx"
git commit -m "feat(marketplace): add Performance Summary card to detail page"
```

---

### Task 5: Add Risk Score column to StrategyCompareTable

**Files:**
- Modify: `components/marketplace/StrategyCompareTable.tsx`

- [ ] **Step 1: Import metric functions**

```typescript
import { calculateRiskScore, getRiskLevel, getRiskColor } from "@/lib/marketplace-metrics";
```

- [ ] **Step 2: Add Risk Score to the metrics array**

In `StrategyCompareTable.tsx`, find the metrics/rows array (search for `"Max Drawdown"` label). After the Max Drawdown row object, add:

```typescript
{
  label: "Risk Score",
  key: "riskScore",
  mode: "min" as const,
  format: (val: number | null) => {
    if (val == null) return "—";
    return `${val}/10`;
  },
  renderCell: (val: number | null) => {
    if (val == null) return <span className="text-slate-600">—</span>;
    const level = getRiskLevel(val);
    const color = getRiskColor(level);
    return (
      <span className="flex items-center gap-1">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        <span style={{ color }}>{val}/10</span>
      </span>
    );
  },
},
```

If the table doesn't have a `renderCell` pattern, use the simpler approach — add the color to the existing cell rendering logic by checking if `key === "riskScore"` and applying inline style `{{ color: getRiskColor(getRiskLevel(val)) }}`.

- [ ] **Step 3: Commit**

```bash
git add components/marketplace/StrategyCompareTable.tsx
git commit -m "feat(marketplace): add Risk Score column to compare table"
```

---

### Task 6: Add i18n translation keys

**Files:**
- Modify: `lib/i18n/translations.ts`

- [ ] **Step 1: Add English keys**

After `'marketplace.owned': 'Owned',` (line 799), add:

```typescript
    'marketplace.successRate': 'Success Rate',
    'marketplace.riskScore': 'Risk Score',
    'marketplace.riskLow': 'Low Risk',
    'marketplace.riskMedium': 'Medium Risk',
    'marketplace.riskHigh': 'High Risk',
    'marketplace.performanceSummary': 'Performance Summary',
    'marketplace.basedOnTrades': 'Based on {count} trades',
    'marketplace.keyMetrics': 'Key Metrics',
    'marketplace.sortBestPerformance': 'Best Performance',
    'marketplace.sortLowestRisk': 'Lowest Risk',
    'marketplace.noData': 'N/A',
```

- [ ] **Step 2: Add Turkish keys**

After `'marketplace.owned': 'Sahip',` (line 1581), add:

```typescript
    'marketplace.successRate': 'Başarı Oranı',
    'marketplace.riskScore': 'Risk Skoru',
    'marketplace.riskLow': 'Düşük Risk',
    'marketplace.riskMedium': 'Orta Risk',
    'marketplace.riskHigh': 'Yüksek Risk',
    'marketplace.performanceSummary': 'Performans Özeti',
    'marketplace.basedOnTrades': '{count} işleme dayalı',
    'marketplace.keyMetrics': 'Temel Metrikler',
    'marketplace.sortBestPerformance': 'En İyi Performans',
    'marketplace.sortLowestRisk': 'En Düşük Risk',
    'marketplace.noData': 'Veri Yok',
```

- [ ] **Step 3: Add remaining 4 languages (th, ar, ru, zh)**

Find each language's marketplace section and add the same 11 keys with appropriate translations:

**Thai (th):**
```typescript
    'marketplace.successRate': 'อัตราความสำเร็จ',
    'marketplace.riskScore': 'คะแนนความเสี่ยง',
    'marketplace.riskLow': 'ความเสี่ยงต่ำ',
    'marketplace.riskMedium': 'ความเสี่ยงปานกลาง',
    'marketplace.riskHigh': 'ความเสี่ยงสูง',
    'marketplace.performanceSummary': 'สรุปผลการดำเนินงาน',
    'marketplace.basedOnTrades': 'จากการเทรด {count} ครั้ง',
    'marketplace.keyMetrics': 'ตัวชี้วัดหลัก',
    'marketplace.sortBestPerformance': 'ผลงานดีที่สุด',
    'marketplace.sortLowestRisk': 'ความเสี่ยงต่ำสุด',
    'marketplace.noData': 'ไม่มีข้อมูล',
```

**Arabic (ar):**
```typescript
    'marketplace.successRate': 'معدل النجاح',
    'marketplace.riskScore': 'درجة المخاطرة',
    'marketplace.riskLow': 'مخاطرة منخفضة',
    'marketplace.riskMedium': 'مخاطرة متوسطة',
    'marketplace.riskHigh': 'مخاطرة عالية',
    'marketplace.performanceSummary': 'ملخص الأداء',
    'marketplace.basedOnTrades': 'استنادًا إلى {count} صفقة',
    'marketplace.keyMetrics': 'المقاييس الرئيسية',
    'marketplace.sortBestPerformance': 'أفضل أداء',
    'marketplace.sortLowestRisk': 'أقل مخاطرة',
    'marketplace.noData': 'غير متاح',
```

**Russian (ru):**
```typescript
    'marketplace.successRate': 'Процент успеха',
    'marketplace.riskScore': 'Оценка риска',
    'marketplace.riskLow': 'Низкий риск',
    'marketplace.riskMedium': 'Средний риск',
    'marketplace.riskHigh': 'Высокий риск',
    'marketplace.performanceSummary': 'Сводка по эффективности',
    'marketplace.basedOnTrades': 'На основе {count} сделок',
    'marketplace.keyMetrics': 'Ключевые метрики',
    'marketplace.sortBestPerformance': 'Лучшая эффективность',
    'marketplace.sortLowestRisk': 'Наименьший риск',
    'marketplace.noData': 'Н/Д',
```

**Chinese (zh):**
```typescript
    'marketplace.successRate': '成功率',
    'marketplace.riskScore': '风险评分',
    'marketplace.riskLow': '低风险',
    'marketplace.riskMedium': '中风险',
    'marketplace.riskHigh': '高风险',
    'marketplace.performanceSummary': '绩效摘要',
    'marketplace.basedOnTrades': '基于 {count} 笔交易',
    'marketplace.keyMetrics': '关键指标',
    'marketplace.sortBestPerformance': '最佳绩效',
    'marketplace.sortLowestRisk': '最低风险',
    'marketplace.noData': '暂无数据',
```

- [ ] **Step 4: Verify no syntax errors**

Run: `cd u2Algo/frontend && npx tsc --noEmit 2>&1 | head -10`
Expected: Clean compile

- [ ] **Step 5: Commit**

```bash
git add lib/i18n/translations.ts
git commit -m "feat(marketplace): add i18n keys for metrics in 6 languages"
```

---

### Task 7: Final verification

- [ ] **Step 1: Run all tests**

Run: `cd u2Algo/frontend && npm test -- --no-coverage 2>&1 | tail -20`
Expected: All tests pass including new marketplace-metrics tests

- [ ] **Step 2: Type check entire project**

Run: `cd u2Algo/frontend && npx tsc --noEmit 2>&1 | tail -10`
Expected: Clean or only pre-existing errors

- [ ] **Step 3: Run lint**

Run: `cd u2Algo/frontend && npm run lint 2>&1 | tail -10`
Expected: No new errors

- [ ] **Step 4: Final commit if any cleanup needed**

```bash
git add -A
git commit -m "chore(marketplace): metrics feature cleanup"
```
