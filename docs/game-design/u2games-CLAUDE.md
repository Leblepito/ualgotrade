# Leblepitoz — 3D Rooster Battle RPG

## Overview
Leblepitoz is a standalone 3D rooster battle RPG game. PWA + Mobile.
Previously part of u2Algo trading platform — now independent.

## Quick Start
```bash
npm install                    # Install dependencies
npm run dev                    # Dev server (http://localhost:3000)
npm run build                  # Production build
npx tsc --noEmit               # Type check
```

## Tech Stack
- **Framework**: Next.js 16 + React 19 + TypeScript 5.9
- **3D Engine**: Three.js (React Three Fiber) — open world
- **2D Engine**: Phaser 3.90 — battle scenes
- **Styling**: Tailwind CSS 4
- **State**: Zustand (lightweight, SSR-safe)
- **Backend**: Supabase (auth + PostgreSQL + realtime + storage)
- **3D Assets**: Meshy.ai + Blender 5.1
- **Deploy**: Vercel (web) + Capacitor (mobile)

## Project Structure
```
src/
  app/                        # Next.js App Router
    page.tsx                  # Landing / lobby
    game/page.tsx             # Main 3D world entry
    battle/page.tsx           # Phaser battle screen
    story/page.tsx            # Story mode
    create/page.tsx           # Character creation
  components/
    ui/                       # Base UI (shadcn/ui style)
    game/                     # Game HUD, panels, overlays
    rooster/                  # Rooster card, creator, stats, model
    world/                    # 3D world (zones, NPCs, environment)
    battle/                   # Battle UI (HP bars, move buttons, effects)
    story/                    # Story components (dialogue, cultural cards)
  lib/
    engine/                   # Pure game logic (NO UI, NO framework deps)
      battle.ts               # Turn-based battle engine
      breeds.ts               # 10 breed definitions + stats
      skills.ts               # 30 skills (Dragon/Tiger/Phoenix paths)
      equipment.ts            # Equipment catalog + durability
      economy.ts              # Currency: earn/spend/balance
      npcs.ts                 # NPC dialog + shop + schedule
      quests.ts               # Quest system + objectives
      zones.ts                # Zone definitions + connections
    supabase/                 # Supabase client, hooks, types
    store/                    # Zustand stores (game state, UI state)
    i18n/                     # Internationalization (EN, TR, TH)
    utils/                    # Helpers (random, format, storage)
  scenes/                     # Phaser scenes
    BattleScene.ts            # Turn-based battle (800x480)
    StoryScene.ts             # Story cutscenes
  assets/
    models/                   # GLB 3D models (Meshy.ai generated)
    audio/                    # WebAudio SFX + music
public/
  manifest.json               # PWA manifest
  icons/                      # App icons (192, 512)
supabase/
  migrations/                 # Database schema SQL
  functions/                  # Edge functions (server logic)
```

## Game Mechanics
- **10 Breeds**: Shamo, Aseel, Thai Game, Silkie, Ogye, Betong, Onagadori, Malay, Cochin, Sumatra
- **5 Stats**: STR, AGI, CHA, WIS, VIT (1-100 scale)
- **6 Battle Moves**: Peck, Wing Strike, Heavy Kick, Dodge, Taunt, Fury
- **30 Skills**: Dragon (offense), Tiger (defense), Phoenix (support) — 10 each, 5 tiers
- **Equipment**: Spur (offensive) + Armor (defensive) + 3 accessories
- **Economy**: In-game currency for items, equipment, food
- **Zones**: Village, Market, Arena (MVP) — 5 more in v2
- **NPCs**: Sensei Tanaka, Madame Mei, Arena Master (MVP)
- **Story**: 3 chapters — Kanchanaburi, Bangkok, Bali (MVP)

## Design System
```
Primary:      #00f0ff (cyan)
Success:      #00ff88 (green)
Danger:       #ff3366 (red)
Warning:      #ffaa00 (amber)
Background:   #000000 (black)
Glass panel:  bg-slate-900/60 backdrop-blur-xl border border-white/10
Glass card:   bg-slate-800/40 hover:border-cyan-500/30
Text gradient: from-cyan-400 via-blue-500 to-purple-600
Corners:      rounded-xl
```

## Key Rules
- **lib/engine/ is PURE** — no React, no DOM, no framework imports. Just TypeScript logic.
- **All 3D via R3F** — no raw Three.js in components. Use @react-three/fiber + @react-three/drei.
- **Phaser only for battle** — 2D battle scene. Everything else is React + Three.js.
- **SSR-safe** — no `window`/`localStorage` at top level. Guard with `typeof window`.
- **Mobile-first** — touch controls, 44px min tap targets, virtual joystick.
- **PWA** — manifest.json, service worker, offline-capable.
- **Oyun parasi sanal para** — always label as "game coins", not real money.

## Supabase Tables
```sql
-- characters (rooster data)
characters (id, user_id, name, breed, gender, stats JSONB, appearance JSONB, 
            level, xp, zone_id, position JSONB, needs JSONB, created_at)

-- equipment catalog (admin)
equipment_catalog (item_id, slot, name, rarity, price, stat_bonus JSONB, 
                   required_level, description)

-- player inventory
inventory (id, character_id, item_id, equipped, durability, purchased_at)

-- quest progress
quest_progress (id, character_id, quest_id, status, progress JSONB, 
                xp_rewarded, coin_rewarded, started_at, completed_at)

-- economy
wallet (user_id, balance, updated_at)
transactions (id, user_id, amount, type, description, created_at)
```

## Available AI Tools
- **Meshy.ai**: 3D model generation (prompt → GLB)
- **Blender 5.1**: Animation, rigging, physics
- **21st.dev MCP**: UI component generation
- **Superagent MCP**: Automation workflows
- **Context7 MCP**: Framework documentation

## MVP Phases
1. **Phase 0**: Scaffold + config + Supabase setup
2. **Phase 1**: Core engine (battle, breeds, skills, equipment)
3. **Phase 2**: 3D World (R3F, 3 zones, NPCs, movement)
4. **Phase 3**: Battle + Story (Phaser scene, 3 chapters)
5. **Phase 4**: Polish + PWA (touch, sound, offline, performance)
6. **Phase 5**: Launch (SEO, analytics, beta test)
