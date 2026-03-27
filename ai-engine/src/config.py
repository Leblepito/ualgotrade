"""Application configuration loaded from environment variables."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database — Railway provides DATABASE_URL directly
    database_url: str = "postgresql://postgres:postgres@localhost:5432/ukeytr"

    # Service
    app_name: str = "u2Algo AI Engine"
    debug: bool = False
    log_level: str = "INFO"

    # Binance Market Data
    binance_api_key: str = ""
    binance_api_secret: str = ""
    binance_ws_url: str = "wss://stream.binance.com:9443/ws"

    # Binance Trading (Demo by default)
    binance_testnet: bool = True  # True = demo mode (demo-fapi.binance.com)
    binance_trade_api_key: str = ""
    binance_trade_api_secret: str = ""
    binance_testnet_base_url: str = "https://demo-fapi.binance.com"

    # Telegram
    telegram_bot_token: str = ""
    telegram_chat_id: str = ""

    # Agent defaults
    default_symbols: list[str] = [
        "BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT",
        "ADAUSDT", "AVAXUSDT", "DOTUSDT", "MATICUSDT", "LINKUSDT", "UNIUSDT",
        "ATOMUSDT", "LTCUSDT", "FILUSDT", "APTUSDT", "ARBUSDT", "OPUSDT",
        "SUIUSDT", "NEARUSDT", "PEPEUSDT", "WIFUSDT", "FETUSDT", "RENDERUSDT",
        "INJUSDT", "SEIUSDT", "TIAUSDT", "JUPUSDT", "STXUSDT", "IMXUSDT",
        "AAVEUSDT", "MKRUSDT", "GRTUSDT", "SANDUSDT", "MANAUSDT", "AXSUSDT",
        "GALAUSDT", "CRVUSDT", "DYDXUSDT", "1INCHUSDT", "COMPUSDT", "SNXUSDT",
        "SUSHIUSDT", "YFIUSDT", "ALGOUSDT", "ENSUSDT", "FLOKIUSDT", "BONKUSDT",
    ]
    default_timeframes: list[str] = ["4h", "1h", "15m"]
    scan_interval_seconds: int = 60
    risk_check_interval_seconds: int = 5

    # Thresholds
    min_consensus_confidence: float = 0.50
    max_risk_per_trade: float = 0.02
    kill_switch_drawdown: float = 0.05

    # Extended risk controls
    max_daily_trades: int = 10
    cool_down_after_loss_seconds: int = 3600
    max_single_asset_ratio: float = 0.25
    max_position_correlation: float = 0.7

    # Sentiment tuning
    sentiment_time_decay_hours: int = 72
    sentiment_momentum_lookback: int = 5

    # Enhanced regime thresholds
    extreme_greed_threshold: float = 0.6
    extreme_fear_threshold: float = -0.45

    # Dynamic ATR multipliers
    high_volatility_atr_pct: float = 0.03
    low_volatility_atr_pct: float = 0.01

    # Internal auth
    ai_engine_secret: str = ""

    # AI Model
    gemini_api_key: str = ""

    # COWORK-main Bridge (ireska.com/world 3D visualization)
    # Auto-enabled when COWORK URL is set; always on for local dev (localhost:8888)
    cowork_bridge_url: str = "http://localhost:8888"
    cowork_bridge_enabled: bool = True

    model_config = {"env_prefix": "U2ALGO_", "env_file": [".env", "../.env"], "extra": "ignore"}


import os as _os

# Railway: prefer private endpoint (no egress fees) over public DATABASE_URL
_raw_db = _os.getenv("DATABASE_PRIVATE_URL") or _os.getenv("DATABASE_URL") or _os.getenv("U2ALGO_DATABASE_URL", "")
settings = Settings()
if _raw_db and not settings.database_url.startswith("postgresql"):
    settings.database_url = _raw_db
elif _raw_db and settings.database_url == "postgresql://postgres:postgres@localhost:5432/ukeytr":
    settings.database_url = _raw_db
