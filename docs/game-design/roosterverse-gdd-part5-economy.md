# RoosterVerse GDD — Part 5: Economy, Multiplayer, Art Bible & Roadmap

---

## 12. Economy (u2Coin)

### 12.1 Currency: u2Coin (Sanal Para / Oyun Parasi)
u2Coin is the virtual in-game currency shared across the u2Algo platform. NOT real money.

### 12.2 Income Sources
| Source | Amount | Frequency |
|--------|--------|-----------|
| Battle Win (Easy) | 50 u2c | Per battle |
| Battle Win (Normal) | 100 u2c | Per battle |
| Battle Win (Hard) | 200 u2c | Per battle |
| Battle Loss | 10 u2c | Per battle |
| Quest Complete | 50-1000 u2c | Per quest |
| Daily Login Bonus | 25 u2c | Once/day |
| Betting Payout (win) | Bet × 2.0 | Per correct bet |
| Tournament Prize (1st) | 5000 u2c | Per tournament |
| Tournament Prize (2nd) | 2500 u2c | Per tournament |
| Tournament Prize (3rd) | 1000 u2c | Per tournament |

### 12.3 Spending
| Category | Price Range | Examples |
|----------|------------|---------|
| Care (Feed) | 5-200 u2c | Rice Ball (5), Phoenix Soup (100) |
| Care (Bathe) | 10 u2c | Fixed |
| Equipment (Common) | 100-320 u2c | Iron Spur, Bamboo Armor |
| Equipment (Uncommon) | 320-500 u2c | Leather Wrap |
| Equipment (Rare) | 750-900 u2c | Ember Spur, Iron Plating |
| Equipment (Epic) | 2,500-3,000 u2c | Void Spur, Dragon Scale |
| Equipment (Legendary) | 4,500-5,000 u2c | Thunderstrike, Celestial Plate |
| Arena Bet | 0-1,000 u2c | Per match |
| Equipment Repair | 20% of original | When durability = 0 |

### 12.4 Food Items (12)
| Item | Price | Hunger | Energy | Happiness | Stat Boost | Origin Zone |
|------|-------|--------|--------|-----------|-----------|-------------|
| Rice Ball | 5 | +25 | +5 | — | — | Village |
| Bamboo Shoot | 8 | +20 | +10 | — | +1 AGI | Forest |
| Temple Incense Tea | 15 | +10 | +30 | — | +2 WIS | Temple |
| River Fish | 10 | +35 | +5 | — | +1 STR | River |
| Golden Rice | 12 | +30 | +10 | — | +1 VIT | Paddies |
| Hot Spring Egg | 20 | +20 | +20 | +20 | +2 CHA | Onsen |
| Night Market Skewer | 15 | +25 | — | +25 | +2 STR | Market |
| Arena Power Drink | 25 | +10 | +40 | — | +3 STR | Arena |
| Sakura Mochi | 30 | +15 | +5 | +35 | +3 CHA | Village |
| Dragon Fruit | 50 | +40 | +20 | +20 | +4 VIT | Rare drop |
| Phoenix Feather Soup | 100 | +50 | +50 | +50 | +5 VIT | Legendary |
| Emperor's Feast | 200 | +60 | +40 | +40 | +5 ALL | Legendary |

### 12.5 Economy Balance Targets
```
New player first day:   Earn ~500 u2c, Spend ~200 u2c
Active player per week: Earn ~5,000 u2c, Spend ~3,000 u2c
Goal: Common gear = 1-2 days, Legendary = 2-3 weeks of active play
Sink: Equipment repair + food + betting losses
```

---

## 13. Multiplayer System

### 13.1 Architecture
```
Client ──WebSocket──→ Backend Hub ──→ Zone State
  ↑                                      ↓
  └──────── Broadcast ←─────────── All Clients in Zone
```

### 13.2 Protocol Messages

**Client → Server**:
| Type | Payload | Rate |
|------|---------|------|
| `move` | `{pos: [x,y,z], rot: number, anim: AnimationState}` | 30fps |
| `emote` | `{emoteId: string}` | 1/2s |
| `chat` | `{text: string}` | 1/s |
| `zone-enter` | `{zoneId: Zone}` | On transition |
| `identify` | `{name, breed, level, appearance}` | On connect |
| `ping` | — | 30s |

**Server → Client**:
| Type | Payload | When |
|------|---------|------|
| `welcome` | `{clientId, zone}` | On connect |
| `world-state` | `{players: PlayerSnapshot[], tick}` | Initial sync |
| `player-join` | `{player}` | New player enters zone |
| `player-leave` | `{playerId}` | Player exits zone |
| `player-move` | `{playerId, pos, rot, anim}` | Movement broadcast |
| `chat-msg` | `{senderId, name, text}` | Chat message |
| `emote` | `{playerId, emoteId}` | Emote broadcast |
| `pong` | — | Keepalive response |

### 13.3 Limits
- Max players per zone: 50
- Message rate limit: 30 moves/s, 1 chat/s, 1 emote/2s
- Keepalive timeout: 30 seconds
- Reconnect: automatic with state recovery

### 13.4 Emotes
| Emote | Animation | Trading Reference |
|-------|-----------|-------------------|
| Dance | Victory dance loop | Bull market celebration |
| Sit | Sitting idle | Waiting for entry |
| Wave | Wing wave | Market greeting |
| Cheer | Jump + crow | Profit taking |
| Taunt | Strut aggressively | Bear market challenge |
| Sleep | Eyes closed, ZZZ | Market closed |

### 13.5 Clan System
| Feature | Status | Description |
|---------|--------|-------------|
| Clan Creation | Implemented | Name, tag, description, max 50 members |
| Clan Roles | Implemented | Leader, Officer, Member |
| Clan Chat | Implemented | Private channel |
| Clan War | Implemented | Bracket tournament (best-of-3) |
| Clan Bank | Planned | Shared u2Coin pool |
| Clan Perks | Planned | Shared buffs for members |

### 13.6 Tournament System
- **Format**: 8 or 16 player single-elimination bracket
- **Rounds**: Best of 3
- **Registration**: u2Coin entry fee (returned to losers minus 10%)
- **Prize Pool**: Entry fees × 90% distributed (50% / 30% / 20%)
- **Spectating**: Other players can watch live + bet on outcome

---

## 14. Art Bible

### 14.1 Visual Style
```
Style:        Voxel-inspired low-poly 3D (Meshy.ai generated)
Palette:      Warm + saturated, Southeast Asian inspired
Lighting:     Dynamic per zone (day/night cycle)
Perspective:  Third-person (camera: distance 8, height +3, orbit)
UI Style:     Glassmorphism (backdrop-blur, semi-transparent panels)
```

### 14.2 Color Palette
```
PRIMARY ACCENT:     #00f0ff (Cyan)        — UI highlights, selection
SUCCESS/BULLISH:    #00ff88 (Green)       — Health, wins, positive
DANGER/BEARISH:     #ff3366 (Red/Pink)    — Damage, losses, alerts
WARNING:            #ffaa00 (Amber)       — Caution, energy low
MUTED TEXT:         #94a3b8 (Slate)       — Secondary info
HEADINGS:           #ffffff (White)       — Primary text
BACKGROUND:         #000000 (Black)       — App background
GLASS PANEL:        rgba(15,23,42,0.6)    — Panel background
GLASS BORDER:       rgba(255,255,255,0.1) — Panel border
```

### 14.3 Zone Color Themes
| Zone | Ambient | Fog | Ground | Accent |
|------|---------|-----|--------|--------|
| Niwatori Village | #FFB7C5 (pink) | #FFD6E0 | #C8A882 (tan) | #FF69B4 (hot pink) |
| Dragon Market | #FF4444 (red) | #FF8866 | #4A3728 (brown) | #FFD700 (gold) |
| Bamboo Forge | #FF8800 (orange) | #CC6600 | #3A2A1A (dark) | #FF6600 (fire) |
| Lotus Springs | #88CCFF (blue) | #AADDFF | #A0C8A0 (green) | #87CEEB (sky) |
| Rice Valley | #66CC66 (green) | #88DD88 | #8B7355 (mud) | #DAA520 (gold) |
| Mountain Temple | #9966CC (purple) | #BB88EE | #696969 (gray) | #E6E6FA (lavender) |
| Shadow Temple | #330033 (dk purple) | #440044 | #1A1A1A (black) | #8B008B (magenta) |
| Dragon Peak | #CCE5FF (ice blue) | #FFFFFF | #E8E8E8 (snow) | #00BFFF (deep sky) |

### 14.4 UI Components
```
Cards:       bg-white/[0.03] border border-white/[0.06] rounded-xl
Buttons:     bg-gradient-to-r from-[#00f0ff] to-[#0080ff] rounded-xl
Glass:       backdrop-blur-xl bg-slate-900/60 border-white/10
HP Bar:      Green (#00ff88) → Yellow (#ffaa00) → Red (#ff3366)
Stamina Bar: Indigo (#6366f1)
XP Bar:      Cyan (#00f0ff)
```

### 14.5 Animation Specifications
| Animation | Duration | Easing | Trigger |
|-----------|----------|--------|---------|
| Damage Float | 1.0s | ease-out | On hit |
| Victory Bounce | 0.6s | ease-in-out, loop | Battle win |
| Defeat Fall | 0.8s | ease-in | Battle loss |
| Stat Fill | 0.8s | ease-out | Level up |
| Level Up Glow | 1.5s | ease-in-out, loop | Level up overlay |
| Combo Pulse | 0.3s | ease-in-out | Combo hit |
| Fade In | 0.25s | ease-out | Screen transition |
| Chapter Intro | 0.6s | ease-out | Story chapter start |
| Story Glow | 2.0s | ease-in-out, loop | Map markers |
| Card Flip | 0.5s | ease-in-out | Cultural card tap |

### 14.6 Sound Design (Programmatic WebAudio)
| Sound | Type | Frequency | Duration |
|-------|------|-----------|----------|
| Hit | Sine | 300→600 Hz | 80ms |
| Miss | Triangle | 400→200 Hz | 100ms |
| Critical | Square | 200→800 Hz | 150ms |
| Dodge | Sine | 600→900 Hz | 60ms |
| Combo | Sine chord | 440/550/660 Hz | 3×70ms |
| Victory | Sine arpeggio | 523/659/784/1047 Hz | 4×120ms |
| Defeat | Sawtooth | 400→80 Hz | 500ms |
| Button Click | Sine | 1000 Hz | 30ms |

### 14.7 3D Asset Inventory
| Category | Count | Format | Source |
|----------|-------|--------|--------|
| Rooster Breeds | 8 ready, 2 needed | GLB | Meshy.ai |
| Equipment | 7 | GLB | Meshy.ai |
| Structures | 5 | GLB | Meshy.ai |
| Nature/Vegetation | 5 | GLB | Meshy.ai |
| **Total** | **25 ready** | | |

**Missing Assets**:
- Aseel breed model (needed)
- Thai Game breed model (needed)
- NPC character models (8 needed — currently rendered as colored shapes)
- Food item icons (12 needed)
- Equipment upgrade VFX
- Zone-specific ambient sound loops

---

## 15. Roadmap

### 15.1 Current State (v1.0 — Implemented)
- [x] 10 breed system with stats + appearances
- [x] Character creation wizard
- [x] 3D open world with 8 zones
- [x] Turn-based battle engine (Phaser)
- [x] 30-skill tree (Dragon/Tiger/Phoenix)
- [x] Equipment system (spur + armor + accessories)
- [x] NPC dialog + shop + schedule
- [x] Quest system (story + daily + NPC chain)
- [x] Breeding with genetics + rare traits
- [x] Multiplayer WebSocket (move, chat, emote)
- [x] Clan system + clan war
- [x] Arena ranking (ELO)
- [x] Tournament brackets
- [x] Story mode (5 chapters, Southeast Asia)
- [x] Meshy.ai 3D model integration
- [x] u2Coin economy integration

### 15.2 v1.1 — Quality & Polish (Next)
- [ ] Remaining breed models (Aseel, Thai Game)
- [ ] NPC character 3D models (replace colored shapes)
- [ ] Food item icons (UI sprites)
- [ ] Sound effect loops per zone
- [ ] Mobile virtual joystick optimization
- [ ] Tutorial/onboarding flow for new players
- [ ] Achievement badges system
- [ ] Daily challenge system
- [ ] Equipment upgrade path (enhance existing items)

### 15.3 v2.0 — Content Expansion
- [ ] 4 new zones (Underwater Cave, Sky Island, Volcano, Ice Palace)
- [ ] 5 new breeds (region-specific legendaries)
- [ ] Tier 6 skills (ultimate path fusion)
- [ ] Housing system (player-owned coops)
- [ ] Pet companions (non-combat, cosmetic)
- [ ] Seasonal events (Lunar New Year, Songkran, etc.)
- [ ] Cross-server tournaments

### 15.4 v3.0 — Platform Integration
- [ ] Live market data in trading quests (real BTC/ETH prices)
- [ ] Bot performance → rooster buffs (real trading = game rewards)
- [ ] NFT rooster export (optional, blockchain)
- [ ] Mobile native app (React Native wrapper)
- [ ] Spectator mode with live betting
- [ ] Content creator tools (custom quests/zones)

---

## 16. Appendices

### A. File Map (Developer Quick Reference)
```
Frontend 3D World:
  frontend/components/rooster-world/    → 64 files, 10 subdirs
  frontend/lib/rooster-world/           → 25 files (engine)
  frontend/app/education/games/rooster-world/page.tsx → Entry

Games Arena:
  games/components/rooster/             → 10 files (UI)
  games/lib/rooster/                    → 12 files (battle engine)
  games/lib/scenes/RoosterArenaScene.ts → Phaser scene
  games/app/rooster-arena/page.tsx      → Arena entry

Backend:
  backend/.../RoosterWorldController.cs → 30+ endpoints
  database/postgres/056_rooster_world.sql
  database/postgres/057_rooster_food_npc.sql

Assets:
  frontend/public/models/rooster-world/ → 25 GLB models
```

### B. Trading Concept Mapping
| Game Mechanic | Trading Concept |
|---------------|----------------|
| Battle moves | Order types (market, limit, stop) |
| Peck (quick, low dmg) | Scalp trade |
| Heavy Kick (slow, high dmg) | Momentum trade |
| Dodge | Stop loss |
| Taunt | Market manipulation awareness |
| Fury (all-in) | YOLO/FOMO trade |
| Stats (STR/AGI/WIS) | Position size / Speed / Risk mgmt |
| Breeding | Portfolio diversification |
| Equipment | Technical indicators (tools) |
| Arena rating | Trading track record |
| Rare traits | Alpha generation |
| Need decay | Portfolio maintenance |
| Clan wars | Team trading / prop firms |
| NPC relations | Market relationships / networking |

### C. Contact
- **Platform**: https://u2algo.com
- **Games**: https://games.u2algo.com
- **School**: https://school.u2algo.com
- **GitHub**: https://github.com/Leblepito/u2Algo
