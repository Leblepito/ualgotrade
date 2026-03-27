---
name: WebGL detection used for Canvas 2D games
description: block-master and bollinger-storm check for WebGL support but render entirely via Canvas 2D API — the gate is misleading
type: feedback
---

Block Master checks `detectWebGL()` before rendering the game, but the canvas rendering uses `canvas.getContext("2d")` throughout — zero WebGL calls. The WebGL check is a false dependency that may block valid devices.

**Why:** A device that supports Canvas 2D but not WebGL (old mobile, locked-down browser) would see the "WebGL Not Supported" error screen instead of a working game.

**How to apply:** Either remove the WebGL check from block-master (it doesn't need it), or convert the canvas rendering to actual WebGL/WebGL2 if 3D features are planned. Bollinger Storm correctly omits the WebGL check.
