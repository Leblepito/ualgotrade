# syntax=docker/dockerfile:1

FROM node:20-alpine AS base

# --- Dependencies ---
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --legacy-peer-deps

# --- Build ---
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
# Cache-bust: changing this ARG forces Docker to re-copy files
ARG CACHE_BUST=1
COPY . .

# Build args become env vars at build time so NEXT_PUBLIC_* get inlined
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL

# Backend URL for the catch-all API proxy (server-side, runtime)
# On Railway this uses internal networking; override via Railway Variables if needed.
# Accepts either BACKEND_INTERNAL_URL or BACKEND_URL (Railway convention).
ARG BACKEND_INTERNAL_URL
ARG BACKEND_URL
ENV BACKEND_INTERNAL_URL=$BACKEND_INTERNAL_URL
ENV BACKEND_URL=$BACKEND_URL

RUN npm run build

# --- Runtime ---
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

# Railway sets PORT dynamically; Next.js standalone reads it automatically.
# Default to 3000 so the container also works outside Railway.
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000
EXPOSE ${PORT}

CMD ["node", "server.js"]
