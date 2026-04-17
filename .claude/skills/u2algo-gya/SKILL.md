---
name: u2algo-gya
description: >
  GYA (Gerekli Yardimci Araclar) — U2Algo projesinin kalite guvence is akisi.
  Her gelistirme fazinda basta hazirlik, ortada analiz, sonda test+deploy dongusu uygular.
  Agent Teams, subagent'lar ve skill'leri koordine eder.

  Bu skill'i MUTLAKA kullan: kullanici "GYA uygula", "GYA calistir", "GYA baslat",
  "faz baslat", "phase baslat", "kalite kontrol", "deploy oncesi kontrol",
  "test et", "dogrula", "verify" dediginde. Ayrica herhangi bir yeni ozellik
  gelistirirken OTOMATIK olarak bu workflow'u uygula — kullanici soylmese bile.
  U2Algo projesinde kod yazan her oturumda GYA aktif olmalidir.
---

# GYA — Gerekli Yardimci Araclar

U2Algo projesinde her gelistirme oturumunda uygulanan 4 asamali kalite dongusu.

## Ne Zaman Kullanilir

- Her yeni ozellik gelistirme baslangicinida
- Her faz (phase) baslangicinida
- Kullanici "GYA uygula" dediginde
- Deploy oncesi kontrollerde
- Bug fix sonrasi dogrulamada
- Agent Teams kurulumunda

---

## ASAMA 0: BRAINSTORMING (Plan oncesi tasarim onayi)

Superpowers metodolojisinden: Kod yazmaya BASLAMADAN ONCE kullaniciya
tasarim onay ettir. Bu adim re-work'u onler.

### 0.1 Problem Tanimla
```
1. Kullanici ne istiyor? 1-2 cumle ile ozetle.
2. Hangi servisleri etkiliyor? (frontend/backend/ai-engine/games/school)
3. Mevcut kodda bu islevsellik var mi? (duplicate onleme)
```

### 0.2 Yaklasim Secenekleri Olustur
```
En az 2, en fazla 3 yaklasim sun:
- Yaklasim A: [basit/hizli cozum]
- Yaklasim B: [kapsamli/saglam cozum]
- (Opsiyonel) Yaklasim C: [alternatif mimari]

Her yaklasim icin:
- Artilari / eksileri
- Tahmini dosya sayisi
- Hangi mevcut component'ler yeniden kullanilir?
- Risk seviyesi (dusuk/orta/yuksek)
```

### 0.3 Kullanici Onayi Al
```
ASLA bir yaklasimi "en iyisi bu" diyerek dayatma.
Secenekleri goster, kullanicinin secmesini bekle.
Kullanici onay vermeden ASAMA 1'e GECME.
```

### 0.4 Scope Kilitle
```
Onaylanan yaklasimin scope'unu kaydet:
- Degisecek dosyalar (kesin liste)
- Degismeyecek dosyalar (dokunulmaz)
- Yeni oluşturulacak dosyalar
Bu listeyi TodoWrite'a yaz.
```

---

## ASAMA 1: FAZ BASI HAZIRLIK

Her gelistirme oturumunun ilk adimlari:

### 1.1 Context Yukle
```
1. CLAUDE.md'yi oku (proje kurallari, dokunulmaz dosyalar, design system)
2. u2algo-feature-builder skill'ini oku (mimari, pattern'lar, scaffold'lar)
3. Degisiklik yapilacak alandaki mevcut kodu Explore subagent ile tara
```

### 1.2 Mevcut Durumu Dogrula
```
git status                    -> working tree clean mi?
git log --oneline -5          -> son commit'ler neler?
npm run build                 -> mevcut build saglikli mi?
```

### 1.3 Plan Olustur
```
Plan subagent ile:
1. Hangi dosyalar degisecek? Listele.
2. Hangi mevcut component'ler import edilecek? (yeniden yazma YASAK)
3. Yeni DB tablosu/migration gerekiyor mu?
4. Yeni API endpoint gerekiyor mu?
5. i18n key'leri eklenmeli mi? (6 dilde)
6. Guvenlik riski var mi? (user input, API key, kod execution)
```

### 1.4 Blueprint Lookup

```
Before starting work, check docs/superpowers/ for a matching spec/plan:
1. Read .claude/skills/u2algo-feature-builder/references/blueprint-index.md
2. If spec exists, read it for architecture context and constraints
3. If plan exists, use its chunk structure for task breakdown
4. Note any cross-blueprint dependencies (Depends On column)
5. If no blueprint exists, proceed with standard feature-builder scaffolds
```

### 1.5 Agent Teams (gerekiyorsa)
```
Paralel calisma gerekiyorsa:
1. Her teammate'e NET dosya sinirlari ver
2. Ortak interface'leri onceden tanimla
3. Peer-to-peer mesajlasma ile koordine et
4. Her teammate'in kendi GYA dongusu olsun
```

---

## ASAMA 2: FAZ ORTASI ANALIZ

Her 2-3 gorev tamamlandiginda ara kontrol:

### 2.1 Build Kontrolu
```bash
cd frontend && npm run build    # MUST pass -- 0 error
cd ai-engine && python -m pytest # Varsa testler gecmeli
cd backend && dotnet build       # MUST pass -- 0 error
```

### 2.2 Degisiklik Kapsami
```bash
git diff --stat                  # Kac dosya, kac satir degisti?
git diff --name-only             # Dosya listesi -- beklenmeyen dosya var mi?
```

### 2.3 Fonksiyonel Test
```
Degisen her sayfa/endpoint icin:
1. Sayfa render oluyor mu? (404 yok mu?)
2. Mevcut fonksiyonlar bozulmadi mi?
3. Yeni fonksiyon calisiyor mu?
4. Plan-gating dogru mu? (free vs pro vs premium)
5. i18n: en disinda bir dil sec, yeni string'ler cevrilmis mi?
6. Mobile responsive: sm: breakpoint'ler dogru mu?
```

### 2.4 Guvenlik Kontrolu
```
Her yeni user input icin:
- XSS korumasi var mi? (HTML escape, sanitize)
- SQL injection korumasi var mi? (parameterized query)
- Rate limiting uygulanmis mi?
- Hassas veri (API key) encrypted mi?
- LLM uretilen kod sandbox'ta mi calisiyor?
```

### 2.5 Trading Invariant Check

```
Trading ile ilgili HER degisiklikte 13 invariant'i dogrula:
1. Her pozisyona TAM 1 SL + max 2 TP — duplicate YASAK
2. Position size <= %2 risk per trade
3. Max 10 trade/gun
4. Max %25 per asset exposure
5. Kill switch %15 drawdown'da tetiklenir
6. Hedge mode: LONG/SHORT bagimsiz track
7. TP1 fill → SL breakeven'a tasi
8. Reconciler ASLA mevcut order'i yeniden olusturmaz
9. live_pos_map key: (symbol, positionSide) tuple — sadece symbol YASAK
10. Hedge cooldown: 5 dakika ayni symbol'e hedge YASAK
11. Hedge pozisyon sayisi <= max_hedge_positions (default 3)
12. Order seal: bir kez yerlestirilen order tekrar yerlestirilmez
13. Cancel operations positionSide-aware olmali
```

---

## ASAMA 3: FAZ SONU KONTROL

Tum gorevler tamamlandiginda final kontrol:

### 3.1 Build & Test
```bash
cd frontend && npm run build && npm run lint   # 0 error, 0 critical warning
cd ai-engine && python -m pytest               # All tests pass
cd backend && dotnet build                     # 0 error
```

### 3.2 Design System Uyumu
```
Her yeni/degisen sayfa icin kontrol et:
- [ ] bg-black veya bg-slate-950
- [ ] border-white/10 (solid renk YOK)
- [ ] cyan-500 accent
- [ ] emerald-400 bullish, rose-400 bearish
- [ ] rounded-xl veya rounded-2xl
- [ ] Navbar + Footer var
- [ ] text-white basliklar, text-slate-400 body
```

### 3.3 Metadata & SEO
```
Her yeni sayfa:
- [ ] page.tsx'te Metadata export (title + description)
- [ ] sitemap.ts'e eklendi
- [ ] robots.txt'te hassas sayfalar engellendi
```

### 3.4 Yasal Uyarilar
```
Gerekiyorsa kontrol et:
- Arena: u2coin sanal para disclaimer
- Strategies: AI yatirim tavsiyesi degildir
- Bot deploy: Trading kayip riski
```

### 3.5 Self-Review (Superpowers pattern)
```
Commit ONCESI, degisen her dosyayi kendi kendine review et:
1. git diff --staged ile degisiklikleri oku
2. Her dosya icin sor:
   - Bu degisiklik ASAMA 0'da onaylanan scope'ta mi?
   - Scope disinda bir sey ekledim mi? (feature creep)
   - Gereksiz yorum, console.log, TODO biraktim mi?
   - Import'lar kullaniliyor mu? (unused import)
   - Hata yolunu test ettim mi? (error path)
3. code-reviewer agent'i calistir (onemli degisikliklerde)
4. Sorun varsa DUZELT, sonra commit'e gec
```

### 3.6 Commit
```bash
# Aciklayici commit mesaji — degisen dosyalari tek tek ekle, git add -A KULLANMA
git add <degisen-dosyalar>
git commit -m "Faz X: [Ne yapildi] -- GYA verified"
```

### 3.7 Bot Safety Verification (bot degisikligi varsa)

```
Bot kodu degistiyse u2algo-bot-safety skill checklist'ini uygula:
- Kill switch DB persistence dogrula
- Order deduplication dogrula
- Position reconciliation dogrula
- WebSocket health dogrula
- Exchange config dogrula
- Tek FAIL bile varsa deploy YAPMA
```

### 3.8 Deploy Oncesi (production push yapilacaksa)
```
FULL CHECKLIST:
- [ ] npm run build -> 0 error
- [ ] python -m pytest -> all pass
- [ ] dotnet build -> 0 error
- [ ] Guvenlik kontrolleri gecti
- [ ] Design system uyumlu
- [ ] i18n 6 dilde test edildi
- [ ] Disclaimers mevcut
- [ ] sitemap guncel
- [ ] DB migration'lar calistirildi
-> KULLANICIYA RAPOR VER, deploy karari kullanicida
```

---

## HIZLI REFERANS

### GYA Komutlari

| Kullanici der ki | GYA yapmali |
|---|---|
| "GYA uygula" | Asama 0-1-2-3 tam dongu |
| "GYA brainstorm" | Sadece Asama 0 (tasarim onayi) |
| "GYA basi" | Sadece Asama 1 (hazirlik) |
| "GYA kontrol" | Sadece Asama 2 (ara kontrol) |
| "GYA son" | Sadece Asama 3 (final) |
| "GYA review" | Sadece Asama 3.5 (self-review) |
| "GYA deploy" | Asama 3.8 (deploy checklist) |
| "Faz X baslat" | Asama 0 + 1 + ilgili faz gorevleri |

### GYA + Agent Teams

```
Agent Teams kullanildiginda:
1. Leader: GYA Asama 1'i uygular (context + plan)
2. Her teammate: Kendi dosya alaninda mini-GYA (build check sonrasi)
3. Leader: Asama 2'yi uygular (tum teammate'lerin ciktisini dogrula)
4. Leader: Asama 3'u uygular (final kontrol + commit)
```

---

## KRITIK KURALLAR

1. **Build kirilirsa DURDUR.** Bir sonraki goreve gecme, once duzelt.
2. **Mevcut component'i yeniden yazma.** Import et, extend et.
3. **Design system'dan sapma YOK.** Solid border, beyaz arka plan, yuvarlak olmayan kose YASAK.
4. **u2coin atomik transaction ZORUNLU.** Bakiye islemlerinde SELECT FOR UPDATE.
5. **LLM kodu sandbox'suz CALISTIRMA.** RestrictedPython + timeout.
6. **API key plain text SAKLAMA.** Fernet AES-256.
7. **i18n key'siz string EKLEME.** 6 dilde ceviri ekle.
8. **Deploy karari KULLANICIDA.** Rapor ver, onay bekle.
