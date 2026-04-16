---
name: Silent catch blocks in exchange scrapers
description: CoinalyzeFundingScraper historically used bare catch{} blocks that swallowed errors silently; now partially fixed to use _logger.LogWarning
type: project
---

Recurring pattern found in CoinalyzeFundingScraper.cs: private/internal fetch methods (TryBinanceHistoricalAsync, TryBybitHistoricalAsync, TryOkxHistoricalAsync) still use bare `catch { return new List<>() }` instead of `catch (Exception ex) { _logger.LogWarning(ex, ...); return new List<>() }`.

**Why:** The fix was only applied to the public-facing FetchXxx methods in FetchAllRatesAsync. The three private TryXxxHistoricalAsync helpers were missed.

**How to apply:** Any time a catch block in a scraper/service class has no logging, flag it as a WARNING. The pattern that was fixed is: `catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "ExchangeName"); }`.
