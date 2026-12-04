# V24 / V24.1: Squish materials and sound

## 2026-12-04 Butter V24.5: twelve measured stages

Butter now has fourteen irregular crown cells and can open up to twelve small
shell regions as the physical cage accumulates damage under Chichi's paws. The
original rind triangles are removed for open regions; a deforming soft core
remains visible and supports the paws. Curved radial seams follow the source
cuts, so cracks appear before a region opens. Each region has a bounded lift
and gradual release response. Audio fracture cues still follow measured damage
and actual geometry opening. Native Chromium captured all twelve classified
states and fixed top and side views. At 10 s of four-paw load, twelve regions
were open, 223 original rind triangles were removed, and the solver reported
zero faults; release also passed. The exact frames, source overlay and build
hashes are in `docs/qa/2026-12-04/butter-v245-twelve-stage/`.

The source FPS report at Butter is from the preceding V24.4 bundle. It shows
21.8 average FPS, 4.81 one-percent low, 26.31 ms median GPU frame and 819
rapid geometry refaults in a 7.6 s capture on the player's Mac M2. This V24.5
work has not established an FPS gain on that device. Visual fidelity is also
still below the concept image; the game frames are the acceptance evidence.

## 2026-12-04 Butter V24.4 eight-stage correction

The user's latest eight-stage reference supersedes the prior wide-plate look.
Butter now cuts eight small precomputed crown regions, at most six under one
load; each patch spans 9.2% of the 5 m body diameter and lifts less than 4%
of it in the native bench. Damage comes from actual cage strain, so 2 s of
four-paw load shows compression and fine cracks without a plate; 4 s has three
opened regions and 6 s has six. Each opening ramps with local damage and
partially settles on release. Cut source triangles expose the existing soft
core; the core continues supporting Chichi. Microcrack audio now requires a
new measured damage increment and a contact, and main fracture audio requires
actual detached geometry. The `ButterV24_4_EightStageTest` captured each of
the eight physically classified states in the real browser and passed native
paw, WebGL and release checks. Exact source, frames and hashes are in
`docs/qa/2026-12-04/butter-v244-eight-stage/`. CI and publication are pending. The screenshot does
not yet match the rich surface detail of the concept image; no 1:1 claim is
made.

## 2026-12-04 Butter wide bowl increment

The new user comparison called out shallow visual compression, narrow flat
cracks, missing soft core and weak shell volume. The latest branch widens the
fracture from eight to six sectors, opens five large rounded plates, gives the
broken edge a distinct buttercream material and exposes the same physically
deforming core. Native load/release and source evidence are in
`docs/qa/2026-12-04/butter-wide-bowl/`. The measured four-paw sink did not
change; the bowl reads deeper because its physical centre is more visible.
The 10 s front/side frames remain visibly less detailed than the concept art.
Release and player visual acceptance are pending.

## 2026-12-03 Butter visual pass

The latest Butter branch opens five broad, thick shell plates from real source
rind cuts, smooths the hole contour, and keeps the original deforming core as
Chichi's paw collider. Native Chromium load/release to 10 s and 24 focused
Node22 tests passed. Exact build, source overlay, frames and metrics are under
`docs/qa/2026-12-03/butter-smooth-cut/`. The screenshot is a working improvement
but still falls short of the user's high-detail reference; art approval is open.

## V24.2 Butter physics checkpoint

The native-only temporal scene exposed the core issue. Four real paws supplied
83.385 N, but the old solver evaluated each ~20 N paw independently and
averaged their deformation targets. The earlier four-state Butter bench also
added a separate authored 125 N `test-pressure`, so it overstated native
compression. That contact is removed. Butter now combines nearby paw stress in
one continuous core while retaining the actual force on every paw. The support
probe samples the deformed core rather than the breakable rind. A developer
`BUTTER PHYSICS INSPECTOR` overlays the untouched surface and displays native
paw force, solver and render displacement, collider, paw error and fractures.

The first full neighboring-paw transfer produced 2.06 m depth at 10 s. A
reduced transfer produced 1.67 m at 10 s with 0.99 m at 4 s and passed the
native temporal gate across load and release; the intermediate stronger
setting failed the 6 s paw-error gate and was discarded. A further outer-rim
fracture pass enlarged the actual removed rind patches and separated them farther at rest. These are original-factory cat contacts,
not a made-up carrier-height animation. The current result remains below the
reference for rich rounded shell tears, so V24 is not fully finished.

Butter sound includes a separate fragment-settle cue triggered when actual
active fragments cease motion. The final Chromium audio audit passed all six
Butter cues on the dedicated ASMR bus with zero dropped voices; this verifies
playback routing, not the subjective quality of the synthesized sound.

Working branch: `codex/v24-material-rebuild`. This table records implementation and evidence separately. A successful unit test does not establish a visual or audible reference match.

| Area | Status | Evidence / remaining work |
| --- | --- | --- |
| Butter soft core compression | IN PROGRESS | Constitutive profile now permits wider, deeper time dependent compression. In the four paw browser bench at 4.9 s, mean contact depth reached 0.696 m and maximum visible vertex displacement 0.808 m; the final appearance remains under reference review. |
| Butter shell attachment | IMPLEMENTED | Rind vertex positions and normals follow the current deformed core each solver revision; focused test checks the actual mesh buffers. |
| Localized shell damage | IMPLEMENTED | Damage comes from the physical cage and contact proximity, with 24 candidate crown cells and a cap of 8 detached patches. |
| Real crack opening | VERIFIED TECHNICALLY | Original rind triangles are removed from the indexed render geometry, exposing a separate soft core. Dynamic wall meshes give the remaining rind physical thickness; the fixed side camera now sees opened perimeter gaps at 10 s. Final shape quality remains below reference. |
| Fragment separation and settling | IN PROGRESS | Small sections are built from the exact removed triangles and remain attached to the moving core with limited seam separation. Inspect under repeated native contacts for visible artifacts. |
| Butter cat support | VERIFIED | The post tuning four paw browser bench retained all four native paw contacts at 4.9 s with zero support error and no solver faults. |
| Crunchy filler | IN PROGRESS | Deferred from the V24.1 Butter release. An experimental 432 bead pass is saved separately at commit `47f52bf4` on `codex/v24-crunchy-draft`; the release keeps the previous 288 bead implementation. |
| Jelly volume and wobble | IN PROGRESS | Deferred from the V24.1 Butter release. The prior working solver remains; a more aggressive experimental wave failed native contact QA and was reverted. |
| Butter ASMR | IMPLEMENTED | Distinct procedural press, microcrack, shell snap, core and release cues; physical fracture event triggers the main crack. Subjective audio quality requires listening. |
| Butter ASMR audio bus and controls | IMPLEMENTED | Separate WebAudio gain bus with Warehouse Butter volume slider and developer audition buttons. Other material audio remains on its original path. |
| Browser audio verification | VERIFIED | Final Chromium audit emitted all six Butter cues (including fragment shift) on the ASMR bus, zero dropped. Source capture: `/tmp/chichi-v242-final-audio/warehouse-audio-result.json`. This proves playback routing, not a subjective listening grade. |
| Screenshot/reference comparison | IN PROGRESS | Final fixed front and side frames in `docs/qa/2026-12-03/v242-butter/` show real cut edges. The shell still lacks the reference's rounded, creamy plate breaks. |
| Performance | IN PROGRESS | Bounded fracture cells, one Crunchy instanced draw, sleeping filler. Browser and device FPS must be remeasured. |
| Publication | PENDING | Local build and focused tests passed. CI shard 1 exposed an outdated Butter collision expectation in `squish-surface-probe.test.mjs`; its updated core-collider assertion passes locally. Re-run CI before merging. |

The latest user reference shows a rounded Butter body with a broad soft basin and local shell tears, a dense granular Crunchy interior, and a glossy Jelly wave. The previous browser renders had a rigid Butter cap and large polygonal pieces; those are the specific rejected comparison frames.
