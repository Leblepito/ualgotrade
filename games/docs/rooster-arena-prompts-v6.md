# Rooster Arena — Claude Code Prompt Pack v6

> v1→v5 tüm bilgi eritildi + v6 düzeltmeleri.
> **Çalıştırma:** Prompt 1'den 5'e sırayla. Her prompt sonrası `cd games && npx tsc --noEmit && npm run build`
> **Proje:** `games/` — Next.js 15, Phaser 3.90, Tailwind 4, TS strict

---

## v6 Düzeltmeleri (v5 üzerine)

### Hatalar Düzeltildi
1. **wallet.ts `savePending` tipi**: `typeof loadPending extends () => infer R ? R : never` → basit `PendingBetAction[]` tipi
2. **Meshy route `ai_model`**: body.model → Meshy API'ye `ai_model` olarak gitmeli (key mapping)
3. **BattleResult `replayData`**: v3'te vardı v5'te kaybolmuş → geri eklendi
4. **EvolutionStage**: types.ts'de export edilmiyor → eklendi
5. **Prompt 4 `require()`**: ESM'de çalışmaz → mevcut market-pacman `require()` pattern'ı TAKİP ET (projede çalışıyor)
6. **Scene init data**: configFactory → scene constructor → init(data) akışı netleştirildi
7. **Meshy API key client-side kontrolü**: API key client'ta yok → route 503 dönerse "3D model not available" göster

### Yeni Eklemeler
8. **Combo fury miss**: fury miss'inde combo sıfırlanır — açıkça belirtildi
9. **Battle replay export**: BattleResult.replayData alanı — tüm event log JSON-serializable
10. **Scene data flow**: init() → create() sırası netleştirildi, data passing pattern belgelendi
11. **Meshy proxy route field mapping**: client body field → Meshy API field eşleştirmesi tablo olarak

---

## PROMPT 1 / 5 — Data Layer + Battle Engine

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü — Next.js 15 App Router, Phaser 3.90, Tailwind 4, TypeScript strict.

Önce şu dosyaları oku ve yapıyı anla:
- games/lib/types.ts
- games/lib/xp.ts
- games/lib/auth.ts
- games/lib/api.ts
- games/app/trading-arena/page.tsx

═══════════════════════════════════════
GÖREV: games/lib/rooster/ klasörünü oluştur — 7 dosya
═══════════════════════════════════════

Kurallar (TÜM dosyalar için):
- "use client" KULLANMA — pure TS modüller
- Strict TypeScript, any yasak
- Fonksiyonlar PURE: side effect yok, yeni obje döner
- ID: crypto.randomUUID()
- cooldowns: Record<MoveType, number> — Map KULLANMA (JSON serialize sorunu)
- JSDoc her public fonksiyonda

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 1: games/lib/rooster/types.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ---- Temel tipler ----
export type PatternType = "solid" | "striped" | "spotted" | "flame" | "ice" | "shadow";
export type SizeType = "small" | "medium" | "large";
export type MoveType = "peck" | "wing_strike" | "heavy_kick" | "dodge" | "taunt" | "fury";
export type BuffType = "taunted" | "dodging" | "enraged";
export type DifficultyType = "easy" | "normal" | "hard";
export type BattleStatus = "fighting" | "player_won" | "opponent_won";
export type EvolutionStage = "base" | "evolved" | "legendary";

// ---- Rooster ----
export interface RoosterStats {
  hp: number; maxHp: number;
  attack: number; defense: number; speed: number;
  stamina: number; maxStamina: number;
}

export interface RoosterStyle {
  bodyColor: string;   // hex "#cc3300"
  combColor: string; tailColor: string; eyeColor: string;
  pattern: PatternType; size: SizeType;
}

export interface Rooster {
  id: string; name: string;
  level: number; xp: number; xpToNext: number;
  wins: number; losses: number;
  stats: RoosterStats; style: RoosterStyle;
  powerRating: number; evolutionStage: EvolutionStage;
  createdAt: number;
  meshyTaskId?: string; meshyPreviewTaskId?: string;
  thumbnailUrl?: string; modelUrl?: string;
  thumbnailExpiry?: number;   // Meshy 3-gün retention, epoch ms
}

// ---- Move ----
export interface MoveDefinition {
  type: MoveType; label: string; tradingTerm: string;
  damage: number;          // attack çarpanı (0 = utility)
  staminaCost: number;
  cooldownTurns: number;   // TURN BAZLI — ms DEĞİL
  accuracy: number;        // 0-1
  description: string; icon: string;
}

// ---- Buff ----
export interface ActiveBuff { type: BuffType; turnsRemaining: number; }

// ---- Battle ----
export interface BattleFighter {
  rooster: Rooster;
  currentHp: number; currentStamina: number;
  buffs: ActiveBuff[];
  cooldowns: Record<MoveType, number>;   // 0 = hazır, >0 = kalan turn
  comboCount: number;
  totalDamageDealt: number; totalDamageTaken: number;
  criticalHits: number; biggestHit: number;
}

export interface BattleEvent {
  turn: number; timestamp: number;
  actor: "player" | "opponent";
  type: "attack" | "miss" | "critical" | "dodge_success" | "taunt_applied" |
        "buff_expired" | "ko" | "stamina_depleted" | "auto_rest" | "combo";
  move?: MoveType; damage?: number;
  message: string; comboCount?: number;
}

export interface BattleState {
  player: BattleFighter; opponent: BattleFighter;
  turn: number; events: BattleEvent[];
  status: BattleStatus; difficulty: DifficultyType; betAmount: number;
}

export interface BattleResult {
  won: boolean; xpEarned: number; coinsEarned: number; turnsPlayed: number;
  stats: {
    damageDealt: number; damageTaken: number;
    criticalHits: number; biggestHit: number; comboMax: number;
  };
  replayData: BattleEvent[];   // tüm event log — replay/share için
}

// ---- Storage interface ----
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

MOVES: Record<MoveType, MoveDefinition> — v5 ile aynı:
  peck: 0.6×, 8 sta, 0 CD, 0.95 acc, "Scalp Trade", "⚡"
  wing_strike: 1.0×, 15 sta, 1 CD, 0.85 acc, "Swing Trade", "🪶"
  heavy_kick: 1.8×, 25 sta, 2 CD, 0.65 acc, "Position Trade", "💥"
  dodge: 0×, 10 sta, 2 CD, 1.0 acc, "Stop Loss", "💨"
  taunt: 0×, 5 sta, 3 CD, 1.0 acc, "FUD Spread", "😤"
  fury: 2.5×, 40 sta, 3 CD, 0.55 acc, "Leverage Trade", "🔥"

canUseMove(fighter, moveType, currentTurn) → { usable, reason? }
getUsableMoves(fighter, currentTurn) → MoveType[]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 3: games/lib/rooster/stats.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

v5 ile aynı — size çarpanları, pattern bonusları, generateStats, calcPowerRating, calcLevel, xpForLevel, getEvolutionStage.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 4: games/lib/rooster/battle.ts — TÜM FONKSİYONLAR PURE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

v5 ile aynı AMA şu düzeltmeler:

calcDamage'da:
  - fury miss → comboCount = 0 (açıkça belirtildi, tüm miss'ler combo kırar)
  - combo multiplier: min(1.5, 1.0 + (yeniCombo - 1) × 0.15)
    Hit 1=×1.0, 2=×1.15, 3=×1.3, 4+=×1.5 cap

calculateBattleResult'ta:
  - replayData: state.events (tüm event log dahil)
  - comboMax: Math.max(...state.events.filter(e => e.comboCount).map(e => e.comboCount!), 0)

executeTurn'de:
  - Stamina regen: +3 + Math.floor(speed / 30), maxStamina ile cap
  - Deadlock: getUsableMoves().length === 0 → stamina += 15 (cap max), "auto_rest" event
  - AI deadlock da aynı şekilde handle

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 5: games/lib/rooster/ai.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

v5 ile aynı — OPPONENT_NAMES (23 tane), COUNTER_PATTERN, generateOpponent, chooseAIMove (easy/normal/hard karar ağacı).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 6: games/lib/rooster/storage.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

v5 ile aynı — LocalRoosterStorage class, isStorageAvailable, getStorageUsage, exportRoosters, importRoosters.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOSYA 7: games/lib/rooster/index.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Barrel export:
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
v5 PROMPT 2 ile AYNI — değişiklik yok.

Tek ekleme — scene data flow açıklaması:

configFactory'de scene init data nasıl geçer:
  const scene = new RoosterArenaScene();
  scene.onBattleEnd = (result) => { ... };
  // Data init() ile geçer — configFactory return'ünde değil.
  // PhaserGame wrapper'da game.scene.start("RoosterArenaScene", data) yapılmaz.
  // Bunun yerine: scene instance property olarak set et VEYA
  // Mevcut market-pacman pattern'ı: scene constructor'da data alan field'lar, configFactory'de set edilir.

  ÖNERİLEN PATTERN (mevcut proje ile uyumlu):
    const scene = new RoosterArenaScene();
    scene.playerRooster = selectedRooster;
    scene.opponentRooster = opponent;
    scene.difficulty = difficulty;
    scene.betAmount = betAmount;
    scene.onBattleEnd = handleBattleEnd;
    return { type: Phaser.AUTO, width: 800, height: 500, ..., scene: [scene] };

  Scene create()'te bu field'ları kullan.
```

Geri kalan: v5 Prompt 2 aynen geçerli (import * as Phaser, particle texture, horoz render, HP bar, move butonları, floating text, event log, battle flow, ArenaAudio, callbacks).

---

## PROMPT 3 / 5 — Rooster Creation UI + Meshy 3D

```
v5 PROMPT 3 ile AYNI — şu düzeltmelerle:

DOSYA 1 (meshy route) düzeltme — FIELD MAPPING:

Client body field'ları → Meshy API field'larına dönüşüm:
  | Client body    | Meshy API       | Açıklama |
  |---------------|-----------------|----------|
  | body.prompt   | prompt          | Direkt |
  | body.negativePrompt | negative_prompt | snake_case |
  | body.mode     | mode            | "preview" veya "refine" |
  | body.model    | ai_model        | ÖNEMLİ: "model" → "ai_model" olarak gönder |
  | body.previewTaskId | preview_task_id | Refine mode'da zorunlu |
  | —             | topology        | Sabit "quad" |
  | —             | target_polycount | Sabit 10000 |
  | —             | should_remesh   | Sabit true |
  | —             | enable_pbr      | Refine'da true |
  | body.artStyle | art_style       | meshy-6'da GÖNDERME (deprecated) |

  Preview mode'da art_style'ı İGNORE ET — meshy-6 kullanıldığında bu field deprecated.
  Eğer body.model meshy-5 ise art_style gönderilebilir (backward compat).

DOSYA 2 (meshy.ts) düzeltme:
  requestPreviewModel'da artStyle GÖNDERMEMELİ:
    body: { prompt, negativePrompt, mode: "preview", model: "meshy-6" }
    // artStyle yok — meshy-6'da deprecated

DOSYA 3 (RoosterCreator.tsx) düzeltme:
  Adım 3'te Meshy API key kontrolü:
    - Client'ta API key YOK (server-side)
    - Bunun yerine: requestPreviewModel() çağır, 503 dönerse → "3D model generation not available" mesajı + otomatik Skip
    - MESHY_API_KEY check'i sadece route.ts'de (server-side)

Geri kalan: v5 Prompt 3 aynen geçerli.
```

---

## PROMPT 4 / 5 — Game Page & Integration

```
v5 PROMPT 4 ile AYNI — şu düzeltmelerle:

DOSYA 1 (rooster-arena/page.tsx):
  Battle ekranında scene data passing:
    configFactory içinde scene property'leri set et (init() DEĞİL):
      const scene = new RoosterArenaScene();
      scene.playerRooster = selectedRooster;
      scene.opponentRooster = opponent;
      scene.difficulty = difficulty;
      scene.betAmount = betAmount;
      scene.onBattleEnd = (result) => { setBattleResult(result); setScreen("result"); };
      scene.onBattleUpdate = (state) => { setTurnInfo(...); };
      return { type: Phaser.AUTO, width: 800, height: 500, ..., scene: [scene] };

    DİKKAT: require() çalışıyorsa kullan (mevcut market-pacman pattern).
    Çalışmıyorsa dynamic import ile lazy load.

DOSYA 4 (wallet.ts) düzeltme — basit tip:
  type PendingBetAction = { type: "place" | "claim"; amount: number; timestamp: number };
  function loadPending(): PendingBetAction[] { ... }
  function savePending(items: PendingBetAction[]): void { ... }
  // v5'teki `typeof loadPending extends () => infer R ? R : never` kaldırıldı

  Lazy init pattern (SSR-safe):
    let _flushListenerAdded = false;
    export function initBetFlush(): void {
      if (typeof window === "undefined" || _flushListenerAdded) return;
      _flushListenerAdded = true;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") flushPendingBets();
      });
      flushPendingBets();
    }

  rooster-arena/page.tsx'de useEffect içinde initBetFlush() çağır.

Geri kalan: v5 Prompt 4 aynen geçerli.
```

---

## PROMPT 5 / 5 — Polish & UX

```
v5 PROMPT 5 ile BİREBİR AYNI — değişiklik yok.
Camera effects, creator polish, result ekranı, responsive, edge cases, accessibility, CSS animasyonları.
```

---

## Çalıştırma

```
Prompt 1 → lib/rooster/ (7 dosya) → tsc check
Prompt 2 → RoosterArenaScene.ts → tsc check
Prompt 3 → meshy.ts + components → tsc check + build
Prompt 4 → page.tsx + entegrasyon → tsc + build + dev test
Prompt 5 → polish → final build
git commit -m "feat(games): Rooster Arena RPG — battle engine + Meshy 3D + full game loop"

Toplam: ~20 dosya, ek paket yok
```

---

## v5 → v6 Değişiklik Özeti

| # | Sorun | v5 | v6 |
|---|-------|----|----|
| 1 | savePending tipi | `typeof loadPending extends...` (karmaşık) | `PendingBetAction[]` (basit) |
| 2 | Meshy ai_model | body.model direkt → Meshy | body.model → ai_model mapping |
| 3 | BattleResult.replayData | eksik | eklendi (tüm events) |
| 4 | EvolutionStage | types.ts'de yok | types.ts'e export eklendi |
| 5 | Scene data flow | belirsiz | property set pattern belgelendi |
| 6 | Meshy art_style | deprecated ama gönderiliyordu | meshy-6'da gönderilMEZ |
| 7 | Meshy API key check | client-side kontrol | route 503 → UI fallback |
| 8 | Combo fury miss | belirsiz | açıkça: tüm miss combo kırar |
| 9 | Field mapping tablo | yok | Meshy proxy field mapping tablosu |
| 10 | initBetFlush çağrısı | module-level | useEffect içinde lazy call |
