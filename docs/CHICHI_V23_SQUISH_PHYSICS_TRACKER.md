# CHICHI V23: squish physics and Warehouse frame time

## Reference and scope

The supplied six-column V22 image is the target for Jelly, Memory Foam, Slime, Butter, Cloud and Crunchy at rest, under load and after release. V23 changes existing squishes only; Warehouse, SPA, Mall, lagoon, save data, cat rig, camera, jump and teleport positions remain fixed.

| Material | Reference under Chichi | Reference after release | Current validation |
| --- | --- | --- | --- |
| Jelly | Large local elastic pocket and a visible ring | Fast rebound with oscillation | Native browser static load/release captured; impact wave pending |
| Memory Foam | Paw or body-shaped deep compression | Persistent imprint, slow flattening | Native browser paw-relief and recovery captured; reference parity open |
| Slime | Paws and body sink into fluid with surrounding rim | Drawn strands merge back into the pool | Native browser static load/release and original-paw withdrawal captured; visual parity open |
| Butter | Folded, squeezed surface with local shell damage | Fold and cracks remain partly visible | Native browser static load/release captured; strong impact pending |
| Cloud | Broad plush depression with little bounce | Wide depression slowly lifts | Native browser static load/release captured; silhouette polish pending |
| Crunchy | Displaced bead fill and compressible surface | Gradual refill and surface recovery | Native browser bead displacement and refill captured; reference parity open |

V23.1 requires repeating real-game captures and comparison after every substantive physics edit. None of the six rows is accepted on code measurements alone.

## Diagnosis from the two uploaded reports

The two new JSON reports are byte-identical, so they count as one observation, not two independent samples. Its 21.867-second Warehouse window reports 13.67 FPS, 3.16 FPS at the 1% low, 23.7 ms median CPU, 84.4 ms p95 CPU, and 19.99 ms median GPU. The 874 measured calls accumulated 21.38 s in `frame.residency`, 12.51 s in `frame.warehouseContacts`, and 6.80 s in `frame.warehouseTravel`. This is not an isolated graphics-card limit. The visible geometry working set reached about 654 MB against a 192 MB soft GPU residency target, while the sampled window recorded no geometry evictions or refaults. Repeated attempts to collect an unchanged active working set therefore consumed CPU without reducing that working set. These phase totals overlap real frame timing and must not be added to derive FPS.

## Existing physics confirmed in source and tests

- Three.js 0.186.1 renders the toys. `SquishSoftBody` uses a 3D XPBD cage, local contacts, impact impulse, material creep, strain and positive-volume constraints.
- Native cat paws transfer continuous load through `squish-cat-contacts.js`; the visible toy vertices and contact raycasts use the same updated mesh. An 8.5 kg cat's static load is 83.385 N in the native QA harness.
- Material profiles are specialized: Jelly elastically recovers, Foam retains a delayed imprint, Slime flows and forms filaments, Butter plastically folds and cracks, Cloud has wide slow compression, Crunchy has 12 physical filler clusters and 96 instanced beads. They share the cage solver but do not rely on a uniform scale animation.
- The baseline 42 N / 4 m body test measured 10-second dents of 0.393 m Jelly, 0.681 m Foam, 0.833 m Slime, 0.556 m Butter, 1.042 m Cloud and **0.158 m Crunchy**. Crunchy's roughly 4% compression was too hard to read at Warehouse camera distance.

## Implemented in this pass

1. Residency scans only the cold prefix of the last-use ordered records. After repeated sweeps that retire nothing, an unchanged above-budget scene is revisited at 500 ms intervals; new uploads wake the sweep immediately. A controlled 5,000-geometry no-victim benchmark took 18.74 ms before and 3.90 ms after for 100 sweeps. This is a synthetic CPU comparison, not a claimed live FPS gain.
2. Walking/inspecting Warehouse visitors no longer raycast a squish surface until the jump, knead, stand or exit phase needs it. Native visitor, jump, support and paw tests pass.
3. Crunchy now yields about 0.299 m after 10 s under the same 42 N load, while remaining firmer than Jelly. Its cage stayed finite and positive in the measured run. All six materials are now included in the sustained-load regression.
4. Under a real original-rig 83.385 N four-paw load in the browser, contact depths after 10 s were 0.533 m Jelly, 0.524 m Foam, 0.691 m Slime, 0.418 m Butter, 0.883 m Cloud and 0.319 m Crunchy. These are actual rendered-surface contact results, not a guarantee of visual parity. Fixed front/side/top/close/full/debug developer cameras now permit repeated checks without changing the normal camera. The first real screenshots exposed weak fine detail despite nonzero depth.
5. Cat-shaped Memory Foam now has a separate bounded paw-print field on the same rendered and picked mesh. A 21 N paw test leaves a 0.237 m surface depression two seconds after removal, including over 0.08 m finer relief than the cage alone. A six-material native browser recapture measured Foam 0.702 m depth at 10 s and 0.433 m residual after 2 s. Crunchy's colored filler moves up to 0.911 m under load and remains 0.145 m displaced at release+2 s. The images have been inspected; visual parity remains open.
6. A bounded Jelly impact ring has been added to the same CPU-rendered and picked skin. It is triggered only by one-shot physical landing impulses; no wave appears under a static load. The final same-camera browser pass preserved four contacts at first landing and changed 4.48%/5.79% of the toy crop at compression/wobble; a stronger trial lost support and was rejected. Node22 unit/contact tests pass, and unchanged physics times no longer re-upload the mesh. Visual parity remains open.
7. Cloud's lower rest silhouette and groom source now share a bounded scalloped shape. A first version occluded an eye and was rejected. The corrected original-rig browser run preserved 0.883 m hold depth, four paw contacts, positive tetrahedral volumes, zero WebGL errors and the same recovery as before. The four scripted action states passed. The visible change is limited to about 1% of the fixed front toy crop, so this is an incremental checkpoint rather than reference parity. [Cloud QA evidence](qa/2026-11-30/v23-cloud-silhouette/manifest.json).
8. Slime uses the same three physical XPBD strands with a 0.12 m starting radius instead of 0.06 m, still thinning by length and tearing under native paw withdrawal. The developer action now grips the camera-facing skin. In the fixed browser action, 12.43% of the strand crop changed against the old radius, with 155 draws unchanged; all four scripted states passed with positive tetrahedral volumes and zero solver faults. A fourth film was tested and rejected because it cost two draws for negligible visible gain. The original-paw browser result came in step 9; reference parity remains open. [Slime QA evidence](qa/2026-11-30/v23-slime-strand-visibility/manifest.json).
9. The native original-paw browser sequence now captures attachment, withdrawal, tear and recovery. The three existing roots spread 0.30 m across the rendered skin, with no extra draw calls. In the 60 Hz sequence the paw held for 35 frames, pulled to 0.427 m, tore and released all strands. Node22 contact/material/bench regression passed 17/17, minimum tetrahedral volume stayed positive and solver/GL faults were zero. The screenshot still shows a small fan compared with the supplied broad-sheet reference. [Native paw QA evidence](qa/2026-11-30/v23-slime-native-paw/manifest.json).
10. Enlarged the 96 existing Crunchy bead instances without changing cluster count or draw-call topology. An original-cat four-state browser pass had zero solver faults and minimum tetrahedral ratio 0.866 at bead shift. In the same fixed action camera, 19.806% of the bead crop changed above 12 RGB levels while the background crop changed 0%; Node22 material regression passed 6/6. Bead groups are still sparse against the reference. [Crunchy QA evidence](qa/2026-11-30/v23-crunchy-bead-visibility/manifest.json).

## Verification and remaining visual work

The geometry-residency suite passed 15/15. The latest Node22 Slime/native-paw/developer-camera/dynamic-material group passed 17/17; the Cloud/contact/material/camera group passed 18/18; earlier groups passed 21/21 and 38/38; the Jelly impact tests passed 2/2. All six materials passed an actual headless Chromium/Miniflare 10 s standing-load and recovery sequence with original skinned paw contacts, fixed front/top/debug snapshots, positive tetrahedral volumes and no WebGL errors. A separate four-state action sequence passed for six materials, including impact, stretch, fracture and body contact. Its scripted bench does not prove all player-controlled actions. The raw user JPG is not mounted as a workspace file, so a true side-by-side panel is still unavailable. Sit/lie, high/second impact in the player flow, multi-cat browser scenes and repeat FPS on the user's hardware remain necessary. See [the material-by-material comparison](CHICHI_V23_REFERENCE_COMPARISON.md). This is a saved checkpoint, not a V23 release.

## V23.1 Reference Validation

The status codes below are **T** (tested in the native browser bench), **U**
(unit/regression test only), **P** (partially checked), and **O** (open).
Every six-material static frame set and the 24 action frames are in
[`qa/2026-11-30/v23-six-material-native`](qa/2026-11-30/v23-six-material-native/).
None has a pixel-aligned comparison to the original JPG or hardware FPS proof.

| Material / physical model | Contact | Jump / hard press | Standing / long hold | Recovery | Visual screenshot / reference | Stability / performance | Outstanding problem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Jelly, elastic cage + impact transient | T | T, impact 16 in bounce action | T / T | T | T / O | T finite positive tet; device FPS O | Player second landing and stronger visual ring without losing contact |
| Memory Foam, retarded cage + fine paw memory | T | P, body pressure action | T / T | T, 0.433 m at +2 s | T / O | T; device FPS O | Sharper paw print, second impact, multi-cat view |
| Slime, viscous cage + three filament pool | T | T, front stretch/twist and original-paw withdrawal | T / T | T | T / O | T; device FPS O | Native fan is small beside the broad reference sheet; player withdrawal and device FPS remain open |
| Butter, plastic cage + strain crack shell | T | T, 24 pooled fragments at action end | T / T | T, residual fold | T / O | T; device FPS O | Fracture scale and second impact comparison |
| Cloud, broad soft cage + plush shader | T | P, body compression action | T / T | T | T / O | T; device FPS O | Fluffy silhouette, player sit/lie comparison |
| Crunchy, firmer cage + 12 filler clusters | T | P, paw action | T / T | T, filler 0.145 m at +2 s | T / O | T; device FPS O | Denser/readable filler, second impact, player FPS |

| Material | Contact | Strong pressure | Long pressure | Unique effect | Recovery | JPG comparison |
| --- | --- | --- | --- | --- | --- | --- |
| Jelly | T | T | T | P wave browser proof, still subtle | T | O, original bytes unavailable |
| Memory Foam | T | T | T | T delayed fine imprint | T | O, original bytes unavailable |
| Slime | T | T | T | P three thicker strands and original-paw fan in fixed front view | T | O, original bytes unavailable |
| Butter | T | T | T | T strain cracks/pooled fragments | T | O, original bytes unavailable |
| Cloud | T | T | T | P deep compression, weak plush look | T | O, original bytes unavailable |
| Crunchy | T | P | T | T moving filler | T | O, original bytes unavailable |
