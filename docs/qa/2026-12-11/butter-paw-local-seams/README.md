# Butter paw-local seams — WIP review, 11 December 2026

This is a code checkpoint, **not a released or visually approved Butter**.
Production main remains `6e8edb89972e454c3ecf026309d908be4d783aca`.

## Specific regression fixed

The prior V24.7 candidate detached at most two patches per planted paw, but
fed global cage strain into the crack shader and rind furrows for **all 14**
potential sectors. One cat standing on Butter could therefore draw a ring of
apparent fractures beyond its paw contacts. The patch now gives shader stress,
noise and physical furrows only to sectors selected by actual planted paws.
Prior broken seams persist when the cat moves away. The actual fracture
selection, core collision, four paw supports and release remain the same.

The [new top frame](screenshots/temporal-butter-load-10s-top.png) shows the
unselected crown sectors clean. Compare the [previous top
frame](../../2026-12-10/butter-v247-wax-shell/screenshots/temporal-butter-load-10s-top.png):
it has false radial marks around most of the crown. At one second of native
load, 7 local sectors had visible seam stress and no detached patch; at ten
seconds, exactly the same 8 sectors were cracked and detached. No other 6
potential sectors acquired visible cracks.

## Verification

- Node 22 focused physics/audio tests: 19 passed, 0 failed.
- Node 22 production build: passed; `public/dist/app.js` SHA-256 starts
  `a1914a45f01d1f29` and the index query was refreshed by the build.
- Native Chromium four-paw temporal load/release: `SQUISH_V22_TEMPORAL_NATIVE_PASS`.
  Ten-second frame: stage 11, 8 opened patches, 175 real rind triangles cut,
  all four paw support errors at or below floating-point epsilon. See matching
  JSON for each frame, the build manifest and the source patch here.

## Visual limitation

The local crack placement is a visible improvement, but the detached wax
pieces are still too thin and the central bowl too harsh for the player's
12-stage reference. Wider generated slabs and source-triangle fragments were
tested in Chromium and rejected: they read as flat tiles, floating plates or
sharp shards. The next pass needs a better rounded shell/cream topology and
must retain this contact-local seam gate. Do not merge or publish this branch
as a completed visual upgrade.
