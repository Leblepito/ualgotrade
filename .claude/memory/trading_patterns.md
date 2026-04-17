---
name: trading_patterns
description: Trading domain kuralları — sinyal formatları, bot lifecycle, risk formülleri, 13 güvenlik invariantı
type: reference
---

# U2Algo — Trading Patterns

## Risk Yönetimi Formülleri (ASLA İHLAL ETME)

```
Position Size = (Hesap * Risk%) / |Entry - SL|
Max risk/trade = %2    |  Max exposure/asset = %25
Kill switch = %15 drawdown (DB-backed, ASLA in-memory)
TP1 fill (%60) → SL breakeven'a taşı
Max 10 trade/gün  |  Half-Kelly: f = max(0, ((b*p - q) / b) / 2)
```

## Bot Güvenlik Invariantları (13 madde — ZORUNLU)

1. Kill switch DB'de persist — restart'ta kaybolmamalı
2. Reconciler ASLA mevcut order'i yeniden oluşturmaz (idempotent)
3. Her pozisyona TAM 1 SL + max 2 TP — duplicate YASAK
4. Hedge mode: `(symbol, positionSide)` tuple ile key'lenmeli
5. WebSocket kopma: otomatik reconnect + state recovery
6. Exchange API hata: exponential backoff, max 5 retry
7. TP1-TP2 arası pozisyon 0 olursa: graceful handle
8. Order seal: bir kez yerleştirildiyse tekrar yerleştirilmez
9. `live_pos_map` key: `(symbol, positionSide)` tuple
10. Hedge cooldown: 5dk aynı symbol'e hedge YASAK
11. Hedge pozisyon sayısı <= `max_hedge_positions` (default 3)
12. Cancel operations positionSide-aware olmalı
13. Max risk/trade = %2, max exposure/asset = %25

## Teknik İndikatörler

| İndikatör | Parametre | Sinyal |
|-----------|-----------|--------|
| RSI | Wilder smoothing, period=14 | >70 overbought, <30 oversold |
| Bollinger | SMA(20) ± 2σ | Squeeze = volatility düşük |
| MACD | EMA(12)-EMA(26), signal=EMA(9) | Histogram crossover |
| ATR | period=14 | SL = entry - 1.5×ATR, TP = entry + 2.0×ATR |
| VWAP | cumsum(typical×vol)/cumsum(vol) | Orta vadeli trend |
| Elliott Wave | 5-dalga impulse + 3-dalga correction | Wave 3 en uzun |
| SMC | Order blocks, FVG, liquidity sweep, MSB | Kurumsal para akışı |
| Fibonacci | Ret: 23.6/38.2/50/61.8/78.6 | Ext: 127.2/161.8/261.8 |

## Sinyal Formatı (AI Engine → Frontend)

```typescript
interface TradingSignal {
  symbol: string;           // "BTCUSDT"
  action: "buy" | "sell" | "hold";
  confidence: number;       // 0-1
  entry: number;
  stopLoss: number;
  takeProfits: [number, number]; // [TP1, TP2]
  timeframe: string;        // "1h", "4h", "1d"
  indicators: {
    rsi?: number;
    macd?: { value: number; signal: number; histogram: number };
    ew_wave?: number;
    smc_zone?: string;
  };
  timestamp: string;        // ISO 8601
  agentId: string;          // alpha_scout | technical_analyst | etc.
}
```

## Bot Lifecycle

```
STOPPED → STARTING → RUNNING → STOPPING → STOPPED
                    ↓
              KILL_SWITCH_TRIGGERED
                    ↓
              EMERGENCY_STOPPED
```

## Agent Swarm (8 ajan)

| Ajan | Rol |
|------|-----|
| alpha_scout | Fırsat tespiti |
| technical_analyst | İndikatör analizi |
| risk_sentinel | Risk kontrolü |
| quant_lab | Nicel strateji |
| hedge_agent | Hedge koordinasyonu |
| orchestrator | Karar birleştirme |
| signal_team | Sinyal üretimi |
| base_agent | Temel işlemler |

## Plan Gating

```typescript
// free: 3 strategy/gün, 3 backtest/gün
// pro: unlimited backtest + paper trade
// premium: live trade bot, unlimited strategies
const { isPro, planCode } = useUser();
if (!isPro) return <UpgradeModal planRequired="pro" />;
```
