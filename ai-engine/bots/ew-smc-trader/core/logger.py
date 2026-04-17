"""
uAlgoTrade Bot - Logging System
Loguru tabanlı yapılandırılmış logging
"""

import sys
from pathlib import Path
from datetime import datetime
from loguru import logger


def setup_logger(
    log_level: str = "INFO",
    log_dir: str = "logs",
    console_output: bool = True,
    file_output: bool = True,
    rotation: str = "10 MB",
    retention: str = "7 days"
) -> logger:
    """
    Logger'ı yapılandır ve döndür.
    
    Args:
        log_level: Log seviyesi (DEBUG, INFO, WARNING, ERROR, CRITICAL)
        log_dir: Log dosyalarının kaydedileceği dizin
        console_output: Konsola çıktı verilsin mi
        file_output: Dosyaya yazılsın mı
        rotation: Dosya rotasyon boyutu
        retention: Eski logların tutulma süresi
    
    Returns:
        Yapılandırılmış logger instance
    """
    # Mevcut handler'ları temizle
    logger.remove()
    
    # Log formatı
    log_format = (
        "<green>{time:YYYY-MM-DD HH:mm:ss}</green> | "
        "<level>{level: <8}</level> | "
        "<cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> | "
        "<level>{message}</level>"
    )
    
    # Basit format (dosya için)
    file_format = (
        "{time:YYYY-MM-DD HH:mm:ss} | "
        "{level: <8} | "
        "{name}:{function}:{line} | "
        "{message}"
    )
    
    # Console handler
    if console_output:
        logger.add(
            sys.stdout,
            format=log_format,
            level=log_level,
            colorize=True,
            backtrace=True,
            diagnose=True
        )
    
    # File handler
    if file_output:
        log_path = Path(log_dir)
        log_path.mkdir(parents=True, exist_ok=True)
        
        # Ana log dosyası
        log_file = log_path / f"bot_{datetime.now().strftime('%Y%m%d')}.log"
        logger.add(
            str(log_file),
            format=file_format,
            level=log_level,
            rotation=rotation,
            retention=retention,
            compression="zip",
            backtrace=True,
            diagnose=True
        )
        
        # Error log dosyası (sadece ERROR ve üstü)
        error_log_file = log_path / f"errors_{datetime.now().strftime('%Y%m%d')}.log"
        logger.add(
            str(error_log_file),
            format=file_format,
            level="ERROR",
            rotation=rotation,
            retention=retention,
            compression="zip",
            backtrace=True,
            diagnose=True
        )
    
    return logger


def get_logger(name: str = None) -> logger:
    """
    İsimlendirilmiş logger döndür.
    
    Args:
        name: Logger ismi (opsiyonel)
    
    Returns:
        Logger instance
    """
    if name:
        return logger.bind(name=name)
    return logger


# Trade logging için özel fonksiyonlar
def log_signal(signal_data: dict) -> None:
    """Sinyal bilgilerini logla."""
    logger.info(
        f"📊 SIGNAL | "
        f"Symbol: {signal_data.get('symbol', 'N/A')} | "
        f"Direction: {signal_data.get('direction', 'N/A')} | "
        f"EW Score: {signal_data.get('ew_score', 0):.1f} | "
        f"SMC Score: {signal_data.get('smc_score', 0):.1f} | "
        f"Final Score: {signal_data.get('final_score', 0):.1f}"
    )


def log_trade(trade_data: dict) -> None:
    """Trade bilgilerini logla."""
    logger.info(
        f"💰 TRADE | "
        f"Symbol: {trade_data.get('symbol', 'N/A')} | "
        f"Side: {trade_data.get('side', 'N/A')} | "
        f"Size: {trade_data.get('size', 0):.6f} | "
        f"Entry: {trade_data.get('entry', 0):.2f} | "
        f"SL: {trade_data.get('sl', 0):.2f} | "
        f"TP: {trade_data.get('tp', 0):.2f}"
    )


def log_position_update(position_data: dict) -> None:
    """Pozisyon güncelleme bilgilerini logla."""
    logger.info(
        f"📈 POSITION | "
        f"Symbol: {position_data.get('symbol', 'N/A')} | "
        f"PnL: {position_data.get('pnl', 0):+.2f} USDT | "
        f"PnL %: {position_data.get('pnl_pct', 0):+.2f}%"
    )


def log_error(error_msg: str, exc_info: Exception = None) -> None:
    """Hata bilgilerini logla."""
    if exc_info:
        logger.exception(f"❌ ERROR | {error_msg}")
    else:
        logger.error(f"❌ ERROR | {error_msg}")


# Module-level logger
bot_logger = get_logger("uAlgoTrade")
