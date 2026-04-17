# MUHENDIS PROMPT — VS Code Chat Claude'a Yapistir

## SIRALAMA: 1. ADIM — Bu prompt'u VS Code'da Chat Claude'a yapistir

---

Sen u2Algo projesinin MUHENDIS'isin. Gorevin: Order seal sistemini tum bot'lara entegre et, duplicate SL/TP emir atilmasini tamamen engelle.

## PROJE

Dizin: C:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo
AI Engine: ai-engine/src/ (Python FastAPI)

## SPEC (MUTLAKA OKU)

docs/superpowers/specs/2026-03-24-universal-seal-path-consolidation-design.md

Bu spec'i tamamen oku ve anla. Icindeki "DONE" isaretli maddeler ZATEN yapildi (commit bb7a35e). Sen sadece "NEW" olanlari yapacaksin.

## ZATEN YAPILAN (DOKUNMA)

- lifecycle.py: _verify_sl_tp_loop seal check + startup _sealed restore (DONE)
- db.py: _mem_seals in-memory seal store (DONE)

## SENIN 3 GOREVIN

### GOREV 1: HedgeBot Seal Entegrasyonu (hedge_bot.py)

Dosya: `ai-engine/src/services/hedge_bot.py`

**1a. __init__ metoduna seal ekle (line 92-111 arasi):**

`self._wave_contexts: dict = {}` satirindan SONRA ekle:

```python
# Order Seal — prevent duplicate SL/TP
self._seal_guard = None
self._seal_service = None
```

**1b. start() metodunda seal'i initialize et:**

`self._trading_client` initialize edildikten SONRA (trading client olusturulduktan sonra) ekle:

```python
# Initialize Order Seal system
try:
    from src.services.order_seal import OrderSealGuard, OrderSealService
    from src.services.db import db_pool
    from src.core.message_bus import message_bus
    self._seal_guard = OrderSealGuard(db_pool)
    self._seal_service = OrderSealService(db_pool, message_bus)
    logger.info("[hedge] Order seal system initialized")
except Exception as e:
    logger.warning("[hedge] Order seal init failed (non-fatal): %s", e)
```

**1c. start() metodunda _sealed restore:**

Seal initialize'dan SONRA, scan loop baslamadan ONCE ekle:

```python
# Restore _sealed flags from DB for existing hedge positions
if self.active_hedges and self._seal_guard:
    for h in self.active_hedges:
        trade_id = getattr(h, 'trade_id', None)
        if trade_id:
            try:
                if not await self._seal_guard.can_modify_orders(trade_id):
                    h._sealed = True
                    logger.info("[hedge] Restored seal for %s (%s)", h.symbol, trade_id)
            except Exception:
                pass
```

**1d. _open_hedge() sonrasina auto-seal ekle:**

_open_hedge() metodu icinde, SL + TP order'lari basariyla Binance'e yerlestirilDIKTEN SONRA (sl_order_id ve tp_order_id set edildikten sonra), `hedge.status = "open"` satirindan ONCE veya SONRA ekle:

```python
# Auto-seal: lock SL/TP orders
if self._seal_service and hedge.sl_order_id:
    try:
        await self._seal_service.seal(
            trade_id=hedge.trade_id,
            symbol=hedge.symbol,
            position_side=hedge.position_side or "BOTH",
            entry_price=hedge.entry_price,
            stop_loss=hedge.stop_loss,
            tp1=hedge.take_profit_1,
            tp2=hedge.take_profit_2 or hedge.take_profit_1,
            sl_order_id=str(hedge.sl_order_id),
            tp1_order_id=str(hedge.tp_order_id),
            tp2_order_id=str(hedge.tp2_order_id or hedge.tp_order_id),
            actual_sl_qty=qty,
            actual_tp1_qty=qty * (self.config.tp1_qty_pct / 100),
            actual_tp2_qty=qty * (self.config.tp2_qty_pct / 100),
        )
        hedge._sealed = True
        logger.info("[hedge] %s SEALED — SL/TP locked", hedge.symbol)
    except Exception as e:
        logger.warning("[hedge] seal failed (orders still placed): %s", e)
        hedge._sealed = True  # In-memory protection
```

NOT: `qty` degiskeni _open_hedge icinde zaten mevcut (position quantity). `hedge` degiskeni HedgePosition objesi.

**1e. _reconcile_positions() basina seal check ekle:**

_reconcile_positions() icinde, her hedge pozisyonu uzerinde iterate ederken (for h in self.active_hedges), her iterasyonun BASINA ekle:

```python
# Seal guard: skip sealed positions
if getattr(h, '_sealed', False):
    continue
if self._seal_guard:
    trade_id = getattr(h, 'trade_id', None)
    if trade_id:
        try:
            if not await self._seal_guard.can_modify_orders(trade_id):
                h._sealed = True
                logger.debug("[hedge] SEALED: %s — skipping reconciliation", h.symbol)
                continue
        except Exception:
            pass
```

### GOREV 2: Orchestrator Fast Guard (orchestrator_core.py)

Dosya: `ai-engine/src/services/bot/orchestrator_core.py`

**2a. _replace_orders_for_trade() basina fast guard ekle:**

Mevcut seal_guard check'inden ONCE (line ~1010), bu kodu ekle:

```python
# Fast in-memory guard: skip if already placed and sealed
if getattr(trade, '_orders_placed_once', False) and getattr(trade, '_sealed', False):
    logger.debug("IMMUTABLE: %s — orders placed and sealed, skipping", trade.symbol)
    return
```

**2b. Dead import kaldir:**

Line 52'deki su satiri SIL:
```python
from src.services.bot.reconciler import OrderReconciler
```

### GOREV 3: Dead Code Deprecation (reconciler.py)

Dosya: `ai-engine/src/services/bot/reconciler.py`

Dosyanin EN BASINA (line 1'den once) su notu ekle:

```python
"""DEPRECATED — OrderReconciler is not instantiated anywhere in production.

Reconciliation is handled by:
- lifecycle.py: _verify_sl_tp_loop (unsealed trades, 60s cycle)
- reconciliation.py: ReconciliationService (sealed trades, 30s cycle)

This file is kept for reference only. Do not add new functionality here.
"""
```

Mevcut docstring'i (line 1-6) bu yeni docstring ile DEGISTIR.

## DOGRULAMA KOMUTLARI

Her gorevden sonra calistir:

```bash
cd ai-engine && python -c "from src.services.hedge_bot import start_hedge_bot; print('hedge OK')"
cd ai-engine && python -c "from src.services.bot.orchestrator_core import BotOrchestrator; print('orch OK')"
```

## KURALLAR

- SADECE yukaridaki 3 dosyayi degistir
- lifecycle.py ve db.py'a DOKUNMA (zaten fix'lendi)
- Commit YAPMA — Test session onaylayacak
- Mevcut kodu BOZMA — ekleme yap, silme yapma (2b haric)
- u2algo-feature-builder ve u2algo-trading-expert skill'lerini kullan

## TAMAMLANINCA

Su formatta rapor ver:

```
=== MUHENDIS RAPORU ===

GOREV 1 — HedgeBot Seal (hedge_bot.py):
- [x] __init__: _seal_guard + _seal_service eklendi (line X)
- [x] start(): seal init + _sealed restore (line X)
- [x] _open_hedge(): auto-seal eklendi (line X)
- [x] _reconcile_positions(): seal check eklendi (line X)

GOREV 2 — Orchestrator Fast Guard (orchestrator_core.py):
- [x] _replace_orders_for_trade: fast guard eklendi (line X)
- [x] Dead import kaldirildi (line 52)

GOREV 3 — Deprecation (reconciler.py):
- [x] Deprecation notu eklendi

DOGRULAMA:
$ python -c "from src.services.hedge_bot import ..."
hedge OK
$ python -c "from src.services.bot.orchestrator_core import ..."
orch OK
```
