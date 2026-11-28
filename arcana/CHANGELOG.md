# Changelog

Playtest labels use a two-digit patch (0.0.03, 0.0.04, ...); package.json uses valid unpadded SemVer (0.0.3, 0.0.4, ...). Increase the patch by one per playtest update. Earlier playtests are listed using this numbering convention.

## 0.0.06 — Silverwind
- World-space foot contacts, articulated casting and aimed arcane bolt with pooled effects.
- Near geometric grass, detailed soil, bark and canopy textures, richer plant clusters.

## 0.0.05 — Grey Wanderer
- Grey clothing, silver trim, shoulder mantle and ankle-length articulated cloak.
- Fixed cloth animation to write directly into the geometry position buffer.
- Taller curved grass cards, seed heads, fuller blades and broader rolling gusts.
- Keep a clear path with graduated edge heights; lower density presets to compensate for larger card coverage.
- Updated sunlight and meadow colors; retained the atlas and 12 triangles per tuft.

## 0.0.04 — Painted Meadow
- Original 1024×512 foliage atlas: multi-blade grass, fern, leaf sprays, lavender and daisies.
- Curved two-card tufts use 12 triangles instead of 30; shader-driven wind and interaction retained.
- Textured terrain, baked canopy shading, warmer sunlight and cooler shadow palette; static foliage no longer casts expensive real-time shadows.
- Balanced spawn camera estimate: 299,713 visible triangles, 84 draw submissions; previous 452,433 triangles.
- Fixed the CI runner to Ubuntu 24.04 for Playwright 1.56.1 compatibility.
- Actual mobile profiling still required; alpha-tested foliage can increase fragment overdraw.

## 0.0.03 — Valley of the Wind
- Replaced Canvas scenery with Three.js r180 WebGL 2 rendering, terrain, dynamic shadows and GPU-instanced grass.
- Added continuously rotating articulated wizard, nonlinear gait, two-bone leg IK, foot terrain sampling, staff motion and cloth lag.
- Added 3D rabbits with flee behaviour, flower patches, rocks and ruined waymarker.
- Added modular source, deterministic simulation, quality controls, performance HUD, pause/resume, tests and MIT-licensed vendored renderer.
- Preserved v0.2 in legacy.html.

## 0.0.02 — Living Meadow
- Canvas-based interactive vegetation prototype.
