# RoosterVerse GDD — Part 2: Characters, Breeds & Stats

---

## 3. Character System

### 3.1 Character Creation Flow
```
Step 1: Choose Breed (10 available, 1 locked)
Step 2: Set Gender (male / female)
Step 3: Customize Appearance
  - Body Color (hex picker + 8 presets)
  - Comb Color, Tail Color, Beak Color, Leg Color
  - Feather Pattern: solid | laced | spangled | barred | mottled
  - Comb Type: single | rose | pea | walnut
  - Tail Length: short | medium | long | extra_long
  - Body Size: small | medium | large
Step 4: Name (max 30 chars)
Step 5: Confirm → Enter World
```

### 3.2 Rooster Stats (5 primary + 3 derived)

**Primary Stats** (1-100 scale, breed base + training + level + equipment):
| Stat | Abbr | Trading Equivalent | Effect |
|------|------|--------------------|--------|
| Strength | STR | Position Size | Attack power, HP contribution |
| Agility | AGI | Trade Speed | Dodge chance, crit bonus, turn order |
| Charm | CHA | Market Sentiment | NPC discounts, breeding success, social buffs |
| Wisdom | WIS | Risk Management | Stamina regen, status resistance, counter chance |
| Vitality | VIT | Portfolio Health | Max HP, recovery speed, need decay rate |

**Derived Stats** (calculated from primaries):
| Stat | Formula |
|------|---------|
| Max HP | VIT × 3 + STR + 100 |
| Crit Chance | AGI × 0.005 + WIS × 0.003 (cap 35%) |
| Dodge Chance | AGI × 0.004 + CHA × 0.002 (cap 25%) |
| Counter Chance | WIS × 0.005 (cap 20%) |

### 3.3 Rooster Needs (decay over time)
| Need | Decay Rate | Restore Method | Effect if Low |
|------|-----------|----------------|---------------|
| Hunger | -5/hour | Feed (food items) | -20% STR, -10% STA |
| Cleanliness | -3/hour | Bathe (10 u2coin) | -15% CHA, -10% social |
| Energy | -4/hour | Rest (free, time-based) | -25% AGI, can't battle |
| Happiness | -2/hour | Play (free), food, quests | -10% all stats, breeding fail |

### 3.4 Progression System
```
Level Range    Title          XP Required (cumulative)
1-10           Novice         0 — 1,350 XP
11-25          Trader         1,351 — 12,000 XP
26-50          Analyst        12,001 — 85,000 XP
51-75          Strategist     85,001 — 450,000 XP
76-100         Master         450,001 — 2,100,000 XP
```

**XP Sources**:
| Action | XP | Daily Cap |
|--------|----|-----------|
| Battle Win | 100 | No cap |
| Battle Loss | 25 | No cap |
| Quest Complete | 50-200 | No cap |
| Breeding | 25 | No cap |
| Care (feed/bathe) | 5 | 50/day |
| Zone Exploration | 10 | 80/day |
| Daily Login | 25 | 25/day |

**Skill Points**: 1 per 5 levels = 20 total at Lv100

---

## 4. Breeds (10 + 1 Custom)

### 4.1 Breed Overview Table
| # | Breed | Origin | Role | Unlock | Special Ability |
|---|-------|--------|------|--------|----------------|
| 1 | Shamo | Japan | Aggressive | Start | Bushido Strike (+20% crit, 3 attacks) |
| 2 | Aseel | India | Defensive | Start | Iron Feather (15% dmg reduction, 5s) |
| 3 | Thai Game | Thailand | Balanced | Start | Phoenix Dance (heal 10% HP after 3-combo) |
| 4 | Silkie | China | Support | Start | Silk Shield (absorb 3 hits, 3s) |
| 5 | Ogye | Korea | Assassin | Start | Shadow Step (100% dodge + 150% counter) |
| 6 | Betong | Thailand | All-Rounder | Start | Adaptive (copies last move used against it) |
| 7 | Malay | SE Asia | Tank | Start | Towering Presence (intimidate, -10% enemy ATK) |
| 8 | Cochin | China | Defender | Start | Gentle Giant (passive heal 2% HP/turn) |
| 9 | Sumatra | Indonesia | Crit Assassin | Start | Triple Spur (3x crit multiplier on next hit) |
| 10 | Onagadori | Japan | Legendary | Lv30 | Tail Whip (AoE 50% ATK to all enemies) |
| 11 | Meshy Custom | AI | Varies | Any | AI-generated via Meshy 3D pipeline |

### 4.2 Breed Stat Profiles
```
           STR  DEF  AGI  WIS  CHA  CRIT  HP   STA
Shamo       15    8   12    6    5   10   90    80   ████████░░ Aggressive
Aseel       10   15    6    8    7    5  120    90   ░░░░████████ Tank
Thai Game   10   10   10   10   10    8  100    85   ████████████ Balanced
Silkie       5    8    7   15   13    4   85    70   ░░░░░░████░░ Support
Ogye         8    6   15    7    5   13   80    95   ██░░████████ Assassin
Betong      11   11   11   11   11    8  100    85   ████████████ All-Round
Onagadori    7    7   10    9   15    8   85    75   ░░░░░░░░████ Legendary
Malay       12   10    6    8    7    5  130    90   ████████░░░░ Tank
Cochin       8   13    8    9   11    6  110    80   ░░████░░░░░░ Defender
Sumatra      8    6   14    8    6   13   80    95   ██░░████████ Crit DPS
```

### 4.3 Breed Appearances (Default)
| Breed | Body | Comb | Tail | Beak | Comb Type | Tail Length | Size |
|-------|------|------|------|------|-----------|------------|------|
| Shamo | #8B4513 (brown) | #DC143C (red) | #654321 (dark) | #FFB347 (orange) | pea | short | large |
| Aseel | #CD853F (peru) | #B22222 (fire) | #8B6914 (khaki) | #DEB887 (tan) | pea | short | large |
| Thai Game | #DAA520 (gold) | #FF4500 (red-orange) | #B8860B (dk gold) | #FFA500 (orange) | single | medium | medium |
| Silkie | #F5F5DC (beige) | #FFB6C1 (pink) | #FFFACD (cream) | #FFC0CB (pink) | walnut | medium | small |
| Ogye | #1C1C1C (black) | #2F2F2F (charcoal) | #000000 (pure black) | #4A4A4A (dk gray) | single | long | medium |
| Betong | #A0522D (sienna) | #FF6347 (tomato) | #8B4513 (brown) | #CD853F (peru) | pea | medium | medium |
| Onagadori | #FFD700 (gold) | #FF0000 (red) | #FFA500 (orange) | #FFE4B5 (moccasin) | single | extra_long | medium |
| Malay | #8B0000 (dk red) | #FF0000 (red) | #4B0000 (maroon) | #CD853F (peru) | single | short | large |
| Cochin | #DEB887 (tan) | #FF6347 (tomato) | #D2B48C (buff) | #FFD700 (gold) | single | short | large |
| Sumatra | #2F4F4F (dk slate) | #008080 (teal) | #1C1C1C (black) | #696969 (gray) | pea | long | medium |

### 4.4 3D Model Assets
| Breed | GLB File | Status |
|-------|----------|--------|
| Shamo | `shamo.glb.bin` | Ready |
| Silkie | `silkie.glb.bin` | Ready |
| Ogye | `ogye.glb.bin` | Ready |
| Betong | `betong.glb.bin` | Ready |
| Onagadori | `onagadori.glb.bin` | Ready |
| Malay | `malay.glb.bin` | Ready |
| Cochin | `cochin.glb.bin` | Ready |
| Sumatra | `sumatra.glb.bin` | Ready |
| Aseel | — | Needs model |
| Thai Game | — | Needs model |
| Meshy Custom | Generated on-demand | Via Meshy.ai API |

### 4.5 Animation States (15)
```
Idle          Walk          Run           Peck          Jump
Attack_Claw   Attack_Beak   Attack_Wing   Defend        Dodge
Hurt          Victory       Defeat        Special       Phoenix_Ascend
Crow          Strut
```

### 4.6 Evolution / Rarity System
| Rarity | Drop Rate | Visual | Stat Bonus |
|--------|-----------|--------|------------|
| Common | 70% | Standard appearance | Base stats |
| Uncommon | 20% | Slight color shift | +5% all stats |
| Rare | 7% | Particle aura | +10% all stats |
| Epic | 2.5% | Golden aura + particles | +15% all stats |
| Legendary | 0.5% | Full body glow + trail | +25% all stats |
