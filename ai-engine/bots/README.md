# uAlgoTrade — Bots Platform

Trading botlarının Railway üzerinde çalışan merkezi deposu. Her bot kendi alt dizininde bağımsız bir Railway service olarak deploy edilir.

## Aktif Botlar

| Bot | Dizin | Strateji | Durum |
|-----|-------|----------|-------|
| EW+SMC Trader | `ew-smc-trader/` | Elliott Wave + Smart Money Concepts | ✅ Aktif |
| Hedge Bot | `hedge-bot/` | Çapraz piyasa hedge | 🔧 Geliştirme |
| Arbitrage Bot | `arbitrage-bot/` | CEX/DEX fiyat arbitrajı | 📋 Planlama |

## Mimari

```
bots/
├── _shared/                  ← Ortak modüller (exchange, risk, DB)
│   ├── exchange_base.py      ← CCXT wrapper (tüm botlar kullanır)
│   ├── risk_base.py          ← Temel risk yönetimi
│   ├── db_base.py            ← DB bağlantı + base models
│   └── ws_base.py            ← WebSocket broadcast altyapısı
│
├── ew-smc-trader/            ← Railway service: root=/bots/ew-smc-trader
│   ├── Dockerfile
│   ├── railway.toml
│   ├── run.py
│   ├── api/                  ← FastAPI + routes
│   ├── analysis/             ← EW + SMC analiz motorları
│   ├── trading/              ← Paper trader + position
│   ├── core/                 ← Exchange + data manager
│   └── db/                   ← SQLAlchemy models
│
├── hedge-bot/                ← Railway service: root=/bots/hedge-bot
│   ├── Dockerfile
│   ├── railway.toml
│   └── ...
│
└── arbitrage-bot/            ← Railway service: root=/bots/arbitrage-bot
    ├── Dockerfile
    ├── railway.toml
    └── ...
```

## Railway Multi-Service Yapısı

Aynı GitHub repo'dan birden fazla service deploy edilir.
Her service kendi Root Directory'sini kullanır:

```
Railway Projesi
├── frontend        → Root: /frontend          → u2algo.com
├── ew-smc-trader   → Root: /bots/ew-smc-trader → bot.u2algo.com
├── hedge-bot       → Root: /bots/hedge-bot     → hedge.u2algo.com
├── arbitrage-bot   → Root: /bots/arbitrage-bot → arb.u2algo.com
└── PostgreSQL      → Shared database
```

## Yeni Bot Ekleme

1. `bots/` altına yeni klasör oluştur (örn: `grid-bot/`)
2. `Dockerfile` + `railway.toml` + `run.py` kopyala
3. Railway dashboard → + New Service → Deploy from repo
4. Root Directory: `/bots/grid-bot`
5. Environment variables ayarla
6. Deploy

## Ortak Database

Tüm botlar aynı PostgreSQL instance'ı paylaşır.
Her bot kendi tablo prefix'ini kullanır:

- `ew_signals`, `ew_trades` (EW+SMC bot)
- `hedge_positions`, `hedge_pairs` (Hedge bot)
- `arb_opportunities`, `arb_executions` (Arbitrage bot)
