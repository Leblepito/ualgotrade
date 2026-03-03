# Lib

Utility functions, API clients, and shared modules.

## Key Files

| File | Purpose |
|------|---------|
| `auth.ts` | Auth client — signUp, signIn, refresh, getMe, postAuthed |
| `publicEnv.ts` | `apiBaseUrl()` — returns `""` (same origin) in production, `localhost:8080` in dev |
| `swarm.ts` | API client for swarm endpoints — getSwarmStatus, getRecentSignals, triggerScan |
| `fetcher.ts` | SWR-compatible data fetcher |
| `site.ts` | Site metadata (name, URL, description) |
| `schemas.ts` | Zod validation schemas (auth forms) |
| `cn.ts` | Tailwind CSS class merge utility |
| `design-tokens.ts` | Design system tokens |
| `drawings.ts` | Chart drawing persistence |
| `notifications.ts` | Browser notification helpers |
| `game-engine.ts` | Trading game engine logic |
| `kids-slides.json` | Kids education slide data |

## i18n

| File | Purpose |
|------|---------|
| `i18n/translations.ts` | Translation strings for 6 locales (EN, TR, TH, AR, RU, ZH) |
| `i18n/context.tsx` | React context for language switching |
