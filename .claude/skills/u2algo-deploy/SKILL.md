---
name: u2algo-deploy
description: Pre-deploy checklist and Railway deployment for u2Algo services (frontend, backend, ai-engine). Runs build verification, lint, type-check, and test before deploying.
disable-model-invocation: true
---

# u2Algo Deploy

Pre-deploy verification and Railway deployment for u2Algo services.

## Trigger

User says: "deploy", "railway deploy", "deploy et", "canliya al", "ship it", "production push"

## Workflow

### Step 1: Pre-deploy Checks

Run ALL checks in parallel before any deployment:

```bash
# Frontend
cd frontend && npx next build
cd frontend && npx eslint .
cd frontend && npx tsc --noEmit

# Backend (if changes)
cd backend && dotnet build
cd backend && dotnet test

# AI Engine (if changes)
cd ai-engine && python -m pytest
```

### Step 2: Determine What Changed

```bash
git diff --name-only HEAD~1..HEAD
```

Map changed files to services:
- `frontend/**` → frontend service
- `backend/**` → backend service
- `ai-engine/**` → ai-engine service
- `database/**` → check for pending migrations

### Step 3: Confirm with User

Show:
- Which services will be deployed
- Build status for each
- Test results summary
- Any pending database migrations

**ASK the user to confirm before running `railway up`.**

### Step 4: Deploy

```bash
railway up --detach
```

### Step 5: Post-deploy Verification

```bash
# Check deployment status
railway status
railway logs --deployment
```

## Critical Rules

- NEVER deploy if builds fail
- NEVER deploy if tests fail
- ALWAYS confirm with user before `railway up`
- Check for pending database migrations before deploying backend
- Platform is **Railway** — NEVER use Vercel
