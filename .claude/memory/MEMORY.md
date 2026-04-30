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
2. Inter-service URL'ler env var'la: `AI_ENGINE_URL`, `BACKEND_URL` (Railway-specific isRailway pattern kaldırıldı 2026-04-30, AWS migration ongoing)
3. Production deploy: 🚧 Migration in progress, Railway → AWS EC2 + Docker Compose. Plan: `~/.claude/plans/med-ui-tra-railway-to-aws-migration.md`
4. LLM üretilen kod: ASLA `exec()` — sandbox + code_validator
5. Kill switch: DB-backed, asla in-memory
6. Fetch timeout: GET=10s, POST=30s (`AbortSignal.timeout`)
