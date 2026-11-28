# Arcana — Valley of the Wind
Version: 0.0.06 environment vertical slice.

**Pitch:** A third-person orthographic fantasy exploration world, with an expressive wizard, a living meadow and wildlife. The initial loop is explore → notice environmental response → continue exploring.

**Audience:** general action-RPG players; not designed or marketed specifically for children.

**Controls:** virtual joystick, keyboard, tap-to-walk. Smooth continuous 360-degree facing, speed-dependent gait, two-bone leg IK, idle sway and cloth lag. A single directional light creates scene shadows; grass wind and displacement run on the GPU.

**World:** a reproducible 80×80 m meadow, winding trail, trees, rocks, flowers, ruin and six rabbits. This is a sandbox, not a level with completion or economy; no enemy combat, spells, inventory, progression, monetization, audio or analytics yet.

**Art:** warm light, cool shaded vegetation, golden grass tips, layered grey cloak and silver trim wizard silhouette. Painted foliage texture cards, a winding textured trail and baked canopy shading establish a stylized visual direction. Artwork is procedurally generated, not final authored assets or mocap.

**Quality gates:** smoke boot, movement and pause; angle wrap and frame-rate tests; finite mesh geometry; visible draw calls and triangles at spawn; real low-end mobile FPS, heap and memory tests required before production.

Silverwind: footwork.js, spell.js, wind-field.js, magic.js and cinematic-art.js add foot contacts, aimed magic and layered vegetation.
