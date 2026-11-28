# Arcana v0.0.06 — playtest architecture

Three.js WebGL 2 is used instead of Phaser for a genuine 3D, orthographic action-RPG meadow. The public game-lab repository is the browser playtest, not the private production monorepo.

```
arcana/
  index.html                   GitHub Pages entry
  legacy.html                  v0.2 rollback / non-WebGL fallback
  game/
    index.html                 Vite development entry
    src/
      main.js                  bootstrap and lifecycle
      bridge.js                browser-safe Logspace bridge
      core/renderer.js         renderer, light, camera, resize and disposal
      core/loop.js             capped delta and pause/resume
      logic/movement.ts        typed, pure simulation
      logic/movement.js        browser-compatible mirror for Pages
      scenes/world.js          terrain, grass, scenery, particles
      scenes/art-atlas.js      original foliage atlas and soil texture
      scenes/actors.js         articulated wizard and wildlife
      ui/input.js              keyboard, joystick and tap-to-move
      ui/style.css             safe-area HUD
      i18n/strings.js          Turkish and English UI text
    tests/logic/               unit and CPU geometry tests
    tests/e2e/                 Playwright smoke test
    vite.config.ts             relative production paths
  vendor/three/                pinned r180 ESM distribution + MIT license
  docs/game/GDD.md             current playtest scope
```

| Module | Responsibility | Dependencies |
| --- | --- | --- |
| movement | motion, angle smoothing, terrain, gait and IK math | none |
| world | seeded meadow, instancing, shaders | movement, art-atlas, Three.js |
| art-atlas | compact procedural textures and foliage card geometry | movement, Three.js |
| actors | joints, cloth, wildlife animation | movement, Three.js |
| input | translate screen input to simulation intent | Three.js, movement |
| renderer | orthographic camera, quality, shadows and resize | Three.js, movement |
| main | composition and lifecycle | all modules |

```mermaid
flowchart TD
  Boot --> Meadow
  Meadow --> Pause
  Pause --> Meadow
  Boot -->|WebGL unavailable| Legacy
  Input --> Logic
  Logic --> World
  Logic --> Actors
  World --> Renderer
  Actors --> Renderer
```

The seeded world has no persistence, ads, analytics or personal-data collection. Production work still needed: full strict TypeScript conversion, Flutter shell and asset server, 13 locales, release-please and branch protection, actual mobile profiling and artist-authored optimized assets. The Pages test is served directly as relative ES modules; Vite configuration is prepared but not used for this deployment.

Silverwind: footwork.js, spell.js, wind-field.js, magic.js and cinematic-art.js add foot contacts, aimed magic and layered vegetation.
