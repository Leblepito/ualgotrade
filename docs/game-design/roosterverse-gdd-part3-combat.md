# RoosterVerse GDD — Part 3: Combat, Skills & Equipment

---

## 5. Combat System

### 5.1 Battle Modes
| Mode | Engine | Players | Duration | Rewards |
|------|--------|---------|----------|---------|
| Arena (Free) | Phaser 3.90 | 1v1 vs AI | 3-5 min | XP + u2Coin |
| Arena (Ranked) | Phaser 3.90 | 1v1 vs AI (ELO) | 3-5 min | XP + u2Coin + Rating |
| Story Battle | Phaser 3.90 | 1v1 vs Boss | 3-5 min | XP + u2Coin + Story Progress |
| World PvP | Three.js | 1v1 vs Player | 5-10 min | XP + Arena Rating |
| Tournament | Phaser 3.90 | 8-16 bracket | 30-60 min | XP + u2Coin + Trophy |

### 5.2 Turn Structure
```
1. INITIATIVE — Speed check: STR × 1.5 + AGI × 0.5
   Faster rooster acts first each round.

2. ACTION SELECTION — Player chooses from 6 moves:
   Each move costs stamina. If stamina < cost → Auto Rest (+20 STA).

3. EXECUTION — Damage calculation:
   Base = Attack × MoveMultiplier
   Defense = OpponentDef × 0.5
   RNG = random(-3, +3)
   Final = max(1, Base - Defense + RNG)

4. EFFECTS — Apply buffs, debuffs, status effects

5. END CHECK — If HP ≤ 0 → KO. After 3 rounds → highest HP wins.
```

### 5.3 Moves (6)
| Move | Multiplier | Stamina | Cooldown | Accuracy | Trading Term | Icon |
|------|-----------|---------|----------|----------|-------------|------|
| Peck | 0.6× | 10 | 0 turns | 95% | Scalp Trade | 🐦 |
| Wing Strike | 1.0× | 15 | 0 turns | 90% | Swing Trade | 🪶 |
| Heavy Kick | 1.8× | 30 | 2 turns | 75% | Momentum Trade | 🦶 |
| Dodge | 0× | 8 | 1 turn | 100% | Stop Loss | 🌀 |
| Taunt | 0× | 12 | 2 turns | 100% | Market Manipulation | 😤 |
| Fury | 2.5× | 40 | 3 turns | 55% | All-In YOLO | 🔥 |

### 5.4 Special Mechanics

**Critical Hit**:
- Chance = AGI × 0.005 + WIS × 0.003 (max 35%)
- Damage = 1.8× normal
- Visual: screen shake + flash + "CRITICAL!" text

**Dodge**:
- Chance = AGI × 0.004 + CHA × 0.002 (max 25%)
- Triggered passively on incoming attack
- Visual: quick side-step animation

**Counter**:
- Chance = WIS × 0.005 (max 20%)
- Triggered after successful dodge
- Damage = 50% of dodged attack
- Visual: immediate retaliation animation

**Combo System**:
- 3 consecutive hits → Combo bonus (+25% damage on 4th hit)
- Combo counter resets on miss or dodge
- Visual: combo counter UI + escalating particle effects

**Status Effects**:
| Effect | Duration | Source | Impact |
|--------|----------|-------|--------|
| Taunted | 2 turns | Taunt move | -20% damage dealt |
| Dodging | 1 turn | Dodge move | +50% evasion |
| Enraged | 2 turns | Fury/skill | +30% damage, -15% accuracy |
| Burning | 2 turns | Ember Spur | 3 damage/turn |
| Shielded | 3 turns | Silk Shield skill | Absorb next 3 hits |
| Inspired | 3 turns | Phoenix skill | +15% all stats |

### 5.5 Difficulty Levels (AI Opponent)
| Difficulty | AI Behavior | Stat Multiplier | XP Multiplier | Bet Payout |
|-----------|-------------|-----------------|---------------|------------|
| Easy | Random moves, no combos | 0.8× | 1.0× | 1.5× |
| Normal | Pattern-based, occasional combos | 1.0× | 1.5× | 2.0× |
| Hard | Optimal play, exploits weaknesses | 1.3× | 2.0× | 3.0× |

### 5.6 Arena Rating (ELO System)
```
K-factor: 32
Base: 1000 (starting rating)
Formula: Ra_new = Ra + K × (Sa - Ea)
  where Ea = 1 / (1 + 10^((Rb - Ra) / 400))
  Sa = 1 (win) or 0 (loss)

Tiers:
  Bronze    = 0-1199
  Silver    = 1200-1399
  Gold      = 1400-1599
  Platinum  = 1600-1799
  Diamond   = 1800-1999
  Champion  = 2000+
```

### 5.7 Story Mode Battles (5 Chapters)
| Ch | Region | Boss | Difficulty | Theme Background |
|----|--------|------|-----------|------------------|
| 1 | Kanchanaburi, Thailand | Jungle Fury | Easy (0.9×) | Jungle + river + bamboo |
| 2 | Bangkok, Thailand | Neon Flash | Normal (1.0×) | Neon skyline + night market |
| 3 | Bali, Indonesia | Sacred Wing | Normal (1.15×) | Rice terraces + temple |
| 4 | Manila, Philippines | Bay Thunder | Hard (1.25×) | Waterfront + crowd |
| 5 | Ayutthaya, Thailand | Ancient Phoenix | Hard (1.4×) | Ruins + golden particles |

Story flow per chapter: Map → Intro → Dialogue → Battle → Cultural Cards → Chronicle

---

## 6. Skill System

### 6.1 Three Paths (30 skills total)
```
                    ┌── Dragon Path (Offense) ──┐
                    │  Claw → Pierce → Slash →   │
                    │  Chain → Breath → Fury →   │
                    │  Storm → Berserker →       │
                    │  → Apocalypse              │
                    └────────────────────────────┘
                    ┌── Tiger Path (Defense) ────┐
                    │  Iron Skin → Block →       │
                    │  Counter → Fortify →       │
                    │  Guardian → Meditation →   │
                    │  Invincible → Rebirth →    │
                    │  → Eternal Fortress        │
                    └────────────────────────────┘
                    ┌── Phoenix Path (Support) ──┐
                    │  Inspire → Renewal →       │
                    │  Resonance → Empower →     │
                    │  Ascension → Divine →      │
                    │  Reincarnation → Harmony → │
                    │  → Phoenix Rising          │
                    └────────────────────────────┘
```

### 6.2 Dragon Path (Offense) — Red Theme
| Tier | Skill | Cost | Cooldown | Effect |
|------|-------|------|----------|--------|
| 1 | Claw Mastery | Passive | — | +15% claw damage |
| 1 | Beak Pierce | Passive | — | Ignore 20% armor |
| 2 | Wing Slash | 20 STA | 8s | 25 direct damage |
| 2 | Combo Chain | Passive | — | 3-hit auto bonus (+25%) |
| 3 | Dragon Breath | 35 STA | 15s | 40 AoE damage |
| 3 | Fury Mode | 30 STA | 20s | +30% speed/dmg for 10s |
| 4 | Critical Storm | 25 STA | 12s | +25% crit for 5s |
| 4 | Berserker | Passive | — | Below 30% HP → +50% ATK |
| 5 | Apocalypse | 50 STA | 30s | Ultimate: 2× damage single hit |

### 6.3 Tiger Path (Defense) — Blue Theme
| Tier | Skill | Cost | Cooldown | Effect |
|------|-------|------|----------|--------|
| 1 | Iron Skin | Passive | — | +20% defense |
| 1 | Block | 10 STA | 5s | Absorb 1 incoming hit |
| 2 | Counter Strike | 15 STA | 8s | Reflect 50% received damage |
| 2 | Fortify | Passive | — | +10% HP regen per turn |
| 3 | Guardian Angel | 25 STA | 15s | Shield ally (absorb 2 hits) |
| 3 | Meditation | 20 STA | 12s | Heal 15% max HP |
| 4 | Invincible | 40 STA | 25s | 10s invulnerability |
| 4 | Rebirth | Passive | — | Self-revive once per battle (30% HP) |
| 5 | Eternal Fortress | 50 STA | 30s | Ultimate: 90% dmg reduction 15s |

### 6.4 Phoenix Path (Support) — Gold Theme
| Tier | Skill | Cost | Cooldown | Effect |
|------|-------|------|----------|--------|
| 1 | Inspiration | 10 STA | 5s | +10% ally ATK for 3 turns |
| 1 | Renewal | 15 STA | 8s | Heal 5% HP/turn for 3 turns |
| 2 | Resonance | 20 STA | 10s | Share active buffs with allies |
| 2 | Empowerment | 15 STA | 8s | +20% ally damage for 2 turns |
| 3 | Ascension | 30 STA | 15s | Fly state: +25% speed, dodge +15% |
| 3 | Divine Shield | 25 STA | 12s | Group absorb shield (3 hits) |
| 4 | Reincarnation | 35 STA | 20s | Group heal 20% max HP |
| 4 | Harmony | Passive | — | Sync buff durations (longest wins) |
| 5 | Phoenix Rising | 50 STA | 30s | Ultimate: full party heal + revive |

---

## 7. Equipment System

### 7.1 Slot Layout
```
         [Head]
          │
   [Wings]─[Body]─[Wings]
          │
        [Feet/Spur]
          │
      [Accessory ×3]
```

| Slot | Type | Primary Stat | Examples |
|------|------|-------------|----------|
| Spur (feet) | Offensive | +ATK, +CRIT | Iron Spur, Ember Spur, Void Spur |
| Armor (body) | Defensive | +DEF, -AGI | Bamboo Armor, Dragon Scale |
| Head | Utility | +WIS, +CHA | Helmet, Crown |
| Wings | Mixed | +AGI, +SPD | Leather Armor, Wing Blade |
| Accessory | Special | Varies | Amulets, Talismans |

### 7.2 Spur Catalog (5 tiers)
| Item | Rarity | Price | Stats | Special Effect |
|------|--------|-------|-------|----------------|
| Iron Spur | Common | 100 u2c | +2 STR, +3 ATK | — |
| Bamboo-Reinforced | Uncommon | 320 u2c | +3 STR, +2 AGI, +5 ATK | — |
| Ember Spur | Rare | 750 u2c | +5 STR, +2 AGI, +10 ATK | Burn: 3 dmg/round, 2 rounds |
| Void Spur | Epic | 2,500 u2c | +6 STR, +3 WIS, +14 ATK | Lifesteal: drain 5% of damage as HP |
| Thunderstrike | Legendary | 4,500 u2c | +8 STR, +4 AGI, +18 ATK | Crit → chain lightning |

### 7.3 Armor Catalog (5 tiers)
| Item | Rarity | Price | Stats | Special Effect |
|------|--------|-------|-------|----------------|
| Bamboo Armor | Common | 120 u2c | +5 DEF | — |
| Leather Wrap | Uncommon | 400 u2c | +8 DEF, +2 AGI | — |
| Iron Plating | Rare | 900 u2c | +12 DEF, -1 AGI | — |
| Dragon Scale | Epic | 3,000 u2c | +15 DEF, +3 WIS | Reflect 10% damage |
| Celestial Plate | Legendary | 5,000 u2c | +20 DEF, +5 WIS | Immunity to 1 critical per battle |

### 7.4 3D Equipment Models
| Model | File | Attachment Point |
|-------|------|-----------------|
| Wooden Spur | `wooden-spur.glb.bin` | Feet bone |
| Gold Spur | `gold-spur.glb.bin` | Feet bone |
| Steel Blade | `steel-blade.glb.bin` | Feet bone |
| Leather Wrap | `leather-wrap.glb.bin` | Body bone |
| Helmet | `helmet.glb.bin` | Head bone |
| Wing Armor | `leather-wing-armor.glb.bin` | Wing bones |
| Wing Blade | `wing-blade.glb.bin` | Wing bones |

### 7.5 Durability System
- All equipment starts at 100% durability
- Loses 1-5% per arena battle
- At 0%: equipment breaks (unusable until repaired)
- Repair cost: 20% of original price
- Master Kang (Bamboo Forge NPC) offers 10% discount at max relation
