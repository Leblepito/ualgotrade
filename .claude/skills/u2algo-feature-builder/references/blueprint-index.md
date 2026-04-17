# u2Algo Superpowers Blueprint Index

All blueprints live in `docs/superpowers/`. Each domain maps to spec (design) + plan (execution) files.

## How to Use
1. Match user request to a domain below
2. Read the **spec** first (architecture decisions, constraints, non-goals)
3. Read the **plan** for step-by-step execution with TDD workflow
4. Check **Depends On** before starting — prerequisite plans must be completed first

---

## Domain A: Trading Core (13 entries)

| Feature | Spec | Plan | Depends On | Key Files |
|---------|------|------|------------|-----------|
| Trade Execution Pipeline | — | `plans/2026-03-14-trade-execution-pipeline.md` | — | `ai-engine/src/services/trade_execution.py`, `order_manager.py` |
| Defensive Hedge System | `specs/2026-03-15-defensive-hedge-system-design.md` | `plans/2026-03-15-defensive-hedge-system.md` | — | `ai-engine/src/services/bot/`, `bots/hedge-bot/` |
| Bot Modular Refactor | `specs/2026-03-16-bot-modular-refactor-design.md` | `plans/2026-03-16-bot-modular-refactor.md` | Defensive Hedge | `ai-engine/src/services/bot/*.py` |
| Manual Trading | `specs/2026-03-16-manual-trading-design.md` | `plans/2026-03-16-manual-trading.md` | — | `frontend/app/bot/`, `ai-engine/src/services/` |
| Hedge Fibonacci Range | `specs/2026-03-17-hedge-range-fibonacci-design.md` | `plans/2026-03-17-hedge-fibonacci-range.md` | Defensive Hedge | `bots/hedge-bot/`, `ai-engine/src/indicators/` |
| Hedge EW+SMC Cooperative | `specs/2026-03-19-hedge-ewsmc-cooperative-autonomy-design.md` | `plans/2026-03-19-hedge-ewsmc-cooperative-autonomy.md` | Bot Modular Refactor | `bots/ew-smc-trader/`, `bots/hedge-bot/` |
| Hedge Full Integration | `specs/2026-03-19-hedge-full-integration-design.md` | `plans/2026-03-19-hedge-full-integration.md` | Cooperative Autonomy | `frontend/app/bot/`, `ai-engine/src/services/bot/` |
| Live Position Overlay | `specs/2026-03-19-live-position-overlay-ai-learning-design.md` | `plans/2026-03-19-live-position-overlay-ai-learning.md` | Trade Execution | `frontend/components/`, `ai-engine/src/services/` |
| Order Seal & Reconciliation | `specs/2026-03-19-order-seal-reconciliation-design.md` | `plans/2026-03-19-order-seal-reconciliation-plan.md` | Bot Modular Refactor | `ai-engine/src/services/bot/reconciler.py`, `order_placer.py` |
| Phase 2: SMC-EW Optimization | `specs/2026-03-19-phase2-smc-ew-optimization-design.md` | `plans/2026-03-19-phase2-smc-ew-optimization-plan.md` | Phase 1 Pages | `ai-engine/src/indicators/`, `ai-engine/src/agents/` |
| Phase 3: Binance + Telegram | `specs/2026-03-19-phase3-binance-telegram-design.md` | `plans/2026-03-19-phase3-binance-telegram-plan.md` | Phase 2 SMC-EW | `ai-engine/src/services/exchanges/`, `notification_service.py` |
| Position Chart Overlay | `specs/2026-03-19-position-chart-overlay-design.md` | `plans/2026-03-19-position-chart-overlay-plan.md` | — | `frontend/components/FinancialChart.tsx` |
| AI Strategy Platform | — | `plans/2026-03-20-ai-strategy-platform.md` | Security Infra | `ai-engine/src/services/llm_strategy.py`, `frontend/app/strategies/` |

## Domain B: Security & Infrastructure (5 entries)

| Feature | Spec | Plan | Depends On | Key Files |
|---------|------|------|------------|-----------|
| Backend Testing Infra | `specs/2026-03-13-backend-testing-infra-design.md` | `plans/2026-03-13-backend-testing-infra.md` | — | `backend/src/FinancePlatform.Tests/`, `ai-engine/tests/` |
| Hybrid Sprint Stabilization | — | `plans/2026-03-13-hybrid-sprint-stabilization.md` | — | All services |
| Backend Security Hardening | `specs/2026-03-15-backend-security-hardening-design.md` | `plans/2026-03-15-backend-security-hardening.md` | — | `backend/src/FinancePlatform.API/Middleware/` |
| v2 Phase 1: Security Infra | `specs/2026-03-17-v2-phase1-security-infrastructure-design.md` | `plans/2026-03-17-v2-phase1-security-infrastructure.md` | Security Hardening | `backend/src/FinancePlatform.API/Auth/`, `ai-engine/src/middleware/` |
| Phase 5: Final QA & Security | `specs/2026-03-19-phase5-final-qa-security-design.md` | `plans/2026-03-19-phase5-final-qa-security.md` | All Phase 1-4 | All services |

## Domain C: AI Swarm & Intelligence (3 entries)

| Feature | Spec | Plan | Depends On | Key Files |
|---------|------|------|------------|-----------|
| Agent Team Design | `specs/2026-03-18-agent-team-design.md` | — | — | `office/supervisor/blueprints.ts`, `ai-engine/src/agents/` |
| v2 Phase 3: AI Swarm v2 | `specs/2026-03-18-v2-phase3-ai-swarm-v2-design.md` | `plans/2026-03-18-v2-phase3-ai-swarm-v2.md` | Security Infra | `ai-engine/src/agents/`, `ai-engine/src/core/` |
| Virtual Office Supervisor | `specs/2026-03-19-virtual-office-supervisor-design.md` | `plans/2026-03-19-virtual-office-part1-supervisor.md` | — | `office/supervisor/` |

## Domain D: UI/UX & Charts (3 entries)

| Feature | Spec | Plan | Depends On | Key Files |
|---------|------|------|------------|-----------|
| v2 Phase 2: UI/UX Overhaul | `specs/2026-03-17-v2-phase2-ui-ux-overhaul-design.md` | `plans/2026-03-18-v2-phase2-ui-ux-overhaul.md` | — | `frontend/components/`, `frontend/app/` |
| v2 Phase 3B: Advanced Chart | `specs/2026-03-18-v2-phase3b-advanced-chart-design.md` | `plans/2026-03-18-v2-phase3b-advanced-chart.md` | UI/UX Overhaul | `frontend/components/FinancialChart.tsx`, `DrawingToolbar.tsx` |
| Phase 1: Page Integration | `specs/2026-03-19-phase1-page-integration-design.md` | `plans/2026-03-19-phase1-page-integration-plan.md` | — | `frontend/app/` |

## Domain E: Platform & Monetization (4 entries)

| Feature | Spec | Plan | Depends On | Key Files |
|---------|------|------|------------|-----------|
| v2 Phase 4: Marketplace | `specs/2026-03-18-v2-phase4-marketplace-subscription-design.md` | — | AI Swarm v2 | `frontend/app/marketplace/`, `frontend/app/pricing/` |
| Phase 4: Pricing & Admin | `specs/2026-03-19-phase4-pricing-admin-design.md` | `plans/2026-03-19-phase4-pricing-admin-plan.md` | Phase 3 | `frontend/app/pricing/`, `frontend/app/admin/` |
| SEO & Marketing | `specs/2026-03-18-seo-marketing-automation-design.md` | `plans/2026-03-18-seo-marketing-automation.md` | Phase 1 Pages | `frontend/app/blog/`, SEO configs |
| Social Media Agents | `specs/2026-03-18-social-media-agents.md` | — | — | `ai-engine/src/agents/`, COWORK bridge |

## Domain F: Operations & Infrastructure (6 entries)

| Feature | Spec | Plan | Depends On | Key Files |
|---------|------|------|------------|-----------|
| WebSocket Realtime | `specs/2026-03-17-websocket-realtime-design.md` | `plans/2026-03-17-websocket-realtime.md` | — | `ai-engine/src/services/binance_ws.py`, `binance_user_stream.py` |
| COWORK Army Bridge | `specs/2026-03-19-cowork-army-bridge-design.md` | `plans/2026-03-16-cowork-army-phase1-infrastructure.md` | — | COWORK-main, `frontend/app/api/cowork/` |
| E2E Test (Playwright) | — | `plans/2026-03-19-day1-e2e-test-playwright.md` | Phase 1 Pages | `frontend/tests/`, `playwright.config.ts` |
| System Cleanup | — | `plans/2026-03-19-system-cleanup.md` | — | All services |
| Monthly Roadmap | `specs/2026-03-19-monthly-development-roadmap-design.md` | — | — | — |
| COWORK Army Platform | `specs/2026-03-16-cowork-army-autonomous-platform-design.md` | — | — | COWORK-main |

## Domain G: Spec-Only (Design References, no execution plan)

| Feature | Spec | Purpose |
|---------|------|---------|
| Full Platform Improvement | `specs/2026-03-15-full-platform-improvement-design.md` | Overall improvement roadmap |
| Multi-Bot Dashboard | `specs/2026-03-15-multi-bot-dashboard-design.md` | Multi-bot UI design |
| Telegram Bot Commands | `specs/2026-03-15-telegram-bot-commands-design.md` | Telegram bot command interface |
| Auto-Restart PnL | `specs/2026-03-17-auto-restart-pnl-design.md` | Bot restart + PnL tracking |
| Hedge Dashboard Cleanup | `specs/2026-03-17-hedge-dashboard-cleanup-design.md` | Dashboard cleanup for hedge UI |
| Reconcile Optimization | `specs/2026-03-17-reconcile-optimization-design.md` | Reconciler performance optimization |

---

## Dependency Chain (Critical Path)

```
Security Hardening → v2 Phase 1 Security → AI Swarm v2 → v2 Phase 4 Marketplace
                                                        ↓
Defensive Hedge → Bot Modular Refactor → Cooperative Autonomy → Hedge Full Integration
                          ↓
                  Order Seal & Reconciliation
                          ↓
                  Hedge Fibonacci Range

Phase 1 Pages → Phase 2 SMC-EW → Phase 3 Binance+Telegram → Phase 4 Pricing → Phase 5 QA

UI/UX Overhaul → Advanced Chart → Position Chart Overlay
```
