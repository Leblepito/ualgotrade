# Railway Deployment Rehberi

## Ön Koşullar

- Railway hesabı (railway.app)
- GitHub repo'su (bu workspace push edilmiş)
- Binance API key (paper trading için read-only yeterli)

---

## Adım 1: Railway'de Yeni Proje

1. railway.app → New Project → Deploy from GitHub repo
2. Repo'yu seç: `ualgotrade` (veya repo adın ne ise)
3. Railway otomatik Dockerfile'ı algılar ve build başlar

## Adım 2: PostgreSQL Ekle

1. Proje içinde + New → Database → PostgreSQL
2. Railway otomatik `DATABASE_URL` env var oluşturur
3. Bot service'e bağla: Variables → Shared Variables

## Adım 3: Environment Variables

Railway dashboard → Variables sekmesi:

```
BINANCE_API_KEY=xxx
BINANCE_API_SECRET=xxx
TRADING_MODE=paper
BOT_SYMBOLS=BTC/USDT,ETH/USDT
BOT_TIMEFRAME=1h
ANALYSIS_INTERVAL=900
CORS_ORIGINS=https://u2algo.com,http://localhost:3000
API_SECRET_KEY=rastgele-uzun-string-üret
LOG_LEVEL=INFO
```

NOT: `DATABASE_URL` ve `PORT` Railway otomatik sağlar, ekleme.

## Adım 4: Deploy ve Doğrulama

Build tamamlanınca Railway otomatik domain verir:
```
https://u2algo-bot-production-xxxx.up.railway.app
```

Test:
```bash
# Health check
curl https://YOUR-DOMAIN.up.railway.app/health

# API docs
# Browser'da aç: https://YOUR-DOMAIN.up.railway.app/docs

# Sinyal kontrol
curl https://YOUR-DOMAIN.up.railway.app/api/v1/bot/status
```

## Adım 5: Custom Domain (Opsiyonel)

1. Settings → Domains → Custom Domain
2. `bot.u2algo.com` gibi subdomain ekle
3. DNS'e CNAME kaydı ekle

## Adım 6: Migration Çalıştır

Railway shell'den:
```bash
alembic upgrade head
```

Veya ilk deploy'da otomatik: `api/app.py` lifespan'daki `init_db()` tabloları oluşturur.

---

## Monitoring

```bash
# Railway logs
railway logs --follow

# API üzerinden
curl https://YOUR-DOMAIN.up.railway.app/api/v1/bot/status
curl https://YOUR-DOMAIN.up.railway.app/api/v1/performance
```

## Sorun Giderme

| Sorun | Çözüm |
|---|---|
| Health check fail | `PORT` env var doğru mu kontrol et (Railway otomatik verir) |
| Bot başlamıyor | `BINANCE_API_KEY` var mı, config.yaml doğru mu |
| DB bağlantı hatası | PostgreSQL service bağlı mı, `DATABASE_URL` shared mı |
| CORS hatası | `CORS_ORIGINS`'e frontend URL'i ekle |
