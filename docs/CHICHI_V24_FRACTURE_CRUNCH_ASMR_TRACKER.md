# V24 / V24.1: Squish materials and sound

Working branch: `codex/v24-material-rebuild`. This table records implementation and evidence separately. A successful unit test does not establish a visual or audible reference match.

| Area | Status | Evidence / remaining work |
| --- | --- | --- |
| Butter soft core compression | IN PROGRESS | Constitutive profile now permits wider, deeper time dependent compression. In the four paw browser bench at 4.9 s, mean contact depth reached 0.696 m and maximum visible vertex displacement 0.808 m; the final appearance remains under reference review. |
| Butter shell attachment | IMPLEMENTED | Rind vertex positions and normals follow the current deformed core each solver revision; focused test checks the actual mesh buffers. |
| Localized shell damage | IMPLEMENTED | Damage comes from the physical cage and contact proximity, with 24 candidate crown cells and a cap of 8 detached patches. |
| Real crack opening | IMPLEMENTED | Original rind triangles are removed from the indexed render geometry, exposing a separate soft core. Final shape quality remains under visual review. |
| Fragment separation and settling | IN PROGRESS | Small sections are built from the exact removed triangles and remain attached to the moving core with limited seam separation. Inspect under repeated native contacts for visible artifacts. |
| Butter cat support | VERIFIED | The post tuning four paw browser bench retained all four native paw contacts at 4.9 s with zero support error and no solver faults. |
| Crunchy filler | IN PROGRESS | Deferred from the V24.1 Butter release. An experimental 432 bead pass is saved separately at commit `47f52bf4` on `codex/v24-crunchy-draft`; the release keeps the previous 288 bead implementation. |
| Jelly volume and wobble | IN PROGRESS | Deferred from the V24.1 Butter release. The prior working solver remains; a more aggressive experimental wave failed native contact QA and was reverted. |
| Butter ASMR | IMPLEMENTED | Distinct procedural press, microcrack, shell snap, core and release cues; physical fracture event triggers the main crack. Subjective audio quality requires listening. |
| Butter ASMR audio bus and controls | IMPLEMENTED | Separate WebAudio gain bus with Warehouse Butter volume slider and developer audition buttons. Other material audio remains on its original path. |
| Browser audio verification | VERIFIED | Chromium trusted gesture unlocked WebAudio; press, microcrack, snap, core and release each scheduled a voice on the Butter ASMR bus, zero dropped. `warehouse-audio-result.json` in the V24.1 audio QA capture. This proves the playback graph, not a subjective listening grade. |
| Screenshot/reference comparison | IN PROGRESS | Butter V24.1 screenshot exposed rigid shell and oversized fragments; geometry was revised, fresh screenshot pending. |
| Performance | IN PROGRESS | Bounded fracture cells, one Crunchy instanced draw, sleeping filler. Browser and device FPS must be remeasured. |
| Publication | NOT STARTED | Release only after regression, visual and audio audit; verify Pages workflow and deployed bytes. |

The latest user reference shows a rounded Butter body with a broad soft basin and local shell tears, a dense granular Crunchy interior, and a glossy Jelly wave. The previous browser renders had a rigid Butter cap and large polygonal pieces; those are the specific rejected comparison frames.
