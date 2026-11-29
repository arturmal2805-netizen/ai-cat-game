# Production manual input and raised-platform support

Actual original Chichi PC and phone viewport runs passed: portal → original submarine → pressure doors → AI interaction → native third-person control → Space/held touch → four-paw Jelly landing → safe Return. Both have zero JS/HTTP faults. PC source50818fa rises4.48695m above the raised platform and has maximum paw/triangle error.000769m. Phone source462b33b includes the final exact-height AI exit flight and has maximum paw error.000552m.

[Desktop manifest](desktop/manifest.json) · [Phone manifest](phone/manifest.json) · [Phone landing](phone/manual-soft-surface-landing.png). Every original captured PNG/JSON, exact snapshotted modules, gzip QA bundle, source overlay, runner log and hashes are retained. Original geometry and native actors are used; the keyboard audit chooses actual camera-relative S+D toward the real toy, without moving the actor or camera to force a pass.

The navigation fix reuses the20 existing low sector caps, with bounded actual triangle queries and no additional draw calls. Exit landing height is cached before the unchanged9.81-gravity arc, preventing the measured three clipping frames and upward snap. Integrated16 and25 regression cases pass in the included logs. High furniture behavior remains unchanged.

Earlier desktop audit attempts are not final passes: one incorrectly required a mobile pad on desktop, another assumed S faced the toy despite the actual authored exit yaw. Their complete captured PNG/JSON, exact modules/bundles/overlays and failed logs are preserved under [rejected-attempts](rejected-attempts/), with explicit rejection reasons. This evidence establishes native input/support, not photoreal reference parity, physical-device FPS or full V19–V22 acceptance.
