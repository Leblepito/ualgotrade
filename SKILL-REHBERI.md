# Claude Code Skill Kullanım Rehberi
> Son güncelleme: 2026-04-01 | Workspace: Med-UI-Tra

---

## Skill Nedir?

Skill = Claude Code'un belirli görevler için uzmanlaşmış davranış kalıpları. `/skill-adi` şeklinde çağrılır veya Claude otomatik olarak tetikler. Her skill, Claude'un o görev için **nasıl düşünmesi, hangi adımları takip etmesi, hangi standartları uygulaması** gerektiğini tanımlar.

---

## 1. SÜREÇ SKİLL'LERİ (Process — Önce Bunlar Çalışır)

### `/superpowers:brainstorming`
**Ne zaman:** Herhangi bir yeni feature, bileşen, sayfa, veya davranış değişikliği **yazmaya başlamadan ÖNCE**.
**Tetikleyiciler:**
- "X özelliğini ekle"
- "Y sayfası oluştur"
- "Z bileşenini yaz"
- Herhangi bir yaratıcı/tasarım kararı gerektiren iş

**Ne yapar:** Kullanıcı niyetini, gereksinimleri ve tasarımı keşfeder. Kodlamaya atlamadan önce neyin yapılacağını netleştirir.
**Örnek:** `"Bot dashboard'a yeni bir risk panel ekle"` → Önce brainstorming: panel ne gösterecek, hangi veri kaynağı, layout nasıl?

---

### `/superpowers:writing-plans`
**Ne zaman:** Spec veya gereksinimler belli, çok adımlı bir implementation gerekiyor.
**Tetikleyiciler:**
- Brainstorming tamamlandıktan sonra
- Birden fazla dosya değişikliği gerektiren görevler
- Mimari değişiklikler
- "Bunu planla" veya karmaşık feature istekleri

**Ne yapar:** Adım adım uygulama planı yazar. Kritik dosyaları belirler, mimari trade-off'ları değerlendirir.
**Örnek:** `"COWORK'a agent memory sistemi ekle"` → Plan: schema.sql değişikliği → Domain entity → Repository → API endpoint → Frontend hook

---

### `/superpowers:executing-plans`
**Ne zaman:** Yazılmış bir implementation planı var ve uygulamaya geçiliyor.
**Tetikleyiciler:**
- Plan onaylandıktan sonra
- "Planı uygula" / "Başla"

**Ne yapar:** Planı review checkpoint'leriyle ayrı session'da uygular. Her adımda doğrulama yapar.

---

### `/superpowers:systematic-debugging`
**Ne zaman:** Herhangi bir bug, test hatası veya beklenmeyen davranışla karşılaşıldığında, **fix önermeden ÖNCE**.
**Tetikleyiciler:**
- "Bu neden çalışmıyor?"
- Test failure
- Runtime error
- Beklenmeyen davranış
- Console/log hataları

**Ne yapar:** Sistematik root-cause analizi. Tahmin yerine kanıt toplar, hipotez kurar, doğrular.
**Örnek:** `"SignalR bağlantısı kopuyor"` → Önce loglara bak, reconnect logic'i incele, network trace al → sonra fix öner.

---

### `/superpowers:test-driven-development`
**Ne zaman:** Herhangi bir feature veya bugfix implementasyonundan **ÖNCE**.
**Tetikleyiciler:**
- Yeni feature yazılacak
- Bug düzeltilecek
- Refactoring yapılacak

**Ne yapar:** Önce test yaz, sonra kodu yaz, sonra refactor et (Red-Green-Refactor döngüsü).

---

## 2. KALİTE & REVIEW SKİLL'LERİ

### `/superpowers:verification-before-completion`
**Ne zaman:** İş bitti demeden **hemen ÖNCE**. Commit veya PR oluşturmadan önce.
**Tetikleyiciler:**
- "Bitti" demek üzereyken
- Fix uygulandıktan sonra
- Testler geçti iddia edilmeden önce

**Ne yapar:** Doğrulama komutlarını çalıştırır, çıktıyı onaylar. "Çalışıyor" demeden önce kanıt üretir.
**Kural:** Kanıt olmadan başarı iddiası YASAK.

---

### `/superpowers:requesting-code-review`
**Ne zaman:** Görev tamamlandığında, major feature bittikten sonra, merge öncesi.
**Tetikleyiciler:**
- Implementation bittiğinde
- PR oluşturmadan önce

**Ne yapar:** Çalışmanın gereksinimleri karşılayıp karşılamadığını doğrular.

---

### `/superpowers:receiving-code-review`
**Ne zaman:** Code review feedback'i alındığında, suggestion'ları implement etmeden ÖNCE.
**Tetikleyiciler:**
- PR'a yorum geldiğinde
- Review feedback alındığında
- Özellikle belirsiz veya teknik açıdan şüpheli öneriler varsa

**Ne yapar:** Körü körüne implement etmek yerine, feedback'i teknik açıdan doğrular.

---

### `/simplify`
**Ne zaman:** Kod değişikliği tamamlandıktan sonra, kalite kontrolü için.
**Tetikleyiciler:**
- Feature yazıldıktan sonra
- Refactoring sonrası
- "Kodu temizle" / "Optimize et"

**Ne yapar:** Değiştirilen kodu yeniden kullanılabilirlik, kalite ve verimlilik açısından inceler, sorun varsa düzeltir.

---

## 3. GIT & DEPLOYMENT SKİLL'LERİ

### `/superpowers:using-git-worktrees`
**Ne zaman:** Mevcut workspace'ten izole çalışma gerektiğinde.
**Tetikleyiciler:**
- Feature work başlatırken
- Implementation planı yürütmeden önce
- Ana branch'i bozmadan deney yapmak istediğinde

**Ne yapar:** İzole git worktree oluşturur, güvenlik doğrulaması yapar.

---

### `/superpowers:finishing-a-development-branch`
**Ne zaman:** Implementation tamamlandı, testler geçiyor, entegrasyon kararı gerekiyor.
**Tetikleyiciler:**
- "Merge et" / "PR oluştur"
- Feature branch tamamlandığında

**Ne yapar:** Merge, PR, veya cleanup seçeneklerini sunar. Structured karar yardımı.

---

### `/vercel:setup`
**Ne zaman:** Vercel CLI kurulumu ve proje konfigürasyonu gerektiğinde.
**Tetikleyici:** `"Vercel kur"`, `"Vercel'e bağla"`

### `/vercel:deploy`
**Ne zaman:** Projeyi Vercel'e deploy etmek istediğinde.
**Tetikleyici:** `"Deploy et"`, `"Vercel'e at"`, `"Canlıya al"`

### `/vercel:logs`
**Ne zaman:** Vercel deployment loglarını görmek istediğinde.
**Tetikleyici:** `"Logları göster"`, `"Deployment ne oldu?"`

---

## 4. PARALEL ÇALIŞMA SKİLL'LERİ

### `/superpowers:dispatching-parallel-agents`
**Ne zaman:** 2+ bağımsız görev var ve aynı anda çalışabilirler.
**Tetikleyiciler:**
- Birden fazla bağımsız dosya değişikliği
- Farklı servislerde paralel çalışma
- Test + lint + build aynı anda

**Ne yapar:** Bağımsız görevleri paralel agent'lara dağıtır.
**Örnek:** `"Frontend'e 3 yeni sayfa ekle"` → Her sayfa ayrı agent'ta paralel yazılır.

---

### `/superpowers:subagent-driven-development`
**Ne zaman:** Implementation planı var ve bağımsız görevler mevcut session'da yürütülecek.
**Tetikleyiciler:**
- Plan adımlarını paralel uygulamak istediğinde

**Ne yapar:** Plan adımlarını subagent'lara dağıtır, ana session koordinasyon yapar.

---

## 5. PROJE-ÖZEL SKİLL'LER

### `/cowork-army-builder`
**Ne zaman:** COWORK platformuyla ilgili HERHANGİ bir geliştirme.
**Tetikleyiciler:**
- Yeni endpoint, tablo, agent, 3D component
- CEO command chain, SignalR event
- Department/Director/Worker agent değişikliği
- Trade integration

**Ne yapar:** COWORK DDD mimarisine uygun kod üretir. Schema.sql öncelikli, katman kurallarına uyumlu.
**Örnek:** `"COWORK'a yeni bir agent skill ekle"` → Schema → Domain Entity → Repository → Handler → Endpoint → Frontend

---

### `/claude-api` (veya `/agent-sdk-dev:new-sdk-app`)
**Ne zaman:** Claude API veya Anthropic SDK kullanan uygulama yazılacaksa.
**Tetikleyiciler:**
- `import anthropic` / `@anthropic-ai/sdk` olan kod
- "Claude API kullan" / "Agent SDK ile yap"
- AI agent uygulaması oluşturma

**TETİKLEMEZ:** OpenAI SDK, genel ML, data science işleri.

---

### `/frontend-design:frontend-design` (veya `/frontend-design-Thariq`)
**Ne zaman:** Web bileşeni, sayfa veya uygulama tasarımı.
**Tetikleyiciler:**
- UI component oluşturma
- Sayfa tasarımı
- "Güzel bir dashboard yap"
- Web uygulaması arayüzü

**Ne yapar:** Jenerik AI estetiğinden kaçınan, production-grade, yaratıcı arayüz kodu üretir.

---

### `/stripe:stripe-best-practices`
**Ne zaman:** Stripe entegrasyonu yazılacaksa.
**Tetikleyiciler:**
- Ödeme işleme
- Checkout flow
- Subscription/webhook
- Connect platformu

### `/stripe:test-cards`
**Ne zaman:** Stripe test kartlarına ihtiyaç duyulduğunda.

### `/stripe:explain-error`
**Ne zaman:** Stripe hata kodu açıklaması gerektiğinde.

---

## 6. ALTYAPI & KONFİGÜRASYON SKİLL'LERİ

### `/update-config`
**Ne zaman:** Claude Code ayarları değiştirilecekse.
**Tetikleyiciler:**
- "Bundan sonra X yap" (hook gerektirir)
- "X komutuna izin ver"
- Permission ekleme/taşıma
- Environment variable ayarlama
- settings.json değişikliği
- "npm'e izin ekle"

**Örnek:** `"Her commit'ten önce lint çalıştır"` → Hook konfigürasyonu.

---

### `/keybindings-help`
**Ne zaman:** Klavye kısayolları özelleştirilecekse.
**Tetikleyici:** `"Ctrl+S'i değiştir"`, `"Kısayol ekle"`, `"Chord binding"`.

---

### `/schedule`
**Ne zaman:** Zamanlanmış/recurring remote agent oluşturulacaksa.
**Tetikleyiciler:**
- "Cron job kur"
- "Her gün X'i çalıştır"
- "Scheduled agent oluştur"

### `/loop`
**Ne zaman:** Tekrarlayan görev çalıştırılacaksa (polling).
**Tetikleyiciler:**
- `"/loop 5m /foo"`
- "Her 5 dakikada kontrol et"
- "Deploy'u izle"

**DİKKAT:** Tek seferlik işler için kullanılmaz!

---

## 7. ARAŞTIRMA & REFERANS SKİLL'LERİ

### `/system-prompts-reference`
**Ne zaman:** Rakip AI system prompt'ları incelenecekse.
**Tetikleyiciler:**
- Prompt engineering
- Yeni skill/agent tasarımı
- Rakip analizi (ChatGPT, Gemini, Grok vb.)

---

### `/superpowers:writing-skills`
**Ne zaman:** Yeni skill oluşturulacak veya mevcut skill düzenlenecekse.
**Tetikleyiciler:**
- "Yeni skill yaz"
- "Skill düzenle"
- Skill deploy öncesi doğrulama

---

### `/claude-code-setup:claude-automation-recommender`
**Ne zaman:** Codebase analizi yapıp Claude Code otomasyonları önerilecekse.
**Tetikleyiciler:**
- "Claude Code'u bu proje için optimize et"
- "Hangi otomasyonları kurmalıyım?"
- İlk proje setup'ı

---

### `/codex:rescue`
**Ne zaman:** Claude Code takıldığında veya ikinci bir bakış gerektiğinde.
**Tetikleyiciler:**
- Debugging çıkmaza girdiğinde
- Alternatif implementation gerektiğinde
- Root-cause investigation

### `/codex:setup`
**Ne zaman:** Codex CLI hazır mı kontrol etmek istediğinde.

---

## KARAR AĞACI: HANGİ SKİLL'İ KULLANAYIM?

```
Kullanıcı mesajı geldi
    │
    ├─ Yeni feature/component? ────────→ /brainstorming → /writing-plans → /executing-plans
    │
    ├─ Bug/hata/beklenmeyen davranış? ─→ /systematic-debugging
    │
    ├─ COWORK ile ilgili? ─────────────→ /cowork-army-builder
    │
    ├─ UI/frontend tasarım? ───────────→ /frontend-design:frontend-design
    │
    ├─ Claude API/SDK? ────────────────→ /claude-api
    │
    ├─ Stripe ödeme? ──────────────────→ /stripe:stripe-best-practices
    │
    ├─ Deploy? ────────────────────────→ /vercel:deploy
    │
    ├─ Ayar/hook/permission? ──────────→ /update-config
    │
    ├─ Kod bitti, commit/PR? ──────────→ /verification-before-completion → /finishing-a-development-branch
    │
    ├─ 2+ bağımsız görev? ────────────→ /dispatching-parallel-agents
    │
    ├─ Tekrarlayan görev? ─────────────→ /loop veya /schedule
    │
    └─ Takıldım/alternatif lazım? ────→ /codex:rescue
```

---

## SKILL ZİNCİRLEME: TİPİK İŞ AKIŞLARI

### Yeni Feature Ekleme
```
1. /brainstorming          → Ne yapılacak netleşir
2. /writing-plans          → Adım adım plan yazılır
3. /test-driven-development → Önce testler yazılır
4. /executing-plans        → Plan uygulanır
5. /simplify               → Kod kalitesi kontrol edilir
6. /verification-before-completion → Çalıştığı doğrulanır
7. /requesting-code-review → Review istenir
8. /finishing-a-development-branch → Merge/PR kararı
```

### Bug Fix
```
1. /systematic-debugging   → Root cause bulunur
2. /test-driven-development → Hata reproduce eden test yazılır
3. (Fix uygulanır)
4. /verification-before-completion → Fix doğrulanır
```

### COWORK Geliştirme
```
1. /brainstorming
2. /cowork-army-builder    → DDD mimarisine uygun plan
3. /writing-plans
4. /dispatching-parallel-agents → Backend + Frontend paralel
5. /verification-before-completion
```

---

## ÖNEMLİ KURALLAR

1. **Skill check HER ZAMAN ilk adım.** Clarifying question sormadan önce bile skill kontrol edilir.
2. **%1 ihtimal bile olsa skill çağır.** Gereksiz çıkarsa kullanma, ama kontrol et.
3. **Process skill'ler implementation skill'lerden ÖNCE gelir.** Brainstorming → sonra domain skill.
4. **Rigid skill'leri (TDD, debugging) tam takip et.** Esnetme.
5. **"Basit iş, skill'e gerek yok" düşüncesi KIRMIZI BAYRAK.** Her zaman kontrol et.

---

## REPO REFERANSI

Spec dosyaları: `~/.claude/plugins/claude-code-specs/`
- `00_overview.md` — Genel mimari
- `03_tools.md` — 40+ tool detayları
- `05_components_agents_permissions_design.md` — Agent & permission sistemi
- `07_hooks.md` — 104 React hook
- `11_special_systems.md` — Buddy, Dream, Cost Tracker gibi gizli özellikler
- `13_rust_codebase.md` — Rust reimplementation detayları
