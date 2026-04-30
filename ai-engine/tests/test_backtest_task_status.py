"""Regression tests for GET /api/strategies/backtest/task/{task_id}.

Covers the ARQ Job API contract that previously broke the endpoint:
- Job.info() returns JobDef (no `status`, `success`, `result` attributes)
- Job.status() returns a JobStatus enum
- Job.result_info() returns JobResult (with success/result)

Builds a minimal FastAPI app containing only the strategies router so the
test suite does not depend on src.main (which pulls in optional infra deps).
"""

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
import pytest_asyncio
from arq.jobs import JobStatus
from fastapi import FastAPI


@pytest_asyncio.fixture
async def client():
    from src.api.endpoints.strategies import router
    from src.api.rate_limit import limiter
    from slowapi import _rate_limit_exceeded_handler
    from slowapi.errors import RateLimitExceeded

    app = FastAPI()
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
    app.include_router(router, prefix="/api/strategies")

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        c._app = app  # type: ignore[attr-defined]
        yield c


def _job_def(user_id: str = "user-1") -> MagicMock:
    """Mock JobDef-shaped object — note: NO status/success/result attrs."""
    info = MagicMock(spec=["kwargs", "enqueue_time"])
    info.kwargs = {"user_id": user_id}
    info.enqueue_time = datetime(2026, 4, 30, 12, 0, 0, tzinfo=timezone.utc)
    return info


def _job_result(success: bool, result) -> MagicMock:
    r = MagicMock(spec=["success", "result"])
    r.success = success
    r.result = result
    return r


def _patch_job(job_mock):
    return patch("arq.jobs.Job", return_value=job_mock)


@pytest.mark.asyncio
class TestBacktestTaskStatus:
    async def test_503_when_arq_pool_missing(self, client):
        client._app.state.arq_pool = None
        resp = await client.get("/api/strategies/backtest/task/abc")
        assert resp.status_code == 503
        assert "Task queue unavailable" in resp.json()["detail"]

    async def test_404_when_status_not_found(self, client):
        client._app.state.arq_pool = MagicMock()

        job = MagicMock()
        job.status = AsyncMock(return_value=JobStatus.not_found)
        job.info = AsyncMock(return_value=None)

        with _patch_job(job):
            resp = await client.get("/api/strategies/backtest/task/abc")
        assert resp.status_code == 404

    async def test_404_when_info_none(self, client):
        client._app.state.arq_pool = MagicMock()

        job = MagicMock()
        job.status = AsyncMock(return_value=JobStatus.queued)
        job.info = AsyncMock(return_value=None)

        with _patch_job(job):
            resp = await client.get("/api/strategies/backtest/task/abc")
        assert resp.status_code == 404

    async def test_404_on_ownership_mismatch(self, client):
        client._app.state.arq_pool = MagicMock()

        job = MagicMock()
        job.status = AsyncMock(return_value=JobStatus.queued)
        job.info = AsyncMock(return_value=_job_def(user_id="owner"))

        with _patch_job(job):
            resp = await client.get(
                "/api/strategies/backtest/task/abc",
                headers={"x-user-id": "intruder"},
            )
        assert resp.status_code == 404

    async def test_queued_status_mapping(self, client):
        client._app.state.arq_pool = MagicMock()

        job = MagicMock()
        job.status = AsyncMock(return_value=JobStatus.queued)
        job.info = AsyncMock(return_value=_job_def())

        with _patch_job(job):
            resp = await client.get("/api/strategies/backtest/task/abc")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "queued"
        assert body["task_id"] == "abc"
        assert "result" not in body

    async def test_in_progress_returns_started_at(self, client):
        client._app.state.arq_pool = MagicMock()

        job = MagicMock()
        job.status = AsyncMock(return_value=JobStatus.in_progress)
        job.info = AsyncMock(return_value=_job_def())

        with _patch_job(job):
            resp = await client.get("/api/strategies/backtest/task/abc")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "running"
        assert body["started_at"] == "2026-04-30T12:00:00+00:00"

    async def test_complete_success_returns_result(self, client):
        client._app.state.arq_pool = MagicMock()

        payload = {"final_capital": 1234.56, "total_trades": 7}
        job = MagicMock()
        job.status = AsyncMock(return_value=JobStatus.complete)
        job.info = AsyncMock(return_value=_job_def())
        job.result_info = AsyncMock(return_value=_job_result(True, payload))

        with _patch_job(job):
            resp = await client.get("/api/strategies/backtest/task/abc")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "complete"
        assert body["result"] == payload
        assert "error" not in body

    async def test_complete_failure_returns_failed_with_error(self, client):
        client._app.state.arq_pool = MagicMock()

        job = MagicMock()
        job.status = AsyncMock(return_value=JobStatus.complete)
        job.info = AsyncMock(return_value=_job_def())
        job.result_info = AsyncMock(
            return_value=_job_result(False, RuntimeError("boom"))
        )

        with _patch_job(job):
            resp = await client.get("/api/strategies/backtest/task/abc")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "failed"
        assert "boom" in body["error"]
        assert "result" not in body

    async def test_complete_with_no_stored_result(self, client):
        """result_info returns None (e.g. expired) — must not crash."""
        client._app.state.arq_pool = MagicMock()

        job = MagicMock()
        job.status = AsyncMock(return_value=JobStatus.complete)
        job.info = AsyncMock(return_value=_job_def())
        job.result_info = AsyncMock(return_value=None)

        with _patch_job(job):
            resp = await client.get("/api/strategies/backtest/task/abc")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "complete"
        assert "result" not in body
