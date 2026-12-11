# Butter V24.7 — local review, not release ready

Base release: `6e8edb89972e454c3ecf026309d908be4d783aca`.
Working branch: `codex/butter-v247-wax-shell`.
The unchanged baseline is backed up remotely at
`codex/backup-v246-6e8edb89`.

The `screenshots/` folder contains 12 unedited Chromium frames of the
Warehouse developer bench from intact through 10 seconds of real four-paw
load and release, plus top, side and close views. Matching JSON files include
actual physics measurements. `qa-build.json` records the Node 22 bundle hash,
and `source-HEAD.patch` records the exact tested source overlay. The player's
reference remains the visual target. The current candidate still needs
artistic work: the wax plates and central bowl do not yet read like it.

## What changed

- The existing solver still transfers load through Chichi's four real paws to
  one deforming Butter core. At most two nearby wax patches per planted paw
  can fracture; the former broad gate broke nearly the whole crown.
- The same rendered body mesh now anchors each released shell vertex. This
  avoids the mismatch between the physical cage and the visible body's extra
  local deformation. Narrow actual cuts expose the core beneath the lifted
  shell while preserving the surrounding rind.
- Broad decorative dark lines and deep artificial furrows were reduced.
- Each measured shell release may emit its own Butter crack cue, with the
  existing fixed four-voice sound limit. A native browser gesture checks the
  real WebAudio playback path; headphones and the player's speakers are not
  measured by the test harness.
- The reference's twelfth stage now reports release rather than a final
  loaded pose. The developer Butter inspector reports core sink, plastic
  strain, fracture coverage, fragment lift, audio events and physics time.

## Reproduce

Use Node 22, installed dependencies, Chromium and Playwright:

```bash
CHICHI_PLAYWRIGHT_MODULE=/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright \
CHICHI_CHROMIUM=/usr/bin/chromium CHICHI_SQUISH_AUDIT=1 \
CHICHI_SQUISH_STAGE=bench CHICHI_SQUISH_TEMPORAL=1 \
CHICHI_SQUISH_TWELVE_STAGE=1 CHICHI_SQUISH_MATERIALS=butter \
CHICHI_SQUISH_CAMERA_SET=top,side,close CHICHI_PROFILE_QUERY=squishTest=1 \
CHICHI_DESKTOP=1 CHICHI_REVIEW_DIR=/tmp/chichi-v247-narrow-tears \
node scripts/check-aquarium.cjs
```

This is a work-in-progress implementation and local review. It has not been
published to the game. The supplied infographic is a target image, not an
actual game frame. Native screenshots use Chromium software rendering;
physical Mac/phone FPS and perceived ASMR quality remain unverified.
