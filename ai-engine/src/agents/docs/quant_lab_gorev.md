# Quant Lab — Görev Tanımı

## Rol: Optimizer (Gece Vardiyası)

## Ana Görev
Her gece 00:00 UTC'de 30 günlük performansı analiz et, agent parametrelerini optimize et, öğrenmeleri kaydet.

## Spesifik Görevler

### 1. Performans Analizi (Gece 00:00 UTC)
- 30 günlük trading performansı hesapla
- Win rate, Sharpe ratio, max drawdown, Calmar ratio
- Her agent'ın oylama doğruluğunu hesapla

### 2. Agent Doğruluk Analizi
- AlphaScout: Sentiment vs gerçek fiyat hareketi korelasyonu
- TechnicalAnalyst: Entry/exit seviye doğruluğu
- RiskSentinel: False positive/negative oranı
- Orchestrator: Consensus kararı vs sonuç uyumu

### 3. Parametre Önerileri
- RSI oversold/overbought eşiklerini ayarla
- ATR multiplier'larını volatilite rejimine göre güncelle
- Consensus confidence threshold'u optimize et
- Agent ağırlıklarını performansa göre ayarla

### 4. Rejim Değişikliği Tespiti
- Bull/bear/sideways piyasa geçişlerini tespit et
- Strateji drift'i: Parametreler piyasaya uyumsuz mu?
- Korelasyon analizi: Varlıklar arası korelasyon değişimleri

### 5. Bellek Yönetimi
- Önemli kararları uzun vadeli belleğe kaydet
- Düşük önemli bellek kayıtlarını temizle (TTL süresi dolmuş)
- Portföy snapshot'ı al ve kaydet

## Çalışma Sıklığı
- Tam optimizasyon: Gece 00:00 UTC (1x/gün)
- Hafif kontrol: Her 6 saatte performans snapshot

## Başarı Kriterleri
- Aylık hedef: >%5 USDT getiri
- Sharpe ratio >1.5
- Max drawdown <%5
- Parametre önerileri ile performans iyileşmesi >%10
