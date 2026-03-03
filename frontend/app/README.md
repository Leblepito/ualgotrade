# App Routes

Next.js 16 App Router pages. Each folder is a route segment.

## Pages

| Route | Folder | Description |
|-------|--------|-------------|
| `/` | `page.tsx` | Landing page |
| `/auth` | `auth/` | Login and registration |
| `/indicators` | `indicators/` | Technical indicators (S/R, Elliott, MSB) |
| `/signals` | `signals/` | AI trading signal history |
| `/swarm` | `swarm/` | AI Agent Swarm Dashboard |
| `/analysis` | `analysis/` | Market analysis |
| `/backtest` | `backtest/` | Strategy backtesting |
| `/bot` | `bot/` | Trading bot control |
| `/portfolio` | `portfolio/` | Portfolio performance |
| `/performance` | `performance/` | 90-day analysis |
| `/marketplace` | `marketplace/` | Indicator marketplace |
| `/pricing` | `pricing/` | Subscription plans |
| `/education` | `education/` | Trading education hub |
| `/education/school` | `education/school/` | Structured courses |
| `/education/kids` | `education/kids/` | Kids trading education |
| `/education/games/*` | `education/games/` | Interactive trading games |
| `/settings` | `settings/` | User settings |
| `/privacy-policy` | `privacy-policy/` | Privacy policy |
| `/terms-of-service` | `terms-of-service/` | Terms of service |
| `/health` | `health/` | Frontend health check |

## API Routes

| Route | Folder | Description |
|-------|--------|-------------|
| `/api/[...proxy]` | `api/[...proxy]/` | Catch-all reverse proxy to .NET backend |
| `/api/swarm` | `api/swarm/` | AI Engine swarm proxy |
| `/api/bot` | `api/bot/` | AI Engine bot proxy |
| `/api/chat` | `api/chat/` | AI chat (Claude/Gemini) |
| `/api/dr-wave` | `api/dr-wave/` | Dr. Wave AI endpoint (Claude/Gemini) |

## Other Files

| File | Description |
|------|-------------|
| `layout.tsx` | Root layout (Navbar, providers, fonts) |
| `globals.css` | Tailwind CSS + global styles |
| `manifest.ts` | PWA manifest |
| `robots.ts` | Robots.txt generation |
| `sitemap.ts` | Sitemap generation |
| `opengraph-image.tsx` | OG image generation |
| `twitter-image.tsx` | Twitter card image |
