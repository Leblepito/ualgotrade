# u2ALGO Full Platform Improvement Design

**Date:** 2026-03-15
**Status:** APPROVED
**Scope:** Backend + Frontend comprehensive improvement across 6 phases

---

## Overview

Comprehensive improvement of the u2ALGO platform covering backend hardening, frontend polish, UI/UX redesign, multi-bot dashboard implementation, marketplace development, and performance/testing improvements.

---

## Phase 1: Backend Infrastructure Hardening

**Goal:** Solidify the foundation before building on top.

### 1.1 Database Connection Unification
- **Problem:** Legacy controllers use individual `NpgsqlConnection`, newer ones use `NpgsqlDataSource`
- **Solution:** Migrate all controllers to `NpgsqlDataSource` pattern via DI
- **Affected:** AuthService, WalletService, AlertRepository, and other legacy services
- **Approach:** Register `NpgsqlDataSource` as singleton in DI, inject into all services

### 1.2 Stripe Webhook Handler
- **Problem:** No webhook endpoint for Stripe events (subscription updates, payment failures)
- **Solution:** Add `/api/stripe/webhook` endpoint with signature verification
- **Events to handle:**
  - `checkout.session.completed` — activate subscription
  - `customer.subscription.updated` — plan changes
  - `customer.subscription.deleted` — cancellation
  - `invoice.payment_failed` — payment failure handling
- **Security:** Stripe signature verification via `Stripe-Signature` header

### 1.3 Error Handling Improvements
- **Add structured error codes** to API responses (not just HTTP status)
- **Improve validation error formatting** — return field-level errors
- **Add request correlation IDs** for tracing

### 1.4 Guest Session Persistence
- **Problem:** Guest AI question tracking uses in-memory `ConcurrentDictionary` (lost on restart)
- **Solution:** Move to PostgreSQL-backed tracking table

---

## Phase 2: Frontend Core Improvements

**Goal:** Fix technical debt and complete partial features.

### 2.1 SEO Fix
- Fix malformed JSON-LD schema on homepage
- Add proper Open Graph and Twitter Card meta tags
- Add sitemap.xml generation

### 2.2 i18n Completion
- Move hardcoded Turkish strings from ExpertChat.tsx to translations
- Audit all components for untranslated strings
- Ensure all 6 locales have complete coverage

### 2.3 WebSocket Reconnection
- Add exponential backoff reconnection to SwarmWebSocketContext
- Add connection state indicator improvements
- Handle network changes gracefully

### 2.4 Light Mode Completion
- Audit all components for dark-mode-only styling
- Test and fix light mode rendering for all pages
- Ensure charts, gauges, and visualizations work in both themes

---

## Phase 3: Homepage & Landing Page Redesign

**Goal:** Maximize first impression and conversion.

### 3.1 Hero Section
- Add animated trading chart visualization or demo video
- Stronger value proposition copy
- Social proof numbers (users, signals, accuracy)

### 3.2 Feature Showcase
- Interactive feature cards with hover animations
- Live demo snippets showing AI analysis in action
- Before/after trading results

### 3.3 Testimonials
- Replace generic testimonials with more specific, credible ones
- Add profile images and trading statistics

### 3.4 Conversion Optimization
- Sticky CTA on scroll
- Free trial emphasis
- Trust signals (security badges, exchange partnerships)

---

## Phase 4: Multi-Bot Dashboard Implementation

**Goal:** Implement the already-approved multi-bot dashboard spec.

- Reference: `2026-03-15-multi-bot-dashboard-design.md`
- Transform single `/bot` page to support EW-SMC Trader + Hedge Bot
- Admin-only start/stop controls
- Per-bot settings panels
- Unified trade history across bots

---

## Phase 5: Marketplace Page Development

**Goal:** Build a fully functional indicator/bot marketplace.

### 5.1 Marketplace UI
- Grid/list view with filtering (category, price, rating)
- Indicator detail pages with preview charts
- Purchase flow with plan-gating
- User reviews and ratings

### 5.2 My Purchases
- User's purchased indicators dashboard
- Enable/disable purchased indicators
- Download/access management

---

## Phase 6: Performance & Test Coverage

**Goal:** Polish and harden for production quality.

### 6.1 Backend Tests
- Controller integration tests
- Service unit tests for untested services
- Payment flow tests (mock Stripe/iyzico)

### 6.2 Frontend Performance
- Audit bundle size, implement dynamic imports where missing
- Image optimization audit
- Core Web Vitals improvements

### 6.3 Final Polish
- Accessibility audit (WCAG 2.1 AA)
- Cross-browser testing fixes
- Error boundary implementation for all route segments

---

## Architecture Decisions

1. **No new dependencies unless necessary** — leverage existing stack
2. **Backward compatible** — all changes must not break existing functionality
3. **Incremental delivery** — each phase delivers independently usable value
4. **Follow existing patterns** — match code style and architecture conventions already in place

---

## Success Criteria

- All 6 phases implemented and functional
- No regression in existing features
- Improved Lighthouse scores (Performance, SEO, Accessibility)
- Consistent UI across all pages in both dark and light mode
- Complete i18n coverage for all 6 languages
- Stripe webhook handling production-ready
- Marketplace fully functional with purchase flow
