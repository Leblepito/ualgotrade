# AGENTS.md — Leblep & Diğer Ajanlar İçin İlk-Bakış Brief

> **Bu dosya Leblep, Claude Code, Codex ve tüm AI asistanlarının u2Algo projesine ilk girdiklerinde okumaları gereken brief'tir.** Detaylı kurallar `CLAUDE.md`'de; bu dosya hızlı oryantasyon ve kritik tuzakları içerir.

## TL;DR

u2Algo, AI destekli kripto trading platformu. **Hybrid deploy**: Frontend (Next.js) → **Vercel**, Backend (.NET 9) + AI Engine (Python FastAPI) → **Railway** (Docker), DB → **Supabase**. Lokal taraf: Mac mini + bağlı sunucu üzerinde 7/24 Leblep + otomasyon ajanları. Detaylı envanter için [CLAUDE.md](./CLAUDE.md). Geliştirme metodolojisi: **superpowers framework** (brainstorm → plan → TDD → review → verify).

---

## Leblep Asistanına Özel Talimatlar

### Bu Projeye Her Geldiğinde Yap

1. **Önce profili yükle**: `~/.leblep/memory/profile.md` (Aktif Projeler listesinde u2Algo + efloud-bot var) ve `~/.leblep/memory/project/u2algo.md` ile `~/.leblep/memory/project/efloud-bot.md` oku.
2. **Sonra bu dosyayı** ve `CLAUDE.md`'yi oku — projenin durumunu güncel öğren.
3. **Aktif planları kontrol et**: `C:\Users\utkuc\.claude\plans\` altında u2algo-* dosyaları varsa onlar yürürlükteki planlar.
4. Görev gelirse **brainstorming skill'i ÖNCE** (kullanıcı onayı al), sonra plan, sonra TDD ile implement.

### Specialist Routing (Leblep dispatcher için ipucu)

| Görev Tipi | Specialist Hint | Leblep Specialist |
|------------|-----------------|-------------------|
| Mimari karar, schema tasarım, plan yazma | ARCHITECT | DeepSeek |
| Hızlı kod yazma, refaktör, bugfix | ENGINEER | MiniMax |
| Doc/dokümantasyon araştırma, uzun bağlam | RESEARCH | Kimi |
| 1+ saatlik canlı izleme, deploy gözlem | LONG_RUNNING | Manus |
| Görüntü/screenshot/UI ekran görüntüsü analiz | MULTIMODAL | Gemini |
| Air-gapped/offline iş | LOCAL | Ollama |
| Ana implementasyon (default) | DEFAULT | Anthropic Sonnet/Opus |

Görevi başlatırken prompt'un başında specialist hint'i belirt; `dispatcher/router.py` doğru uzmana yönlendirir.

### Çalışma Stili (Utku'nun tercihleri — `~/.leblep/memory/profile.md`'den)

- Türkçe konuşur (English fine de). Yanıtlar **kısa, doğrudan**.
- TDD sever: önce test (RED), sonra kod (GREEN), sonra refaktör.
- Küçük, odaklı commit'ler. `--amend` yerine yeni commit.
- Yıkıcı işlemler (rm -rf, git reset --hard, force push) için **mutlaka onay iste**.
- Pragmatik > friendly default.

---

## Kritik Mimari Uyarılar (TUZAKLAR)

### ✅ TUZAK 1 — İki Paralel Bot Mimarisi (ÇÖZÜLDÜ 2026-04-30)
Eskiden iki yer vardı: `ai-engine/bots/` (standalone microservice denemesi, ölü) ve `ai-engine/src/services/bot/` (in-process, canlı). Standalone dizin tamamen silindi. **Tek canlı path: `ai-engine/src/services/bot/`** — yeni bot modülleri buraya eklenir.

### ✅ TUZAK 2 — Ölü Kod Yanılgısı (ÇÖZÜLDÜ 2026-04-30)
`ai-engine/bots/_archive/ew_smc_trading_bot.py` (eski 145KB monolit) silindi. `ai-engine/bots/` dizini artık yok.

### ⚠️ TUZAK 3 — Multi-Terminal Sorumluluk
CLAUDE.md'de yazıyor: 3 paralel terminal var (FRONTEND/BACKEND/AI-ENGINE). Senin yetkili olduğun dizin dışına dokunma.
- `frontend/` → FRONTEND terminal sorumluluğunda
- `backend/` → BACKEND terminal sorumluluğunda
- `ai-engine/` → AI-ENGINE terminal sorumluluğunda

İş başlamadan önce hangi terminal'de olduğunu kullanıcıya doğrulat (veya kullanıcı bash cwd'yi söylesin).

### ⚠️ TUZAK 4 — 13 Güvenlik Invariant'ı (BOT KODU)
Bot/trading kodu yazıyorsan [CLAUDE.md](./CLAUDE.md#bot-guvenlik-invariantlari)'de listelenen 13 invariant'ı **ASLA ihlal etme**:
- Kill switch DB-persisted (in-memory yasak)
- Reconciler idempotent
- Her pozisyona max 1 SL + 2 TP
- Max risk/trade %2, max exposure/asset %25
- vb.

Tam liste: CLAUDE.md, "Bot Guvenlik Invariant'lari" bölümü.

### ⚠️ TUZAK 5 — LLM Üretilen Kodu ASLA exec() ile Çalıştırma
`code_validator.py` + RestrictedPython sandbox **zorunlu**. Bu kural tartışılmaz.

### ⚠️ TUZAK 6 — Hybrid Deploy Yanılgısı (Railway / Vercel / Supabase Birbirine Karıştırmak)

Kısa süre boyunca CLAUDE.md "NO Railway. NO Docker in production." iddiasında bulundu — **bu yanlıştı**. Doğru durum:

- **Frontend (`frontend/`) → Vercel + Railway (paralel)** — u2algo.com domain Railway'e DNS edilmiş, `frontend/Dockerfile` standalone Next.js çıktısı bekliyor; `vercel.json` Vercel native build için ayrıca var.
- **Backend (`backend/`) + AI Engine (`ai-engine/`) → Railway** (Dockerfile + railway.toml her ikisinde).
- **DB → Supabase** managed Postgres (`gjfndaaewpssvooqnudr`, ap-southeast-1).

`railway.toml` dosyalarını silme, `Dockerfile`'ları silme, `BACKEND_URL`/`AI_ENGINE_URL`'i Vercel routes'tan çıkarma. Bu üçlü bir bütün — kaldırma kararı stack-level karar gerektirir.

### ⚠️ TUZAK 7 — Hybrid Frontend için `output: "standalone"` ZORUNLU

`frontend/next.config.ts`'te `output: "standalone"` REQUIRED. Vercel native build path bu alanı yok sayar; **Railway Docker path bunu kopyalar**:

```dockerfile
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
```

Olmazsa `/app/.next/standalone` üretilmez → Docker COPY çakar → Railway frontend deploy her commit'te FAILURE → u2algo.com eski koddan beslenmeye devam eder. Tarihçe: PR #54'te "Vercel için gerekmiyor" diye silinmişti, PR #58'de geri eklendi.

### ⚠️ TUZAK 8 — Backend `watchPatterns` `database/postgres/**` İÇERMELİ

`backend/railway.toml`'da:

```toml
watchPatterns = ["backend/**", "database/postgres/**"]
```

Backend startup'ta `MigrationRunner` `/app/database/postgres/*.sql` dosyalarını çalıştırır. Eğer watchPatterns sadece `backend/**` ise migration-only PR (PR #55 gibi) backend redeploy'unu tetiklemez → MigrationRunner çalışmaz → migration uygulanmaz. PR #59 düzeltti.

### ⚠️ TUZAK 9 — `MigrationRunner` Hatada da Kayıt Atar (Silent Skip)

`backend/src/FinancePlatform.API/Helpers/MigrationRunner.cs:80-93` — bir SQL dosyası çalışırken hata alırsa transaction rollback'i yapar AMA `schema_migrations` tablosuna o dosya ismini ekler (yorum: "to avoid re-running"). Sonuç: tablo yok, dosya "applied" olarak işaretli, sonraki redeploy'lar dosyayı atlar.

**Korunma:** Kritik tablolar için tüketici servis (ai-engine) startup'ta `CREATE TABLE IF NOT EXISTS` ile self-heal yapsın. Örnek: `ai-engine/src/services/bot/efloud/bootstrap.py:ensure_efloud_tables()` — PR #60 ekledi.

### ⚠️ TUZAK 10 — `start_bot()` Dönüş Tipi Kontratı

`ai-engine/src/services/bot/utils.py:start_bot()` **dict** dönmek zorunda (`bot.get_status()`). Çağıranlar dict bekliyor:
- `setups.py` `/bot/start` → `return {"status": status, ...}` (FastAPI JSON serialize)
- `telegram_bot.py` → `result.get("mode")`, `result.get("symbols")`

Orchestrator instance dönüş tipi olarak ayarlanırsa JSON serialize 500'le, AttributeError'lar 500'le. Orchestrator'a erişim için `_bot_instance` singleton kullan — PR #57 düzeltti.

---

## Lokal Agent Altyapısı (Mac mini + Sunucu)

7/24 çalışacak lokal kurulum:

- **Mac mini**: Leblep + Claude Code + otomasyon scriptleri host edilir. Repo'yu klonlar, plan görevleri çalıştırır, PR'ları açar.
- **Bağlı sunucu**: Mac mini'ye bağlı ek node — uzun süren görevler (1-saat soak, backtest sweep, agent ordusu) burada koşar.
- **Production değil**: Bu makineler kullanıcı trafiği almaz. Sadece dev/asistan/otomasyon. Prod trafiği Vercel + Railway + Supabase üçgeninden geçer.
- **Workflow**: Lokal agent → commit → push → GitHub Actions / Vercel / Railway pipeline'ları çalışır → prod güncellenir.

Lokal agent çıktıları (commit, PR, dosya değişiklikleri) Mac mini repo klonunda yaşar; uzak Vercel/Railway pipeline'ları lokal makineden bağımsızdır.

---

## Aktif Plan ve Görev Akışı (2026-04-30 itibarıyla)

### Yürürlükteki Plan
- **efloud-bot Entegrasyonu**: `C:\Users\utkuc\.claude\plans\u2algo-projesi-i-erisinde-birden-harmonic-wand.md`
  - Hedef: `c:/Users/utkuc/Downloads/efloud-bot` standalone bot'u u2Algo'ya entegre etmek.
  - Plan onaylandı, **henüz uygulanmadı**.
  - Plan başlangıçta `ai-engine/bots/efloud-trader/` standalone modelini varsayıyordu; TUZAK 1 çözüldüğünden sonra in-process modeline (`ai-engine/src/services/bot/efloud/`) revize edilecek.

### Plan Yürütme Modu
Plan dosyası adım adım Leblep'e beslenir:
```bash
cd C:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo
leblep --mode assistant "<plan görev metni — specialist hint'i ile>"
```

**Önemli**: Leblep v0.1.0'da plan-runner yok. Şu an `leblep status` dışındaki komutlar placeholder. Pratikte plan görevleri Claude Code üzerinden veya Leblep tamamlandığında elle beslenecek.

---

## Yararlı Yerler (Hızlı Bul)

| İhtiyaç | Yer |
|---------|-----|
| Bot endpoint'leri | `ai-engine/src/api/endpoints/bot_deploy.py`, `ai-engine/src/api/endpoints/setups.py` |
| Bot orchestrator (in-process — tek canlı bot path'i) | `ai-engine/src/services/bot/orchestrator.py` |
| Bot start API | `ai-engine/src/services/ew_smc_bot.py` (`start_bot` export) |
| Frontend bot dashboard | `frontend/app/(platform)/bot/` ve `admin/bots/page.tsx` |
| Bot endpoint TS client | `frontend/app/(platform)/bot/bot-types.ts` |
| Migration dosyaları | `database/postgres/migrations/` (64 migration) |
| Superpowers spec/plan | `docs/superpowers/specs/` ve `docs/superpowers/plans/` |
| Leblep memory (kullanıcı, proje, feedback) | `~/.leblep/memory/` |
| Aktif planlar (Claude Code) | `C:\Users\utkuc\.claude\plans\` |

---

## Kullanıcı Hakkında (Hızlı Bilgi)

- **İsim**: Utku (utkucanuysall@gmail.com)
- **Rol**: u2Algo projesinin sahibi/maintainer'ı
- **AI Asistanları**: Claude Code (ana), Leblep (kişisel asistan, 2026-04-30 itibarıyla işe alındı), Codex (rescue)
- **Süreç**: superpowers framework — brainstorm → plan → TDD → review → verify, her görevde
- **Tercih**: Türkçe iletişim, küçük commit'ler, onay-ile-yıkıcı-işlem

---

## Bu Dosya Ne Zaman Güncellenir

- Yeni proje fazı başladığında (örn. v3.0 başlarsa).
- Bot mimarisi tek bir patterne netleştiğinde (TUZAK 1 çözüldüğünde).
- Yeni asistan eklendiğinde (Codex'in rolü değişirse, vb.).
- Plan tamamlandığında — yürürlükteki planı güncelle.

---

## Diğer Projeler İçin Şablon

Bu dosya formatı Utku'nun tüm projelerinde kullanılacak: her proje kökünde `AGENTS.md`. Şablon başlıkları:
1. TL;DR
2. Leblep'e Özel Talimatlar (profile load, specialist routing, çalışma stili)
3. Kritik Mimari Uyarılar (Tuzaklar)
4. Aktif Plan ve Görev Akışı
5. Yararlı Yerler tablosu
6. Kullanıcı Hakkında Hızlı Bilgi
7. Güncelleme tetikleyicileri

Yeni projede AGENTS.md yokken Leblep önce kullanıcıya "AGENTS.md kuralım mı?" diye sormalı.
