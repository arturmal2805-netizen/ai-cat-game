# Butter shell review — 2026-12-03

The original Chichi rig was held on the existing Warehouse Butter toy in the
native developer bench for 10 s, then released. The unchanged physical core
supported all four paws at 10 s (83.385 N total, negligible surface error),
with 1.673 m mean contact depth. Five broad shell plates opened and 807 source
rind triangles were removed. The captured `temporal-result.json` passed all
load/release checkpoints with zero browser and HTTP errors.

The front and side PNGs show the working visual change: a warmer shell, visible
core and broad thick plates instead of dark lines and small debris. Their
shading and fracture detail remain below the supplied artistic reference.
This is a SwiftShader developer bench, not a phone FPS measurement or user art
approval. The build SHA, exact dirty source patch and image hashes are in
`manifest.json`; the instrumented test bundle is `qa-app.js.gz` (gzip of the
exact JavaScript bytes listed by `qaBundleSHA256`).
