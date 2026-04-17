# u2Algo — Stripe & Slack Entegrasyon Görev Promptu

## Genel Bağlam

u2Algo.com bir AI-powered crypto trading platformu. 5 servis var: frontend, backend, ai-engine, games, school. Her biri ayrı Next.js / .NET / FastAPI uygulaması.

### Stripe Mevcut Durum
- Hesap: **UAlgo** (acct_1Sca1mDntFkwiNe8)
- 2 ürün, 4 fiyat, 3 kupon:

#### Ürünler & Fiyatlar
| Ürün | Plan | Price ID | Fiyat |
|------|------|----------|-------|
| Pro | Aylık | `price_1T4V0YDntFkwiNe8NZYbMdCl` | $39.99/ay |
| Pro | Yıllık | `price_1TGCkHDntFkwiNe8cfQYcBLE` | $383.88/yıl ($31.99/ay) |
| Premium | Aylık | `price_1T4V2oDntFkwiNe8qssMUR77` | $59.99/ay |
| Premium | Yıllık | `price_1TGCkIDntFkwiNe8WHWSN7oU` | $575.88/yıl ($47.99/ay) |

#### Kuponlar
| Kupon | ID | İndirim | Süre | Kullanım |
|-------|-----|---------|------|----------|
| LAUNCH20 | `LnucOXdU` | %20 off | İlk ay | Max 100 |
| REFERRAL10 | `3g8EZGAW` | %10 off | Süresiz | Sınırsız |
| YEARLY25 | `cNSvIZSF` | %25 off | İlk yıl | Sınırsız |

#### Payment Links
- HENÜZ OLUŞTURULMADI — Stripe Dashboard'da ödeme yöntemleri aktif edilmeli
- Aktif edilince 4 link oluşturulacak (Pro/Premium × Aylık/Yıllık)

- Backend'de StripeController zaten var (`/api/stripe/checkout`, `/api/stripe/webhook`)

### Slack Mevcut Durum
- Workspace: **leblepito.slack.com** (aktif)
- 7 kanal oluşturuldu, hoşgeldin mesajları gönderildi

#### Slack Kanal ID'leri (WEBHOOK / API İÇİN KULLAN)
| Kanal | Channel ID | Amaç |
|-------|-----------|------|
| #u2algo | `C0APXBHTTG9` | Ana geliştirme kanalı |
| #u2-payments | `C0AQCNJFX24` | Stripe ödeme bildirimleri |
| #u2-trading-signals | `C0AP31D1KPH` | AI sinyal onayları |
| #u2-bot-status | `C0AQCN5SPUY` | Bot durum + kill switch uyarıları |
| #u2-daily-summary | `C0APC37EC7M` | Günlük piyasa özeti (20:00 UTC) |
| #u2-game-achievements | `C0APC38JM6X` | Oyun başarıları |
| #u2-education | `C0AP31FNM4P` | Quiz + sertifika bildirimleri |

### Plan Gating (mevcut)
```
free:    3 strategy/day, 3 backtest/day, 3 predictions/day
pro:     unlimited backtest + paper trade, 20 predictions/day, delayed signals (5 min)
premium: live trade bot, unlimited predictions, real-time signals
```

---

## FRONTEND Terminal Görevi

**Hedef**: Pricing sayfasını Stripe ürünleriyle senkronize et + yıllık plan UI + kupon kodu girişi

1. **Pricing sayfasını güncelle** (`app/pricing/` veya `app/(platform)/pricing/`):
   - Stripe'tan gelen fiyatları göster (Pro $39.99/ay, Premium $59.99/ay)
   - Aylık/Yıllık toggle ekle (yıllık = %20 indirim, backend'den gelecek)
   - Kupon kodu input alanı ekle (checkout öncesi validate edilecek)
   - "En popüler" badge'i Pro planına ekle
   - Feature karşılaştırma tablosu: Free vs Pro vs Premium
   - CTA butonları Stripe checkout'a yönlensin (`/api/stripe/checkout` POST)

2. **Checkout flow**:
   - Plan seçimi → kupon kodu (opsiyonel) → Stripe checkout redirect
   - Başarılı ödeme sonrası → `/settings` sayfasına yönlendir + success toast

3. **Settings sayfasında** (`app/(platform)/settings/`):
   - Mevcut plan bilgisi göster
   - "Planı yükselt" / "Planı iptal et" butonları
   - Fatura geçmişi listesi (Stripe invoices)

4. **Design system**:
   - glass-panel, text-gradient, rounded-xl kullan
   - Yıllık toggle: cyan accent
   - Free: slate, Pro: cyan gradient, Premium: amber/gold gradient

---

## BACKEND Terminal Görevi

**Hedef**: Stripe yıllık planlar + kupon sistemi + Slack webhook entegrasyonu

1. **Stripe yıllık planlar**:
   - Pro yıllık: $31.99/ay × 12 = $383.88/yıl (existing product'a yeni price ekle)
   - Premium yıllık: $47.99/ay × 12 = $575.88/yıl
   - StripeController'a `GET /api/stripe/prices` endpoint ekle (frontend'e fiyat listesi)
   - Checkout endpoint'ine `interval` parametresi ekle (monthly/yearly)

2. **Kupon sistemi**:
   - `POST /api/stripe/validate-coupon` — kupon kodu validate et
   - `POST /api/stripe/checkout` — coupon parametresi ekle
   - Stripe'ta oluşturulacak kuponlar:
     - LAUNCH20: %20 off, ilk ay, max 100 kullanım
     - REFERRAL10: %10 off, süresiz, referral system'le entegre
     - YEARLY25: %25 off, sadece yıllık planlarda

3. **Slack webhook**:
   - Yeni abonelik oluştuğunda → Slack #payments kanalına bildirim
   - Abonelik iptal edildiğinde → Slack #payments kanalına uyarı
   - Webhook handler'da (`StripeController.Webhook`): invoice.payment_succeeded, customer.subscription.deleted event'lerinde Slack mesajı gönder
   - `Services/SlackNotificationService.cs` oluştur (incoming webhook URL env var'dan)

4. **Fatura endpoint'i**:
   - `GET /api/stripe/invoices` — kullanıcının fatura geçmişini döndür

---

## AI-ENGINE Terminal Görevi

**Hedef**: Trading sinyal bildirimlerini Slack'a yönlendir + plan-based sinyal erişimi

1. **Slack sinyal bildirimi**:
   - `services/slack_notifier.py` oluştur
   - Yeni sinyal onaylandığında (`signal.approved` event on MessageBus) → Slack #trading-signals kanalına gönder
   - Format: emoji + symbol + direction + confidence + entry/SL/TP
   - Pro kullanıcılar: 5 dakika gecikmeli sinyal
   - Premium kullanıcılar: anlık sinyal

2. **Plan-based sinyal erişimi**:
   - `/signals/recent` endpoint'ine plan filtresi ekle:
     - free: son 24h, max 3 sinyal
     - pro: tümü, 5 dk gecikme
     - premium: tümü, anlık
   - User plan bilgisini X-User-Plan header'ından veya JWT'den al

3. **Günlük özet**:
   - APScheduler'a günlük 20:00 UTC job ekle
   - Günün sinyallerini özetle → Slack #daily-summary kanalına gönder
   - İçerik: toplam sinyal, onaylanan/reddedilen, en iyi performer

4. **Bot durum bildirimi**:
   - Bot başladığında/durduğunda → Slack #bot-status kanalına bildirim
   - Kill switch tetiklendiğinde → Slack #bot-status kanalına ACİL uyarı

---

## GAMES Terminal Görevi

**Hedef**: u2Coin ile Stripe entegrasyonu + oyun başarı bildirimlerini Slack'a gönder

1. **u2Coin satın alma**:
   - Wallet sayfasında (`app/wallet/page.tsx`) u2Coin paketleri göster:
     - 1,000 u2Coin = $4.99
     - 5,000 u2Coin = $19.99 (%20 bonus)
     - 10,000 u2Coin = $34.99 (%30 bonus)
   - Satın al butonu → `/api/stripe/coin-purchase` → Stripe checkout
   - Başarılı ödeme → u2Coin bakiyeye ekle

2. **Rooster Arena Slack entegrasyonu**:
   - Story mode tamamlandığında (5 bölüm bitince) → Slack #game-achievements kanalına bildirim
   - "Legendary" level'a ulaşıldığında → Slack bildirimi
   - Leaderboard top 3 değiştiğinde → haftalık Slack özeti

3. **Pro/Premium gate'ler**:
   - Story mode: free kullanıcılar sadece Chapter 1-2, Pro 1-4, Premium 1-5
   - Wise Dojo (AI Q&A): free 3 soru/gün, Pro 20, Premium sınırsız
   - `lib/rooster/ai-features.ts`'de plan kontrolü ekle

---

## SCHOOL Terminal Görevi

**Hedef**: Pro gate'li modüller + quiz tamamlama bildirimleri + Dr. Wave Pro özellikleri

1. **Modül kilitleme güncellemesi**:
   - Free: sadece Risk Management + Candle Quiz
   - Pro: tüm modüller açık
   - Premium: tüm modüller + sertifika PDF oluşturma
   - ModuleCard.tsx'te plan bilgisine göre kilit göster

2. **Quiz tamamlama Slack bildirimi**:
   - Bir modülün quizini %80+ başarıyla tamamlayınca → Slack #education kanalına bildirim
   - Format: "🎓 [kullanıcı] completed [modül] with [skor]% score!"

3. **Dr. Wave Pro özellikleri**:
   - Free: 3 soru/gün limiti
   - Pro: 30 soru/gün
   - Premium: sınırsız + konuşma geçmişi backend'e kaydedilir
   - `DrWaveChat.tsx`'de günlük limit kontrolü ekle (localStorage + backend validate)

4. **Sertifika sistemi** (Premium):
   - Tüm modülleri tamamlayan Premium kullanıcıya HTML/PDF sertifika oluştur
   - İsim + tarih + modül listesi + QR kod (verify URL)
   - `POST /api/education/certificate` endpoint'i backend'e ekletilecek

---

## Tüm Terminaller İçin Ortak Kurallar

1. **DOKUNMA sınırları**: Her terminal sadece kendi dizininde çalışır
2. **Stripe product/price ID'leri DEĞİŞTİRME** — mevcut olanları kullan, yeni ekle
3. **Slack kanal isimleri**: #payments, #trading-signals, #bot-status, #daily-summary, #game-achievements, #education
4. **u2Coin her yerde "sanal para" / "oyun parası"** olarak etiketlenecek
5. **Environment variables**: Slack webhook URL'leri `SLACK_WEBHOOK_URL` env var'dan alınacak
6. **Rate limiting**: Slack mesajları throttle edilecek (max 1 mesaj/dakika per kanal)
7. **Test**: Her terminal kendi değişikliklerini test etsin (unit + build)
8. **Commit**: Her terminal kendi branch'inde çalışıp main'e push etsin
