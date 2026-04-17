"""
uAlgoTrade Bot - Helper Functions
Yardımcı fonksiyonlar
"""

import os
import yaml
from pathlib import Path
from typing import Dict, Any, Optional, Union
from datetime import datetime, timezone
from dotenv import load_dotenv
from loguru import logger


def load_config(config_path: str = 'config/config.yaml') -> Dict[str, Any]:
    """
    YAML config dosyasını yükle ve environment variable'ları çöz.
    
    Args:
        config_path: Config dosyası yolu
    
    Returns:
        Config dictionary
    """
    # .env dosyasını yükle
    env_path = Path('.env')
    if env_path.exists():
        load_dotenv(env_path)
    
    # Config dosyasını oku
    config_file = Path(config_path)
    if not config_file.exists():
        raise FileNotFoundError(f"Config dosyası bulunamadı: {config_path}")
    
    with open(config_file, 'r', encoding='utf-8') as f:
        config = yaml.safe_load(f)
    
    # Environment variable'ları çöz
    config = _resolve_env_vars(config)
    
    return config


def _resolve_env_vars(config: Any) -> Any:
    """
    Config içindeki ${VAR} formatındaki değişkenleri environment'tan çöz.
    
    Args:
        config: Config verisi (dict, list veya scalar)
    
    Returns:
        Çözülmüş config
    """
    if isinstance(config, dict):
        return {k: _resolve_env_vars(v) for k, v in config.items()}
    elif isinstance(config, list):
        return [_resolve_env_vars(item) for item in config]
    elif isinstance(config, str) and config.startswith('${') and config.endswith('}'):
        var_name = config[2:-1]
        return os.getenv(var_name, config)
    else:
        return config


def load_trading_rules(rules_path: str = 'config/trading_rules.yaml') -> Dict[str, Any]:
    """
    Trading rules dosyasını yükle.
    
    Args:
        rules_path: Rules dosyası yolu
    
    Returns:
        Trading rules dictionary
    """
    rules_file = Path(rules_path)
    if not rules_file.exists():
        raise FileNotFoundError(f"Trading rules dosyası bulunamadı: {rules_path}")
    
    with open(rules_file, 'r', encoding='utf-8') as f:
        rules = yaml.safe_load(f)
    
    return rules


def format_price(price: float, precision: int = 2) -> str:
    """
    Fiyatı formatla.
    
    Args:
        price: Fiyat
        precision: Ondalık basamak sayısı
    
    Returns:
        Formatlanmış fiyat string
    """
    return f"{price:,.{precision}f}"


def format_amount(amount: float, precision: int = 6) -> str:
    """
    Miktarı formatla.
    
    Args:
        amount: Miktar
        precision: Ondalık basamak sayısı
    
    Returns:
        Formatlanmış miktar string
    """
    return f"{amount:.{precision}f}"


def format_percentage(value: float, precision: int = 2) -> str:
    """
    Yüzdeyi formatla.
    
    Args:
        value: Yüzde değeri
        precision: Ondalık basamak sayısı
    
    Returns:
        Formatlanmış yüzde string
    """
    sign = '+' if value >= 0 else ''
    return f"{sign}{value:.{precision}f}%"


def calculate_pnl(
    entry_price: float,
    current_price: float,
    amount: float,
    direction: str  # 'long' veya 'short'
) -> Dict[str, float]:
    """
    PnL hesapla.
    
    Args:
        entry_price: Giriş fiyatı
        current_price: Güncel fiyat
        amount: Pozisyon miktarı
        direction: Pozisyon yönü
    
    Returns:
        {'pnl': float, 'pnl_pct': float}
    """
    if direction.lower() == 'long':
        pnl = (current_price - entry_price) * amount
        pnl_pct = ((current_price - entry_price) / entry_price) * 100
    else:  # short
        pnl = (entry_price - current_price) * amount
        pnl_pct = ((entry_price - current_price) / entry_price) * 100
    
    return {
        'pnl': pnl,
        'pnl_pct': pnl_pct
    }


def calculate_position_size(
    account_balance: float,
    risk_pct: float,
    entry_price: float,
    stop_loss: float,
    leverage: int = 1
) -> Dict[str, float]:
    """
    Pozisyon büyüklüğü hesapla.
    
    Args:
        account_balance: Hesap bakiyesi
        risk_pct: Risk yüzdesi
        entry_price: Giriş fiyatı
        stop_loss: Stop loss fiyatı
        leverage: Kaldıraç
    
    Returns:
        {'amount': float, 'notional': float, 'margin': float, 'risk_amount': float}
    """
    # Risk miktarı
    risk_amount = account_balance * (risk_pct / 100)
    
    # SL mesafesi
    sl_distance = abs(entry_price - stop_loss)
    
    if sl_distance == 0:
        return {
            'amount': 0,
            'notional': 0,
            'margin': 0,
            'risk_amount': risk_amount
        }
    
    # Pozisyon miktarı (coin cinsinden)
    amount = risk_amount / sl_distance
    
    # Notional değer
    notional = amount * entry_price
    
    # Gerekli margin
    margin = notional / leverage
    
    return {
        'amount': amount,
        'notional': notional,
        'margin': margin,
        'risk_amount': risk_amount
    }


def timestamp_to_datetime(timestamp: Union[int, float]) -> datetime:
    """
    Unix timestamp'i datetime'a çevir.
    
    Args:
        timestamp: Unix timestamp (ms veya s)
    
    Returns:
        datetime nesnesi
    """
    # Milisaniye kontrolü
    if timestamp > 1e12:
        timestamp = timestamp / 1000
    
    return datetime.fromtimestamp(timestamp, tz=timezone.utc)


def datetime_to_timestamp(dt: datetime) -> int:
    """
    Datetime'ı Unix timestamp'e çevir (ms).
    
    Args:
        dt: datetime nesnesi
    
    Returns:
        Unix timestamp (milisaniye)
    """
    return int(dt.timestamp() * 1000)


def validate_symbol(symbol: str) -> bool:
    """
    Trading çifti formatını doğrula.
    
    Args:
        symbol: Trading çifti (örn: 'BTC/USDT')
    
    Returns:
        Geçerli ise True
    """
    if not symbol or '/' not in symbol:
        return False
    
    parts = symbol.split('/')
    if len(parts) != 2:
        return False
    
    base, quote = parts
    if not base or not quote:
        return False
    
    # Sadece alfanümerik karakterler
    if not base.isalnum() or not quote.isalnum():
        return False
    
    return True


def validate_timeframe(timeframe: str) -> bool:
    """
    Zaman dilimi formatını doğrula.
    
    Args:
        timeframe: Zaman dilimi (örn: '1h', '4h', '1d')
    
    Returns:
        Geçerli ise True
    """
    valid_timeframes = [
        '1m', '3m', '5m', '15m', '30m',
        '1h', '2h', '4h', '6h', '8h', '12h',
        '1d', '3d', '1w', '1M'
    ]
    return timeframe in valid_timeframes


def validate_config(config: Dict) -> tuple[bool, list[str]]:
    """
    Config dosyasını doğrula.
    
    Args:
        config: Config dictionary
    
    Returns:
        (valid, errors) tuple
    """
    errors = []
    
    # Gerekli alanları kontrol et
    required_sections = ['exchange', 'trading', 'risk', 'signals']
    for section in required_sections:
        if section not in config:
            errors.append(f"Eksik section: {section}")
    
    # Trading mode kontrolü
    mode = config.get('trading', {}).get('mode')
    if mode not in ['paper', 'backtest', 'live']:
        errors.append(f"Geçersiz trading mode: {mode}")
    
    # Symbols kontrolü
    symbols = config.get('trading', {}).get('symbols', [])
    for symbol in symbols:
        if not validate_symbol(symbol):
            errors.append(f"Geçersiz symbol: {symbol}")
    
    # Timeframe kontrolü
    tf = config.get('trading', {}).get('timeframe')
    if tf and not validate_timeframe(tf):
        errors.append(f"Geçersiz timeframe: {tf}")
    
    # Risk limitleri kontrolü
    risk = config.get('risk', {})
    if risk.get('max_risk_per_trade_pct', 0) > 5:
        errors.append("max_risk_per_trade_pct 5'i geçmemeli")
    if risk.get('max_daily_loss_pct', 0) > 10:
        errors.append("max_daily_loss_pct 10'u geçmemeli")
    
    return len(errors) == 0, errors


def get_project_root() -> Path:
    """
    Proje kök dizinini döndür.
    
    Returns:
        Proje kök dizini Path
    """
    return Path(__file__).parent.parent


def ensure_directory(path: Union[str, Path]) -> Path:
    """
    Dizinin var olduğundan emin ol, yoksa oluştur.
    
    Args:
        path: Dizin yolu
    
    Returns:
        Path nesnesi
    """
    path = Path(path)
    path.mkdir(parents=True, exist_ok=True)
    return path


def safe_divide(numerator: float, denominator: float, default: float = 0.0) -> float:
    """
    Güvenli bölme işlemi.
    
    Args:
        numerator: Pay
        denominator: Payda
        default: Sıfıra bölünme durumunda varsayılan değer
    
    Returns:
        Bölüm sonucu
    """
    if denominator == 0:
        return default
    return numerator / denominator


def round_to_precision(value: float, precision: int) -> float:
    """
    Değeri belirtilen hassasiyete yuvarla.
    
    Args:
        value: Yuvarlanacak değer
        precision: Ondalık basamak sayısı
    
    Returns:
        Yuvarlanmış değer
    """
    return round(value, precision)


def truncate_to_precision(value: float, precision: int) -> float:
    """
    Değeri belirtilen hassasiyete kes (yuvarlamadan).
    
    Args:
        value: Kesilecek değer
        precision: Ondalık basamak sayısı
    
    Returns:
        Kesilmiş değer
    """
    multiplier = 10 ** precision
    return int(value * multiplier) / multiplier


def print_banner():
    """Bot başlangıç banner'ını yazdır."""
    banner = """
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║     █░█ ▄▀█ █░░ █▀▀ █▀█ ▀█▀ █▀█ ▄▀█ █▀▄ █▀▀                 ║
║     █▄█ █▀█ █▄▄ █▄█ █▄█ ░█░ █▀▄ █▀█ █▄▀ ██▄                 ║
║                                                              ║
║           Elliott Wave + SMC Trading Bot v1.0                ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
    """
    print(banner)
