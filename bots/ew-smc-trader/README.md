# U2Algo EW-SMC Trading Bot

Elliott Wave + Smart Money Concepts trading bot. Railway'de çalışır, FastAPI REST API + WebSocket ile frontend'e servis eder.

## Mimari

```
run.py → FastAPI (api/) → Bot Loop (background task)
                        → REST API endpoints
                        → WebSocket (real-time signals)
                        → PostgreSQL (db/)
```

## Hızlı Başlangıç (Local)

```bash
# 1. Bağımlılıklar
pip install -r requirements.txt

# 2. Environment
cp .env.example .env
# .env'i düzenle (BINANCE_API_KEY vb.)

# 3. Çalıştır
python run.py

# 4. Test
curl http://localhost:8080/health
# veya tarayıcıda: http://localhost:8080/docs
```

## Railway Deploy

Bkz: [docs/RAILWAY_DEPLOY.md](docs/RAILWAY_DEPLOY.md)

## Database

`DATABASE_PRIVATE_URL` tercih edilir (Railway internal networking, egress ücretsiz). Yoksa `DATABASE_URL` kullanılır.

## API Endpoints

| Endpoint | Açıklama |
|---|---|
| `GET /health` | Sistem sağlığı |
| `GET /api/v1/signals` | Son sinyaller |
| `GET /api/v1/trades` | Açık pozisyonlar |
| `GET /api/v1/performance` | Performans özeti |
| `GET /api/v1/bot/status` | Bot durumu |
| `WS /ws/signals` | Real-time sinyal stream |
| `WS /ws/trades` | Real-time trade update |

Tam liste: `/docs` (Swagger UI)

## Klasör Yapısı

```
├── api/              ← FastAPI app + routes + WebSocket
├── analysis/         ← Elliott Wave + SMC analiz motorları
├── trading/          ← Paper trader + risk manager + position
├── core/             ← Exchange manager + data manager + logger
├── db/               ← SQLAlchemy models + migrations
├── config/           ← YAML konfigürasyon
├── utils/            ← İndikatörler + yardımcı fonksiyonlar
├── tests/            ← Pytest test dosyaları
├── docs/             ← Dokümantasyon + frontend templates
├── run.py            ← Entry point (Railway CMD)
├── main.py           ← TradingBot class (orijinal CLI)
├── Dockerfile        ← Railway build
└── railway.toml      ← Railway config
```
