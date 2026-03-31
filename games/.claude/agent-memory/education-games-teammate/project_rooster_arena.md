---
name: Rooster Arena Scene
description: Architecture decisions and gotchas for RoosterArenaScene.ts Phaser 3 battle scene
type: project
---

RoosterArenaScene lives at `games/lib/scenes/RoosterArenaScene.ts` (1051 lines).

Public fields (`playerRooster`, `opponentRooster`, `difficulty`, `betAmount`) are set by the configFactory wrapper before the scene boots — NOT via `init()` data.

Callbacks (`onBattleUpdate`, `onBattleEnd`) receive typed objects: `BattleState` and `BattleResult` respectively.

The data layer is in `games/lib/rooster/` — pure functions, no React deps.

**Why:** The configFactory pattern (PhaserGame.tsx) is how all games in this repo pass data into scenes without init().

**How to apply:** When creating new game scenes, set data as public fields on the scene class, then reference them in create().

## Prompt 3 — Meshy + Creator UI (2026-03-28)

- `games/app/api/meshy/route.ts` — Updated: mode "preview"/"refine" branching, ai_model mapping, art_style omitted (deprecated meshy-6), GET normalises thumbnailUrl/modelUrl/progress/status fields.
- `games/lib/rooster/meshy.ts` — Full rewrite: `generateRoosterPrompt`, `generateNegativePrompt`, `requestPreviewModel`, `requestRefineModel`, `pollModelStatus`, `startPolling` (recursive setTimeout, not setInterval), `isThumbnailExpired`.
- `games/components/rooster/RoosterCreator.tsx` — 4-step wizard: Name+Size / Colors+Pattern+Presets / 3D Model / Confirm. Props: `{ onComplete, onCancel }`. Preset themes data-driven.
- `games/components/rooster/RoosterCard.tsx` — compact (48px) and full (120px) modes, gradient placeholder, pattern/size/evolution badges, showStats prop, selected border-cyan-400.
- `games/components/rooster/StatBars.tsx` — 5 bars (emerald/orange/blue/yellow/purple), correct max refs (HP 350, ATK 80, DEF 60, SPD 70, STA 150), animateOnMount with 50ms useEffect delay.
