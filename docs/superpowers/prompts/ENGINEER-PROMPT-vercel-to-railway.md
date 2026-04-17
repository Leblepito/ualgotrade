# Engineer Prompt: Vercel → Railway Tam Geçiş

Vercel hesabı silindi. Frontend artık Railway'de deploy ediliyor (backend, ai-engine, database ile birlikte). Tüm Vercel kalıntılarını temizle ve Railway config'ini ekle.

**Sırayla çalış, her bölümden sonra `npx next build` ile doğrula.**

---

## 1. @vercel/analytics Kaldır

### 1a. AnalyticsLoader.tsx güncelle
**Dosya:** `components/AnalyticsLoader.tsx`
- `import { Analytics } from "@vercel/analytics/next";` satırını kaldır
- `<Analytics />` JSX'ini kaldır
- Google Analytics zaten var (`AnalyticsLoader` içinde GA script'i kontrol et, varsa sadece onu bırak)
- Eğer component boş kalıyorsa sadece GA kısmını bırak

### 1b. Package kaldır
```bash
npm uninstall @vercel/analytics
```

---

## 2. Vercel Config Dosyalarını Sil

```bash
rm -f frontend/vercel.json
rm -rf frontend/.vercel/
```

---

## 3. Frontend railway.toml Oluştur

**Dosya:** `frontend/railway.toml`
```toml
[build]
builder = "DOCKERFILE"
dockerfilePath = "Dockerfile"

[deploy]
healthcheckPath = "/api/health"
healthcheckTimeout = 300
numReplicas = 1
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 10

[deploy.envs]
RAILWAY_DOCKERFILE_PATH = "Dockerfile"
```

Eğer `frontend/Dockerfile` mevcut değilse, Next.js standalone output için oluştur:
```dockerfile
FROM node:20-alpine AS base

FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --prefer-offline

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
CMD ["node", "server.js"]
```

`next.config.ts`'te `output: 'standalone'` olduğunu doğrula (Railway Dockerfile deploy için gerekli).

---

## 4. CLAUDE.md Dosyalarını Güncelle

### 4a. Root CLAUDE.md
**Dosya:** `CLAUDE.md`
Şu satırları bul ve değiştir:
- `Platform: **Hibrit -- Frontend -> Vercel (fra1), Backend + AI Engine -> Railway**`
  → `Platform: **Railway** — Frontend, Backend, AI Engine, Database hepsi Railway'de`
- `Frontend deploy: push to main -> Vercel auto-deploy`
  → `Frontend deploy: push to main -> Railway auto-deploy`
- `Services: frontend (Vercel), backend (Railway), ai-engine (Railway), postgres (Railway)`
  → `Services: frontend (Railway), backend (Railway), ai-engine (Railway), postgres (Railway)`

### 4b. Frontend CLAUDE.md
**Dosya:** `frontend/CLAUDE.md`
- `**Deploy**: Vercel (fra1 region) -- Backend + AI Engine Railway'de kaliyor`
  → `**Deploy**: Railway — tüm servisler Railway'de`

---

## 5. docs/DEPLOYMENT.md Güncelle

**Dosya:** `docs/DEPLOYMENT.md`
- "Frontend (Vercel environment variables)" → "Frontend (Railway environment variables)"
- Vercel-specific talimatları kaldır
- `NEXT_PUBLIC_API_BASE_URL` uyarısını güncelle (Railway context'ine)

---

## 6. Kod İçi Vercel Referanslarını Temizle

### 6a. Health check comment
**Dosya:** `frontend/app/api/health/route.ts`
- `Diagnostic endpoint -- tests if Vercel can reach Railway backend.`
  → `Diagnostic endpoint -- tests frontend connectivity to backend services.`

### 6b. .env.example
**Dosya:** `.env.example`
- `set BACKEND_URL in Vercel for server-side proxy instead`
  → `set BACKEND_URL in Railway for server-side proxy`

---

## 7. Skill Dosyalarını Güncelle

### 7a. u2algo-feature-builder
**Dosya:** `.claude/skills/u2algo-feature-builder/SKILL.md`
- `isRailway` pattern referanslarını kaldır (artık her yerde Railway)
- Vercel referanslarını Railway ile değiştir

### 7b. u2algo-deploy
**Dosya:** `.claude/skills/u2algo-deploy/SKILL.md`
- Zaten "NEVER use Vercel" diyor — bu doğru
- Hibrit mimari referansı varsa "tamamen Railway" olarak güncelle

### 7c. context-dashboard
**Dosya:** `.claude/skills/context-dashboard/SKILL.md`
- `vercel` plugin referansını kaldır (Vercel plugin artık kullanılmıyor)

---

## 8. Stale Docs Temizliği

Bu dosyalar artık tarihsel arşiv. İçlerindeki bilgi artık geçersiz:
- `docs/superpowers/specs/2026-04-04-vercel-migration-prompt.md`
- `docs/superpowers/specs/2026-04-04-vercel-migration-design.md`
- `docs/superpowers/plans/2026-04-04-vercel-migration.md`

Dosyaların en başına bu notu ekle:
```markdown
> ⚠️ **ARCHIVED** — Bu belge artık geçersizdir. Vercel hesabı kapatılmış, tüm servisler Railway'e taşınmıştır (2026-04-10).
```

---

## 9. CI Pipeline Doğrulama

**Dosya:** `.github/workflows/ci.yml`
- Frontend deploy adımının `railway up --service frontend` kullandığını doğrula (lines ~251)
- Bu zaten doğru olmalı — Vercel'e deploy eden bir adım varsa kaldır
- Eğer Vercel webhook veya Vercel CLI komutu varsa kaldır

---

## 10. Terminal Prompts Güncelle

**Dosya:** `docs/terminal-prompts/FRONTEND.md`
- `isRailway` referanslarını (lines 122, 131) kaldır
- Vercel referanslarını Railway ile değiştir

---

## DOĞRULAMA ADIMLARI

```bash
# 1. Build hatasız geçmeli
npx next build

# 2. Vercel referansı kalmamalı (docs/migration arşivleri hariç)
grep -ri "vercel" --include="*.ts" --include="*.tsx" --include="*.json" frontend/ | grep -v node_modules | grep -v ".next" | grep -v package-lock

# 3. @vercel/analytics kaldırılmış olmalı
cat frontend/package.json | grep vercel

# 4. railway.toml mevcut olmalı
cat frontend/railway.toml

# 5. Health check çalışmalı
# npm run dev sonrası: curl http://localhost:3001/api/health
```

---

**Öncelik: 1 (analytics kaldır) → 2 (vercel config sil) → 3 (railway.toml) → 4-5 (docs) → 6-10 (temizlik)**
