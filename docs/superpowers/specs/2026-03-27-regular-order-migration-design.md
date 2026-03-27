# Regular Order Migration — SL/TP Algo→Regular Gecisi

**Tarih**: 2026-03-27
**Durum**: Tasarim onaylandi
**Oncelik**: KRITIK — production bot SL/TP gorunurluk sorunu

## Problem

Binance Demo API `/fapi/v1/openAlgoOrders` endpoint'i tutarsiz sonuc donuyor. Bot SL/TP'yi algo order olarak atiyor (`/fapi/v1/algoOrder`) ama verify loop bu order'lari `openAlgoOrders`'ta goremeyince "eksik" saniyor ve cancel+re-place dongusu basliyor.

### Kok Neden
- Futures SL/TP: `/fapi/v1/algoOrder` endpoint ile `algoType: CONDITIONAL` olarak olusturuluyor
- Verify loop: `get_open_algo_orders()` cagrisi tutarsiz sonuc donuyor (demo API limiti)
- Sonuc: Sealed orders bile cancel+re-place dongusu tetiklenebiliyor

### Etki
- SL/TP korumasiz pozisyonlar (orders surekli degisiyor)
- Gereksiz API call'lar (rate limit riski)
- Dashboard'da "Open Orders(0)" gosterimi (kullanici panik)

## Cozum: Regular STOP_MARKET Gecisi

### Yaklasim
Futures SL/TP order'larini algo order'dan regular order'a gecir. Regular order'lar her zaman `/fapi/v1/openOrders`'ta gorunur.

### Neden Algo Degil Regular?
| Kriter | Algo Order | Regular Order |
|--------|-----------|---------------|
| Demo API gorunurluk | Tutarsiz | Her zaman gorunur |
| openOrders endpoint | Ayri endpoint gerekli | Tek endpoint yeterli |
| Trailing stop | Destekler | Desteklemez* |
| Basitlik | 2 endpoint query | 1 endpoint query |

*Bot trailing stop kullanmiyor, lifecycle loop manual olarak yapiyor.

## Degisiklik Plani

### 1. create_stop_loss_order() → Regular STOP_MARKET
**Dosya**: `ai-engine/src/services/binance_trading.py`

Mevcut:
```python
# POST /fapi/v1/algoOrder
params = {
    "symbol": symbol,
    "side": close_side,
    "type": "STOP",
    "algoType": "CONDITIONAL",
    "stopPrice": str(stop_price),
    "quantity": str(quantity),
    ...
}
```

Yeni:
```python
# POST /fapi/v1/order
params = {
    "symbol": symbol,
    "side": close_side,
    "type": "STOP_MARKET",
    "stopPrice": str(stop_price),
    "closePosition": "false",
    "quantity": str(quantity),
    "newOrderRespType": "RESULT",
    "timeInForce": "GTE_GTC",
    ...
}
# positionSide hedge mode'da eklenir
# Response: orderId (algoId yerine)
```

### 2. create_take_profit_order() → Regular TAKE_PROFIT_MARKET
**Dosya**: `ai-engine/src/services/binance_trading.py`

Ayni pattern: `TAKE_PROFIT_MARKET` type, `stopPrice` trigger, `newOrderRespType=RESULT`.

### 3. cancel_order() → Regular Cancel
**Dosya**: `ai-engine/src/services/binance_trading.py`

Mevcut: `DELETE /fapi/v1/algoOrder?algoId=...`
Yeni: `DELETE /fapi/v1/order?orderId=...`

### 4. Verify Loop Sadelestirme
**Dosya**: `ai-engine/src/services/bot/lifecycle.py`

- `get_open_algo_orders()` cagrisi KALDIR
- Sadece `get_open_orders()` kullan — tum SL/TP burada gorunecek
- `_algo_api_available` flag ve fallback logic KALDIR
- `_orders_placed_once == True && sealed` → SL/TP kontrolu SKIP
- `_orders_placed_once == True && !sealed` → sadece log, re-place YASAK

### 5. Reconciliation Guncelleme
**Dosya**: `ai-engine/src/services/reconciliation.py`

- `get_open_algo_orders()` referanslari KALDIR
- Sealed trade'de order eksik → Telegram alert ONLY
- Otomatik re-place YASAK (seal guard zaten engelliyor, explicit hale getir)

### 6. Order Gateway
**Dosya**: `ai-engine/src/services/order_gateway.py`

- `place_sl_order()` ve `place_tp_order()` — `algoId` yerine `orderId` don
- DB'ye `orderId` kaydet (order_seal tablosu string ID kabul ediyor, format-agnostic)

## Geriye Uyumluluk

- Mevcut sealed trades: algo ID formatinda order_id'ler var → dokunulmayacak (immutable)
- Yeni trades: regular orderId alacak
- DB `order_seal` tablosu: string ID → format farki onemli degil
- `classify_orders()`: `orderType` field regular order'larda da mevcut → calismaya devam edecek

## Frontend Etkisi

**Minimum** — frontend zaten regular order response format'ini bekliyor:
- `BotStatusPanel`: `exchange_orders` array'i regular order format'inda gelecek
- `open-orders` API action: backend `get_open_orders()` donecek, ayni format
- `algo-orders` API action: artik gereksiz ama breaking change degil (bos array donecek)

## Risk Azaltma

1. Degisiklik once demo hesapta test edilecek
2. Regular STOP_MARKET Binance'in en stabil order tipi
3. Rollback: `git revert` ile aninda geri alinabilir
4. Seal sistemi korunuyor — yeni orders da seal'lenecek

## Dogrulama Plani

1. Bot baslat → pozisyon acilmasini bekle
2. `/fapi/v1/openOrders`'ta SL/TP gorunmeli (STOP_MARKET + TAKE_PROFIT_MARKET)
3. 10 dakika bekle → AYNI order ID'ler (cancel+re-place dongusu YOK)
4. Ayni coin'de 2. pozisyon acilmamali (scanner filtresi)
5. Dashboard: Open Orders > 0, SEALED badge gorunmeli
6. Kill switch test: %15 drawdown → tum islemler durur
7. Pozisyon kapaninca → seal temizlenir, yeni trade acilabilir

## Invariantlar (IHLAL EDILEMEZ)

1. Her pozisyona TAM 1 SL + max 2 TP
2. Seal sonrasi order degisikligi YASAK (trailing haric)
3. Kill switch DB-backed, process restart'ta kaybolmaz
4. Reconciler sealed order'i yeniden olusturmaz
5. `live_pos_map` key: `(symbol, positionSide)` tuple
