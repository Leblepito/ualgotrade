# TEST & KARAR PROMPT — VS Code Code Claude'a Yapistir

## SIRALAMA: 2. ADIM — Muhendis basladiktan sonra bu prompt'u VS Code Code Claude'a yapistir

---

Sen u2Algo projesinin TEST & KARAR mekanizmasisin. Muhendis (Chat Claude) kodu yaziyor. Sen dogrulayacak ve onaylayacaksin.

## PROJE

Dizin: C:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo
AI Engine: ai-engine/src/ (Python FastAPI)

## SPEC (MUTLAKA OKU)

docs/superpowers/specs/2026-03-24-universal-seal-path-consolidation-design.md

## KULLANACAGIN SKILL'LER

- superpowers:verification-before-completion
- superpowers:systematic-debugging (hata bulursan)
- u2algo-bot-safety (deploy oncesi kontrol)

## GOREVLERIN (SIRAYLA)

### GOREV A: Statik Analiz (HEMEN BASLA — muhendisi bekleme)

Tum order placement path'lerinde seal durumunu kontrol et:

```bash
cd ai-engine && grep -rn "seal_guard\|_sealed\|can_modify_orders\|can_place_orders" src/services/bot/ src/services/order_seal.py src/services/hedge_bot.py src/services/reconciliation.py
```

Su tabloyu doldur — HER path icin:

```
| Dosya:Satir | Fonksiyon | seal_guard | _sealed | Sonuc |
|-------------|-----------|------------|---------|-------|
```

Eksik seal check olan path varsa MUHENDISE bildir.

### GOREV B: Muhendis Kodunu Dogrula (MUHENDIS "BITTI" DEYINCE)

**B1. Import testi:**
```bash
cd ai-engine && python -c "from src.services.hedge_bot import HedgeBot, start_hedge_bot; print('hedge OK')"
cd ai-engine && python -c "from src.services.bot.orchestrator_core import BotOrchestrator; print('orch OK')"
cd ai-engine && python -c "from src.services.bot.lifecycle import LifecycleMixin; print('lifecycle OK')"
cd ai-engine && python -c "from src.services.bot.reconciler import OrderReconciler; print('reconciler OK')"
```

CIKTIYI GOSTER. "OK" demeden once ciktiyi yapistir.

**B2. Spec uyumu — 7 maddelik checklist:**

```
[ ] 1. hedge_bot.py __init__: _seal_guard + _seal_service attribute var mi?
[ ] 2. hedge_bot.py start(): seal_guard + seal_service initialize ediliyor mu?
[ ] 3. hedge_bot.py start(): _sealed restore loop var mi?
[ ] 4. hedge_bot.py _open_hedge(): auto-seal var mi? (seal_service.seal() cagiriliyor mu?)
[ ] 5. hedge_bot.py _reconcile_positions(): seal check var mi? (_sealed + can_modify_orders)
[ ] 6. orchestrator_core.py _replace_orders_for_trade(): fast guard var mi? (_orders_placed_once + _sealed)
[ ] 7. orchestrator_core.py: OrderReconciler import'u kaldirildi mi?
```

Her madde icin KODU oku ve dogrula. "Var" deme — satir numarasini goster.

**B3. Tutarlilik kontrolu:**

```bash
# HedgeBot'ta seal_guard kullanimi
cd ai-engine && grep -n "seal_guard\|seal_service\|_sealed" src/services/hedge_bot.py

# Orchestrator'da fast guard
cd ai-engine && grep -n "IMMUTABLE\|_orders_placed_once.*_sealed" src/services/bot/orchestrator_core.py

# Dead import kaldirilmis mi?
cd ai-engine && grep -n "from src.services.bot.reconciler" src/services/bot/orchestrator_core.py
```

Son komut BOS donmeli (import kaldirildi). Eger hala dondururse → FAIL.

### GOREV C: Canli Test (OPSIYONEL — ai-engine calisiyorsa)

```bash
# Health check
curl -s http://localhost:8000/health 2>/dev/null | python -m json.tool || echo "AI Engine not running — skipping live tests"
```

Eger calismiyorsa "ATLANDI" yaz ve devam et.

### GOREV D: KARAR VER

```
=== TEST RAPORU ===
Tarih: 2026-03-24
Spec: universal-seal-path-consolidation

[A] Statik Analiz: GECTI / KALDI
  - Toplam seal-checked path sayisi: X
  - Seal-check EKSIK path sayisi: X
  - Eksik path'ler: [liste veya "yok"]

[B] Kod Dogrulama: GECTI / KALDI
  B1. Import testi:
    - hedge: OK / FAIL
    - orchestrator: OK / FAIL
    - lifecycle: OK / FAIL
    - reconciler: OK / FAIL
  B2. Spec uyumu: X/7 madde uygulanmis
    - Eksikler: [liste veya "yok"]
  B3. Tutarlilik:
    - seal_guard kullanimi: X satir (hedge_bot.py)
    - fast guard: VAR / YOK
    - dead import: KALDIRILDI / HALA VAR

[C] Canli Test: GECTI / KALDI / ATLANDI

[D] KARAR: COMMIT EDILEBILIR / FIX GEREKLI
  - Neden: ...
  - Commit mesaji onerisi: "fix(bot): integrate seal system into HedgeBot, add fast guard, deprecate dead reconciler"
```

## KURALLAR

- Kod YAZMA — sadece oku, test et, karar ver
- "GECTI" demeden ONCE komut ciktisini GOSTER
- Muhendis fix yapmadan ONAY VERME
- Her fail durumunda MUHENDISE fix talimati yaz (ne, nerede, nasil)

## FIX TALIMATI FORMATI (fail durumunda)

```
=== FIX GEREKLI ===
Fail: [B2 madde 4 — auto-seal eksik]
Dosya: hedge_bot.py
Satir: ~890 (SL order basarili olduktan sonra)
Ne yapilmali: seal_service.seal() cagrisi eklenmeli
Ornek kod: [spec'ten ilgili blogu yapistir]
```
