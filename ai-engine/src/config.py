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

    # efloud strategy mainnet guard — must be True before /bot/strategy
    # accepts testnet=False. Combined with admin JWT for double safety.
    efloud_allow_mainnet: bool = False

    # Telegram
    telegram_bot_token: str = ""
    telegram_chat_id: str = ""

    # Agent defaults
    default_symbols: list[str] = [
        "BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT",
        "ADAUSDT", "AVAXUSDT", "DOTUSDT", "LINKUSDT", "UNIUSDT", "ATOMUSDT",
        "LTCUSDT", "APTUSDT", "ARBUSDT", "OPUSDT", "SUIUSDT", "NEARUSDT",
        "PEPEUSDT", "WIFUSDT",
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

    # Redis + ARQ
    redis_url: str = "redis://localhost:6379/0"
    arq_max_jobs: int = 4
    arq_job_timeout: int = 35
    arq_result_ttl: int = 3600
    use_arq_queue: bool = True  # Feature flag: False = fallback to sync
    arq_strict_mode: bool = False  # Prod: True → sync fallback disabled, 503 when worker down

    # Internal auth
    ai_engine_secret: str = ""

    # AI Model
    gemini_api_key: str = ""

    model_config = {"env_prefix": "U2ALGO_", "env_file": [".env", "../.env"], "extra": "ignore"}


import os as _os


def _get_ai_engine_secret() -> str:
    """Support both legacy and current env var names for internal auth."""
    return _os.getenv("U2ALGO_AI_ENGINE_SECRET") or _os.getenv("AI_ENGINE_SECRET") or ""


def _get_binance_trade_creds() -> tuple[str, str]:
    """Support both prefixed (U2ALGO_) and bare env var names for Binance trading keys."""
    key = (
        _os.getenv("U2ALGO_BINANCE_TRADE_API_KEY")
        or _os.getenv("BINANCE_TRADE_API_KEY")
        or ""
    )
    secret = (
        _os.getenv("U2ALGO_BINANCE_TRADE_API_SECRET")
        or _os.getenv("BINANCE_TRADE_API_SECRET")
        or ""
    )
    return key, secret


# Railway: prefer private endpoint (no egress fees) over public DATABASE_URL
_raw_db = _os.getenv("DATABASE_PRIVATE_URL") or _os.getenv("DATABASE_URL") or _os.getenv("U2ALGO_DATABASE_URL", "")
settings = Settings()
_raw_secret = _get_ai_engine_secret()
if _raw_secret:
    settings.ai_engine_secret = _raw_secret
if _raw_db and not settings.database_url.startswith("postgresql"):
    settings.database_url = _raw_db
elif _raw_db and settings.database_url == "postgresql://postgres:postgres@localhost:5432/ukeytr":
    settings.database_url = _raw_db

# Apply Binance trading key fallback (bare env var → prefixed setting)
_raw_trade_key, _raw_trade_secret = _get_binance_trade_creds()
if _raw_trade_key and not settings.binance_trade_api_key:
    settings.binance_trade_api_key = _raw_trade_key
if _raw_trade_secret and not settings.binance_trade_api_secret:
    settings.binance_trade_api_secret = _raw_trade_secret
