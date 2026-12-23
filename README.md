# The Glitch — Impossible Room: Gallery / Forest

A self-contained JavaScript + WebGL 2 creative coding demo. A tiny booth in a modern art gallery gives access to a sunlit woodland through a two-way portal.

## Run
Open `ImpossibleRoom.html` in a recent WebGL 2-capable desktop browser (no network or build needed). The tour plays automatically. **Explore** enables WASD movement and mouse drag to look. **Play tour** returns to the scripted demonstration.
For editable files, run `python3 -m http.server 8765` from the project directory and open `http://localhost:8765/` (the modular page fetches its GLSL and textures).

## How it works
- Two independent worlds are stored in `scene` in `shader.frag`: gallery geometry and outdoor forest geometry. Each gallery pixel launches a GLSL ray from the current camera.
- When the ray intersects a portal material, `trace` calls `otherWorld(worldId)` and advances `origin` from `hitPoint` by `direction * PORTAL_EPSILON`. The direction is retained. The shader exposes descriptive fields (`distance`, `normal`, `materialId`) rather than single-letter aliases.
- The JavaScript `resolveMovement` rule changes the camera world when the camera crosses the plane within the aperture; otherwise the cube wall blocks movement. The entry and exit portal share local coordinates, so the transition has no translation/rotation discontinuity.
- The gallery floor reflection samples the same portal logic. Forest foliage uses authored alpha-textured billboards in distinct three-dimensional positions, not a single still background. The moss is a tiled diffuse texture. Those textures were generated for this project; geometry, ray/portal mapping and controls are code.
- This is a deliberately stylized ray-traced demo, not a physics simulation of real space or a photorealistic forest. Billboard shadows are an approximation. It is not a general collision engine.

## QC
- `test_movement.mjs`: JavaScript forward crossing, reverse crossing, and blocking outside the aperture in both worlds.
- `test_portal.py` / `render_egl.py`: the exact GLSL ES shader compiles and renders using Mesa GLES3; tests portal on/off and frame continuity. `proof/technical_qc.json` records results.
- The refactored standalone HTML was additionally executed in a headless Chromium WebGL2 browser. The Explore button and real WASD navigation crossed the portal in both directions. The original and refactored shader matched pixel-for-pixel at seven identical sampled camera poses.

No external runtime dependency; texture assets are included.

## Tutorial version
The full tutorial uses the readable identifiers from the actual source: GALLERY, FOREST, worldId, origin, direction, hitPoint, PORTAL_EPSILON, crossingT, crossingX, insideOpening and safeZ. Code snippets in the video are actual executable expressions reformatted for readability.

Technical note: ray directions used by the primary trace are normalized. Ordinary geometric hits use the normal field for surface shading; the tree billboard material reuses this vector for sampled RGB, a project-specific storage shortcut. The fixed-height walking collision is layout-specific and is not a general collision engine.
