# RoosterVerse — Game Design Document

**Version**: 1.0
**Date**: 2026-03-30
**Studio**: Leblepito / u2Algo
**Platform**: Web (Desktop + Mobile)
**Engine**: Three.js (3D World) + Phaser 3.90 (Arena Battles)
**URL**: https://u2algo.com/education/games/rooster-world

---

## 1. Game Overview

### 1.1 Concept
RoosterVerse is a 3D educational MMORPG where players create, raise, and battle roosters while learning real-world trading concepts. Every game mechanic maps to a trading principle — battle moves teach candlestick patterns, breeding teaches portfolio diversification, quests teach risk management.

### 1.2 Genre
- Trading Education + Battle RPG + Breeding Sim + MMORPG

### 1.3 Target Audience
- Age: 14-45
- Primary: Crypto trading beginners wanting to learn through play
- Secondary: Gaming enthusiasts who enjoy breeding/battle RPGs
- Tertiary: Educators looking for interactive trading curriculum

### 1.4 Core Loop
```
Create Rooster → Care & Train → Arena Battle → Earn u2Coin
      ↑                                              ↓
   Breed New ← Level Up ← Equip Items ← Shop & Quests
```

### 1.5 Unique Selling Points
- **Learn-by-Playing**: Every mechanic has a real trading equivalent
- **AI-Generated 3D Models**: Meshy.ai creates unique rooster models per breed
- **Live Economy**: u2Coin virtual currency integrated with the trading platform
- **Southeast Asian Lore**: 10 historical breeds from Japan, Korea, Thailand, Indonesia, India
- **Multiplayer**: Real-time world with chat, clans, tournaments

### 1.6 Platform & Tech Requirements
- **Browser**: Chrome 90+, Firefox 88+, Safari 15+, Edge 90+
- **WebGL**: Required (2.0 preferred, 1.0 fallback)
- **Mobile**: Touch-aware, virtual joystick, 44px min tap targets
- **Network**: WebSocket for multiplayer (graceful offline fallback)

---

## 2. Technical Architecture

### 2.1 Stack Overview
```
┌─────────────────────────────────────────────────────┐
│                    CLIENT (Browser)                  │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────┐  │
│  │  Three.js     │  │  Phaser 3.90 │  │  React 19 │  │
│  │  3D World     │  │  Arena Battle│  │  UI/HUD   │  │
│  └──────┬───────┘  └──────┬───────┘  └─────┬─────┘  │
│         └─────────────────┼────────────────┘        │
│                     Next.js 16 App Router            │
├─────────────────────────────────────────────────────┤
│                     BFF API Routes                   │
│  /api/rooster-world/* → Backend Proxy                │
│  /api/meshy → 3D Model Generation                    │
├─────────────────────────────────────────────────────┤
│              BACKEND (.NET 9 / C# 13)                │
│  RoosterWorldController (30+ endpoints)              │
│  PostgreSQL 15 (8 tables, 59 migrations)             │
├─────────────────────────────────────────────────────┤
│              AI ENGINE (Python 3.12 / FastAPI)       │
│  Dr. Wave AI Tutor (Gemini)                          │
│  Trading Quest Logic                                 │
├─────────────────────────────────────────────────────┤
│              EXTERNAL SERVICES                       │
│  Meshy.ai (3D models) │ Binance (market data)        │
│  Stripe (payments)    │ WebSocket (multiplayer)       │
└─────────────────────────────────────────────────────┘
```

### 2.2 Codebase Metrics
| Component | Files | Lines | Location |
|-----------|-------|-------|----------|
| Frontend Components | 64 | 17,536 | `frontend/components/rooster-world/` |
| Frontend Lib | 25 | 8,112 | `frontend/lib/rooster-world/` |
| Games Components | 10 | 2,000 | `games/components/rooster/` |
| Games Lib | 12 | 3,500 | `games/lib/rooster/` |
| Backend Controller | 1 | 500+ | `backend/.../RoosterWorldController.cs` |
| Database | 2 | 250 | `database/postgres/056-057` |
| 3D Assets | 25 | — | `frontend/public/models/rooster-world/` |
| **Total** | **139** | **~32,000** | |

### 2.3 Entry Points
| Mode | URL | Engine | Description |
|------|-----|--------|-------------|
| 3D World | `/education/games/rooster-world` | Three.js (R3F) | Open world MMORPG |
| Arena Battle | `/rooster-arena` (games app) | Phaser 3.90 | Turn-based PvP |
| Story Mode | `/rooster-arena` (story tab) | Phaser 3.90 | 5-chapter campaign |

### 2.4 Database Schema (8 tables)
```sql
rv_character          -- Rooster data (stats, appearance, position, needs)
rv_accessory_catalog  -- Equipment definitions (admin-managed)
rv_inventory          -- Player-owned items (equipped/unequipped)
rv_family             -- Breeding lineage (parent1, parent2, child)
rv_egg                -- Incubating eggs (rarity, hatch timer)
rv_quest_progress     -- Quest state (active/completed/abandoned)
rv_food_item          -- Consumable food catalog (12 items seeded)
rv_npc                -- NPC master data (dialog, inventory, schedule)
```

### 2.5 API Endpoints (30+)
| Category | Endpoints | Auth |
|----------|-----------|------|
| Character | GET/POST character, stats, save-position | JWT |
| Care | POST care (feed/bathe/rest/play) | JWT |
| Shop | GET shop, POST buy, GET/POST inventory, equip | JWT |
| Arena | POST find-match, GET matches, POST bet, GET leaderboard | JWT |
| Breeding | GET eggs, POST breed, POST hatch | JWT |
| Food | GET food, POST buy | JWT |
| NPC | GET npcs, POST interact | JWT |
| Quests | GET quests, POST accept/complete | JWT |
| Multiplayer | WS /ws/rooster-world | JWT |
