"""Structured error types and retry utility for the AI Engine.

Usage:
    from src.core.errors import APIError, with_retry

    # Raise structured errors
    raise APIError("Provider unavailable", retryable=True, status_code=503)

    # Retry on transient failures
    result = await with_retry(lambda: fetch_signal(symbol))
"""

from __future__ import annotations

import asyncio
import logging
from typing import Awaitable, Callable, TypeVar

logger = logging.getLogger(__name__)

T = TypeVar("T")


class APIError(Exception):
    """Structured API error with retryability flag and HTTP status code.

    Attributes:
        message: Human-readable error message for the API response.
        details: Optional technical detail (logged server-side, NOT returned to client).
        retryable: True if the caller may retry after a delay.
        status_code: HTTP status code for FastAPI exception handlers.
    """

    def __init__(
        self,
        message: str,
        details: str | None = None,
        retryable: bool = False,
        status_code: int = 500,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.details = details
        self.retryable = retryable
        self.status_code = status_code

    def to_dict(self) -> dict:
        """Serialise to JSON-safe dict for HTTP responses."""
        return {
            "error": self.message,
            "retryable": self.retryable,
            "status_code": self.status_code,
        }


class ProviderUnavailableError(APIError):
    """AI provider key missing or unreachable."""

    def __init__(self, provider: str) -> None:
        super().__init__(
            message=f"Provider '{provider}' is not connected. Falling back to Anthropic.",
            retryable=False,
            status_code=503,
        )
        self.provider = provider


class LLMRateLimitError(APIError):
    """Provider returned 429 Too Many Requests."""

    def __init__(self, provider: str, retry_after: float = 2.0) -> None:
        super().__init__(
            message=f"Rate limit reached for provider '{provider}'.",
            retryable=True,
            status_code=429,
        )
        self.retry_after = retry_after


class SignalGenerationError(APIError):
    """Signal could not be generated (e.g. insufficient data)."""

    def __init__(self, symbol: str, reason: str) -> None:
        super().__init__(
            message=f"Cannot generate signal for {symbol}: {reason}",
            retryable=False,
            status_code=422,
        )


def _is_retryable(exc: Exception) -> bool:
    """Return True if the exception represents a transient failure."""
    if isinstance(exc, APIError):
        return exc.retryable
    # Network errors, timeouts — always retry
    err_str = str(type(exc).__name__).lower()
    return any(k in err_str for k in ("timeout", "connection", "network", "temporary"))


async def with_retry(
    func: Callable[[], Awaitable[T]],
    *,
    max_retries: int = 3,
    backoff_base: float = 1.0,
    label: str = "operation",
) -> T:
    """Execute *func* with exponential-backoff retry on transient errors.

    Retries: 0s → backoff_base → backoff_base*2 → ... (stops at max_retries).
    Non-retryable exceptions propagate immediately.

    Args:
        func: Async callable with no arguments.
        max_retries: Maximum number of attempts (including the first).
        backoff_base: Base sleep seconds; doubles each attempt (1s, 2s, 4s …).
        label: Human-readable label for log messages.

    Returns:
        Whatever *func* returns on success.

    Raises:
        The last exception if all retries are exhausted.
    """
    last_exc: Exception | None = None
    for attempt in range(max_retries):
        try:
            return await func()
        except Exception as exc:
            last_exc = exc
            if not _is_retryable(exc) or attempt == max_retries - 1:
                raise
            delay = backoff_base * (2 ** attempt)
            logger.warning(
                "%s failed (attempt %d/%d), retrying in %.1fs: %s",
                label, attempt + 1, max_retries, delay, exc,
            )
            await asyncio.sleep(delay)

    raise last_exc  # type: ignore[misc]  # unreachable but satisfies type checker
