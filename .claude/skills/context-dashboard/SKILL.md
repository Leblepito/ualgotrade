---
name: context-dashboard
description: Show token usage, cost estimate, context window saturation, rate limit status, and session health in a single dashboard view
---

# Context Dashboard

Tek komutla session durumunu goster: token kullanimi, maliyet tahmini, context window dolulugu, rate limit, MCP durumu.

## Komutlar

- `/dashboard` veya `/ctx` — Tam dashboard goster

## Dashboard Ciktisi

Asagidaki bilgileri topla ve tablo/gorsel olarak sun:

### 1. Context Window Durumu

```bash
# Konusmadaki mesaj sayisini say (conversation turn count)
# Mevcut modelin context limitini belirle:
# - Opus 4.6 (1M): 1,000,000 token
# - Sonnet 4.6: 200,000 token
# - Haiku 4.5: 200,000 token
```

Progress bar goster:
```
Context: [##########..........] ~50% (~500K/1M tokens)
```

**Tahmin yontemi:** Her user mesaji ~200 token, her assistant mesaji ~800 token, her tool cikti ~1500 token olarak tahmin et. Toplam turn sayisi x ortalama = yaklasik kullanim.

### 2. Session Metrikleri

```
| Metrik | Deger |
|--------|-------|
| Session suresi | 45 dk |
| Turn sayisi | 23 |
| Tool cagri sayisi | 67 |
| Dosya okuma | 34 |
| Dosya yazma | 12 |
| Agent spawn | 5 |
| Compact sayisi | 0 |
```

Tool cagrilerini say: bu session'da kac kez Read, Write, Edit, Bash, Grep, Glob, Agent kullanildi.

### 3. Aktif Kaynaklar

```
MCP Servers: superagent (23 tool), context7, playwright, sequential-thinking
Plugins: superpowers 5.0.5, codex, stripe, frontend-design, u2algo-helper
Skills: 12 active (8 u2algo + 4 claurst)
Memory: 50 files indexed
```

MCP durumunu kontrol et: `.mcp.json` dosyasindaki server'lari listele.
Plugin'leri kontrol et: `~/.claude/plugins/.install-manifests/` dizinindeki manifest'leri say.
Skill'leri kontrol et: `.claude/skills/` altindaki dizinleri say.
Memory'leri kontrol et: memory dizinindeki `.md` dosyalarini say.

### 4. Git Durumu

```bash
git status --short | wc -l    # Degisiklik sayisi
git log --oneline -1           # Son commit
git branch --show-current      # Mevcut branch
```

### 5. Saglik Onerileri

Toplanan verilere gore oneriler sun:
- Context %70+ ise: "Context dolmak uzere. `/compact` veya yeni session one"
- 0 compact + 30+ turn ise: "Uzun session — compact henuz olmadi, dikkatli ol"
- Cok fazla dosya okuma ise: "Ayni dosyalari tekrar okuyor olabilirsin — cache kullan"
- Git dirty files 20+ ise: "Cok fazla unstaged degisiklik — commit onerilir"

## Ornek Cikti

```
=== CONTEXT DASHBOARD ===

Context Window: [################....] ~80% (~800K/1M)
Model: Claude Opus 4.6 (1M context)
Session: 1h 23m | 45 turns | 0 compacts

Tools: Read(89) Edit(23) Bash(34) Grep(45) Glob(12) Agent(7) Write(5)

MCP: superagent(23), context7(2), sequential-thinking(1)
Plugins: 6 active | Skills: 12 | Memory: 50 files

Git: fix/demo-sl-tp-orders | 15 modified | Last: 58be777 "fix(ai-engine)..."

! Context %80 — yakin zamanda compact gerekebilir
```

## Proaktif Kullanim

- Uzun session'larda periyodik olarak `/dashboard` sun
- Compact sonrasi otomatik context durumunu goster
- Rate limit yaklasirsa uyar
