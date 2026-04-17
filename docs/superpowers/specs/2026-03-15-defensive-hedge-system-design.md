# Defensive Hedge System — Design Spec

**Date:** 2026-03-15
**Scope:** EW+SMC bot içinde savunma amaçlı otomatik hedge sistemi
**Approach:** Mevcut `_hedge_loop` / `HedgeAgent` entegrasyonunu düzeltip güçlendirme
**Rev:** 2 (spec review C1-C3, I1-I5 düzeltmeleri dahil)

---

## Problem Statement

Mevcut hedge sistemi 5 kritik eksiklik taşıyor:

1. **`_execute_hedge_reduce` SL/TP güncellemez.** Pozisyon %25 küçültülüyor ama SL/TP order'ları eski quantity ile kalıyor → exchange reject veya fazla kapanma.
2. **`cancel_all_symbol_orders` hedge-unaware.** Aynı symbol'de LONG+SHORT varsa, karşı tarafın order'larını da siliyor.
3. **`action == "hedge"` handle edilmiyor.** HedgeAgent "hedge" sinyali üretiyor ama `_hedge_loop` sadece "reduce" ve "reduce_all" çalıştırıyor. Gerçek karşı pozisyon açılmıyor.
4. **Hedge pozisyon yaşam döngüsü yok.** Açılan hedge'in ne zaman kapanacağı, SL/TP'si, ana pozisyonla ilişkisi tanımsız.
5. **`live_pos_map` symbol-keyed — hedge mode'da veri kaybı.** `live_pos_map[p["symbol"]] = p` aynı symbol için LONG ve SHORT pozisyonlardan sadece sonuncusunu tutar → quantity sync ve stale detection yanlış çalışır.

---

## Implementation Ordering Constraint

**Module 0 → Module 2 → Module 1 → Module 3 → Module 4 → Module 5 → Module 6**

Module 0 (live_pos_map fix) ve Module 2 (hedge-aware cancel) olmadan diğer modüller güvenli çalışamaz. Bu sıralama zorunludur.

---

## Architecture

Tüm değişiklikler **ai-engine** içinde:

```
ai-engine/src/
├── agents/hedge_agent.py          # Sinyal üretimi (mevcut, küçük iyileştirmeler)
├── services/ew_smc_bot.py         # Ana bot (hedge execution eklenir)
└── services/binance_trading.py    # Exchange client (positionSide-aware cancel eklenir)
```

Bağımsız `bots/hedge-bot/` servisi bu scope'ta değiştirilmez — tüm hedge mantığı EW+SMC bot'un `_hedge_loop` içinde çalışır.

---

## Module 0: Fix `live_pos_map` for Hedge Mode (PREREQUISITE)

### Problem
`_verify_sl_tp_loop` satır 1297'de:
```python
live_pos_map[p["symbol"]] = p
```
Hedge mode'da Binance aynı symbol için 2 pozisyon döner (LONG ve SHORT). Dict'e symbol key ile yazınca ikincisi birincisinin üzerine yazar → quantity sync yanlış, stale detection bozuk.

### Solution
Key'i `(symbol, positionSide)` tuple'ına çevir:

```python
# Eski:
live_pos_map: dict[str, dict] = {}
for p in (live_positions or []):
    live_pos_map[p["symbol"]] = p

# Yeni:
live_pos_map: dict[tuple[str, str], dict] = {}
for p in (live_positions or []):
    pos_side = p.get("position_side", p.get("positionSide", ""))
    live_pos_map[(p["symbol"], pos_side)] = p
live_symbols = {k[0] for k in live_pos_map.keys()}
```

### Etkilenen Lookuplar
`_verify_sl_tp_loop` içinde `live_pos_map` kullanan her yer güncellenir:

1. **Stale detection** (satır 1301): `t.symbol not in live_symbols` → Symbol hâlâ var mı kontrolü. Ek olarak hedge mode'da `(symbol, positionSide)` eşleşmesi de kontrol edilir:
   ```python
   stale = []
   for t in self.state.active_trades:
       key = (t.symbol, t.position_side) if t.position_side else (t.symbol, "")
       # One-way mode: symbol yoksa stale
       # Hedge mode: (symbol, positionSide) yoksa stale
       if self.config.hedge_mode:
           if key not in live_pos_map and (t.symbol, "BOTH") not in live_pos_map:
               stale.append(t)
       else:
           if t.symbol not in live_symbols:
               stale.append(t)
   ```

2. **pos_data lookup** (satır 1319): `live_pos_map.get(trade.symbol)` → `live_pos_map.get((trade.symbol, trade.position_side or ""))` — her trade kendi positionSide'ındaki pozisyonu okur.

3. **Orphan adoption** (satır 1432): `trade_symbols` set'i `(symbol, positionSide)` tuple set olur → her iki yönü ayrı ayrı track eder.

---

## Module 1: Fix `_execute_hedge_reduce` — SL/TP Sync

### Problem
Reduce sonrası `trade.quantity` güncelleniyor ama SL/TP order'ları eski miktarla exchange'de kalıyor.

### Solution
Reduce başarılı olduktan sonra `_replace_orders_for_trade` çağır:

```python
async def _execute_hedge_reduce(self, hs):
    # ... mevcut reduce logic (market order ile partial close) ...

    if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
        fill_qty = float(order.get("executedQty", reduce_qty))
        trade.quantity -= fill_qty
        self.save_state()

        # NEW: SL/TP order'larını yeni quantity'ye göre güncelle
        new_qty = self._trading_client.round_quantity(trade.quantity, info)
        if new_qty > 0:
            sl_side = "SELL" if trade.direction == "LONG" else "BUY"
            pos_side = trade.position_side or None
            await self._replace_orders_for_trade(
                trade, new_qty, sl_side, pos_side, info, time.time()
            )
```

### `_execute_hedge_reduce_all` da aynı fix'i alır
`_execute_hedge_reduce_all` (satır 2072) aynı SL/TP-stale-orders sorunu var. Her pozisyon reduce edildikten sonra `_replace_orders_for_trade` çağrılır:

```python
async def _execute_hedge_reduce_all(self, hs):
    for trade in self.state.active_trades:
        if trade.status != "open":
            continue
        # ... mevcut reduce logic ...
        if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
            fill_qty = float(order.get("executedQty", reduce_qty))
            trade.quantity -= fill_qty
            # NEW: Her trade için SL/TP güncelle
            new_qty = self._trading_client.round_quantity(trade.quantity, info)
            if new_qty > 0:
                sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                pos_side = trade.position_side or None
                await self._replace_orders_for_trade(
                    trade, new_qty, sl_side, pos_side, info, time.time()
                )
    self.save_state()
```

### Edge Cases
- `new_qty == 0` → Pozisyon tamamen kapanmış, SL/TP yerleştirme yok, trade.status = "closed"
- `new_qty * price < min_notional` → SL/TP yerleştirilemez, trade'i kapat
- **Concurrency:** `_replace_orders_for_trade` çağrıldığında `_sl_last_placed` / `_tp_last_placed` timestamp güncellenir. Bu, verify loop'un 60s cooldown'unu tetikler ve duplicate placement önlenir. Ancak trailing-profit path ve timeframe re-analysis path cooldown kontrolü yapmaz — bu nedenle per-symbol `asyncio.Lock` eklenir (Module 6)

### Dependency
**Module 2 bu module'den önce deploy edilmeli.** Çünkü `_replace_orders_for_trade` mevcut haliyle `cancel_all_symbol_orders` çağırır ve hedge mode'da karşı tarafın order'larını siler.

---

## Module 2: Hedge-Aware Order Cancellation

### Problem
`cancel_all_symbol_orders` tüm symbol order'larını siler. Hedge mode'da LONG pozisyonun SL'ini yenilerken SHORT pozisyonun SL'ini de siliyor.

### Solution
`binance_trading.py`'ye `cancel_orders_for_position_side` methodu ekle:

```python
async def cancel_orders_for_position_side(
    self, symbol: str, position_side: str
) -> int:
    """Cancel only orders matching a specific positionSide."""
```

**Logic:**
1. `GET /fapi/v1/openOrders?symbol=X` ile tüm açık order'ları çek
2. `positionSide` field'ına göre filtrele
3. Sadece eşleşenleri iptal et
4. Algo order'lar için aynı filtreleme: `GET /fapi/v1/openAlgoOrders?symbol=X` → `positionSide` filtrele

**Not:** Algo order list endpoint'i `positionSide`'ı response'ta döner ama query parametresi olarak kabul etmez. Filtreleme client-side yapılır (tüm algo order'ları çek, kod içinde `positionSide` eşleşmeyenleri atla).

**Entegrasyon:**
`_replace_orders_for_trade` içinde **iki cancel çağrısı da** güncellenir:

```python
# Satır 1724-1734 — stored ID cancel + bulk cancel
# Eski:
await self._trading_client.cancel_all_symbol_orders(trade.symbol)

# Yeni:
if pos_side:
    await self._trading_client.cancel_orders_for_position_side(trade.symbol, pos_side)
else:
    await self._trading_client.cancel_all_symbol_orders(trade.symbol)
```

Hem per-ID cancel (satır 1724) hem de bulk fallback (satır 1732) değişir. One-way mode'da mevcut davranış korunur.

---

## Module 3: Real Hedge Execution (`_execute_hedge_open`)

### Problem
HedgeAgent `action == "hedge"` sinyali ürettiğinde hiçbir şey olmuyor.

### Solution
Yeni method: `_execute_hedge_open`

```python
async def _execute_hedge_open(self, hs: HedgeSignal):
    """Open a counter-position to hedge an existing trade."""
```

**Logic:**
1. Ana trade'i bul (`hs.symbol`, status=open)
2. Hedge quantity = ana trade quantity × `hs.suggested_size_pct / 100`
3. Karşı yönde market order aç (hedge_mode'da `positionSide` ile)
4. Yeni `ActiveTrade` oluştur:
   - `setup_type = "hedge_defense"`
   - `direction` = hs.direction (ana trade'in tersi)
   - `position_side` = hs.direction
   - SL = entry ± %3 (hedge'in kendi koruması)
   - TP = entry ± %2 (kısa vadeli kâr hedefi)
   - `_hedge_parent_id` = ana trade'in `trade_id`'si (yeni field)
5. SL/TP order'larını yerleştir

**Yeni ActiveTrade field'ları:**
```python
_hedge_parent_id: str = ""    # Bu bir hedge ise, ana trade'in ID'si
_is_hedge: bool = False       # Hedge pozisyon flag'i
```

### Hedge Mode Gereksinimi
- `self.config.hedge_mode` ve `self.config.market_type == "futures"` **zorunlu**
- Aksi halde hedge açılamaz, sadece reduce uygulanır (mevcut davranış)

### Çakışma Önleme
- Aynı symbol+direction'da zaten hedge varsa yeni hedge açılmaz
- `_hedge_loop` içinde duplicate kontrolü: `any(t._is_hedge and t.symbol == hs.symbol and t.direction == hs.direction for t in active_trades)`

### Race Condition: Orphan Adoption vs Hedge Open
**Problem:** `_execute_hedge_open` market order açıp fill aldıktan sonra, `ActiveTrade` oluşturmadan önce `_verify_sl_tp_loop` çalışırsa, yeni pozisyonu "orphan" olarak adopt eder → aynı pozisyon için 2 trade objesi oluşur.

**Çözüm: Sentinel pattern.** Market order açmadan ÖNCE `active_trades`'e bir "pending_hedge" sentinel ekle:

```python
async def _execute_hedge_open(self, hs):
    # 1. Sentinel ekle — orphan adoption bunu atlayacak
    sentinel = ActiveTrade(
        trade_id=f"HEDGE_PENDING_{hs.symbol}_{int(time.time())}",
        symbol=hs.symbol,
        direction=hs.direction,
        position_side=hs.direction,
        entry_price=0,
        stop_loss=0, take_profit_1=0, take_profit_2=0, take_profit_3=0,
        position_size_usdt=0,
        setup_type="hedge_defense",
        confidence=0, score=0, entry_time=time.time(),
        status="pending_hedge",  # Özel status — verify loop atlar
        quantity=0,
        _is_hedge=True,
        _hedge_parent_id=parent_trade.trade_id,
    )
    self.state.active_trades.append(sentinel)
    self.save_state()

    # 2. Market order aç
    order = await self._trading_client.create_market_order(...)

    # 3. Sentinel'i gerçek trade'e dönüştür
    sentinel.entry_price = fill_price
    sentinel.quantity = fill_qty
    sentinel.status = "open"
    sentinel.order_id = order.get("orderId", 0)
    # ... SL/TP hesapla ve yerleştir ...
```

Orphan adoption'da bu sentinel'i atlama:
```python
# Satır 1432 (orphan adoption) — pending_hedge status'ü atla
trade_symbols = {
    (t.symbol, t.position_side or "")
    for t in self.state.active_trades
    if t.status in ("open", "pending_hedge")
}
```

### SL/TP Ratio Açıklaması
Hedge SL %3, TP %2 — risk/reward negatif görünür ama bu bilinçli bir seçim. Hedge'in amacı kâr etmek değil, ana pozisyonu korumak. Hedge kaybetse bile ana pozisyonun korunması net pozitif sonuç verir. TP düşük tutulur çünkü hedge kısa ömürlüdür — koruma sağladıktan sonra hızla kapanmalıdır.

---

## Module 4: Hedge Lifecycle Management

### Problem
Hedge pozisyonu açıldıktan sonra ne olacağı tanımsız.

### Solution
`_verify_sl_tp_loop` ve `_hedge_loop` içinde lifecycle kuralları:

### Rule 1: Ana Pozisyon Kapandığında Hedge Kapansın
Module 0'daki yeni stale detection ile çalışır. Stale detection artık `(symbol, positionSide)` bazlı olduğu için, ana LONG pozisyon kapandığında (SL hit veya likidasyon) hedge SHORT hâlâ exchange'de kalsa bile ana trade stale olarak tespit edilir:

```python
# Stale trade'ler tespit edildikten sonra:
for trade in stale:
    self.state.active_trades.remove(trade)
    # Bu ana trade kapandıysa, hedge child'larını da kapat
    if not trade._is_hedge:
        hedge_children = [
            t for t in self.state.active_trades
            if t._hedge_parent_id == trade.trade_id and t.status == "open"
        ]
        for child in hedge_children:
            await self._close_trade_market(child)
```

### Rule 2: Hedge Kendi SL/TP'sine Ulaşırsa Bağımsız Kapansın
Mevcut `_verify_sl_tp_loop` SL/TP doğrulaması hedge trade'lere de uygulanır (aynı akış). Fark yok — hedge trade de `ActiveTrade` olduğu için verify loop otomatik handle eder.

### Rule 2b: Hedge Likidasyon Tespiti
Hedge pozisyonu exchange tarafından likidasyona uğrarsa, `position_amt == 0` olur ama `ActiveTrade` `status="open"` kalır. Module 0'daki stale detection bunu yakalar: `(symbol, positionSide)` key artık `live_pos_map`'te yoktur → trade stale olarak kaldırılır ve alert gönderilir:

```python
if trade._is_hedge and trade in stale:
    await send_alert(
        f"⚠️ <b>HEDGE CLOSED: {trade.symbol}</b>\n"
        f"Hedge position no longer exists on exchange (SL/TP hit or liquidated)"
    )
```

### Rule 3: Hedge Cooldown
Aynı symbol için ardışık hedge açılmaması:
- Son hedge açılışından sonra **5 dakika** bekleme süresi
- `_last_hedge_time: dict[str, float]` → symbol bazlı cooldown tracking

### Rule 4: Maks Hedge Limiti
- Aynı anda en fazla **3 hedge pozisyon** açık olabilir (toplam)
- Konfigürasyon: `max_hedge_positions: int = 3`

---

## Module 5: `_hedge_loop` Güncelleme

Mevcut loop'a eklenen execution path'ler:

```python
async def _hedge_loop(self):
    while self.state.is_running:
        # ... mevcut guard checks ...

        hedge_signals = await self._hedge_agent.analyze_positions(...)

        for hs in hedge_signals:
            if hs.urgency == "high":
                await send_alert(...)

                if hs.action == "hedge" and hs.suggested_size_pct > 0:
                    # NEW: Gerçek hedge pozisyonu aç
                    await self._execute_hedge_open(hs)
                elif hs.action == "reduce" and hs.suggested_size_pct > 0:
                    await self._execute_hedge_reduce(hs)
                elif hs.action == "reduce_all":
                    await self._execute_hedge_reduce_all(hs)

        await asyncio.sleep(5)
```

---

## Module 6: Per-Symbol Concurrency Lock

### Problem
3 async task (`_scan_loop`, `_verify_sl_tp_loop`, `_hedge_loop`) aynı anda aynı symbol'ün order'larına dokunabilir. Özellikle:
- Trailing-profit path ve timeframe re-analysis path, `_ORDER_COOLDOWN` kontrolü yapmadan `_replace_orders_for_trade` çağırır
- `_execute_hedge_reduce` ile `_verify_sl_tp_loop` aynı anda aynı trade'in order'larını güncelleyebilir

### Solution
Per-symbol `asyncio.Lock`:

```python
# __init__ veya start içinde:
self._symbol_locks: dict[str, asyncio.Lock] = {}

def _get_symbol_lock(self, symbol: str) -> asyncio.Lock:
    if symbol not in self._symbol_locks:
        self._symbol_locks[symbol] = asyncio.Lock()
    return self._symbol_locks[symbol]
```

Lock kullanılan yerler:
1. `_replace_orders_for_trade` → method başında `async with self._get_symbol_lock(trade.symbol):`
2. `_execute_hedge_reduce` → market order + SL/TP update bloğunda
3. `_execute_hedge_open` → market order + trade creation bloğunda

Bu lock'lar **symbol bazlı** — farklı symbol'lerin order'ları birbirini bloklamaz. Aynı symbol'de eş zamanlı order işlemi yapılmaz.

---

## HedgeAgent İyileştirmeleri

Mevcut `hedge_agent.py` sinyal üretimi büyük ölçüde doğru. Küçük değişiklikler:

1. **Funding rate arbitrage sinyalleri kaldırılır** (scope dışı — arbitraj pasif)
2. **Hedge sinyal duplicate kontrolü:** Zaten açık hedge varsa yeni "hedge" sinyali üretme
3. **`active_hedges` parametresi eklenir:** `analyze_positions` metoduna mevcut hedge pozisyonları da gönderilir

```python
async def analyze_positions(
    self,
    active_trades: list,
    wallet_cache: dict | None,
    funding_rates: dict,
    active_hedges: list | None = None,  # NEW
) -> list[HedgeSignal]:
```

---

## Order Çakışma Matrisi

| Senaryo | Risk | Çözüm |
|---------|------|-------|
| Reduce sırasında verify loop SL/TP kontrol ediyor | Düşük → Yok | Per-symbol asyncio.Lock (Module 6) çakışmayı önler |
| LONG hedge ve SHORT ana aynı symbol | Yüksek → Yok | `cancel_orders_for_position_side` (Module 2) + `live_pos_map` fix (Module 0) |
| Hedge açılırken ana pozisyon kapanıyor | Orta → Düşük | Sentinel pattern (Module 3) + lifecycle rule 1 otomatik temizler |
| Orphan adoption hedge pozisyonu adopt ediyor | Yüksek → Yok | Sentinel `pending_hedge` status (Module 3) — adoption atlar |
| Ana pozisyon trailing SL güncellerken hedge'in SL'ini de değiştiriyor | Yok | Trailing sadece `trade` objesinin `stop_loss`'unu değiştirir. Hedge ayrı `ActiveTrade` objesi |
| Hem reduce hem hedge sinyali aynı anda | Düşük | `_hedge_loop` sıralı çalışır, paralel execution yok |
| Trailing-profit + reduce aynı anda aynı symbol | Orta → Yok | Per-symbol asyncio.Lock (Module 6) |
| Hedge pozisyonu exchange'de likidasyon | Orta → Düşük | Stale detection (Module 0) `(symbol, positionSide)` bazlı yakalayıp temizler |
| Ana pozisyon tek tarafı kapanıyor, diğer taraf hâlâ exchange'de | Yüksek → Yok | `live_pos_map` artık `(symbol, positionSide)` keyli (Module 0), tek taraf silinebilir |

---

## Yeni Config Parametreleri

`BotConfig`'e eklenenler:

```python
max_hedge_positions: int = 3          # Maks eşzamanlı hedge pozisyon sayısı
hedge_sl_pct: float = 3.0             # Hedge pozisyonun SL'i (entry'den ±%)
hedge_tp_pct: float = 2.0             # Hedge pozisyonun TP'si (entry'den ±%)
hedge_cooldown_seconds: int = 300     # Aynı symbol için hedge arası bekleme (5dk)
```

---

## Değişecek Dosyalar

| Dosya | Değişiklik |
|-------|-----------|
| `ai-engine/src/services/ew_smc_bot.py` | Module 0, 1, 3-6: live_pos_map fix, reduce fix, hedge open, lifecycle, loop update, config, concurrency lock |
| `ai-engine/src/services/binance_trading.py` | Module 2: `cancel_orders_for_position_side` method |
| `ai-engine/src/agents/hedge_agent.py` | Arbitraj sinyalleri kaldır, active_hedges parametresi ekle |

---

## Test Stratejisi

1. **Paper mode:** Hedge sinyalleri üretilir, log'lanır ama execute edilmez (mevcut guard: `config.mode != BotMode.LIVE`)
2. **Manuel test:** Testnet'te hedge_mode=true ile:
   - LONG pozisyon aç → funding rate yüksek simüle et → hedge SHORT açılmalı
   - Reduce sonrası SL/TP order quantity'si doğru olmalı
   - Ana pozisyon kapandığında hedge de kapanmalı
3. **Çakışma testi:** Aynı symbol'de LONG+SHORT varken order cancel doğru çalışmalı
