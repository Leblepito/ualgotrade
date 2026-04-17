# BTC/USDT TEST REHBERİ — U2Algo SMC + Efloud v2.1
# TradingView'da Pine Script test adımları

## KURULUM

1. TradingView → BTCUSDT Perpetual (Binance)
2. Pine Editor → "U2Algo_SMC_Efloud_FINAL_v2.1.pine" içeriğini yapıştır
3. "Add to Chart" tıkla
4. Her TF için aşağıdaki ayarları uygula

---

## TIMEFRAME AYARLARI

### 5M (Scalping — Kısa Vade)
```
HTF Bias        = 60 (1H)
Swing Lookback  = 3 (daha hassas)
OB Extension    = 20 (kısa ömür)
FVG Extension   = 30
Range Length     = 30
Min Confluence   = 50
Session Filter   = OFF (kripto 24/7)
```
Beklenen: Sık sinyal (günde 5-15), düşük R:R (1.5-2.5), hızlı TP/SL
Dikkat: Noise fazla, sadece confluence ≥60 sinyallere odaklan

### 15M (Intraday — Kısa-Orta Vade)
```
HTF Bias        = 240 (4H)
Swing Lookback  = 5 (default)
OB Extension    = 30
FVG Extension   = 50
Range Length     = 50
Min Confluence   = 50
Session Filter   = OFF
```
Beklenen: Orta sıklık (günde 2-5), makul R:R (2-3)
En dengeli TF — günlük trading için ideal

### 1H (Intraday-Swing — Orta Vade)
```
HTF Bias        = 240 (4H) veya 480 (8H)
Swing Lookback  = 5
OB Extension    = 40
FVG Extension   = 50
Range Length     = 60
Min Confluence   = 55
Session Filter   = OFF
```
Beklenen: Az sinyal (haftada 5-10), yüksek R:R (2.5-4)
Daha güvenilir sinyaller, trade başına daha büyük potansiyel

### 4H (Swing — Orta-Uzun Vade)
```
HTF Bias        = 1D
Swing Lookback  = 7 (daha geniş yapılar)
OB Extension    = 60
FVG Extension   = 80
Range Length     = 80
Min Confluence   = 60 (daha seçici)
Session Filter   = OFF
```
Beklenen: Nadir sinyal (haftada 1-3), yüksek R:R (3-5)
Büyük hamleler, sabır gerektirir

### 8H (Swing — Uzun Vade)
```
HTF Bias        = 1D
Swing Lookback  = 7
OB Extension    = 80
FVG Extension   = 100
Range Length     = 100
Min Confluence   = 60
Session Filter   = OFF
```
Beklenen: Çok nadir sinyal (ayda 2-5), en yüksek R:R (4-8)
Trend takibi, position trading

---

## TEST CHECKLIST

Her timeframe'de kontrol et:

### Yapısal Doğruluk
- [ ] CHoCH etiketleri mantıklı yerlerde mi? (Gerçek trend dönüşlerinde)
- [ ] BOS etiketleri trend devamında mı?
- [ ] Çok fazla / çok az etiket var mı?

### Order Block
- [ ] OB kutuları doğru mumların alanını mı kapsıyor?
- [ ] ★ işareti swing yakınındaki OB'lerde mi?
- [ ] EQ çizgisi (noktalı) kutunun ortasında mı?
- [ ] ×OB→BRK dönüşümleri mantıklı mı?
- [ ] Body mode aktifken body alanı mı kullanılıyor?

### FVG
- [ ] FVG kutuları gerçek boşlukları mı gösteriyor?
- [ ] Mitigate olan FVG'ler siliniyor mu?

### OTE Zone
- [ ] OTE kutusu 0.618-0.786 pullback bölgesinde mi?
- [ ] Sadece aktif trend yönünde mi çıkıyor?

### Sinyaller
- [ ] LONG sinyaller bullish HTF bias'ta mı?
- [ ] SHORT sinyaller bearish HTF bias'ta mı?
- [ ] Confluence skoru dashboard'da doğru mu?
- [ ] SL ve TP çizgileri mantıklı seviyelerde mi?
- [ ] TP2 (fib 1.618) çok uzak mı / makul mü?

### Genel
- [ ] Dashboard sağ üstte görünüyor mu?
- [ ] Premium/Discount arka plan doğru mu?
- [ ] SFP etiketleri gerçek liquidity sweep noktalarında mı?

---

## SORUN GİDERME

| Sorun | Çözüm |
|-------|-------|
| Hiç sinyal yok | Min Confluence'ı 40'a düşür |
| Çok fazla sinyal | Min Confluence'ı 60-70'e çıkar |
| OB çok fazla / gereksiz | "Swing Proximity Filter" aç |
| OB çok az | "Extended OB" kapat (tek mum OB) |
| FVG çok küçük/büyük | TF'ye göre normal — küçük TF'de daha küçük FVG olur |
| OTE kutusu yok | Swing high ve low tanımlanmamış olabilir, daha fazla data yükle |
| TP2 çok uzak | "Show Fib TP2" kapat, sadece TP1 kullan |
| Grafik kalabalık | İstemediğin konseptleri input'lardan kapat |

---

## SONUÇLARI RAPORLA

Test sonrası bana şunu söyle:
1. Hangi TF'de en iyi çalıştı?
2. Hangi konsept gereksiz / gürültü yarattı?
3. Sinyal sıklığı makul mü?
4. Confluence eşiği ne olmalı sence?
5. TP1 mi TP2 mi daha çok tuttu?

Bu bilgiyle ince ayar + Freqtrade adaptasyonu yaparız.
