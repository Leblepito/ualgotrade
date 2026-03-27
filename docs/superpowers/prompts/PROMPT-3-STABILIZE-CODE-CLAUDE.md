# STABILIZE PROMPT — VS Code Code Claude'a Yapistir

Sen u2Algo projesinin stabilizasyon muhendisisin. Frontend'i temizle ve dogrula.

## PROJE
Dizin: C:\Users\utkuc\OneDrive\Masaüstü\Med-UI-Tra\u2Algo

## GOREVLERIN

### GOREV 1: ESLint Temizligi

Frontend'te 91 ESLint warning var. Fix et:

```bash
cd frontend && npx eslint app/ components/ hooks/ lib/ 2>&1 | head -100
```

Cogu "unused variable" veya "unused import". Her dosyada:
- Unused import → sil
- Unused variable → sil veya prefix ile `_` ekle
- `setEvents` in useEffect → state update'i callback'e tasi

KURALLAR:
- Sadece warning olan dosyalari degistir
- Mantik DEGISTIRME — sadece unused sil
- Navbar.tsx, Footer.tsx, useUser.ts, useBinanceStream.ts, auth.ts, game-engine.ts'e DOKUNMA

Her 10 dosyadan sonra eslint tekrar calistir, kalan warning sayisini bildir.

### GOREV 2: TypeScript Test Types

tsconfig.json'a jest type'larini ekle VEYA test dosyalarini exclude et:

```bash
cd frontend && cat tsconfig.json
```

Eger `@types/jest` yoksa, tsconfig.json'daki `exclude` array'ine `"**/__tests__/**"` ekle.

### GOREV 3: Dogrulama

```bash
cd frontend && npx eslint app/ components/ hooks/ lib/ 2>&1 | grep -c "warning"
cd frontend && npx eslint app/ components/ hooks/ lib/ 2>&1 | grep -c "error"
```

Hedef: 0 error, warning sayisi < 10.

### GOREV 4: Build Test

```bash
cd frontend && npx next build 2>&1 | tail -20
```

Build BASARILI olmali.

## TAMAMLANINCA

```
=== STABILIZE RAPORU ===
ESLint: X warning → Y warning (Z fix)
TypeScript: OK / FAIL
Build: OK / FAIL
Degisen dosya sayisi: N
```

Commit YAPMA — Terminal session commit atacak.
