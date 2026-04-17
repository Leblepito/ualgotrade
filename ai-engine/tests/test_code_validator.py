"""Tests for the code_validator security module."""

import pytest

from src.services.code_validator import validate_generated_code


# ---------------------------------------------------------------------------
# Valid code
# ---------------------------------------------------------------------------

class TestValidCode:
    def test_simple_valid_code_passes(self):
        code = """
import pandas as pd
import numpy as np

def generate_signals(df):
    df = df.copy()
    df['signal'] = 0
    df['signal_strength'] = 0.5
    return df
"""
        ok, errors = validate_generated_code(code)
        assert ok is True
        assert errors == []

    def test_allowed_imports_pass(self):
        code = """
import pandas as pd
import numpy as np
import ta
import math
import json
from datetime import datetime
from typing import Optional, List
"""
        ok, errors = validate_generated_code(code)
        assert ok is True
        assert errors == []

    def test_ta_library_allowed(self):
        code = """
import pandas as pd
import ta

def generate_signals(df):
    df['rsi'] = ta.momentum.rsi(df['close'], window=14)
    df['signal'] = 0
    df.loc[df['rsi'] < 30, 'signal'] = 1
    df.loc[df['rsi'] > 70, 'signal'] = -1
    df['signal_strength'] = 0.5
    return df
"""
        ok, errors = validate_generated_code(code)
        assert ok is True
        assert errors == []

    def test_math_allowed(self):
        code = """
import math
import pandas as pd

def generate_signals(df):
    df['signal'] = 0
    df['signal_strength'] = math.pi / 10  # absurd but valid
    return df
"""
        ok, errors = validate_generated_code(code)
        assert ok is True
        assert errors == []

    def test_typing_imports_allowed(self):
        code = """
from typing import Optional, List, Dict, Tuple
import pandas as pd

def generate_signals(df: 'pd.DataFrame') -> 'pd.DataFrame':
    df['signal'] = 0
    df['signal_strength'] = 0.0
    return df
"""
        ok, errors = validate_generated_code(code)
        assert ok is True
        assert errors == []


# ---------------------------------------------------------------------------
# Forbidden imports
# ---------------------------------------------------------------------------

class TestForbiddenImports:
    def test_os_import_blocked(self):
        code = "import os\nprint(os.getcwd())"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("os" in e for e in errors)

    def test_subprocess_import_blocked(self):
        code = "import subprocess\nsubprocess.run(['ls'])"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("subprocess" in e for e in errors)

    def test_socket_import_blocked(self):
        code = "import socket\ns = socket.socket()"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("socket" in e for e in errors)

    def test_requests_import_blocked(self):
        code = "import requests\nrequests.get('http://evil.com')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("requests" in e for e in errors)

    def test_urllib_import_blocked(self):
        code = "import urllib\nfrom urllib import request"
        ok, errors = validate_generated_code(code)
        assert ok is False
        # Should catch both the import and from-import
        assert len(errors) >= 1

    def test_from_os_import_blocked(self):
        code = "from os import path\npath.exists('/etc/passwd')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("os" in e for e in errors)

    def test_from_subprocess_import_blocked(self):
        code = "from subprocess import check_output"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("subprocess" in e for e in errors)

    def test_unknown_module_blocked(self):
        code = "import httpx\nhttpx.get('http://example.com')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("httpx" in e for e in errors)


# ---------------------------------------------------------------------------
# Forbidden patterns
# ---------------------------------------------------------------------------

class TestForbiddenPatterns:
    def test_eval_blocked(self):
        code = "x = eval('1+1')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("eval" in e for e in errors)

    def test_exec_blocked(self):
        code = "exec('import os')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("exec" in e for e in errors)

    def test_open_blocked(self):
        code = "f = open('/etc/passwd', 'r')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("open" in e for e in errors)

    def test_compile_blocked(self):
        code = "code = compile('import os', '<string>', 'exec')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("compile" in e for e in errors)

    def test_dunder_import_blocked(self):
        code = "os = __import__('os')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("__import__" in e for e in errors)


# ---------------------------------------------------------------------------
# Edge cases
# ---------------------------------------------------------------------------

class TestEdgeCases:
    def test_empty_code_rejected(self):
        ok, errors = validate_generated_code("")
        assert ok is False
        assert len(errors) > 0

    def test_whitespace_only_rejected(self):
        ok, errors = validate_generated_code("   \n\t  ")
        assert ok is False

    def test_syntax_error_rejected(self):
        code = "def broken(\n  pass"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert any("Syntax" in e or "syntax" in e for e in errors)

    def test_multiple_violations_all_reported(self):
        code = "import os\nimport subprocess\neval('x')"
        ok, errors = validate_generated_code(code)
        assert ok is False
        assert len(errors) >= 2
