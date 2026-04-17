# Hızlı Başlangıç Kılavuzu

Bu kılavuz, uAlgoTrade Bot'u 5 dakika içinde çalıştırmanızı sağlar.

---

## 1️⃣ Kurulum (2 dakika)

```bash
# Proje dizinine git
cd /home/ubuntu/u2algo_bot

# Bağımlılıkları kur
pip install -r requirements.txt

# Environment dosyasını oluştur
cp .env.example .env
```

---

## 2️⃣ Yapılandırma (1 dakika)

### Minimum Yapılandırma (Simülasyon Modu)

Simülasyon modu için API key gerekmez! Bot otomatik olarak simüle edilmiş veri kullanır.

### Gerçek Veri için (Opsiyonel)

`.env` dosyasını düzenle:

```bash
nano .env
```

```env
# Binance API (Sadece read-only yeterli)
BINANCE_API_KEY=your_api_key_here
BINANCE_API_SECRET=your_api_secret_here

# Trading modu
TRADING_MODE=paper
```

---

## 3️⃣ İlk Çalıştırma - Test Modu (1 dakika)

```bash
python main.py --test
```

Beklenen çıktı:
```
╔══════════════════════════════════════════════════════════════╗
║               uAlgoTrade Bot v1.0                            ║
║      Elliott Wave + SMC Trading System                       ║
╚══════════════════════════════════════════════════════════════╝

[INFO] Test mode started...
[INFO] Analyzing BTC/USDT...
[INFO] EW Score: 65, SMC Score: 72, Final: 68.5
[INFO] Test completed successfully!
```

---

## 4️⃣ Paper Trading Başlat (Ana Mod)

```bash
python main.py --mode paper
```

Bot çalışmaya başlayacak:
- Her 60 saniyede analiz yapacak
- Sinyal bulunursa paper trade açacak
- SL/TP kontrolü yapacak
- Performance logları tutacak

### Durdurmak için:
```
Ctrl + C
```

Bot graceful shutdown yapacak ve state'i kaydedecek.

---

## 5️⃣ Sonuçları İzle

### Real-time Console
Console'da anlık loglar görünecek.

### Log Dosyaları
```bash
# Günlük loglar
tail -f logs/bot_*.log

# Error logları
tail -f logs/errors_*.log
```

### Performance Metrikleri
```bash
# CSV formatında
cat data/performance_log.csv

# Trade geçmişi
cat data/trade_history.json | python -m json.tool
```

---

## 📋 Sonraki Adımlar

1. **Config Düzenle**: `config/config.yaml` dosyasında:
   - Trading sembollerini değiştir
   - Timeframe ayarla
   - Risk parametrelerini özelleştir

2. **Kuralları Özelleştir**: `config/trading_rules.yaml` dosyasında:
   - EW hard rules
   - SMC parametreleri
   - Confluence tiers

3. **Uzun Süreli Test**: En az 2 hafta paper trading yap

4. **Sonuçları Analiz Et**: Trade history JSON'ını analiz et

---

## 🆘 Sorun Giderme

### "ModuleNotFoundError"
```bash
pip install -r requirements.txt
```

### "Config not found"
```bash
cp config/config.yaml.example config/config.yaml
```

### "Binance connection failed"
Bu normal! Bot otomatik olarak simülasyon moduna geçer.

### Loglar nerede?
```bash
ls -la logs/
ls -la data/
```

---

## 🔗 Diğer Dökümanlar

- [README.md](../README.md) - Genel bakış
- [DEPLOYMENT.md](DEPLOYMENT.md) - Sunucu kurulumu
- [CHANGELOG.md](CHANGELOG.md) - Versiyon geçmişi
- [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md) - Teknik detaylar
