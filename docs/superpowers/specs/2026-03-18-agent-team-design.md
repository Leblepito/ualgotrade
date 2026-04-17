# u2Algo Agent Team Design

**Date:** 2026-03-18
**Status:** Approved

## Overview

4 teammate'li agent team yapısı ile u2Algo projesinin paralel geliştirilmesi.

## Team Structure

### Teammate 1: Trading Core
**Domain:** Bot, Signals, Analysis, Backtest, Indicators, Performance
**Files:**
- `frontend/app/bot/`, `frontend/app/signals/`, `frontend/app/analysis/`
- `frontend/app/backtest/`, `frontend/app/indicators/`, `frontend/app/performance/`
- `ai-engine/src/agents/` (trading agents)
- `ai-engine/src/services/bot/` (14 modules)
- `backend/src/FinancePlatform.API/Controllers/` (Analysis, Bot, Signal, Indicator controllers)
**Rationale:** All share market data pipeline, bot state, and signal bus.

### Teammate 2: Education & Games
**Domain:** Education hub, School, Kids, 7 interactive games
**Files:**
- `frontend/app/education/` (all sub-routes)
- `frontend/lib/game-engine.ts`
- `backend/src/FinancePlatform.API/Controllers/EducationController.cs`
- `school/`, `games/` directories
**Rationale:** Share progress tracking, achievement system, and U2Coin rewards.

### Teammate 3: Marketing & Social Automation
**Domain:** Social Media Swarm, SEO, Content, Blog, Social follow buttons
**Files:**
- `ai-engine/src/agents/marketing/` (all marketing + social agents)
- `frontend/app/blog/`
- `frontend/components/Footer.tsx` (social follow buttons)
- `frontend/components/Navbar.tsx` (social icons)
- Admin marketing dashboard pages
**Rationale:** Content → SEO → Social → Analytics is a single pipeline.

### Teammate 4: Platform Infrastructure
**Domain:** Auth, Payments, Admin panel, Settings, i18n, Marketplace
**Files:**
- `frontend/app/auth/`, `frontend/app/settings/`, `frontend/app/pricing/`
- `frontend/app/marketplace/`
- `backend/src/FinancePlatform.API/Controllers/` (Auth, Admin, Payment controllers)
- `backend/src/FinancePlatform.API/Services/` (payment services)
**Rationale:** Foundation layer that Trading and Marketing depend on.

## Coordination Rules
- Each teammate owns distinct file sets — no overlapping edits
- Shared dependencies (types, utils) owned by Platform Infrastructure
- Trading Core may request Platform changes via task dependencies
- Marketing may request Frontend component changes via messaging

## Task Distribution (5-6 per teammate)
- Trading: bot improvements, signal pipeline, analysis upgrades, backtest enhancements, indicator marketplace, performance dashboard
- Education: school curriculum, game polish, kids mode, Dr. Wave tutor, achievement system, progress analytics
- Marketing: social follow buttons, SEO automation, content pipeline, admin marketing dashboard, analytics reporting, blog integration
- Platform: admin cockpit UI, payment flow optimization, i18n expansion, marketplace improvements, auth hardening, settings UX
