# Butter: curved paw-local wax plates — WIP

Source: `codex/butter-v248-sculpted-petals` from `b21fe471b58da2c3dadbe830a569ff5f980846ef`.
The QA run used the exact dirty source overlay in `source-HEAD.patch`;
`qa-app.js.gz` contains its actual browser bundle, with hashes in `manifest.json`.
The later Node 22 production build only updated the cache query in
`public/index.html`. No production deployment was performed.

The previous build left each broken patch almost entirely behind the source
rind, so the player saw thin scratches. Broadening only the hole made angular
dark gaps and was rejected. The retained version gives each selected patch a
curved, rounded wax plate, smooths its sample of the physical core, attaches
its outer edge to the rind and exposes a narrower core opening. No new global
fractures were added. The four native paws still stand on the original solver.

The native 10-second screenshot is `temporal-butter-load-10s-close.png`; the
ordinary bench camera is `temporal-butter-load-10s.png`. At 10 seconds, eight
of fourteen paw-local cells had opened, 180 indexed rind triangles had been
removed (162 from the compressed centre), petal spans were 12.7–15.9% of
the Butter diameter and peak lip lift was 0.347 m. There were no WebGL errors
or context loss. Native temporal audit passed. Node 22 focused tests: 19/19;
production build passed. The screenshots are Chromium SwiftShader evidence,
not a Mac FPS measurement.

**Visual finding:** the curled plates read more clearly than the earlier
scratches, but the broad centre is still too pale and uniform, and the wax
does not yet have the irregular cohesive fracture of the user's reference.
This is a checked work branch, not an accepted or published visual result.
