# u2Algo v2 — Faz 4: Marketplace MVP + Subscription UI

**Tarih:** 2026-03-18
**Durum:** Onaylandı
**Yaklaşım:** Gelir modeli öncelikli MVP — subscription UI + marketplace listing + creator tools + rating

## Bağlam

u2Algo backend'inde Stripe entegrasyonu, subscription tier'lar (free/pro/premium), ve marketplace tabloları mevcut. Faz 1'de RBAC ile permission sistemi eklendi (marketplace:sell = Pro/Premium). Eksik olan frontend UI — kullanıcıların plan seçip ödeme yapabilecekleri ve bot/strateji alışverişi yapabilecekleri arayüz.

## Hedef

Deploy öncesi gelir modelini aktifleştirmek: subscription plan seçimi + ödeme akışı + marketplace listing + basit creator tools + rating/review.

## Kapsam Dışı (Post-Deploy)

- Copy-Trade engine
- Education/Games v2
- Affiliate program
- Revenue sharing hesaplama
- Marketplace analytics dashboard

---

## Modül 1: Subscription Management UI

### 1.1 Pricing Sayfası Modernizasyonu (`/pricing`)

Mevcut `/pricing` sayfası shadcn component'leriyle yeniden tasarlanır:
- 3 plan Card'ı yan yana: Free / Pro / Premium
- Özellik karşılaştırma matrisi (tablo formatında)
- Her plan'da CTA button: "Başla" (free) / "Yükselt" (pro/premium)
- Yıllık/aylık toggle (fiyat farkı gösterimi)
- Mevcut plan vurgulanır (kullanıcı giriş yapmışsa)

**Özellik matrisi:**

| Özellik | Free | Pro | Premium |
|---------|------|-----|---------|
| Bot sayısı | 1 | 3 | Sınırsız |
| Backtest/gün | 5 | 50 | Sınırsız |
| Alert sayısı | 3 | 20 | Sınırsız |
| Indicator | S/R | +SMC | +EW + tümü |
| Marketplace satış | Hayır | Evet | Evet |
| Öncelikli destek | Hayır | Hayır | Evet |

### 1.2 Stripe Checkout Akışı

- CTA butonu → `POST /api/stripe/checkout` (mevcut backend endpoint)
- Stripe Checkout sayfasına redirect
- Başarı: `/pricing?success=true` → başarı mesajı
- İptal: `/pricing?canceled=true` → iptal mesajı
- Plan değişikliği: `POST /api/stripe/portal` → Stripe Customer Portal

### 1.3 Settings'te Plan Gösterimi

`/settings` Profil tab'ında:
- Mevcut plan badge (Free/Pro/Premium)
- Plan bitiş tarihi
- "Plan Değiştir" butonu → Stripe Portal'a redirect
- Kullanım istatistikleri: "3/5 backtest bugün", "1/3 bot aktif"

---

## Modül 2: Marketplace Listing

### 2.1 Marketplace Ana Sayfa (`/marketplace`)

Mevcut sayfa shadcn component'leriyle modernize edilir:
- Grid layout (3 kolon desktop, 2 tablet, 1 mobil)
- shadcn Card: thumbnail, başlık, yayıncı, fiyat, rating badge
- Filtre sidebar: kategori (Bot/Strateji/Indicator), fiyat (Ücretsiz/Ücretli), min rating
- Arama: debounced input (300ms)
- Sıralama: En popüler / En yeni / En yüksek rating / Fiyat
- Pagination: infinite scroll veya sayfa numaraları

### 2.2 Item Detay Sayfası (`/marketplace/[id]`)

Yeni sayfa:
- Başlık, açıklama (markdown render), kategori badge
- Screenshot/görsel gallery (basit — tek görsel yeterli MVP için)
- Fiyat + satın alma butonu
- Yayıncı bilgisi (display name, toplam satış, ortalama rating)
- Review listesi (rating + yorum + tarih)
- Review yazma formu (yıldız + text input)
- İlgili itemler (aynı kategoriden 3 öneri)

### 2.3 Satın Alma Akışı

- Ücretsiz item: "Ekle" butonu → direkt aktifleştir
- Ücretli item: "Satın Al" butonu → Stripe Checkout → başarı → aktifleştir
- u2Coin ile ödeme: mevcut wallet'tan düşüm (opsiyonel, mevcut altyapı varsa)

---

## Modül 3: Creator Tools

### 3.1 Yayınlama Sayfası (`/marketplace/publish`)

`[RequirePermission("marketplace:sell")]` — sadece Pro/Premium erişir.

Form alanları:
- Başlık (required, max 100 char)
- Açıklama (required, markdown destekli, max 2000 char)
- Kategori: Bot / Strateji / Indicator (select)
- Fiyat: Ücretsiz / Ücretli (number input, min $1)
- Etiketler: virgülle ayrılmış (opsiyonel)
- Screenshot: dosya upload (tek görsel, max 2MB)

Submit → `POST /api/marketplace/publish` → status: "pending_review"
Admin onayı sonrası "active" olur.

### 3.2 Yayıncı Dashboard

`/marketplace/my-items`:
- Yayınladığın itemler listesi
- Her item: durum (pending/active/rejected), görüntülenme, satış sayısı
- Düzenleme butonu → formu tekrar aç

---

## Modül 4: Rating/Review

### 4.1 DB Şeması

Mevcut `indicator_review` tablosu (migration 014) zaten var ve çalışıyor. MVP'de bu tabloyu kullanmaya devam ediyoruz. Yeni migration sadece publish endpoint için gerekli alanları ekler:

```sql
-- Migration 038_marketplace_publish.sql
ALTER TABLE indicator_catalog ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
-- status: 'pending_review' | 'active' | 'rejected'
ALTER TABLE indicator_catalog ADD COLUMN IF NOT EXISTS creator_id UUID REFERENCES app_user(id);
```

### 4.2 Backend Endpoint'leri

MarketplaceController'a eklenir (mevcut `indicator_review` tablosu zaten var, bunu genelleştiriyoruz):
- `POST /api/marketplace/review` — review yaz/güncelle (mevcut endpoint, auth required)
- `GET /api/marketplace/indicators/{slug}` — indicator detay + review'lar (mevcut)
- **YENİ:** `POST /api/marketplace/publish` — item yayınlama (creator form)
- **YENİ:** `GET /api/marketplace/my-items` — yayıncının kendi item'ları

**Not:** Mevcut `indicator_review` tablosu (migration 014) sadece indicator'lar için. MVP'de bunu genişletmek yerine aynı pattern'i bot/strategy için de kullanacağız — her tür için ayrı review tablosu (YAGNI: generic review tablosu gereksiz karmaşıklık).

### 4.3 Frontend Component'leri

- `StarRating.tsx` — 1-5 yıldız seçici (tıklanabilir + readonly mod)
- `ReviewList.tsx` — review listesi (avatar, isim, rating, yorum, tarih)
- `ReviewForm.tsx` — yıldız + text input + submit butonu

---

## Yeni Dosyalar

| Dosya | Amaç |
|-------|------|
| `frontend/app/marketplace/[id]/page.tsx` | Item detay + review'lar |
| `frontend/app/marketplace/publish/page.tsx` | Creator yayınlama formu |
| `frontend/app/marketplace/my-items/page.tsx` | Yayıncı dashboard |
| `frontend/components/marketplace/StarRating.tsx` | Yıldız puanlama component'i |
| `frontend/components/marketplace/ReviewList.tsx` | Review listesi |
| `frontend/components/marketplace/ReviewForm.tsx` | Review yazma formu |
| `frontend/components/marketplace/MarketplaceCard.tsx` | Item card component |
| `frontend/components/marketplace/MarketplaceFilters.tsx` | Filtre sidebar |
| `database/postgres/038_marketplace_publish.sql` | Publish status + creator_id eklenir |

## Güncellenen Dosyalar

| Dosya | Değişiklik |
|-------|-----------|
| `frontend/app/pricing/page.tsx` | shadcn Card'larla plan karşılaştırma |
| `frontend/app/marketplace/page.tsx` | Grid listing + filtre + arama |
| `frontend/app/settings/page.tsx` | Profil tab'ına plan gösterimi |
| `backend/src/FinancePlatform.API/Controllers/MarketplaceController.cs` | Review endpoint'leri |
