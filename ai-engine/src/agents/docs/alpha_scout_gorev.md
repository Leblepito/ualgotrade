# Alpha Scout — Görev Tanımı

## Rol: Sentiment Hunter (Duygu Avcısı)

## Ana Görev
Kripto piyasasının duygusal sıcaklığını RSS beslemeleri, NLP analizi ve makro olaylardan ölçerek Orchestrator'a yönlendirme sinyalleri üret.

## Spesifik Görevler

### 1. Haber Tarama (Her 60 saniye)
- CoinTelegraph, CoinDesk, CoinGecko RSS'lerini tara
- Son 24 saatlik haberleri analiz et
- Anahtar kelime bazlı skorlama yap (BTC, ETH, regulation, hack, adoption vb.)

### 2. Sentiment Skorlama
- TextBlob NLP ile polarity skoru hesapla (-1.0 ile +1.0 arası)
- Keyword-weighted + NLP hibrit skor oluştur
- Sembol bazlı ve genel piyasa sentimenti ayır

### 3. Market Rejim Tespiti
- EXTREME_GREED (>0.6): Aşırı açgözlülük — dikkatli ol
- RISK_ON (0.2-0.6): Risk iştahı yüksek — LONG sinyal güçlendirici
- NEUTRAL (-0.2-0.2): Kararsız — sinyal etkisiz
- RISK_OFF (-0.6--0.2): Riskten kaçınma — SHORT sinyal güçlendirici
- EXTREME_FEAR (<-0.6): Panik — contrarian fırsat olabilir

### 4. Consensus Oylama
- Teknik analiz ile aynı yönde ise: APPROVE + yüksek confidence
- Zıt yönde ise: ABSTAIN (karar verme, sadece uyar)
- Ağırlık: %30 (Orchestrator'da)

## Çıktı Formatı
```json
{
  "direction": "LONG|SHORT|NEUTRAL",
  "confidence": 0.0-1.0,
  "sentiment_score": -1.0-1.0,
  "market_regime": "RISK_ON|RISK_OFF|NEUTRAL|EXTREME_GREED|EXTREME_FEAR",
  "regime_strength": 0.0-1.0,
  "sentiment_momentum": -1.0-1.0,
  "summary": "Kısa açıklama"
}
```

## Başarı Kriterleri
- Sentiment doğruluk oranı >55% (geriye dönük test ile)
- RSS feed erişilebilirlik >90%
- Rejim tespiti 4 saatlik trend ile uyumlu >60%
