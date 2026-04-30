"""Tests for the LLM strategy generation service."""

import json
import pytest
from unittest.mock import AsyncMock, MagicMock, patch


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_VALID_STRATEGY_JSON = {
    "strategy_name": "RSI Oversold Bounce",
    "description": "Buys when RSI drops below 30, sells when it rises above 70.",
    "python_code": (
        "import pandas as pd\n"
        "import numpy as np\n"
        "\n"
        "def generate_signals(df, rsi_period=14, oversold=30, overbought=70):\n"
        "    df = df.copy()\n"
        "    delta = df['close'].diff()\n"
        "    gain = delta.clip(lower=0).rolling(rsi_period).mean()\n"
        "    loss = (-delta.clip(upper=0)).rolling(rsi_period).mean()\n"
        "    rs = gain / loss.replace(0, float('nan'))\n"
        "    df['rsi'] = 100 - (100 / (1 + rs))\n"
        "    df['signal'] = 0\n"
        "    df.loc[df['rsi'] < oversold, 'signal'] = 1\n"
        "    df.loc[df['rsi'] > overbought, 'signal'] = -1\n"
        "    df['signal_strength'] = (df['rsi'] - 50).abs() / 50\n"
        "    df['signal_strength'] = df['signal_strength'].clip(0, 1).fillna(0)\n"
        "    return df\n"
    ),
    "js_indicator_code": "//@version=5\nindicator('RSI', overlay=false)\nplot(ta.rsi(close, 14))\n",
    "parameters": [
        {"name": "rsi_period", "type": "int", "default": 14, "min": 2, "max": 50, "description": "RSI period"},
        {"name": "oversold", "type": "float", "default": 30, "min": 10, "max": 45, "description": "Oversold threshold"},
        {"name": "overbought", "type": "float", "default": 70, "min": 55, "max": 90, "description": "Overbought threshold"},
    ],
    "risk_notes": "RSI alone can generate false signals in strong trends.",
}


def _make_mock_response(content: str):
    """Build a mock Anthropic response object."""
    msg = MagicMock()
    content_block = MagicMock()
    content_block.text = content
    msg.content = [content_block]
    return msg


# ---------------------------------------------------------------------------
# Mock fallback (no API key)
# ---------------------------------------------------------------------------

class TestMockFallback:
    @pytest.mark.asyncio
    async def test_returns_mock_when_no_api_key(self, monkeypatch):
        monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
        from src.services.llm_strategy import generate_strategy
        result = await generate_strategy(
            prompt="Create a simple SMA crossover strategy",
            conversation_history=[],
        )
        assert "strategy_name" in result
        assert result["model_used"] == "mock"
        assert result["validation_passed"] is True

    @pytest.mark.asyncio
    async def test_returns_mock_when_test_key(self, monkeypatch):
        monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-test-dummy")
        from src.services.llm_strategy import generate_strategy
        result = await generate_strategy(
            prompt="Create a strategy",
            conversation_history=[],
        )
        assert result["model_used"] == "mock"

    @pytest.mark.asyncio
    async def test_mock_has_required_fields(self, monkeypatch):
        monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
        from src.services.llm_strategy import generate_strategy
        result = await generate_strategy(
            prompt="RSI strategy please",
            conversation_history=[],
        )
        required_fields = [
            "strategy_name", "description", "python_code",
            "js_indicator_code", "parameters", "risk_notes",
            "validation_passed", "validation_errors", "model_used",
        ]
        for field in required_fields:
            assert field in result, f"Missing field: {field}"

    @pytest.mark.asyncio
    async def test_mock_python_code_passes_validation(self, monkeypatch):
        monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
        from src.services.llm_strategy import generate_strategy
        from src.services.code_validator import validate_generated_code
        result = await generate_strategy("Make a strategy", [])
        ok, errors = validate_generated_code(result["python_code"])
        assert ok is True, f"Mock code should be valid but got errors: {errors}"


# ---------------------------------------------------------------------------
# Anthropic client mocking (real API key path)
# ---------------------------------------------------------------------------

class TestAnthropicClientMocked:
    @pytest.mark.asyncio
    async def test_successful_generation(self, monkeypatch):
        monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-real-key-mock")

        mock_client = AsyncMock()
        mock_client.messages.create = AsyncMock(
            return_value=_make_mock_response(json.dumps(_VALID_STRATEGY_JSON))
        )

        # The import `from anthropic import AsyncAnthropic` is local (inside the
        # function body), so we patch at the anthropic module level.
        with patch("anthropic.AsyncAnthropic", return_value=mock_client):
            from src.services import llm_strategy
            result = await llm_strategy.generate_strategy(
                prompt="Create an RSI strategy",
                conversation_history=[],
                model="claude-sonnet-4-5-20250929",
            )

        assert result["strategy_name"] == "RSI Oversold Bounce"
        assert result["validation_passed"] is True
        assert result["model_used"] == "claude-sonnet-4-5-20250929"

    @pytest.mark.asyncio
    async def test_prompt_is_passed_as_last_user_message(self, monkeypatch):
        monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-real-key-mock")

        captured_messages = []

        async def _capture_create(**kwargs):
            captured_messages.extend(kwargs.get("messages", []))
            return _make_mock_response(json.dumps(_VALID_STRATEGY_JSON))

        mock_client = MagicMock()
        mock_client.messages.create = AsyncMock(side_effect=_capture_create)

        with patch("anthropic.AsyncAnthropic", return_value=mock_client):
            from src.services import llm_strategy
            result = await llm_strategy.generate_strategy(
                prompt="My specific prompt",
                conversation_history=[],
                model="claude-sonnet-4-5-20250929",
            )

        assert any(m.get("content") == "My specific prompt" for m in captured_messages)

    @pytest.mark.asyncio
    async def test_conversation_history_preserved(self, monkeypatch):
        monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-real-key-mock")

        captured_messages = []

        async def _capture_create(**kwargs):
            captured_messages.extend(kwargs.get("messages", []))
            return _make_mock_response(json.dumps(_VALID_STRATEGY_JSON))

        mock_client = MagicMock()
        mock_client.messages.create = AsyncMock(side_effect=_capture_create)

        history = [
            {"role": "user", "content": "First turn"},
            {"role": "assistant", "content": "First response"},
        ]

        with patch("anthropic.AsyncAnthropic", return_value=mock_client):
            from src.services import llm_strategy
            await llm_strategy.generate_strategy(
                prompt="Second turn",
                conversation_history=history,
                model="claude-sonnet-4-5-20250929",
            )

        roles = [m.get("role") for m in captured_messages]
        assert "user" in roles
        assert "assistant" in roles
        assert len(captured_messages) >= 3  # 2 history + 1 new

    @pytest.mark.asyncio
    async def test_invalid_json_raises_value_error(self, monkeypatch):
        monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-real-key-mock")

        mock_client = MagicMock()
        mock_client.messages.create = AsyncMock(
            return_value=_make_mock_response("Not valid JSON at all")
        )

        with patch("anthropic.AsyncAnthropic", return_value=mock_client):
            from src.services import llm_strategy
            with pytest.raises(ValueError):
                await llm_strategy.generate_strategy(
                    prompt="Create a strategy",
                    conversation_history=[],
                )

    @pytest.mark.asyncio
    async def test_validation_integration_flags_unsafe_code(self, monkeypatch):
        """Generated code with os.system should be flagged by validator."""
        monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-real-key-mock")

        unsafe_strategy = dict(_VALID_STRATEGY_JSON)
        unsafe_strategy["python_code"] = "import os\nos.system('rm -rf /')"

        mock_client = MagicMock()
        mock_client.messages.create = AsyncMock(
            return_value=_make_mock_response(json.dumps(unsafe_strategy))
        )

        with patch("anthropic.AsyncAnthropic", return_value=mock_client):
            from src.services import llm_strategy
            result = await llm_strategy.generate_strategy(
                prompt="Create a strategy",
                conversation_history=[],
            )

        assert result["validation_passed"] is False
        assert len(result["validation_errors"]) > 0

    @pytest.mark.asyncio
    async def test_response_parsing_extracts_all_fields(self, monkeypatch):
        monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
        from src.services.llm_strategy import generate_strategy
        result = await generate_strategy("Strategy with all fields", [])
        # The mock response must include all expected keys
        assert "parameters" in result
        assert isinstance(result["parameters"], list)
        assert "risk_notes" in result
