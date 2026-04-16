---
name: docker-compose secret handling conventions
description: AUTH_SIGNING_KEY and AI_ENGINE_SECRET use :? fail-fast syntax; postgres port bound to 127.0.0.1; DB credentials still have insecure defaults
type: project
---

As of 2026-03-18:
- `AUTH_SIGNING_KEY` and `AI_ENGINE_SECRET` use `${VAR:?VAR is required}` — compose will fail to start if unset. This is correct.
- Postgres port is `127.0.0.1:5432:5432` — not exposed to 0.0.0.0. Correct.
- `POSTGRES_PASSWORD` defaults to `postgres` via `${DB_PASSWORD:-postgres}`. This is a known weak default for local dev; production must set DB_PASSWORD via .env.

**Why:** Previous version had hardcoded default secrets for signing key and AI engine secret; those were flagged as CRITICAL and fixed.

**How to apply:** Any new secret env var added to docker-compose must use `:?` syntax if it has no safe default, or must be documented as "dev only" if it falls back to a weak value.
