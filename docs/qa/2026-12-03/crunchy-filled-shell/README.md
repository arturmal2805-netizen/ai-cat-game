# Crunchy containment pass

Rendering source: `cb2440a61a83acdac98f49e1cec7becd1e7315b7` plus the
exact `source-HEAD.patch` captured before the browser run. `qa-build.json`
records the bundled app SHA256 (`e1c12bfb5494b0094a0323e948c2c12525e5ed643cb5b8636a8c6c89ecf559c8`).
The source was dirty at capture; the base SHA alone does not identify it.

Four states: [rest](bench-crunchy-0.png), [paw press](bench-crunchy-1.png),
[bead shift](bench-crunchy-2.png), [recovery](bench-crunchy-3.png). The paired
JSON files contain camera, scene time, renderer, resource and solver data.
Browser: Chromium SwiftShader, desktop 1100×800, DPR 2, fixed 60 Hz bench;
`CHICHI_SQUISH_MATERIALS=crunchy`. Harness result:
`SQUISH_BENCH_FOUR_STATES crunchy`, `SQUISH_BENCH_NATIVE_PASS`.

Node22: 17/17 focused detail/audio tests and production build passed.
The detail test raycasts **every** actual bead against the deformed body at
rest and under a 100 N press; no bead crosses the skin. A separate hardware
FPS claim or 1:1 artistic approval is not established by this browser run.
