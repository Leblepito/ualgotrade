# Changelog

Tüm önemli değişiklikler bu dosyada belgelenir.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)

---

## [1.0.0] - 2026-03-01 - MVP Release

### ✨ Added

#### Core System
- **Config Management**: YAML tabanlı yapılandırma sistemi
- **Logger**: Loguru tabanlı structured logging
- **Exchange Manager**: Binance entegrasyonu + simülasyon modu
- **Data Manager**: OHLCV veri yönetimi ve caching

#### Analysis Engines
- **Elliott Wave Analyzer**
  - 5-dalga impulse pattern tespiti
  - Hard rule validasyonu (R1, R2, R3)
  - ZigZag pivot detection
  - ADX trend filtresi
  - Wave-based sinyal üretimi (Wave 2, 4, 5 sonu)
  
- **SMC Analyzer**
  - Order Block (OB) tespiti
  - Fair Value Gap (FVG) analizi
  - Break of Structure (BOS) detection
  - Change of Character (CHOCH) detection
  - Premium/Discount zone hesaplama
  - Confluence scoring (Tier 1-4)

- **Signal Generator**
  - EW + SMC + AI confidence birleştirme
  - Weighted scoring (40% EW, 35% SMC, 25% AI)
  - Entry condition validation
  - Dynamic SL/TP hesaplama
  - Position sizing

#### Trading System
- **Position Management**
  - Position dataclass
  - PnL hesaplama
  - SL/TP monitoring
  
- **Risk Manager**
  - Trade validation
  - Max position kontrolü
  - Daily loss limit
  - Position size calculation
  
- **Paper Trader**
  - Simulated trade execution
  - Balance tracking
  - Performance metrics
  - Trade history export
  - State persistence

#### Utils
- **Technical Indicators**: ATR, RSI, ADX, EMA, SMA, ZigZag
- **Helpers**: Config loading, formatting, validation

#### Testing
- Unit tests for analysis modules
- Integration tests
- Multiple scenario testing

#### Documentation
- README.md
- QUICKSTART.md
- DEPLOYMENT.md
- PROJECT_SUMMARY.md
- Code comments

### 🔧 Technical Details
- Python 3.9+ support
- Async-ready architecture
- Simulation mode (no API key required)
- Graceful shutdown
- State persistence

---

## [Planned] - Faz 2

### 🎯 Planned Features
- [ ] Gate.io exchange entegrasyonu
- [ ] Backtest modu
- [ ] Gelişmiş Elliott Wave kuralları
- [ ] Multi-timeframe analiz
- [ ] Correlation-based position limits
- [ ] Trailing stop-loss

---

## [Planned] - Faz 3

### 🎯 Planned Features
- [ ] ML model entegrasyonu (gerçek AI confidence)
- [ ] Live trading modu
- [ ] Advanced risk management
- [ ] Web dashboard
- [ ] Real-time alerts

---

## [Planned] - Faz 4

### 🎯 Planned Features
- [ ] Telegram bot entegrasyonu
- [ ] Push notification sistemi
- [ ] Portfolio yönetimi
- [ ] Multi-account support
- [ ] Custom strategy builder

---

## Notes

### Versioning
- Major: Breaking changes
- Minor: New features
- Patch: Bug fixes

### Branches
- `main`: Stable releases
- `develop`: Development
- `feature/*`: New features
- `fix/*`: Bug fixes
