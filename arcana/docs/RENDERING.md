# Mobile rendering direction — 0.0.04

## Research basis
- Android Developers — Textures: https://developer.android.com/games/optimize/textures
- Android Developers — Geometry: https://developer.android.com/games/optimize/geometry
- Android Developers — Materials and Shaders: https://developer.android.com/games/optimize/materials
- Android Developers — CPU and GPU optimization: https://developer.android.com/games/optimize/optimization-tips

## Decisions
Prioritize readable silhouettes, painted shading and coherent color over polygon density. Use two alpha-tested curved cards per grass clump; a shared 1024x512 RGBA atlas contains eight original procedural plant images. A 256x256 repeated soil texture supplies ground detail. Both textures use mipmaps and sRGB. Total raw texels: 2,359,296 bytes before mipmaps. Static canopy shade is baked into ground and tuft colors; the wizard and rabbits retain the directional shadow pass. This avoids using thousands of foliage meshes as shadow casters.

## CPU-side visibility estimates
Same spawn camera, aspect 2.17, excludes shadow passes and fragment cost.
| Preset | 0.0.03 triangles | 0.0.04 triangles |
| --- | ---: | ---: |
| Eco | 326160 | 224560 |
| Balanced | 452433 | 299713 |
| High | 518913 | 321097 |

Balanced estimate: 84 draw submissions. 48,897 grass clumps in the seeded world. Atlas alpha coverage checked per tile (12–30%). This is not an on-device benchmark. Alpha-tested cards can increase fragment work, so profile overdraw, sustained FPS, memory and battery on an actual low-end phone before claiming optimization success. No external artwork was imported. Next art pass should use artist-authored assets if procedural silhouettes do not meet visual quality.

## Visual validation
Playwright smoke screenshot is retained as CI artifact. CPU integrity harness verified 360 update frames and finite geometry. Browser and real-device results must be recorded independently.
