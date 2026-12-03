# Crunchy containment pass

Rendering source: `4296aa3fd4f429381777ad003cc6119b7087afd0` plus the
exact `source-HEAD.patch` captured before the browser run. `qa-build.json`
records the bundled app SHA256 (`201bd63d0ab92967e3ed3d7e70bc77ec72f295c910c6ee5f177f3b07897573b8`).
The source was dirty at capture; the base SHA alone does not identify it.

Four states: [rest](bench-crunchy-0.png), [paw press](bench-crunchy-1.png),
[bead shift](bench-crunchy-2.png), [recovery](bench-crunchy-3.png). The paired
JSON files contain camera, scene time, renderer, resource and solver data.
Browser: Chromium SwiftShader, desktop 1100×800, DPR 2, fixed 60 Hz bench;
`CHICHI_SQUISH_MATERIALS=crunchy`. Harness result:
`SQUISH_BENCH_FOUR_STATES crunchy`, `SQUISH_BENCH_NATIVE_PASS`.

Same-machine original `cb2440a` control: [rest](baseline-rest.png), with
`baseline-qa-build.json`. Four full-frame software render completion times
(ms) were 2648/3025/2501/1677 before and 2480/2962/2484/1675 after.
These are only coarse SwiftShader render checks, not a device FPS benchmark.

Node22: 17/17 focused detail/audio tests and production build passed.
The detail test raycasts **every** actual bead against the deformed body at
rest and under a 100 N press; no bead crosses the skin. A separate hardware
FPS claim or 1:1 artistic approval is not established by this browser run.
