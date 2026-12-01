# CHICHI V23.1 — reference comparison (working checkpoint)

The six-column image supplied in the conversation is the visual target. Its
original JPG bytes are not mounted in this workspace, so a pixel-aligned
reference/game/debug panel cannot yet be made. The comparisons below use the
visible reference and unedited browser screenshots from the real Warehouse
scene's opt-in `?review=1&squishTest=1` diagnostic bench. They are **not** an
acceptance claim. The bench uses the original cat factory, the same toy meshes
and contact code as play, fixed 60 Hz steps and an 83.385 N standing load.
`front`, `side`, `top`, `close`, `full` and `debug` are fixed developer cameras;
the ordinary player camera is unchanged.

The cycle is implement → run → capture → compare → diagnose → improve → retest.
The final six-material static run is `/workspace/qa/v23-final-six-native`;
selected unedited images, complete 78-frame measurements, curves and exact QA
source patch are in [`qa/2026-11-30/v23-six-material-native`](qa/2026-11-30/v23-six-material-native/).
Its source files match checkpoint `209cf79`; the browser harness started while
documentation and generated manifests were still dirty, so `qa-build.json` and
`source-HEAD.patch` preserve that exact overlay. All depths below are game metres.

| Material | Contact depth at 2 s → 10 s | Release shape | Cage integrity | Current visual verdict |
| --- | ---: | ---: | ---: | --- |
| Jelly | 0.533 → 0.533 m | <0.001 m displacement at 2 s | 0.756 minimum tet ratio | Visible flattening; oscillation under a real impact and reference scale still need visual proof |
| Memory Foam | 0.474 → 0.702 m | 0.433 m displacement at 2 s; 0.103 m at 10 s | 0.590 minimum tet ratio | Separate paw dents now visible on close release; still much simpler than the reference |
| Slime | 0.263 → 0.691 m | 0.511 m displacement at 2 s | 0.719 minimum tet ratio | Sinking is visible; pull strands and merge must be compared during an exit action |
| Butter | 0.132 → 0.418 m | 0.424 m displacement at 2 s; 0.394 m at 10 s | 0.827 minimum tet ratio | Small permanent fold and top cracks; stronger pressure/fracture pass still needed |
| Cloud | 0.496 → 0.883 m | 0.195 m displacement at 2 s | 0.422 minimum tet ratio | Broad compression is measurable; plush surface still looks simpler than reference |
| Crunchy | 0.167 → 0.319 m | shell 0.085 m and filler 0.145 m displacement at 2 s | 0.787 minimum tet ratio | Colored beads are now visible; movement/refill still needs strong impact review |

The separate real-browser action sequence uses the same toy and native rig,
with four material-specific states in each row. Its [24 unedited action frames](qa/2026-11-30/v23-six-material-native/bench-states-result.json)
are developer-bench interactions, **not** proof that every player pose/action
looks the same. Visual inspection found a large silhouette change on Jelly
during bounce, three Slime strands that remain too subtle in front view,
Butter cracking from 0 to full damage with 24 pooled fragments, a deep Foam
body impression, broad Cloud compression and visibly colored Crunchy fill.
The action code snapshot is also `209cf79` with the same QA bundle SHA256
`ac619adffc1cefe5aac6482e4da74a96ae97fca60637cebbe161cc3704d25401`.
Jelly impact-wave polish was then compared separately with the exact same
camera and time in [`qa/2026-11-30/v23-jelly-impact-wave`](qa/2026-11-30/v23-jelly-impact-wave/).
Its first bounded version changed 4.48% of RGB pixels by >12 levels in the
toy crop at first compression and 5.79% during wobble, with all four physical
contacts retained. A stronger trial lost the four physical contacts on first
landing and was **rejected**; its failed frame and measurements are archived.
These percentages compare two actual game captures, not similarity to the JPG.

## Jelly

- **REFERENCE APPEARANCE:** translucent pink cat with a large elastic pocket and outward waves under pressure; prompt rebound with wobble.
- **CURRENT GAME APPEARANCE:** front and top screenshots show the head becoming shorter under four actual paws. The new impulse-only surface ring changes the crown at landing and wobble; it remains subtler than the broad reference ripple.
- **DIFFERENCES:** the ring is still relatively small at full toy scale, and the isolated bench lacks the reference's rich scene lighting and scale cues.
- **PHYSICS DIAGNOSIS:** coarse seven-node cage spacing suppressed load at the surface; expanding vertical pressure reach and calibrated load radius produced 0.533 m actual depth. A static load cannot prove the transient wave.
- **CHANGES MADE:** physical paw vertical reach, 0.9 m cage contact radius, 25 N/m effective stiffness and 45% compression cap; static load rises over the first 0.12 s so the first frame cannot collapse through the native toes. A bounded impulse ring now updates the same rendered and picked mesh only when physics time advances. The stronger .095 m per-contact trial was rejected after it broke landing support.
- **MEASURED RESULT:** static 0.533 m at both 2 and 10 s; 0.602 m maximum mesh displacement; 0.974 rendered volume ratio; zero solver faults. In the final action pass: four solver contacts at first compression, 16 one-shot impacts across the scripted bounce, min tetrahedron ratio 0.493 at first compression and zero solver faults. The ring has no effect on the rest frame; at the two action frames it changes 4.48% and 5.79% of the same camera's toy crop by >12 RGB levels.
- **SCREENSHOT EVIDENCE:** [rest](qa/2026-11-30/v23-six-material-native/jelly-rest-front.png), [pressure](qa/2026-11-30/v23-six-material-native/jelly-pressure-front.png), [hold](qa/2026-11-30/v23-six-material-native/jelly-hold-front.png), [release](qa/2026-11-30/v23-six-material-native/jelly-release-front.png), [top](qa/2026-11-30/v23-six-material-native/jelly-hold-top.png), [debug](qa/2026-11-30/v23-six-material-native/jelly-hold-debug.png), [bounce action](qa/2026-11-30/v23-six-material-native/jelly-action-2.png) before the wave revision.
- **STATUS:** implemented, native browser comparison and contact regression checked; reference match not accepted.
- **NEXT IMPROVEMENT:** inspect the ripple during player-controlled second landing and improve its readability while retaining four real contacts. [Final bounce frame](qa/2026-11-30/v23-jelly-impact-wave/jelly-action-2.png), [rejected stronger frame](qa/2026-11-30/v23-jelly-impact-wave/rejected-strong-landing.png).

## Memory Foam

- **REFERENCE APPEARANCE:** soft pale body with deep, individual paw depressions that remain after the cat moves away and slowly flatten.
- **CURRENT GAME APPEARANCE:** the front view shows a broad dent; the close release view now shows several separated residual paw dips on the actual cat-shaped head.
- **DIFFERENCES:** individual print shape is still soft and the scene lacks the reference's plush scale and material detail.
- **PHYSICS DIAGNOSIS:** the volume cage merged four nearby paws; the previous fine imprint was subtracted only when deeper than the cage, hiding it beneath the broad dent.
- **CHANGES MADE:** enabled a bounded 49×49 imprint field on cat-shaped Foam, calibrated physical paw load and applied the fine imprint to the actual rendered/picked surface.
- **MEASURED RESULT:** 0.702 m contact depth at 10 s, 0.433 m residual surface displacement at 2 s and 0.103 m at 10 s. A separate physical 21 N paw test leaves 0.237 m of picked depression 2 s after release, including >0.08 m beyond the cage.
- **SCREENSHOT EVIDENCE:** [rest](qa/2026-11-30/v23-six-material-native/foam-rest-front.png), [pressure](qa/2026-11-30/v23-six-material-native/foam-pressure-front.png), [hold](qa/2026-11-30/v23-six-material-native/foam-hold-front.png), [release](qa/2026-11-30/v23-six-material-native/foam-release-front.png), [top](qa/2026-11-30/v23-six-material-native/foam-hold-top.png), [debug](qa/2026-11-30/v23-six-material-native/foam-hold-debug.png), [body impression](qa/2026-11-30/v23-six-material-native/foam-action-2.png). An earlier close release image remains at `/workspace/qa/v23-final-foam-crunchy-shaded/temporal-foam-release-2s-close.png`; it is not final-source proof.
- **STATUS:** revised, unit tested and static browser recapture complete; reference match not accepted.
- **NEXT IMPROVEMENT:** compare second impact and multi-paw overlap, then strengthen visible print edges without breaking true picked-surface contact.

## Slime

- **REFERENCE APPEARANCE:** sticky, glossy mass with deep immersion, stretched threads on withdrawal and gradual merging.
- **CURRENT GAME APPEARANCE:** the head sinks visibly under sustained native paws. In the front-facing withdrawal capture, three physical strands form a small fan beneath the lifted paw, then disappear after release.
- **DIFFERENCES:** the reference's broad stretchy sheet is still much more prominent. The native paw browser view now shows a small local fan; it does not yet look like the reference's full-body, translucent slime pull.
- **PHYSICS DIAGNOSIS:** static contact measures viscosity and creep, while filaments require an actual withdrawal path.
- **CHANGES MADE:** widened the physical contact to 0.8 m for the soft profile; preserved separate soft, gooey and ultra material laws. Increased the same three XPBD strand radii from 0.06 to 0.12 m, retaining volume-preserving thinning. Moved only the developer bench grip to the front-facing skin for valid fixed-camera inspection. The original skinned paw now follows a longer, measured withdrawal against a tuned adhesion threshold; the three existing filament roots spread 0.30 m across the current rendered surface. A fourth transparent film was tested and rejected because it added two draws while changing almost no pixels.
- **MEASURED RESULT:** 0.691 m contact depth at 10 s; 0.916 m maximum mesh displacement; 0.511 m residual displacement at 2 s, 0.207 m at 10 s; zero faults.
- **SCREENSHOT EVIDENCE:** [prior thin strands](qa/2026-11-30/v23-slime-strand-visibility/prior-thin-no-film.png), [hand stretch](qa/2026-11-30/v23-slime-strand-visibility/bench-slime-1.png), [native first paw](qa/2026-11-30/v23-slime-native-paw/native-slime-first-paw.png), [native stretch](qa/2026-11-30/v23-slime-native-paw/native-slime-stretched.png), [native tear](qa/2026-11-30/v23-slime-native-paw/native-slime-tear.png), [recovered](qa/2026-11-30/v23-slime-native-paw/native-slime-recovered.png), [rejected film](qa/2026-11-30/v23-slime-strand-visibility/rejected-film-on.png).
- **STATUS:** static, four-state hand-grip and five-phase original-paw browser sequences passed. The original paw attached for 35 frames, pulled strands to 0.427 m, tore and released them; minimum tetrahedral volume stayed positive, zero solver or GL faults, and 128 draw calls matched the narrower root trial. The visible native fan remains small and reference appearance is not accepted. [Exact QA manifest](qa/2026-11-30/v23-slime-native-paw/manifest.json).
- **NEXT IMPROVEMENT:** validate a player-controlled withdrawal and build a broad, translucent deformation that remains physically tied to the toy mesh, then repeat reference and frame-time checks.

## Butter

- **REFERENCE APPEARANCE:** creamy mass folds locally, then shows visible cracks and a partly broken crust after greater pressure.
- **CURRENT GAME APPEARANCE:** the upper surface has a small persistent crease. A later bounded shader pass makes the fracture web more legible at the same front camera under pressure; the reference's large broken crust remains unmatched.
- **DIFFERENCES:** visual damage under a strong jump has not been captured and the current standing result is subtler than the reference's broken pieces.
- **PHYSICS DIAGNOSIS:** pressure creates local plastic strain; crack and shell exposure are driven by cage damage, but the static pose is a mild load case.
- **CHANGES MADE:** 0.9 m physical load radius and shared cage pressure reach; retained strain-driven shell fractures. The latest shader pass widens and darkens only damage-driven crack lines. It does not change fracture thresholds, fragments, draw calls or contact physics.
- **MEASURED RESULT:** 0.418 m contact depth at 10 s; 0.394 m permanent mesh displacement at 10 s after release; 0.827 minimum tetrahedron ratio.
- **SCREENSHOT EVIDENCE:** [rest](qa/2026-11-30/v23-six-material-native/butter-rest-front.png), [pressure](qa/2026-11-30/v23-six-material-native/butter-pressure-front.png), [hold](qa/2026-11-30/v23-six-material-native/butter-hold-front.png), [release](qa/2026-11-30/v23-six-material-native/butter-release-front.png), [top](qa/2026-11-30/v23-six-material-native/butter-hold-top.png), [debug](qa/2026-11-30/v23-six-material-native/butter-hold-debug.png), [prior action](qa/2026-11-30/v23-six-material-native/butter-action-2.png), [updated action](qa/2026-11-30/v23-butter-crack-visibility/bench-butter-2.png), [updated fracture](qa/2026-11-30/v23-butter-crack-visibility/bench-butter-3.png).
- **STATUS:** static/plastic response and four action frames passed in the release-worktree browser; zero page, HTTP or WebGL errors. The latest targeted material tests pass 10/10. At the identical camera the crown crop changed 5.976% of pixels by >12 RGB levels and the background crop changed 0%. The first isolated worktree lacked two generated model files and returned 404s; the built-worktree rerun resolved this. [Clean source, four frames and result manifest](qa/2026-11-30/v23-butter-crack-visibility/manifest.json). Strong fracture reference match remains pending.
- **NEXT IMPROVEMENT:** capture and inspect a real impact at fixed front/close/top cameras, then increase readable damage only where strain warrants it.

## Cloud

- **REFERENCE APPEARANCE:** plush mass sinks broadly and softly with a wide cavity, then rises gradually without jelly-like bounce.
- **CURRENT GAME APPEARANCE:** the cat is lowered with the top surface by almost 0.9 m, but the head silhouette and surface still look more like smooth foam than fluffy cloud.
- **DIFFERENCES:** fiber volume and a distinct wide cavity remain visually weaker than the reference.
- **PHYSICS DIAGNOSIS:** the cage compresses deeply; the existing fleece shader gives fine texture but little macro silhouette breakup.
- **CHANGES MADE:** 0.9 m physical contact radius and vertical pressure reach. A bounded scallop now shapes the lower Cloud body and its groom source together, leaving the face and paw crown smooth. This changes no shared cat geometry or draw-call count. A first, unmasked version hid an eye in the browser and was rejected.
- **MEASURED RESULT:** 0.883 m contact depth at 10 s; 1.114 m maximum mesh displacement; 0.892 rendered volume ratio; zero faults.
- **SCREENSHOT EVIDENCE:** [prior rest](qa/2026-11-30/v23-cloud-silhouette/prior-rest-front.png), [new rest](qa/2026-11-30/v23-cloud-silhouette/temporal-cloud-load-0s-front.png), [new hold](qa/2026-11-30/v23-cloud-silhouette/temporal-cloud-load-10s-front.png), [new release](qa/2026-11-30/v23-cloud-silhouette/temporal-cloud-release-2s-front.png), [wide compression](qa/2026-11-30/v23-cloud-silhouette/bench-cloud-2.png), [rejected eye occlusion](qa/2026-11-30/v23-cloud-silhouette/rejected-face-occlusion-front.png).
- **STATUS:** static and four-state action browser checks passed; the original-rig measurements remained unchanged. The lower contour changes only 0.96–1.10% of the toy crop above a 12-level RGB threshold. This is a small visual gain, and reference appearance is not accepted.
- **NEXT IMPROVEMENT:** increase the visible fluffy volume without covering the face, then validate actual player sit/lie poses at the fixed full-body camera.

## Crunchy

- **REFERENCE APPEARANCE:** visible colorful filler beads move away from each paw; shell compresses, then beads and silhouette refill gradually.
- **CURRENT GAME APPEARANCE:** the new browser frame shows larger colored beads through the shell and a visible compressed crown. The released frame shows a partly restored silhouette.
- **DIFFERENCES:** bead motion still reads as sparse clusters rather than a full bed of filler, and a held image cannot prove satisfying live refill.
- **PHYSICS DIAGNOSIS:** twelve simulated filler clusters with 96 instanced beads existed, but bead scale/color contrast and 1.6/s recovery hid the material-specific motion.
- **CHANGES MADE:** 1.15 m cage load radius, greater load compliance, 0.55/s recovery, larger colored physical bead instances and a clearer shell. The existing 96 beads were enlarged again from 0.085+offset m to 0.13+offset m; 12 physical clusters and one instanced draw remain.
- **MEASURED RESULT:** 0.319 m contact depth, 0.421 m mesh displacement, 0.787 minimum tet ratio at 10 s. Filler moves as much as 0.911 m at 2 s, 0.807 m at 10 s and remains 0.145 m from rest 2 s after release.
- **SCREENSHOT EVIDENCE:** [prior bead state](qa/2026-11-30/v23-crunchy-bead-visibility/prior-action-1.png), [new pressure](qa/2026-11-30/v23-crunchy-bead-visibility/bench-crunchy-1.png), [bead shift](qa/2026-11-30/v23-crunchy-bead-visibility/bench-crunchy-2.png), [refill](qa/2026-11-30/v23-crunchy-bead-visibility/bench-crunchy-3.png), [prior top](qa/2026-11-30/v23-six-material-native/crunchy-hold-top.png).
- **STATUS:** four action states passed in the original-cat browser bench; min tetrahedral ratio 0.866 at bead shift, zero solver faults. At an identical camera and frame, 19.806% of the bead crop changed by >12 RGB levels, with 0% background crop change. The render used 142 calls and 4,669,177 triangles at pressure. Groups remain too sparse for the reference, and material parity is not accepted. [Exact QA manifest](qa/2026-11-30/v23-crunchy-bead-visibility/manifest.json).
- **NEXT IMPROVEMENT:** inspect a native high impact and improve the readable filler response without raising the per-frame cost excessively.

## Release gate

All six pass the 10-second standing native-contact, mesh-stability and browser
GL checks, but the current protocol does **not** cover player-controlled sit,
lie, second impact, multi-cat browser contact or final performance. Its
scripted Jelly bounce and Butter press do not substitute for those flows.
The reference JPG is not available as bytes for a true three-column panel.
V23.1 remains a working update. Publication of this checkpoint does not constitute final visual acceptance; the missing player poses and device performance comparison remain open.

## Performance and world scope

The per-material **solver-only** time in seven sampled loaded SwiftShader
browser frames had medians of 1.2 ms Jelly, 1.5 ms Foam, 1.3 ms Slime and
1.2 ms Butter, Cloud and Crunchy; Foam had one 9.8 ms sample. These are not
complete frame times. The captured Warehouse scene still reported about
4.6–4.7 million rendered triangles in the test camera, and browser PNG readback
took seconds in software WebGL. The latest supplied player report was 13.67
average FPS and 3.16 FPS at the 1% low in a 21.867 s Warehouse window, before
this local checkpoint. There is no new same-device FPS comparison, so a
performance improvement is **unverified**. No SPA, Mall, lagoon, saved data,
cat mesh or normal player camera files were changed in this checkpoint.
