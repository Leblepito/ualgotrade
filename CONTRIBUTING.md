# Contributing to u2Algo

## Branch Naming

```
feature/short-description    # New features
fix/short-description        # Bug fixes
refactor/short-description   # Code improvements
test/short-description       # Test additions
docs/short-description       # Documentation
chore/short-description      # Maintenance tasks
```

## Commit Convention

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(scope): add new feature
fix(scope): fix specific bug
refactor(scope): improve code without changing behavior
test(scope): add or update tests
docs(scope): documentation changes
chore(scope): maintenance (deps, config, CI)
perf(scope): performance improvement
a11y(scope): accessibility improvement
seo(scope): SEO optimization
```

**Scopes:** `frontend`, `backend`, `ai-engine`, `bot`, `landing`, `analytics`, `i18n`, `ci`, `deps`, `db`, `auth`, `newsletter`, `design`, `pwa`, `lint`, `e2e`, `coverage`

## Pull Request Process

1. Create a feature branch from `main`
2. Make changes with conventional commits
3. Run all checks before PR:
   ```bash
   cd frontend && npm run build && npx jest && npx eslint .
   cd backend && dotnet build && dotnet test
   ```
4. Create PR with this template:

### PR Template

```markdown
## Summary
Brief description of changes (1-3 bullet points)

## Type
- [ ] Feature
- [ ] Bug fix
- [ ] Refactor
- [ ] Test
- [ ] Documentation

## Test Plan
- [ ] Unit tests pass (npx jest)
- [ ] Build passes (npm run build)
- [ ] Lint passes (npx eslint .)
- [ ] E2E tests pass (if UI changed)
- [ ] Bot safety check (if trading code changed)

## Screenshots
(if UI changes)
```

## Development Workflow

This project uses the **Superpowers** skill framework:

```
brainstorming → writing-plans → subagent-driven-development → verification
```

1. **Brainstorm** — Explore intent and design before coding
2. **Plan** — Write spec + implementation plan
3. **Implement** — TDD with subagents for parallel work
4. **Review** — Code review + spec compliance check
5. **Verify** — Build + test + security check before merge

See `docs/superpowers/` for specs and plans.

## Trading Code Rules

Changes to `ai-engine/` or `bots/` require extra caution:

- Run `/u2algo-bot-safety` checklist before deploy
- Verify all 13 bot invariants (see CLAUDE.md)
- Never modify hedge cooldown, kill switch, or order seal logic without review
- Test with paper trading before live deployment

## Code Style

- **TypeScript**: ESLint config in `frontend/eslint.config.mjs`
- **Python**: Standard library conventions, structlog for logging
- **C#**: .NET conventions, Serilog for logging
- **CSS**: Tailwind 4 with CSS custom properties (`--u2-*` tokens in globals.css)
- **i18n**: All user-facing strings via `t("key")` — 6 languages required

## Environment Setup

Copy `.env.example` to `.env` and fill in required values. See README.md for the full environment variables table.
