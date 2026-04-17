# AI Agent Swarm — Beceri Tanımları (SKILL.md)

## Ortak Beceriler (Tüm Agent'lar)

### Heartbeat & Sağlık Raporu
- Her 30 saniyede DB'ye heartbeat gönder
- Status: alive/degraded/offline
- Active task sayısı, uptime, versiyon bilgisi

### Memory (Bellek Sistemi)
- Kısa vadeli: Son 50 karar (deque)
- Uzun vadeli: PostgreSQL üzerinde ualgo_agent_memory tablosu
- TTL: Varsayılan 168 saat (7 gün)
- Importance skoru: 0.0-1.0 (yüksek = uzun yaşar)

### Message Bus (Agent İletişimi)
- Pub/sub pattern: topic bazlı yayın
- Format: {sender, topic, payload, timestamp}
- Her analiz sonucu otomatik yayınlanır

---

## Alpha Scout Becerileri

### RSS Feed Parsing
- Çoklu kaynak: CoinTelegraph, CoinDesk, CoinGecko
- HTTP timeout: 10s, retry: 3x
- Fallback: Cache'den oku veya boş sonuç dön

### NLP Sentiment Analizi
- TextBlob polarity: -1.0 ile +1.0
- Keyword scoring: Pozitif/negatif kelime ağırlıkları
- Hibrit skor: (NLP * 0.4) + (keyword * 0.6)

### Market Rejim Sınıflandırma
- 5 rejim: EXTREME_GREED, RISK_ON, NEUTRAL, RISK_OFF, EXTREME_FEAR
- Momentum: Son 5 sentiment skorunun trendi
- Decay: 72 saat sonra eski haberler etkisiz

---

## Technical Analyst Becerileri

### İndikatör Hesaplama
- RSI (14 periyot): Trend + divergence
- Bollinger Bands (20, 2σ): Squeeze + %B
- SMC: Order Block + FVG (20 mum lookback, min 10 pip FVG)
- Elliott Wave: ZigZag (depth=12, dev=5%, backstep=3)
- S/R: Pivot point bazlı destek/direnç

### Confluence Skoru
- Her indikatörden bağımsız yön sinyali
- Minimum 3/6 aynı yön = geçerli sinyal
- Ağırlıklı confidence = Σ(weight_i × confidence_i)

### Entry/Exit Precizyon
- Entry: ATR * 0.1 tolerans bandı
- SL: Yapısal seviye + ATR buffer
- TP: 3 kademeli çıkış (1.5x, 2.5x, EW hedef)

---

## Risk Sentinel Becerileri

### Kill Switch
- Tetik: Günlük -%3 veya toplam -%5 drawdown
- Etki: Tüm yeni işlemler anında durdurulur
- Reset: Sadece operatör onayı ile

### Position Sizing (Kelly Criterion Varyantı)
- Max risk per trade: Portföyün %2'si
- Quantity = risk_amount / |entry - stop_loss|
- Volatilite ayarlama: Yüksek vol → %50 küçültme
- Max tek varlık: Portföyün %25'i

### Trailing Stop
- Tip: ATR bazlı
- Multiplier: 2.0 (normal), 3.0 (yüksek volatilite)
- Aktivasyon: TP1'e ulaştığında

---

## Orchestrator Becerileri

### Paralel Agent Koordinasyonu
- asyncio.gather ile eş zamanlı çalıştırma
- Timeout: Agent başına 10 saniye
- Hata durumunda: Agent sonucu skip, diğerleri devam

### Consensus Voting
- 3 oycu: Alpha (%30), Technical (%40), Risk (%30)
- Hard veto: Risk Sentinel REJECT = kesin REJECT
- Min threshold: weighted_confidence >= 0.55
- Override: Risk %30'dan fazla flag → confidence düşür

### Confidence Blending
- Base: (tech * 0.70) + (sentiment * 0.30)
- Uyumsuzluk: Base - (sentiment * 0.15)
- Rejim penalty: Extreme rejimde -%10 ile -%15
- Final: max(0.0, min(0.95, blended))

---

## Quant Lab Becerileri

### Performans Metrikleri
- Sharpe Ratio: (avg_return - risk_free) / std_return
- Calmar Ratio: annualized_return / max_drawdown
- Win Rate: winning_trades / total_trades
- Profit Factor: gross_profit / gross_loss

### Agent Kalibrasyon
- Her agent'ın oylama doğruluğunu ölç
- Ağırlıkları doğruluğa göre ayarla (quarterly)
- Underperforming agent: Ağırlığını düşür, uyarı logla

### Regime Detection
- 30 günlük moving average ile trend
- Volatilite clustering (GARCH benzeri)
- Korelasyon matrix değişim tespiti
