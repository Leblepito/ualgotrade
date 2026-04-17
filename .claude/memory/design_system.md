---
name: design_system
description: UI design system — dark theme, cyan accent, design tokens referansı
type: reference
---

# U2Algo — Design System

## Renk Paleti (CSS Custom Properties)

```css
--u2-cyan: #00f0ff;     /* Primary accent — buton, link, aktif */
--u2-green: #00ff88;    /* Success / bullish */
--u2-red: #ff3366;      /* Danger / bearish */
--u2-yellow: #ffaa00;   /* Warning */
```

## Tailwind Utility Classes

| Alan | Class |
|------|-------|
| Sayfa arka planı | `bg-black` veya `bg-slate-950` |
| Kart arka planı | `bg-white/[0.03]` veya `bg-white/[0.02]` |
| Kart kenarlık | `border border-white/[0.06]` veya `border-white/10` |
| Köşe yarıçapı | `rounded-xl` (kart/buton), `rounded-2xl` (büyük kart), `rounded-full` (badge) |
| Blur | `backdrop-blur-sm` |
| Heading | `text-white font-display` |
| Body text | `text-slate-400` |
| Label/muted | `text-slate-500` |

**ÖNEMLİ:** Kenarlıklar ASLA solid renk kullanmaz — her zaman `border-white/10` opacity varyantı.

## Buton Stilleri

```tsx
/* Gradient buton (primary CTA) */
className="bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:opacity-90 rounded-xl"

/* Ghost buton */
className="border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 rounded-xl"

/* Tab aktif */
className="bg-cyan-500/20 text-cyan-300 rounded-lg"

/* Tab pasif */
className="text-slate-400 hover:text-slate-200 rounded-lg"
```

## Card Pattern

```tsx
<div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 backdrop-blur-sm">
  {/* içerik */}
</div>
```

## Glass Panel

```tsx
/* .glass-panel = bg-slate-900/60 backdrop-blur-xl border-white/10 */
<div className="glass-panel rounded-xl p-6">
```

## Tab Bar Pattern

```tsx
<div className="bg-white/[0.02] rounded-xl p-1 border border-white/5 flex gap-1">
  <button className="bg-cyan-500/20 text-cyan-300 rounded-lg px-3 py-1.5 text-sm font-medium">
    Aktif Tab
  </button>
  <button className="text-slate-400 hover:text-slate-200 rounded-lg px-3 py-1.5 text-sm">
    Pasif Tab
  </button>
</div>
```

## Animasyonlar

```tsx
/* Tüm animasyonlar prefers-reduced-motion'a saygı gösterir */
animate-fade-in        /* opacity: 0 → 1 */
animate-slide-up       /* translateY(10px) → 0 */
animate-glow-pulse     /* box-shadow pulse */
animate-cta-glow       /* CTA buton parıltısı */
animate-shimmer        /* Skeleton loading */
animate-live-dot       /* Canlı veri indikatörü */
```

## Design Tokens (TypeScript)

```typescript
// frontend/lib/design-tokens.ts — CSS vars ile senkronize
import { tokens } from "@/lib/design-tokens";
// tokens.colors.cyan, tokens.radius.xl, etc.
```

## Sayfa Scaffold

```tsx
// page.tsx — Server Component
export const metadata: Metadata = { title: "...", alternates: { canonical: "/..." } };
export default function Page() { return <PageClient />; }

// PageClient.tsx — Client Component
"use client";
export default function PageClient() {
  return (
    <div className="flex flex-col min-h-screen bg-black">
      <Navbar />
      <main className="flex-grow mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* içerik */}
      </main>
      <Footer />
    </div>
  );
}
```

## Dokunulmaz Dosyalar (değiştirmeden önce kullanıcıya sor)

- `frontend/components/Navbar.tsx`
- `frontend/components/Footer.tsx`
- `frontend/hooks/useUser.ts`
- `frontend/hooks/useBinanceStream.ts`
- `frontend/lib/auth.ts`
