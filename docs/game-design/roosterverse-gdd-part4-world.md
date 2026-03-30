# RoosterVerse GDD — Part 4: World, Zones, NPCs & Quests

---

## 8. World Design

### 8.1 World Map Overview
```
                    ┌─────────────────┐
                    │   Dragon Peak   │
                    │   (Lv20+ Snow)  │
                    └────────┬────────┘
                             │
        ┌────────────┐       │       ┌────────────────┐
        │ Mountain   │───────┼───────│  Lotus Springs  │
        │ Temple     │       │       │  (Lv1+ Onsen)   │
        │ (Lv10+)    │       │       └────────────────┘
        └────────────┘       │
                    ┌────────┴────────┐
                    │  NIWATORI VILLAGE│
                    │  (Spawn, Lv1+)  │
                    └────────┬────────┘
              ┌──────────────┼──────────────┐
              │              │              │
     ┌────────┴───┐  ┌──────┴─────┐  ┌─────┴────────┐
     │Dragon Market│  │ Rice Valley │  │ Bamboo Forge │
     │(Lv1+ Night) │  │ (Lv1+ Farm) │  │ (Lv5+ Smith) │
     └─────────────┘  └────────────┘  └──────────────┘
                             │
                    ┌────────┴────────┐
                    │ Shadow Temple   │
                    │ (Lv20+ Dark)    │
                    └─────────────────┘
                             │
                    ┌────────┴────────┐
                    │  Phoenix Arena  │
                    │  (PvP Hub)      │
                    └─────────────────┘
```

### 8.2 Zone Details

#### Zone 1: Niwatori Village (Spawn)
```
Level: 1+
Theme: Japanese sakura village
Ambiance: Pink fog (#FFB7C5), cherry blossom petals
Ground: Tan (#C8A882), stone paths
Music: sakura_breeze
NPC: Sensei Tanaka (trainer)
Structures: Wooden houses, stone lanterns, shrine path
Vegetation: 12 sakura trees, 6 bamboo bushes, 20 flower patches
Trading Lesson: "First position — start small, observe the market"
```

#### Zone 2: Dragon Market (Night Market)
```
Level: 1+
Theme: Chinese night market — red lanterns, silk, steam
Ambiance: Red glow (#FF4444), fog (#FF8866)
Ground: Cobblestone, wet reflections
Music: market_hustle
NPC: Madame Mei (merchant)
Structures: Stalls, silk curtains, hanging lanterns
Vegetation: Potted plants, hanging vines
Trading Lesson: "Supply and demand — read the order book"
```

#### Zone 3: Bamboo Forge (Smithy)
```
Level: 5+
Theme: Korean mountain smithy
Ambiance: Orange glow (#FF8800), fog (#CC6600)
Ground: Dark stone, ember patches
Music: forge_hammer
NPC: Master Kang (blacksmith)
Structures: Forge with anvil, bamboo fence, storage hut, cooling barrel
Vegetation: 25 dense bamboo, 10 ferns, 8 moss patches
Trading Lesson: "Forging tools — technical indicators are your weapons"
```

#### Zone 4: Lotus Springs (Onsen)
```
Level: 1+
Theme: Japanese hot springs — lotus flowers, steam
Ambiance: Blue (#88CCFF), misty fog (#AADDFF)
Ground: Warm stone, shallow pools
Music: spring_serenity
NPC: Nurse Hana (healer)
Structures: Hot spring pool, changing screen, stone path
Vegetation: 15 lotus flowers, 12 reeds, 5 weeping willows
Trading Lesson: "Recovery — managing drawdown and emotional state"
```

#### Zone 5: Rice Valley (Farmland)
```
Level: 1+
Theme: SE Asian countryside — terraced paddies
Ambiance: Green (#66CC66), warm afternoon
Ground: Muddy paths, water channels
Music: valley_birds
NPC: Farmer Han (food merchant)
Structures: Water mill, terraced fields, wooden bridge
Vegetation: Rice paddies, palm trees, water buffaloes (ambient)
Trading Lesson: "Harvest what you plant — compounding returns"
```

#### Zone 6: Mountain Temple (Sacred)
```
Level: 10+
Theme: Ancient temple, mystical caves
Ambiance: Purple (#9966CC), incense wisps
Ground: Stone steps, mossy bricks
Music: temple_bell
NPC: Sage Ryuu (quest master)
Structures: Temple gates, bell tower, meditation pavilion
Vegetation: Ancient trees, hanging vines, glowing moss
Trading Lesson: "Patience — the turtle beats the hare in trading"
```

#### Zone 7: Shadow Temple (Dark)
```
Level: 20+
Theme: Dark crypt, treasure, danger
Ambiance: Purple-black (#330033), eerie particles
Ground: Cracked stone, dark water pools
Music: shadow_whisper
NPC: Shadow Monk (dark trainer)
Structures: Ruined pillars, treasure chests, spider webs
Vegetation: Dead trees, glowing mushrooms, hanging chains
Trading Lesson: "Risk vs reward — high reward comes with high risk"
```

#### Zone 8: Dragon Peak (Mountain Summit)
```
Level: 20+
Theme: Snowy mountain shrine
Ambiance: White-blue (#CCE5FF), snowfall particles
Ground: Snow-covered stone, ice patches
Music: peak_wind
NPC: Hermit Ko (sage)
Structures: Mountain shrine, eagle roosts, frozen waterfalls
Vegetation: Snow-covered pines, ice crystals
Trading Lesson: "Bird's eye view — multi-timeframe analysis"
```

### 8.3 Zone Environment Components
| File | Purpose | Used By |
|------|---------|---------|
| `Ground.tsx` | Terrain generation + collision | All zones |
| `Skybox.tsx` | Sky/atmosphere | All zones |
| `Lighting.tsx` | Dynamic lights per zone | All zones |
| `Vegetation.tsx` | Trees, bushes, flowers | All zones |
| `DayNightCycle.tsx` | Time progression (6am-9pm) | All zones |
| `Particles.tsx` | Sakura petals, fireflies, dust, snow | Per zone |
| `NPCs.tsx` | NPC batch rendering + awareness | All zones |

### 8.4 3D Environment Assets
| Model | File | Placement |
|-------|------|-----------|
| Temple | `temple.glb.bin` | Mountain Temple, Shadow Temple |
| Lantern | `lantern.glb.bin` | Village, Market, Springs |
| Chicken Coop | `chicken-coop.glb.bin` | Village, Valley |
| Torii Gate | `torii.glb.bin` | Village entrance, Temple |
| Market Stall | `market-stall.glb.bin` | Dragon Market |
| Bush | `bush.glb.bin` | All zones |
| Bamboo | `bamboo.glb.bin` | Forge, Valley |
| Pine | `pine.glb.bin` | Temple, Peak |
| Rocks | `rocks.glb.bin` | All zones |
| Sakura Tree | `sakura.glb.bin` | Village, Springs |

---

## 9. NPC System

### 9.1 NPC Overview
| NPC | Zone | Role | Special |
|-----|------|------|---------|
| Sensei Tanaka | Village | Trainer/Quest | Skill unlock, story |
| Madame Mei | Market | Merchant | Rare equipment, potions |
| Master Kang | Forge | Blacksmith | Equipment crafting, repair |
| Nurse Hana | Springs | Healer | Full need restore |
| Farmer Han | Valley | Food Merchant | All food items |
| Sage Ryuu | Temple | Quest Master | Story quests, lore |
| Shadow Monk | Shadow Temple | Dark Trainer | PvP skills, challenges |
| Arena Master | Phoenix Arena | Tournament | Ranked battles, prizes |

### 9.2 NPC Features

**Daily Schedule** (each NPC has 6 waypoints):
```
06:00 — Meditation / Morning activity
09:00 — Station (main location)
12:00 — Lunch break (moves to eating spot)
15:00 — Station (returns)
19:00 — Evening walk (social area)
21:00 — Retire (sleep location)
```

**Dialog Tree**:
```
Root Node
├── "Tell me about training" → Training Node
│   ├── "I want to train" → action: train
│   └── "What stats should I focus on?" → Info Node
├── "Show me your shop" → action: shop
├── "Tell me a story" → Lore Node
│   ├── "Tell me more" → Lore Deep Node
│   └── "Thank you" → action: close
└── "Goodbye" → action: close
```

**Relationship System** (5 levels):
| Level | Title | Discount | Unlock |
|-------|-------|----------|--------|
| 0 | Stranger | 0% | Basic dialog |
| 1 | Acquaintance | 5% | Extended dialog |
| 2 | Friend | 10% | Special quests |
| 3 | Close Friend | 15% | Rare items in shop |
| 4 | Companion | 20% | Unique equipment |

### 9.3 NPC Visual Design
| NPC | Body Color | Accent | Accessory | Personality |
|-----|-----------|--------|-----------|-------------|
| Sensei Tanaka | #2F4F4F (dk slate) | #FFB7C5 (pink) | Bamboo staff | Calm, wise, proverbs |
| Madame Mei | #8B0000 (dk red) | #FFD700 (gold) | Silk fan | Flirty, business-savvy |
| Master Kang | #4A3728 (brown) | #FF8800 (orange) | Hammer | Gruff, perfectionist |
| Nurse Hana | #F0E68C (khaki) | #ADD8E6 (lt blue) | Herb basket | Gentle, caring |
| Farmer Han | #556B2F (olive) | #DAA520 (gold) | Straw hat | Cheerful, hardworking |
| Sage Ryuu | #4B0082 (indigo) | #E6E6FA (lavender) | Prayer beads | Mysterious, cryptic |
| Shadow Monk | #1C1C1C (black) | #8B008B (purple) | Dark mask | Menacing, honorable |
| Arena Master | #B22222 (firebrick) | #FFD700 (gold) | Trophy | Loud, encouraging |

---

## 10. Quest System

### 10.1 Quest Categories
| Type | Count | Repeatable | Example |
|------|-------|-----------|---------|
| Story | 20 main | No | "Phoenix's Path" campaign |
| Daily | 8-12 pool | Yes (24h) | "Win 3 arena battles" |
| NPC Chain | 3-5 per NPC | No | "Master Kang's Challenge" |
| Trading | 10 | No | Real market concept quizzes |
| Side | 15+ | No | Exploration + lore |

### 10.2 Objective Types (17)
```
win_battles      explore_zone     talk_to_npc      buy_item
train_stat       reach_level      care_rooster      breed_rooster
complete_quest   use_skill        visit_zone        earn_gold
spend_gold       win_streak       defeat_npc        collect_item
craft_item
```

### 10.3 Story Quest Arc: "Phoenix's Path"
| # | Quest | Zone | Objectives | Reward |
|---|-------|------|-----------|--------|
| 1 | First Steps in Niwatori | Village | Talk to Sensei, Feed rooster | 100 XP, 50 gold |
| 2 | Training Begins | Village | Win 1 battle, Train STR to 15 | 150 XP, 100 gold |
| 3 | Market Expedition | Market | Buy 3 items, Talk to Mei | 200 XP, 150 gold |
| 4 | The Forge Beckons | Forge | Craft first spur, Train DEF | 250 XP, Iron Spur |
| 5 | Healing Waters | Springs | Bathe 3×, Talk to Hana | 200 XP, 100 gold |
| 6 | Valley Harvest | Valley | Buy 5 foods, Feed 10× | 300 XP, Golden Rice ×5 |
| 7 | Temple Trials | Temple | Win 3 battles, Reach Lv5 | 400 XP, Skill Point |
| 8 | Shadow Challenge | Shadow | Defeat Shadow Monk | 500 XP, Dark Amulet |
| 9 | Arena Debut | Arena | Win ranked match | 600 XP, Bronze Badge |
| 10 | Breeding Basics | Village | Breed first egg | 350 XP, Incubator |
| ... | ... | ... | ... | ... |
| 20 | Phoenix Ascension | Arena | Win tournament finals | 2000 XP, Phoenix Title |

### 10.4 NPC Quest Chains

**Master Kang Chain** (3 quests):
1. "Forge Tested I" — Craft any spur → 200 XP, Discount unlock
2. "Forge Tested II" — Craft rare+ equipment → 400 XP, Blueprint
3. "Forge Tested III" — Craft legendary → 800 XP, Unique weapon

**Sage Ryuu Chain** (3 quests):
1. "Scroll of Shadows I" — Find 3 scrolls in Shadow Temple → 300 XP
2. "Scroll of Shadows II" — Decode ancient text (trading quiz) → 500 XP
3. "Scroll of Shadows III" — Defeat temple guardian → 1000 XP, Rare trait unlock

### 10.5 Trading Quest Mini-Games
Embedded in quests — teach real trading concepts:
- **Candlestick Recognition**: Identify bullish/bearish patterns
- **Risk Calculator**: Size a position given account + risk %
- **Support/Resistance**: Mark key levels on a chart
- **Order Book Reading**: Identify buy/sell walls
- **Portfolio Balancing**: Allocate across assets

### 10.6 Quest Reward Structure
```
XP: 50-2000 (scales with difficulty)
Gold (u2Coin): 50-1000
Items: Equipment, food, consumables
Badges: Achievement icons for profile
Titles: Display name prefix ("Master", "Phoenix", etc.)
Unlocks: New zones, NPC dialog, rare shop items
```

---

## 11. Breeding System

### 11.1 Breeding Flow
```
Select Parent 1 → Select Parent 2 → Compatibility Check → Egg Created
                                                              ↓
                                                        Incubation Timer
                                                              ↓
                                                         Hatch → New Rooster
```

### 11.2 Breeding Rules
- Both parents must be owned by player
- Cooldown: 24h after last breed per parent
- Max breed count: 5 per rooster lifetime
- Different breeds +5% success bonus

### 11.3 Stat Inheritance
```
Child Stat = (Parent1 × 0.40) + (Parent2 × 0.40) + Random(-3, +8)
```

### 11.4 Appearance Inheritance
| Feature | Parent1 | Parent2 | Blend | Mutation |
|---------|---------|---------|-------|----------|
| Colors | 40% | 40% | 15% | 5% |
| Comb/Tail Style | 50% | 50% | — | — |
| Body Size | 50% | 50% | — | — |

### 11.5 Rare Traits (breeding-exclusive)
| Trait | Chance | Stat Bonus | Visual |
|-------|--------|-----------|--------|
| Golden Phoenix Gene | 2% | +5 all stats | Golden aura (#FFD700) |
| Shadow Dragon Gene | 1% | +3 STR, +8 CRIT | Dark aura (#4A0080) |
| Silk Blessing | 3% | +4 WIS, +6 CHA | Mystical aura (#E8D5F5) |
| Iron Blood | 2% | +5 DEF, +30 HP | Iron aura (#8B4513) |

### 11.6 Hatch Times
| Generation | Base Time | + Rare Trait |
|-----------|-----------|-------------|
| Gen 1 | 4 hours | +12 hours |
| Gen 2 | 8 hours | +12 hours |
| Gen 3 | 12 hours | +12 hours |
| Gen 4+ | 24 hours | +12 hours |

### 11.7 Success Rate
```
Base: 70%
+ Happiness bonus: up to +10% (both parents happiness > 80)
+ Charm bonus: up to +15% (avg CHA of parents)
+ Breed synergy: +5% (different breeds)
= Max: ~100%
```

### 11.8 Family Tree
- Tracks lineage: parent1 → child, parent2 → child
- Prevents inbreeding (cannot breed parent-child or siblings)
- Visual tree component shows 3 generations
