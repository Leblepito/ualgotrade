---
name: Phaser 3.90 TypeScript gotchas
description: Specific Phaser 3.90 API rules confirmed by successful tsc --noEmit run
type: feedback
---

Confirmed working patterns after fixing TS errors in RoosterArenaScene:

1. `this.make.graphics({ x: 0, y: 0 })` — do NOT pass `add: false`; that property doesn't exist in the type.
2. Particle emitZone must be cast as `Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig` for random zones. EdgeZone requires a `quantity` property.
3. `Phaser.GameObjects.Graphics` does NOT have `setTint`/`clearTint`. To flash a hit effect on a Graphics-based sprite, overlay a colored Rectangle with alpha tween instead.
4. `this.time.timeScale` is the correct slow-motion API (not `this.tweens.timeScale`).
5. Particles: `this.add.particles(x, y, textureKey, config)` — no separate manager object.

**Why:** Phaser 3.60+ broke many old patterns; types enforce the new API strictly.

**How to apply:** Before writing any Phaser particle, tween, or graphics code, check against these rules first.
