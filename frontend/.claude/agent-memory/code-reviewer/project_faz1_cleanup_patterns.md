---
name: FAZ 1 Frontend Cleanup Patterns
description: Structural patterns and known issues from the FAZ 1 frontend cleanup (route groups, layout split, ChatShell, funding module, FinancialChart hooks)
type: project
---

Route groups: 12 page directories moved to app/(platform)/. Platform layout wraps SwarmProvider+TradingProvider+DemoModeBanner+SignalNotificationTray. Root layout simplified to I18nProvider+ConditionalExpertChat+ConditionalOnboarding+NotificationBanner. MobileNav is placed OUTSIDE I18nProvider in root layout.

**Why:** FAZ 1 was a major structural cleanup to isolate trading context from marketing/auth pages and reduce root layout complexity.

**How to apply:** When reviewing components that use useTradingContext or useSwarmContext, verify the calling page is inside app/(platform)/. Components like DemoModeBanner and SignalNotificationTray are now exclusively rendered from the platform layout — watch for duplicate rendering if any page also tries to render them directly.

Key patterns discovered:
- bot-types.ts in app/(platform)/bot/ is the source of truth for SealedOrderData, BotStatus, WalletPosition — imported by TradingContext and FinancialChart
- ChatShell is a pure presentational shell in components/chat/ChatShell.tsx — ExpertChat and DrWaveChat both delegate to it
- funding/ module (FundingRatePanel, FundingRateSubChart, FundingMsbSetupPanel) exports through index.ts barrel
- useIndicators and useDrawings are extracted hooks from FinancialChart — they receive all refs as arguments (no internal state duplication)
- FundingMsbSetupPanel only supports LONG setups (hardcoded "LONG" badge) — no SHORT support yet
- how-it-works/ route replaces blognews/ — no Navbar links updated yet (no href to /how-it-works found)
- MobileNav outside I18nProvider means it cannot use i18n translations
- ConditionalOnboarding only skips /admin — does NOT skip /auth or /pricing (OnboardingWizard shows on auth pages)
