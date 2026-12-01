# Warehouse contact surface lookup — working QA checkpoint

User-supplied `?profile=1` report (168 observed resources; app asset
`f7f3c6323fb0db4f`) covers only 4.4 seconds during loading/transition on
Apple M2, 917 × 697 CSS pixels at DPR 2. It reports 7.05 average FPS,
26.8 ms median CPU frame, 16.45 ms median GPU query, 13 pauses over 50 ms and
one 1.35 s frame gap. The `frame.warehouseContacts` phase totals 977.8 ms
over 32 frames, but its scope also contains other Chichi update work. These
numbers do not establish steady-state FPS or assign all of that time to paws.
The received JSON has SHA256
`8aa5e5bd8277bf99a1f447861b26f1c8a0296c694f9b0f20eb9602c1add695d1`.

## Focused optimization

The prior `surfaceInfo` traced each paw query across the deformed body's
12,096 and ears' 2,032 triangles for Jelly. The replacement indexes the
**current rendered triangles** in world X/Z once per position-attribute or
transform revision. It searches only the tile under the paw, then returns the
same first downward-facing intersection, normal and collider. The same path
serves height-only queries. Index buffers and tile arrays are reused to limit
per-frame allocation. No physics profile, paw position, shader, mesh, quality,
draw call or save schema changes.

On this Linux Node 22 environment, 30 simulated frames of 24 Jelly queries
per frame, with both geometry attributes marked dirty each frame, measured a
median of **19.540 ms** and p95 **25.803 ms** on published source versus
**1.291 ms** and p95 **10.003 ms** with the index (first five frames omitted).
This is a query microbenchmark, not a measured Mac FPS gain. The new index
can have a higher first-query cost while its tiles are built.

`test/squish-surface-probe.test.mjs` compares indexed hits to the previous
Three.js raycast at 90 deterministic coordinates per stage for each of six
materials: rest, physical deformation and moved transform. Height and normal
match within 1e-6, with the same collider/null decision. The original native
paw/adhesion/load tests also pass (10/10), plus the parity/native-paw focused
rerun (3/3). The actual original-cat Chromium Jelly action run passed with no
page, HTTP or GL errors. All four 1162 × 630 captures are pixel-identical to
the previously archived release action frames. Its [exact QA bundle, source
snapshot and manifest](warehouse-surface-index/manifest.json) are archived.
Full CI and live-device FPS comparison remain required before claiming a
production gain.

The attached short report also shows 576 draw calls, 5.19 million triangles,
535 MB active geometry and 1.40 GB JS heap. The index does not address those
separate renderer and memory costs. A comparable new `?profile=1` capture on
the player's device is required to confirm the gameplay effect.
