# Phase 0 — Leblepitoz Proje Scaffold Prompt

Bu prompt'u local VSCode Claude Code terminalinde u2Games dizininde calistir.

---

## Prompt (Kopyala-Yapistir)

```
CLAUDE.md dosyasini oku. Leblepitoz oyun projesini sifirdan kur:

1. Next.js 16 + React 19 + TypeScript projesi olustur:
   npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir
   
2. Ek bagimliliklar kur:
   npm install @react-three/fiber @react-three/drei three phaser zustand @supabase/supabase-js
   npm install -D @types/three

3. Tailwind 4 + design system kur:
   - globals.css'e glass-panel, glass-card, text-gradient utility class'lari ekle
   - Design tokens: cyan #00f0ff, green #00ff88, red #ff3366, amber #ffaa00
   - Dark theme (bg-black, text-white default)

4. Klasor yapisini olustur:
   src/components/ui/
   src/components/game/
   src/components/rooster/
   src/components/world/
   src/components/battle/
   src/components/story/
   src/lib/engine/
   src/lib/supabase/
   src/lib/store/
   src/lib/i18n/
   src/lib/utils/
   src/scenes/
   src/assets/models/
   src/assets/audio/
   public/icons/

5. PWA manifest olustur (public/manifest.json):
   - name: "Leblepitoz"
   - short_name: "Leblepitoz"
   - theme_color: "#00f0ff"
   - background_color: "#000000"
   - display: "standalone"
   - orientation: "portrait"

6. Supabase client setup (src/lib/supabase/client.ts):
   - createBrowserClient with env vars
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_ANON_KEY

7. Zustand store skeleton (src/lib/store/game-store.ts):
   - gameState: 'lobby' | 'world' | 'battle' | 'story' | 'menu'
   - activeRooster: Rooster | null
   - currency: number
   - setGameState, setActiveRooster, addCurrency, spendCurrency

8. Landing page (src/app/page.tsx):
   - Hero section: "Leblepitoz" baslik, 3D rooster preview (placeholder)
   - "Play Now" CTA button → /game
   - Feature cards: Battle, Explore, Collect
   - Dark theme, glassmorphism design

9. tsconfig paths:
   "@/*" → "src/*"

10. .env.example olustur:
    NEXT_PUBLIC_SUPABASE_URL=
    NEXT_PUBLIC_SUPABASE_ANON_KEY=
    NEXT_PUBLIC_MESHY_API_KEY=

11. .gitignore'a ekle:
    .env.local
    node_modules/
    .next/
    out/

12. npm run build ile dogrula — 0 hata olmali.

13. Commit: "feat: initial Leblepitoz project scaffold"
```

---

## Phase 0 Sonrasi Kontrol Listesi
- [ ] `npm run dev` calisir (localhost:3000)
- [ ] `npm run build` basarili
- [ ] Landing page gorunur (dark theme, glassmorphism)
- [ ] Klasor yapisi CLAUDE.md'deki gibi
- [ ] PWA manifest mevcut
- [ ] Supabase client dosyasi mevcut
- [ ] Zustand store skeleton mevcut
- [ ] .env.example mevcut
