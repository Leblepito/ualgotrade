# u2Algo Terminal Prompts — 5 Paralel Claude Code Oturumu

## Hizli Baslangic

5 ayri Claude Code terminali ac. Her birine ilgili dosyadaki ``` blogunun ICERIGINI kopyala-yapistir:

| Terminal | Dosya | Calisma Dizini | Sorumluluk |
|----------|-------|----------------|------------|
| 1 | FRONTEND.md | `u2Algo/frontend/` | Next.js 16, React 19, API proxy, UI, i18n, SEO |
| 2 | BACKEND.md | `u2Algo/backend/` | .NET 9, DDD, PostgreSQL, auth, payment, trading API |
| 3 | AI-ENGINE.md | `u2Algo/ai-engine/` | FastAPI, botlar, sinyal, indikatörler, AI strateji |
| 4 | GAMES.md | `u2Algo/games/` | Trading oyunlari, u2coin, leaderboard, Phaser 3 |
| 5 | SCHOOL.md | `u2Algo/school/` | Egitim akademisi, dersler, quiz, Dr. Wave AI tutor |

## Zorunlu 3 Faz Workflow (Her Terminal, Her Gorev)

```text
FAZ 1: BASLANGIC                   FAZ 2: GELISTIRME              FAZ 3: DOGRULAMA
───────────────────                 ──────────────────              ────────────────
1. /u2algo-feature-builder          6. /superpowers:tdd             11. /superpowers:verification
2. /superpowers:brainstorming       7. /superpowers:debugging       12. /superpowers:code-review
3. /superpowers:writing-plans       8. /superpowers:parallel-agents 13. /u2algo-gya
4. /system-prompts-reference *      9. Domain kurallari             14. /superpowers:finishing-branch
5. Git status check                10. Agent team cagir             15. Conventional commit

* Karar matrisine gore: hangi alan → hangi rakip prompt
```

## Iki Temel Kaynak

### 1. Superpowers (obra/superpowers) — v5.0.2

16 skill, her terminalde ZORUNLU kullanim:

| Skill | Faz | Ne Yapar |
|-------|-----|----------|
| brainstorming | 1 | Gereksinim analizi, tasarim |
| writing-plans | 1 | Adim adim plan (3+ adim ise) |
| test-driven-development | 2 | Red → Green → Refactor |
| systematic-debugging | 2 | Kok neden analizi |
| dispatching-parallel-agents | 2 | 2+ bagimsiz isi paralel |
| subagent-driven-development | 2 | Plan execution + review |
| verification-before-completion | 3 | Build/test KANIT topla |
| requesting-code-review | 3 | Code review iste |
| receiving-code-review | 3 | Review feedback isle |
| finishing-a-development-branch | 3 | Commit/PR karari |
| using-git-worktrees | 1 | Izole calisma ortami |
| writing-skills | - | Yeni skill olustur |
| executing-plans | 2 | Plan calistir (ayri session) |

### 2. System Prompts Reference (asgeirtj/system_prompts_leaks)

Lokal: `C:/Users/utkuc/.claude/references/system_prompts_leaks/`

| Platform | Dosyalar | En Faydali |
|----------|----------|------------|
| Anthropic | claude-opus-4.6, claude-code, claude.ai | Agent orchestration, tool calling, memory |
| OpenAI | gpt-5.x, o3, o4-mini, codex, tool-*.md | Code generation, canvas, tool definitions |
| Google | gemini-3.x, jules, guided-learning | Multi-turn reasoning, guided learning |
| xAI | grok-4.x | Real-time data analysis |
| Misc | Notion AI, Warp, Le-Chat, Perplexity | Cositli UI/UX pattern'leri |

## System-Prompts Karar Matrisi (Tum Terminaller)

| Calistigin Alan | Oku | Neden |
|---|---|---|
| AI agent/swarm | Anthropic/claude-opus-4.6.md | Agent orchestration |
| Tool/API tasarimi | OpenAI/tool-*.md | Function calling schema |
| Auth/security | Anthropic/claude-code.md | Permission model |
| AI tutor/chat | Anthropic/claude.ai-human-readable.md | Memory, personalization |
| Code generation | OpenAI/gpt-5.3-codex.md | Sandbox, safety |
| Search UX | Google/gemini-3.1-pro.md | Search integration |
| Canvas/interactive UI | OpenAI/tool-canvas-canmore.md | Real-time update |
| Guided learning | Google/gemini-2.5-pro-guided-learning.md | Progressive difficulty |

## Terminal Arasi Iletisim

```text
FRONTEND ←→ BACKEND:    Yeni endpoint = yeni proxy route
FRONTEND ←→ AI-ENGINE:  Yeni endpoint = yeni proxy route
BACKEND  ←→ AI-ENGINE:  X-Internal-Secret header
GAMES    ←→ BACKEND:    u2coin/leaderboard API
SCHOOL   ←→ AI-ENGINE:  Dr. Wave AI tutor API
GAMES    ←→ SCHOOL:     XP/progress paylasimi
```

## Agent Team Dagitimi

| Agent | FRONTEND | BACKEND | AI-ENGINE | GAMES | SCHOOL |
|-------|----------|---------|-----------|-------|--------|
| trading-core-teammate | x | x | x | | |
| platform-infra-teammate | x | x | | | |
| education-games-teammate | x | | | x | x |
| marketing-social-teammate | x | | | | |
| ui-reviewer | x | | | x | x |
| code-reviewer | x | x | x | x | x |
| trade-validator | | x | x | | |
| bot-debugger | | | x | | |

## U2Algo Skill'ler

| Skill | Kim Kullanir | Zorunlu Mu |
|-------|-------------|------------|
| u2algo-feature-builder | HEPSI | EVET - her gorev basi |
| u2algo-gya | HEPSI | EVET - her gorev sonu |
| u2algo-trading-expert | BACKEND, AI-ENGINE, SCHOOL | Trading isi varsa |
| u2algo-bot-safety | BACKEND, AI-ENGINE | Bot kodu degistiyse |
| u2algo-blueprint-executor | HEPSI | Blueprint varsa |
| system-prompts-reference | HEPSI | Karar matrisine gore |
| frontend-design-Thariq | FRONTEND, GAMES, SCHOOL | UI isi varsa |
