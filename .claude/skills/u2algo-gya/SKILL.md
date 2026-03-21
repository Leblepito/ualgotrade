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

U2Algo projesinde her gelistirme oturumunda uygulanan 3 asamali kalite dongusu.

## Ne Zaman Kullanilir

- Her yeni ozellik gelistirme baslangicinida
- Her faz (phase) baslangicinida
- Kullanici "GYA uygula" dediginde
- Deploy oncesi kontrollerde
- Bug fix sonrasi dogrulamada
- Agent Teams kurulumunda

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

### 1.4 Agent Teams (gerekiyorsa)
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

### 3.5 Commit
```bash
# Aciklayici commit mesaji
git add -A
git commit -m "Faz X: [Ne yapildi] -- GYA verified"
```

### 3.6 Deploy Oncesi (production push yapilacaksa)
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
| "GYA uygula" | Asama 1-2-3 tam dongu |
| "GYA basi" | Sadece Asama 1 (hazirlik) |
| "GYA kontrol" | Sadece Asama 2 (ara kontrol) |
| "GYA son" | Sadece Asama 3 (final) |
| "GYA deploy" | Asama 3.6 (deploy checklist) |
| "Faz X baslat" | Asama 1 + ilgili faz gorevleri |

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
