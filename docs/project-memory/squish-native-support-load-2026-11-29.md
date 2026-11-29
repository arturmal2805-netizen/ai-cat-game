# Native support load transfer — WIP, 29 November 2026

Based on published main `2828973a15de1c17dbcfb4376a822038a51b345b`.
Scope: `squish-cat-contacts.js`, new `squish-support-load.js`, focused tests.
Parent owns visual work, native PC/phone verification, full CI and publication.

The former equal planted-paw split now follows the current native pose's
estimated projected center of mass. The same approved geometry and bones are
read, never edited. Cached uniform volume centroids of native Body/Face and
TailCoat plus shoulder/ankle positions form a bounded anatomical estimate:
64% torso, 25% head, 10% limbs, 1% tail. These are documented gameplay mass
fractions, not calibrated tissue density. Total mass remains exactly the
existing 8.5 kg; neither breathing nor pose changes manufacture mass. Duplicate
chest, fur, eyes and accessories are excluded. Centroid caches use weak keys,
geometry attribute identity/version and index identity/version. After initial
sampling there are no per-frame vertex scans or load-module allocations.

At most four actual planted toe markers enter a bounded (15 active subsets)
nonnegative minimum squared-share solve. Shares sum to one; their resultant
meets projected COM inside the current paw support hull. Outside that hull the
nearest feasible point is used. Torque balance outside the hull, or transverse
to a two-paw line, is physically impossible with vertical compressive support;
this patch does not invent negative forces, extra contacts or a balancing body
animation. Coincident/near-collinear supports and zero/one support are bounded.
Existing current-triangle queries, 8-cat collection cap, solver contact cap,
native paw IDs, anatomy, static 83.385 N weight and one-shot landing event rules
remain. Landing effective masses follow the same shares, preserving total
`J = m*v*(1+e)`. Tangential grip displacement remains; pressure position follows
the actual current toe rather than its initial grip coordinate.

Unequal dents exposed the old slope correction's assumption that native leg
local Y equals world Y. Correction now intersects the current triangle plane
along the actual native leg axis, retaining its original 0.14 m bound; final
diagnostics resample the corrected toe's actual surface. Original geometric
slope assertion (<0.06 m) and rig restoration assertions remain unchanged.

Tests: new four/three/two/one/zero support cases, nonnegative outside-hull
projection, coincident/near-degenerate geometry, rigid yaw/translation and paw
permutation, actual native body lean and geometry preservation, actual contact
torque resultant, conserved 83.385 N/effective mass, lifted native paw/airborne
release and one-shot landing impulse. Existing paws, choreography, temporal,
contact, manual and dynamic-material tests are included in the targeted run.
The temporal weight assertion now permits 1e-10 N floating-point accumulation
error: unequal native shares produced 83.38499999999999 vs 83.385 N. Its actual
geometry, creep, contact count, release and native anatomy checks are retained.

Initial broader run caught the slope correction defect above and a test fixture
that cumulatively translated native torso X across frames; both corrected and
rerun. Final Node22 combined run passed all 30 tests in the seven files above;
the subsequently extended support suite passed all six, including geometry-cache
read avoidance and attribute-revision refresh (31 distinct passing cases).
A deterministic 2,000-layout numerical probe (1–4 supports, feasible convex
COMs at native deep-water world coordinates) had zero failures and maximum
resultant-position error 9.375e-13 m. `git diff --check` passed. Logs are local
`/tmp/squish-native-support-load-tests.log` and
`/tmp/squish-native-support-load-extra-tests.log`.
No GPU/build/heavy QA performed here. This implements pose-derived load
transfer, not full calibrated body-fluid wrapping, body-contact mass partition,
dynamic falling/tipping, slope friction/traction, reference visual parity or
physical-device performance. Those remain open in the canonical trackers.
