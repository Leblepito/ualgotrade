# u2Algo Gelistirme Plani — Zip Dosyalari Entegrasyon Workflow'u
**Tarih:** 2026-04-15
**Mimar:** Cowork (Dispatch)
**Muhendis:** Claude Code (Terminal)

---

## KAYNAK ENVANTERI

### Zip 1: Claurst (Claude Code Spec — 990KB, 14 dosya)
Claude Code'un ic mimarisinin tam dokumantasyonu.

| Dosya | u2Algo'ya Etkisi | Oncelik |
|-------|-----------------|---------|
| `03_tools.md` — Tool framework | API route pattern'leri, error handling, permission modeli | YUKSEK |
| `06_services_context_state.md` — Services | Session state yonetimi, rate limiting, compact | YUKSEK |
| `11_special_systems.md` — Memory/Skills | `.claude/memory/` ve skill sistemi best practices | YUKSEK |
| `01_core_entry_query.md` — Query loop | Token budget, auto-compact, cost tracking | ORTA |
| `07_hooks.md` — React hooks | Custom hook desenleri (104 hook ornegi) | ORTA |
| `13_rust_codebase.md` — Rust crates | Multi-provider API client, streaming, retry | DUSUK |

### Zip 2: Superpowers (285KB, 14 skill)
Yazilim gelistirme workflow framework'u.

| Skill | u2Algo'ya Etkisi | Oncelik |
|-------|-----------------|---------|
| `brainstorming/` | Her yeni feature oncesi zorunlu tasarim sureci | YUKSEK |
| `writing-plans/` | Feature'lari 2-5 dk'lik gorevlere bolme | YUKSEK |
| `subagent-driven-development/` | Paralel agent'larla kaliteli kod yazimi | YUKSEK |
| `test-driven-development/` | TDD ile guvenceli gelistirme | YUKSEK |
| `verification-before-completion/` | "Done" demeden once kanitla | YUKSEK |
| `systematic-debugging/` | Bug fix icin sistematik yaklasim | ORTA |
| `code-reviewer.md` (agent) | Otomatik code review | ORTA |
| `using-git-worktrees/` | Izole feature branch'leri | ORTA |
| `finishing-a-development-branch/` | Merge/PR sureci | DUSUK |

### Zip 3: System Prompts Leaks (1.7MB, 30+ dosya)
Anthropic, OpenAI, Google, xAI, Perplexity system prompt'lari.

| Dosya | u2Algo'ya Etkisi | Oncelik |
|-------|-----------------|---------|
| `Anthropic/` — Claude prompt teknikleri | CLAUDE.md iyilestirme, skill description optimization | YUKSEK |
| `OpenAI/gpt-5*.md` — GPT-5 prompt patterns | AI chat endpoint'i icin prompt engineering | ORTA |
| `OpenAI/tool-python.md` — Tool kullanim desenleri | AI Engine tool integration | ORTA |
| `Misc/Warp-2.0-agent.md` — Terminal agent | Bot command interface iyilestirme | DUSUK |

### Zip 4: Codex Plugin (113KB)
OpenAI Codex'in Claude Code plugin'i — adversarial review, rescue agent, hooks.

| Dosya | u2Algo'ya Etkisi | Oncelik |
|-------|-----------------|---------|
| `prompts/adversarial-review.md` | Tasarim ve kod kalitesi sorgulama | YUKSEK |
| `hooks/hooks.json` | Pre/post tool hooks — otomatik lint, test | YUKSEK |
| `prompts/stop-review-gate.md` | Commit oncesi otomatik kalite kapisi | ORTA |
| `skills/gpt-5-4-prompting/` | Multi-model prompt desenleri | ORTA |
| `agents/codex-rescue.md` | Hata durumunda otomatik kurtarma | DUSUK |

### Zip 5: Superagent MCP v2 (21KB, 1 dosya)
4 repo'nun sentezi — tek MCP server.

| Dosya | u2Algo'ya Etkisi | Oncelik |
|-------|-----------------|---------|
| `server.py` — Multi-provider MCP | AI chat'e multi-provider destek (Claude+GPT+Gemini) | YUKSEK |
| Workflow tools | brainstorm→plan→review pipeline'i | ORTA |
| Memory tools | Session arasi bellek | ORTA |
| Prompt pattern kutuphanesi | 13 hazir prompt deseni | DUSUK |

---

## UYGULAMA SIRASI (5 FAZ)

### FAZ 1: ALTYAPI (Hafta 1)
**Amac:** Gelistirme kalitesini artiran altyapiyi kur.
**Zip kaynaklari:** Superpowers + Codex Plugin + Claurst

```
Adim 1.1: Superpowers skill'lerini u2Algo'ya kopyala
  Kaynak: superpowers-main/skills/*
  Hedef:  u2Algo/.claude/skills/
  Kopyalanacaklar:
    - brainstorming/SKILL.md
    - writing-plans/SKILL.md
    - subagent-driven-development/SKILL.md + prompt'lari
    - test-driven-development/SKILL.md
    - verification-before-completion/SKILL.md
    - systematic-debugging/SKILL.md + referanslari
    - using-git-worktrees/SKILL.md
  
Adim 1.2: Codex hooks sistemini .claude/settings.json'a entegre et
  Kaynak: codex-plugin-cc-main/plugins/codex/hooks/hooks.json
  Hedef:  u2Algo/.claude/settings.json (hooks bolumu)
  Eklenecekler:
    - PostToolUse: lint calistir (eslint)
    - PostToolUse: type check (tsc --noEmit)
    - Stop: build + test dogrulama (verification gate)

Adim 1.3: CLAUDE.md'yi Claurst spec pattern'leriyle guncelle
  Kaynak: claude-code-patterns.md (zaten yazildi)
  Hedef:  u2Algo/CLAUDE.md
  Eklenecekler:
    - Superpowers workflow referansi
    - Hata siniflandirma tablosu (gecici/kalici)
    - Retry pattern dokumantasyonu
    - Memory sistemi kullanim kilavuzu
```

### FAZ 2: AI ALTYAPISI (Hafta 1-2)
**Amac:** AI Engine'i guclendir — multi-provider, daha iyi prompt'lar.
**Zip kaynaklari:** Superagent MCP + System Prompts + Claurst

```
Adim 2.1: Superagent MCP server'i u2Algo'ya entegre et
  Kaynak: superagent_mcp_v2/output/server.py
  Hedef:  u2Algo/ai-engine/ icine MCP endpoint ekle
  Yapilacaklar:
    - Multi-provider routing (Claude + GPT + Gemini)
    - Prompt pattern kutuphanesi endpoint'i
    - Memory (session arasi bellek) endpoint'i
    - u2Algo AI chat'e multi-model destek

Adim 2.2: AI Engine prompt'larini system prompt leak'lerden optimize et
  Kaynak: system_prompts_leaks-main/Anthropic/ + OpenAI/
  Hedef:  u2Algo/ai-engine/src/prompts/ veya config
  Yapilacaklar:
    - Trading sinyal prompt'larini iyilestir
    - Backtest analiz prompt'larini iyilestir
    - Bot strateji olusturma prompt'larini iyilestir
    - "Yap Score" (verbosity control) pattern'ini uygula

Adim 2.3: Claurst error handling pattern'lerini AI Engine'e uygula
  Kaynak: claude-code-patterns.md (hata yonetimi bolumu)
  Hedef:  u2Algo/ai-engine/src/
  Yapilacaklar:
    - Structured error response formati
    - Exponential backoff retry
    - Rate limit handling
    - Graceful degradation (API down olunca cache'den cevap)
```

### FAZ 3: FRONTEND POLISH (Hafta 2-3)
**Amac:** "AI yapimi" hissini ortadan kaldir.
**Zip kaynaklari:** Claurst (hooks/components) + Rakip Analiz

```
Adim 3.1: Rakip analizden absorbe edilecek ozellikler
  Kaynak: Rakip analiz raporu (3Commas, Cryptohopper, Pionex, Coinalyze)
  Hedef:  u2Algo/frontend/
  Yapilacaklar (oncelik sirasina gore):
    a) Market Overview tablosu (3Commas tarzi — coin listesi, fiyat, hacim, degisim)
    b) Open Interest + Funding Rate dashboard (Coinalyze tarzi)
    c) Paper Trading modu (Cryptohopper tarzi — gercek para riski olmadan)
    d) DCA Bot stratejisi (Pionex + Cryptohopper)
    e) Copy Trading marketplace iyilestirmesi

Adim 3.2: Claurst UI hook pattern'lerini uygula
  Kaynak: claurst spec/07_hooks.md
  Hedef:  u2Algo/frontend/hooks/
  Yapilacaklar:
    - useBinanceStream hook'unu iyilestir (reconnect, stale detection)
    - useDebounce, useThrottle pattern'leri
    - useLocalStorage ile kullanici tercihlerini kaydet
    - useIntersectionObserver ile lazy loading

Adim 3.3: Ikon temizligi ve profesyonel UI
  Hedef: Tum frontend sayfalari
  Yapilacaklar:
    - Gereksiz ikonlari kaldir, metin bazli UI
    - Tutarli spacing ve typography
    - Loading skeleton'lari iyilestir
    - Error state'leri kullanici dostu yap
```

### FAZ 4: BOT VE ALGORITMA (Hafta 3-4)
**Amac:** Trading bot'larini rakip seviyesine cikart.
**Zip kaynaklari:** Rakip Analiz + Superagent

```
Adim 4.1: Grid Bot implementasyonu
  Inspirasyon: Pionex Futures Grid
  Hedef: u2Algo/ai-engine/ + frontend/
  Yapilacaklar:
    - Grid bot algoritmasi (buy low, sell high otomatik)
    - Fiyat araliqi belirleme
    - Grid sayisi ve spacing
    - Risk yonetimi (stop loss, take profit per grid)

Adim 4.2: DCA Bot implementasyonu
  Inspirasyon: Cryptohopper DCA + Pionex DCA
  Hedef: u2Algo/ai-engine/ + frontend/
  Yapilacaklar:
    - Zamanlanmis alislar (saatlik/gunluk/haftalik)
    - Fiyat dususunde ekstra alim (deviation DCA)
    - Portfolio rebalance

Adim 4.3: Backtest Engine iyilestirmesi
  Inspirasyon: 3Commas backtest + Claurst query loop
  Hedef: u2Algo/ai-engine/
  Yapilacaklar:
    - Tum timeframe'lerde backtest (1m'den 1M'e)
    - Coklu strateji karsilastirma
    - Detayli performans metrikleri (Sharpe, Sortino, Max Drawdown)
    - Gorsel equity curve
```

### FAZ 5: KALITE VE DOGRULAMA (Surekli)
**Amac:** Her faz sonunda kalite kontrolu.
**Zip kaynaklari:** Superpowers (verification + code review) + Codex (adversarial review)

```
Her feature tamamlandiginda:
  1. verification-before-completion skill'i ile dogrula
  2. Code review agent'i ile incele
  3. Adversarial review ile sorgulanyla (Codex pattern)
  4. Build + test + lint kontrol
  5. Push + deploy + canli test
```

---

## TERMINALE GONDERILECEK GOREV FORMATI

Her gorev su Superpowers akisini izleyecek:

```
GOREV: [feature adi]

ADIM 1 — BRAINSTORM
/brainstorming skill'ini kullan
Proje baglamini oku, sorular sor, tasarim olustur
docs/superpowers/specs/YYYY-MM-DD-feature-design.md kaydet

ADIM 2 — PLAN
/writing-plans skill'ini kullan
Gorevi 2-5 dk'lik alt gorevlere bol
docs/superpowers/plans/YYYY-MM-DD-feature-plan.md kaydet

ADIM 3 — UYGULAMA
/subagent-driven-development skill'ini kullan
Her alt gorev icin:
  - Implementer agent: kodu yaz + test et
  - Spec reviewer agent: dogru sey mi yapildi?
  - Code quality reviewer: iyi yapildi mi?

ADIM 4 — DOGRULAMA
/verification-before-completion skill'ini kullan
Build + test + lint + canli test

ADIM 5 — COMMIT
git add + commit + push
```

---

## ZAMAN CIZELGESI

| Hafta | Faz | Cikti |
|-------|-----|-------|
| 1 | Faz 1 (Altyapi) + Faz 2 basla | Skill'ler kuruldu, hooks aktif, CLAUDE.md guncellendi |
| 1-2 | Faz 2 (AI Altyapisi) | Multi-provider AI, optimize prompt'lar, error handling |
| 2-3 | Faz 3 (Frontend) | Market overview, OI dashboard, paper trading, ikon temizligi |
| 3-4 | Faz 4 (Bot/Algo) | Grid bot, DCA bot, backtest iyilestirme |
| Surekli | Faz 5 (Kalite) | Her feature sonrasi dogrulama dongusu |

---

## BASARI KRITERLERI

- [ ] u2algo.com "AI yapimi" hissi vermez — profesyonel trading platformu gorunumu
- [ ] Tum timeframe'ler calisir (1m'den 1M'e)
- [ ] Grafik gecmisi tam yukler (500+ mum)
- [ ] Backtest hatasiz calisir (120s timeout)
- [ ] En az 1 yeni bot turu (Grid veya DCA) canli
- [ ] Market overview dashboard canli
- [ ] Console'da 0 hata
- [ ] Lighthouse performance skoru > 80
