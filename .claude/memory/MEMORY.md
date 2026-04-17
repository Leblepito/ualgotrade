# u2Algo — Claude Memory Index

> Bu dosya her oturum başında otomatik okunur. Kalıcı bağlam ve yönlendirme sağlar.

## Proje Özeti
AI-powered kripto trading platformu. Kullanıcılar prompt yazarak strateji üretir, backtest eder, bot deploy eder.
- **Deploy:** Railway (frontend + backend + ai-engine + postgres — hepsi Railway)
- **Stack:** Next.js 16 / .NET 9 / Python FastAPI / PostgreSQL 15
- **Son güncelleme:** 2026-04-15

## Memory Dosyaları

| Dosya | İçerik |
|-------|--------|
| [project_status.md](project_status.md) | Railway deploy durumu, bilinen sorunlar, aktif sprint |
| [tech_decisions.md](tech_decisions.md) | Mimari kararlar — proxy pattern, Railway URL, Binance WS |
| [trading_patterns.md](trading_patterns.md) | Trading domain kuralları — sinyal formatları, bot lifecycle, risk formülleri |
| [design_system.md](design_system.md) | UI design system — dark theme, cyan accent, token referansı |

## Aktif Çalışma
- Branch: `claude/vigorous-moser`
- Son tamamlanan: Superpowers pattern entegrasyonu (fetchWithRetry, memory sistemi, settings)
- CI: 5 commit clean — npm audit 0 vuln, Next.js 16.2.3

## Kritik Kurallar (özet)
1. Backend/ai-engine'e doğrudan erişim YOK — her şey `/api/` proxy'den
2. Railway internal URL: `ai-engine.railway.internal:8000`, `backend.railway.internal:8080`
3. Production deploy: `railway up` YASAK — push to main → auto-deploy
4. LLM üretilen kod: ASLA `exec()` — sandbox + code_validator
5. Kill switch: DB-backed, asla in-memory
6. Fetch timeout: GET=10s, POST=30s (`AbortSignal.timeout`)
