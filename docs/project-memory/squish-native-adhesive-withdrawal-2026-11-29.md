# Native adhesive withdrawal — WIP, 29 November 2026

Delta after COM source `32a4df8e273d089861c4faa38b5200e44548f8de`
(parent integrated COM as `25d5454`). No model/optics files changed. Parent owns
native PC/phone visual verification, full CI and publication. This note covers
the actual nine-step V22 section 20 mechanics; it does not claim fluid wrapping.

## Diagnosis

Original `collect` raised paws during slime actions, but `flush` skipped swings
above 0.04 m and released their constraints. Existing filaments picked generic
`stretch` constraints and attached their end to `point + displacement`; planted
slime paws used a downward pressure displacement. The strand end therefore
could follow a pressure target below the surface rather than a withdrawing paw.
`staticLoad` also summed hand stretching forces together with true static loads.

## Local implementation

The existing final `SlimeStickyPaw` action withdraws one original front paw
following preceding real contact/immersion. A separate bounded tensile stretch
constraint acts on the SAME cage at the last real planted patch. It carries
zero static support share, zero effective mass and zero impact velocity. All
83.385 N and 8.5 kg remain distributed over planted paws by the COM solver.
Pull is bounded by `8 * surfaceAdhesion` N, with local 30 N/m extension stiffness
and 0.15 N*s/m drag; these are gameplay calibration, not measured slime data.
The native paw's rise slows with measured tensile load and existing immersion.

The SAME three existing XPBD tube meshes connect a current rendered root
triangle to the measured original skinned toe in toy-local coordinates. Their
native root span is bounded to paw width, and radius follows constant-volume
thinning. Their final endpoint is synchronized after the original carrier and
planted-paw conformance, including the actual rendered tube ring. Tension or
strain (existing material strand-break threshold) detaches the patch, marks the
existing contact torn, retracts the pooled tubes and triggers a finite native
paw shake. The SAME cage then relaxes under its existing material laws.

Support conformance is predicted only when computing tensile velocity: resetting
the carrier to the centre surface height must not manufacture a false pull or
early tear. Actual tear evaluation uses the final measured paw pose. Ordinary
supporting paws in this action remain `paw`, rather than downward `stretch`
grips; pressure and native strand attachment are therefore separate contacts.
Generic hand stretching retains its existing solver path. A pool slot retracts
before switching owners. A toy permits only one native adhesive attachment,
using its existing three strands. It can acquire only when those slots are
free or already belong to that attachment; an occupied hand pool defers native
adhesion without a phantom force. At the unchanged 16-contact solver cap only
the withdrawing paw's now-lifted physical slot is released before acquiring its
tensile slot. Another planted contact is never evicted, and a failed acquisition
zeros its tensile state. The unchanged 8-actor collection cap remains.
No second pressure field, extra rope pool/draw count,
particles, actor teleport, controller lock, geometry replacement or save state.

`squish-soft-body.js` changes only diagnostics: `staticLoad` sums physical loads;
`adhesiveLoad` reports explicitly tagged native adhesive contacts, excluding
torn contacts and arbitrary pointer stretches. The existing constraint algorithm
is unchanged. The opt-in `squish-diagnostics.js` mirrors this distinction in
`supportForce`/`adhesiveForce` and counts planted physical paws separately from
the lifted adhesive patch. Manual handoff, reduced motion, missing collection and clear
release contacts; the existing pool retracts without blocking the actor.
Filament integration clamps large/invalid deltas and preserves its fixed pool.

## Verification and limits

`test/squish-native-adhesion.test.mjs` uses the approved native cat, measured
skinned toe, original mutable mesh and rotated/translated actual slime. It checks
preceding creep, sustained attachment, real endpoints/root triangles, volume
thinning, actual tear/retract/shake, recovery, positive tetrahedra, no rig/vertex
mutation, constant static mass/weight and no manufactured landing impulse.
Cancellation tests cover manual/reduced/missing frames/large dt and fixed three
meshes. A generic hand grip is explicitly excluded from adhesive/static load.
The saturated 16-contact case uses four actual native cats on deliberately
crowded central skin placements (capacity stress, not a production spacing
claim), conserves every cat's full weight/effective mass during simultaneous
withdrawals, permits only one three-strand native attachment and cleans up all
contacts/strands. An occupied hand-pool test verifies deferred native attachment
has zero phantom tensile force. A source-owner transition test checks retraction
before reassignment to a hand grip.
Original contact, paw, COM, temporal, choreography, advanced, dynamic and manual
regressions are retained. Logs: `/tmp/squish-native-adhesion-tests.log` and final
combined `/tmp/squish-native-adhesion-final-tests.log`.
The final capacity-inclusive run is
`/tmp/squish-native-adhesion-complete-tests.log`: Node22 **42/42 PASS** across
native adhesion, COM support, paws, contact load, temporal scene, dynamic
materials, choreography, manual and advanced physics. `git diff --check` passed.

An early CPU probe exposed false early tearing from mixing pre-conformance and
final endpoints; final native pin/strain evaluation corrects that ordering.
An initial test reused reduced-motion animation without requesting a new native
pose each frame, accumulating temporary leg transforms; the fixture now runs
the actual native animation reset and separately tests reduced cancellation.

Scope is one native paw in the existing final withdrawal action. Earlier
SlimePull/Stretch demonstrations retain their original choreography. It is not
calibrated tissue/fluid physics, full body wrapping, buoyant immersion or an
all-pose adhesive exit solution. No GPU/build/native visual approval here.
