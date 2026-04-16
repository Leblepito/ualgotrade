---
name: Missing input validation on controller parameters
description: Controllers historically accepted unbounded string/int params without [Required], [Range], or [RegularExpression]; now partially fixed
type: project
---

Recurring gap found across IndicatorsController, EducationController, MarketDataController: string route parameters like `symbol`, `slug`, `moduleSlug`, `ageGroup`, `gameId` accepted without allow-list or regex validation. Only `limit` parameters received `[Range]` attributes in this pass.

**Why:** Open-ended string params flow into SQL queries and external API URLs, creating both injection risk and SSRF-adjacent symbol confusion.

**How to apply:** Flag any `string` route or query param that feeds into a DB query or external API call without a `[RegularExpression]` constraint or explicit server-side allow-list validation.
