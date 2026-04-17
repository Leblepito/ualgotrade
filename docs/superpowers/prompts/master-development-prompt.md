# u2Algo — Master Development Prompt

> Bu prompt'u Claude Code'a (thinking mode veya plan mode) yapıştır.
> Tüm superpowers skills + parallel team agents otomatik kullanılır.

---

## PROMPT

```
u2Algo projesinde çalış (c:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo).

Bu bir AI-powered crypto trading & education platformu.
Live: u2algo.com | Railway deploy | GitHub auto-deploy on main push

## Proje Bilgisi

Stack:
- Frontend: Next.js 16 + React 19 + TypeScript + Tailwind 4 (frontend/)
- Backend: .NET 9 + C# + PostgreSQL 15 (backend/)
- AI Engine: Python 3.12 + FastAPI (ai-engine/)
- Database: PostgreSQL, 55 migration (database/postgres/)
- CI/CD: GitHub Actions (build+lint+E2E+deploy+security-scan)

Durum:
- 599+ commit, 362 frontend dosya, 182 backend, 123 AI engine
- 258 unit test (76% coverage), 14 E2E Playwright spec
- 0 npm vulnerability, 13/13 bot safety invariant PASS
- Centralized API client (lib/fetcher.ts) — CSRF + 401 retry + typed

## Superpowers Workflow (ZORUNLU)

Her görev bu akışı takip etmeli:
/superpowers:brainstorming → /superpowers:writing-plans → /superpowers:subagent-driven-development

Büyük görevlerde:
/superpowers:dispatching-parallel-agents → parallel team agents

Her implementation'da:
/superpowers:test-driven-development → test first, implement second

Her completion'da:
/superpowers:verification-before-completion → build + test + security check
/superpowers:requesting-code-review → agent review

## Parallel Team Agents

Domain bazlı agent team'ler kullan:

| Agent | Domain | Dosyalar |
|-------|--------|----------|
| trading-core-teammate | Bot, signals, analysis, backtest, indicators | ai-engine/src/services/bot/, frontend/app/bot/ |
| platform-infra-teammate | Auth, payments, admin, settings, i18n | backend/src/, frontend/app/settings/ |
| education-games-teammate | Education, school, games, academy, arena | frontend/app/education/ |
| marketing-social-teammate | Landing, blog, SEO, social, newsletter | frontend/app/page.tsx, components/landing/ |
| code-reviewer | Her step sonrası review | Tüm dosyalar |
| trade-validator | Trading kodu değişikliğinde | ai-engine/src/ |
| bot-debugger | Bot hata ayıklama | ai-engine/src/services/bot/ |
| ui-reviewer | Frontend değişikliklerinde | frontend/ |

## Kritik Kurallar

### Trading Bot Güvenliği (13 İnvariant — ASLA İHLAL ETME)
1. Kill switch DB'de persist — restart'ta kaybolmamalı
2. Reconciler idempotent — mevcut order'ı yeniden oluşturmaz
3. Her pozisyona TAM 1 SL + max 2 TP — duplicate YASAK
4. Hedge mode: (symbol, positionSide) tuple ile key'lenmeli
5. WebSocket kopma: otomatik reconnect + state recovery
6. Exchange API hata: exponential backoff, max 5 retry
7. TP1-TP2 arası pozisyon 0 olursa: graceful handle
8. Order seal: bir kez yerleştirildi mi, tekrar yerleştirilmez
9. live_pos_map key: (symbol, positionSide) tuple
10. Hedge cooldown: 5 dakika (env-configurable HEDGE_COOLDOWN_SECONDS)
11. Max hedge positions <= 3
12. Order seal duplicate prevention
13. Cancel operations positionSide-aware

### Backend Koruması
- Backend/ai-engine mevcut endpoint imzalarını KIRMA
- Yeni endpoint eklemek OK, mevcut değiştirmek DİKKATLİ
- /health endpoint'i EXEMPT (auth middleware bypass)
- DB tablo adı: user_subscription (subscription DEĞİL)

### Design System
- CSS vars: globals.css'te --u2-cyan, --u2-green, --u2-red, --u2-yellow
- Card bg: bg-white/[0.03], border border-white/[0.06]
- Primary: #00f0ff (cyan), Success: #00ff88, Danger: #ff3366
- Corners: rounded-xl, Font: font-display

### i18n
- 6 dil: EN, TR, TH, AR, RU, ZH
- Hook: const { t } = useI18n() — t("key")
- Her yeni string 6 dilde çevrilmeli

### u2coin
- GERÇEK PARA DEĞİL — her yerde "sanal para" / "oyun parası" ifadesi kullan

## Mevcut Bilinen Sorunlar

1. Trade execution: Orchestrator sinyal üretiyor (EXECUTE log) ama
   _execute_approved_signals() trade açmıyor. ualgo_signal tablosuna
   'approved' status yazılmıyor olabilir.

2. Binance demo URL: testnet.binancefuture.com → demo-fapi.binance.com
   push edildi ama Railway AI Engine restart gerekiyor.

3. Log level: Railway'de tüm log'lar severity=error olarak görünüyor.
   Muhtemelen structlog → Railway log mapping sorunu.

4. @anthropic-ai/sdk 0.18 → 0.80 major update bekliyor (riskli).

## Deploy
- Platform: Railway (Vercel DEĞİL)
- Frontend: railway up (auto-deploy on push)
- AI Engine: manual restart gerekebilir
- Env vars: Railway dashboard'dan

## Dosya Referansları

| Dosya | İçerik |
|-------|--------|
| CLAUDE.md | Proje kuralları, design system, invariant'lar |
| CONTRIBUTING.md | Branch naming, commit convention |
| docs/superpowers/plans/2026-03-22-full-platform-roadmap.md | Roadmap (tüm phase'ler DONE) |
| docs/superpowers/reports/2026-03-23-state-of-platform.md | Platform durum raporu |
| docs/superpowers/brainstorms/ | Phase brainstorm dokümanları |
| .claude/skills/ | 5 custom skill (feature-builder, gya, trading-expert, bot-safety, blueprint-executor) |
| .claude/agents/ | 8 custom agent definition |

## Görev Ver

Şimdi [GÖREV AÇIKLAMASI] yap.

/superpowers:brainstorming ile başla, mevcut durumu analiz et,
plan yaz, parallel agents ile implement et.
Her step sonrası build + test + commit.
```

---

## Kullanım Örnekleri

### Örnek 1: Yeni Feature
```
[GÖREV AÇIKLAMASI] = "Marketplace'e provider dashboard ekle.
Provider kendi listing'lerini görsün, eklesin, düzenlesin."
```

### Örnek 2: Bug Fix
```
[GÖREV AÇIKLAMASI] = "Trade execution çalışmıyor — orchestrator
sinyal üretiyor ama _execute_approved_signals trade açmıyor.
Analiz et, root cause bul, fix et."
```

### Örnek 3: Optimization
```
[GÖREV AÇIKLAMASI] = "Frontend bundle size optimize et.
Lazy loading, tree shaking, code splitting uygula."
```

### Örnek 4: Full Sprint
```
[GÖREV AÇIKLAMASI] = "Security hardening sprint:
1. CSP nonce-based migration
2. Rate limiting Redis-backed sliding window
3. API key rotation automation
4. OWASP ZAP scan + fix"
```

---

## Plan Mode Kullanımı

Claude Code'da plan mode'a girmek için:
1. Prompt'u yapıştır
2. /plan komutu ile plan mode'a geç
3. Plan onaylandıktan sonra /superpowers:subagent-driven-development ile execute

## Thinking Mode

Claude Code thinking mode'da:
1. Prompt'u yapıştır
2. "Düşün ve analiz et" de
3. Analiz sonrası plan yaz
4. Plan onaylandıktan sonra implement

---

*Bu prompt u2Algo projesinin tam bağlamını içerir. Her yeni Claude Code oturumunda kullanılabilir.*
