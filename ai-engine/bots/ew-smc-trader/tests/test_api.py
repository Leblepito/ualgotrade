"""
API Endpoint Tests
===================
FastAPI test client ile tüm endpoint'leri test et.
"""

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    """Test client oluştur (bot başlatmadan)."""
    # Lifespan'ı devre dışı bırakarak test et
    import os
    os.environ["TRADING_MODE"] = "paper"
    os.environ["ANALYSIS_INTERVAL"] = "99999"  # Bot loop'u geciktir

    from api.app import app
    with TestClient(app) as c:
        yield c


class TestHealthEndpoints:
    """Sistem endpoint'leri."""

    def test_root(self, client):
        r = client.get("/")
        assert r.status_code == 200
        data = r.json()
        assert data["service"] == "uAlgoTrade Bot API"
        assert "endpoints" in data

    def test_health(self, client):
        r = client.get("/health")
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "healthy"
        assert "bot_running" in data
        assert "uptime_seconds" in data


class TestSignalEndpoints:
    """Sinyal endpoint'leri."""

    def test_list_signals(self, client):
        r = client.get("/api/v1/signals")
        assert r.status_code == 200
        data = r.json()
        assert "signals" in data
        assert "count" in data

    def test_active_signals(self, client):
        r = client.get("/api/v1/signals/active")
        assert r.status_code == 200
        data = r.json()
        assert "active_signals" in data

    def test_latest_signal(self, client):
        r = client.get("/api/v1/signals/latest")
        assert r.status_code == 200


class TestTradeEndpoints:
    """Trade endpoint'leri."""

    def test_list_trades(self, client):
        r = client.get("/api/v1/trades")
        assert r.status_code == 200
        data = r.json()
        assert "trades" in data

    def test_trade_history(self, client):
        r = client.get("/api/v1/trades/history")
        assert r.status_code == 200
        data = r.json()
        assert "history" in data

    def test_trade_summary(self, client):
        r = client.get("/api/v1/trades/summary")
        assert r.status_code == 200


class TestBotEndpoints:
    """Bot kontrol endpoint'leri."""

    def test_bot_status(self, client):
        r = client.get("/api/v1/bot/status")
        assert r.status_code == 200
        data = r.json()
        assert "running" in data
        assert "trading_mode" in data

    def test_bot_config(self, client):
        r = client.get("/api/v1/bot/config")
        assert r.status_code == 200


class TestPerformanceEndpoints:
    """Performans endpoint'leri."""

    def test_performance(self, client):
        r = client.get("/api/v1/performance")
        assert r.status_code == 200

    def test_equity(self, client):
        r = client.get("/api/v1/performance/equity")
        assert r.status_code == 200
        data = r.json()
        assert "equity" in data

    def test_daily_pnl(self, client):
        r = client.get("/api/v1/performance/daily")
        assert r.status_code == 200
        data = r.json()
        assert "daily" in data
