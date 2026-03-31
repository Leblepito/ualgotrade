# Rooster Arena RPG — Claude Code Prompt Pack v2

> Geliştirilmiş versiyon. Her prompt'u sırasıyla Claude Code'da çalıştır.
> Önceki adımın dosyalarını referans alır.
> Proje kökü: `games/` klasörü (Next.js 15, Phaser 3.90, Tailwind 4)
>
> ÖNEMLİ: Her prompt sonrası `cd games && npx next build` ile build doğrula.
> Hata varsa düzeltmeden sonraki prompt'a geçme.

---

## Mimari Kararlar (Tüm prompt'lar bu kurallara uyar)

1. **Phaser import**: `import * as Phaser from "phaser"` (projede linter bu format'ı zorluyor)
2. **Meshy 3D → 2D Bridge**: Meshy API thumbnail_url'ini Phaser sprite texture olarak kullan. GLB model opsiyonel görüntüleme için saklanır ama battle scene 2D.
3. **State**: localStorage (rooster verileri) + backend API (bet/wallet/XP). Backend yoksa graceful degrade.
4. **ID üretimi**: `crypto.randomUUID()` — ek dependency yok.
5. **Ses**: WebAudio programmatik SFX — asset dosyası yok (MarketPacmanScene pattern).
6. **Mobile-first**: Scale.FIT + touch input + portrait/landscape adaptif layout.

---

## PROMPT 1 — Data Layer + Battle Logic

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü — Next.js 15 App Router, Phaser 3.90, Tailwind 4, TypeScript strict.

Mevcut yapıyı anlamak için şu dosyaları oku:
- games/lib/types.ts
- games/lib/xp.ts (XP sistemi — XP_TABLE, addXP pattern)
- games/lib/scenes/MarketPacmanScene.ts (Phaser scene örneği — import pattern'ına DİKKAT)
- games/app/trading-arena/page.tsx (mevcut rooster battle konsepti)
- games/components/PhaserGame.tsx (Phaser wrapper)
- games/lib/auth.ts
- games/lib/api.ts
- games/app/api/meshy/route.ts (mevcut Meshy API proxy — POST text-to-3d, GET poll)

ÖNEMLİ PATTERN: Phaser import'u bu projede `import * as Phaser from "phaser"` şeklinde.

GÖREV: Rooster Arena RPG için data layer ve battle logic engine yaz. Tüm dosyalar PURE TypeScript — "use client" OLMAYACAK, side effect YOK.

DOSYALAR:

1. games/lib/rooster/types.ts
   ```typescript
   /** Rooster karakter tanımı */
   interface Rooster {
     id: string;              // crypto.randomUUID()
     name: string;            // max 20 karakter
     level: number;
     xp: number;              // toplam XP
     wins: number;
     losses: number;
     stats: RoosterStats;
     style: RoosterStyle;
     createdAt: number;       // Date.now()
     // Meshy 3D model referansları (opsiyonel)
     meshyTaskId?: string;
     meshyStatus?: "pending" | "processing" | "succeeded" | "failed";
     thumbnailUrl?: string;   // Meshy thumbnail — battle scene'de sprite olarak kullanılır
     modelUrl?: string;       // GLB download URL (3 gün geçerli — Meshy retention policy)
   }

   interface RoosterStats {
     hp: number;
     maxHp: number;
     attack: number;
     defense: number;
     speed: number;
     stamina: number;
     maxStamina: number;
   }

   interface RoosterStyle {
     bodyColor: string;    // hex: "#ff5500"
     combColor: string;    // ibik rengi
     tailColor: string;    // kuyruk tüyleri
     eyeColor: string;
     pattern: RoosterPattern;
     size: RoosterSize;
   }

   type RoosterPattern = "solid" | "striped" | "spotted" | "flame" | "ice" | "shadow";
   type RoosterSize = "small" | "medium" | "large";

   type MoveType = "peck" | "wing_strike" | "heavy_kick" | "dodge" | "taunt" | "fury";

   interface MoveDefinition {
     type: MoveType;
     label: string;
     damage: number;       // attack multiplier (0 = utility move)
     staminaCost: number;
     cooldownMs: number;
     accuracy: number;     // 0-1
     description: string;
     icon: string;         // emoji
     tradingTerm: string;  // trading metaforu — eğitim amaçlı
   }

   interface BattleEvent {
     timestamp: number;
     type: "attack" | "miss" | "critical" | "dodge" | "taunt" | "ko" | "rest" | "stamina_regen";
     actorId: string;      // attacker rooster id
     move?: MoveType;
     damage?: number;
     message: string;
   }

   interface BattleState {
     player: Rooster;
     opponent: Rooster;
     turn: number;
     events: BattleEvent[];
     status: "fighting" | "player_won" | "opponent_won";
     playerCooldowns: Map<MoveType, number>;   // move → available_at timestamp
     opponentCooldowns: Map<MoveType, number>;
     playerDodging: boolean;
     opponentDodging: boolean;
     playerTaunted: boolean;   // accuracy debuff aktif mi
     opponentTaunted: boolean;
     battleStats: {
       playerDamageDealt: number;
       playerDamageTaken: number;
       playerCriticals: number;
       opponentCriticals: number;
       totalTurns: number;
       biggestHit: number;
     };
   }
   ```

2. games/lib/rooster/moves.ts
   Trading metaforlarıyla eşlenmiş 6 move:
   - **peck** ("Scalp Trade"): 0.6x damage, 8 stamina, 800ms CD, 0.95 accuracy — "Hızlı küçük trade, düşük risk"
   - **wing_strike** ("Swing Trade"): 1.0x, 15 stamina, 1400ms, 0.85 — "Orta vadeli pozisyon"
   - **heavy_kick** ("Position Trade"): 1.8x, 25 stamina, 2200ms, 0.65 — "Büyük pozisyon, yüksek ödül"
   - **dodge** ("Stop Loss"): 0 damage, 10 stamina, 1000ms, 1.0 — sonraki saldırıyı %70 ihtimalle kaçırır
   - **taunt** ("Market Manipulation"): 0 damage, 5 stamina, 1500ms, 1.0 — rakibin accuracy'sini 2 turn düşürür
   - **fury** ("YOLO Trade"): 2.5x, 40 stamina, 3000ms, 0.55 — "All-in, yüksek risk yüksek ödül"

3. games/lib/rooster/stats.ts
   - generateStats(level: number, style: RoosterStyle) → RoosterStats
     - HP: (80 + level * 15) × size multiplier (small: 0.85, medium: 1.0, large: 1.15)
     - Attack base: 10 + level * 3
     - Defense base: 8 + level * 2
     - Speed base: 12 + level * 2
     - Stamina base: 100 + level * 2
     - Pattern bonusları (trading stratejisi metaforu):
       - solid ("Balanced Portfolio"): +2 tüm statlara
       - striped ("Diversified"): +3 def, +3 spd
       - spotted ("Yield Farm"): +8 stamina
       - flame ("Aggressive Bull"): +4 atk, +2 spd
       - ice ("Defensive Bear"): +4 def, +5 stamina
       - shadow ("Dark Pool"): +5 spd, +2 atk
     - Her battle turn'de stamina +3 regen
   - calcLevel(totalXp: number) → { level, current, needed, progress }
     - XP eşikleri: 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5200...
     - Formül: xpForLevel(n) = Math.floor(100 * (1.4 ** (n - 1)))
   - powerRating(stats: RoosterStats) → number
     - Tek sayıda güç skoru: (hp/10 + atk*2 + def*1.5 + spd*1.2 + stamina/5)

4. games/lib/rooster/battle.ts — TÜM FONKSİYONLAR PURE (immutable state)
   - calcDamage(attacker, defender, move, modifiers) → { damage, hit, critical }
     - Hit chance: move.accuracy × (targetTaunted ? 0.7 : 1.0) × (targetDodging ? 0.3 : 1.0)
     - Critical chance: Math.min(0.25, attacker.speed / 200)
     - Damage: Math.max(1, Math.round((attacker.attack × move.damage - defender.defense × 0.3) × critMultiplier))
   - executeTurn(state: BattleState, playerMove: MoveType) → BattleState
     - Yeni state DÖNER, mevcut state'i mutate ETME
     - Sıra: player move → damage → opponent AI move → damage → stamina regen (+3) → cooldown güncelle
     - Cooldown'da olan move seçilirse → "rest" event (stamina +10, rakip vurur)
     - 0 stamina'da hiçbir move yapılamıyorsa → otomatik rest
     - HP ≤ 0 → KO event + status güncelle
     - battleStats her turn güncellenir
   - isMoveAvailable(state, move, isPlayer) → boolean
     - Cooldown kontrolü + stamina kontrolü

5. games/lib/rooster/ai.ts
   - generateOpponent(playerLevel: number, difficulty: "easy" | "normal" | "hard") → Rooster
     - easy: level = max(1, player - 1), rastgele style
     - normal: level = player, rastgele style
     - hard: level = player + 1, pattern bonusu player'a counter (flame ise ice seç vb.)
     - Rastgele isimler: ["Red Fury", "Iron Beak", "Shadow Wing", "Frost Claw", "Golden Strike", "Thunder Peck", "Dark Talon", "Storm Feather", "Night Blade", "Fire Crown"]
   - chooseAIMove(state: BattleState) → MoveType
     Basit ama akıllı AI (difficulty'ye göre):
     - Opponent HP < %25 → fury dene (risk al, bitirmeye çalış)
     - Player taunted → heavy_kick (düşük accuracy'den yararlan)
     - Opponent stamina < 15 → peck (düşük maliyet)
     - Player HP < %30 → heavy_kick veya wing_strike (finishing blow)
     - Default: weighted random (wing_strike %40, peck %25, heavy_kick %15, dodge %10, taunt %5, fury %5)
     - Cooldown'da olan move'u ASLA seçme

6. games/lib/rooster/storage.ts
   - localStorage key: "u2algo_roosters"
   - Max 10 rooster sınırı (free), 25 (pro/premium)
   - saveRooster(rooster: Rooster): void
   - loadRoosters(): Rooster[]
   - deleteRooster(id: string): void
   - getActiveRooster(): Rooster | null
   - setActiveRooster(id: string): void
   - updateRoosterAfterBattle(id: string, won: boolean, xpEarned: number): Rooster | null
     - XP ekle, level up kontrolü, win/loss güncelle, stats yeniden hesapla

7. games/lib/rooster/index.ts — barrel export tüm modüllerden

Kurallar:
- "use client" OLMAYACAK — pure TS module'ler
- Strict TypeScript — `any` yasak, tüm tipler explicit
- Her fonksiyonda JSDoc comment
- crypto.randomUUID() kullan — nanoid dependency ekleme
- Map serialization: JSON.stringify/parse için Map → Record dönüşüm helper'ları yaz
```

---

## PROMPT 2 — Phaser Battle Scene

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü.

Önce oku:
- games/lib/rooster/ (Prompt 1'de oluşturulan TÜM dosyalar — types, moves, stats, battle, ai, storage)
- games/lib/scenes/MarketPacmanScene.ts (Phaser scene + WebAudio SFX pattern — import pattern'ına DİKKAT)
- games/lib/scenes/BollingerStormScene.ts (Phaser scene pattern)
- games/components/PhaserGame.tsx (Phaser wrapper — configFactory pattern)
- games/components/FPSMonitor.tsx (adaptive quality callback)

KRITIK: Import pattern → `import * as Phaser from "phaser"`

GÖREV: Phaser 3.90 ile Rooster Arena battle scene yaz.

DOSYA: games/lib/scenes/RoosterArenaScene.ts

### ARENA LAYOUT (800×480 base, Scale.FIT + CENTER_BOTH)

```
┌─────────────────────────────────────────────────────┐
│ [Player HP Bar]  ⚔ ROUND 3  [Opponent HP Bar]       │
│ [Stamina ▓▓▓░░]              [Stamina ▓▓▓▓░]       │
│                                                      │
│     🐓              VS              🐓               │
│   Player                         Opponent            │
│   (idle bounce)                  (idle bounce)       │
│                                                      │
│          [Floating damage numbers area]              │
│                                                      │
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌────┐│
│ │ Peck │ │ Wing │ │Heavy │ │Dodge │ │Taunt │ │Fury ││
│ │  🗡️  │ │  ⚔️  │ │  💥  │ │  🛡️  │ │  😤  │ │ 🔥 ││
│ │8 STA │ │15 STA│ │25 STA│ │10 STA│ │ 5 STA│ │40ST ││
│ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘ └────┘│
│                [Event Log — son 3 event]             │
└─────────────────────────────────────────────────────┘
```

### ROOSTER GÖRSELLERİ
İki katmanlı sistem:
1. **thumbnailUrl varsa**: Phaser.Loader ile runtime'da yükle, Sprite olarak göster
   - `this.load.image('player-rooster', rooster.thumbnailUrl)` → `this.load.start()` → load complete callback'te sprite oluştur
   - Meshy thumbnail 256×256 civarı — 120×120 scale down
2. **Yoksa programmatik çizim** (Phaser.Graphics):
   - Oval gövde (style.bodyColor fill)
   - Üçgen ibik (combColor)
   - 3 kuyruk tüyü eğri çizgi (tailColor)
   - Daire göz (eyeColor) + siyah pupil
   - İnce çizgi bacaklar (#ffaa00 sarı)
   - Pattern overlay efekt:
     - flame: turuncu-kırmızı tween glow (alpha pulse)
     - ice: mavi shimmer particle (çok az — 5 particle)
     - shadow: koyu mor aura (dış circle, alpha 0.3 pulse)
     - striped: yatay çizgiler (3 adet)
     - spotted: daire noktalar (4 adet)
     - solid: efekt yok

### ANİMASYONLAR (Tween ile)
- **Idle**: y ekseni ±3px, 1200ms loop, Sine.easeInOut
- **Attack**: x ekseni ±60px (rakibe doğru lunge), 300ms out + 200ms back
- **Hit**: setTintFill(0xff0000) + camera.shake(100, 0.01) + 150ms sonra tint temizle
- **Critical Hit**: camera.shake(200, 0.02) + flash(100, 255, 200, 0) + büyük damage text
- **Dodge**: y ekseni -30px + alpha 0.5, 200ms, sonra geri
- **KO**: rotation 90° + y +50px + alpha 0, 800ms ease
- **Victory**: y ekseni bounce loop + particle burst (altın renkli, 15 particle, 1 kere)

### HP & STAMINA BAR
- Graphics rectangle ile çizim
- HP: width orantılı fill → renk geçişi (emerald > %60, amber %25-%60, rose < %25)
- Stamina: ince bar (height: 6px), cyan fill
- Damage'da smooth tween (HP bar width 300ms ease)
- HP bar genişlik: 150px max

### MOVE BUTONLARI (Phaser Container)
- Her buton = Container { backgroundRect, iconText, nameText, costText, cooldownOverlay }
- 6 buton alt kısımda — portrait modda 3×2, landscape 6×1
- backgroundRect: rounded rect (fillStyle 0x1a1a2e, strokeStyle 0x00f0ff alpha 0.3)
- Active/hover: scale 1.05 + strokeAlpha 0.8
- Cooldown sırasında: gri overlay + kalan süre text (saniye)
- Stamina yetersiz: kırmızı border (0xff3366)
- Disabled (KO/animasyon): alpha 0.4 + input kapalı

### FLOATING DAMAGE NUMBERS
- this.add.text ile oluştur, tween ile yukarı kaydır + fade out
- Normal hit: beyaz, 18px
- Critical: sarı, 24px, bold + "CRIT!" prefix
- Miss: gri, 14px, "MISS"
- Dodge: cyan, 16px, "DODGE"
- Heal/regen: yeşil, 14px, "+3 STA"

### EVENT LOG
- Sağ alt köşe, son 3-4 event
- Her event: kısa text, 12px, slate-400 rengi
- Yeni event eklenince eski yukarı kayar (tween)

### PROGRAMMATIK SFX (WebAudio — MarketPacmanScene SFX sınıfını referans al)
- hit: kısa keskin ton (300Hz→600Hz, 80ms)
- miss: düşük whoosh (200Hz→100Hz, 150ms, düşük gain)
- critical: ağır darbe (150Hz→400Hz, 200ms, sawtooth)
- dodge: hızlı slide (800Hz→1200Hz, 100ms, triangle)
- victory: yukarı arpej [523, 659, 784, 1047] (MarketPacman win pattern)
- defeat: aşağı arpej [523, 440, 349, 262]
- buttonClick: kısa tık (1000Hz, 30ms, sine)
- rest: hafif hum (220Hz, 200ms, düşük gain)

### CALLBACK'LER (React'e bildirmek için)
- onBattleUpdate?: (state: BattleState) => void — her turn sonrası
- onBattleEnd?: (result: { won: boolean; xpEarned: number; coinsEarned: number; battleStats: BattleState["battleStats"] }) => void

### SCENE YAŞAM DÖNGÜSÜ
1. Constructor'da player Rooster ve opponent Rooster + difficulty alır
2. create(): Arena çiz, rooster sprite/graphics oluştur, HP/stamina bar, butonlar, idle başlat
3. Her buton tıklaması → executeTurn çağır → animasyon dizisi → state güncelle → callback'ler
4. KO → 1.5sn bekleme → onBattleEnd callback

Performans kuralları:
- Max 20 particle aynı anda
- Tween recycle — tamamlananları destroy et
- Mobile touch: tüm butonlarda setInteractive() + pointerdown
- FPS < 30 tespit: particle'ları kapat
```

---

## PROMPT 3 — Rooster Creation + Meshy 3D Entegrasyonu

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü.

Önce oku:
- games/app/api/meshy/route.ts (MEVCUT Meshy proxy — anla, DEĞİŞTİRME)
- games/lib/rooster/ (Prompt 1 dosyaları)
- games/lib/auth.ts (getAccessToken pattern)
- games/lib/publicEnv.ts (apiBaseUrl)

MESHY API BİLGİSİ (güncel — docs.meshy.ai):
- Endpoint: POST /openapi/v2/text-to-3d
- 2 aşamalı: preview (şekil) → refine (texture)
- Preview parametreleri: { mode: "preview", prompt, art_style: "realistic"|"sculpture", ai_model: "meshy-6"|"meshy-5"|"latest", topology: "quad"|"triangle", target_polycount: 100-300000 (default 30000), should_remesh: true, negative_prompt }
- Refine: { mode: "refine", preview_task_id, enable_pbr: true }
- Status polling: GET /openapi/v2/text-to-3d/{taskId} → { status: "PENDING"|"IN_PROGRESS"|"SUCCEEDED"|"FAILED", progress: 0-100, model_urls: {glb, fbx, obj}, thumbnail_url }
- Credit: preview=20 (meshy-6), refine=10
- Asset retention: 3 gün — URL'ler expire olur!

GÖREV: Rooster creation UI ve Meshy 3D model entegrasyonu.

DOSYALAR:

1. games/lib/rooster/meshy.ts
   - generateRoosterPrompt(style: RoosterStyle, name: string) → string
     Max 600 karakter. Meshy-optimized prompt template:
     ```
     "A fierce cartoon rooster character named {name}, {size} build,
     {bodyColor} body feathers, {combColor} prominent comb, {tailColor} tail plumes,
     {eyeColor} piercing eyes, {patternDesc}, battle-ready stance,
     stylized game asset, clean topology, single character, no background"
     ```
     Pattern açıklamaları:
     - flame: "surrounded by subtle fire particles, glowing orange aura"
     - ice: "frost crystals on feathers, icy blue shimmer effect"
     - shadow: "dark ethereal mist, glowing purple eyes, mysterious aura"
     - striped: "bold horizontal stripe markings across body"
     - spotted: "distinctive spotted pattern on feathers"
     - solid: "uniform clean feather coloring"

   - NEGATIVE_PROMPT = "low quality, blurry, deformed, extra limbs, multiple characters, background scene, text, watermark, ugly"

   - requestPreview(style, name): Promise<{ taskId: string }>
     Mevcut /api/meshy POST proxy'sini kullan:
     ```typescript
     const res = await fetch("/api/meshy", {
       method: "POST",
       headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
       body: JSON.stringify({
         prompt: generateRoosterPrompt(style, name),
         artStyle: "realistic",
         negativePrompt: NEGATIVE_PROMPT,
       }),
       signal: AbortSignal.timeout(30_000),
     });
     ```

   - pollTask(taskId: string): Promise<MeshyTaskResult>
     GET /api/meshy?taskId={id} — mevcut proxy'yi kullan
     MeshyTaskResult: { status, progress, thumbnailUrl?, modelUrl?, error? }

   - startPolling(taskId, onProgress, onComplete, onError): () => void (cleanup fonksiyonu döner)
     - 5 saniye aralıkla recursive setTimeout (setInterval DEĞİL — memory leak)
     - Max 60 poll (5 dakika timeout)
     - SUCCEEDED → onComplete(result)
     - FAILED → onError(message)
     - Her poll → onProgress(percent)
     - Return edilen fonksiyon çağrılınca polling durur

2. games/components/rooster/RoosterCreator.tsx
   "use client" component — 4 adımlı wizard:

   ADIM 1 — İsim & Boyut:
   - Input: isim (max 20 char, validation)
   - 3 boyut kartı (glass-card):
     - Small (🏃 Hızlı): "Düşük HP ama yüksek hız. Scalper rooster."
     - Medium (⚖️ Dengeli): "Her stat dengede. Swing trader."
     - Large (🛡️ Tank): "Yüksek HP ama yavaş. Position trader."
   - Step indicator: 4 nokta (aktif: cyan, pasif: slate-600)
   - İleri butonu (disabled until valid)

   ADIM 2 — Renk & Pattern:
   - 4 renk alanı — her biri preset palette (8 renk) + custom hex input
     - Preset'ler: #ff3366, #ff8800, #ffcc00, #00ff88, #00f0ff, #6366f1, #a855f7, #f1f5f9
   - 6 pattern kartı (seçilince border cyan):
     - Her kart: emoji + isim + stat bonus + trading metaforu
     - Flame 🔥: "+4 ATK +2 SPD — Aggressive Bull strategy"
     - Ice ❄️: "+4 DEF +5 STA — Defensive Bear strategy"
     - Shadow 🌑: "+5 SPD +2 ATK — Dark Pool operator"
     - Striped 🦓: "+3 DEF +3 SPD — Diversified portfolio"
     - Spotted 🐆: "+8 STA — Yield farming endurance"
     - Solid ⬛: "+2 ALL — Balanced index fund"
   - Canlı stat preview: seçimlere göre stat bar'lar anlık güncellenir (generateStats kullan)
   - Geri + İleri butonları

   ADIM 3 — 3D Model (Opsiyonel):
   - "Generate 3D Model" gradient butonu
   - Tıklanınca: requestPreview → startPolling
   - Progress: yüzde gösterge + animasyonlu bar
   - Tamamlanınca: thumbnail göster (img tag, rounded-xl)
   - "Skip — Use Default Sprite" ghost butonu (Meshy olmadan da oynayabilir)
   - Hata durumu: kırmızı uyarı + "Retry" butonu
   - Credit bilgisi: "Uses ~20 AI credits" notu
   - Geri butonu (polling iptal)

   ADIM 4 — Onay:
   - Büyük rooster kartı preview (RoosterCard kullan)
   - Stat bar'lar (StatBars component)
   - Power Rating skoru (powerRating fonksiyonu)
   - Pattern + size badge'leri
   - Thumbnail (varsa) veya "Default sprite" notu
   - "Create Rooster" gradient buton → saveRooster() → parent callback
   - Geri butonu

   GENEL STYLING:
   - glass-panel, glass-card sınıfları (mevcut globals.css'ten)
   - Step geçişlerinde opacity + translateX animasyon (CSS transition)
   - Mobile responsive: tek kolon, büyük dokunma alanları

3. games/components/rooster/RoosterCard.tsx
   Props: { rooster: Rooster; selected?: boolean; onClick?: () => void; compact?: boolean; showStats?: boolean }
   - Kompakt mod: 80px thumbnail + isim + level + pattern badge (tek satır)
   - Normal mod: thumbnail (120×120) + isim + level + pattern badge + mini stat bars
   - Thumbnail yoksa: gradient placeholder (style renkleriyle) + horoz emoji
   - Selected: cyan border (border-cyan-400/60) + glow (shadow-cyan-500/20)
   - Hover: scale 1.02 transition

4. games/components/rooster/StatBars.tsx
   Props: { stats: RoosterStats; compact?: boolean; showLabels?: boolean }
   - 5 stat bar: HP (rose→emerald), ATK (orange), DEF (blue), SPD (yellow), STA (purple)
   - Her bar: label + değer + progress bar (CSS width transition)
   - Max referans: level 10 max stats'a göre oran
   - Compact: sadece bar, label yok
```

---

## PROMPT 4 — Game Page & Full Integration

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü.

Önce oku:
- games/app/page.tsx (ana sayfa — game card grid pattern)
- games/app/market-pacman/page.tsx (Phaser game page pattern — configFactory + PhaserGame)
- games/components/SiteNav.tsx
- games/components/SiteFooter.tsx
- games/components/PhaserGame.tsx
- games/components/games/ShareButtons.tsx
- games/components/FPSMonitor.tsx
- games/lib/rooster/ (tüm dosyalar)
- games/lib/scenes/RoosterArenaScene.ts
- games/components/rooster/ (RoosterCreator, RoosterCard, StatBars)
- games/hooks/useCoinBalance.ts
- games/lib/xp.ts

GÖREV: Rooster Arena game page yaz ve ana sayfaya entegre et.

DOSYALAR:

1. games/app/rooster-arena/page.tsx
   "use client" — Tam oyun sayfası.

   STATE MACHINE:
   ```
   "roster" → "create" → "roster"  (rooster oluşturma döngüsü)
   "roster" → "select" → "matchmaking" → "battle" → "result" → "roster"
   ```

   ### ROSTER EKRANI (default):
   - Header: glass-panel, "Rooster Arena" başlık + text-gradient + açıklama
   - Back link: "← Back to Games" (/  sayfasına)
   - Rooster grid: RoosterCard ile loadRoosters() listele
   - Her kartta: "Select for Battle" butonu
   - "Create New Rooster" gradient buton (max 10 sınırı — aşılınca disabled + "Max 10 roosters" uyarı)
   - Rooster yoksa: empty state — horoz emoji + "Create your first rooster to enter the arena!" + CTA
   - Silme: her kartta küçük trash icon (onay modal)

   ### CREATE EKRANI:
   - RoosterCreator component inline göster
   - Tamamlanınca → roster'a dön, yeni rooster seçili

   ### SELECT EKRANI:
   - Seçili rooster kartı (büyük, detaylı StatBars)
   - Zorluk seçimi: 3 kart
     - Easy 🟢: "Rakip senin altında. Öğrenme modu." — XP: ×0.5
     - Normal 🟡: "Eşit rakip. Standart ödüller." — XP: ×1.0
     - Hard 🔴: "Rakip senden güçlü. Bonus XP!" — XP: ×2.0
   - Bahis seçimi (u2Coin):
     - 0 (Free Battle): sadece XP
     - 100 / 500 / 1000 u2Coin: kazanırsan 2×, kaybedersen 0
     - coinBalance göster (useCoinBalance hook)
     - Yetersiz bakiye: disabled + "Not enough u2Coins"
   - "Enter Arena" gradient buton

   ### MATCHMAKING EKRANI (2 saniye):
   - "Finding opponent..." text animasyonu (dot pulse)
   - generateOpponent() çağır
   - VS ekranı: Player RoosterCard → "VS" (animate-pulse) → Opponent RoosterCard
   - Stat karşılaştırması: her stat yan yana bar (kim yüksekse vurgulu)
   - Difficulty badge (easy=emerald, normal=amber, hard=rose)
   - 2sn sonra otomatik battle'a geç

   ### BATTLE EKRANI:
   - PhaserGame component + configFactory ile RoosterArenaScene
   - Üstünde: Turn sayısı + skor bilgisi (glass-panel rounded-xl)
   - FPSMonitor
   - Scene callback'leri ile React state sync:
     - onBattleUpdate → turn/HP bilgisi güncelle
     - onBattleEnd → result ekranına geç

   ### RESULT EKRANI:
   - Kazanma: 🏆 "VICTORY!" (text-gradient, büyük)
     - XP kazanıldı (difficulty multiplier ile)
     - u2Coin kazanıldı (bet × 2)
     - Rooster XP bar animasyonu
     - Level up olduysa: "LEVEL UP! → Level N" overlay + yeni stat artışları
   - Kaybetme: 💀 "DEFEATED" (rose-300)
     - "+25 XP — better luck next time"
     - Bet kaybedildi gösterimi
   - Battle istatistikleri kartı:
     - Toplam damage verilen/alınan
     - Critical hit sayısı
     - En güçlü hit
     - Turn sayısı
   - ShareButtons (game="Rooster Arena", score=XP)
   - "Play Again" (aynı rooster, select'e dön) + "Back to Roster" butonları
   - Rooster güncelle: updateRoosterAfterBattle()
   - addXP() çağır

   GENEL:
   - SiteNav (userLabel, coinBalance, onSignOut)
   - SiteFooter
   - Auth: getMe() — login yoksa oyun oynayabilir ama XP/bet kaydetmez (uyarı göster)
   - glass-panel, glass-card, text-gradient
   - Responsive: mobile tek kolon, desktop geniş

2. games/app/page.tsx GÜNCELLE:
   Ana sayfaya Rooster Arena ekle. Mevcut game card array'ini bul ve uygun yere ekle:
   ```
   {
     href: "/rooster-arena",
     title: "Rooster Arena",
     icon: "🐓",
     iconGradient: "from-red-500 to-orange-600",
     description: "Create your rooster, customize its stats, and battle AI opponents. Bet u2Coins!",
     badges: [
       { label: "RPG", color: "bg-red-500/20 text-red-300" },
       { label: "Battle", color: "bg-orange-500/20 text-orange-300" },
       { label: "NEW", color: "bg-cyan-500/20 text-cyan-300" },
     ],
   }
   ```

3. games/lib/xp.ts GÜNCELLE:
   XP_TABLE'a ekle:
   ```typescript
   rooster_battle_win: 100,
   rooster_battle_loss: 25,
   rooster_create: 50,
   rooster_level_up: 75,
   ```

4. games/lib/rooster/wallet.ts
   - placeBet(amount: number): Promise<boolean>
     - POST /api/[...proxy] → backend wallet/debit
     - Başarısız → false dön (graceful — backend yoksa console.warn)
   - claimWin(amount: number): Promise<boolean>
     - POST /api/[...proxy] → backend wallet/credit
   - Mevcut auth pattern kullan (getAccessToken, apiBaseUrl)
```

---

## PROMPT 5 — Polish, Animasyonlar & Edge Cases

```
Sen U2Algo Games projesinde çalışıyorsun. Proje kökü games/ klasörü.

Tüm rooster-arena dosyalarını oku:
- games/app/rooster-arena/page.tsx
- games/lib/rooster/ (tüm dosyalar)
- games/lib/scenes/RoosterArenaScene.ts
- games/components/rooster/ (tüm dosyalar)
- games/app/globals.css

GÖREV: Final polish — UX, animasyonlar, edge case'ler, accessibility.

YAPILACAKLAR:

### 1. BATTLE SCENE İYİLEŞTİRMELERİ (RoosterArenaScene.ts):
- Damage preview: move butonuna hover'da → opponent HP bar'da ghost bar (tahmini hasar, alpha 0.3)
- Stamina regen görsel: her turn'de "+3" yeşil text (küçük, bar yanında)
- KO anında slow-motion: this.time.timeScale = 0.3 → 1sn sonra 1.0'a dön
- Turn geçişi: kısa flash overlay (50ms, white alpha 0.1)
- Opponent AI move'unu göster: opponent butonlarının hangisi seçildiğini 0.5sn vurgula

### 2. CREATOR İYİLEŞTİRMELERİ (RoosterCreator.tsx):
- Preset temalar (hızlı başlangıç): "Fire Lord", "Ice King", "Shadow Walker", "Golden Champion", "Forest Spirit"
  - Her tema: bodyColor, combColor, tailColor, eyeColor, pattern önceden set
  - "Quick Pick" section, 5 mini kart
- Pattern seçildiğinde kısa CSS animation (scale bounce)
- Power Rating hesapla ve son adımda büyük göster

### 3. RESPONSIVE & ACCESSIBILITY:
- Battle scene: portrait modda butonları altta 3×2 grid + yukarıda compact HP bar
- Landscape modda: butonlar altta 6×1
- Tüm butonlarda: active:scale-95 transition (dokunma geri bildirimi)
- Focus-visible: tüm interactive elementlerde outline-cyan-500/50
- aria-label'lar: move butonları, HP bar progress
- Tab navigation: move butonları arasında tab ile geçiş

### 4. EDGE CASES:
- Rooster yokken battle'a girmeye çalışırsa → "Create a rooster first" uyarı + redirect
- Meshy API fail → graceful fallback (default sprite, hata mesajı, Skip butonu aktif)
- Battle sırasında sayfa kapatılırsa → beforeunload uyarı (bet varsa)
- localStorage erişilemiyorsa → try-catch, in-memory fallback
- 0 stamina + tüm move'lar cooldown → otomatik "rest" turn
- Thumbnail URL expired (3 gün) → gradient placeholder göster
- Network kesintisi → "Connection lost" banner, battle devam eder (client-side)

### 5. GLOBALS.CSS EKLE:
```css
/* Rooster Arena animations */
@keyframes damage-float {
  from { opacity: 1; transform: translateY(0) scale(1); }
  to { opacity: 0; transform: translateY(-50px) scale(1.2); }
}
@keyframes victory-bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-15px); }
}
@keyframes defeat-fall {
  from { transform: rotate(0deg) translateY(0); opacity: 1; }
  to { transform: rotate(90deg) translateY(40px); opacity: 0; }
}
@keyframes pulse-glow {
  0%, 100% { box-shadow: 0 0 5px rgba(0, 240, 255, 0.3); }
  50% { box-shadow: 0 0 20px rgba(0, 240, 255, 0.6); }
}
.animate-damage-float { animation: damage-float 1s ease-out forwards; }
.animate-victory-bounce { animation: victory-bounce 0.6s ease-in-out infinite; }
.animate-defeat-fall { animation: defeat-fall 0.8s ease-in forwards; }
.animate-pulse-glow { animation: pulse-glow 2s ease-in-out infinite; }
```

### 6. FINAL BUILD TEST:
- `cd games && npx next build` → 0 hata
- Tüm import path'leri doğru
- TypeScript strict — `any` yok
- Unused import/variable yok
```

---

## Çalıştırma Sırası

```
1. Prompt 1 → cd games && npx next build → hata varsa düzelt
2. Prompt 2 → cd games && npx next build → hata varsa düzelt
3. Prompt 3 → cd games && npx next build → hata varsa düzelt
4. Prompt 4 → cd games && npx next build → dev server'da test et
5. Prompt 5 → cd games && npx next build → final polish
6. git commit -m "feat(games): Rooster Arena RPG — battle engine + 3D creation + Meshy"
```

## Dependency Notu

Yeni dependency EKLEME — mevcut stack yeterli:
- phaser (3.90) — zaten mevcut
- next (15.x) — zaten mevcut
- react (19.x) — zaten mevcut
- tailwindcss (4.x) — zaten mevcut
- crypto.randomUUID() — native browser API
- WebAudio — native browser API
- localStorage — native browser API
