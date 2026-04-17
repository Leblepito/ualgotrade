---
name: u2algo-blueprint-executor
description: >
  Reads and executes superpowers blueprint specs and plans for u2Algo.
  Maps user requests to the correct blueprint, reads spec for design context,
  reads plan for step-by-step TDD execution.

  Trigger on: "execute blueprint", "run plan", "superpowers", "blueprint",
  "follow the plan", "faz baslat", "phase start", "implement from spec",
  "plan calistir", "spec uygula", "blueprint takip et".
---

# u2Algo Blueprint Executor

Every significant feature in u2Algo has a design spec and/or execution plan in `docs/superpowers/`. Find the right blueprint, understand it, execute it systematically.

---

## Step 1: Blueprint Discovery

Match user request to spec/plan pair:

| User Says | Spec | Plan |
|---|---|---|
| bot, trading, order | defensive-hedge-system-design | defensive-hedge-system |
| hedge, dual position | hedge-full-integration-design | hedge-full-integration |
| refactor bot, modular | bot-modular-refactor-design | bot-modular-refactor |
| fibonacci, range | hedge-range-fibonacci-design | hedge-fibonacci-range |
| cooperative, EW+SMC | hedge-ewsmc-cooperative-autonomy-design | hedge-ewsmc-cooperative-autonomy |
| reconcile, order seal | order-seal-reconciliation-design | order-seal-reconciliation-plan |
| manual trade | manual-trading-design | manual-trading |
| position overlay | position-chart-overlay-design | position-chart-overlay-plan |
| SMC optimization | phase2-smc-ew-optimization-design | phase2-smc-ew-optimization-plan |
| Binance, Telegram | phase3-binance-telegram-design | phase3-binance-telegram-plan |
| security, auth, JWT | v2-phase1-security-infrastructure-design | v2-phase1-security-infrastructure |
| testing, pytest | backend-testing-infra-design | backend-testing-infra |
| AI swarm, consensus | v2-phase3-ai-swarm-v2-design | v2-phase3-ai-swarm-v2 |
| UI overhaul | v2-phase2-ui-ux-overhaul-design | v2-phase2-ui-ux-overhaul |
| chart, drawing | v2-phase3b-advanced-chart-design | v2-phase3b-advanced-chart |
| marketplace | v2-phase4-marketplace-subscription-design | phase4-pricing-admin-plan |
| SEO, marketing | seo-marketing-automation-design | seo-marketing-automation |
| WebSocket, realtime | websocket-realtime-design | websocket-realtime |
| COWORK, bridge | cowork-army-bridge-design | cowork-army-phase1-infrastructure |
| E2E, Playwright | — | day1-e2e-test-playwright |

Full index: `.claude/skills/u2algo-feature-builder/references/blueprint-index.md`

All specs: `docs/superpowers/specs/`
All plans: `docs/superpowers/plans/`

---

## Step 2: Read Spec First

1. Read `docs/superpowers/specs/{spec}.md`
2. Extract: architecture decisions, module ordering, constraints, non-goals
3. Note "Depends on:" fields
4. Note database schema changes and API contracts

---

## Step 3: Execute Plan with TDD

1. Read `docs/superpowers/plans/{plan}.md`
2. Plans are structured as **Chunks** (parallel groups) → **Tasks** (sequential) → **Steps** (checkboxes)

### TDD Workflow (MANDATORY per step)
```
1. Write failing test
2. Run test → FAIL
3. Implement feature
4. Run test → PASS
5. Commit: feat/fix/refactor(scope): message
```

### Chunk Rules
- "independent" chunks → can run in parallel (use subagents)
- "Depends on Chunk X" → wait for X to complete
- Within chunk → tasks are sequential

---

## Step 4: Track Progress

Use TodoWrite per chunk/task. Mark complete immediately after each task.

---

## Step 5: Check Dependencies

### Critical Path
```
Security Hardening → v2 Phase 1 Security → AI Swarm v2 → Marketplace
Defensive Hedge → Bot Refactor → Cooperative → Hedge Full Integration
Phase 1 Pages → Phase 2 SMC-EW → Phase 3 Binance → Phase 4 Pricing → Phase 5 QA
UI/UX Overhaul → Advanced Chart → Position Overlay
```

If dependency not met → WARN user, suggest implementing prerequisite first or skipping dependent chunks.

---

## Step 6: Resolve File References

Plans reference `file.py:line-range`. Before applying:
1. Verify file exists
2. Search by function/class name if line numbers shifted
3. "Create:" means new file needed
4. If code changed significantly → warn user, adapt approach

---

## Output Format

```
## Blueprint: [Feature Name]
Spec: docs/superpowers/specs/[file].md
Plan: docs/superpowers/plans/[file].md
Dependencies: [list or None]

### Chunk 1: [Name]
- [x] Task 1 — DONE
- [ ] Task 2 — IN PROGRESS

### Progress: X/Y tasks (Z%)
```
