# Engineer Prompt: Visual Pages Bug Fix (Priority Order)

Bu prompt u2Algo frontend'indeki yeni görsel sayfaların (showcase, gallery, landing hero) audit'te bulunan buglarını düzeltir. CRITICAL → HIGH sırasıyla çalış. Her fix'ten sonra `npx next build` ile doğrula.

---

## CRITICAL FIXES (Bu 5'i kesinlikle yap)

### C1. CSP frame-src'ye YouTube ekle
**Dosya:** `next.config.ts` (CSP header tanımı)
**Sorun:** `frame-src https://js.stripe.com` — YouTube embed'leri production'da tamamen bloklanır.
**Fix:** `frame-src` directive'ine `https://www.youtube-nocookie.com` ekle.

### C2. Animation frame leak — MarketChartHero
**Dosya:** `components/landing/MarketChartHero.tsx`
**Sorun:** `requestAnimationFrame` döngüsü cleanup'ta düzgün iptal edilmiyor. Her recursive çağrıda yeni ID üretiliyor ama sadece ilk ID cancel ediliyor.
**Fix:**
- Bir `rafRef = useRef<number>(0)` oluştur
- `animate` fonksiyonu içinde `rafRef.current = requestAnimationFrame(animate)` yap
- useEffect cleanup'ta `cancelAnimationFrame(rafRef.current)` kullan
- Mevcut `const animId` pattern'ını kaldır

### C3. `<style jsx>` → globals.css taşı (Gallery)
**Dosya:** `app/(platform)/gallery/GalleryClient.tsx`
**Sorun:** Next.js 16 App Router'da `<style jsx>` çalışmaz. `@keyframes gridDrift` inject edilmiyor → hero grid background static kalır.
**Fix:**
1. `GalleryClient.tsx`'deki `<style jsx>` bloğunu tamamen sil
2. `app/globals.css`'e şu keyframe'i ekle (animations bölümüne):
```css
@keyframes grid-drift {
  0% { background-position: 0 0; }
  100% { background-position: 60px 60px; }
}
```
3. Hero grid div'inin inline style'ında `animation: "gridDrift 20s..."` → `animation: "grid-drift 20s linear infinite"` yap
4. NOT: `transform` değil `background-position` kullan (transform tüm div'i hareket ettirir, background-position sadece pattern'ı)

### C4. YouTube embed domain → youtube-nocookie.com
**Dosyalar:**
- `app/(platform)/showcase/ShowcaseClient.tsx` (iframe src)
- `app/(platform)/gallery/GalleryClient.tsx` (iframe src)
**Fix:** Tüm `https://www.youtube.com/embed/` → `https://www.youtube-nocookie.com/embed/` değiştir (replace all)

### C5. Video aspect ratio 9:16 → 16:9
**Dosyalar:**
- `ShowcaseClient.tsx` — `paddingBottom: "177.78%"` → `paddingBottom: "56.25%"` ve ilgili comment'i güncelle
- `GalleryClient.tsx` — aynı fix

---

## HIGH FIXES (Bunları da yap)

### H1. Background renk uyumsuzluğu — Hero → MarketChartHero geçişi
**Sorun:** HeroSection `bg-black` (#000), MarketChartHero arka planı yok (inherits #0a0a1a), kenar fade'ler `from-black` (#000) kullanıyor. Renk atlama görünür.
**Dosyalar:**
- `components/landing/MarketChartHero.tsx` — outer div'e `bg-black` ekle
- Aynı dosyadaki vignette/fade div'lerin renklerini kontrol et, hepsi `from-black` olsun (zaten öyle ise OK)
- Outer div'e `py-8 sm:py-12` ekle (TickerStrip ile arasında boşluk olsun)

### H2. VideoShowcaseStrip — mobile fade edge rengi
**Dosya:** `components/landing/VideoShowcaseStrip.tsx`
**Fix:** Mobile scroll fade overlay'larında `from-black` → landing page bg ile uyumlu olduğunu doğrula. `from-black` zaten doğru (bg-black ile aynı).

### H3. Gallery "Live Trades" kategorisi boş
**Dosya:** `GalleryClient.tsx`
**Sorun:** Kategori tab'ında "Live Trades" var ama hiçbir chart kartında bu kategori yok → her zaman boş state gösterir.
**Fix:** "Live Trades" kategorisini CATEGORIES array'inden kaldır, veya en az 1-2 chart kartına `category: "Live Trades"` ekle.

### H4. Tweet kartlarındaki "View on X" linkleri `href="#"`
**Dosya:** `GalleryClient.tsx`
**Fix:** `<a href="#">` → `<span>` veya `<button disabled>` yap. href="#" sayfayı yukarı scroll eder.

### H5. Fake verified badge'ler kaldır
**Dosya:** `GalleryClient.tsx`
**Sorun:** Tweet kartlarında mavi tik var ama bunlar sahte hesaplar. Yanıltıcı olabilir.
**Fix:** Verified SVG checkmark'ı kaldır. Veya kartların altına küçük bir disclaimer ekle: "Illustrative examples"

### H6. Showcase equity curve 14 data point vs 12 ay label
**Dosya:** `ShowcaseClient.tsx`
**Sorun:** `EQUITY_POINTS` array'de 14 değer var, X-axis'te 12 ay label var. Noktalar ay label'larıyla hizalanmıyor.
**Fix:** `EQUITY_POINTS`'i 12 değere düşür (her ay için 1):
```ts
const EQUITY_POINTS = [10000, 11200, 12100, 11700, 13500, 16400, 15600, 18400, 21600, 24000, 32800, 44200];
```

### H7. Showcase SVG gradient ID fragility
**Dosya:** `ShowcaseClient.tsx`
**Sorun:** Sparkline gradient ID'si sadece renk bazlı: `spark-${color}` — aynı renk birden fazla kullanılırsa çakışır.
**Fix:** Index ekle: `id={`spark-${index}-${color.replace('#','')}`}` ve `fill` reference'ını da güncelle.

### H8. MarketChartHero unused variable
**Dosya:** `MarketChartHero.tsx`
**Fix:** `generateChartData()` içindeki `const isBull = close >= open;` satırını sil (kullanılmıyor, lint hatası verir).

---

## MEDIUM FIXES (Zaman kalırsa)

### M1. Dynamic import loading fallback eksik (LandingPageClient.tsx)
```tsx
const MarketChartHero = dynamic(() => import("@/components/landing/MarketChartHero").then(m => m.MarketChartHero), {
  ssr: false,
  loading: () => <div className="h-[250px] sm:h-[320px] md:h-[400px]" />
});
```

### M2. ShowcaseClient invalid Tailwind classes
- `duration-1500` → `duration-[1500ms]`
- `hover:border-opacity-40` → `hover:border-white/40`
- `group-hover:opacity-15` → `group-hover:opacity-[0.15]`

### M3. ShowcaseClient unused import
- `useCallback` import'unu kaldır

### M4. ShowcaseClient hardcoded summary stats
- Annual Return, Best Month, Worst Month, Profitable Months → `MONTHLY_DATA`'dan hesapla

### M5. ShowcaseClient pathLength magic number
- Equity curve'de `pathLength = 2400` → SVG path element'e `pathLength="1"` attribute ekle, `strokeDasharray="1"` kullan

### M6. Gallery accessibility
- Kategori filter button'larına `role="tab"`, `aria-selected={activeCategory === cat}` ekle
- Button group'u `<div role="tablist">` ile sar

### M7. Gallery SVG gradient ID çakışması (MiniChart vs ChartSVG)
- Gradient ID'ye prefix ekle: `id={`bg-${prefix}-${card.id}`}`

### M8. Gallery onMouseEnter/Leave anti-pattern
- Imperative `e.currentTarget.style.boxShadow` → useState ile declarative yap

### M9. YouTube iframe'lere `loading="lazy"` ekle (her iki sayfa)

### M10. Gallery Fibonacci overlay ters çizilmiş
- `yPos = padTop + chartH * lvl` → `yPos = padTop + chartH * (1 - lvl)`

### M11. LandingPageClient mobile CTA'da `block` + `flex` çakışması
- `block w-full ... flex` → `block` kaldır, sadece `flex` bırak

### M12. ShowcaseClient decorative divider gradient yönleri ters
- Left: `from-transparent to-[#00f0ff]/40` (doğru)
- Right: `from-[#00f0ff]/40 to-transparent` (şu an ters)

---

## DOĞRULAMA
Her değişiklik grubundan sonra:
```bash
npx next build
```
Build hatasız geçmeli. TypeScript ve lint hataları olmamalı.

---

**Öncelik sırası: C1→C2→C3→C4→C5 → H1→H6→H7→H3→H4→H5→H8 → M düzeltmeleri**
