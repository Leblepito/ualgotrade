# u2Algo Agent Team — Startup Prompt

Aşağıdaki prompt'u yeni bir Claude Code oturumunda kullanarak team'i başlatın:

---

```
Create an agent team with 4 teammates to develop the u2Algo trading platform in parallel.

Team structure:
1. **Trading Core** — Use the trading-core-teammate agent definition. Focus on: bot improvements, signal pipeline optimization, analysis page upgrades, backtest enhancements, indicator marketplace polish, and performance dashboard. Model: Sonnet.

2. **Education & Games** — Use the education-games-teammate agent definition. Focus on: school curriculum content, game polish and new features, kids mode improvements, Dr. Wave AI tutor enhancements, achievement system, and progress analytics. Model: Sonnet.

3. **Marketing & Social** — Use the marketing-social-teammate agent definition. Focus on: adding social follow buttons (X, Instagram, Facebook) to Footer and relevant pages, SEO automation improvements, content pipeline, admin marketing dashboard, analytics reporting, and blog integration. Model: Sonnet.

4. **Platform Infrastructure** — Use the platform-infra-teammate agent definition. Focus on: building admin cockpit UI, payment flow optimization, i18n expansion, marketplace improvements, auth hardening, and settings UX. Model: Sonnet.

Coordination rules:
- Each teammate owns distinct file sets — NO overlapping edits
- Use task dependencies: Platform must set up shared types before Trading and Marketing start
- Require plan approval for Platform teammate (admin cockpit is complex)
- Start with 5-6 tasks per teammate
- Trading and Marketing can run fully in parallel
- Education can run in parallel with everyone

Start by having each teammate read their agent definition file at .claude/agents/ and begin planning their tasks.
```
