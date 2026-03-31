# Rooster Arena RPG — Claude Code Prompt Pack v4

> **Kaynak:** v1 (orijinal) → v2 (Meshy+Phaser docs araştırması) → v3 (Gemini iyileştirmeleri) → v4 (final merge + hata düzeltmeleri)
>
> **Çalıştırma:** Her prompt'u sırasıyla Claude Code terminalinde çalıştır.
> **Proje kökü:** `games/` (Next.js 15 App Router, Phaser 3.90, Tailwind 4, TS strict)
> **Her prompt sonrası:** `cd games && npx tsc --noEmit && npm run build`

---

## v4 Changelog (v3 üzerine)

### Hata Düzeltmeleri
- **Meshy API:** `art_style` meshy-6'da deprecated — `ai_model: "meshy-6"` yeterli, art_style gönderme
- **Phaser slow-motion:** `this.tweens.timeScale` yok → doğrusu `this.time.timeScale = 0.3`
- **Phaser runtime texture:** `this.textures.addBase64()` yerine `this.load.image() + this.load.start()` + `'filecomplete'` event pattern
- **Phaser particles v3.60+:** `this.add.particles(x, y, textureKey, config)` — eski ParticleEmitterManager yok
- **Phaser Scale config:** `min: { width: 400, height: 300 }` doğru format
- **wallet.ts SSR crash:** Top-level `document.addEventListener` → `typeof window !== "undefined"` guard zaten var ama module-level execution hala sorunlu → lazy init pattern
- **Meshy refine:** `enable_pbr: true` parametresi eklendi (metallic, roughness, normal maps)

### Yeni Eklemeler
- **Meshy API tam parametreler:** `topology`, `target_polycount`, `should_remesh`, `symmetry_mode` dahil
- **Meshy credit bilgisi:** Preview=20 credit (meshy-6), Refine=10 credit — UI'da göster
- **Meshy 3-gün retention:** thumbnailExpiry tracking + expired fallback
- **Docker build uyarısı:** Phaser bundle büyük — Alpine build süresi uzun olabilir
- **Phaser camera effects:** `this.cameras.main.shake(duration, intensity)` + `flash(duration, r, g, b)` doğru syntax
- **Battle Replay export:** Tüm events JSON-serializable, replay paylaşılabilir
- **Accessibility:** prefers-reduced-motion, aria-labels, focus-visible, tab navigation
- **Deadlock prevention:** 0-stamina + all-cooldown → auto-rest (stamina +15) + UI warning

---

## Mimari Kararlar (Tüm prompt'lar bu kurallara uyar)

1. **Phaser import:** `import * as Phaser from "phaser"` — projede linter bu format'ı zorluyor, `import Phaser from "phaser"` KULLANMA
2. **Meshy 3D → 2D Bridge:** Meshy API `thumbnail_url`'ini Phaser sprite texture olarak kullan. GLB model saklanır ama battle scene 2D.
3. **State:** localStorage (rooster verileri) + backend API (bet/wallet/XP). Backend yoksa graceful degrade.
4. **ID üretimi:** `crypto.randomUUID()` — ek dependency yok.
5. **Ses:** WebAudio programmatik SFX — asset dosyası yok (MarketPacmanScene pattern).
6. **Mobile-first:** Scale.FIT + CENTER_BOTH + touch input + portrait/landscape adaptif layout.
7. **Pure fonksiyonlar:** Battle logic'te side effect yok — her fonksiyon yeni state döner, test edilebilir.
8. **Map serialization:** `Object.fromEntries()` / `new Map(Object.entries())` — localStorage JSON uyumu.

---

## PROMPT 1 — Data Layer + Battle Engine

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü — Next.js 15 App Router, Phaser 3.90, Tailwind 4, TypeScript strict.

Mevcut yapıyı anlamak için MUTLAKA şu dosyaları oku:
- games/lib/types.ts
- games/lib/xp.ts (XP sistemi — XP_TABLE, addXP pattern)
- games/lib/scenes/MarketPacmanScene.ts (Phaser scene + SFX pattern — IMPORT PATTERN'INA DİKKAT: import * as Phaser)
- games/app/trading-arena/page.tsx (mevcut trading arena — referans)
- games/components/PhaserGame.tsx (Phaser wrapper — configFactory pattern)
- games/lib/auth.ts
- games/lib/api.ts

═══════════════════════════════════════════════
GÖREV: Rooster Arena data layer + battle engine
═══════════════════════════════════════════════

Aşağıdaki dosyaları AYNEN bu yapıda oluştur. Tüm dosyalar PURE TypeScript — "use client" OLMAYACAK, side effect YOK.

═══════════════════════════════════════════════
DOSYA 1: games/lib/rooster/types.ts
═══════════════════════════════════════════════

/** Tüm Rooster Arena tipleri — tek dosyada, barrel export edilecek */

// ─── Core Types ───
export type PatternType = "solid" | "striped" | "spotted" | "flame" | "ice" | "shadow";
export type SizeType = "small" | "medium" | "large";
export type MoveType = "peck" | "wing_strike" | "heavy_kick" | "dodge" | "taunt" | "fury";
export type BuffType = "taunted" | "dodging" | "enraged";
export type DifficultyType = "easy" | "normal" | "hard";
export type BattleStatus = "fighting" | "player_won" | "opponent_won";
export type EvolutionStage = "base" | "evolved" | "legendary";

// ─── Rooster ───
export interface RoosterStats {
  hp: number; maxHp: number;
  attack: number; defense: number; speed: number;
  stamina: number; maxStamina: number;
}

export interface RoosterStyle {
  bodyColor: string;    // hex "#ff6600"
  combColor: string;
  tailColor: string;
  eyeColor: string;
  pattern: PatternType;
  size: SizeType;
}

export interface Rooster {
  id: string;                    // crypto.randomUUID()
  name: string;                  // max 20 karakter
  level: number;
  xp: number;
  xpToNext: number;
  wins: number;
  losses: number;
  stats: RoosterStats;
  style: RoosterStyle;
  powerRating: number;           // weighted stat average
  evolutionStage: EvolutionStage;
  createdAt: number;             // Date.now()
  // Meshy 3D (opsiyonel)
  meshyTaskId?: string;
  meshyPreviewTaskId?: string;
  thumbnailUrl?: string;
  modelUrl?: string;             // GLB download URL
  thumbnailExpiry?: number;      // Meshy 3-gün retention — bu tarihten sonra URL expire olur
}

// ─── Moves ───
export interface MoveDefinition {
  type: MoveType;
  label: string;
  tradingTerm: string;           // eğitim: "Scalp Trade" vb.
  damage: number;                // attack multiplier (0 = utility)
  staminaCost: number;
  cooldownTurns: number;         // kaç turn beklenir (ms DEĞİL — turn-based)
  accuracy: number;              // 0-1
  description: string;
  icon: string;                  // emoji
  buffApplied?: { type: BuffType; turns: number }; // dodge ve taunt için
}

// ─── Buffs ───
export interface ActiveBuff {
  type: BuffType;
  turnsRemaining: number;
}

// ─── Battle Events (JSON-serializable — replay için) ───
export interface BattleEvent {
  turn: number;
  timestamp: number;
  actor: "player" | "opponent";
  type: "attack" | "miss" | "critical" | "dodge_success" | "taunt_applied" |
        "buff_expired" | "ko" | "auto_rest" | "combo" | "stamina_regen";
  move?: MoveType;
  damage?: number;
  message: string;
  comboCount?: number;
}

// ─── Battle Fighter (mutable battle state per fighter) ───
export interface BattleFighter {
  rooster: Rooster;
  currentHp: number;
  currentStamina: number;
  buffs: ActiveBuff[];
  cooldowns: Record<MoveType, number>;   // move → turn sayısı kaldı (Map DEĞİL — serialize)
  comboCount: number;                     // ardışık hit
  totalDamageDealt: number;
  totalDamageTaken: number;
  criticalHits: number;
  biggestHit: number;
}

// ─── Battle State (immutable — her turn yeni kopyası oluşur) ───
export interface BattleState {
  player: BattleFighter;
  opponent: BattleFighter;
  turn: number;
  events: BattleEvent[];
  status: BattleStatus;
  difficulty: DifficultyType;
  betAmount: number;
}

// ─── Result ───
export interface BattleResult {
  won: boolean;
  xpEarned: number;
  coinsEarned: number;
  turnsPlayed: number;
  stats: {
    damageDealt: number;
    damageTaken: number;
    criticalHits: number;
    biggestHit: number;
    maxCombo: number;
  };
  replayData: BattleEvent[];    // tüm event log — replay için
}

// ─── Storage Interface (şimdi localStorage, sonra backend) ───
export interface RoosterStorage {
  saveRooster(rooster: Rooster): void;
  loadRoosters(): Rooster[];
  deleteRooster(id: string): void;
  getActiveRoosterId(): string | null;
  setActiveRoosterId(id: string): void;
}

DİKKAT:
- cooldowns artık Record<MoveType, number> — Map DEĞİL. JSON serialize doğrudan çalışır.
- BattleEvent'ler JSON-serializable — Date, Map, Set yok.

═══════════════════════════════════════════════
DOSYA 2: games/lib/rooster/moves.ts
═══════════════════════════════════════════════

6 move — her biri trading terimle eşleştirilmiş (eğitim amaçlı):

peck → "Scalp Trade"
  0.6× damage, 8 stamina, 1 turn CD, 0.95 accuracy
  "Hızlı küçük kazanç — scalp trade gibi"
  icon: "🗡️"

wing_strike → "Swing Trade"
  1.0×, 15 stamina, 2 turn CD, 0.85 accuracy
  "Orta vadeli vuruş — swing trade, dengeli risk/ödül"
  icon: "⚔️"

heavy_kick → "Position Trade"
  1.8×, 25 stamina, 3 turn CD, 0.65 accuracy
  "Ağır pozisyon — büyük kazanç ama kayma riski"
  icon: "💥"

dodge → "Stop Loss"
  0 damage, 10 stamina, 2 turn CD, 1.0 accuracy
  "Kendini koru — stop loss koymak gibi"
  buff: { type: "dodging", turns: 1 }
  icon: "🛡️"

taunt → "FUD Spread"
  0 damage, 5 stamina, 2 turn CD, 1.0 accuracy
  "Rakibi manipüle et — FUD yaymak gibi"
  buff: { type: "taunted", turns: 2 }  (rakibe uygulanır)
  icon: "😤"

fury → "Leverage Trade"
  2.5×, 40 stamina, 4 turn CD, 0.55 accuracy
  "100x kaldıraç — ya lambo ya liq. Miss ederse combo kırılır"
  icon: "🔥"

canUseMove(fighter: BattleFighter, move: MoveType, currentTurn: number) → { usable: boolean; reason?: string }
  - Cooldown: fighter.cooldowns[move] > 0 → "On cooldown (X turns)"
  - Stamina: fighter.currentStamina < move.staminaCost → "Not enough stamina"
  - OK → { usable: true }

═══════════════════════════════════════════════
DOSYA 3: games/lib/rooster/stats.ts
═══════════════════════════════════════════════

generateStats(level: number, style: RoosterStyle) → RoosterStats:
  Size multiplier: small=0.85, medium=1.0, large=1.15

  Pattern bonusları (trading temalı):
    solid ("Blue Chip"):     +2 atk, +2 def, +2 spd
    striped ("Diversified"):  +3 def, +3 spd
    spotted ("HODL"):         +8 stamina
    flame ("FOMO Bull"):      +4 atk, +2 spd
    ice ("Diamond Hands"):    +4 def, +5 stamina
    shadow ("Dark Pool"):     +5 spd, +2 atk

  HP = round((80 + level×15) × sizeMultiplier)
  Attack = 10 + level×3 + patternBonus.attack
  Defense = round((10 + level×3) × 0.7) + patternBonus.defense
  Speed = round((10 + level×3) × 0.8) + patternBonus.speed
  Stamina = 100 + level×2 + patternBonus.stamina

calcPowerRating(stats: RoosterStats) → number:
  = round((maxHp×0.3 + attack×2.5 + defense×2.0 + speed×1.5 + maxStamina×0.5) / 7)

calcLevel(totalXp: number) → { level, current, needed, progress }:
  XP eşikleri: [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5200]
  Sonrası: 5200 + (level-10)×1500

getEvolutionStage(level: number) → EvolutionStage:
  Level 1-4: "base"
  Level 5-9: "evolved" (pattern overlay belirginleşir)
  Level 10+: "legendary" (aura efekti)

═══════════════════════════════════════════════
DOSYA 4: games/lib/rooster/battle.ts — TÜM FONKSİYONLAR PURE
═══════════════════════════════════════════════

createBattleFighter(rooster: Rooster) → BattleFighter:
  currentHp = stats.maxHp, currentStamina = stats.maxStamina
  buffs = [], cooldowns = {} (tüm move'lar 0), comboCount = 0, stats = 0

initBattleState(player, opponent, difficulty, betAmount) → BattleState

calcDamage(attacker, defender, move) → { damage, hit, critical, comboMultiplier }:
  1. HIT: baseAcc × (defender has "dodging" ? 0.3 : 1.0) × (attacker has "taunted" ? 0.7 : 1.0)
  2. COMBO: hit && move.damage > 0 → comboMultiplier = min(1.5, 1.0 + (combo-1)×0.15)
     miss → combo reset to 0
  3. CRITICAL: min(0.25, attacker.speed / 200) × (attacker "enraged" ? 1.5 : 1.0)
  4. DAMAGE: max(1, round(atk × move.damage × comboMul × critMul - def × 0.3))

tickBuffs(fighter) → { fighter: BattleFighter, expiredEvents: BattleEvent[] }:
  turnsRemaining -1, expired olanları kaldır, event üret

applyMove(state, actor, move) → BattleState:
  Stamina düş, cooldown set, damage hesapla, HP düşür, buff uygula, combo güncelle, event ekle, KO check

executeTurn(state, playerMove) → BattleState:
  1. Turn++
  2. Buff tick (her iki taraf)
  3. Stamina regen: +3 + round(speed/30)
  4. DEADLOCK CHECK: player hiçbir move yapamıyorsa → auto-rest (stamina +15)
  5. Player move uygula
  6. KO check (opponent öldüyse dur)
  7. AI move seç + uygula
  8. KO check
  9. Cooldown tick: tüm cooldown > 0 olanları -1

calculateBattleResult(state) → BattleResult:
  XP: won ? 80 + difficulty_bonus(easy:0, normal:40, hard:80) : 20
  Coins: won ? betAmount×2 : 0

═══════════════════════════════════════════════
DOSYA 5: games/lib/rooster/ai.ts
═══════════════════════════════════════════════

generateOpponent(playerLevel, difficulty) → Rooster:
  İsim havuzu (trading temalı, en az 20):
  "Rekt Rooster", "Diamond Beak", "FUD Feather", "Moon Cock", "Whale Watcher",
  "Rug Puller", "Pump King", "Bear Slayer", "Bull Runner", "Bag Holder",
  "Paper Wings", "Iron Claw", "Flash Crash", "Green Candle", "Red Dildo",
  "Liquidator", "Short Squeeze", "Fibonacci Fury", "Bollinger Beast", "MACD Master"

  easy: level = max(1, player-1), random style
  normal: level = player, random style
  hard: level = player+1, counter-pattern:
    flame → ice, ice → shadow, shadow → flame, diğerleri → random

chooseAIMove(state, difficulty) → MoveType:
  EASY: %60 random, %40 basit mantık
  NORMAL: Full karar ağacı (aşağıda)
  HARD: Normal + %20 exploit (player zayıf anında heavy hit)

  Normal karar ağacı:
  1. HP < %20 → fury (all-in bitirme)
  2. Player taunted → heavy_kick (yüksek damage fırsatı)
  3. Stamina < 15 → peck (düşük maliyet)
  4. Player HP < %40 && combo > 0 → wing_strike (combo devam)
  5. Hiç buff yok && stamina > 30 → %30 taunt, %70 wing_strike
  6. Player combo > 2 → dodge (tehlikeli combo'yu kes)
  7. Default: weighted random (peck %25, wing_strike %45, heavy_kick %20, dodge %10)

  HER ZAMAN: canUseMove() kontrolü. Kullanılamıyorsa ilk kullanılabilir move'a fallback.

═══════════════════════════════════════════════
DOSYA 6: games/lib/rooster/storage.ts
═══════════════════════════════════════════════

RoosterStorage interface'ini implement et:
  const STORAGE_KEY = "u2algo_roosters";
  const ACTIVE_KEY = "u2algo_active_rooster";
  const MAX_FREE = 10;
  const MAX_PRO = 25;

  class LocalRoosterStorage implements RoosterStorage { ... }
  - Her metod try-catch sarılı
  - loadRoosters: parse + validate + bozuk data filtrele
  - saveRooster: max limit kontrolü

  export const roosterStorage = new LocalRoosterStorage();

  Ek helper'lar:
  - isStorageAvailable() → boolean
  - getStorageUsage() → { count, maxAllowed }
  - exportRoosters() → string (JSON backup)
  - importRoosters(json: string) → number

═══════════════════════════════════════════════
DOSYA 7: games/lib/rooster/index.ts
═══════════════════════════════════════════════

Barrel export — tüm public API:
export * from "./types";
export * from "./moves";
export * from "./stats";
export * from "./battle";
export * from "./ai";
export * from "./storage";

═══════════════════════════════════════════════

KURALLAR:
- "use client" YOK
- JSDoc her fonksiyonda
- Strict TypeScript — any yasak
- PURE fonksiyonlar (side effect yok)
- crypto.randomUUID() kullan
- cooldowns: Record<MoveType, number> — Map DEĞİL (JSON uyumlu)
- İşin bitince: npx tsc --noEmit && npm run build
```

---

## PROMPT 2 — Phaser Battle Scene

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü.

MUTLAKA önce şu dosyaları oku:
- games/lib/rooster/ (Prompt 1'de oluşturulan TÜM dosyalar)
- games/lib/scenes/MarketPacmanScene.ts (IMPORT PATTERN + SFX sınıfı)
- games/lib/scenes/BollingerStormScene.ts
- games/components/PhaserGame.tsx (configFactory pattern)
- games/components/FPSMonitor.tsx (adaptive quality callback)

KRİTİK: import * as Phaser from "phaser" — başka import DEĞİL!

═══════════════════════════════════════════════
GÖREV: Phaser 3 Rooster Arena Battle Scene
═══════════════════════════════════════════════

DOSYA: games/lib/scenes/RoosterArenaScene.ts

class RoosterArenaScene extends Phaser.Scene {
  constructor() { super({ key: "RoosterArenaScene" }); }
}
export default RoosterArenaScene;

──── ARENA LAYOUT (800×500 base) ────

Scale config (game page'de configFactory'de verilecek):
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    min: { width: 400, height: 300 },
    max: { width: 960, height: 600 },
  }

Depth katmanları:
  0: Arena zemin (gradient + grid pattern)
  1: Gölgeler (yarı saydam ellipse)
  2: Horozlar (Container)
  3: HP/Stamina barları
  4: Floating text (damage, combo, KO)
  5: Event log
  6: Move butonları
  7: Overlay (FIGHT!, VICTORY!, DEFEATED!)

──── HOROZ RENDER ────

renderRooster(x, y, style: RoosterStyle, evolutionStage, mirrored) → Phaser.GameObjects.Container

thumbnailUrl VARSA → runtime texture loading:
  // Phaser 3'te scene zaten started ise:
  this.load.image('player_rooster_tex', thumbnailUrl);
  this.load.once('filecomplete-image-player_rooster_tex', () => {
    const sprite = this.add.sprite(0, 0, 'player_rooster_tex');
    sprite.setDisplaySize(120, 120);
    container.add(sprite);
  });
  this.load.start();  // ← ÖNEMLİ: load queue'yu tetikle
  // Fallback: 5sn timeout → programmatik çizime düş

thumbnailUrl YOKSA → programmatik çizim (Phaser.Graphics):
  const g = this.add.graphics();
  - Oval gövde: g.fillStyle(hexToInt(bodyColor)); g.fillEllipse(0, 0, 50, 65);
  - İbik: g.fillStyle(hexToInt(combColor)); g.fillTriangle(-5,-35, 5,-35, 0,-50);
  - Kuyruk: g.lineStyle(3, hexToInt(tailColor)); g.strokePoints(bezier noktaları);
  - Göz: g.fillStyle(hexToInt(eyeColor)); g.fillCircle(10,-10, 6); g.fillStyle(0x000000); g.fillCircle(11,-10, 3);
  - Gaga: g.fillStyle(0xffaa00); g.fillTriangle(20,-5, 30,0, 20,5);
  - Bacaklar: g.lineStyle(2, 0xcc8800); g.lineBetween(-8,30,-8,50); g.lineBetween(8,30,8,50);
  container.add(g);

  mirrored: container.setScale(-1, 1) (x flip)

EVOLUTION OVERLAY:
  "base": yok
  "evolved": ince parlak halka (Graphics circle, alpha pulse tween)
  "legendary": particle emitter (pattern'a göre renk):
    flame → this.add.particles(x, y, '__WHITE', { tint: 0xff6600, speed: 30, scale: {start:0.4,end:0}, lifespan: 600, frequency: 200, quantity: 1 })
    ice → tint: 0x88ccff, speed: 20, gravityY: 10
    shadow → tint: 0x6b3fa0, speed: 15, alpha: {start:0.6,end:0}
    * NOT: '__WHITE' texture yoksa this.make.graphics({}).fillRect(0,0,4,4).generateTexture('_particle',4,4) ile üret
    * ADAPTIVE: onQualityChange("low") → emitter.stop()

ANIMASYONLAR (tween):
  idle: this.tweens.add({ targets: container, y: baseY-3, yoyo: true, repeat: -1, duration: 800, ease: "Sine.easeInOut" })
  attack: x ±60, duration: 200, yoyo: true, ease: "Back.easeIn"
  hit: container.setTint(0xff0000) + this.time.delayedCall(100, () => container.clearTint()) + shake (x ±4, 3 kez, 50ms)
  critical_hit: yukarıdaki + this.cameras.main.shake(200, 0.015) + this.cameras.main.flash(100, 255, 200, 0)
  dodge: x ±40, alpha 0.5, duration: 300, yoyo: true
  ko: angle: 90, y: +50, alpha: 0, duration: 800, ease: "Bounce.easeOut"
  victory: y -20, yoyo: true, repeat: 3, ease: "Back.easeOut" + particle burst

──── HP & STAMINA BARLARI ────

Her bar = Container { bgRect, fillRect, labelText, valueText }

HP: width 200px, height 14px
  Renk: HP>60% → 0x00ff88, HP>30% → 0xffd700, HP≤30% → 0xff3366
  Smooth tween: this.tweens.add({ targets: fillRect, displayWidth: newWidth, duration: 400 })
  Label: "PlayerName Lv.5"
  Value: "127/200"

Stamina: HP altında, 8px
  Renk: 0x6366f1
  Regen flash: kısa yeşil tint, "+3" küçük float text

DAMAGE PREVIEW:
  Move butonuna pointer over → HP bar üzerinde ghost rect (alpha 0.25, kırmızı, tahmini damage genişliği)
  pointer out → ghost kaldır

──── MOVE BUTONLARI ────

6 buton — Phaser Container olarak.

Layout:
  this.scale.on("resize", (gameSize) => {
    if (gameSize.height > gameSize.width) { // portrait: 2×3 grid }
    else { // landscape: 6×1 }
  });

Her buton Container:
  - RoundedRect bg: this.add.graphics().fillRoundedRect(0,0,w,h,12) fill: 0x1e293b, stroke: 0x334155
  - Icon text (emoji, 20px)
  - Label text (12px, beyaz)
  - Trading term (10px, cyan)
  - Stamina cost ("15 STA", 9px, slate-400)

States:
  Normal: default
  Hover: fill → 0x334155, scale 1.05
  Press: scale 0.92 (50ms tween, touch feedback)
  Cooldown: fill → 0x0f172a, timer text "2 turns", alpha 0.5
  No Stamina: stroke → 0xff3366
  Disabled: alpha 0.3, input off

Tooltip (1sn hover sonra):
  Küçük panel: "Wing Strike (Swing Trade)\nDamage: ~45-67 | Acc: 85%\nCost: 15 STA | CD: 2 turns"

setInteractive({ useHandCursor: true }) + pointerdown/pointerup events

──── FLOATING TEXT ────

showFloatingText(x, y, text, style):
  const t = this.add.text(x, y, text, { fontSize, color, fontStyle }).setDepth(4);
  this.tweens.add({ targets: t, y: y-40, alpha: 0, duration: 1000, ease: "Cubic.easeOut", onComplete: () => t.destroy() });

Styles:
  Normal hit: beyaz 20px
  Critical: sarı 28px bold, "CRIT! -67"
  Miss: gri 16px italic
  Combo: turuncu 22px, "×3 COMBO!"
  Regen: yeşil 14px, "+3 STA"
  KO: kırmızı 36px bold, "K.O.!"

──── EVENT LOG (sağ üst) ────

Son 4 event, küçük text (11px)
Yeni event: slide-in (y tween), eski: fade-out
Max genişlik: 180px, word wrap

──── BATTLE FLOW ────

Scene.init(data: { playerRooster, opponentRooster, difficulty, betAmount })

create():
  1. initBattleState()
  2. Arena arka plan çiz
  3. Horozları renderla (thumbnail loading async — placeholder ile başla)
  4. HP/Stamina barları
  5. Move butonları
  6. Idle animasyonlar
  7. "FIGHT!" text overlay (scale 0→1, 1sn, fade out)

Move butonu tıklandığında:
  1. canUseMove() kontrol — geçersizse buton shake + kırmızı flash
  2. Tüm butonları disable et (animasyon sırasında)
  3. executeTurn(state, move)
  4. ANİMASYON DİZİSİ (sequential — this.time.delayedCall chain):
     0ms: Player attack anim (200ms)
     200ms: Opponent hit/dodge anim + floating damage
     500ms: Opponent attack anim (200ms)
     700ms: Player hit/dodge anim + floating damage
     1000ms: HP/Stamina bar tween (400ms)
     1100ms: Event log güncelle
     1400ms: Butonları tekrar enable et
  5. KO ise:
     camera.shake(400, 0.03) + camera.flash(400, 255, 50, 50)
     Kaybeden: KO anim
     Kazanan: victory anim
     this.time.timeScale = 0.3 → 1.5sn sonra 1.0
     "VICTORY!" veya "DEFEATED!" overlay
     2sn sonra: onBattleEnd callback

──── SES (WebAudio — MarketPacmanScene SFX class pattern) ────

class ArenaAudio {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== "undefined") {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  hit(): sine 300→600Hz, 0.08s, gain 0.15
  miss(): triangle 400→200Hz, 0.1s, gain 0.08
  critical(): square 200→800Hz, 0.15s, gain 0.2
  dodge(): sine 600→900Hz, 0.06s, gain 0.1
  combo(): sine arpej [440,550,660], each 0.04s
  victory(): sine [523,659,784,1047], each 0.12s (MarketPacman win pattern)
  defeat(): sawtooth 400→80Hz, 0.5s
  buttonClick(): sine 1000Hz, 0.03s, gain 0.08
}

──── CALLBACKS ────

public onBattleUpdate?: (state: BattleState) => void;
public onBattleEnd?: (result: BattleResult) => void;

──── PERFORMANS ────

- Particle max: 15 per emitter
- Tween onComplete → destroy
- Floating text pool (reuse)
- onQualityChange("low") → particles off, floating text basitleş
- Touch: setInteractive + pointerdown/pointerup

İşin bitince: npx tsc --noEmit
```

---

## PROMPT 3 — Rooster Creation + Meshy 3D

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü.

MUTLAKA önce oku:
- games/app/api/meshy/route.ts (mevcut API proxy — DEĞİŞTİR)
- games/lib/rooster/types.ts
- games/lib/rooster/stats.ts
- games/lib/rooster/storage.ts
- games/lib/auth.ts
- games/lib/publicEnv.ts

MESHY API BİLGİSİ (v2 — docs.meshy.ai'dan doğrulanmış):
  Endpoint: POST /openapi/v2/text-to-3d
  2 aşamalı: preview (şekil, 20 credit meshy-6) → refine (texture, 10 credit)

  Preview body: {
    mode: "preview",
    prompt: string (max 600 char),
    negative_prompt: string,
    ai_model: "meshy-6" | "meshy-5" | "latest",
    topology: "quad" | "triangle",
    target_polycount: 10000,
    should_remesh: true
  }
  NOT: art_style meshy-6'da deprecated — GÖNDERME.

  Refine body: {
    mode: "refine",
    preview_task_id: string,
    enable_pbr: true    // metallic, roughness, normal maps
  }

  Poll: GET /openapi/v2/text-to-3d/{taskId}
  Response: { status: "PENDING"|"IN_PROGRESS"|"SUCCEEDED"|"FAILED", progress: 0-100, model_urls: { glb, fbx, obj }, thumbnail_url }

  Asset retention: 3 gün — URL'ler expire olur!

═══════════════════════════════════════════════
GÖREV: Meshy route güncelle + creation UI + 3D entegrasyon
═══════════════════════════════════════════════

DOSYA 1: games/app/api/meshy/route.ts → GÜNCELLE
  Mevcut POST handler'ı koru ama ekle:
  - body.mode: "preview" (default) veya "refine"
  - mode === "refine" ise:
    * body.previewTaskId zorunlu
    * Meshy'e { mode: "refine", preview_task_id, enable_pbr: body.enablePbr ?? true } gönder
  - mode === "preview" ise (mevcut davranış):
    * body.model ?? "meshy-6" → ai_model
    * art_style GÖNDERME (meshy-6'da deprecated)
    * body.topology ?? "quad", body.targetPolycount ?? 10000, body.shouldRemesh ?? true ekle

  GET handler'ı güncelle:
  - Response'dan thumbnail_url ve model_urls.glb'yi parse edip döndür:
    return { ...taskData, thumbnailUrl: taskData.thumbnail_url, modelUrl: taskData.model_urls?.glb }

DOSYA 2: games/lib/rooster/meshy.ts (YENİ)
  - generateRoosterPrompt(style, name) → string (max 600 char)
  - NEGATIVE_PROMPT constant
  - requestPreviewModel(style, name) → Promise<{ taskId }>
  - requestRefineModel(previewTaskId) → Promise<{ taskId }>
  - pollModelStatus(taskId) → Promise<{ status, progress, thumbnailUrl?, modelUrl? }>
  - startPolling(taskId, onProgress, onComplete, onError) → { cancel: () => void }
    * Recursive setTimeout (setInterval DEĞİL)
    * 5sn aralık, max 60 poll
  - isThumbnailExpired(rooster) → boolean

DOSYA 3: games/components/rooster/RoosterCreator.tsx ("use client")
  4 adımlı wizard — v3'teki detayları aynen uygula:
  - Adım 1: İsim + Boyut
  - Adım 2: Renk + Pattern (preset temalar: Fire Lord, Ice King, Shadow Walker, Golden Champion, Forest Spirit)
  - Adım 3: 3D Model (opsiyonel, Meshy API)
  - Adım 4: Onay (stats, power rating, create butonu)

  Meshy API key yoksa → Adım 3'ü tamamen atla.
  Credit bilgisi göster: "Preview: ~20 credits, Refine: ~10 credits"

DOSYA 4: games/components/rooster/RoosterCard.tsx ("use client")
  Compact ve full mode — v3 detaylarına uygun.
  Thumbnail expired → placeholder göster + "Expired" badge.

DOSYA 5: games/components/rooster/StatBars.tsx ("use client")
  5 stat bar — animateOnMount destekli.

İşin bitince: npx tsc --noEmit && npm run build
```

---

## PROMPT 4 — Game Page & Integration

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü.

MUTLAKA önce oku:
- games/app/page.tsx (ana sayfa)
- games/app/market-pacman/page.tsx (Phaser game page pattern)
- games/components/SiteNav.tsx, SiteFooter.tsx
- games/components/PhaserGame.tsx
- games/components/games/ShareButtons.tsx
- games/components/rooster/ (tüm dosyalar)
- games/lib/rooster/ (tüm dosyalar)
- games/lib/scenes/RoosterArenaScene.ts
- games/hooks/useCoinBalance.ts
- games/lib/xp.ts
- games/lib/auth.ts

═══════════════════════════════════════════════
GÖREV: Game page + tam entegrasyon
═══════════════════════════════════════════════

DOSYA 1: games/app/rooster-arena/page.tsx ("use client")
  State machine: "roster" | "select" | "matchmaking" | "battle" | "result"

  İzin verilen geçişler:
    roster → select, roster (create modal)
    select → matchmaking, roster (back)
    matchmaking → battle (auto, 2sn)
    battle → result (callback)
    result → roster, select (play again)

  ROSTER: Rooster grid + "Create New" + empty state
  SELECT: Rooster detay + zorluk + bet seçimi + "Enter Arena"
  MATCHMAKING: "Finding opponent..." → VS ekranı → stat karşılaştırma → auto battle
  BATTLE: PhaserGame + RoosterArenaScene (dynamic import, SSR off) + FPSMonitor
  RESULT: Victory/Defeat + XP + coins + battle stats + level up overlay + ShareButtons

  beforeunload: bet > 0 && screen === "battle" → uyarı

  Post-battle: rooster XP güncelle, level up check, stats yeniden hesapla, storage kaydet, addXP()

DOSYA 2: games/app/page.tsx → GÜNCELLE
  Rooster Arena'yı game grid'e ekle (ilk sıraya, "NEW" badge)

DOSYA 3: games/lib/xp.ts → GÜNCELLE
  XP_TABLE'a: rooster_battle_win: 100, rooster_battle_loss: 25, rooster_create: 50, rooster_level_up: 75

DOSYA 4: games/lib/rooster/wallet.ts (YENİ)
  placeBattleBet(amount) → Promise<boolean>
  claimBattleWin(amount) → Promise<boolean>
  flushPendingBets() → Promise<void>
  - Offline queue: localStorage'da pending bets sakla
  - visibilitychange'de flush et
  - typeof window guard (SSR safe)

İşin bitince: npx tsc --noEmit && npm run build && npm run dev ile test
```

---

## PROMPT 5 — Polish & UX

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü.

TÜM rooster-arena dosyalarını oku (games/app/rooster-arena/, games/lib/rooster/, games/lib/scenes/RoosterArenaScene.ts, games/components/rooster/, games/app/globals.css)

═══════════════════════════════════════════════
GÖREV: Polish — UX, animasyon, edge case, accessibility
═══════════════════════════════════════════════

1. BATTLE SCENE İYİLEŞTİRMELERİ:
   - Camera effects: critical → shake(200, 0.015), KO → shake(400, 0.03) + flash(400,255,50,50)
   - Damage preview: hover → ghost bar on HP
   - Stamina regen: "+3" float text
   - KO slow-motion: this.time.timeScale = 0.3 → 1.5sn sonra 1.0
   - Turn geçiş: "Turn 7" flash text

2. CREATOR İYİLEŞTİRMELERİ:
   - Step indicator: dot + line + check marks
   - Pattern seçim animasyonu
   - Stat count-up animasyonu
   - Power Rating büyük gösterim
   - Validation: boş isim, duplicate isim uyarı

3. RESULT EKRANI:
   - XP bar fill animasyonu (useEffect delay)
   - Level up overlay (3sn, tıkla kapat)
   - Battle stats mini chart

4. RESPONSIVE & ACCESSIBILITY:
   - Portrait: 2×3 buton grid, landscape: 6×1
   - Touch feedback: scale 0.92
   - focus-visible outline
   - aria-label tüm interactive'lerde
   - prefers-reduced-motion: animasyonları kapat

5. EDGE CASES:
   - Rooster yok → "Create first" CTA
   - Meshy fail → graceful fallback + retry
   - Thumbnail expired → placeholder + badge
   - localStorage erişilemez → try-catch + in-memory
   - 0 stamina deadlock → auto-rest + UI warning
   - Network loss → bet queue
   - Double-click → 200ms debounce

6. CSS (globals.css'e ekle):
   @keyframes damage-float, victory-bounce, defeat-fall, stat-fill, level-up-glow, combo-pulse
   + @media (prefers-reduced-motion: reduce) guard

7. FINAL:
   npx tsc --noEmit && npm run build
   console.log kaldır (warn/error kalabilir)
   import path'ler @/ alias
   "use client" sadece component'lerde
```

---

## Çalıştırma Sırası

```
1. Prompt 1 → npx tsc --noEmit && npm run build
2. Prompt 2 → npx tsc --noEmit && npm run build
3. Prompt 3 → npx tsc --noEmit && npm run build
4. Prompt 4 → npx tsc --noEmit && npm run build && npm run dev
5. Prompt 5 → npm run build → final polish
6. git commit -m "feat(games): Rooster Arena RPG — battle engine + 3D creation + Meshy"
```

## v2 vs v3 vs v4 Karşılaştırma

| Özellik | v2 (benim) | v3 (Gemini) | v4 (final) |
|---------|-----------|-------------|------------|
| Combo System | ❌ | ✅ | ✅ |
| Buff/Debuff Stack | ❌ | ✅ | ✅ (simplified) |
| Evolution Stage | ❌ | ✅ | ✅ |
| Meshy art_style fix | ✅ | ❌ (yanlış) | ✅ |
| Phaser import fix | ✅ | ✅ | ✅ |
| Phaser timeScale fix | ✅ | ❌ (tweens.timeScale) | ✅ (time.timeScale) |
| Runtime texture load | partial | ❌ (yanlış pattern) | ✅ (load.start + filecomplete) |
| Particle v3.60+ | ❌ | ❌ | ✅ (this.add.particles) |
| Record vs Map | ✅ Map | ❌ Map | ✅ Record (JSON safe) |
| cooldownTurns vs ms | ❌ ms | ❌ ms | ✅ turns (turn-based) |
| SSR-safe wallet | partial | ❌ | ✅ |
| enable_pbr refine | ❌ | ❌ | ✅ |
| Meshy credit info | ✅ | ✅ | ✅ |
| Thumbnail expiry | ✅ | ✅ | ✅ |
| Battle Replay | ❌ | ✅ | ✅ |
| Accessibility | ❌ | ✅ | ✅ |
| prefers-reduced-motion | ❌ | ✅ | ✅ |
| Network resilience | partial | ✅ | ✅ |
| Trading terms | ✅ | ✅ | ✅ |
| Docker build note | ❌ | ❌ | ✅ |

## Dependency Notu

Ek paket yok — mevcut stack yeterli:
- phaser (3.90), next (15.x), react (19.x), tailwindcss (4.x)
- crypto.randomUUID() → native
- WebAudio → native
- Meshy API key: .env'de MESHY_API_KEY
