"""Security validator for AI-generated strategy code.

Ensures generated Python code cannot import dangerous modules or
execute arbitrary system-level operations.
"""

from __future__ import annotations

import ast
import logging
import re

logger = logging.getLogger(__name__)

# Imports allowed in generated strategy code
ALLOWED_IMPORTS: set[str] = {
    "pandas",
    "numpy",
    "ta",
    "math",
    "datetime",
    "json",
    "typing",
}

# Regex patterns that are forbidden regardless of AST analysis
FORBIDDEN_PATTERNS: list[str] = [
    r"import\s+os",
    r"import\s+subprocess",
    r"import\s+socket",
    r"import\s+requests",
    r"import\s+urllib",
    r"__import__",
    r"eval\(",
    r"exec\(",
    r"open\(",
    r"compile\(",
]

_COMPILED_PATTERNS = [re.compile(p) for p in FORBIDDEN_PATTERNS]


def _extract_top_level_module(module_path: str) -> str:
    """Return the top-level package name from a dotted import path."""
    return module_path.split(".")[0]


def validate_generated_code(code: str) -> tuple[bool, list[str]]:
    """Validate AI-generated strategy Python code for security.

    Performs two passes:
    1. Regex scan for forbidden patterns (fast, catches obfuscation attempts)
    2. AST import analysis (catches aliased imports and from-imports)

    Args:
        code: The Python source string to validate.

    Returns:
        (True, []) if the code is safe.
        (False, [error_message, ...]) if violations were found.
    """
    errors: list[str] = []

    if not code or not code.strip():
        return False, ["Code is empty"]

    # --- Pass 1: Regex scan ---
    for pattern in _COMPILED_PATTERNS:
        match = pattern.search(code)
        if match:
            errors.append(f"Forbidden pattern detected: '{match.group()}'")

    # --- Pass 2: AST import analysis ---
    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        errors.append(f"Syntax error in generated code: {exc}")
        return False, errors

    for node in ast.walk(tree):
        # Handle: import foo, import foo.bar
        if isinstance(node, ast.Import):
            for alias in node.names:
                top = _extract_top_level_module(alias.name)
                if top not in ALLOWED_IMPORTS:
                    errors.append(f"Disallowed import: '{alias.name}'")

        # Handle: from foo import bar, from foo.bar import baz
        elif isinstance(node, ast.ImportFrom):
            if node.module is None:
                continue
            top = _extract_top_level_module(node.module)
            if top not in ALLOWED_IMPORTS:
                errors.append(f"Disallowed import: 'from {node.module} import ...'")

    if errors:
        logger.warning("Code validation failed with %d error(s): %s", len(errors), errors)
        return False, errors

    return True, []
