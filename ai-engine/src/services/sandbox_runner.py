"""RestrictedPython sandbox runner for AI-generated strategy code.

Railway does not support Docker-in-Docker, so we use RestrictedPython to
execute untrusted code in a restricted namespace with an asyncio timeout.

Key guarantees:
- Code is validated by code_validator before compilation
- compile_restricted() replaces exec()/eval() with RestrictedPython stubs
- Only whitelisted modules are injected into the execution namespace
- Execution is time-bounded to TIMEOUT_SECONDS via asyncio.wait_for + executor
- All exceptions are caught and returned in a structured result dict
"""

from __future__ import annotations

import asyncio
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import structlog

logger = structlog.get_logger(__name__)

TIMEOUT_SECONDS: int = 60

# Thread pool for running sandbox code without blocking the event loop
_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="sandbox")


def _build_safe_globals() -> dict[str, Any]:
    """Build a restricted globals dict with only whitelisted modules."""
    from RestrictedPython import safe_globals, safe_builtins, limited_builtins
    from RestrictedPython.Guards import safe_iter_unpack_sequence, guarded_iter_unpack_sequence

    # Start from RestrictedPython's safe baseline
    globs: dict[str, Any] = dict(safe_globals)

    # Replace __builtins__ with limited set — removes open, exec, eval, etc.
    globs["__builtins__"] = dict(limited_builtins)

    # Inject whitelisted stdlib modules
    import math
    import json
    import datetime
    import decimal
    import statistics
    import collections
    import itertools
    import functools
    import typing

    globs.update({
        "math": math,
        "json": json,
        "datetime": datetime,
        "decimal": decimal,
        "statistics": statistics,
        "collections": collections,
        "itertools": itertools,
        "functools": functools,
        "typing": typing,
    })

    # Inject numeric/data science modules if available
    try:
        import numpy as np
        globs["numpy"] = np
        globs["np"] = np
    except ImportError:
        pass

    try:
        import pandas as pd
        globs["pandas"] = pd
        globs["pd"] = pd
    except ImportError:
        pass

    try:
        import ta
        globs["ta"] = ta
    except ImportError:
        pass

    try:
        import talib
        globs["talib"] = talib
    except ImportError:
        pass

    # Guard for attribute access — RestrictedPython default
    try:
        from RestrictedPython.Guards import safe_globals as _sg
        if "_getattr_" in _sg:
            globs["_getattr_"] = _sg["_getattr_"]
        if "_getitem_" in _sg:
            globs["_getitem_"] = _sg["_getitem_"]
        if "_getiter_" in _sg:
            globs["_getiter_"] = _sg["_getiter_"]
    except Exception:
        pass

    try:
        globs["_iter_unpack_sequence_"] = guarded_iter_unpack_sequence
    except Exception:
        pass

    return globs


def _run_code_sync(code: str, context: dict[str, Any]) -> dict[str, Any]:
    """Compile and execute code synchronously inside the sandbox.

    This function runs in a thread pool worker. It must NOT use asyncio.
    Returns a structured result dict.
    """
    from RestrictedPython import compile_restricted

    start_ms = int(time.monotonic() * 1000)

    # Compile with RestrictedPython — raises SyntaxError on invalid code
    try:
        byte_code = compile_restricted(code, "<strategy>", "exec")
    except SyntaxError as exc:
        return {
            "success": False,
            "result": None,
            "error": f"Compilation error: {exc}",
            "duration_ms": int(time.monotonic() * 1000) - start_ms,
        }

    globs = _build_safe_globals()

    # Merge caller-supplied context into the execution namespace
    if context:
        globs.update(context)

    # Capture output / result
    output: list[str] = []
    globs["_print_"] = lambda *args, **kwargs: output.append(
        " ".join(str(a) for a in args)
    )

    local_ns: dict[str, Any] = {}

    try:
        exec(byte_code, globs, local_ns)  # noqa: S102 — intentional RestrictedPython exec
    except Exception as exc:
        return {
            "success": False,
            "result": None,
            "error": f"{type(exc).__name__}: {exc}",
            "duration_ms": int(time.monotonic() * 1000) - start_ms,
        }

    # The strategy is expected to assign `result` in its local namespace
    result_value = local_ns.get("result")

    return {
        "success": True,
        "result": result_value,
        "output": output,
        "error": None,
        "duration_ms": int(time.monotonic() * 1000) - start_ms,
    }


async def run_in_sandbox(
    code: str,
    context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Run validated strategy code in a RestrictedPython sandbox with timeout.

    Steps:
    1. Validate code via code_validator (fast pre-check)
    2. compile_restricted(code, '<strategy>', 'exec')
    3. Inject safe globals (whitelisted modules only)
    4. Execute in a thread pool worker under asyncio.wait_for (60 s timeout)
    5. Return structured result dict

    Args:
        code:    Python source string to execute.
        context: Optional dict of extra variables to inject into the namespace.

    Returns:
        {
            "success":     bool,
            "result":      any       — value of `result` variable set by code,
            "output":      list[str] — captured print() calls,
            "error":       str|None  — exception message if success=False,
            "duration_ms": int,
        }
    """
    # --- Step 1: Validate ---
    from src.services.code_validator import validate_code

    validation = validate_code(code)
    if not validation["valid"]:
        logger.warning(
            "sandbox_rejected_invalid_code",
            errors=validation["errors"],
        )
        return {
            "success": False,
            "result": None,
            "output": [],
            "error": "Code validation failed: " + "; ".join(validation["errors"]),
            "duration_ms": 0,
        }

    loop = asyncio.get_event_loop()

    # --- Step 2–4: Compile + execute in executor with timeout ---
    try:
        result = await asyncio.wait_for(
            loop.run_in_executor(
                _executor,
                _run_code_sync,
                code,
                context or {},
            ),
            timeout=TIMEOUT_SECONDS,
        )
    except asyncio.TimeoutError:
        logger.warning(
            "sandbox_timeout",
            timeout_seconds=TIMEOUT_SECONDS,
        )
        return {
            "success": False,
            "result": None,
            "output": [],
            "error": f"Execution timed out after {TIMEOUT_SECONDS} seconds",
            "duration_ms": TIMEOUT_SECONDS * 1000,
        }
    except Exception as exc:
        logger.error("sandbox_unexpected_error", error=str(exc))
        return {
            "success": False,
            "result": None,
            "output": [],
            "error": f"Sandbox error: {exc}",
            "duration_ms": 0,
        }

    logger.info(
        "sandbox_execution_complete",
        success=result["success"],
        duration_ms=result["duration_ms"],
        has_result=result["result"] is not None,
    )
    return result


async def run_strategy_sandbox(
    strategy_code: str,
    candles: list[dict[str, Any]] | None = None,
    context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Execute strategy code via sandbox (signal_engine compatibility wrapper).

    Wraps run_in_sandbox with candle injection for signal engine use.
    """
    full_context = context or {}
    if candles:
        full_context["candles"] = candles
    return await run_in_sandbox(strategy_code, full_context)
