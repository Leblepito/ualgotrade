# 🐓 Rooster Arena — Claude Code Prompt Pack v7 (TRUE FINAL)

> v1→v2→v3→v4→v5→v6→ **v7**: Tüm bilgi eritildi. Çelişki yok. Deprecated yok. Kopyala-çalıştır.
>
> **Proje:** `games/` — Next.js 15, Phaser 3.90, Tailwind 4, TS strict
> **Sıra:** Prompt 1 → 2 → 3 → 4 → 5 (her biri öncekine bağımlı)
> **Her prompt sonrası:** `cd games && npx tsc --noEmit && npm run build`

---

## PROMPT 1 / 5 — Data Layer + Battle Engine

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü: games/ klasörü.
Stack: Next.js 15 App Router, Phaser 3.90, Tailwind 4, TypeScript strict.

Önce şu dosyaları oku ve yapıyı anla:
- games/lib/types.ts
- games/lib/xp.ts
- games/lib/auth.ts
- games/lib/api.ts
- games/app/trading-arena/page.tsx

═══════════════════════════════════════
GÖREV: games/lib/rooster/ klasörü — 7 dosya
═══════════════════════════════════════

KURALLAR (tüm dosyalar):
- "use client" KULLANMA — saf TS modüller
- Strict TS, any yasak
- Fonksiyonlar PURE: side effect yok, yeni obje döner
- ID: crypto.randomUUID() — nanoid import etme
- Cooldowns tipi: Record<MoveType, number> — Map KULLANMA (JSON uyumsuz)
- JSDoc her public fonksiyonda

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 1: games/lib/rooster/types.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type PatternType = "solid" | "striped" | "spotted" | "flame" | "ice" | "shadow";
export type SizeType = "small" | "medium" | "large";
export type MoveType = "peck" | "wing_strike" | "heavy_kick" | "dodge" | "taunt" | "fury";
export type BuffType = "taunted" | "dodging" | "enraged";
export type DifficultyType = "easy" | "normal" | "hard";
export type BattleStatus = "fighting" | "player_won" | "opponent_won";
export type EvolutionStage = "base" | "evolved" | "legendary";

export interface RoosterStats {
  hp: number; maxHp: number;
  attack: number; defense: number; speed: number;
  stamina: number; maxStamina: number;
}

export interface RoosterStyle {
  bodyColor: string;    // hex "#cc3300"
  combColor: string;
  tailColor: string;
  eyeColor: string;
  pattern: PatternType;
  size: SizeType;
}

export interface Rooster {
  id: string;
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  wins: number;
  losses: number;
  stats: RoosterStats;
  style: RoosterStyle;
  powerRating: number;
  createdAt: number;
  meshyTaskId?: string;
  meshyPreviewTaskId?: string;
  thumbnailUrl?: string;
  modelUrl?: string;
  thumbnailExpiry?: number;   // Meshy 3 gün retention — epoch ms
}

export interface MoveDefinition {
  type: MoveType;
  label: string;
  tradingTerm: string;        // eğitim: "Scalp Trade" vb.
  damage: number;             // attack çarpanı, 0 = hasar yok
  staminaCost: number;
  cooldownTurns: number;      // TURN bazlı, ms DEĞİL
  accuracy: number;           // 0–1
  description: string;
  icon: string;               // emoji
}

export interface ActiveBuff {
  type: BuffType;
  turnsRemaining: number;
}

export interface BattleFighter {
  rooster: Rooster;
  currentHp: number;
  currentStamina: number;
  buffs: ActiveBuff[];
  cooldowns: Record<MoveType, number>;  // move → kalan turn (0 = hazır)
  comboCount: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  criticalHits: number;
  biggestHit: number;
}

export interface BattleEvent {
  turn: number;
  timestamp: number;
  actor: "player" | "opponent";
  type: "attack" | "miss" | "critical" | "dodge_success" | "taunt_applied" |
        "buff_expired" | "ko" | "stamina_depleted" | "auto_rest" | "combo";
  move?: MoveType;
  damage?: number;
  message: string;
  comboCount?: number;
}

export interface BattleState {
  player: BattleFighter;
  opponent: BattleFighter;
  turn: number;
  events: BattleEvent[];
  status: BattleStatus;
  difficulty: DifficultyType;
  betAmount: number;
}

export interface BattleResult {
  won: boolean;
  xpEarned: number;
  coinsEarned: number;
  turnsPlayed: number;
  replayData: BattleEvent[];    // tüm event'ler — replay/share için
  stats: {
    damageDealt: number;
    damageTaken: number;
    criticalHits: number;
    biggestHit: number;
    comboMax: number;
  };
}

export interface RoosterStorage {
  saveRooster(rooster: Rooster): void;
  loadRoosters(): Rooster[];
  deleteRooster(id: string): void;
  getActiveRoosterId(): string | null;
  setActiveRoosterId(id: string): void;
}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 2: games/lib/rooster/moves.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { MoveType, MoveDefinition, BattleFighter } from "./types";

export const MOVES: Record<MoveType, MoveDefinition> = { ... };

Değerler:
  peck:        label "Quick Peck",   tradingTerm "Scalp Trade",   dmg 0.6, sta 8,  cd 0, acc 0.95, icon "⚡"
  wing_strike: label "Wing Strike",  tradingTerm "Swing Trade",   dmg 1.0, sta 15, cd 1, acc 0.85, icon "🪶"
  heavy_kick:  label "Heavy Kick",   tradingTerm "Position Trade", dmg 1.8, sta 25, cd 2, acc 0.65, icon "💥"
  dodge:       label "Dodge",        tradingTerm "Stop Loss",     dmg 0,   sta 10, cd 2, acc 1.0,  icon "💨"
  taunt:       label "Taunt",        tradingTerm "FUD Spread",    dmg 0,   sta 5,  cd 3, acc 1.0,  icon "😤"
  fury:        label "Fury Combo",   tradingTerm "Leverage Trade", dmg 2.5, sta 40, cd 3, acc 0.55, icon "🔥"

Her move'un description'ı hem mekanik hem trading analojisi içersin.

export function canUseMove(fighter: BattleFighter, moveType: MoveType): { usable: boolean; reason?: string }
  1. fighter.cooldowns[moveType] > 0 → "X turn cooldown"
  2. fighter.currentStamina < MOVES[moveType].staminaCost → "Not enough stamina"
  3. else → { usable: true }

export function getUsableMoves(fighter: BattleFighter): MoveType[]
  MOVES key'lerini filtrele: canUseMove().usable === true olanlar

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 3: games/lib/rooster/stats.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { RoosterStats, RoosterStyle, EvolutionStage } from "./types";

Size:  small → {hpMult:0.9, spdMult:1.1}  medium → {1.0, 1.0}  large → {1.15, 0.9}

Pattern bonusları:
  solid   "Blue Chip"      {atk:2, def:2, spd:2, sta:0}
  striped "Diversified"    {atk:0, def:3, spd:3, sta:0}
  spotted "HODL"           {atk:0, def:0, spd:0, sta:8}
  flame   "FOMO Bull"      {atk:4, def:0, spd:2, sta:0}
  ice     "Diamond Hands"  {atk:0, def:4, spd:0, sta:5}
  shadow  "Dark Pool"      {atk:2, def:0, spd:5, sta:0}

export function generateStats(level: number, style: RoosterStyle): RoosterStats
  base = 10 + level × 3
  hp     = round((80 + level×15) × sizeHpMult)
  attack = base + patternBonus.atk
  defense= round(base × 0.7) + patternBonus.def
  speed  = round(base × 0.8 × sizeSpdMult) + patternBonus.spd
  stamina= 100 + level×2 + patternBonus.sta
  return { hp, maxHp:hp, attack, defense, speed, stamina, maxStamina:stamina }

export function calcPowerRating(stats: RoosterStats): number
  round((stats.maxHp×0.3 + stats.attack×2.5 + stats.defense×2.0 + stats.speed×1.5 + stats.maxStamina×0.5) / 7)

export function calcLevel(totalXp: number): { level, current, needed, progress }
  Tablo: [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5200]
  11+: 5200 + (level-10)×1500

export function xpForLevel(level: number): number

export function getEvolutionStage(level: number): EvolutionStage
  1–4 → "base"   5–9 → "evolved"   10+ → "legendary"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 4: games/lib/rooster/battle.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { MOVES, canUseMove, getUsableMoves } from "./moves";
import { chooseAIMove } from "./ai";
import type { ... } from "./types";

TÜM FONKSİYONLAR PURE — spread ile kopyala, mutate etme.

export function createBattleFighter(rooster: Rooster): BattleFighter
  HP/stamina full, buffs [], comboCount 0, tüm istatistikler 0
  cooldowns: { peck:0, wing_strike:0, heavy_kick:0, dodge:0, taunt:0, fury:0 }

export function initBattleState(player, opponent, difficulty, betAmount): BattleState

export function calcDamage(attacker: BattleFighter, defender: BattleFighter, move: MoveDefinition):
  { damage: number; hit: boolean; critical: boolean; comboMultiplier: number }

  1. HIT:
     acc = move.accuracy
     defender has "dodging" → acc × 0.3
     attacker has "taunted" → acc × 0.7
     hit = Math.random() < acc

  2. move.damage === 0 → return {damage:0, hit:true, critical:false, comboMultiplier:1}

  3. COMBO (yalnızca hit && damage > 0):
     hit ise: newCombo = attacker.comboCount + 1
     miss ise: newCombo = 0   ← TÜM miss'ler combo kırar (fury dahil)
     comboMult = min(1.5, 1.0 + (newCombo - 1) × 0.15)
       // hit1=×1.0  hit2=×1.15  hit3=×1.3  hit4+=×1.5

  4. CRITICAL:
     critChance = min(0.25, attacker.rooster.stats.speed / 200)
     critical = Math.random() < critChance
     critMult = critical ? 1.5 : 1.0

  5. DAMAGE:
     raw = attacker.rooster.stats.attack × move.damage × comboMult × critMult
     reduction = defender.rooster.stats.defense × 0.3
     final = max(1, round(raw - reduction))

export function tickBuffs(fighter): { fighter: BattleFighter; expiredEvents: BattleEvent[] }
  turnsRemaining -= 1; ≤0 → kaldır, event üret

export function applyBuff(fighter, buff): BattleFighter
  Aynı tip varsa → overwrite turnsRemaining; yoksa → push

export function tickCooldowns(cds: Record<MoveType, number>): Record<MoveType, number>
  Her > 0 olan değer -= 1

export function applyMove(state, actor: "player"|"opponent", moveType): BattleState
  1. Move al, stamina düş, cooldown set
  2. dodge → applyBuff(karşı, {type:"dodging", turnsRemaining:1})
  3. taunt → applyBuff(karşı, {type:"taunted", turnsRemaining:2})
  4. damage > 0 → calcDamage → HP düş, stats güncelle
  5. hit → comboCount += 1, miss → comboCount = 0
  6. Event üret; combo ≥ 2 ise ek "combo" event
  7. HP ≤ 0 → "ko" event, status güncelle
  8. Return yeni state

export function executeTurn(state, playerMove: MoveType): BattleState
  GUARD: status !== "fighting" → return state
  1. turn += 1
  2. tickBuffs() her iki taraf → expired event'leri state.events'e ekle
  3. tickCooldowns() her iki taraf
  4. Stamina regen: +3 + floor(speed/30), cap maxStamina
  5. PLAYER DEADLOCK: getUsableMoves(player).length === 0
     → auto-rest: stamina += 15, cap max, "auto_rest" event, player move ATLANIR
  6. Deadlock yoksa → applyMove(state, "player", playerMove)
  7. status !== "fighting" → return (opponent KO)
  8. OPPONENT DEADLOCK check → benzer auto-rest
  9. AI move: chooseAIMove(state, difficulty)
  10. applyMove(state, "opponent", aiMove)
  11. Return state

export function calculateBattleResult(state): BattleResult
  won = status === "player_won"
  diffBonus = {easy:0, normal:40, hard:80}
  xpEarned = won ? 80 + diffBonus[difficulty] : 20
  coinsEarned = won ? betAmount × 2 : 0
  replayData = state.events   ← TÜM event'ler
  stats: player fighter'dan aggregate (comboMax = events'den hesapla)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 5: games/lib/rooster/ai.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { Rooster, BattleState, DifficultyType, MoveType, PatternType } from "./types";
import { generateStats, calcPowerRating, calcLevel } from "./stats";
import { canUseMove, getUsableMoves } from "./moves";

const OPPONENT_NAMES: string[] — en az 20, trading temalı:
  "Rekt Rooster", "Diamond Beak", "FUD Feather", "Moon Cock", "Whale Watcher",
  "Rug Puller", "Pump King", "Bear Slayer", "Bull Runner", "Bag Holder",
  "Paper Wings", "Iron Claw", "Flash Crash", "Green Candle", "Red Candle",
  "Liquidator", "Short Squeeze", "Fib Fury", "Bollinger Beast", "MACD Master",
  "RSI Ranger", "VWAP Vulture", "Doji Destroyer"

const COUNTER_PATTERN: Record<PatternType, PatternType> = {
  flame:"ice", ice:"shadow", shadow:"flame",
  solid:"flame", striped:"shadow", spotted:"ice"
};

export function generateOpponent(playerLevel, difficulty): Rooster
  level: easy→max(1,playerLevel-1)  normal→playerLevel  hard→playerLevel+1
  style: easy/normal→random  hard→counter-pattern + medium/large size
  id: crypto.randomUUID()
  stats/powerRating/xpToNext hesapla

export function chooseAIMove(state, difficulty): MoveType
  const usable = getUsableMoves(state.opponent);
  if usable.length === 0 → "peck" (deadlock executeTurn'de yakalanır)

  EASY: %60 random usable, %40 normal mantık
  NORMAL:
    1. opp HP < %20 && canUse fury → fury
    2. player has taunted && canUse heavy_kick → heavy_kick
    3. opp stamina < 15 → peck
    4. player HP < %40 && opp combo > 0 && canUse wing_strike → wing_strike
    5. opp buffs boş && stamina > 30 && canUse taunt → %30 taunt, %70 wing_strike
    6. player combo ≥ 2 && canUse dodge → dodge
    7. Default weighted: peck %25, wing_strike %45, heavy_kick %20, dodge %10

  HARD: normal + ekstra:
    - player stamina < 20 → heavy_kick
    - player dodge kullandıysa önceki turn → taunt
    - %20 exploit: player en düşük stat'a göre seç

  FINAL: seçilen move canUseMove() fail ederse → usable[0]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 6: games/lib/rooster/storage.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { Rooster, RoosterStorage } from "./types";

const STORAGE_KEY = "u2algo_roosters";
const ACTIVE_KEY = "u2algo_active_rooster";

function isStorageAvailable(): boolean — try/catch localStorage test

class LocalRoosterStorage implements RoosterStorage { ... }
  HER metod try-catch. Bozuk veri → filtrele, console.error.

export const roosterStorage = new LocalRoosterStorage();

export function getStorageUsage(): { count: number; limit: number }
  limit: 10 (sabit)

export function exportRosters(): string
export function importRosters(json: string): number

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 7: games/lib/rooster/index.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export * from "./types";
export * from "./moves";
export * from "./stats";
export * from "./battle";
export * from "./ai";
export * from "./storage";

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

İşin bitince: npx tsc --noEmit — hata varsa düzelt.
```

---

## PROMPT 2 / 5 — Phaser Battle Scene

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü: games/

Önce oku:
- games/lib/rooster/ (Prompt 1'deki TÜM dosyalar — özellikle types.ts, battle.ts, ai.ts, moves.ts)
- games/lib/scenes/MarketPacmanScene.ts (SFX pattern: programmatik WebAudio)
- games/lib/scenes/BollingerStormScene.ts (Graphics çizim pattern)
- games/components/PhaserGame.tsx (configFactory pattern)
- games/components/FPSMonitor.tsx (adaptive quality)

═══════════════════════════════════════
GÖREV: games/lib/scenes/RoosterArenaScene.ts
═══════════════════════════════════════

KRİTİK PHASER 3.90 KURALLARI:
- import * as Phaser from "phaser";  ← projede linter bunu zorluyor, başka pattern KULLANMA
- Slow-motion: this.time.timeScale = 0.3  ← (this.tweens.timeScale DEĞİL)
- Particle: this.add.particles(x, y, textureKey, config) ← eski manager yok
- Particle texture yoksa: this.make.graphics({}).generateTexture("ptx_white", 4, 4)
- Runtime texture yükleme: this.load.image(key, url) → this.load.start() → this.load.on("filecomplete-image-" + key, cb)
  5sn timeout: load başarısız olursa programmatik çizime düş
- Camera shake: this.cameras.main.shake(duration, intensity)
- Camera flash: this.cameras.main.flash(duration, r, g, b)

━━━━ SCENE SINIFI ━━━━

export default class RoosterArenaScene extends Phaser.Scene {
  constructor() { super({ key: "RoosterArenaScene" }); }

  // DATA — configFactory'de property olarak set edilir (init yerine)
  public playerRooster!: Rooster;
  public opponentRooster!: Rooster;
  public difficulty!: DifficultyType;
  public betAmount!: number;

  // CALLBACKS — React'e bildirim
  public onBattleUpdate?: (state: BattleState) => void;
  public onBattleEnd?: (result: BattleResult) => void;

  private battleState!: BattleState;
  private animating = false;  // çift tıklama koruması
}

Scale config (configFactory'den gelecek):
  width: 800, height: 500, backgroundColor: "#0a0e17"
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH,
    min: { width: 400, height: 300 }, max: { width: 960, height: 600 } }

━━━━ create() SIRASI ━━━━

1. Particle texture üret:
   const gfx = this.make.graphics({ x:0, y:0, add:false });
   gfx.fillStyle(0xffffff); gfx.fillRect(0, 0, 4, 4);
   gfx.generateTexture("ptx_white", 4, 4); gfx.destroy();

2. initBattleState(this.playerRooster, this.opponentRooster, this.difficulty, this.betAmount)

3. Arka plan: gradient rect + yatay ince çizgiler (chart hissi, alpha 0.03)

4. Horozları renderla: player x≈180, opponent x≈620, y≈250

5. HP/Stamina bar'lar

6. Move butonları (alt kısım)

7. Event log alanı (sağ üst)

8. "FIGHT!" text → 1sn fade → idle anim başlat

9. Thumbnail yükleme (varsa):
   this.load.image("player_tex", this.playerRooster.thumbnailUrl!);
   this.load.start();
   this.load.on("filecomplete-image-player_tex", () => { sprite'ı güncelle });
   // 5sn timeout — yüklenemezse programmatik çizimde kal
   this.time.delayedCall(5000, () => { if (!loaded) { /* zaten Graphics ile çizili, sorun yok */ } });

━━━━ HOROZ RENDER ━━━━

renderRooster(x, y, style: RoosterStyle, mirrored: boolean, evolutionStage: EvolutionStage): Phaser.GameObjects.Container

Programmatik çizim (Graphics):
  Gölge: fillEllipse altında, 0x000000 alpha 0.2
  Gövde: fillEllipse(0, 0, 50, 40), bodyColor (hex→0x dönüşümü: parseInt(color.slice(1), 16))
  İbik: 3 noktalı polygon üçgen, combColor, gövdenin üstünde
  Kuyruk: 3 lineTo eğrisi arkaya, tailColor, lineWidth 3
  Göz: fillCircle küçük, eyeColor + 0x000000 pupil
  Gaga: küçük üçgen, 0xffaa00
  Bacaklar: 2 dikey çizgi + 3'er pençe çizgisi, 0xcc8800
  mirrored: container.setScale(-1, 1) — text child'ları da flip edileceği için text'leri container dışında tut veya ayrı flip

Evolution overlay:
  "base" → yok
  "evolved" → gövde etrafında stroke daire, alpha 0.3, pulse tween
  "legendary" → particle emitter:
    this.add.particles(x, y, "ptx_white", {
      speed: {min:10, max:30}, scale: {start:0.8, end:0},
      lifespan: 800, quantity: 1, frequency: 200,
      tint: patternRenk, blendMode: "ADD"
    })
    // flame→0xff6600, ice→0x44aaff, shadow→0x8b5cf6, solid→0xffd700, striped→0x22d3ee, spotted→0x4ade80

IDLE animasyon:
  this.tweens.add({ targets: container, y: baseY-3, yoyo:true, repeat:-1, duration:800, ease:"Sine.easeInOut" });

ATTACK anim: x: mirrored ? -60 : +60, duration:200, yoyo:true, ease:"Back.easeIn"
HIT anim: setTint(0xff0000) → 100ms → clearTint + shake x±4 3 kez 50ms arası
DODGE anim: x: ±40, alpha:0.5, duration:300, yoyo:true
KO anim: angle:90, y:+50, alpha:0, duration:800, ease:"Bounce.easeOut"
VICTORY anim: y:-20, duration:400, yoyo:true, repeat:3, ease:"Back.easeOut"

━━━━ HP & STAMINA BAR ━━━━

createBar(x, y, width, height, label): { bg, fill, update(current, max) }

HP: 200×14px. Renk: >60%→0x00ff88, >30%→0xffd700, ≤30%→0xff3366. Tween 400ms.
Üst: "İsim Lv.X" text. Sağ: "127/200" text.

Stamina: HP altında, 200×8px, renk 0x6366f1.

Damage preview ghost bar:
  Ayrı rect, HP fill üzerinde, alpha 0.3 kırmızı.
  Default: visible=false. Move butonuna pointerover → göster. pointerout → gizle.

━━━━ MOVE BUTONLARI ━━━━

6 buton, Phaser.GameObjects.Container.

Layout responsive:
  this.scale.on("resize", (gameSize) => {
    gameSize.height > gameSize.width ? 2×3 grid : 3×2 veya 6×1
  });

Her buton:
  Rounded rect (Graphics ile çiz, fillRoundedRect)
  İkon (emoji text, 20px)
  Label (11px, #e2e8f0)
  Trading term (9px, #67e8f9)

States:
  Normal: fill 0x1e293b
  Hover (pointerover): fill 0x334155, scale 1.05 tween
  Press (pointerdown): scale 0.92 tween
  Release (pointerup): scale 1.0 tween
  Cooldown: fill 0x0f172a, alpha 0.5, "2 turns" text overlay
  No stamina: kırmızı stroke, "Low STA" text
  Disabled (battle over): alpha 0.3

Tooltip (800ms delay pointerover):
  "Wing Strike (Swing Trade)\nDmg: ~45-67 | Acc: 85%\nCost: 15 STA | CD: 1 turn"

━━━━ FLOATING TEXT ━━━━

showFloatingText(x, y, text, color, fontSize):
  const t = this.add.text(x, y, text, {fontSize, color, fontFamily:"monospace", fontStyle:"bold"}).setOrigin(0.5).setDepth(5);
  this.tweens.add({ targets:t, y:y-40, alpha:0, duration:1000, ease:"Power2", onComplete: ()=>t.destroy() });

Normal: "-45" beyaz 20px
Critical: "💥 -67" sarı 28px + camera shake(200, 0.015)
Miss: "MISS" gri 16px
Combo: "🔥 ×3" turuncu 22px
Regen: "+3 STA" yeşil 12px (stamina bar yanında)

━━━━ EVENT LOG ━━━━

Sağ üst container. Son 4 event. Yeni event slide-in, 5. event fade-out + destroy.
Text: 10px, #94a3b8, wordWrap 180px.

━━━━ BATTLE FLOW ━━━━

handlePlayerMove(moveType):
  1. status !== "fighting" || this.animating → return
  2. canUseMove() fail → buton shake tween + return
  3. this.animating = true, butonlar alpha 0.6
  4. this.battleState = executeTurn(this.battleState, moveType)
  5. this.onBattleUpdate?.(this.battleState)
  6. ANİMASYON CHAIN (this.time.delayedCall zinciri):
     a. Player attack anim (200ms)
     b. 100ms bekle
     c. Opponent hit/dodge/miss anim + floating text (200ms)
     d. 300ms bekle
     e. Opponent attack anim (200ms) — auto_rest ise atla
     f. 100ms bekle
     g. Player hit/dodge/miss anim + floating text (200ms)
     h. HP/Stamina bar tween (400ms)
     i. Event log güncelle
     j. Cooldown text güncelle
  7. KO CHECK:
     if status !== "fighting":
       camera shake(400, 0.025) + flash(400)
       Kaybeden: KO anim
       Kazanan: victory anim
       this.time.timeScale = 0.3 → delayedCall(1500, () => this.time.timeScale = 1.0)
       Overlay text: "VICTORY!" veya "DEFEATED!"
       2sn sonra: this.onBattleEnd?.(calculateBattleResult(this.battleState))
  8. this.animating = false, butonlar re-enable

━━━━ SES — ArenaAudio ━━━━

class ArenaAudio (MarketPacmanScene SFX pattern'ı):
  private ctx: AudioContext | null = null;
  getCtx(): suspended ise resume. typeof AudioContext guard.

  hit(): sine 300→600Hz 0.08s gain 0.15
  miss(): triangle 400→200Hz 0.1s gain 0.08
  critical(): square 200→800Hz 0.15s gain 0.2
  dodge(): sine 600→900Hz 0.06s gain 0.1
  combo(): sine arpej [440,550,660] each 0.04s gain 0.12
  victory(): sine arpej [523,659,784,1047] each 0.12s gain 0.12
  defeat(): sawtooth 400→80Hz 0.5s gain 0.15
  buttonClick(): sine 1000Hz 0.03s gain 0.08

Singleton — scene destroy etmesin.

━━━━ update() ━━━━

Minimal: cooldown text güncelle (turn bazlı, ms timer yok).

━━━━ shutdown() ━━━━

Tüm tween'leri durdur. Listener'ları temizle. ArenaAudio'yu DESTROY ETME.

━━━━

İşin bitince: npx tsc --noEmit
```

---

## PROMPT 3 / 5 — Rooster Creation + Meshy 3D

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü: games/

Önce oku:
- games/app/api/meshy/route.ts
- games/lib/rooster/ (tüm dosyalar)
- games/lib/auth.ts
- games/lib/api.ts

═══════════════════════════════════════
GÖREV: Meshy entegrasyonu + creation UI component'leri
═══════════════════════════════════════

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 1: games/app/api/meshy/route.ts — GÜNCELLE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Mevcut kodu KORU, aşağıdakileri EKLE/DEĞİŞTİR:

POST handler:
  body'den oku: { prompt, negativePrompt, mode, model, previewTaskId }

  mode "preview" (default):
    Meshy API'ye gönder:
    {
      mode: "preview",
      prompt: body.prompt,       // max 600 karakter
      negative_prompt: body.negativePrompt || "",
      // art_style GÖNDERMEYECEKSİN — meshy-6'da deprecated
      ai_model: MODEL_MAP[body.model || "meshy-6"],    // ← body.model DEĞİL, mapping
      topology: "quad",
      target_polycount: 10000,
      should_remesh: true
    }

  CLIENT → MESHY API FIELD MAPPING:
    model "meshy-6" → ai_model: "meshy-6"      (veya Meshy'nin beklediği exact string)
    model "meshy-5" → ai_model: "meshy-5"
    model "latest"  → ai_model: "meshy-6"      (alias)
    const MODEL_MAP: Record<string, string> = { "meshy-6":"meshy-6", "meshy-5":"meshy-5", "latest":"meshy-6" };

  mode "refine":
    body.previewTaskId zorunlu (yoksa 400)
    Meshy API'ye:
    {
      mode: "refine",
      preview_task_id: body.previewTaskId,
      enable_pbr: true       // metallic/roughness/normal maps
    }

GET handler — response'a ekle:
  thumbnailUrl: data.thumbnail_url
  modelUrl: data.model_urls?.glb || data.model_urls?.obj || null
  progress: data.progress || 0
  status: data.status

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 2: games/lib/rooster/meshy.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { getAccessToken } from "@/lib/auth";

export function generateRoosterPrompt(style: RoosterStyle, name: string): string
  MAX 600 KARAKTER. Template:
  "A fierce cartoon rooster named {name}, {size} build, {bodyColor} body, {combColor} comb, {tailColor} tail, {eyeColor} eyes. {patternDesc}. Battle stance, stylized game asset, vibrant"

  Pattern açıklamaları:
    flame → "Fire particles, ember feathers, orange aura"
    ice → "Frost crystals, icy shimmer"
    shadow → "Dark aura, glowing eyes, smoke"
    striped → "Bold tiger stripes"
    spotted → "Leopard spots on feathers"
    solid → "Clean solid feathers, metallic sheen"

  Sonucu 600 karaktere KES.

export function generateNegativePrompt(): string
  "ugly, blurry, deformed, extra limbs, nsfw, text, watermark, human, realistic"

export async function requestPreviewModel(style, name): Promise<{ taskId: string }>
  POST /api/meshy, auth header, body: { prompt, negativePrompt, mode:"preview", model:"meshy-6" }
  Response 503 → throw new Error("Meshy not available")  ← API key yoksa server 503 döner

export async function requestRefineModel(previewTaskId): Promise<{ taskId: string }>
  POST /api/meshy, body: { mode:"refine", previewTaskId }

export async function pollModelStatus(taskId): Promise<{ status, progress, thumbnailUrl?, modelUrl? }>
  GET /api/meshy?taskId=xxx

export function startPolling(taskId, onProgress, onComplete, onError): { cancel: () => void }
  RECURSIVE setTimeout — setInterval KULLANMA:
  let cancelled = false; let timeoutId: ReturnType<typeof setTimeout>; let pollCount = 0;
  const MAX_POLLS = 60;  // 5 dakika
  const poll = async () => {
    if (cancelled) return;
    pollCount++;
    if (pollCount > MAX_POLLS) { onError("timeout"); return; }
    try {
      const data = await pollModelStatus(taskId);
      onProgress(data.progress);
      if (data.status === "SUCCEEDED") { onComplete({ thumbnailUrl: data.thumbnailUrl, modelUrl: data.modelUrl }); return; }
      if (data.status === "FAILED" || data.status === "EXPIRED") { onError(data.status); return; }
      timeoutId = setTimeout(poll, 5000);
    } catch (e) { onError(String(e)); }
  };
  poll();
  return { cancel: () => { cancelled = true; clearTimeout(timeoutId); } };

export function isThumbnailExpired(rooster: Rooster): boolean
  if (!rooster.thumbnailExpiry) return false;
  return Date.now() > rooster.thumbnailExpiry;

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 3: games/components/rooster/RoosterCreator.tsx
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

"use client";

Props: { onComplete: (rooster: Rooster) => void; onCancel: () => void; }

4 adımlı wizard (step: 1|2|3|4).

STEP INDICATOR: 4 dot + bağlayan çizgi
  Geçmiş: bg-emerald-500, ✓
  Aktif: bg-cyan-500, animate-pulse
  Gelecek: bg-slate-600

Her adımda: "← Back" (step > 1), "Next →"

ADIM 1 — İsim & Boyut:
  Input: maxLength 20, trim, boşsa Next disabled
  Size: 3 kart, avantaj/dezavantaj yazılı
  Seçili: border-cyan-400 + ring

ADIM 2 — Renk & Pattern:
  4 renk seçici: 8 preset daire + hex input
  PRESET TEMALAR:
    🔥 Fire Lord → body=#cc3300 comb=#ff6600 tail=#ff9900 eye=#ffcc00 pattern=flame
    ❄️ Ice King → body=#4488cc comb=#88ccff tail=#aaddff eye=#ffffff pattern=ice
    🌑 Shadow Walker → body=#2d1b4e comb=#6b3fa0 tail=#4a2d7a eye=#ff00ff pattern=shadow
    👑 Golden Champion → body=#daa520 comb=#ffd700 tail=#ffec8b eye=#ff4500 pattern=solid
    🌿 Forest Spirit → body=#2d5a27 comb=#8b0000 tail=#228b22 eye=#7fff00 pattern=spotted
  Pattern: 6 kart, trading terimi + stat bonus
  Canlı stat preview: StatBars component

ADIM 3 — 3D Model (Opsiyonel):
  requestPreviewModel() → progress bar → thumbnail
  Hata: mesaj + Retry + Skip
  503 hatası → "3D model generation is not available" + otomatik skip seçeneği
  "⏩ Skip" her zaman görünür
  MESHY API KEY yoksa server 503 döner → UI bunu yakala, skip öner

ADIM 4 — Onay:
  RoosterCard preview + StatBars + Power Rating
  "🐓 Create Rooster" → roosterStorage.saveRooster() → onComplete(rooster)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 4: games/components/rooster/RoosterCard.tsx
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Props: { rooster: Rooster; selected?: boolean; onClick?: () => void; compact?: boolean; showStats?: boolean; }

Compact: thumbnail 48px | isim+level | pattern badge | power rating
Full: thumbnail 120px veya placeholder gradient, isim, level, pattern, size, evolution, W/L, stats

Placeholder: bodyColor→tailColor gradient + pattern emoji (flame→🔥, ice→❄️, shadow→🌑, solid→⭐, striped→🐯, spotted→🐆)
Expired thumbnail: placeholder göster + küçük "expired" text

Selected: border-cyan-400, shadow-lg shadow-cyan-500/20

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 5: games/components/rooster/StatBars.tsx
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Props: { stats: RoosterStats; compact?: boolean; animateOnMount?: boolean; }

5 bar: HP(emerald) ATK(orange) DEF(blue) SPD(yellow) STA(purple)
Max ref: HP~350, ATK~80, DEF~60, SPD~70, STA~150
animateOnMount: useEffect + 50ms delay → fill width set

━━━━

Styling: glass-panel, glass-card, text-gradient. İşin bitince: npx tsc --noEmit
```

---

## PROMPT 4 / 5 — Game Page & Integration

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü: games/

Önce oku:
- games/app/page.tsx
- games/app/market-pacman/page.tsx (Phaser page pattern — configFactory, dynamic import)
- games/components/SiteNav.tsx, SiteFooter.tsx
- games/components/PhaserGame.tsx
- games/components/games/ShareButtons.tsx
- games/components/rooster/ (tüm)
- games/lib/rooster/ (tüm)
- games/lib/scenes/RoosterArenaScene.ts
- games/hooks/useCoinBalance.ts
- games/lib/xp.ts, games/lib/auth.ts

═══════════════════════════════════════
GÖREV: Game page + entegrasyonlar
═══════════════════════════════════════

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 1: games/app/rooster-arena/page.tsx
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

"use client";

type GameScreen = "roster" | "select" | "matchmaking" | "battle" | "result";

İzin verilen geçişler:
  roster → select (rooster seç)
  select → roster (geri)
  select → matchmaking (Enter Arena)
  matchmaking → battle (otomatik 2sn)
  battle → result (scene callback)
  result → roster | select

═══ ROSTER ═══
SiteNav + SiteFooter. Header "🐓 Rooster Arena".
Grid: loadRoosters() → RoosterCard + "Create New" kart.
showCreator → RoosterCreator inline.
Rooster yoksa: empty state + CTA.

═══ SELECT ═══
Seçili rooster büyük kart + StatBars.
Difficulty 3 kart (easy/normal/hard, renk kodlu).
Bet: 0/100/500/1000 u2C, bakiye kontrolü.
"Win: +X u2C + Y XP" / "Lose: -X u2C + 20 XP"
"⚔️ Enter Arena" — bet>0 ise confirm dialog.

═══ MATCHMAKING ═══
"Finding opponent..." 1.5sn. generateOpponent(). VS layout.
Stat karşılaştırma yan yana bar. 2sn → battle.

═══ BATTLE ═══
PhaserGame wrapper. SCENE DATA PASSING:

  const PhaserGame = dynamic(
    () => import("@/components/PhaserGame").then(m => ({ default: m.PhaserGame })),
    { ssr: false }
  );

  configFactory: (Phaser) => {
    const RoosterArenaScene = require("@/lib/scenes/RoosterArenaScene").default;
    const scene = new RoosterArenaScene();

    // DATA — property olarak set et (init() DEĞİL)
    scene.playerRooster = selectedRooster;
    scene.opponentRooster = opponent;
    scene.difficulty = difficulty;
    scene.betAmount = betAmount;

    // CALLBACKS
    scene.onBattleEnd = (result) => {
      setBattleResult(result);
      setScreen("result");
    };

    return {
      type: Phaser.AUTO, width: 800, height: 500, backgroundColor: "#0a0e17",
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH,
        min: { width: 400, height: 300 }, max: { width: 960, height: 600 } },
      physics: { default: "arcade" as const, arcade: { gravity: {x:0,y:0}, debug: false } },
      scene: [scene],
    };
  }

  FPSMonitor ekle.

beforeunload:
  useEffect(() => {
    if (betAmount > 0 && screen === "battle") {
      const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
      window.addEventListener("beforeunload", handler);
      return () => window.removeEventListener("beforeunload", handler);
    }
  }, [betAmount, screen]);

═══ RESULT ═══
Won: "🏆 VICTORY!" + XP + coins. Lost: "💀 DEFEATED" + 20 XP.
Battle stats grid: damage dealt/taken, criticals, biggest hit, combo max, turns.
Rooster XP güncelle: xp += result.xpEarned → calcLevel() → level up check.
Level up → generateStats() yeniden hesapla, "🎉 LEVEL UP!" overlay.
Win/loss count güncelle. saveRooster().
addXP("rooster_battle_win" veya "rooster_battle_loss").
ShareButtons. Play Again / Back to Roster / Back to Games.

POST-BATTLE: initBetFlush() çağır (wallet flush).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 2: games/app/page.tsx — GÜNCELLE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PATTERN_GAMES array'ine İLK SIRAYA ekle:
{
  href: "/rooster-arena",
  title: "Rooster Arena",
  icon: "🐓",
  iconGradient: "from-red-500 to-orange-600",
  description: "Create your rooster, customize stats, and battle AI opponents. Every move teaches a trading concept!",
  badges: [
    { label: "RPG", color: "bg-red-500/20 text-red-300" },
    { label: "Battle", color: "bg-orange-500/20 text-orange-300" },
    { label: "NEW", color: "bg-yellow-500/20 text-yellow-300" },
  ],
}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 3: games/lib/xp.ts — GÜNCELLE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

XP_TABLE'a ekle:
  rooster_battle_win: 100,
  rooster_battle_loss: 25,
  rooster_create: 50,
  rooster_level_up: 75,

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 4: games/lib/rooster/wallet.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";

interface PendingBetAction {
  type: "place" | "claim";
  amount: number;
  timestamp: number;
}

const PENDING_KEY = "u2algo_pending_bets";

function loadPending(): PendingBetAction[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) || "[]"); }
  catch { return []; }
}

function savePending(items: PendingBetAction[]): void {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(items)); } catch {}
}

async function betApiCall(path: string, amount: number): Promise<boolean> {
  const token = getAccessToken();
  if (!token) return false;
  try {
    const res = await fetch(`${apiBaseUrl()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount, source: "rooster_arena" }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch { return false; }
}

export async function placeBattleBet(amount: number): Promise<boolean> {
  if (amount <= 0) return true;
  const ok = await betApiCall("/api/wallet/deduct", amount);
  if (!ok) { savePending([...loadPending(), { type: "place", amount, timestamp: Date.now() }]); }
  return ok;
}

export async function claimBattleWin(amount: number): Promise<boolean> {
  if (amount <= 0) return true;
  const ok = await betApiCall("/api/wallet/credit", amount);
  if (!ok) { savePending([...loadPending(), { type: "claim", amount, timestamp: Date.now() }]); }
  return ok;
}

export async function flushPendingBets(): Promise<void> {
  const pending = loadPending();
  if (!pending.length) return;
  const remaining: PendingBetAction[] = [];
  for (const item of pending) {
    const ok = await betApiCall(item.type === "place" ? "/api/wallet/deduct" : "/api/wallet/credit", item.amount);
    if (!ok) remaining.push(item);
  }
  savePending(remaining);
}

// LAZY INIT — module load'da çalışmaz, component useEffect'inde çağır
export function initBetFlush(): void {
  if (typeof window === "undefined") return;
  flushPendingBets();
  // Ek: visibility change'de tekrar flush
  // BU FONKSİYONU ÇAĞIRAN COMPONENT kendi useEffect'inde listener eklesin
}

━━━━

İşin bitince: npx tsc --noEmit && npm run build && npm run dev
```

---

## PROMPT 5 / 5 — Polish & UX

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü: games/

TÜM rooster-arena dosyalarını oku:
- games/app/rooster-arena/page.tsx
- games/lib/rooster/ (tüm)
- games/lib/scenes/RoosterArenaScene.ts
- games/components/rooster/ (tüm)
- games/app/globals.css

═══════════════════════════════════════
GÖREV: Polish — UX, animasyon, edge case, erişilebilirlik
═══════════════════════════════════════

1. BATTLE SCENE:
   - Critical → camera shake(200, 0.015)
   - KO → camera shake(400, 0.025) + flash(400, 255, 50, 50)
   - KO slow-motion: this.time.timeScale = 0.3 → 1.5sn sonra 1.0
   - Damage preview ghost bar: pointerover → göster, pointerout → gizle
   - Stamina regen: "+3" yeşil float text her turn başında
   - Turn indicator: "Turn X" text ortada, 300ms fade
   - Combo 3+: kısa camera zoom (scale 1.02 → 1.0, 300ms)

2. ROOSTER CREATOR:
   - Step indicator: dot + çizgi, geçmiş ✓, aktif pulse
   - Pattern seçiminde scale-105 0.1sn tween
   - Preset hover: tooltip 4 renk preview
   - Validation: boş isim, duplicate isim uyarısı

3. RESULT EKRANI:
   - XP bar fill anim: 0→current, 1sn delay CSS transition
   - Level up overlay: "🎉 LEVEL UP!", stat artışları, 3sn auto-close
   - Damage dealt vs taken: karşılaştırma bar

4. RESPONSIVE:
   - Battle butonları: portrait→2×3, landscape→3×2 veya 6×1
   - Touch: pointerdown scale 0.92, pointerup 1.0
   - Reduced motion: @media (prefers-reduced-motion: reduce) → animation: none

5. EDGE CASES:
   - Rooster yok → battle'a giremez, "Create first" CTA
   - Meshy 503 → "3D not available" + skip seçeneği
   - Thumbnail expired → placeholder + "expired" badge
   - localStorage hata → try-catch, continue
   - 0 stamina → "⚠️ Auto-resting..." text
   - Çift tıklama → this.animating guard
   - beforeunload → bet > 0 && battle

6. ACCESSIBILITY:
   - aria-label tüm butonlarda
   - focus-visible outline (mevcut globals.css)
   - aria-live="polite" event log'da

7. globals.css'e EKLE:

@keyframes damage-float {
  0% { opacity:1; transform:translateY(0) scale(1); }
  50% { opacity:0.8; transform:translateY(-20px) scale(1.1); }
  100% { opacity:0; transform:translateY(-40px) scale(0.9); }
}
@keyframes victory-bounce {
  0%,100% { transform:translateY(0); }
  50% { transform:translateY(-20px); }
}
@keyframes defeat-fall {
  0% { transform:rotate(0) translateY(0); opacity:1; }
  100% { transform:rotate(90deg) translateY(30px); opacity:0; }
}
@keyframes stat-fill { from { width:0%; } }
@keyframes level-up-glow {
  0%,100% { box-shadow:0 0 0 0 rgba(250,204,21,0); }
  50% { box-shadow:0 0 30px 10px rgba(250,204,21,0.3); }
}
@keyframes combo-pulse { 0% { transform:scale(1); } 50% { transform:scale(1.2); } 100% { transform:scale(1); } }

.animate-damage-float { animation: damage-float 1s ease-out forwards; }
.animate-victory-bounce { animation: victory-bounce 0.6s ease-in-out infinite; }
.animate-defeat-fall { animation: defeat-fall 0.8s ease-in forwards; }
.animate-stat-fill { animation: stat-fill 0.8s ease-out forwards; }
.animate-level-up-glow { animation: level-up-glow 1.5s ease-in-out infinite; }
.animate-combo-pulse { animation: combo-pulse 0.3s ease-in-out; }

@media (prefers-reduced-motion: reduce) {
  .animate-damage-float,.animate-victory-bounce,.animate-defeat-fall,
  .animate-stat-fill,.animate-level-up-glow,.animate-combo-pulse {
    animation: none !important;
  }
}

İşin bitince: npm run build — hata düzelt. console.log temizle.
```

---

## Çalıştırma Rehberi

```
SIRA          SONUÇ                                 KONTROL
─────────────────────────────────────────────────────────────
Prompt 1  →  games/lib/rooster/ (7 dosya)        →  tsc
Prompt 2  →  RoosterArenaScene.ts                 →  tsc
Prompt 3  →  meshy.ts + UI component'leri (3)     →  tsc
Prompt 4  →  page.tsx + page güncelle + xp + wallet → tsc + build + dev
Prompt 5  →  polish + globals.css                 →  build

Ek paket: yok. crypto.randomUUID() native.
Meshy: .env'de MESHY_API_KEY (yoksa 3D atlanır, oyun çalışır).
```
