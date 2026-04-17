---
name: file-snapshot
description: Git-independent file backup and restore — snapshot files before risky edits, revert individual files without git
---

# File Snapshot

Git'ten bagimsiz dosya yedekleme ve geri yukleme. Riskli duzenlemeler oncesi dosyalari `.claude-snapshots/` altina yedekle, gerektiginde geri al.

## Komutlar

- `/snapshot [dosya_yolu]` — Belirtilen dosyayi yedekle (yol verilmezse son degisiklikleri yedekle)
- `/snapshot list` — Mevcut snapshot'lari listele
- `/snapshot revert [dosya_adi.bak]` — Snapshot'tan geri yukle
- `/snapshot diff [dosya_adi.bak]` — Snapshot ile mevcut hali karsilastir
- `/snapshot clean` — Tum snapshot'lari temizle

## save Islemi (varsayilan)

Dosya yolu verildiyse:
1. Dosyayi oku (Read tool)
2. `.claude-snapshots/<dosya_adi>.<uzanti>.bak` olarak yaz (Write tool)
3. Eger ayni isimde `.bak` zaten varsa `<dosya_adi>.<uzanti>.<timestamp>.bak` olarak yaz
4. Onay mesaji goster

Dosya yolu verilmediyse:
1. `git diff --name-only` ile son degisiklikleri bul
2. Her degisiklik olan dosya icin snapshot al
3. Toplam yedeklenen dosya sayisini goster

**Otomatik snapshot tetiklenmesi:**
Bu skill asagidaki durumlarda PROAKTIF olarak snapshot almali:
- Birden fazla dosyada buyuk degisiklik yapilmadan once
- Backend veya AI engine dosyalari duzenlenirken
- Refactor veya migration islemlerinde

## list Islemi

1. `.claude-snapshots/` dizinindeki tum `.bak` dosyalarini listele
2. Her dosya icin boyut ve tarih goster:

```
| # | Dosya | Boyut | Tarih |
|---|-------|-------|-------|
| 1 | ws.py.bak | 4.8KB | 2026-03-29 12:32 |
| 2 | observability.py.bak | 8.1KB | 2026-04-10 09:43 |
```

## revert Islemi

1. `.claude-snapshots/<dosya_adi.bak>` dosyasini oku
2. Orijinal dosya yolunu `.bak` uzantisini cikartarak belirle
3. **Once mevcut halini yeni bir snapshot olarak kaydet** (veri kaybi onleme)
4. Snapshot icerigini orijinal dosyaya yaz
5. Degisiklik ozetini goster

## diff Islemi

1. `.claude-snapshots/<dosya_adi.bak>` dosyasini oku
2. Orijinal dosyayi oku
3. Satir satir karsilastir, farklari goster:
   - Eklenen satirlar (yesil/+)
   - Silinen satirlar (kirmizi/-)
   - Degisiklik ozeti (X satir eklendi, Y satir silindi)

## clean Islemi

1. `.claude-snapshots/` dizinindeki tum `.bak` dosyalarini listele
2. Kullaniciya onay sor: "X snapshot silinecek, emin misiniz?"
3. Onay gelirse tum `.bak` dosyalarini sil
4. Temizleme onayini goster

## Dosya Adlandirma Kurallari

```
Orijinal:   ai-engine/src/api/endpoints/ws.py
Snapshot:   .claude-snapshots/ws.py.bak
2. kopya:   .claude-snapshots/ws.py.2026-04-10T12-30-00.bak

Alt dizin:  .claude-snapshots/ (duz yapi, alt dizin olusturma)
```

## Kurallar

- `.claude-snapshots/` dizini `.gitignore`'a ekli olmali
- Tek dosya max 1MB — buyuk dosyalar icin uyar
- Binary dosyalar (.png, .jpg, .wasm, .lock) haric tut
- Revert sirasinda her zaman once mevcut durumu kaydet
- 30 gunden eski snapshot'lar icin temizlik oner
