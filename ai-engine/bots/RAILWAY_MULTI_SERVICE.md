# Railway Multi-Service Deploy Rehberi

## Proje Yapısı (GitHub Monorepo)

```
github-repo/
├── frontend/           ← Mevcut (ireska.com)
├── bots/
│   ├── _shared/        ← Ortak modüller
│   ├── ew-smc-trader/  ← Bot #1 — Elliott Wave + SMC
│   ├── hedge-bot/      ← Bot #2 — Hedge stratejileri
│   └── arbitrage-bot/  ← Bot #3 — Arbitraj
├── backend/            ← (varsa)
├── database/           ← (migration'lar)
└── ...
```

---

## Railway Dashboard Ayarları

### Service 1: frontend (MEVCUT)

| Alan | Değer |
|------|-------|
| Root Directory | `/frontend` |
| Builder | Dockerfile |
| Healthcheck Path | `/` |
| Healthcheck Timeout | 60 |
| Restart Policy | ON_FAILURE (5) |
| Domain | `u2algo.com`, `www.u2algo.com` |
| Private Network | `frontend.railway.internal` |

*(Mevcut ayarlar — değiştirme)*

---

### Service 2: ew-smc-trader (YENİ)

Railway Dashboard → + New → Service → GitHub Repo (aynı repo)

| Alan | Değer |
|------|-------|
| **Root Directory** | `/bots/ew-smc-trader` |
| Builder | DOCKERFILE (railway.toml'dan okur) |
| Healthcheck Path | `/health` |
| Healthcheck Timeout | 30 |
| Restart Policy | ON_FAILURE (5) |
| Serverless | ❌ KAPALI (bot 7/24 çalışmalı) |
| Domain (public) | `bot.u2algo.com` veya Railway default |
| Private Network | `ew-smc-trader.railway.internal` |

**Environment Variables:**
```
BINANCE_API_KEY=xxx
BINANCE_API_SECRET=xxx
TRADING_MODE=paper
BOT_SYMBOLS=BTC/USDT,ETH/USDT
BOT_TIMEFRAME=1h
ANALYSIS_INTERVAL=900
CORS_ORIGINS=https://u2algo.com,https://www.u2algo.com,http://localhost:3000
API_SECRET_KEY=rastgele-64-char
LOG_LEVEL=INFO
DATABASE_URL=${{Postgres.DATABASE_URL}}
```

NOT: `DATABASE_URL` → PostgreSQL service'ten referans ver ($ ile).

---

### Service 3: hedge-bot (YENİ — İLERİDE)

| Alan | Değer |
|------|-------|
| **Root Directory** | `/bots/hedge-bot` |
| Builder | DOCKERFILE |
| Healthcheck Path | `/health` |
| Healthcheck Timeout | 30 |
| Restart Policy | ON_FAILURE (5) |
| Serverless | ❌ KAPALI |
| Private Network | `hedge-bot.railway.internal` |

**Environment Variables:** Aynı BINANCE key'ler + `DATABASE_URL`

---

### Service 4: arbitrage-bot (YENİ — İLERİDE)

| Alan | Değer |
|------|-------|
| **Root Directory** | `/bots/arbitrage-bot` |
| Builder | DOCKERFILE |
| Healthcheck Path | `/health` |
| Healthcheck Timeout | 30 |
| Private Network | `arbitrage-bot.railway.internal` |

---

### Service 5: PostgreSQL (PAYLAŞIMLI)

1. + New → Database → PostgreSQL
2. Shared Variables ile tüm service'lere bağla
3. Her bot kendi tablolarını oluşturur (prefix ile)

---

## Frontend → Bot İletişimi

Frontend'den bot API'ye 2 yol var:

**Yol A — Public Domain (basit, önerilen):**
```
u2algo.com → HTTPS → bot.u2algo.com/api/v1/signals
```
CORS ayarları zaten yapıldı.

**Yol B — Railway Internal (güvenli):**
```
frontend.railway.internal → HTTP → ew-smc-trader.railway.internal:8080
```
Frontend backend'i varsa internal network üzerinden proxy yapabilir. Dışarıya açmadan bot'a erişilir.

---

## Adım Adım Deploy Sırası

1. GitHub'a push et (`bots/` klasörünü)
2. Railway → + New Service → aynı repo → Root Directory: `/bots/ew-smc-trader`
3. PostgreSQL ekle (yoksa)
4. Environment variables gir
5. Deploy et → `/health` kontrol et
6. Frontend'e `botApi.ts` ekle
7. Test: `curl https://bot-domain/api/v1/bot/status`
