"""Tests for Dr. Wave AI Tutor endpoints."""

import pytest


@pytest.mark.asyncio
async def test_drwave_ask(test_client):
    """Test asking Dr. Wave a question (template fallback since no real API key)."""
    resp = await test_client.post("/drwave/ask", json={
        "question": "What is RSI and how do I use it?",
        "language": "en",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert "answer" in data
    assert data["source"] in ("gemini", "template")
    assert "confidence" in data


@pytest.mark.asyncio
async def test_drwave_ask_unknown_topic(test_client):
    """Test asking about an unknown topic."""
    resp = await test_client.post("/drwave/ask", json={
        "question": "Tell me about quantum computing in detail",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["source"] == "template"
    assert data["confidence"] < 0.5


@pytest.mark.asyncio
async def test_drwave_hint_level1(test_client):
    """Test hint level 1 (subtle)."""
    resp = await test_client.post("/drwave/hint", json={
        "question": "What does RSI above 70 indicate?",
        "wrong_answer": "Oversold",
        "correct_answer": "Overbought",
        "hint_level": 1,
    })
    assert resp.status_code == 200
    data = resp.json()
    assert "hint" in data
    assert data["hint_level"] == 1
    assert data["has_next_hint"] is True


@pytest.mark.asyncio
async def test_drwave_hint_level3(test_client):
    """Test hint level 3 (direct)."""
    resp = await test_client.post("/drwave/hint", json={
        "question": "What does RSI above 70 indicate?",
        "wrong_answer": "Oversold",
        "correct_answer": "Overbought",
        "hint_level": 3,
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["hint_level"] == 3
    assert data["has_next_hint"] is False


@pytest.mark.asyncio
async def test_drwave_explain_known_concept(test_client):
    """Test explaining a known concept."""
    resp = await test_client.get("/drwave/explain/rsi")
    assert resp.status_code == 200
    data = resp.json()
    assert data["concept"] == "rsi"
    assert "explanation" in data
    assert "key_points" in data
    assert len(data["key_points"]) > 0
    assert "related_concepts" in data


@pytest.mark.asyncio
async def test_drwave_explain_unknown_concept(test_client):
    """Test explaining an unknown concept without Gemini API."""
    resp = await test_client.get("/drwave/explain/quantum-trading-xyz")
    # Without real Gemini key, should return 404
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_drwave_explain_bollinger(test_client):
    """Test explaining Bollinger Bands concept."""
    resp = await test_client.get("/drwave/explain/bollinger-bands")
    assert resp.status_code == 200
    data = resp.json()
    assert data["title"] == "Bollinger Bands"
    assert "SMA" in data["explanation"] or "standard deviation" in data["explanation"].lower()


@pytest.mark.asyncio
async def test_drwave_ask_validation(test_client):
    """Test input validation — question too short."""
    resp = await test_client.post("/drwave/ask", json={
        "question": "hi",
    })
    assert resp.status_code == 422  # Pydantic validation error
