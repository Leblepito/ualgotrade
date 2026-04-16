---
name: sql_injection_signals
description: signals.py uses parameterized asyncpg queries ($1/$2) so SQL injection is not present, but status enum is unvalidated at API layer
type: project
---

`ai-engine/src/api/endpoints/signals.py` builds dynamic queries using positional asyncpg placeholders ($1, $2, $3).
This is safe against SQL injection — values go through asyncpg parameterization, never string-interpolated into the query body.
However, the `status` query parameter (line 55) accepts any string with no enum validation.
A caller can pass `status=anything` — the query returns 0 rows but there is no 422 response.
This is a WARNING-level issue, not CRITICAL.

**Why:** asyncpg parameterized queries prevent injection. The gap is input validation/UX, not security.
**How to apply:** In future reviews, check that FastAPI Query params for enum-like fields use `Literal` or `Enum` types.
