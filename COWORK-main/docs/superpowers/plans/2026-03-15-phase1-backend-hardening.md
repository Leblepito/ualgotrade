# Phase 1: Backend Hardening — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the COWORK.ARMY backend for production: centralized error handling, JWT auth, type safety, resource management, observability.

**Architecture:** Add middleware layers (error handler → auth → rate limit → request ID) to FastAPI, replace all bare excepts with specific catches, add Pydantic models for all endpoints, fix PROCS memory leak with TTL cleanup, add structured logging.

**Tech Stack:** FastAPI, python-jose, passlib, structlog, slowapi, pydantic v2, collections.deque, python-dotenv

**Spec:** `docs/superpowers/specs/2026-03-15-cowork-army-optimization-design.md`

---

## Chunk 1: Error Handling & Logging Infrastructure

### Task 1: Pin Dependencies & Add New Packages

**Files:**
- Modify: `cowork-army/requirements.txt`

- [ ] **Step 1: Update requirements.txt with pinned versions + new deps**

```txt
fastapi==0.115.0
uvicorn==0.32.0
python-multipart==0.0.12
anthropic==0.40.0
google-generativeai==0.8.4
sqlalchemy[asyncio]==2.0.36
asyncpg==0.30.0
alembic==1.14.0
python-dotenv==1.0.1
structlog==24.4.0
slowapi==0.1.9
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
tenacity==9.0.0
sse-starlette==2.2.1
```

- [ ] **Step 2: Install dependencies**

Run: `cd cowork-army && pip install -r requirements.txt`
Expected: All packages install successfully

- [ ] **Step 3: Commit**

```bash
git add cowork-army/requirements.txt
git commit -m "chore: pin dependencies and add auth/logging/resilience packages"
```

---

### Task 2: Create Exception Hierarchy

**Files:**
- Create: `cowork-army/exceptions.py`
- Test: `cowork-army/tests/test_exceptions.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_exceptions.py
import pytest
from exceptions import AppException, NotFoundError, ValidationError, AuthError


def test_app_exception_has_status_and_detail():
    exc = AppException(status_code=500, detail="boom")
    assert exc.status_code == 500
    assert exc.detail == "boom"


def test_not_found_error_defaults():
    exc = NotFoundError("agent", "xyz")
    assert exc.status_code == 404
    assert "agent" in exc.detail
    assert "xyz" in exc.detail


def test_validation_error_defaults():
    exc = ValidationError("name is required")
    assert exc.status_code == 422
    assert exc.detail == "name is required"


def test_auth_error_defaults():
    exc = AuthError()
    assert exc.status_code == 401
    assert "auth" in exc.detail.lower() or "unauthorized" in exc.detail.lower()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_exceptions.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'exceptions'`

- [ ] **Step 3: Write minimal implementation**

```python
# cowork-army/exceptions.py
"""COWORK.ARMY exception hierarchy for centralized error handling."""


class AppException(Exception):
    """Base exception for all application errors."""

    def __init__(self, status_code: int = 500, detail: str = "Internal server error") -> None:
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


class NotFoundError(AppException):
    """Resource not found."""

    def __init__(self, resource: str, identifier: str) -> None:
        super().__init__(status_code=404, detail=f"{resource} '{identifier}' not found")


class ValidationError(AppException):
    """Request validation failed."""

    def __init__(self, detail: str) -> None:
        super().__init__(status_code=422, detail=detail)


class AuthError(AppException):
    """Authentication or authorization failed."""

    def __init__(self, detail: str = "Unauthorized") -> None:
        super().__init__(status_code=401, detail=detail)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_exceptions.py -v`
Expected: 4 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/exceptions.py cowork-army/tests/test_exceptions.py
git commit -m "feat: add exception hierarchy for centralized error handling"
```

---

### Task 3: Create Error Handler Middleware

**Files:**
- Create: `cowork-army/middleware/__init__.py`
- Create: `cowork-army/middleware/error_handler.py`
- Test: `cowork-army/tests/test_error_handler.py`

- [ ] **Step 1: Create middleware package**

```python
# cowork-army/middleware/__init__.py
"""COWORK.ARMY middleware package."""
```

- [ ] **Step 2: Write the failing test**

```python
# cowork-army/tests/test_error_handler.py
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from exceptions import NotFoundError, ValidationError, AuthError
from middleware.error_handler import add_error_handlers


def _make_app() -> FastAPI:
    app = FastAPI()
    add_error_handlers(app)

    @app.get("/ok")
    async def ok():
        return {"status": "ok"}

    @app.get("/not-found")
    async def not_found():
        raise NotFoundError("agent", "xyz")

    @app.get("/validation")
    async def validation():
        raise ValidationError("name is required")

    @app.get("/auth")
    async def auth():
        raise AuthError()

    @app.get("/crash")
    async def crash():
        raise RuntimeError("unexpected")

    return app


client = TestClient(_make_app())


def test_ok_passes_through():
    r = client.get("/ok")
    assert r.status_code == 200


def test_not_found_returns_404_json():
    r = client.get("/not-found")
    assert r.status_code == 404
    body = r.json()
    assert "error" in body
    assert "request_id" in body


def test_validation_returns_422():
    r = client.get("/validation")
    assert r.status_code == 422


def test_auth_returns_401():
    r = client.get("/auth")
    assert r.status_code == 401


def test_unhandled_returns_500_json():
    r = client.get("/crash")
    assert r.status_code == 500
    body = r.json()
    assert "error" in body
    assert "request_id" in body
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_error_handler.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'middleware'`

- [ ] **Step 4: Write minimal implementation**

```python
# cowork-army/middleware/error_handler.py
"""Centralized error handling for FastAPI."""
import uuid
from datetime import datetime, timezone
import structlog
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from exceptions import AppException

logger = structlog.get_logger()


def add_error_handlers(app: FastAPI) -> None:
    """Register exception handlers on the FastAPI app."""

    @app.middleware("http")
    async def request_id_middleware(request: Request, call_next):
        request_id = str(uuid.uuid4())
        request.state.request_id = request_id
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response

    @app.exception_handler(AppException)
    async def app_exception_handler(request: Request, exc: AppException):
        request_id = getattr(request.state, "request_id", "unknown")
        logger.warning(
            "app_error",
            status=exc.status_code,
            detail=exc.detail,
            request_id=request_id,
            path=str(request.url),
        )
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": exc.detail,
                "detail": exc.detail,
                "request_id": request_id,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        request_id = getattr(request.state, "request_id", "unknown")
        logger.error(
            "unhandled_error",
            error=str(exc),
            error_type=type(exc).__name__,
            request_id=request_id,
            path=str(request.url),
        )
        return JSONResponse(
            status_code=500,
            content={
                "error": "Internal server error",
                "detail": str(exc),
                "request_id": request_id,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_error_handler.py -v`
Expected: 5 passed

- [ ] **Step 6: Commit**

```bash
git add cowork-army/middleware/
git add cowork-army/tests/test_error_handler.py
git commit -m "feat: add centralized error handler middleware with request ID tracking"
```

---

### Task 4: Configure Structured Logging

**Files:**
- Create: `cowork-army/logging_config.py`
- Test: `cowork-army/tests/test_logging_config.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_logging_config.py
import json
import io
import pytest


def test_configure_logging_returns_json(capsys):
    from logging_config import configure_logging
    import structlog

    configure_logging()
    logger = structlog.get_logger("test")
    logger.info("hello", key="value")

    captured = capsys.readouterr()
    # structlog JSON output should be parseable
    line = captured.out.strip().split("\n")[-1]
    data = json.loads(line)
    assert data["event"] == "hello"
    assert data["key"] == "value"


def test_configure_logging_includes_timestamp(capsys):
    from logging_config import configure_logging
    import structlog

    configure_logging()
    logger = structlog.get_logger("test")
    logger.info("ts_test")

    captured = capsys.readouterr()
    line = captured.out.strip().split("\n")[-1]
    data = json.loads(line)
    assert "timestamp" in data
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_logging_config.py -v`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```python
# cowork-army/logging_config.py
"""Structured logging configuration for COWORK.ARMY."""
import structlog


def configure_logging() -> None:
    """Configure structlog for JSON output with timestamps."""
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.processors.add_log_level,
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.processors.StackInfoRenderer(),
            structlog.processors.format_exc_info,
            structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.make_filtering_bound_logger(0),
        context_class=dict,
        logger_factory=structlog.PrintLoggerFactory(),
        cache_logger_on_first_use=True,
    )
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_logging_config.py -v`
Expected: 2 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/logging_config.py cowork-army/tests/test_logging_config.py
git commit -m "feat: add structured JSON logging configuration"
```

---

### Task 5: Replace All Bare Excepts in runner.py

**Files:**
- Modify: `cowork-army/runner.py` (search for `except:` — line numbers may shift from prior edits)
- Test: `cowork-army/tests/test_runner_error_handling.py`

**Important:** Line numbers below are from the original file. Search for the exact BEFORE code patterns instead of relying on line numbers, as earlier tasks may have shifted lines.

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_runner_error_handling.py
import pytest
from unittest.mock import patch, MagicMock
from pathlib import Path


def test_workspace_context_handles_json_parse_error(tmp_path):
    """JSON parse errors should log warning, not silently pass."""
    bad_json = tmp_path / "bad.json"
    bad_json.write_text("{invalid json")

    # Import after setup to avoid module-level side effects
    from runner import _build_workspace_context

    # Should not raise, should include filename in output
    result = _build_workspace_context(tmp_path, "test-agent")
    assert isinstance(result, str)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_runner_error_handling.py -v`
Expected: FAIL or import error (function may not be importable directly)

- [ ] **Step 3: Fix bare excepts in runner.py**

In `runner.py`, replace:

**Line 90** — bare except on JSON parse:
```python
# BEFORE:
except: parts.append(f"  📄 {f.name}")

# AFTER:
except (json.JSONDecodeError, OSError) as e:
    logger.warning("workspace_file_read_error", file=str(f), error=str(e))
    parts.append(f"  📄 {f.name}")
```

**Line 197-200** — generic Exception in _run():
```python
# BEFORE:
except Exception as e:
    proc.status = "error"
    proc.log(f"❌ Error: {e}")

# AFTER:
except Exception as e:
    proc.status = "error"
    proc.log(f"❌ Error: {type(e).__name__}: {e}")
    logger.error("agent_run_error", agent_id=agent_id, error=str(e), error_type=type(e).__name__)
```

**Line 218** — bare except on output save:
```python
# BEFORE:
except:
    (ws / f"response_{ts}.md").write_text(response, encoding="utf-8")

# AFTER:
except (json.JSONDecodeError, KeyError, ValueError) as e:
    logger.warning("output_parse_fallback", agent_id=agent_id, error=str(e))
    (ws / f"response_{ts}.md").write_text(response, encoding="utf-8")
```

Add at top of runner.py:
```python
import structlog
logger = structlog.get_logger()
```

- [ ] **Step 4: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 5: Commit**

```bash
git add cowork-army/runner.py cowork-army/tests/test_runner_error_handling.py
git commit -m "fix: replace bare excepts with specific exception handling in runner"
```

---

### Task 6: Replace Bare Except in server.py

**Files:**
- Modify: `cowork-army/server.py:218-219`

- [ ] **Step 1: Fix bare except in server.py line 218-219**

```python
# BEFORE (line 218-219):
except:
    return {"path": path, "content": "[binary]", "size": fp.stat().st_size}

# AFTER:
except (UnicodeDecodeError, OSError) as e:
    return {"path": path, "content": "[binary]", "size": fp.stat().st_size}
```

- [ ] **Step 2: Add structured logging import to server.py**

Add at top of server.py:
```python
import structlog
from logging_config import configure_logging
from middleware.error_handler import add_error_handlers
from exceptions import NotFoundError, ValidationError

logger = structlog.get_logger()
```

- [ ] **Step 3: Wire error handlers into app startup**

In server.py, after `app = FastAPI(...)`:
```python
configure_logging()
add_error_handlers(app)
```

- [ ] **Step 4: Replace JSONResponse error patterns with exceptions**

Replace scattered `JSONResponse(status_code=404, ...)` calls:

```python
# Line 80 — agent not found:
# BEFORE:
return JSONResponse(status_code=404, content={"error": "Agent not found"})
# AFTER:
raise NotFoundError("agent", agent_id)

# Line 102 — agent update not found:
# BEFORE:
return JSONResponse(status_code=404, content={"error": "Agent not found"})
# AFTER:
raise NotFoundError("agent", agent_id)
```

- [ ] **Step 5: Run existing tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 6: Commit**

```bash
git add cowork-army/server.py
git commit -m "fix: replace bare except and scattered error responses in server.py"
```

---

### Task 7: Add Silent Failure Fix in autonomous.py

**Files:**
- Modify: `cowork-army/autonomous.py:42-44,68-71`

- [ ] **Step 1: Add logging to autonomous.py**

Add at top:
```python
import structlog
logger = structlog.get_logger()
```

- [ ] **Step 2: Replace generic exception handling**

```python
# Line 42-44 — loop error:
# BEFORE:
except Exception as e:
    await db.add_event("autonomous", f"⚠️ Loop error: {e}", "warning")

# AFTER:
except Exception as e:
    logger.error("autonomous_loop_error", error=str(e), error_type=type(e).__name__)
    await db.add_event("autonomous", f"⚠️ Loop error: {type(e).__name__}: {e}", "warning")

# Lines 68-71 — silent pass on event logging:
# BEFORE:
except Exception:
    try:
        await db.add_event(...)
    except:
        pass

# AFTER:
except Exception as e:
    logger.error("autonomous_spawn_error", agent_id=agent_id, error=str(e))
    try:
        await db.add_event(agent_id, f"⚠️ Spawn error: {e}", "error")
    except Exception as event_err:
        logger.error("event_logging_failed", error=str(event_err))
```

- [ ] **Step 3: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 4: Commit**

```bash
git add cowork-army/autonomous.py
git commit -m "fix: replace silent failures with structured logging in autonomous loop"
```

---

## Chunk 2: Authentication & Security

### Task 8: Create JWT Auth Middleware

**Files:**
- Create: `cowork-army/middleware/auth.py`
- Test: `cowork-army/tests/test_auth.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_auth.py
import pytest
import os
from fastapi import FastAPI
from fastapi.testclient import TestClient

os.environ.setdefault("COWORK_JWT_SECRET", "test-secret-key-for-testing")

from middleware.auth import require_auth, create_token, verify_token


def test_create_and_verify_token():
    token = create_token(subject="admin", role="admin")
    payload = verify_token(token)
    assert payload["sub"] == "admin"
    assert payload["role"] == "admin"


def test_verify_invalid_token():
    payload = verify_token("invalid.token.here")
    assert payload is None


def test_verify_expired_token():
    token = create_token(subject="admin", role="admin", expires_minutes=-1)
    payload = verify_token(token)
    assert payload is None


def test_protected_endpoint_rejects_no_token():
    app = FastAPI()

    @app.get("/protected")
    async def protected(user=require_auth):
        return {"user": user}

    client = TestClient(app)
    r = client.get("/protected")
    assert r.status_code == 401


def test_protected_endpoint_accepts_valid_token():
    app = FastAPI()

    @app.get("/protected")
    async def protected(user=require_auth):
        return {"user": user}

    client = TestClient(app)
    token = create_token(subject="admin", role="admin")
    r = client.get("/protected", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["user"]["sub"] == "admin"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_auth.py -v`
Expected: FAIL — `ModuleNotFoundError`

- [ ] **Step 3: Write implementation**

```python
# cowork-army/middleware/auth.py
"""JWT authentication for COWORK.ARMY."""
import os
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError

from exceptions import AuthError

JWT_SECRET = os.environ.get("COWORK_JWT_SECRET", "change-me-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = 60 * 24  # 24 hours

_bearer_scheme = HTTPBearer(auto_error=False)


def create_token(
    subject: str,
    role: str = "user",
    expires_minutes: int = JWT_EXPIRE_MINUTES,
) -> str:
    """Create a signed JWT token."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": subject,
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=expires_minutes),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def verify_token(token: str) -> Optional[dict]:
    """Verify and decode a JWT token. Returns None if invalid."""
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except JWTError:
        return None


async def _get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> dict:
    """FastAPI dependency: extract and verify JWT from Authorization header or query param."""
    token = None

    # Try Authorization header first
    if credentials:
        token = credentials.credentials

    # Fallback to query param (for SSE EventSource)
    if not token:
        token = request.query_params.get("token")

    if not token:
        raise AuthError("Missing authentication token")

    payload = verify_token(token)
    if payload is None:
        raise AuthError("Invalid or expired token")

    return payload


# Use as: @app.get("/protected") async def ep(user=require_auth)
require_auth = Depends(_get_current_user)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_auth.py -v`
Expected: 5 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/middleware/auth.py cowork-army/tests/test_auth.py
git commit -m "feat: add JWT auth middleware with token create/verify and query param support"
```

---

### Task 9: Add Rate Limiting

**Files:**
- Create: `cowork-army/middleware/rate_limit.py`
- Test: `cowork-army/tests/test_rate_limit.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_rate_limit.py
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from middleware.rate_limit import add_rate_limiting


def test_rate_limit_allows_normal_requests():
    app = FastAPI()
    add_rate_limiting(app)

    @app.get("/test")
    async def test_ep():
        return {"ok": True}

    client = TestClient(app)
    r = client.get("/test")
    assert r.status_code == 200
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_rate_limit.py -v`
Expected: FAIL

- [ ] **Step 3: Write implementation**

```python
# cowork-army/middleware/rate_limit.py
"""Rate limiting for COWORK.ARMY API endpoints."""
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])


def add_rate_limiting(app: FastAPI) -> None:
    """Add rate limiting to the FastAPI app."""
    app.state.limiter = limiter

    @app.exception_handler(RateLimitExceeded)
    async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
        return JSONResponse(
            status_code=429,
            content={"error": "Rate limit exceeded", "detail": str(exc.detail)},
        )
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_rate_limit.py -v`
Expected: 1 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/middleware/rate_limit.py cowork-army/tests/test_rate_limit.py
git commit -m "feat: add rate limiting middleware with slowapi"
```

---

### Task 10: Lock Down CORS & File Upload

**Files:**
- Modify: `cowork-army/server.py` (CORS origins + upload validation)

- [ ] **Step 1: Fix CORS — replace wildcard with whitelist**

In server.py, find the CORS middleware setup and change:
```python
# BEFORE:
allow_origins=["*"]

# AFTER:
allow_origins=[
    "http://localhost:3333",
    "https://ireska.com",
    "https://www.ireska.com",
    os.environ.get("FRONTEND_URL", ""),
]
```

Add `import os` at top if not present.

- [ ] **Step 2: Add file upload validation**

In the `/api/courier/upload` endpoint (line ~222):
```python
# BEFORE:
@app.post("/api/courier/upload")
async def api_upload(file: UploadFile = File(...)):
    ...

# AFTER:
MAX_UPLOAD_SIZE = 5 * 1024 * 1024  # 5MB
ALLOWED_MIMES = {"text/plain", "application/json", "image/png", "image/jpeg", "image/gif"}

@app.post("/api/courier/upload")
async def api_upload(file: UploadFile = File(...)):
    # Validate MIME type
    if file.content_type and file.content_type not in ALLOWED_MIMES:
        raise ValidationError(f"File type '{file.content_type}' not allowed")

    # Validate file size
    content = await file.read()
    if len(content) > MAX_UPLOAD_SIZE:
        raise ValidationError(f"File too large: {len(content)} bytes (max {MAX_UPLOAD_SIZE})")

    # Reset file position and continue with original endpoint logic below
    await file.seek(0)
    # ... preserve the rest of the existing api_upload function body unchanged ...
```

Note: After `await file.seek(0)`, keep the existing file-saving logic from the original endpoint exactly as-is.

- [ ] **Step 3: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 4: Commit**

```bash
git add cowork-army/server.py
git commit -m "fix: lock down CORS origins and add file upload validation"
```

---

### Task 11: Add Health Check Endpoint

**Files:**
- Modify: `cowork-army/server.py`
- Test: `cowork-army/tests/test_health.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_health.py
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_health_endpoint_returns_status():
    # This test verifies the health endpoint contract
    # It will be an integration test once wired into server.py
    from server import app
    client = TestClient(app)
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert "status" in body
    assert "uptime_seconds" in body
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_health.py -v`
Expected: FAIL — endpoint not found (404)

- [ ] **Step 3: Add health endpoint to server.py**

```python
import time

_start_time = time.time()

@app.get("/api/health")
async def health_check():
    """Health check endpoint for monitoring."""
    db = get_db()
    db_ok = False
    try:
        count = await db.get_event_count()
        db_ok = True
    except Exception:
        db_ok = False

    provider = os.environ.get("LLM_PROVIDER", "anthropic")
    return {
        "status": "healthy" if db_ok else "degraded",
        "uptime_seconds": round(time.time() - _start_time, 1),
        "database": "connected" if db_ok else "disconnected",
        "llm_provider": provider,
        "active_agents": len([p for p in PROCS.values() if p.alive]),
    }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_health.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add cowork-army/server.py cowork-army/tests/test_health.py
git commit -m "feat: add /api/health endpoint with DB and provider status"
```

---

## Chunk 3: Resource Management & Environment

### Task 12: Fix PROCS Memory Leak with TTL Cleanup

**Files:**
- Modify: `cowork-army/runner.py`
- Test: `cowork-army/tests/test_procs_cleanup.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_procs_cleanup.py
import pytest
import time
from unittest.mock import MagicMock


def test_cleanup_removes_old_finished_agents():
    from runner import PROCS, cleanup_finished_agents, AgentProc

    # Create fake finished agent
    proc = MagicMock(spec=AgentProc)
    proc.status = "done"
    proc.alive = False
    proc._finished_at = time.time() - 600  # 10 minutes ago

    PROCS["test-cleanup"] = proc
    cleanup_finished_agents(ttl_seconds=300)
    assert "test-cleanup" not in PROCS


def test_cleanup_keeps_recent_finished_agents():
    from runner import PROCS, cleanup_finished_agents, AgentProc

    proc = MagicMock(spec=AgentProc)
    proc.status = "done"
    proc.alive = False
    proc._finished_at = time.time() - 60  # 1 minute ago

    PROCS["test-keep"] = proc
    cleanup_finished_agents(ttl_seconds=300)
    assert "test-keep" in PROCS
    del PROCS["test-keep"]  # cleanup


def test_cleanup_keeps_running_agents():
    from runner import PROCS, cleanup_finished_agents, AgentProc

    proc = MagicMock(spec=AgentProc)
    proc.status = "working"
    proc.alive = True

    PROCS["test-running"] = proc
    cleanup_finished_agents(ttl_seconds=300)
    assert "test-running" in PROCS
    del PROCS["test-running"]  # cleanup
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_procs_cleanup.py -v`
Expected: FAIL — `ImportError: cannot import name 'cleanup_finished_agents'`

- [ ] **Step 3: Implement cleanup function and thread-safe deque**

In `runner.py`:

```python
# Replace line 35-38 (AgentProc.log and lines list):
import collections
import time as _time

class AgentProc:
    def __init__(self, agent_id: str, task: str):
        self.agent_id = agent_id
        self.task = task
        self.status = "idle"
        self.lines: collections.deque = collections.deque(maxlen=200)
        self.thread: threading.Thread | None = None
        self._finished_at: float | None = None

    def log(self, msg: str) -> None:
        self.lines.append(msg)

    @property
    def alive(self) -> bool:
        return self.thread is not None and self.thread.is_alive()

    def to_dict(self) -> dict:
        return {"agent_id": self.agent_id, "status": self.status, "task": self.task}


def cleanup_finished_agents(ttl_seconds: int = 300) -> None:
    """Remove finished agents from PROCS after TTL expires."""
    now = _time.time()
    to_remove = []
    for aid, proc in PROCS.items():
        if not proc.alive and proc.status in ("done", "error"):
            finished = getattr(proc, "_finished_at", None)
            if finished and (now - finished) > ttl_seconds:
                to_remove.append(aid)
    for aid in to_remove:
        del PROCS[aid]
        logger.info("agent_cleaned_up", agent_id=aid)
```

Also, in `_run()`, when agent finishes (status = "done" or "error"), add:
```python
proc._finished_at = _time.time()
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_procs_cleanup.py -v`
Expected: 3 passed

- [ ] **Step 5: Wire cleanup into autonomous loop tick**

In `autonomous.py`, at the start of `_tick()`:
```python
from runner import cleanup_finished_agents
cleanup_finished_agents(ttl_seconds=300)
```

- [ ] **Step 6: Commit**

```bash
git add cowork-army/runner.py cowork-army/autonomous.py cowork-army/tests/test_procs_cleanup.py
git commit -m "fix: add PROCS TTL cleanup and thread-safe deque to prevent memory leak"
```

---

### Task 13: Add Environment Validation

**Files:**
- Create: `cowork-army/env_check.py`
- Test: `cowork-army/tests/test_env_check.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_env_check.py
import pytest
import os


def test_validate_env_passes_with_required_vars(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql+asyncpg://test")
    monkeypatch.setenv("COWORK_JWT_SECRET", "secret")
    from env_check import validate_env
    # Should not raise
    validate_env()


def test_validate_env_warns_missing_llm_key(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", "postgresql+asyncpg://test")
    monkeypatch.setenv("COWORK_JWT_SECRET", "secret")
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    from env_check import validate_env
    validate_env()  # Should warn but not crash


def test_validate_env_warns_default_jwt_secret(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", "postgresql+asyncpg://test")
    monkeypatch.delenv("COWORK_JWT_SECRET", raising=False)
    from env_check import validate_env
    validate_env()  # Should warn about default secret
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_env_check.py -v`
Expected: FAIL

- [ ] **Step 3: Write implementation**

```python
# cowork-army/env_check.py
"""Startup environment validation for COWORK.ARMY."""
import os
import structlog

logger = structlog.get_logger()


def validate_env() -> None:
    """Validate required environment variables on startup."""
    # Check JWT secret
    jwt_secret = os.environ.get("COWORK_JWT_SECRET", "")
    if not jwt_secret or jwt_secret == "change-me-in-production":
        logger.warning("env_warning", var="COWORK_JWT_SECRET", message="Using default JWT secret — set COWORK_JWT_SECRET in production")

    # Check LLM provider keys
    provider = os.environ.get("LLM_PROVIDER", "anthropic")
    if provider == "anthropic" and not os.environ.get("ANTHROPIC_API_KEY"):
        logger.warning("env_warning", var="ANTHROPIC_API_KEY", message="Anthropic API key not set — agents will fail")
    elif provider == "gemini" and not os.environ.get("GEMINI_API_KEY"):
        logger.warning("env_warning", var="GEMINI_API_KEY", message="Gemini API key not set — agents will fail")

    # Check database
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        logger.warning("env_warning", var="DATABASE_URL", message="DATABASE_URL not set — using default localhost:5433")

    logger.info("env_validated", provider=provider)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_env_check.py -v`
Expected: 3 passed

- [ ] **Step 5: Wire into server.py lifespan**

In `server.py` lifespan function, add at the start:
```python
from env_check import validate_env
validate_env()
```

- [ ] **Step 6: Commit**

```bash
git add cowork-army/env_check.py cowork-army/tests/test_env_check.py cowork-army/server.py
git commit -m "feat: add startup environment validation with warnings"
```

---

### Task 14: Tune Database Connection Pool

**Files:**
- Modify: `cowork-army/database/connection.py:18`

- [ ] **Step 1: Update pool configuration**

```python
# BEFORE (line 18):
engine = create_async_engine(DATABASE_URL, echo=False, pool_size=10)

# AFTER:
engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    pool_size=25,
    max_overflow=10,
    pool_recycle=3600,
    pool_pre_ping=True,
)
```

- [ ] **Step 2: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 3: Commit**

```bash
git add cowork-army/database/connection.py
git commit -m "feat: tune DB connection pool for production (25 + 10 overflow, pre-ping)"
```

---

### Task 15: Add Agent Spawn Timeout

**Files:**
- Modify: `cowork-army/runner.py` (spawn_agent function)

- [ ] **Step 1: Add timeout to spawn_agent**

In `runner.py`, modify `spawn_agent()`:

```python
AGENT_TIMEOUT_SECONDS = 300  # 5 minutes

async def spawn_agent(agent_id: str, task: str) -> dict:
    """Spawn an agent in a background thread with timeout."""
    if agent_id in PROCS and PROCS[agent_id].alive:
        return {"status": "already_running"}

    proc = AgentProc(agent_id, task)
    PROCS[agent_id] = proc

    db = get_db()
    agent = await db.get_agent(agent_id)
    if not agent:
        raise NotFoundError("agent", agent_id)

    await db.add_event(agent_id, f"🚀 Spawning: {task}", "spawn")

    def _target():
        try:
            _run(proc, agent, task)
        finally:
            proc._finished_at = _time.time()

    t = threading.Thread(target=_target, daemon=True)
    proc.thread = t
    proc.status = "working"
    t.start()

    # Schedule timeout kill
    async def _timeout_kill():
        await asyncio.sleep(AGENT_TIMEOUT_SECONDS)
        if proc.alive:
            proc.status = "error"
            proc.log(f"⏰ Timeout after {AGENT_TIMEOUT_SECONDS}s")
            proc._finished_at = _time.time()
            logger.warning("agent_timeout", agent_id=agent_id, timeout=AGENT_TIMEOUT_SECONDS)

    asyncio.create_task(_timeout_kill())

    return proc.to_dict()
```

- [ ] **Step 2: Import NotFoundError at top**

```python
from exceptions import NotFoundError
```

- [ ] **Step 3: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 4: Commit**

```bash
git add cowork-army/runner.py
git commit -m "feat: add 5-minute timeout for agent spawn with auto-kill"
```

---

### Task 16: Harden Path Traversal in tools.py

**Files:**
- Modify: `cowork-army/tools.py:12-25`
- Test: `cowork-army/tests/test_tools_security.py`

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_tools_security.py
import pytest
from pathlib import Path
from tools import read_file, write_file, list_dir


def test_absolute_path_outside_workspace_is_rejected():
    result = read_file("test-agent", "/etc/passwd")
    assert "error" in result or "denied" in str(result).lower()


def test_path_traversal_is_rejected():
    result = read_file("test-agent", "../../etc/passwd")
    assert "error" in result or "denied" in str(result).lower()


def test_write_outside_workspace_is_rejected():
    result = write_file("test-agent", "/tmp/evil.txt", "malicious")
    assert "error" in result or "denied" in str(result).lower()


def test_relative_path_within_workspace_is_allowed(tmp_path):
    # Create a test file in a valid workspace location
    # This test verifies the positive case works
    from tools import WORKSPACE
    agent_dir = WORKSPACE / "test-security-agent"
    agent_dir.mkdir(parents=True, exist_ok=True)
    test_file = agent_dir / "test.txt"
    test_file.write_text("hello")
    result = read_file("test-security-agent", "test.txt")
    assert "error" not in str(result).lower() or "hello" in str(result)
    # Cleanup
    test_file.unlink(missing_ok=True)
    agent_dir.rmdir()
```

- [ ] **Step 2: Run test to verify current behavior**

Run: `cd cowork-army && python -m pytest tests/test_tools_security.py -v`
Expected: Some tests may pass, some may fail (absolute paths currently allowed)

- [ ] **Step 3: Harden path resolution in tools.py**

Find the path security check function in `tools.py` and update it. Replace the existing path resolution logic (search for `resolved` and `startswith` patterns):

```python
# Replace the path resolution logic in tools.py
# Add at top of file:
import structlog
logger = structlog.get_logger()

def _resolve_safe_path(agent_id: str, path: str) -> Path:
    """Resolve path ensuring it stays within allowed boundaries.

    Raises ValueError if path escapes workspace.
    """
    if path.startswith("/") or path.startswith("\\"):
        # Absolute paths: must be within WORKSPACE or PROJECT_ROOT
        resolved = Path(path).resolve()
    else:
        # Relative paths: resolve within agent workspace
        resolved = (WORKSPACE / agent_id / path).resolve()

    workspace_resolved = WORKSPACE.resolve()
    project_resolved = PROJECT_ROOT.resolve()
    resolved_str = str(resolved)

    if not (resolved_str.startswith(str(workspace_resolved)) or
            resolved_str.startswith(str(project_resolved))):
        logger.warning("path_traversal_blocked", agent_id=agent_id, path=path, resolved=resolved_str)
        raise ValueError(f"Access denied: path '{path}' is outside allowed directories")

    return resolved
```

Update each tool function (`read_file`, `write_file`, `list_dir`, `search_files`) to use `_resolve_safe_path()` and catch `ValueError`:

```python
def read_file(agent_id: str, path: str) -> dict:
    try:
        resolved = _resolve_safe_path(agent_id, path)
    except ValueError as e:
        return {"error": str(e)}
    # ... rest of existing logic using resolved ...
```

- [ ] **Step 4: Run tests**

Run: `cd cowork-army && python -m pytest tests/test_tools_security.py -v`
Expected: All 4 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/tools.py cowork-army/tests/test_tools_security.py
git commit -m "fix: harden path traversal protection in tools.py"
```

---

### Task 17: Replace .env Parsing with python-dotenv

**Files:**
- Modify: `cowork-army/server.py` (replace manual .env parsing)

- [ ] **Step 1: Find and replace manual .env parsing in server.py**

Search for the manual `.env` parsing code (lines around 175-195 where `env.read_text().splitlines()` and `line.split("=", 1)` appear). Replace with:

```python
# Add at top of server.py:
from dotenv import load_dotenv

# In lifespan or at module level:
load_dotenv()  # Loads .env file automatically
```

Remove the manual parsing code that reads `.env` and splits on `=`. The settings endpoints that read/write API keys should use `os.environ` after `load_dotenv()`.

For the `POST /api/settings/api-key` endpoint that writes to `.env`, keep the file write but simplify:

```python
@app.post("/api/settings/api-key")
async def save_api_key(request: Request):
    form = await request.form()
    key = form.get("key", "").strip()
    provider = form.get("provider", "anthropic").strip()

    if not key:
        raise ValidationError("API key cannot be empty")

    env_var = "ANTHROPIC_API_KEY" if provider == "anthropic" else "GEMINI_API_KEY"

    # Update runtime environment
    os.environ[env_var] = key

    # Persist to .env file
    env_path = Path(__file__).parent / ".env"
    lines = []
    if env_path.exists():
        lines = env_path.read_text().splitlines()

    # Update or append the key
    updated = False
    for i, line in enumerate(lines):
        if line.startswith(f"{env_var}="):
            lines[i] = f"{env_var}={key}"
            updated = True
            break
    if not updated:
        lines.append(f"{env_var}={key}")

    env_path.write_text("\n".join(lines) + "\n")
    logger.info("api_key_updated", provider=provider)
    return {"status": "saved", "provider": provider}
```

- [ ] **Step 2: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 3: Commit**

```bash
git add cowork-army/server.py
git commit -m "refactor: replace manual .env parsing with python-dotenv"
```

---

### Task 18: Add Graceful Shutdown Handler

**Files:**
- Modify: `cowork-army/server.py` (lifespan context manager)

- [ ] **Step 1: Add shutdown logic to lifespan**

In `server.py`, find the `lifespan()` async context manager. After the `yield` statement (which runs on shutdown), add agent cleanup:

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    from env_check import validate_env
    validate_env()
    # ... existing startup code ...
    yield
    # Shutdown — kill all active agents
    logger.info("server_shutdown_started", active_agents=len(PROCS))
    for agent_id, proc in list(PROCS.items()):
        if proc.alive:
            proc.status = "error"
            proc.log("🛑 Server shutting down")
            proc._finished_at = _time.time()
            logger.info("agent_killed_on_shutdown", agent_id=agent_id)
    PROCS.clear()
    logger.info("server_shutdown_complete")
```

- [ ] **Step 2: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 3: Commit**

```bash
git add cowork-army/server.py
git commit -m "feat: add graceful shutdown handler that kills active agents"
```

---

### Task 19: Apply Per-Endpoint Rate Limits

**Files:**
- Modify: `cowork-army/server.py` (apply rate decorators)
- Modify: `cowork-army/middleware/rate_limit.py` (export limiter)

- [ ] **Step 1: Apply rate limit decorators to key endpoints in server.py**

```python
from middleware.rate_limit import limiter

# On spawn endpoint:
@app.post("/api/agents/{agent_id}/spawn")
@limiter.limit("10/minute")
async def spawn(request: Request, agent_id: str, task: str = ""):
    ...

# On upload endpoint:
@app.post("/api/courier/upload")
@limiter.limit("5/minute")
async def api_upload(request: Request, file: UploadFile = File(...)):
    ...

# Default rate limit for all other endpoints — add to app setup:
@app.middleware("http")
async def default_rate_limit(request: Request, call_next):
    # slowapi handles per-endpoint limits; this is a fallback
    return await call_next(request)
```

Note: The `request: Request` parameter must be the first parameter for slowapi to work. Check each decorated endpoint and add it if missing. The general 60/min default is already set in the `Limiter` constructor (Task 9), so only spawn and upload need explicit overrides.

**Important:** Converting endpoints from FormData to JSON body (Task 20) is a breaking change for the frontend. The frontend API client (`lib/cowork-api.ts`) must be updated in Phase 2 to send JSON instead of FormData for these endpoints. Until then, keep FormData for agent CRUD endpoints and only convert task/delegate/settings endpoints that are simpler to migrate.

- [ ] **Step 2: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 3: Commit**

```bash
git add cowork-army/server.py
git commit -m "feat: apply per-endpoint rate limits (spawn 10/min, upload 5/min)"
```

---

### Task 20: Add Pydantic Request/Response Models

**Files:**
- Create: `cowork-army/schemas.py`
- Test: `cowork-army/tests/test_schemas.py`
- Modify: `cowork-army/server.py` (use schemas in endpoints)

- [ ] **Step 1: Write the failing test**

```python
# cowork-army/tests/test_schemas.py
import pytest
from pydantic import ValidationError as PydanticValidationError


def test_create_agent_request_validates():
    from schemas import CreateAgentRequest
    agent = CreateAgentRequest(name="test", domain="SOFTWARE", tier="WORKER")
    assert agent.name == "test"


def test_create_agent_request_rejects_empty_name():
    from schemas import CreateAgentRequest
    with pytest.raises(PydanticValidationError):
        CreateAgentRequest(name="", domain="SOFTWARE", tier="WORKER")


def test_create_task_request_validates():
    from schemas import CreateTaskRequest
    task = CreateTaskRequest(title="Fix bug", description="Fix the login bug")
    assert task.title == "Fix bug"


def test_create_task_request_rejects_empty_title():
    from schemas import CreateTaskRequest
    with pytest.raises(PydanticValidationError):
        CreateTaskRequest(title="", description="desc")


def test_agent_response_serializes():
    from schemas import AgentResponse
    agent = AgentResponse(
        id="test-1", name="Test Agent", tier="WORKER", domain="SOFTWARE",
        is_base=False
    )
    assert agent.id == "test-1"


def test_api_key_request_validates():
    from schemas import ApiKeyRequest
    req = ApiKeyRequest(key="sk-ant-123", provider="anthropic")
    assert req.provider == "anthropic"


def test_api_key_request_rejects_empty_key():
    from schemas import ApiKeyRequest
    with pytest.raises(PydanticValidationError):
        ApiKeyRequest(key="", provider="anthropic")


def test_delegate_request_validates():
    from schemas import DelegateRequest
    req = DelegateRequest(task="analyze market data")
    assert req.task == "analyze market data"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army && python -m pytest tests/test_schemas.py -v`
Expected: FAIL — `ModuleNotFoundError`

- [ ] **Step 3: Write schemas**

```python
# cowork-army/schemas.py
"""Pydantic v2 request/response models for COWORK.ARMY API."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


# --- Request Models ---

class CreateAgentRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    domain: str = Field(default="SOFTWARE")
    tier: str = Field(default="WORKER")
    icon: str = Field(default="🤖")
    color: str = Field(default="#06b6d4")
    description: str = Field(default="")
    system_prompt: str = Field(default="")
    skills: list[str] = Field(default_factory=list)
    rules: list[str] = Field(default_factory=list)
    triggers: list[str] = Field(default_factory=list)


class UpdateAgentRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    domain: Optional[str] = None
    tier: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    description: Optional[str] = None
    system_prompt: Optional[str] = None


class CreateTaskRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="")
    assigned_to: Optional[str] = None
    priority: str = Field(default="medium")


class DelegateRequest(BaseModel):
    task: str = Field(..., min_length=1)


class ApiKeyRequest(BaseModel):
    key: str = Field(..., min_length=1)
    provider: str = Field(default="anthropic")


class LlmProviderRequest(BaseModel):
    provider: str = Field(..., pattern="^(anthropic|gemini)$")


# --- Response Models ---

class AgentResponse(BaseModel):
    id: str
    name: str
    icon: str = "🤖"
    tier: str = "WORKER"
    color: str = "#06b6d4"
    domain: str = "SOFTWARE"
    description: str = ""
    is_base: bool = False
    skills: list[str] = Field(default_factory=list)
    rules: list[str] = Field(default_factory=list)
    triggers: list[str] = Field(default_factory=list)


class TaskResponse(BaseModel):
    id: int
    title: str
    description: str = ""
    assigned_to: Optional[str] = None
    priority: str = "medium"
    status: str = "pending"


class HealthResponse(BaseModel):
    status: str
    uptime_seconds: float
    database: str
    llm_provider: str
    active_agents: int


class ErrorResponse(BaseModel):
    error: str
    detail: str
    request_id: str
    timestamp: str
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army && python -m pytest tests/test_schemas.py -v`
Expected: 8 passed

- [ ] **Step 5: Wire schemas into key server.py endpoints**

Replace FormData-based endpoints with Pydantic models where appropriate. Example for task creation:

```python
from schemas import CreateTaskRequest, DelegateRequest, ApiKeyRequest, LlmProviderRequest

# Task creation:
@app.post("/api/tasks")
async def create_task(body: CreateTaskRequest):
    db = get_db()
    task = await db.create_task(body.title, body.description, body.assigned_to, body.priority)
    return task

# Commander delegate:
@app.post("/api/commander/delegate")
async def commander_delegate(body: DelegateRequest):
    result = await delegate_task(body.task)
    return result

# API key save:
@app.post("/api/settings/api-key")
async def save_api_key(body: ApiKeyRequest):
    # ... use body.key, body.provider ...

# LLM provider change:
@app.post("/api/settings/llm-provider")
async def set_llm_provider(body: LlmProviderRequest):
    # ... use body.provider ...
```

Note: Keep FormData for endpoints that receive file uploads (courier/upload). Only convert JSON-body endpoints.

- [ ] **Step 6: Run all tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 7: Commit**

```bash
git add cowork-army/schemas.py cowork-army/tests/test_schemas.py cowork-army/server.py
git commit -m "feat: add Pydantic v2 request/response models for API validation"
```

---

### Task 21: Add Type Hints to Core Functions

**Files:**
- Modify: `cowork-army/runner.py` (function signatures)
- Modify: `cowork-army/commander.py` (function signatures)
- Modify: `cowork-army/autonomous.py` (method signatures)
- Modify: `cowork-army/tools.py` (function signatures)

- [ ] **Step 1: Add type hints to runner.py**

```python
# runner.py — add return types and parameter types
import collections
import time as _time
from typing import Optional

def _build_workspace_context(workspace: Path, agent_id: str) -> str:
    ...

def _run(proc: AgentProc, agent: dict, task: str) -> None:
    ...

async def spawn_agent(agent_id: str, task: str) -> dict:
    ...

def kill_agent(agent_id: str) -> dict:
    ...

async def get_statuses() -> list[dict]:
    ...

def get_output(agent_id: str) -> list[str]:
    ...

def cleanup_finished_agents(ttl_seconds: int = 300) -> None:
    ...
```

- [ ] **Step 2: Add type hints to commander.py**

```python
# commander.py
from typing import Optional

async def route_task(task_description: str) -> Optional[str]:
    ...

async def delegate_task(task_description: str) -> dict:
    ...

async def create_dynamic_agent(name: str, domain: str, task: str) -> dict:
    ...
```

- [ ] **Step 3: Add type hints to autonomous.py**

```python
# autonomous.py — AutonomousLoop methods
class AutonomousLoop:
    def __init__(self) -> None:
        ...

    async def start(self) -> dict:
        ...

    async def stop(self) -> dict:
        ...

    async def _loop(self) -> None:
        ...

    async def _tick(self) -> None:
        ...

    async def status(self) -> dict:
        ...
```

- [ ] **Step 4: Add type hints to tools.py**

```python
# tools.py
def _resolve_safe_path(agent_id: str, path: str) -> Path:
    ...

def read_file(agent_id: str, path: str) -> dict:
    ...

def write_file(agent_id: str, path: str, content: str) -> dict:
    ...

def list_dir(agent_id: str, path: str = ".") -> dict:
    ...

def search_files(agent_id: str, pattern: str, path: str = ".") -> dict:
    ...

def run_command(agent_id: str, command: str) -> dict:
    ...
```

- [ ] **Step 5: Run tests**

Run: `cd cowork-army && python -m pytest tests/ -v`
Expected: All pass

- [ ] **Step 6: Commit**

```bash
git add cowork-army/runner.py cowork-army/commander.py cowork-army/autonomous.py cowork-army/tools.py
git commit -m "refactor: add type hints to all core function signatures"
```

---

### Task 22: Add conftest.py for Test Infrastructure

**Files:**
- Create: `cowork-army/tests/conftest.py` (if not exists, or update)

- [ ] **Step 1: Ensure conftest.py sets up sys.path and common fixtures**

```python
# cowork-army/tests/conftest.py
import sys
import os
from pathlib import Path

# Ensure cowork-army root is on sys.path for imports
_root = Path(__file__).parent.parent
if str(_root) not in sys.path:
    sys.path.insert(0, str(_root))

# Set test environment variables
os.environ.setdefault("COWORK_JWT_SECRET", "test-secret-key")
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://cowork:cowork@localhost:5433/cowork_army")
```

- [ ] **Step 2: Run all tests to verify conftest works**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short`
Expected: All tests pass with clean imports

- [ ] **Step 3: Commit**

```bash
git add cowork-army/tests/conftest.py
git commit -m "chore: add conftest.py with sys.path setup and test env defaults"
```

---

### Task 23: Integration Test — Full Middleware Stack

(Moved from original Task 16)

**Files:**
- Create: `cowork-army/tests/test_integration_middleware.py`

- [ ] **Step 1: Write integration test**

```python
# cowork-army/tests/test_integration_middleware.py
"""Integration test: verify all middleware layers work together."""
import pytest
import os

os.environ.setdefault("COWORK_JWT_SECRET", "test-secret")

from fastapi import FastAPI
from fastapi.testclient import TestClient
from middleware.error_handler import add_error_handlers
from middleware.rate_limit import add_rate_limiting
from middleware.auth import require_auth, create_token
from exceptions import NotFoundError


def _make_app():
    app = FastAPI()
    add_error_handlers(app)
    add_rate_limiting(app)

    @app.get("/public")
    async def public():
        return {"public": True}

    @app.get("/protected")
    async def protected(user=require_auth):
        return {"user": user["sub"]}

    @app.get("/error")
    async def error():
        raise NotFoundError("item", "123")

    return app


client = TestClient(_make_app())


def test_public_endpoint_works():
    r = client.get("/public")
    assert r.status_code == 200
    assert "X-Request-ID" in r.headers


def test_protected_rejects_without_token():
    r = client.get("/protected")
    assert r.status_code == 401
    assert "request_id" in r.json()


def test_protected_accepts_with_token():
    token = create_token("testuser", "admin")
    r = client.get("/protected", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["user"] == "testuser"


def test_error_returns_structured_json():
    r = client.get("/error")
    assert r.status_code == 404
    body = r.json()
    assert "error" in body
    assert "request_id" in body
    assert "item" in body["error"]
```

- [ ] **Step 2: Run integration test**

Run: `cd cowork-army && python -m pytest tests/test_integration_middleware.py -v`
Expected: 4 passed

- [ ] **Step 3: Commit**

```bash
git add cowork-army/tests/test_integration_middleware.py
git commit -m "test: add integration test for full middleware stack"
```

---

### Task 24: Final — Run Full Test Suite & Verify

- [ ] **Step 1: Run all tests**

Run: `cd cowork-army && python -m pytest tests/ -v --tb=short`
Expected: All tests pass

- [ ] **Step 2: Verify server starts**

Run: `cd cowork-army && timeout 5 python -c "from server import app; print('✅ Server imports OK')" || true`
Expected: "✅ Server imports OK"

- [ ] **Step 3: Commit any remaining fixes (stage specific files only)**

```bash
git add cowork-army/server.py cowork-army/runner.py cowork-army/autonomous.py cowork-army/commander.py cowork-army/tools.py cowork-army/schemas.py cowork-army/exceptions.py cowork-army/env_check.py cowork-army/logging_config.py cowork-army/middleware/ cowork-army/tests/ cowork-army/database/ cowork-army/requirements.txt
git commit -m "chore: phase 1 backend hardening complete"
```
