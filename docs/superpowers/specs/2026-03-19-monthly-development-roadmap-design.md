# u2Algo — 1 Aylik Gunluk Gelistirme Takvimi

**Date:** 2026-03-19
**Status:** Approved
**Period:** 19 Mart - 18 Nisan 2026
**Tempo:** Full-time, her gun
**Method:** Her gun 1 ana gorev + agent team ile paralel calisma

## Hedef Kitle & Strateji

- **Funnel yaklasimi:** Yeni baslayanlari egitimle cek, ileri kullanicilara donustur
- **Dengeli oncelik:** Her haftaya altyapi + ozellik + UI/UX karisik
- **Oyun stratejisi:** React Three Fiber + Three.js ile 3D animasyonlu oyunlar (ilk ayda 3 oyun, geri kalan ay 2'de)

## Mevcut Durum Ozeti

- Frontend: Next.js 16.1.7, React 19, TypeScript 5.9, Tailwind 4
- Backend: .NET 9, Clean Architecture, 30 controller, PostgreSQL 15
- AI Engine: Python 3.12, FastAPI, 5+ agent, WebSocket
- Database: 43 migration, async pooling
- CI/CD: GitHub Actions 3-job matrix, Railway deploy
- Monitoring: Sentry (3 layer), Prometheus, structured logging
- Test: Jest (frontend), xUnit (backend), pytest (ai-engine) — coverage dusuk
- Oyunlar: 7 adet 2D canvas/HTML oyun (block-master, bollinger-storm, bot-bet, market-pacman, predict, shinobi-temple, wallet)

## HAFTA 1: ALTYAPI & BOT (19-25 Mart)

### Gun 1 — 19 Mart: E2E Test Setup + Playwright
- Playwright kurulumu, proje konfigurasyonu
- Kritik akislar icin ilk testler: auth (signin, signup, 2FA), bot start/stop
- Test helper'lar: mock API, test fixtures
- **Basari kriteri:** `npx playwright test` 5+ test gecmeli

### Gun 2 — 20 Mart: CI/CD Pipeline Guclendirme
- GitHub Actions'a Playwright eklenmesi
- Lint + type-check PR check zorunlu
- Build matrix: frontend build, backend build, ai-engine syntax
- Branch protection rules
- **Basari kriteri:** PR acildiginda otomatik check calisir

### Gun 3 — 21 Mart: Bot Dashboard Stabilizasyonu
- ai-engine timeout handling: retry with exponential backoff
- Graceful degradation: ai-engine down iken UI "offline" modu
- Bot status polling optimizasyonu (SSE yerine WebSocket)
- Error boundary tum bot component'lere
- **Basari kriteri:** ai-engine kapaliyken bot sayfasi crash etmez

### Gun 4 — 22 Mart: WebSocket Reliability
- Reconnect stratejisi: exponential backoff + max retry
- Heartbeat mechanism (ping/pong her 30s)
- Connection state UI indicator (connected/reconnecting/offline)
- Message queue: offline iken mesajlari buffer'la
- **Basari kriteri:** Network kesintisinde otomatik reconnect, UI gosterir

### Gun 5 — 23 Mart: Bot Multi-Panel UI
- BotDashboard: status, wallet, trades, config panelleri
- Responsive grid layout (desktop 2x2, mobile stack)
- Real-time trade table with pagination
- Config panel: edit bot parameters inline
- **Basari kriteri:** Bot sayfasi 4 panel, mobilde stack, data guncelleniyor

### Gun 6 — 24 Mart: Redis Cache Layer
- Redis kurulumu (Railway add-on veya docker)
- API response caching: market data (5s TTL), indicators (60s)
- Session store migration (memory -> Redis)
- Rate limit backend (sliding window)
- **Basari kriteri:** API response time %50 azalma, cache hit ratio >%70

### Gun 7 — 25 Mart: Hafta 1 Test & Deploy
- Tum degisiklikleri entegrasyon testi
- Playwright suite calistir
- Bug fix sprint
- Production deploy + smoke test
- **Basari kriteri:** Tum testler yesil, production stabil

---

## HAFTA 2: SIGNALS & BACKTEST (26 Mart - 1 Nisan)

### Gun 8 — 26 Mart: Signals Sayfasi Canli Akis
- WebSocket sinyal stream entegrasyonu
- Filtre UI: coin, timeframe, strength, signal type
- Auto-refresh + manual refresh toggle
- Sinyal gecmisi (son 24h, 7d, 30d)
- **Basari kriteri:** Canli sinyal akisi gorunur, filtreler calisir

### Gun 9 — 27 Mart: Signal Kartlari Redesign
- Yeni kart tasarimi: trend icon, confidence bar, entry/target/stop fiyatlar
- Renk kodlamasi: bullish (yesil), bearish (kirmizi), neutral (gri)
- Mini chart sparkline her kartta
- Animasyonlu giris (fade-in stagger)
- **Basari kriteri:** Signal kartlari profesyonel gorunur, bilgi okunabilir

### Gun 10 — 28 Mart: Backtest Engine Multi-Indicator
- Compare mode: 3 strateji yan yana calistirma
- Sonuc karsilastirma tablosu (win rate, profit factor, max DD)
- Paralel backtest execution (Web Worker)
- **Basari kriteri:** 3 farkli indicator ayni sembolde karsilastirilabilir

### Gun 11 — 29 Mart: Backtest Sonuc Grafikleri
- Equity curve chart (lightweight-charts)
- Drawdown chart overlay
- Trade markers on price chart (entry/exit arrows)
- Monthly returns heatmap
- **Basari kriteri:** Backtest sonucunda 4 farkli gorsellestime

### Gun 12 — 30 Mart: Analysis Sayfasi
- Teknik analiz: EW wave count gorsellestime
- SMC zones (order blocks, fair value gaps) overlay
- Support/resistance seviyeleri
- Multi-timeframe analiz (1h, 4h, 1d yan yana)
- **Basari kriteri:** /analysis sayfasi canli veriyle 3+ overlay gosterir

### Gun 13 — 31 Mart: Indicators Marketplace Flow
- Satin alma akisi: select -> preview -> purchase -> activate
- Kullanici indicator listesi (my indicators)
- Aktif/pasif toggle
- Indicator performans istatistikleri
- **Basari kriteri:** Indicator satin alinabilir, aktif edilebilir, chart'ta gorunur

### Gun 14 — 1 Nisan: Hafta 2 Test & Deploy
- Signal + Backtest + Analysis entegrasyon testleri
- Playwright test'lere yeni sayfalar ekle
- Bug fix sprint
- Production deploy + smoke test
- **Basari kriteri:** Tum yeni sayfalar production'da calisir

---

## HAFTA 3: EDUCATION, GAMES 3D & ADMIN (2-8 Nisan)

### Gun 15 — 2 Nisan: Education Hub Yeniden Yapi
- Modul sistemi: beginner, intermediate, advanced tracks
- Progress tracking UI (XP bar, level badge, streak counter)
- Modul tamamlama akisi: ders -> quiz -> XP kazanimi
- **Basari kriteri:** Education hub 3 track gosterir, progress takip edilir

### Gun 16 — 3 Nisan: Games 3D Foundation + Market Pac-Man 3D
- React Three Fiber + Three.js kurulumu, 3D game engine base
- Shared 3D components: scene, camera, lighting, controls
- Market Pac-Man: 3D labirent, animasyonlu karakter, partikul efektleri
- **Basari kriteri:** Market Pac-Man 3D'de oynanabilir, 60fps

### Gun 17 — 4 Nisan: Predict Game 3D + School Mufredat
- Predict oyunu: 3D fiyat chart ortami, animasyonlu tahmin mekanigi
- School mufredati: ders siralama, video/metin icerik, quiz sistemi
- Paralel: school backend endpoint'leri
- **Basari kriteri:** Predict 3D calisir, school 3+ ders icerir

### Gun 18 — 5 Nisan: Bollinger Storm 3D + Kids Mode
- Bollinger Storm: 3D uzay temali, bollinger bantlari 3D tunel
- Kids mode UX iyilestirme, yas grubu secimi, basitlesmis UI
- Dr. Wave AI tutor chat iyilestirme (context-aware responses)
- **Basari kriteri:** Bollinger Storm 3D calisir, kids mode kullanilabilir

### Gun 19 — 6 Nisan: Admin Panel — Kullanici Yonetimi
- User list: search, filter (role, plan, status)
- Ban/unban, role assignment (admin, premium, free)
- Subscription view: plan detayi, expiry, payment history
- Bulk actions: email gonder, plan degistir
- **Basari kriteri:** Admin kullanici arayip, rol degistirebilir

### Gun 20 — 7 Nisan: Admin Panel — Bot & Marketing
- Bot kontrol: tum bot'lari baslat/durdur, config degistir
- Marketing swarm status: agent durumlari, son calisma zamanlari
- Audit log viewer: filtrelenebilir, export
- **Basari kriteri:** Admin bot'lari yonetebilir, audit log gorunur

### Gun 21 — 8 Nisan: Hafta 3 Test & Deploy
- Education testleri, 3D game performans testi
- Admin guard + role-based access testleri
- Bug fix sprint
- Production deploy + smoke test
- **Basari kriteri:** Education + Games + Admin production'da calisir

---

## HAFTA 4: PAYMENTS, SEO & POLISH (9-18 Nisan)

### Gun 22 — 9 Nisan: Payment Pipeline
- Stripe checkout flow: subscription create, upgrade, downgrade
- Webhook reliability: idempotency key, retry queue, failure notification
- Payment status UI: pending, success, failed states
- **Basari kriteri:** Stripe odeme akisi uctan uca calisir

### Gun 23 — 10 Nisan: Marketplace Satis Akisi
- Publish flow: indicator upload -> review -> approve -> list
- Review sistemi: rating, yorum, ortalama skor
- Coin ile satin alma (U2Coin balance check)
- Creator dashboard: satis istatistikleri
- **Basari kriteri:** Indicator yayinlanabilir, satin alinabilir, review yazilabilir

### Gun 24 — 11 Nisan: SEO & Meta Tags
- Tum sayfalara: dynamic title, description, canonical URL
- Open Graph images (otomatik olusturma veya statik)
- JSON-LD structured data: Organization, Product, Course, FAQPage
- robots.txt + sitemap.xml otomatik guncelleme
- **Basari kriteri:** Google Lighthouse SEO skoru >90 tum sayfalarda

### Gun 25 — 12 Nisan: Blog & Content Pipeline
- Blog CMS: markdown dosyalardan icerik okuma
- Kategori/etiket sistemi, arama
- RSS feed (/feed.xml)
- Social share preview (OG image per post)
- **Basari kriteri:** Blog sayfasi yazilar gosterir, RSS calisir

### Gun 26 — 13 Nisan: Performance Optimization
- Bundle analizi (ANALYZE=true), gereksiz paketleri kaldir
- Lazy loading: below-the-fold component'ler
- Image optimization: next/image, WebP, responsive sizes
- Core Web Vitals hedef: LCP <2.5s, FID <100ms, CLS <0.1
- **Basari kriteri:** Lighthouse Performance skoru >85

### Gun 27 — 14 Nisan: Mobil Responsive Sweep
- Tum sayfalari mobil test (375px, 428px, 768px)
- Breakpoint duzeltmeleri, overflow fix'ler
- Touch UX: swipe, tap target sizes (min 44px)
- Mobile navigation: hamburger menu veya bottom tab
- **Basari kriteri:** Tum sayfalar mobilde kullanilabilir, no horizontal scroll

### Gun 28 — 15 Nisan: i18n Tamamlama
- Tum eksik translation key'leri tespit et
- TR ve EN %100 tamamla
- Locale-aware formatting: tarih, para birimi, sayi
- Language switcher her sayfada calisir
- **Basari kriteri:** Dil degistirince tum metinler degisir, eksik key yok

### Gun 29 — 16 Nisan: Settings & Profil Sayfasi
- Kullanici profili: avatar, display name, email, plan bilgisi
- Notification preferences: email, push, in-app toggle'lar
- API key yonetimi (varsa): create, revoke, copy
- Tema secimi: dark/light (varsa)
- **Basari kriteri:** Settings sayfasi tum bolumler calisir

### Gun 30 — 17 Nisan: Error States & Empty States
- Tum sayfalarda: loading skeleton, empty state illustration, error state
- 404 sayfasi: arama onerisi, populer linkler
- 500 sayfasi: Sentry ile hata raporlama linki
- Offline state: service worker cache fallback
- **Basari kriteri:** Hicbir sayfa bos beyaz ekran gostermez

### Gun 31 — 18 Nisan: Final Test, Bug Sweep & Deploy
- Full Playwright regression suite
- Manuel smoke test: tum sayfalari gez
- Performance audit (Lighthouse)
- SEO audit (Screaming Frog veya manual)
- Production deploy + DNS/SSL check
- 1 aylik retrospektif: ne iyi gitti, ne iyilestirilebilir
- **Basari kriteri:** Platform stabil, tum ozellikler calisir, 0 critical bug

---

## 3D Oyun Gecis Plani

### Ay 1'de 3D'ye Gecen Oyunlar (3 adet)
1. **Market Pac-Man** (Gun 16) — 3D labirent, animasyonlu karakterler
2. **Predict** (Gun 17) — 3D fiyat chart ortami, animasyonlu tahmin
3. **Bollinger Storm** (Gun 18) — 3D uzay temali, tunel mekanigi

### Ay 2'de 3D'ye Gececek Oyunlar (4 adet)
4. **Block Master** — 3D Tetris-vari blok yerlestirme
5. **Bot Bet** — 3D arena, bot vs bot gorsellestime
6. **Shinobi Temple** — 3D tapınak ortami, ninja trading
7. **Wallet** — 3D portfolio visualization

### 3D Tech Stack
- React Three Fiber (React + Three.js entegrasyonu)
- @react-three/drei (yardimci component'ler)
- @react-three/postprocessing (efektler)
- Ortak 3D engine: scene manager, asset loader, physics (rapier)

---

## Agent Team Kullanimi

Her gun ilgili domain agent'i gorevlendirilir:
- **trading-core-teammate:** Bot, signals, analysis, backtest, indicators, performance gunleri
- **education-games-teammate:** Education, school, kids, games gunleri
- **marketing-social-teammate:** Blog, SEO, social, marketing gunleri
- **platform-infra-teammate:** Auth, payments, admin, settings, i18n gunleri
- **code-reviewer:** Her hafta sonu deploy oncesi review
- **ui-reviewer:** UI degisikligi olan her gun sonunda review

## Basari Metrikleri (Ay Sonu)

| Metrik | Hedef |
|--------|-------|
| Playwright test sayisi | 50+ |
| Frontend test coverage | >%60 |
| Lighthouse Performance | >85 |
| Lighthouse SEO | >90 |
| Core Web Vitals (LCP) | <2.5s |
| i18n coverage (TR/EN) | %100 |
| 3D oyun sayisi | 3/7 |
| Critical bug sayisi | 0 |
| Tum sayfalar mobil uyumlu | Evet |
| Admin panel tam calisir | Evet |
