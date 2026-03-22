# u2Algo — AI-Powered Trading & Education Platform

## Project Overview
u2Algo is an AI-powered crypto trading platform where users write prompts to generate strategies, backtest them, and deploy AI trading bots. Includes education hub with interactive math academy, u2coin economy, and prediction arena.

## Architecture
- **Frontend**: Next.js 16 + React 19 + TypeScript + Tailwind 4 (`frontend/`)
- **Backend**: .NET 9 + C# + PostgreSQL 15 (`backend/`)
- **AI Engine**: Python 3.12 + FastAPI (`ai-engine/`) — trading bots, signals, AI strategy generation, education services
- **Database**: PostgreSQL with 46+ migrations (`database/postgres/`)
- **Virtual Office**: Supervisor + TUI + 3D Office (`office/`) — local dev orchestration
- **COWORK Bridge**: Events → ireska.com 3D visualization (enabled by default)

## Virtual Office (IMPORTANT)
The Virtual Office runs as a background daemon via pm2. Check status:
```bash
cd office && npx pm2 status
```
- **Supervisor**: manages agent teams, runs on WebSocket :3334, health at :3335
- **3D Office**: React Three Fiber at http://localhost:3333
- **Master Consultant**: top-level oracle agent (trading + marketing expert)
- **Agent hierarchy**: Master → Supervisor → Team Agents → Sub-agents

If supervisor is not running:
```bash
cd office && npx tsc -p tsconfig.json && npx pm2 start ecosystem.config.cjs
```

## Deploy
- Platform: **Railway** (NOT Vercel)
- Deploy: `cd frontend && railway up` or push to main (GitHub auto-deploy)
- Services: frontend, backend, ai-engine, games, school, postgres

## Key Rules
- NEVER break the running backend/ai-engine — protect production systems
- Use superpowers skills BEFORE and AFTER every task
- All agents must follow blueprint rules (see office/supervisor/blueprints.ts)
- Backend changes allowed but be careful — no breaking changes to existing endpoints
- LLM ürettiği kod ASLA doğrudan exec() ile çalıştırılmaz — sandbox + code_validator
- u2coin GERÇEK PARA DEĞİL — her yerde "sanal para" / "oyun parası" ifadesi kullan

## Trading Domain Expertise (ZORUNLU BİLGİ)

### Teknik İndikatörler
- **RSI**: Overbought >70, oversold <30, Wilder smoothing, divergence patterns
- **Bollinger Bands**: Squeeze detection (bandwidth dar), %B (0=alt, 1=üst), SMA(20) ± 2*stdev
- **Elliott Wave**: 5-dalga impulse + 3-dalga correction, Wave 3 en uzun, Wave 4 Wave 1'i geçmez
- **SMC**: Order blocks, Fair Value Gap (FVG), liquidity sweep, Market Structure Break (MSB)
- **S/R**: Swing high/low detection, dynamic (MA-based), horizontal levels
- **Fibonacci**: Retracement: 23.6%, 38.2%, 50%, 61.8%, 78.6% | Extension: 127.2%, 161.8%, 261.8%
- **ATR**: Volatilite ölçümü, dinamik SL/TP: SL = entry - 1.5*ATR, TP = entry + 2.0*ATR
- **MACD**: EMA(12) - EMA(26), signal = EMA(macd, 9), histogram crossover
- **VWAP**: cumsum(typical_price * volume) / cumsum(volume)

### Risk Yönetimi Formülleri (ASLA İHLAL ETME)
```
Position Size = (Hesap * Risk%) / |Entry - SL|
Max risk/trade = %2    |  Max exposure/asset = %25
Kill switch = %15 drawdown (DB-backed, ASLA in-memory)
TP1 fill (%60) → SL breakeven'a taşı
Max 10 trade/gün  |  Half-Kelly: f = max(0, ((b*p - q) / b) / 2)
```

### Bot Güvenlik İnvariant'ları (KRİTİK — 13 madde)
1. Kill switch DB'de persist edilmeli — process restart'ta kaybolmamalı
2. Reconciler ASLA mevcut order'ı yeniden oluşturmaz (idempotent)
3. Her pozisyona TAM 1 SL + max 2 TP — duplicate YASAK
4. Hedge mode: `(symbol, positionSide)` tuple ile key'lenmeli
5. WebSocket kopma: otomatik reconnect + state recovery
6. Exchange API hata: exponential backoff, max 5 retry
7. TP1-TP2 arası pozisyon 0 olursa: graceful handle
8. Order seal: bir kez yerleştirildi mi, tekrar yerleştirilmez
9. `live_pos_map` key: `(symbol, positionSide)` tuple — sadece symbol YASAK
10. Hedge cooldown: 5 dakika aynı symbol'e hedge YASAK
11. Hedge pozisyon sayısı <= `max_hedge_positions` (default 3)
12. Order seal: bir kez yerleştirilen order tekrar yerleştirilmez
13. Cancel operations `positionSide`-aware olmalı

## Superpowers Blueprint Sistemi

Tüm geliştirme `docs/superpowers/` blueprint'lerine bağlı. Her özellik başlamadan önce ilgili spec+plan okunmalı.

### Blueprint Arama Tablosu
| Çalıştığın Alan | Spec Oku | Plan Takip Et |
|---|---|---|
| Bot trading logic | `specs/defensive-hedge-system-design` | `plans/defensive-hedge-system` |
| Order execution | — | `plans/trade-execution-pipeline` |
| Bot refactoring | `specs/bot-modular-refactor-design` | `plans/bot-modular-refactor` |
| Hedge entegrasyon | `specs/hedge-full-integration-design` | `plans/hedge-full-integration` |
| Security/Auth | `specs/v2-phase1-security-infrastructure-design` | `plans/v2-phase1-security-infrastructure` |
| Testing | `specs/backend-testing-infra-design` | `plans/backend-testing-infra` |
| AI Swarm | `specs/v2-phase3-ai-swarm-v2-design` | `plans/v2-phase3-ai-swarm-v2` |
| Charts | `specs/v2-phase3b-advanced-chart-design` | `plans/v2-phase3b-advanced-chart` |
| UI/UX | `specs/v2-phase2-ui-ux-overhaul-design` | `plans/v2-phase2-ui-ux-overhaul` |
| Marketplace | `specs/v2-phase4-marketplace-subscription-design` | `plans/phase4-pricing-admin-plan` |
| WebSocket | `specs/websocket-realtime-design` | `plans/websocket-realtime` |
| E2E Test | — | `plans/day1-e2e-test-playwright` |
| COWORK Bridge | `specs/cowork-army-bridge-design` | `plans/cowork-army-phase1-infrastructure` |

> **Not**: Tablo kısa isimler kullanır — tam dosya yolları tarih prefix'li (ör. `specs/2026-03-15-defensive-hedge-system-design.md`). Tam index: `.claude/skills/u2algo-feature-builder/references/blueprint-index.md`

### TDD Workflow (Blueprint'lerden)
Her özellik: Write Test → Run (FAIL) → Implement → Run (PASS) → Commit
Commit: küçük, odaklı, conventional format: `feat/fix/refactor(scope): mesaj`

## Trading Güvenlik Kuralları
- Exchange API key/secret ASLA source code'da — Fernet AES-256 encryption at rest
- Sidecar auth: X-Internal-Secret header tüm dahili çağrılarda
- LLM üretilen kod: ASLA `exec()` — sandbox + code_validator zorunlu
- Tüm trading endpoint'lerinde rate limiting (sliding window, Redis-backed)
- Audit log: order placement, position change, kill switch trigger, config değişikliği
- Double Submit Cookie for CSRF, CSP nonce-based (no unsafe-inline)

## Design System (ZORUNLU)
- Card bg: `bg-white/[0.03]`, `bg-white/[0.02]` with `border border-white/[0.06]`
- Primary accent: `text-[#00f0ff]` (cyan)
- Success/bullish: `text-[#00ff88]`, Danger/bearish: `text-[#ff3366]`
- Warning: `text-[#ffaa00]`, Muted: `text-slate-400`, Heading: `text-white font-display`
- Corners: `rounded-xl`, Gradient btn: `bg-gradient-to-r from-[#00f0ff] to-[#0080ff]`

## Auth & Plan Gating
```tsx
const { user, isPro, planCode } = useUser();
// free: 3 strategy/day, 3 backtest/day, 3 predictions/day
// pro: unlimited backtest + paper trade, 20 predictions/day
// premium: live trade bot, unlimited predictions
```

## Dev Commands
```bash
# Frontend dev
cd frontend && npx next dev

# Run tests
cd frontend && npx playwright test          # E2E
cd office && npx vitest run                  # Office tests

# Office management
cd office && npx pm2 status                  # Check supervisor
cd office && npx pm2 logs u2algo-supervisor  # View logs
curl http://localhost:3335/health            # Health check
```

## Domain Structure
| Domain | Pages | Agent |
|--------|-------|-------|
| Trading | /bot, /signals, /analysis, /backtest, /performance, /indicators | trading-core |
| Strategies | /strategies, /strategies/new, /strategies/[id] | trading-core |
| Platform | /admin/*, /settings, /auth, /marketplace, /pricing | platform-infra |
| Education | /education/*, /education/games/*, /education/school | education-games |
| Academy | /education/academy/*, /education/arena/*, /education/wallet | education-games |
| Marketing | /, /blog, /how-it-works, /swarm | marketing-seo |
| UI | All components, layout, design system | frontend-ui |

## Skills
- **u2algo-feature-builder**: Mimari, pattern, scaffold. Her kod yazarken oku.
- **u2algo-gya**: GYA kalite döngüsü. Her faz başında otomatik uygula.
- **u2algo-trading-expert**: Trading domain bilgisi — indikatör formülleri, risk hesaplama, exchange pattern'leri.
- **u2algo-bot-safety**: Bot deploy öncesi güvenlik kontrolü — 15 maddelik pre-deploy checklist.
- **u2algo-blueprint-executor**: Superpowers spec/plan eşleştirme ve TDD ile yürütme.
