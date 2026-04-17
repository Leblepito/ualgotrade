---
name: session-branch
description: Save, list, restore, diff, and delete conversation branch points — fork your session at any decision point and return later
---

# Session Branch

Konusma noktalarini dallandir, kaydet ve geri don. Onemli karar anlarinda mevcut dosya durumunu snapshot'la ve sonra geri yukle.

## Komutlar

- `/session-branch save [isim]` — Mevcut dosya durumunu dallanma noktasi olarak kaydet
- `/session-branch list` — Kayitli branch'leri listele
- `/session-branch restore [isim]` — Belirtilen branch'e geri don
- `/session-branch diff [isim]` — Branch ile mevcut durum arasindaki farklari goster
- `/session-branch delete [isim]` — Branch'i sil

## save Islemi

1. `git diff --name-only` ve `git diff --cached --name-only` ile degisiklik olan dosyalari tespit et
2. `git status --porcelain` ile untracked dosyalari tespit et
3. Tum degisiklik listesini JSON olarak `.claude-branches/<isim>.json` dosyasina yaz:

```json
{
  "files": ["path/to/file1", "path/to/file2"],
  "timestamp": "2026-04-10T12:00:00",
  "name": "branch-name",
  "description": "Kullanicinin verdigi veya otomatik olusturulan aciklama"
}
```

4. Her dosyanin mevcut icerigini `.claude-branches/<isim>/` dizinine kopyala (Bash `cp` ile)
5. Kullaniciya kayit onayini goster

Eger isim verilmezse otomatik isim olustur: `auto-<tarih>-<saat>`

## list Islemi

1. `.claude-branches/` dizinindeki tum `.json` dosyalarini oku
2. Her birinin `name`, `timestamp`, `description` ve dosya sayisini tablo olarak goster:

```
| # | Isim | Tarih | Dosya | Aciklama |
|---|------|-------|-------|----------|
| 1 | feature-v1 | 2026-04-10 12:00 | 15 | WS bridge + bot UI |
```

## restore Islemi

**DIKKAT: Geri donulemez islem — once mevcut durumu otomatik kaydet!**

1. Once mevcut durumu `auto-before-restore-<timestamp>` olarak otomatik kaydet (save islemi)
2. `.claude-branches/<isim>.json` dosyasini oku
3. `.claude-branches/<isim>/` dizinindeki dosyalari geri yukle (Bash `cp` ile)
4. Geri yuklenen dosya listesini kullaniciya goster

## diff Islemi

1. `.claude-branches/<isim>/` dizinindeki dosyalar ile mevcut calisma dizinindeki dosyalari karsilastir
2. Her dosya icin `diff` calistir
3. Degisiklik ozetini goster: eklenenmis satir, silinen satir, degisen dosya sayisi

## delete Islemi

1. `.claude-branches/<isim>.json` dosyasini sil
2. `.claude-branches/<isim>/` dizinini sil (varsa)
3. Silme onayini goster

## Proaktif Kullanim

- Riskli bir degisiklige baslamadan once otomatik `/session-branch save` oner
- "A mi B mi?" kararsizliklarinda her iki yolu denemek icin branch kullan
- Buyuk refactor oncesi branch kaydet

## Kurallar

- `.claude-branches/` dizini `.gitignore`'a ekli olmali
- Branch dosyalari 50MB'i gecmemeli — buyuk binary'leri haric tut
- Restore sirasinda her zaman once mevcut durumu kaydet (veri kaybi onleme)
