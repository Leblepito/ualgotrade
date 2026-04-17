#!/usr/bin/env python3
"""
uAlgoTrade Bot - Main Entry Point
Elliott Wave + SMC Trading Bot

Usage:
    python main.py                  # Normal çalıştır
    python main.py --mode paper     # Paper trading modu
    python main.py --test           # Test modu (sadece veri çek)
    python main.py --config custom.yaml  # Özel config dosyası
"""

import sys
import argparse
import signal
import time
from pathlib import Path
from datetime import datetime

# Proje kök dizinini Python path'ine ekle
PROJECT_ROOT = Path(__file__).parent
sys.path.insert(0, str(PROJECT_ROOT))

from core.logger import setup_logger, bot_logger, log_signal, log_trade
from core.exchange import ExchangeManager
from core.data_manager import DataManager
from utils.helpers import (
    load_config, 
    load_trading_rules, 
    validate_config,
    print_banner
)
from analysis.elliott_wave import ElliottWaveAnalyzer
from analysis.smc import SMCAnalyzer
from analysis.signal_generator import SignalGenerator
from trading.paper_trader import PaperTrader
from trading.position import PositionStatus


class TradingBot:
    """
    Ana trading bot sınıfı.
    Tüm modülleri koordine eder.
    """
    
    def __init__(self, config_path: str = 'config/config.yaml'):
        """
        Bot'u başlat.
        
        Args:
            config_path: Config dosyası yolu
        """
        self.config_path = config_path
        self.config = None
        self.rules = None
        self.exchange = None
        self.data_manager = None
        self.ew_analyzer = None
        self.smc_analyzer = None
        self.signal_generator = None
        self.paper_trader = None
        self.running = False
        self.signals_generated = []
        self.trading_mode = None
        
        # Signal handler'ları ayarla
        signal.signal(signal.SIGINT, self._signal_handler)
        signal.signal(signal.SIGTERM, self._signal_handler)
    
    def _signal_handler(self, signum, frame):
        """Graceful shutdown için signal handler."""
        bot_logger.warning(f"⚠️ Signal alındı ({signum}), kapatılıyor...")
        self.running = False
    
    def initialize(self) -> bool:
        """
        Bot bileşenlerini başlat.
        
        Returns:
            Başarılı ise True
        """
        try:
            bot_logger.info("🚀 Bot başlatılıyor...")
            
            # Config yükle
            bot_logger.info("📋 Config yükleniyor...")
            self.config = load_config(self.config_path)
            
            # Config doğrula
            valid, errors = validate_config(self.config)
            if not valid:
                for error in errors:
                    bot_logger.error(f"Config hatası: {error}")
                return False
            
            # Trading rules yükle
            bot_logger.info("📋 Trading rules yükleniyor...")
            self.rules = load_trading_rules('config/trading_rules.yaml')
            
            # Logger'ı yapılandır
            log_config = self.config.get('logging', {})
            setup_logger(
                log_level=log_config.get('level', 'INFO'),
                log_dir=log_config.get('log_dir', 'logs'),
                console_output=log_config.get('console', True),
                file_output=log_config.get('file', True)
            )
            
            # Exchange manager oluştur
            bot_logger.info("🔗 Exchange bağlantısı kuruluyor...")
            exchange_config = {
                **self.config.get('exchange', {}),
                'trading_mode': self.config.get('trading', {}).get('mode', 'paper'),
                'initial_balance': self.config.get('account', {}).get('initial_balance', 10000)
            }
            self.exchange = ExchangeManager(exchange_config)
            
            # Data manager oluştur
            bot_logger.info("📊 Data manager başlatılıyor...")
            self.data_manager = DataManager(self.exchange, self.config)
            
            # Analiz motorlarını oluştur
            bot_logger.info("📈 Analiz motorları başlatılıyor...")
            self.ew_analyzer = ElliottWaveAnalyzer(self.rules)
            self.smc_analyzer = SMCAnalyzer(self.rules)
            self.signal_generator = SignalGenerator(self.config)
            
            # Paper trader oluştur
            self.trading_mode = self.config.get('trading', {}).get('mode', 'paper')
            if self.trading_mode == 'paper':
                bot_logger.info("📝 Paper Trader başlatılıyor...")
                self.paper_trader = PaperTrader(self.config, self.exchange, self.data_manager)
                
                # Önceki state'i yükle (varsa)
                self.paper_trader.load_state()
            
            bot_logger.info("✅ Bot başlatma tamamlandı!")
            return True
            
        except FileNotFoundError as e:
            bot_logger.error(f"❌ Dosya bulunamadı: {e}")
            return False
        except Exception as e:
            bot_logger.error(f"❌ Başlatma hatası: {e}")
            return False
    
    def run_test(self) -> None:
        """
        Test modu - Sadece veri çekme ve gösterme.
        """
        bot_logger.info("🧪 Test modu başlatıldı...")
        
        symbols = self.config.get('trading', {}).get('symbols', ['BTC/USDT'])
        timeframe = self.config.get('trading', {}).get('timeframe', '1h')
        
        for symbol in symbols:
            bot_logger.info(f"\n{'='*60}")
            bot_logger.info(f"📈 {symbol} verisi çekiliyor...")
            
            # Market data çek
            df = self.data_manager.get_market_data(symbol, timeframe, limit=100)
            
            if df.empty:
                bot_logger.warning(f"⚠️ {symbol} için veri alınamadı")
                continue
            
            # Özet bilgileri göster
            summary = self.data_manager.get_data_summary(df)
            
            bot_logger.info(f"\n📊 {symbol} Özet:")
            bot_logger.info(f"  • Toplam Mum: {summary['total_bars']}")
            bot_logger.info(f"  • Başlangıç: {summary['start_time']}")
            bot_logger.info(f"  • Bitiş: {summary['end_time']}")
            bot_logger.info(f"  • Son Kapanış: ${summary['latest_close']:,.2f}")
            bot_logger.info(f"  • ATR(14): ${summary['atr_14']:,.2f}")
            bot_logger.info(f"  • RSI(14): {summary['rsi_14']:.1f}")
            bot_logger.info(f"  • ADX(14): {summary['adx_14']:.1f}")
            bot_logger.info(f"  • Trend: {summary['trend']}")
            bot_logger.info(f"  • Volatilite: {summary['volatility_pct']:.2f}%")
            
            # Son 5 mum
            bot_logger.info(f"\n📉 Son 5 Mum:")
            for idx, row in df.tail(5).iterrows():
                change = ((row['close'] - row['open']) / row['open']) * 100
                emoji = "🟢" if change >= 0 else "🔴"
                bot_logger.info(
                    f"  {emoji} {idx.strftime('%Y-%m-%d %H:%M')} | "
                    f"O: {row['open']:,.2f} | H: {row['high']:,.2f} | "
                    f"L: {row['low']:,.2f} | C: {row['close']:,.2f} | "
                    f"V: {row['volume']:,.0f} | {change:+.2f}%"
                )
            
            # Ticker bilgisi
            ticker = self.exchange.fetch_ticker(symbol)
            if ticker:
                bot_logger.info(f"\n💰 Anlık Fiyat:")
                bot_logger.info(f"  • Last: ${ticker.get('last', 0):,.2f}")
                bot_logger.info(f"  • Bid: ${ticker.get('bid', 0):,.2f}")
                bot_logger.info(f"  • Ask: ${ticker.get('ask', 0):,.2f}")
                bot_logger.info(f"  • 24h High: ${ticker.get('high', 0):,.2f}")
                bot_logger.info(f"  • 24h Low: ${ticker.get('low', 0):,.2f}")
            
            # Balance bilgisi
            balance = self.exchange.fetch_balance()
            if balance:
                usdt = balance.get('USDT', {})
                bot_logger.info(f"\n💵 Bakiye (Paper):")
                bot_logger.info(f"  • Free: ${usdt.get('free', 0):,.2f}")
                bot_logger.info(f"  • Used: ${usdt.get('used', 0):,.2f}")
                bot_logger.info(f"  • Total: ${usdt.get('total', 0):,.2f}")
        
        bot_logger.info(f"\n{'='*60}")
        bot_logger.info("✅ Test tamamlandı!")
    
    def run(self) -> None:
        """
        Ana bot loop'u - Normal analiz modu.
        """
        self.running = True
        interval = self.config.get('trading', {}).get('analysis_interval_seconds', 900)
        
        bot_logger.info(f"🤖 Bot çalışıyor (Analiz aralığı: {interval}s)")
        bot_logger.info(f"   Mode: {self.config.get('trading', {}).get('mode', 'paper')}")
        bot_logger.info(f"   Symbols: {self.config.get('trading', {}).get('symbols', [])}")
        bot_logger.info("   Durdurmak için Ctrl+C")
        
        cycle_count = 0
        
        while self.running:
            try:
                cycle_count += 1
                bot_logger.info(f"\n{'='*60}")
                bot_logger.info(f"🔄 Analiz Döngüsü #{cycle_count} - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
                
                # Her sembol için analiz yap
                symbols = self.config.get('trading', {}).get('symbols', ['BTC/USDT'])
                timeframe = self.config.get('trading', {}).get('timeframe', '1h')
                
                for symbol in symbols:
                    self._analyze_symbol(symbol, timeframe)
                
                # Sonraki döngüye kadar bekle
                if self.running:
                    bot_logger.info(f"⏳ Sonraki analiz {interval}s sonra...")
                    
                    # Beklerken interrupt kontrolü
                    for _ in range(interval):
                        if not self.running:
                            break
                        time.sleep(1)
                        
            except Exception as e:
                bot_logger.error(f"❌ Döngü hatası: {e}")
                time.sleep(10)
        
        bot_logger.info("👋 Bot kapatıldı.")
    
    def run_paper_trading(self) -> None:
        """
        Paper trading modu - Simülasyon ile trade yap.
        """
        if not self.paper_trader:
            bot_logger.error("❌ Paper trader başlatılmamış!")
            return
        
        self.running = True
        interval = self.config.get('trading', {}).get('analysis_interval_seconds', 300)  # Default 5 dakika
        
        bot_logger.info("🚀 Paper Trading Başlatıldı")
        bot_logger.info(f"   Initial Balance: ${self.paper_trader.balance:.2f}")
        bot_logger.info(f"   Symbols: {self.config.get('trading', {}).get('symbols', [])}")
        bot_logger.info(f"   Analiz Aralığı: {interval}s")
        bot_logger.info("   Durdurmak için Ctrl+C")
        
        iteration = 0
        
        while self.running:
            try:
                iteration += 1
                bot_logger.info(f"\n{'='*60}")
                bot_logger.info(f"📊 Paper Trading Döngü #{iteration} - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
                
                # 1. Açık pozisyonları güncelle (SL/TP kontrolü)
                closed = self.paper_trader.update_positions()
                if closed:
                    bot_logger.info(f"   🔴 {len(closed)} pozisyon kapatıldı")
                    for pos in closed:
                        log_trade(
                            symbol=pos.symbol,
                            side=pos.side.value,
                            amount=pos.size,
                            price=pos.exit_price,
                            order_type='MARKET',
                            pnl=pos.pnl
                        )
                
                # 2. Her sembol için analiz yap
                symbols = self.config.get('trading', {}).get('symbols', ['BTC/USDT'])
                timeframe = self.config.get('trading', {}).get('timeframe', '1h')
                
                for symbol in symbols:
                    signal = self._analyze_symbol(symbol, timeframe)
                    
                    # 3. Sinyal varsa trade aç
                    if signal and signal.get('signal') != 'NEUTRAL':
                        position = self.paper_trader.execute_signal(signal)
                        
                        if position:
                            log_trade(
                                symbol=position.symbol,
                                side=position.side.value,
                                amount=position.size,
                                price=position.entry_price,
                                order_type='MARKET'
                            )
                
                # 4. Performance özeti
                perf = self.paper_trader.get_performance_summary()
                self._print_paper_trading_summary(perf)
                
                # 5. Trade history kaydet (her 10 iterasyonda)
                if iteration % 10 == 0:
                    self.paper_trader.save_trade_history()
                    self.paper_trader.save_performance_log()
                    self.paper_trader.save_state()
                
                # Risk kontrolü
                should_stop, reason = self.paper_trader.risk_manager.should_stop_trading(
                    self.paper_trader.balance,
                    self.paper_trader.initial_balance,
                    self.paper_trader.positions
                )
                if should_stop:
                    bot_logger.warning(f"⚠️ Risk limit: {reason}")
                    bot_logger.warning("   Trading durduruldu. Manuel müdahale gerekli.")
                    # Pozisyonları kapat
                    self.paper_trader.close_all_positions('RISK_LIMIT')
                    break
                
                # Sonraki döngüye kadar bekle
                if self.running:
                    bot_logger.info(f"⏳ Sonraki analiz {interval}s sonra...")
                    for _ in range(interval):
                        if not self.running:
                            break
                        time.sleep(1)
                        
            except Exception as e:
                bot_logger.error(f"❌ Paper trading hatası: {e}")
                import traceback
                bot_logger.debug(traceback.format_exc())
                time.sleep(10)
        
        # Son durum kaydet
        if self.paper_trader:
            self.paper_trader.save_trade_history()
            self.paper_trader.save_state()
            self.paper_trader.print_status()
        
        bot_logger.info("👋 Paper Trading sonlandırıldı.")
    
    def _print_paper_trading_summary(self, perf: dict) -> None:
        """
        Paper trading performans özetini göster.
        """
        bot_logger.info(f"\n📊 Performance Summary:")
        bot_logger.info(f"   💰 Balance: ${perf['current_balance']:.2f} ({perf['total_return_pct']:+.2f}%)")
        bot_logger.info(f"   📈 Total PnL: ${perf['total_pnl']:.2f}")
        bot_logger.info(f"   🎯 Trades: {perf['total_trades']} | Win Rate: {perf['win_rate']:.1f}%")
        bot_logger.info(f"   📌 Open Positions: {perf['open_positions']}")
        
        if perf['max_drawdown_pct'] > 0:
            bot_logger.info(f"   📉 Max Drawdown: {perf['max_drawdown_pct']:.2f}%")
    
    def _analyze_symbol(self, symbol: str, timeframe: str) -> dict:
        """
        Tek sembol için tam analiz yap.
        
        Args:
            symbol: Trading çifti
            timeframe: Zaman dilimi
            
        Returns:
            Signal dictionary veya None
        """
        try:
            bot_logger.info(f"📈 {symbol} analiz ediliyor...")
            
            # 1. Veri çek
            df = self.data_manager.get_market_data(symbol, timeframe, limit=500)
            
            if df.empty:
                bot_logger.warning(f"⚠️ {symbol} için veri alınamadı")
                return None
            
            # Veri kalitesi kontrol
            valid, msg = self.data_manager.validate_data_quality(df)
            if not valid:
                bot_logger.warning(f"⚠️ Veri kalitesi sorunu: {msg}")
                return None
            
            # Özet al
            summary = self.data_manager.get_data_summary(df)
            current_price = summary['latest_close']
            
            bot_logger.info(
                f"  📊 {symbol} | Fiyat: ${current_price:,.2f} | "
                f"RSI: {summary['rsi_14']:.1f} | ADX: {summary['adx_14']:.1f} | "
                f"Trend: {summary['trend']}"
            )
            
            # 2. Elliott Wave analizi
            bot_logger.debug(f"  🌊 Elliott Wave analizi yapılıyor...")
            ew_result = self.ew_analyzer.analyze(df)
            
            ew_wave = ew_result.get('current_wave') or 'N/A'
            ew_score = ew_result.get('score', 0)
            bot_logger.info(f"  🌊 EW Score: {ew_score} | Wave: {ew_wave} | Trend: {ew_result.get('trend', 'N/A')}")
            
            # 3. SMC analizi
            bot_logger.debug(f"  💎 SMC analizi yapılıyor...")
            smc_result = self.smc_analyzer.analyze(df)
            
            smc_score = smc_result.get('score', 0)
            smc_tier = smc_result.get('tier', 4)
            zone = smc_result.get('premium_discount_zone', {}).get('zone', 'N/A')
            bot_logger.info(
                f"  💎 SMC Score: {smc_score} | Tier: {smc_tier} | "
                f"Zone: {zone} | OBs: {len(smc_result.get('order_blocks', []))} | "
                f"FVGs: {len(smc_result.get('fvgs', []))}"
            )
            
            # 4. Sinyal üret
            signal = self.signal_generator.generate_signals(symbol, df, ew_result, smc_result)
            
            # 5. Sonucu logla
            final_score = signal.get('final_score', 0)
            signal_type = signal.get('signal', 'NEUTRAL')
            ai_conf = signal.get('ai_confidence', 0)
            
            if signal_type != 'NEUTRAL':
                bot_logger.info(
                    f"  🎯 SIGNAL: {signal_type} | "
                    f"Final Score: {final_score:.1f} | "
                    f"AI Conf: {ai_conf:.2f}"
                )
                
                if signal.get('entry_price'):
                    bot_logger.info(
                        f"  📍 Entry: ${signal['entry_price']:,.2f} | "
                        f"SL: ${signal['stop_loss']:,.2f} | "
                        f"TP: ${signal['take_profit']:,.2f} | "
                        f"Size: {signal.get('position_size', 0):.6f}"
                    )
                
                # Log signal with structured logger
                log_signal(
                    symbol=symbol,
                    signal=signal_type,
                    price=current_price,
                    details={
                        'final_score': final_score,
                        'ew_score': ew_score,
                        'smc_score': smc_score,
                        'ai_confidence': ai_conf
                    }
                )
                
                # Sinyali kaydet
                self.signals_generated.append(signal)
            else:
                bot_logger.info(f"  ⏸️ No actionable signal (Score: {final_score:.1f})")
                
                # Entry koşullarını göster
                entry_conds = signal.get('details', {}).get('entry_conditions', {})
                if entry_conds:
                    failed = [k for k, v in entry_conds.items() if k.endswith('_pass') and not v]
                    if failed:
                        bot_logger.debug(f"  ⚠️ Failed conditions: {', '.join(failed)}")
            
            return signal
            
        except Exception as e:
            bot_logger.error(f"❌ {symbol} analiz hatası: {e}")
            import traceback
            bot_logger.debug(traceback.format_exc())
            return None
    
    def shutdown(self) -> None:
        """Bot'u düzgün şekilde kapat."""
        bot_logger.info("🛑 Bot kapatılıyor...")
        
        # Paper trader state kaydet
        if self.paper_trader:
            bot_logger.info("   💾 Paper trader state kaydediliyor...")
            self.paper_trader.save_state()
            self.paper_trader.save_trade_history()
        
        if self.exchange:
            self.exchange.close()
        
        if self.data_manager:
            self.data_manager.clear_cache()
        
        bot_logger.info("✅ Kapatma tamamlandı.")


def main():
    """Ana giriş noktası."""
    # Argüman parser
    parser = argparse.ArgumentParser(
        description='uAlgoTrade - Elliott Wave + SMC Trading Bot'
    )
    parser.add_argument(
        '--config', '-c',
        type=str,
        default='config/config.yaml',
        help='Config dosyası yolu'
    )
    parser.add_argument(
        '--mode', '-m',
        type=str,
        choices=['paper', 'analyze', 'backtest', 'live'],
        default=None,
        help='Trading modu (paper, analyze, backtest, live)'
    )
    parser.add_argument(
        '--test', '-t',
        action='store_true',
        help='Test modu (sadece veri çek ve göster)'
    )
    
    args = parser.parse_args()
    
    # Banner göster
    print_banner()
    
    # Bot oluştur
    bot = TradingBot(config_path=args.config)
    
    # Başlat
    if not bot.initialize():
        bot_logger.error("❌ Bot başlatılamadı!")
        sys.exit(1)
    
    # Mode override (command line > config)
    mode = args.mode or bot.trading_mode or 'paper'
    
    try:
        if args.test:
            # Test modu
            bot.run_test()
        elif mode == 'paper':
            # Paper trading modu
            bot.run_paper_trading()
        elif mode == 'analyze':
            # Sadece analiz modu (trading yok)
            bot.run()
        else:
            # Diğer modlar için varsayılan çalışma
            bot_logger.warning(f"⚠️ {mode} modu henüz implemente edilmedi, paper trading kullanılıyor")
            bot.run_paper_trading()
    except KeyboardInterrupt:
        bot_logger.warning("\n⚠️ Kullanıcı tarafından durduruldu")
    finally:
        bot.shutdown()


if __name__ == "__main__":
    main()
