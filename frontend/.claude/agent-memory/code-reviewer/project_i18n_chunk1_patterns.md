---
name: i18n Chunk 1 patterns
description: Patterns and recurring issues found during i18n Chunk 1 review (trading hub + signals)
type: project
---

Import pattern established: `import { useI18n } from "@/lib/i18n/useI18n"` via barrel re-export — correct.

Translation key naming: dot.notation with `trading.hub.*`, `trading.overview.*`, `trading.positions.*`, `trading.bot.*`, `trading.signals.*`, `signals.*` — all 6 locales covered.

**Recurring problems found:**

1. `t("key", {var})` used inside `useCallback([])` without `t` in deps — t is stable (useCallback'd in context) so it doesn't cause stale closure bugs but ESLint exhaustive-deps will warn.

2. `t("trading.bot.mode", { mode: "" }).replace(": ", "")` at TradingBotControlTab.tsx:197 — brittle string manipulation to extract a label from a template key. A dedicated `trading.bot.modeLabel` key should be added instead.

3. Hardcoded English unit suffixes inside interpolated values: `% drawdown`, `coins`, `orders` — these are passed as the `value` string to ConfigField/display, not wrapped in t(). Minor i18n gap.

4. `trading.positions.testnet` key exists in translations but the TESTNET badge in TradingPositionsTab.tsx:85 uses the hardcoded string literal "TESTNET" not `t("trading.positions.testnet")`.

5. `{po.exchange_order_count} orders` at TradingPositionsTab.tsx:208 uses hardcoded " orders".

6. SL/TP1/TP2 labels at TradingPositionsTab.tsx:211-214 are hardcoded. Intentional (trading acronyms) — acceptable.

7. Rate-limit error message in SignalsClient.tsx:122 is still a hardcoded template literal (not wrapped in t()) — minor, since it's a dynamic runtime string with backoff seconds.

**Why:** i18n gaps are cosmetic/non-blocking for initial chunk. The mode-label hack is the most technically fragile issue.

**How to apply:** Flag the `mode` key hack and the TESTNET/orders literal as WARNING-level in future reviews of these files.
