"""Security validator for AI-generated strategy code.

Ensures generated Python code cannot import dangerous modules or
execute arbitrary system-level operations.

Two-pass validation:
1. Regex scan — fast path, catches obfuscation attempts before AST
2. AST import analysis — catches aliased imports and from-imports

Returns a structured result dict with `valid`, `errors`, and `warnings`.
"""

from __future__ import annotations

import ast
import re

import structlog

logger = structlog.get_logger(__name__)

# ---------------------------------------------------------------------------
# Import whitelist — only these top-level packages are allowed
# ---------------------------------------------------------------------------

ALLOWED_IMPORTS: frozenset[str] = frozenset({
    "pandas",
    "numpy",
    "ta",
    "talib",
    "math",
    "datetime",
    "json",
    "typing",
    "collections",
    "itertools",
    "functools",
    "statistics",
    "decimal",
})

# ---------------------------------------------------------------------------
# Regex patterns — forbidden regardless of AST analysis
# ---------------------------------------------------------------------------

FORBIDDEN_PATTERNS: list[tuple[str, str]] = [
    # dangerous builtins / calls
    (r"__import__\s*\(", "Dynamic __import__ call"),
    (r"\beval\s*\(", "eval() is forbidden"),
    (r"\bexec\s*\(", "exec() is forbidden"),
    (r"\bopen\s*\(", "open() is forbidden"),
    (r"\bcompile\s*\(", "compile() is forbidden"),
    (r"\bbreakpoint\s*\(", "breakpoint() is forbidden"),
    (r"\binput\s*\(", "input() is forbidden"),
    # dangerous modules via direct string reference
    (r"\bsubprocess\b", "subprocess module is forbidden"),
    (r"\bsocket\b", "socket module is forbidden"),
    (r"\bpickle\b", "pickle module is forbidden"),
    (r"\bctypes\b", "ctypes module is forbidden"),
    (r"\bshutil\b", "shutil module is forbidden"),
    (r"\btempfile\b", "tempfile module is forbidden"),
    (r"\bimport\s+signal\b|\bfrom\s+signal\s+import\b", "signal module is forbidden"),
    (r"\bmultiprocessing\b", "multiprocessing module is forbidden"),
    (r"\bthreading\b", "threading module is forbidden"),
    (r"\bwebbrowser\b", "webbrowser module is forbidden"),
    (r"\bhttp\b", "http module is forbidden"),
    # attribute manipulation
    (r"\bgetattr\s*\(", "getattr() is forbidden"),
    (r"\bsetattr\s*\(", "setattr() is forbidden"),
    (r"\bdelattr\s*\(", "delattr() is forbidden"),
    # dunder introspection
    (r"\bglobals\s*\(", "globals() is forbidden"),
    (r"\blocals\s*\(", "locals() is forbidden"),
    (r"__builtins__", "__builtins__ access is forbidden"),
    (r"__subclasses__\s*\(", "__subclasses__() is forbidden"),
    (r"__class__", "__class__ introspection is forbidden"),
    (r"__bases__", "__bases__ introspection is forbidden"),
    (r"__mro__", "__mro__ introspection is forbidden"),
    (r"__code__", "__code__ access is forbidden"),
    # sys module
    (r"\bsys\.", "sys module access is forbidden"),
    # import shortcuts for explicitly banned modules
    (r"import\s+os\b", "os module is forbidden"),
    (r"import\s+requests\b", "requests module is forbidden"),
    (r"import\s+urllib\b", "urllib module is forbidden"),
    # exec/eval obfuscation attempts
    (r"builtins\s*\.\s*exec", "builtins.exec() is forbidden"),
    (r"builtins\s*\.\s*eval", "builtins.eval() is forbidden"),
    (r"builtins\s*\[", "builtins[] access is forbidden"),
    (r"__dict__\s*\[", "__dict__[] access is forbidden"),
    # infinite loop signal
    (r"while\s+True\s*:", "while True loop detected — must contain explicit break"),
    # f-string dunder exfiltration
    (r'\{__', "f-string dunder pattern is forbidden"),
]

_COMPILED_PATTERNS: list[tuple[re.Pattern, str]] = [
    (re.compile(pattern), description)
    for pattern, description in FORBIDDEN_PATTERNS
]

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

MAX_CODE_LENGTH: int = 50_000  # characters


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _extract_top_level_module(module_path: str) -> str:
    """Return the top-level package name from a dotted import path."""
    return module_path.split(".")[0]


def _has_break_in_while(node: ast.While) -> bool:
    """Return True if the while loop body contains a break statement."""
    for child in ast.walk(node):
        if isinstance(child, ast.Break):
            return True
    return False


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def validate_code(code: str) -> dict:
    """Validate AI-generated strategy Python code for security.

    Performs three passes:
    1. Length guard
    2. Regex scan for forbidden patterns (fast, catches obfuscation attempts)
    3. AST import analysis (catches aliased imports and from-imports)
    4. AST while-True-without-break detection

    Args:
        code: The Python source string to validate.

    Returns:
        {
            "valid": bool,
            "errors": list[str],   — blocking violations
            "warnings": list[str], — non-blocking concerns
        }
    """
    errors: list[str] = []
    warnings: list[str] = []

    if not code or not code.strip():
        return {"valid": False, "errors": ["Code is empty"], "warnings": []}

    # --- Pass 0: Length guard ---
    if len(code) > MAX_CODE_LENGTH:
        errors.append(
            f"Code exceeds maximum length of {MAX_CODE_LENGTH:,} characters "
            f"(got {len(code):,})"
        )

    # --- Pass 1: Regex scan ---
    for compiled, description in _COMPILED_PATTERNS:
        match = compiled.search(code)
        if match:
            # while True is handled in AST pass with break check — collect as
            # a candidate here but only error if AST confirms no break exists
            if "while True" in description:
                warnings.append(
                    f"Potential infinite loop detected: '{match.group()}' — "
                    "ensure the loop contains an explicit break"
                )
            else:
                errors.append(f"{description}: '{match.group()}'")

    # --- Pass 2: AST import analysis + while-True-without-break check ---
    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        errors.append(f"Syntax error in generated code: {exc}")
        return {"valid": False, "errors": errors, "warnings": warnings}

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

        # Handle: while True: ... (without break)
        elif isinstance(node, ast.While):
            # Check if the test is the constant True
            is_infinite = (
                (isinstance(node.test, ast.Constant) and node.test.value is True)
                or (isinstance(node.test, ast.NameConstant) and node.test.value is True)
            )
            if is_infinite and not _has_break_in_while(node):
                errors.append(
                    "Infinite loop detected: 'while True' loop with no break statement"
                )

    valid = len(errors) == 0

    if not valid:
        logger.warning(
            "code_validation_failed",
            error_count=len(errors),
            errors=errors,
        )
    elif warnings:
        logger.info(
            "code_validation_passed_with_warnings",
            warning_count=len(warnings),
            warnings=warnings,
        )

    return {"valid": valid, "errors": errors, "warnings": warnings}


# ---------------------------------------------------------------------------
# Backward-compatible alias
# ---------------------------------------------------------------------------

def validate_generated_code(code: str) -> tuple[bool, list[str]]:
    """Legacy wrapper — returns (valid, errors) tuple.

    Prefer validate_code() for new code.
    """
    result = validate_code(code)
    return result["valid"], result["errors"]
