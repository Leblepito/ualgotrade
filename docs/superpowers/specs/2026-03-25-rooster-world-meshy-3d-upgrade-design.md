# Rooster World — Meshy.ai 3D Asset Upgrade Design

## Overview
Replace all primitive geometry (sphere/box/cylinder) in Rooster World with production-quality 3D models generated via Meshy.ai Text-to-3D API. Includes full scene renewal + equipment attachment system for fighting roosters.

## Art Style: Minecraft-Inspired Voxel + Realistic Animations

**Visual:** Minecraft/voxel-inspired blocky aesthetic — low-poly cube-based geometry, pixel-art textures, chunky proportions. World feels like a voxel game.

**Animations:** Realistic and fluid despite the blocky style. Smooth walk cycles, weighty combat hits, expressive idle animations. Think "Minecraft meets Tekken" — block characters with AAA animation quality.

**Meshy art_style parameter:** `"voxel"` for all models. Prompts include "voxel style, blocky, minecraft-inspired, pixel texture".

**Color palette:** Vibrant, saturated colors. No photorealism — stylized pixel textures on block geometry.

## Approach: Build-Time Generation
- Meshy API runs as a build script (`scripts/meshy-generate.ts`)
- Models generated once, downloaded as GLB to `public/models/rooster-world/`
- Frontend loads static GLB files — zero runtime API cost
- Total budget: ~750 credits

## Asset Manifest

### Roosters (8 models, ~320 credits)
All breeds styled as **Indian fighting roosters** (game fowl): muscular, athletic, sharp spurs, fierce stance.

Each rooster GLB includes:
- Rigged skeleton (Meshy Rig API)
- 5 animations: idle, walk, run, peck, attack (Meshy Animate API)
- 5 bone attachment points: `attach_left_spur`, `attach_right_spur`, `attach_left_wing`, `attach_right_wing`, `attach_head`

| Breed | Prompt Keywords | Size |
|-------|----------------|------|
| Shamo | tall muscular Japanese game fowl, dark brown, pea comb, upright warrior stance | Large |
| Silkie | compact fighting silkie, dark skin, tight white feathers, walnut comb, fierce | Small |
| Ogye | all-black Korean fighting rooster, iridescent dark feathers, single comb, mystical | Medium |
| Betong | Thai betong game fowl, golden-brown, balanced athletic build, red single comb | Medium |
| Onagadori | Japanese fighter rooster, red body, flowing long tail, single comb, agile | Medium |
| Malay | tallest fighting rooster breed, muscular legs, pea comb, imposing stance | Large |
| Cochin | large powerful cochin fighter, golden spangled, feathered feet, heavy build | Large |
| Sumatra | sleek black Indonesian fighter, long dark tail, triple spurs, assassin build | Small |

Base prompt template:
```
"Voxel style muscular Indian fighting rooster, {breed details}, game fowl stance,
athletic build, sharp spurs on legs, fierce eyes, combat-ready posture,
blocky minecraft-inspired, pixel art texture, chunky proportions, stylized voxel game character"
```

All scene/prop/equipment prompts also append: `"voxel style, blocky, minecraft-inspired, pixel texture"`

### Scene — Nature (5 models, ~100 credits)
| Model | Prompt |
|-------|--------|
| Sakura tree | "Japanese cherry blossom tree, pink flowers, stylized game asset" |
| Bamboo cluster | "Bamboo cluster, green stalks, stylized game prop" |
| Pine tree | "Asian pine tree, curved branches, stylized game asset" |
| Rock formation | "Mossy rock formation, stylized game environment prop" |
| Bush/shrub | "Dense green bush, stylized low-poly game vegetation" |

### Scene — Structures (5 models, ~100 credits)
| Model | Prompt |
|-------|--------|
| Torii gate | "Japanese torii gate, red wood, traditional style, game asset" |
| Wooden temple | "Small Japanese wooden temple, dark roof tiles, game prop" |
| Stone lantern | "Japanese stone lantern, ishidoro, glowing, game asset" |
| Market stall | "Asian night market food stall, wooden, lanterns, game prop" |
| Chicken coop | "Traditional wooden chicken coop, thatched roof, game asset" |

### Scene — Props (5 models, ~100 credits)
| Model | Prompt |
|-------|--------|
| Feed bowl | "Wooden feed bowl with grain, game prop" |
| Water gourd | "Ceramic water container, Asian style, game prop" |
| Wooden fence | "Rustic wooden fence section, game asset" |
| Hay bale | "Straw hay bale, farm game prop" |
| Bridge | "Small wooden bridge, Asian garden style, game asset" |

### Equipment (15 models, ~150 credits)

#### Spur Weapons (left_spur / right_spur)
| Model | Rarity | Prompt |
|-------|--------|--------|
| Wooden spur | Common | "Carved wooden rooster spur weapon, small blade, game item" |
| Steel blade | Uncommon | "Small steel blade for rooster spur, sharp, game weapon" |
| Gold spur | Rare | "Ornate gold rooster spur weapon, decorated, game item" |
| Diamond talon | Legendary | "Crystal diamond talon weapon, glowing, legendary game item" |

#### Spur Protectors (left_spur / right_spur)
| Model | Rarity | Prompt |
|-------|--------|--------|
| Leather wrap | Common | "Leather wrapped rooster leg protector, game armor" |
| Steel guard | Rare | "Steel leg guard for fighting rooster, game armor piece" |
| Titanium armor | Epic | "Titanium rooster leg armor, futuristic, epic game item" |

#### Wing Equipment (left_wing / right_wing)
| Model | Rarity | Prompt |
|-------|--------|--------|
| Wing blade | Uncommon | "Small blade attachment for bird wing, game weapon" |
| Feather razor | Rare | "Razor-edged feather wing attachment, game weapon" |
| Wind cutter | Legendary | "Glowing wind cutter wing blade, legendary game weapon" |
| Leather wing armor | Common | "Leather wing armor for fighting bird, game armor" |
| Steel wing shield | Rare | "Steel wing shield for fighting rooster, game armor" |

#### Head Equipment (attach_head)
| Model | Rarity | Prompt |
|-------|--------|--------|
| Helmet | Uncommon | "Small metal helmet for fighting rooster, game armor" |
| Comb armor | Rare | "Metal comb protector for rooster, game armor piece" |
| Battle mask | Epic | "Ornate battle mask for fighting rooster, fierce, game item" |

## Technical Architecture

### File Structure
```
frontend/
├── public/models/rooster-world/
│   ├── roosters/           # 8 breed GLBs (rigged + animated)
│   │   ├── shamo.glb
│   │   ├── silkie.glb
│   │   ├── ogye.glb
│   │   ├── betong.glb
│   │   ├── onagadori.glb
│   │   ├── malay.glb
│   │   ├── cochin.glb
│   │   └── sumatra.glb
│   ├── nature/
│   │   ├── sakura.glb
│   │   ├── bamboo.glb
│   │   ├── pine.glb
│   │   ├── rocks.glb
│   │   └── bush.glb
│   ├── structures/
│   │   ├── torii.glb
│   │   ├── temple.glb
│   │   ├── lantern.glb
│   │   ├── market-stall.glb
│   │   └── chicken-coop.glb
│   ├── props/
│   │   ├── feed-bowl.glb
│   │   ├── water-gourd.glb
│   │   ├── fence.glb
│   │   ├── hay-bale.glb
│   │   └── bridge.glb
│   └── equipment/
│       ├── spurs/
│       │   ├── wooden-spur.glb
│       │   ├── steel-blade.glb
│       │   ├── gold-spur.glb
│       │   ├── diamond-talon.glb
│       │   ├── leather-wrap.glb
│       │   ├── steel-guard.glb
│       │   └── titanium-armor.glb
│       ├── wings/
│       │   ├── wing-blade.glb
│       │   ├── feather-razor.glb
│       │   ├── wind-cutter.glb
│       │   ├── leather-wing-armor.glb
│       │   └── steel-wing-shield.glb
│       └── head/
│           ├── helmet.glb
│           ├── comb-armor.glb
│           └── battle-mask.glb
├── scripts/
│   └── meshy-generate.ts    # Build-time asset generator
├── components/rooster-world/
│   ├── player/
│   │   ├── RoosterModel.tsx  # REWRITE: useGLTF + useAnimations + attachment
│   │   └── AttachedItem.tsx  # NEW: equipment attachment renderer
│   ├── scene/
│   │   ├── Ground.tsx        # UPDATE: add terrain textures
│   │   ├── Vegetation.tsx    # REWRITE: useGLTF scene models
│   │   └── Structures.tsx    # NEW: buildings and landmarks
│   └── ui/
│       └── EquipmentPanel.tsx # NEW: equip/unequip UI
└── lib/rooster-world/
    ├── types.ts              # UPDATE: add equipment slot types
    ├── equipment.ts          # NEW: equipment registry + stats
    └── constants.ts          # UPDATE: add model paths
```

### Build Script (scripts/meshy-generate.ts)

```
Flow:
1. Read asset manifest (breed list, scene items, equipment)
2. For each asset:
   a. POST /v3/text-to-3d { prompt, art_style: "game", topology: "triangle" }
   b. Poll GET /v3/tasks/{id} every 10s until SUCCEEDED
   c. Download GLB from result.model_urls.glb
   d. Save to public/models/rooster-world/{category}/{name}.glb
3. For roosters only:
   a. POST /v3/rig { model_url } → rigged model
   b. POST /v3/animate { model_url, animation: "idle" } → animated
   c. Repeat for walk, run, peck, attack
4. Log credit usage + generation stats
```

Environment: `MESHY_API_KEY` from backend env vars.

**Error handling & resume:**
- Max poll duration: 5 minutes per task, then skip + log failure
- On generation failure: retry once with slightly modified prompt, then skip
- Rate limiting: 500ms delay between API calls (respect Meshy rate limits)
- Resume support: check if `public/models/rooster-world/{name}.glb` exists, skip if already downloaded
- Summary log at end: success/fail/skip counts + total credits used

**API version:** Verify current Meshy API version at runtime. Try `/v2/text-to-3d` first, fall back to `/v1/`.

### Post-Processing Pipeline

After Meshy generates GLBs, a post-processing step runs automatically:

```
1. gltf-transform: Draco compression (reduce file size 60-80%)
2. gltf-transform: Resize textures to max 512x512 (voxel style doesn't need 2K)
3. gltf-transform: Add attachment bone nodes for roosters
   - Inject empty nodes: attach_left_spur, attach_right_spur,
     attach_left_wing, attach_right_wing, attach_head
   - Position relative to nearest existing bone (e.g., attach_left_spur → left foot bone)
4. Validate: check all expected bones/animations exist
5. Output: compressed GLB ready for production
```

**Dependencies:** `@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions`

**Target file sizes after compression:**
- Rooster (rigged + 8 anims): ~500KB-1MB each
- Scene model (static): ~100-300KB each
- Equipment (static, small): ~50-100KB each
- **Total all assets: ~15-20MB**

### Realistic Credit Budget

| Category | Items | Credits/Item | Attempts (1.5x avg) | Total |
|----------|-------|-------------|---------------------|-------|
| Roosters (text-to-3d) | 8 | 20 | 1.5x | 240 |
| Roosters (rig) | 8 | 10 | 1x | 80 |
| Roosters (animate × 8) | 64 | 10 | 1.2x | 768 |
| Scene models | 15 | 20 | 1.5x | 450 |
| Equipment | 15 | 10 | 1.3x | 195 |
| NPC models | 3 | 20 | 1.5x | 90 |
| NPC animations | 12 | 10 | 1.2x | 144 |
| Food/potion models | 8 | 10 | 1.2x | 96 |
| **Realistic Total** | | | | **~2063** |
| **Optimistic (1st try success)** | | | | **~1350** |

**Strategy to fit 750 credits (initial pass):**
1. Generate roosters first (highest priority) — ~400 credits for 8 breeds with 3 key anims (idle/walk/attack)
2. Generate scene models — ~200 credits
3. Remaining ~150 credits → equipment + food models
4. Additional animations + NPC models → second credit purchase or manual creation
5. Some props/equipment can be simpler (primitive geometry with voxel textures) to save credits

### Component Changes

#### RoosterModel.tsx (Rewrite)
```tsx
import { SkeletonUtils } from "three/addons/utils/SkeletonUtils.js";

function RoosterModel({ breed, equipment, animation }) {
  const gltf = useGLTF(`/models/rooster-world/roosters/${breed}.glb`);

  // Clone scene per-instance to avoid shared skeleton conflicts in multiplayer
  const clonedScene = useMemo(() => SkeletonUtils.clone(gltf.scene), [gltf.scene]);
  const { actions } = useAnimations(gltf.animations, clonedScene);

  useEffect(() => {
    // Meshy-generated: idle, walk, run, attack, defend, dodge, hurt, peck
    // Procedural fallback: jump, crow, strut (handled in useFrame below)
    const action = actions[animation];
    if (action) {
      action.reset().fadeIn(0.3).play();
      return () => { action.fadeOut(0.3); };
    }
  }, [animation, actions]);

  return (
    <group>
      <primitive object={clonedScene} />
      {/* Equipment attached as children of bone nodes — no world-space transform copy */}
      {equipment.leftSpur && (
        <AttachedItem scene={clonedScene} boneName="attach_left_spur" item={equipment.leftSpur} />
      )}
      {equipment.rightSpur && (
        <AttachedItem scene={clonedScene} boneName="attach_right_spur" item={equipment.rightSpur} mirror />
      )}
      {equipment.leftWing && (
        <AttachedItem scene={clonedScene} boneName="attach_left_wing" item={equipment.leftWing} />
      )}
      {equipment.rightWing && (
        <AttachedItem scene={clonedScene} boneName="attach_right_wing" item={equipment.rightWing} mirror />
      )}
      {equipment.head && (
        <AttachedItem scene={clonedScene} boneName="attach_head" item={equipment.head} />
      )}
    </group>
  );
}

// Error boundary fallback: if GLB fails, render old primitive model
function RoosterModelSafe(props) {
  return (
    <ErrorBoundary fallback={<RoosterModelPrimitive {...props} />}>
      <Suspense fallback={<RoosterModelPrimitive {...props} />}>
        <RoosterModel {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
```

#### AttachedItem.tsx (New — bone child pattern, no per-frame allocation)
```tsx
function AttachedItem({ scene, boneName, item, mirror = false }) {
  const gltf = useGLTF(item.modelPath);
  const equipScene = useMemo(() => gltf.scene.clone(), [gltf.scene]);
  const bone = useMemo(() => scene.getObjectByName(boneName), [scene, boneName]);

  useEffect(() => {
    if (!bone) return;
    // Attach as direct child of bone — inherits bone transforms automatically
    bone.add(equipScene);
    if (mirror) equipScene.scale.set(-1, 1, 1); // Mirror for right side
    return () => { bone.remove(equipScene); };
  }, [bone, equipScene, mirror]);

  return null; // Rendered via bone parenting, not React tree
}
```

#### OtherRooster.tsx (Update)
Multiplayer rendering also uses `RoosterModelSafe` with equipment data.
`PlayerSnapshot.equippedItems` string array maps to equipment IDs:
```typescript
// PlayerSnapshot.equippedItems = ["steel-blade:left_spur", "helmet:head"]
// Parsed as: { slot: "left_spur", equipmentId: "steel-blade" }
```

#### CharacterCreation.tsx (Update)
Replace color picker UI with breed selection carousel showing actual GLB preview models.
Color customization removed (voxel models have fixed textures per breed).

#### Vegetation.tsx (Rewrite)
Replace procedural trees with placed GLB models at predefined positions.

#### Ground.tsx (Update)
Keep heightmap geometry + Rapier TrimeshCollider. Replace vertex colors with Meshy-generated terrain texture applied as UV-mapped material.

### Collider Strategy

| Object | Collider | Notes |
|--------|----------|-------|
| Rooster (player) | CapsuleCollider (existing) | Adjust CAPSULE_RADIUS/HEIGHT after GLB scale test |
| Rooster (NPC) | CapsuleCollider | Same dimensions as player |
| Ground | TrimeshCollider (existing) | No change |
| Structures (torii, temple) | CuboidCollider (static) | Prevent walk-through, manual bounds per model |
| Trees, rocks | CuboidCollider (static) | Simple box collider around trunk/base |
| Props (fence, bridge) | CuboidCollider (static) | Walkable bridge = no top collider |
| Food items, eggs | No collider | Pickup via distance check, not physics |

### Animation Coverage

| Animation | Source | Notes |
|-----------|--------|-------|
| idle | Meshy Animate | Loop |
| walk | Meshy Animate | Loop |
| run | Meshy Animate | Loop |
| attack | Meshy Animate | One-shot, 0.8s |
| defend | Meshy Animate | Loop (hold) |
| dodge | Meshy Animate | One-shot, 0.5s |
| hurt | Meshy Animate | One-shot, 0.4s |
| peck | Meshy Animate | One-shot (eating/mating) |
| jump | Procedural | Translate Y + squash-stretch (no Meshy) |
| crow | Procedural | Head tilt + beak open (no Meshy) |
| strut | Procedural | Exaggerated walk cycle variation (no Meshy) |

8 Meshy animations × 8 breeds = 64 animation generations

### Equipment Data Model

```typescript
// lib/rooster-world/equipment.ts
interface Equipment {
  id: string;
  name: string;
  slot: "left_spur" | "right_spur" | "left_wing" | "right_wing" | "head";
  type: "weapon" | "armor";
  rarity: Rarity;
  modelPath: string;
  statBonus: { attack?: number; defense?: number; speed?: number };
  requiredLevel: number;
  price: number; // u2coin
}
```

Both spurs and both wings use the same model (mirrored via `scale.x = -1` for right side, model uses DoubleSide material).

### Type Migration: AccessoryItem → Equipment

Existing `AccessoryItem.itemType` uses `"head" | "neck" | "wings" | "body" | "feet" | "special"`.
New equipment system uses `"left_spur" | "right_spur" | "left_wing" | "right_wing" | "head"`.

**Migration:** Deprecate old `AccessoryItem` type. New `Equipment` type is canonical.
Mapping for backward compat:
```
old "feet"    → new "left_spur" + "right_spur" (auto-equip both)
old "wings"   → new "left_wing" + "right_wing" (auto-equip both)
old "head"    → new "head" (1:1)
old "neck"    → dropped (no attachment point)
old "body"    → dropped (no attachment point)
old "special" → mapped to best-fit slot
```

`PlayerSnapshot.equippedItems: string[]` encodes as `"{equipId}:{slot}"` strings.
Example: `["steel-blade:left_spur", "steel-blade:right_spur", "helmet:head"]`

### Type Updates

```typescript
// types.ts additions
interface RoosterEquipment {
  leftSpur: Equipment | null;
  rightSpur: Equipment | null;
  leftWing: Equipment | null;
  rightWing: Equipment | null;
  head: Equipment | null;
}
```

### Loading Strategy

**Phase 1 — Mandatory (before gameplay):**
- Player's rooster breed GLB + equipped items
- Ground texture
- LoadingScreen shows progress bar (X/Y assets loaded)

**Phase 2 — Progressive (during gameplay):**
- Scene models load based on camera distance (within 30m → trigger load)
- NPC models load when zone entered
- Other breed GLBs preload in background (for NPC roosters)

**Phase 3 — On-demand:**
- Equipment GLBs load when inventory opened or item equipped
- Food/potion models load when item first spawns in view

**Implementation:**
```tsx
// Preload mandatory assets
useGLTF.preload(`/models/rooster-world/roosters/${playerBreed}.glb`);

// Progressive loading hook
function useProgressiveLoad(modelPath: string, cameraDistance: number, threshold = 30) {
  const [loaded, setLoaded] = useState(false);
  useFrame(({ camera }) => {
    if (!loaded && cameraDistance < threshold) {
      useGLTF.preload(modelPath);
      setLoaded(true);
    }
  });
}
```

**Error fallback chain:** GLB load fail → primitive geometry fallback → invisible (never crash)

## Migration Path
1. Generate all assets via build script
2. Update RoosterModel.tsx to use GLB with fallback to primitives
3. Update Vegetation.tsx + add Structures.tsx
4. Add equipment system (UI + data + rendering)
5. Remove old primitive code once GLB verified

## Real-Time Combat Controls

### Key Bindings
| Key | Action | Animation | Cooldown |
|-----|--------|-----------|----------|
| `Ctrl` (Left/Right) | Attack | `attack` | 0.8s |
| `Alt` (Left/Right) | Defend/Block | `defend` | 0.5s |
| `Ctrl` + movement key | Dodge (kaçış) | `dodge` | 1.0s |
| `Space` | Jump | `jump` | — |

### Combat State Machine
```
idle ──Ctrl──→ attack ──(0.8s)──→ idle
  │                                 │
  ├──Alt───→ defend ──(release)──→ idle
  │                                 │
  └──Ctrl+WASD──→ dodge ──(0.5s)──→ idle
                                    │
  hurt ←──(hit received)───────────┘
```

### Input System Update (input.ts)
```typescript
// New fields added to InputState
interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
  interact: boolean;
  attack: boolean;   // NEW: Ctrl
  defend: boolean;   // NEW: Alt
}

// New key mappings
ControlLeft: "attack",
ControlRight: "attack",
AltLeft: "defend",
AltRight: "defend",
```

### Dodge Detection (RoosterController.tsx)
```typescript
// Dodge = attack + any movement key simultaneously
const isDodging = input.current.attack && (forward || backward || left || right);
const isAttacking = input.current.attack && !isDodging;
const isDefending = input.current.defend;
```

### Combat Logic in RoosterController
```
Each frame:
1. Read input: attack, defend, movement
2. Compute combat state:
   - attack pressed + no movement → ATTACK (play attack anim, emit hitbox)
   - attack pressed + movement → DODGE (dash in movement direction, i-frames)
   - defend pressed → DEFEND (reduce incoming damage 60%, slow movement 50%)
3. Cooldown tracking: prevent spam
4. Hitbox: CapsuleCollider sensor on attack, check overlap with other roosters
5. Damage calculation: use battle-engine.ts getCombatValues()
6. Animation priority: hurt > attack > dodge > defend > run > walk > idle
```

### Hitbox System
```tsx
// Attack hitbox — active only during attack animation (0.3s window)
<CapsuleCollider
  sensor
  args={[0.3, 0.5]}
  position={[0, 0.5, 0.6]}  // forward from rooster
  onIntersectionEnter={(e) => {
    // Target rooster takes damage
    // Apply equipment bonuses (spur blade = +attack, wing armor = +defense)
  }}
/>
```

### Defend Mechanics
- Hold Alt → defend animation plays, movement speed halved
- While defending: incoming damage reduced by 60%
- Equipment bonus: wing shields add +15% block, head armor adds +10%
- Cannot attack while defending
- No cooldown — hold as long as needed

### Dodge Mechanics
- Ctrl + WASD → dash 3 units in movement direction
- 0.3s invincibility frames (i-frames) during dash
- 1.0s cooldown between dodges
- Animation: quick lateral/forward roll
- Equipment bonus: light armor = faster dodge recovery

### Damage Numbers (Visual Feedback)
- Floating damage numbers above hit rooster
- Color coded: white=normal, yellow=critical, blue=blocked, red=self (counter)
- CSS3DRenderer overlay or Billboard sprite

### Combat Animations (Meshy Animate API)
Added to rooster GLB generation:
| Animation | Description | Duration |
|-----------|-------------|----------|
| `attack` | Forward lunge with talon kick | 0.8s |
| `defend` | Wings folded in, head tucked | Loop |
| `dodge` | Quick lateral dash/roll | 0.5s |
| `hurt` | Flinch/stagger backward | 0.4s |

Total rooster animations: idle, walk, run, peck, attack, defend, dodge, hurt = 8
Credit impact: +40 credits for 3 extra animations × 8 breeds (absorbed within 750 budget by reducing some scene models)

## NPC System — Wild Roosters & Hens

### Overview
Open world'de dolaşan NPC tavuklar ve horozlar. Tavuklarla çiftleşip yumurta üretme, horozlarla karşılaşınca dövüşerek puan kazanma.

### NPC Types

| Type | Model | Behavior | Interaction |
|------|-------|----------|-------------|
| **Wild Hen** (Tavuk) | `hen_common.glb` | Peaceful, wanders, pecks ground | Yaklaşınca `E` ile çiftleşme başlat |
| **Wild Rooster** (Horoz) | Rastgele breed GLB | Aggressive, patrols territory | Yaklaşınca otomatik dövüş tetikle |
| **Rare Hen** | `hen_rare.glb` (golden) | Shy, runs from player | Yakalanırsa rare yumurta şansı |
| **Boss Rooster** | `boss_rooster.glb` (oversized) | Zone boss, güçlü | Yenilirse legendary ödül |

### NPC Spawn System
```
World zones → her zone'a NPC spawn noktaları
  village_square:  3 hen, 1 rooster
  bamboo_forest:   2 hen, 2 rooster, 1 rare hen
  mountain_temple: 1 hen, 3 rooster, 1 boss rooster
  river_valley:    4 hen, 1 rooster
  rice_paddies:    3 hen, 2 rooster
```

Max concurrent NPCs: 15 (performance limit)
Respawn: defeated/mated NPC respawns after 60s at random spawn point in zone

### NPC AI — State Machine
```
                    ┌─────────────┐
                    │   WANDER    │ ← default
                    └──────┬──────┘
                           │ player in range?
                    ┌──────┴──────┐
            ┌───────┤  DETECTED   ├───────┐
            │       └─────────────┘       │
        Hen │                             │ Rooster
            ▼                             ▼
    ┌───────────────┐            ┌───────────────┐
    │   APPROACH    │            │  AGGRESSIVE    │
    │ (walks toward │            │ (charges at    │
    │  player)      │            │  player)       │
    └───────┬───────┘            └───────┬───────┘
            │ E pressed                  │ collision
            ▼                            ▼
    ┌───────────────┐            ┌───────────────┐
    │    MATING     │            │    COMBAT      │
    │ (heart anim)  │            │ (fight loop)   │
    └───────┬───────┘            └───────┬───────┘
            │ done                       │ winner
            ▼                            ▼
    ┌───────────────┐            ┌───────────────┐
    │  EGG_DROPPED  │            │   DEFEATED /   │
    │ (egg appears) │            │   VICTORY      │
    └───────────────┘            └───────────────┘
```

### NPC Movement (NavMesh-free)
Simple waypoint patrol — no navmesh needed:
```typescript
// NPCAIController.tsx
useFrame((_, delta) => {
  switch(state) {
    case "wander":
      // Pick random point within 10m radius, walk toward it
      // On arrival, idle 2-5s, pick new point
      // Stay within zone boundaries
      break;
    case "detected":
      // Player within detection range (8m for hen, 12m for rooster)
      // Hen: approach slowly | Rooster: charge at player
      break;
    case "aggressive":
      // Face player, run toward, initiate combat on collision
      break;
  }
});
```

### Mating System (Çiftleşme)

**Trigger:** Player approaches hen within 2m → `E` key prompt appears

**Flow:**
```
1. Player presses E near hen
2. Both characters play "strut" animation (2s)
3. Heart particle effect plays
4. Hen plays "peck" animation (nest building, 1s)
5. Egg object spawns at hen's position
6. Egg inherits traits from player's rooster breed + random hen traits
7. Hen enters 60s cooldown (won't mate again)
8. Player gets +15 XP
```

**Egg Mechanics:**
```typescript
interface SpawnedEgg {
  id: string;
  position: [number, number, number];
  parentBreed: Breed;        // Player's rooster
  henType: "common" | "rare"; // Wild hen type
  rarity: Rarity;            // Calculated from parents
  hatchTime: number;         // 30s real-time for gameplay
  traits: {
    strengthBonus: number;   // -2 to +5
    agilityBonus: number;
    charmBonus: number;
  };
}
```

**Rarity Calculation:**
| Hen Type | Common (60%) | Uncommon (25%) | Rare (10%) | Epic (4%) | Legendary (1%) |
|----------|-------------|---------------|-----------|----------|---------------|
| Common Hen | base rates above |
| Rare Hen | 30% | 35% | 20% | 10% | 5% |

**Egg Collection:**
- Walk over egg → auto-collect to inventory
- Egg hatches after 30s → new rooster character with blended stats
- Max 3 eggs in inventory at once (more = must hatch first)

### Open World Combat (NPC Rooster Dövüşü)

**Trigger:** NPC rooster detects player within 12m → charges → collision = fight start

**Flow:**
```
1. NPC rooster charges at player (aggressive state)
2. On collision: camera zooms to combat view
3. Real-time combat begins (same Ctrl/Alt/Dodge controls)
4. NPC rooster uses AI attack patterns based on its level
5. Fight ends when either HP reaches 0
6. Winner gets XP + u2coin reward
```

**NPC Combat AI:**
```typescript
// Simple AI patterns based on difficulty
interface NPCCombatAI {
  attackFrequency: number;   // attacks per second (0.5 - 2.0)
  blockChance: number;       // 0.1 - 0.4
  dodgeChance: number;       // 0.05 - 0.3
  preferredAttack: "strike" | "talon_kick" | "wing_slap";
  telegraphDelay: number;    // seconds before attack (visual warning)
}

// Difficulty tiers
const NPC_TIERS = {
  easy:   { attackFreq: 0.5, blockChance: 0.1, dodgeChance: 0.05, telegraph: 1.0 },
  medium: { attackFreq: 1.0, blockChance: 0.2, dodgeChance: 0.15, telegraph: 0.6 },
  hard:   { attackFreq: 1.5, blockChance: 0.3, dodgeChance: 0.2,  telegraph: 0.3 },
  boss:   { attackFreq: 2.0, blockChance: 0.4, dodgeChance: 0.3,  telegraph: 0.2 },
};
```

**NPC Attack Telegraph:**
- NPC glows red 0.3-1.0s before attacking (difficulty dependent)
- Player can dodge or block during telegraph window
- Teaches player combat timing

**Rewards:**
| NPC Difficulty | XP | u2coin | Drop Chance |
|---------------|-----|--------|-------------|
| Easy rooster | 20 | 5 | 10% common equipment |
| Medium rooster | 40 | 15 | 20% uncommon equipment |
| Hard rooster | 80 | 30 | 15% rare equipment |
| Boss rooster | 200 | 100 | 50% epic, 5% legendary |

### Meshy Asset Additions

| Model | Credit Cost |
|-------|------------|
| `hen_common.glb` (rigged, animated: idle/walk/peck/mate) | 40 |
| `hen_rare.glb` (golden variant, same anims) | 40 |
| `boss_rooster.glb` (oversized, unique look, combat anims) | 40 |
| `egg_common.glb` (speckled egg) | 10 |
| `egg_rare.glb` (golden egg, glowing) | 10 |
| Heart particle texture | 5 |
| **Subtotal** | **~145** |

**Updated Total Budget: ~750 credits**
(Sahne modellerinden 2-3 tanesi çıkarılarak NPC modelleri bütçeye sığdırılır)

### New Components
```
components/rooster-world/
├── npc/
│   ├── NPCManager.tsx        # Spawn, despawn, pooling
│   ├── NPCAIController.tsx   # Wander/detect/chase/combat state machine
│   ├── WildHen.tsx           # Hen model + mating interaction
│   ├── WildRooster.tsx       # Rooster model + combat trigger
│   └── BossRooster.tsx       # Boss variant with special attacks
├── world/
│   ├── SpawnedEgg.tsx        # Collectible egg with hatch timer
│   └── DamageNumber.tsx      # Floating combat numbers
```

### New Lib Files
```
lib/rooster-world/
├── npc-ai.ts                 # AI state machine logic
├── mating.ts                 # Egg generation, trait blending
├── npc-combat.ts             # NPC combat AI patterns
└── spawn-config.ts           # Zone spawn points and rates
```

## Food & Potion System

### Besin Türleri

Dünyada yerde bulunan veya NPC'lerden düşen yiyecekler. Topla → envantere ekle → kullan.

#### Temel Besinler (Hunger restore)
| Yiyecek | Bulunma | Hunger Restore | Ek Etki |
|---------|---------|---------------|---------|
| Tahıl (Grain) | Her yerde, bol | +20 | — |
| Solucan (Worm) | Yağmurlu bölge | +30 | — |
| Mısır (Corn) | Pirinç tarlası | +25 | — |

#### Güç Yiyecekleri (Stat Boost — Kalıcı)
Yendiğinde ilgili stat'ı **kalıcı** olarak artırır. Nadir bulunur, günlük limit var.

| Yiyecek | Bulunma Yeri | Stat Boost | Günlük Limit | Rarity |
|---------|-------------|------------|-------------|--------|
| Sarımsak | Köy meydanı çevresi | +1 Strength | 3/gün | Uncommon |
| Kırmızı Biber | Pazar tezgahı yanı | +1 Agility | 3/gün | Uncommon |
| Ginseng Kökü | Dağ tapınağı | +1 Vitality | 2/gün | Rare |
| Mango | Bambu ormanı | +1 Charm | 3/gün | Uncommon |
| Ejder Meyvesi | Nehir vadisi | +1 Wisdom | 2/gün | Rare |
| Altın Elma | Boss rooster drop | +2 tüm stat | 1/gün | Legendary |

**Mekanik:**
```typescript
// Yiyecek tüketme
function consumeFood(rooster: RoosterCharacter, food: FoodItem): RoosterCharacter {
  // Hunger restore
  rooster.needs.hunger = Math.min(100, rooster.needs.hunger + food.hungerRestore);

  // Permanent stat boost (güç yiyecekleri)
  if (food.statBoost) {
    for (const [stat, value] of Object.entries(food.statBoost)) {
      rooster.stats[stat] += value;
    }
  }

  // Daily limit check
  const todayCount = getDailyConsumption(food.id);
  if (todayCount >= food.dailyLimit) {
    return rooster; // "Bugün yeterince yedin!" mesajı
  }

  return rooster;
}
```

### Savaş İksirleri (Combat Potions — Geçici Buff)

Savaş sırasında `1-5` tuşlarıyla kullanılır. Efekt 15-30s sürer. Envanterde max 5 adet taşınır.

| İksir | Efekt | Süre | Nasıl Elde Edilir | Rarity |
|-------|-------|------|-------------------|--------|
| Öfke İksiri (Rage) | +40% saldırı hasarı | 15s | Craft: 3 Sarımsak + 2 Kırmızı Biber | Common |
| Demir Tüy (Iron Feather) | +50% savunma | 20s | Craft: 2 Ginseng + 1 Tahıl | Uncommon |
| Rüzgar Ayağı (Wind Foot) | +60% hız, dodge cooldown yarıya | 15s | Craft: 3 Mango + 1 Solucan | Uncommon |
| Şifa Suyu (Healing) | +40 HP anında | Anında | Craft: 2 Ginseng + 2 Mango | Rare |
| Berserker | +80% saldırı, -30% savunma | 10s | Boss rooster drop | Epic |
| Altın Kalkan (Golden Shield) | Hasar almaz (invincible) | 5s | Craft: 1 Altın Elma + 3 Ginseng | Legendary |

### Crafting (Basit)

Envanter ekranında yiyecekleri birleştirerek iksir üret:

```typescript
interface Recipe {
  result: PotionItem;
  ingredients: { foodId: string; quantity: number }[];
  requiredLevel: number;
}

const RECIPES: Recipe[] = [
  {
    result: POTIONS.RAGE,
    ingredients: [
      { foodId: "garlic", quantity: 3 },
      { foodId: "red_pepper", quantity: 2 },
    ],
    requiredLevel: 3,
  },
  // ...
];
```

### Savaş Sırasında İksir Kullanımı

**Tuş:** `1` `2` `3` `4` `5` → iksir slotları (HUD'da görünür)

```
┌─────────────────────────────────────────┐
│  HP ████████████░░░  65/100             │
│  [1]🔴 Rage  [2]🛡️ Iron  [3]💨 Wind  [4]💚 Heal  [5]—  │
│  Active: ⚡ Rage (12s remaining)        │
└─────────────────────────────────────────┘
```

**Kurallar:**
- Aynı anda max 1 buff iksir aktif (yeni içersen eskisini geçersiz kılar)
- Healing anında uygulanır, buff ile çakışmaz
- Savaş dışında da kullanılabilir (serbest dolaşırken)
- İksir kullanımı 0.5s animasyon → bu sırada savunmasızsın

### Input System Update
```typescript
// input.ts — eklenen tuşlar
Digit1: "potion1",
Digit2: "potion2",
Digit3: "potion3",
Digit4: "potion4",
Digit5: "potion5",
```

### Dünyada Yiyecek Spawn

Güç yiyecekleri belirli zone'larda spawn olur ve toplandıktan sonra 120s'de respawn eder:

```typescript
const FOOD_SPAWNS: Record<Zone, FoodSpawn[]> = {
  village_square: [
    { food: "garlic", positions: [[5,0,3], [-4,0,7], [8,0,-2]], respawn: 120 },
    { food: "grain", positions: [[2,0,1], [6,0,4]], respawn: 30 },
  ],
  bamboo_forest: [
    { food: "mango", positions: [[20,0,15], [25,0,-10]], respawn: 120 },
  ],
  mountain_temple: [
    { food: "ginseng", positions: [[0,5,30]], respawn: 180 },
  ],
  // ...
};
```

Parıldayan glow efekti ile görünür, yaklaşınca `F` tuşu ile topla.

### Meshy Asset Additions

| Model | Credit Cost |
|-------|------------|
| `garlic.glb` | 10 |
| `red_pepper.glb` | 10 |
| `ginseng.glb` | 10 |
| `mango.glb` | 10 |
| `dragon_fruit.glb` | 10 |
| `golden_apple.glb` (glowing) | 10 |
| `potion_bottle.glb` (6 renk varyantı tek model) | 10 |
| `grain_pile.glb` | 10 |
| **Subtotal** | **~80** |

**Güncel Toplam Bütçe:** Sahne modellerinden optimize ederek 750 credit içinde kalınır.

### New Types
```typescript
interface FoodItem {
  id: string;
  name: string;
  type: "basic" | "power" | "legendary";
  hungerRestore: number;
  statBoost?: Partial<RoosterStats>;
  dailyLimit: number;
  rarity: Rarity;
  modelPath: string;
}

interface PotionItem {
  id: string;
  name: string;
  effect: "attack_buff" | "defense_buff" | "speed_buff" | "heal" | "invincible";
  magnitude: number;       // buff percentage or heal amount
  duration: number;        // seconds (0 = instant like heal)
  rarity: Rarity;
  modelPath: string;
}

// InputState additions
interface InputState {
  // ... existing
  attack: boolean;
  defend: boolean;
  potion1: boolean;
  potion2: boolean;
  potion3: boolean;
  potion4: boolean;
  potion5: boolean;
  collect: boolean;  // F key — pick up items
}
```

### New Components
```
components/rooster-world/
├── world/
│   ├── FoodSpawner.tsx       # Zone-based food spawn + glow effect
│   └── CollectibleItem.tsx   # Pickup interaction (F key)
├── ui/
│   ├── PotionBar.tsx         # HUD potion slots [1-5]
│   ├── ActiveBuffIndicator.tsx # Current buff timer
│   ├── CraftingPanel.tsx     # Recipe list + craft button
│   └── InventoryPanel.tsx    # UPDATE: add food + potion tabs
```

### New Lib Files
```
lib/rooster-world/
├── food.ts                   # Food registry, consumption logic
├── potions.ts                # Potion registry, buff application
├── crafting.ts               # Recipe matching, craft execution
└── spawn-config.ts           # UPDATE: add food spawn points
```

## Out of Scope
- Runtime Meshy generation (future: custom rooster via Pro plan)
- Multiplayer equipment sync (existing WebSocket handles appearance)
- Equipment crafting/fusion system
- PvP matchmaking server (arena uses existing battle-engine simulation)
- NPC breeding chains (breed NPC offspring with each other)
- Territory claiming (player-owned zones)
