# u2Algo Social Media Agent Swarm Mimarisi

## Genel Bakış
Mevcut Marketing Swarm'ı genişleterek X (Twitter), Facebook, Instagram ve TradingView platformları için özel içerik üreten, her platformun dinamiklerine ve formatlarına uygun çalışan yeni ajanlar eklenecektir.

## Platform Stratejileri

### 1. X (Twitter) Agent
- **Formatlar:** Thread (Bilgi seli), Tekil Tweet, Piyasa Analizi
- **Ton:** Hızlı, veri odaklı, etkileşimli, "alpha" paylaşan
- **Özellikler:**
  - Karakter limiti: 280 (Premium olmadan)
  - Thread numaralandırma (1/X)
  - Cashtag kullanımı ($BTC, $ETH) ve hashtag'ler (#Crypto, #SMC)
  - CTA: "Daha fazlası için tıkla" veya "Platformu incele"

### 2. Facebook Agent
- **Formatlar:** Uzun Form Post, Grup Paylaşımı, Topluluk Sorusu
- **Ton:** Topluluk odaklı, tartışmaya açık, hikaye anlatıcı
- **Özellikler:**
  - Karakter limiti geniş
  - Paragraf aralarında boşluklar
  - "Sen ne düşünüyorsun?" tarzı etkileşim soruları
  - Sınırlı ama öz hashtag kullanımı

### 3. Instagram Agent
- **Formatlar:** Post Caption, Carousel Açıklaması, Reels Script
- **Ton:** Görsel odaklı, ilham verici, eğitim ağırlıklı
- **Özellikler:**
  - "Kaydetmeyi unutma", "Yana kaydır" yönlendirmeleri
  - Zengin emoji kullanımı
  - Yoğun hashtag setleri (10-15 adet, alt kısımda)
  - Link yönlendirmesi: "Link in bio"

### 4. TradingView Agent
- **Formatlar:** Idea/Analiz Paylaşımı, Pine Script Notları
- **Ton:** Tamamen teknik, analitik, profesyonel trader
- **Özellikler:**
  - Teknik analiz terminolojisi (SMC, Elliott Wave, FVG, OB)
  - Chart/Grafik referansları
  - Uyarı/Disclaimer ("Yatırım tavsiyesi değildir")
  - U2Algo indikatörlerinin yeteneklerine vurgu

## Teknik Mimari

```python
src/agents/marketing/social_media/
├── __init__.py
├── base_social_agent.py      # Ortak yetenekler
├── twitter_agent.py          # X spesifik
├── facebook_agent.py         # FB spesifik
├── instagram_agent.py        # IG spesifik
├── tradingview_agent.py      # TV spesifik
└── social_orchestrator.py    # Tüm platformları koordine eden yönetici
```

## İş Akışı (Workflow)

1. **İçerik Kaynağı:** `content_creator.py` tarafından yazılan bir makale veya analiz
2. **Orkestrasyon:** `social_orchestrator.py` içeriği alır ve ilgili platform ajanlarına dağıtır.
3. **Üretim:** Her ajan kendi platform kurallarına göre içeriği dönüştürür.
4. **Çıktı:** JSON formatında tüm platform içerikleri paketlenir ve `frontend/content/social/` veya `docs/marketing/social/` dizinine kaydedilir.
