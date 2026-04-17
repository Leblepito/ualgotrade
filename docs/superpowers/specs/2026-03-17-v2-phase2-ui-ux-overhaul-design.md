# u2Algo v2 — Faz 2: UI/UX Overhaul

**Tarih:** 2026-03-17
**Durum:** Onaylandı
**Yaklaşım:** Design System First, Sayfa Sayfa Migrasyon

## Bağlam

u2Algo trading platformunun Faz 1 (güvenlik & altyapı) tamamlandı. Faz 2, platformun kullanıcı arayüzünü profesyonel seviyeye çıkarmayı hedefler. Mevcut frontend: Next.js 16 + React 19 + TailwindCSS 4. Mevcut font: Outfit (primary) + Inter (secondary, local woff2). Mevcut design token'lar: `--u2-*` prefix'li CSS variables (`globals.css` + `design-tokens.ts`). Mevcut `components/ui/` dizininde ~10 component (Button, Card, Badge, vb.). Temel sorunlar: bilgi hiyerarşisi eksik, tutarsız tasarım dili, yetersiz mobil deneyim.

## Hedef

Binance temizliği + Robinhood minimalizmi karışımı, **otomasyon/bot odaklı** bir dashboard. Kullanıcının birincil ihtiyacı: bot performansı, açık pozisyonlar, AI sinyalleri — fiyat chart'ı ikincil.

## Mimari Kararlar

- **Component Library:** shadcn/ui ("New York" variant) — TailwindCSS 4 uyumlu, kopyala-yapıştır, Radix UI tabanlı
- **Widget Sistemi:** `react-grid-layout` v2.2.2 — drag & drop, resize, responsive. React 19 uyumluluğu kurulum sırasında test edilecek; uyumsuzluk durumunda `react-grid-layout-19` fork'u fallback olarak kullanılacak
- **Dark-first:** Trading platformu standardı, light mode opsiyonel
- **Migrasyon:** Kademeli — mevcut UI çalışır durumda kalır, sayfa sayfa geçiş
- **Font:** Inter (UI, mevcut Outfit'ten geçiş) + JetBrains Mono (sayısal veriler). Mevcut Outfit ve Space Grotesk font'ları kaldırılacak

---

## Modül 1: Design System Kurulumu

### 1.1 shadcn/ui Entegrasyonu

- `npx shadcn@latest init` — TailwindCSS 4 uyumlu kurulum
- Stil variant: "New York" (daha modern, temiz)
- Component'ler: `components/ui/` dizininde yaşar
- Mevcut `components/` altındaki custom component'ler korunur, kademeli migrasyon

### 1.2 Tema & Renk Sistemi

Dark-first tasarım, CSS custom properties ile. **Migrasyon stratejisi:** Mevcut `--u2-*` prefix'li token'lar shadcn/ui'ın `--` token'larına map'lenir. Geçiş sürecinde her iki prefix de çalışır, tüm sayfalar migrate edildikten sonra `--u2-*` prefix'li token'lar kaldırılır.

**Bilinçli renk değişiklikleri:** Primary renk cyan (#06b6d4) → indigo (#6366f1) olarak değişir. Success (#34d399 → #22c55e) ve destructive (#f87171 → #ef4444) tonları da güncellenir. Bu marka seviyesinde bir tasarım kararıdır — alias mapping uygulandığında tüm sayfalarda görünür olacak.

| shadcn Token | Dark | Light | Eski `--u2-*` karşılığı |
|-------------|------|-------|------------------------|
| `--background` | `#0a0a0f` | `#fafafa` | `--u2-bg` |
| `--card` | `#12121a` | `#ffffff` | `--u2-card-bg` |
| `--primary` | `#6366f1` | `#4f46e5` | `--u2-primary` (eski: cyan) |
| `--success` | `#22c55e` | `#16a34a` | `--u2-success` |
| `--destructive` | `#ef4444` | `#dc2626` | `--u2-danger` |
| `--warning` | `#f59e0b` | `#d97706` | yeni |
| `--muted` | `#1e1e2e` | `#f4f4f5` | `--u2-muted` |
| `--border` | `#2e2e3e` | `#e4e4e7` | `--u2-border` |
| `--accent` | `#8b5cf6` | `#7c3aed` | yeni (AI/sinyal) |

Tanım yeri: `frontend/app/globals.css` — shadcn init otomatik ekler, eski `--u2-*` alias'ları yeni token'lara yönlendirilir. `design-tokens.ts` dosyası yeni token'ları export edecek şekilde güncellenir.

### 1.3 Tipografi

- UI font: **Inter** — mevcut `next/font/local` kurulumu korunur (woff2 zaten mevcut), Outfit referansları kaldırılır
- Monospace: **JetBrains Mono** — `next/font/google` ile eklenir
- Kaldırılacak: Outfit, Space Grotesk font referansları (`layout.tsx` ve `globals.css`'den)
- Scale: `text-xs` (10px) → `text-4xl` (36px)

### 1.4 İlk Batch shadcn Component'leri

`Button`, `Card`, `Badge`, `Tabs`, `Dialog`, `Sheet`, `Dropdown`, `Tooltip`, `Input`, `Select`, `Switch`, `Separator`, `Skeleton`, `Avatar`, `Alert`, `Breadcrumb`

---

## Modül 2: Widget Dashboard

### 2.1 Widget Sistemi Mimarisi

- **Paket:** `react-grid-layout` — drag & drop, resize, responsive breakpoints
- **Layout persistence:** `localStorage` ile kullanıcı layout'u saklanır
- **Responsive breakpoints:**
  - `lg` (1200px+): 12 kolon
  - `md` (996px): 8 kolon
  - `sm` (768px): 4 kolon
  - `xs` (480px): 2 kolon (tek kolon stack)

### 2.2 Ana Widget'lar (6 adet)

| Widget | İçerik | Varsayılan Boyut | Refresh |
|--------|--------|-----------------|---------|
| **PnL Summary** | Günlük/haftalık/aylık PnL, win rate, Sharpe, bakiye | 4x2 | 30s |
| **Active Bots** | Bot listesi, durum badge, açık pozisyon sayısı, anlık PnL | 4x3 | 10s |
| **Live Trades** | Açık pozisyon tablosu: sembol, yön, giriş, PnL%, SL/TP | 6x3 | 5s |
| **AI Signals** | Son sinyaller, consensus skoru, onay/red | 4x3 | 30s |
| **Price Chart** | lightweight-charts mini chart, sembol seçimi, timeframe | 6x4 | WS real-time |
| **Risk Monitor** | Drawdown gauge, günlük trade sayısı, kill switch durumu | 4x2 | 5s |

### 2.3 Widget Component Yapısı

```
components/
├── ui/                    ← shadcn/ui components
├── dashboard/
│   ├── WidgetGrid.tsx     ← react-grid-layout wrapper, layout state yönetimi
│   ├── WidgetWrapper.tsx  ← Widget shell (başlık bar, minimize, kaldır butonları)
│   ├── widgets/
│   │   ├── PnlSummary.tsx
│   │   ├── ActiveBots.tsx
│   │   ├── LiveTrades.tsx
│   │   ├── AiSignals.tsx
│   │   ├── PriceChart.tsx
│   │   └── RiskMonitor.tsx
│   └── WidgetRegistry.ts ← Widget catalog: type string → React component mapping
```

### 2.4 Widget Yönetimi

- **"+ Widget Ekle"** butonu → shadcn Dropdown ile widget listesi
- Her widget header'ında: başlık, minimize, kaldır butonları
- **Varsayılan layout:** İlk girişte 6 widget önceden dizilmiş
- **"Varsayılana Dön"** butonu ile layout reset
- Widget ekleme/çıkarma layout state'i günceller

### 2.5 Veri Akışı

- Her widget kendi verisini `SWR` ile çeker (mevcut pattern)
- `Skeleton` loading state — veri yüklenirken
- Error state — widget içinde inline `Alert`, dashboard bozulmaz
- Widget'lar arası bağımlılık yok — bağımsız data fetch

---

## Modül 3: Bot & Analysis Sayfaları

### 3.1 Bot Yönetim Sayfası (`/bot`)

**Layout:** Sol panel (bot listesi) + Sağ panel (seçili bot detayı)

**Sol panel:**
- Bot Card'ları: durum badge (yeşil/kırmızı/sarı), bot adı, mini PnL sparkline
- Tıklama ile seçim, seçili bot vurgulanır

**Sağ panel — shadcn Tabs:**
- **Pozisyonlar:** Açık pozisyon tablosu + SL/TP seviyeleri + anlık PnL
- **Trade Geçmişi:** Filtrelenebilir tablo (tarih, sembol, yön, PnL), pagination
- **Ayarlar:** Bot parametreleri (risk %, max trade, sembol listesi)
- **Loglar:** Son 100 log satırı, canlı scroll, auto-refresh

**Üst bar:**
- Bot Başlat/Durdur toggle (shadcn Switch)
- Kill switch butonu (kırmızı, shadcn AlertDialog ile onay)

**Mobil:** Sol/sağ panel → tam genişlik tab navigasyonu

### 3.2 Analysis Sayfası (`/analysis`)

- Mevcut lightweight-charts korunur
- shadcn `Tabs` ile timeframe seçimi
- SMC overlay toggle'ları: shadcn `Switch` (Order Blocks, FVG, Breaker Blocks)
- Sağ panel: ExpertChat component'i shadcn Card içine alınır
- Mobil: Chart tam genişlik, sağ panel alt drawer (shadcn Sheet)

### 3.3 Settings Sayfası (`/settings`)

shadcn Tabs ile:
- **Profil:** Display name, email, dil tercihi
- **Güvenlik:** 2FA setup (TwoFactorSetup component'i — Faz 1'den), şifre değiştirme
- **Bildirimler:** Telegram bağlantı durumu, alert tercihleri
- **API Anahtarları:** Tab görünür ama "Yakında" empty state ile (Faz 3+ kapsamında)

---

## Modül 4: Genel UI İyileştirmeleri

### 4.1 Navbar Yenileme

- shadcn `Sheet` ile mobil hamburger menü
- shadcn `Breadcrumb` ile sayfa navigasyonu
- Kullanıcı avatar + shadcn `DropdownMenu` (hesap, ayarlar, çıkış)
- Tema toggle: shadcn `Switch` (mevcut dark/light mantık korunur)
- Logo + platform adı sol üstte

### 4.2 Mobil Responsive

- Widget dashboard: `xs` breakpoint'te tek kolon stack
- Bot sayfası: panel'ler → tab navigasyonu
- **Bottom navigation bar** (mobilde): Dashboard | Botlar | Analiz | Ayarlar
- Touch-friendly: minimum 44px touch target

### 4.3 Loading & Error States

- Tüm data-fetch component'lerde `Skeleton` loading state
- Error Boundary → shadcn `Alert` ile kullanıcı dostu mesaj
- Empty state: metin + ikon (illüstrasyon değil, YAGNI)

### 4.4 Migrasyon Sırası

| Adım | Kapsam | Bağımlılık |
|------|--------|-----------|
| 1 | shadcn/ui kurulumu + tema + font | Yok |
| 2 | Widget Dashboard (ana sayfa yeniden yazım) | Adım 1 |
| 3 | Navbar yenileme | Adım 1 |
| 4 | Bot sayfası yeniden tasarım | Adım 1 |
| 5 | Analysis sayfası güncelleme | Adım 1 |
| 6 | Settings + kalan sayfalar | Adım 1 |
| 7 | Eski component temizliği | Adım 2-6 |

Her adımda mevcut UI çalışır durumda kalır.

---

## Yeni Paketler

| Paket | Amaç | Not |
|-------|------|-----|
| `shadcn/ui` (CLI) | Component library kurulum | `npx shadcn@latest init` |
| `react-grid-layout` v2.2.2 | Widget drag & drop | React 19 test edilecek, fallback: `react-grid-layout-19` |
| `tailwindcss-animate` | shadcn/ui animasyon bağımlılığı | shadcn init otomatik ekler |

**Zaten mevcut (eklenmeyecek):** `lucide-react` (^0.474.0), `next/font` (built-in), `swr`

### Mevcut Component Migrasyon Tablosu

| Mevcut (`components/ui/`) | shadcn Karşılığı | Aksiyon |
|--------------------------|-----------------|---------|
| `Button.tsx` | `shadcn Button` | Replace |
| `Card.tsx` | `shadcn Card` | Replace |
| `Badge.tsx` | `shadcn Badge` | Replace |
| `Tabs.tsx` | `shadcn Tabs` | Replace |
| `Input.tsx` | `shadcn Input` | Replace |
| `Select.tsx` | `shadcn Select` | Replace |
| `Tooltip.tsx` | `shadcn Tooltip` | Replace |
| `Dropdown.tsx` | `shadcn DropdownMenu` | Replace |
| `Modal.tsx` | `shadcn Dialog` | Replace |
| `EmptyState.tsx` | Korunur (shadcn'de yok) | Keep |
| `Skeleton.tsx` (components/ root) | `shadcn Skeleton` | Replace + import path güncelle (4+ consumer) |

## Yeni Dosya Yapısı

```
frontend/
├── components/
│   ├── ui/                    ← shadcn/ui (Button, Card, Badge, vb.)
│   ├── dashboard/
│   │   ├── WidgetGrid.tsx
│   │   ├── WidgetWrapper.tsx
│   │   ├── widgets/          ← 6 widget component
│   │   └── WidgetRegistry.ts
│   ├── layout/                ← yeni dizin
│   │   ├── Navbar.tsx         ← components/Navbar.tsx'den taşınacak + yeniden yazılacak
│   │   ├── MobileNav.tsx      ← yeni
│   │   └── Breadcrumbs.tsx    ← yeni
│   ├── TwoFactorSetup.tsx     ← mevcut (Faz 1)
│   └── TwoFactorInput.tsx     ← mevcut (Faz 1)
├── app/
│   ├── page.tsx               ← WidgetGrid import eder
│   ├── bot/page.tsx           ← yeniden yazılacak
│   ├── analysis/page.tsx      ← güncellenecek
│   └── settings/page.tsx      ← güncellenecek
└── app/globals.css            ← tema token'ları eklenir
```

## Kapsam Dışı

- Custom illüstrasyonlar / animasyonlar
- Karmaşık chart drawing tools (mevcut korunur)
- Marketplace UI yeniden tasarım (Faz 4)
- Education/School/Games UI (Faz 4)
- Gerçek zamanlı WebSocket widget güncellemeleri (chart hariç — mevcut WS korunur)
