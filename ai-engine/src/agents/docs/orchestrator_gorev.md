# PrimeOrchestrator — Görev Tanımı

## Rol: Beyin (The Brain)

## Ana Görev
Tüm agent'ları koordine et, sinyalleri topla, consensus oylama yap, son kararı ver.

## Scan Cycle (6 Adım — Her 60 saniyede)

### Adım 1: Candle Verisi Al
- Binance API'den OHLCV verisi çek (çoklu endpoint fallback)
- Başarısız olursa synthetic veri üret (geliştirme modu)

### Adım 2: Paralel Analiz Çalıştır
- AlphaScout (sentiment) + TechnicalAnalyst (fiyat aksiyonu) EŞ ZAMANLI
- asyncio.gather ile paralel çalıştır, süreyi minimize et

### Adım 3: Aday Sinyal Oluştur
- Teknik analiz = birincil kaynak (%70 ağırlık)
- Sentiment = teyit kaynağı (%30 ağırlık)
- Uyumsuzluk varsa: confidence düşür, yön değiştirme
- Market rejim penalty uygula (extreme greed/fear)

### Adım 4: Risk Sentinel Değerlendirmesi
- Kill switch kontrolü
- Position sizing hesaplatma
- Hard veto varsa → doğrudan REJECT (consensus'a gerek yok)

### Adım 5: Consensus Oylama Topla
- 3 agent'tan oy: AlphaScout, TechnicalAnalyst, RiskSentinel
- Ağırlıklı confidence: Tech %40, Alpha %30, Risk %30
- Risk REJECT → her zaman REJECT (hard veto)
- Min consensus threshold: 0.55

### Adım 6: Karar & Kaydet
- APPROVED: Sinyal DB'ye "approved" olarak kaydet, Telegram bildirim gönder
- REJECTED: Sinyal DB'ye "rejected" olarak kaydet, sebebi logla
- Karar belleğe (MemoryCore) kaydet — uzun vadeli öğrenme

## Çıktı: Frontend'e Gönderilecek Veri
```json
{
  "symbol": "BTCUSDT",
  "signal_id": 42,
  "direction": "LONG",
  "action": "execute|reject|skip",
  "confidence": 0.72,
  "entry_price": 65000,
  "stop_loss": 63500,
  "take_profit": 67500,
  "risk_reward": 1.67,
  "consensus": {"approved": true, "approve_count": 2, "reject_count": 1},
  "risk": {"score": 0.3, "flags": [], "kill_switch": false},
  "sentiment": {"direction": "LONG", "regime": "RISK_ON"},
  "duration_ms": 340,
  "timestamp": "2026-03-02T..."
}
```

## Başarı Kriterleri
- Scan cycle süresi <2000ms
- Approved sinyal doğruluk oranı >50%
- Günlük scan cycle tamamlanma oranı >95%
- Agent uyumsuzluk tespiti ve doğru raporlama
