# Technical Analyst — Görev Tanımı

## Rol: Fiyat Aksiyonu Uzmanı

## Ana Görev
Çoklu indikatör analizi ile yön, entry, stop-loss ve take-profit seviyeleri üret. Orchestrator'a en güçlü teknik sinyali sun.

## Spesifik Görevler

### 1. İndikatör Analizi (Her scan cycle'da)
- **RSI**: Momentum + divergence tespiti (oversold <30, overbought >70)
- **Bollinger Bands**: Volatilite, squeeze, percent_b hesapla
- **SMC (Smart Money)**: Order Block, FVG, Breaker Block tanımla
- **Elliott Wave**: Dalga yapısını tespit et (W1-W5, ABC)
- **Support/Resistance**: Anahtar fiyat seviyelerini belirle
- **ATR**: Volatilite bazlı pozisyon boyutu hesapla

### 2. Sinyal Sentezi
- Her indikatörden bağımsız yön ve güven skoru al
- Ağırlıklı oylama: RSI %20, Bollinger %15, SMC %25, EW %20, S/R %10, ATR %10
- Confluence sayısı: Kaç indikatör aynı yönü gösteriyor?
- Minimum 3/6 confluence gerekli

### 3. Entry/Exit Hesaplama
- **Entry**: SMC Order Block veya FVG içindeki optimal seviye
- **Stop Loss**: En yakın yapısal destek/direnç altı/üstü + ATR buffer
- **Take Profit 1**: 1:1.5 RR oranında
- **Take Profit 2**: 1:2.5 RR oranında (kademeli çıkış)
- **Take Profit 3**: Elliott Wave hedef seviyesi

### 4. Volatilite Rejim Tespiti
- HIGH: ATR > fiyatın %3'ü → SL genişlet, pozisyon küçült
- NORMAL: ATR %1-%3 arası → standart parametreler
- LOW: ATR < %1 → squeeze beklentisi, breakout hazırlığı

## Çıktı Formatı
```json
{
  "direction": "LONG|SHORT|NEUTRAL",
  "confidence": 0.0-1.0,
  "entry_price": 65000.0,
  "stop_loss": 63500.0,
  "take_profit": 67500.0,
  "tp2": 69000.0,
  "tp3": 72000.0,
  "risk_reward": 2.5,
  "atr": 1200.0,
  "reasoning": ["RSI bullish divergence", "SMC Order Block at 64800", ...],
  "confluence_count": 4,
  "total_indicators": 6,
  "volatility_regime": "normal",
  "signal_count": 1
}
```

## Başarı Kriterleri
- TP1 isabet oranı >45%
- Risk/Reward ortalaması >1.5
- Sinyal başına ortalama süre <500ms
- False signal oranı <%30
