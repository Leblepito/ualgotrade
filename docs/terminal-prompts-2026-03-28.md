# Terminal Prompt'lari — 2026-03-28
# u2Algo Regular Order Migration sonrasi kalan isler

---

## TERMINAL 1: Frontend Polish + Lighthouse

```
u2Algo Frontend — Lighthouse + Polish
========================================
GYA her adimda.

ONCEKI OTURUM DURUMU:
- Bot dashboard: BotDashboard.tsx, BotStatusPanel.tsx, SignalsClient.tsx guncellendi ve deploy edildi
- Dead state (algoOrders) temizlendi
- Signals 429 exponential backoff + retry button eklendi
- Analysis page: sealed SL/TP overlay + position border colors eklendi
- Build: 0 hata, 0 warning (verified)
- Deploy: Railway auto-deploy basarili (commit 850116d)

KALAN ISLER:

1. Lighthouse Audit (mevcut skorlar — 2026-03-28):
   - Performance: 67 → hedef > 85
   - Accessibility: 83 → hedef > 90
   - Best Practices: 96 (PASS)
   - SEO: 92 (PASS)

   KRITIK SORUNLAR:
   a) color-contrast: Arka plan/on plan renkleri yeterli kontrast oranina sahip degil
      → text-slate-400 yerine text-slate-300 kullan (muted text icin)
      → text-slate-500 etiketlerde → text-slate-400'e yukselt
   b) Unused JavaScript: ~150ms tasarruf
      → dynamic import kullan: `next/dynamic` ile agir componentleri lazy load et
      → Phaser, chart kutuphaneleri gibi buyuk paketleri code-split et
   c) LCP iyilestirme:
      → Hero section'daki gorselleri next/image ile optimize et
      → Font display: swap kullan
      → Preload kritik asset'ler

2. Efficiency iyilestirmeleri (review agent bulgulari):
   - BotStatusPanel: O(n*m) unprotected detection → useMemo Map'e gecir
   - StatusBar: 1s interval no-op re-render → change detection guard ekle
   - SignalsClient: stats (hitRate, avgConfidence) useMemo'ya sar
   - BotDashboard polling: 6 fetch/3s agresif → tiered polling dusun (status 3s, trades 15s)

3. Reuse iyilestirmeleri (opsiyonel, zaman kalirsa):
   - pnlColor → lib/format.ts'e tasi
   - normalizeSignals → lib/signals.ts'e tasi
   - Skeleton → @/components/ui/skeleton kullan

Build: 0 hata, 0 warning olmali.
Commit: feat(frontend): lighthouse optimizations + performance memoization
```

---

## TERMINAL 2: Demo Test — EN KRITIK

```
u2Algo Bot — Canli Demo Test + Dogrulama
==========================================
GYA + bot-safety + trading-expert her adimda.

ONCEKI OTURUM DURUMU:
- Regular order migration TAMAMLANDI:
  * binance_trading.py: SL→STOP_MARKET, TP→TAKE_PROFIT_MARKET (regular endpoint)
  * triggerPrice → stopPrice, algoType kaldirildi, timeInForce kaldirildi
  * cancel_order, cancel_all_symbol_orders, cancel_orders_for_position_side: algo pass kaldirildi
  * get_order, get_all_open_orders: algo fallback/merge kaldirildi
  * lifecycle.py: get_open_algo_orders kaldirildi, _algo_api_available kaldirildi
  * reconciliation.py + reconciler.py: algo referanslari temizlendi
- Python syntax: 3/3 dosya OK
- Spec review: APPROVED (11 issue hepsi adreslendiginde)
- Commit'ler: 1bbaa95, 0269a21 (push edildi)

DEMO TEST ADIMLARI:

1. AI Engine baslat:
   cd ai-engine && uvicorn main:app --reload --port 8000

2. Bot'u demo mode'da baslat:
   curl -X POST http://localhost:8000/setups/bot/start \
     -H "Content-Type: application/json" \
     -d '{"mode": "demo"}'

3. Otomatik test scripti calistir:
   bash scripts/demo-test-sltp.sh http://localhost:8000

4. Manuel kontroller:
   a) /fapi/v1/openOrders'ta SL/TP gorunmeli (STOP_MARKET + TAKE_PROFIT_MARKET)
   b) /fapi/v1/openAlgoOrders'ta HICBIR SL/TP olmamali
   c) 10 dakika bekle → AYNI order ID'ler (cancel+re-place YOK)
   d) Ayni coin'de 2. pozisyon acilmamali
   e) Dashboard: Open Orders > 0, SEALED badge

5. Basarisiz olursa:
   - Loglara bak: grep "SL_ORDER\|TP_ORDER\|cancel" ai-engine logs
   - Order rejected -1102 → parametre hatasi (stopPrice vs triggerPrice kontrol)
   - Order rejected -4061 → reduceOnly/closePosition hatasi
   - Verify loop hala cancel ediyor → lifecycle.py'da algo referansi kaldi mi?

6. Basarili olursa:
   - Telegram'a "SL/TP migration verified" mesaji at
   - Commit: fix(ai-engine): verified regular order migration on demo

NOT: Bu test CANLI exchange ile yapilir. Dikkatli ol.
Binance Demo API key'leri .env dosyasinda olmali.
```

---

## TERMINAL 3: Games + School Deploy Dogrulama

```
u2Algo Games+School — Deploy Verify + Polish
==============================================
GYA her adimda.

ONCEKI OTURUM DURUMU:
- Games: Phaser migration tamamlandi (7 oyun)
- Games build FIX edildi (commit 7111342):
  * Phaser import: `import Phaser from "phaser"` → `import * as Phaser from "phaser"`
  * fillGradient → fillStyle+fillRect (Phaser 3.90.0 uyumluluk)
  * createTimeline → tweens.chain (deprecated API)
  * boolean narrowing fix
- School: Bot How It Works modulu eklendi, build OK
- Deploy: push edildi → Railway auto-deploy
- FPS monitor, social share, mobile optimizasyonlar eklendi

KALAN ISLER:

1. Railway deploy dogrulama:
   - games servisini kontrol et (Railway dashboard veya curl)
   - school servisini kontrol et
   - 7 oyunun hepsinin yuklendigini dogrula:
     * /education/games/candle-rush
     * /education/games/whale-escape
     * /education/games/order-defense
     * /education/games/fib-climber
     * /education/games/block-master
     * /education/games/bollinger-storm
     * /education/games/market-pacman
   - Trading Arena: /education/games/trading-arena

2. Mobile test (eger cihaz varsa):
   - Her oyunu mobilde ac, FPS > 30 kontrol et
   - Touch kontrolleri calistigindan emin ol

3. School modules:
   - /education/school ana sayfa yukleniyormu
   - Bot How It Works modulu icerigi dogru mu

4. Untracked dosyalar commit:
   games/components/rooster/
   games/lib/rooster/
   games/lib/scenes/RoosterArenaScene.ts
   school/.claude/agent-memory/education-games-teammate/

   Bu dosyalari incele — gerekli mi? Commit edilmeli mi?

Build: 0 hata olmali.
```
