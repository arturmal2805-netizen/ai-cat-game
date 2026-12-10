# Butter V24.6 native review

`manifest.json` maps all twelve loaded reference stages to unedited Chromium
game frames and hashes every retained file. `temporal-result.json` records the
four original paw contacts, actual solver steps, geometry state and browser
errors. `qa-app.js.gz`, `qa-build.json`, and the source overlays identify the
exact reviewed bundle. The untracked `node_modules` entry in the QA status was
a temporary symlink to local dependencies; it is absent from the committed
worktree and from the app bundle.

The 10 s top frame shows the central source rind removed to reveal the
deforming gold core. The oblique frame shows the raised shell edges. This is
a functional step toward the supplied twelve-frame reference, not a claim of
matching its rendered art. The current plates are still more polygonal than
the soft wax petals in the reference. SwiftShader screenshots do not measure
the player's Mac FPS or speaker output.

Run with Node 22, installed dependencies, Chromium, and Playwright:

```bash
CHICHI_PLAYWRIGHT_MODULE=/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright \
CHICHI_CHROMIUM=/usr/bin/chromium CHICHI_SQUISH_AUDIT=1 \
CHICHI_SQUISH_STAGE=bench CHICHI_SQUISH_TEMPORAL=1 \
CHICHI_SQUISH_TWELVE_STAGE=1 CHICHI_SQUISH_MATERIALS=butter \
CHICHI_SQUISH_CAMERA_SET=top,side CHICHI_PROFILE_QUERY=squishTest=1 \
CHICHI_DESKTOP=1 CHICHI_REVIEW_DIR=/tmp/chichi-v246-review \
node scripts/check-aquarium.cjs
```
