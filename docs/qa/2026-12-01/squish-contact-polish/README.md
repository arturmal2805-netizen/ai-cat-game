# Squish contact and appearance review — 2026-12-01

User feedback: repeated Chichi jumps could pass through the rendered toys;
Jelly did not lift with the paws; Butter, Crunchy and Giant looked weak.
The user reference images are present in the conversation but their source
bytes are unavailable here. This is a semantic comparison of actual game
screenshots, not a pixel matching claim.

## What changed

- Manual jumps retain the current moving toy as support when its rebounding
  surface rises past the previous toe position. Three repeated jumps on real
  Jelly, Butter, Crunchy and Giant CPU contact surfaces pass the Node test.
- The original skinned Chichi front toes can pull a small patch of Jelly during
  controlled walking, then release it. The effect modifies the same rendered
  and picked Jelly mesh. Native-rig contact test: 72 grip frames out of 140,
  maximum extension 0.12 m, two simultaneous grips, no solver faults.
- Butter now has larger, warmer rind plates and visible fragments. Compare
  [pressure](bench-butter-2.png) and [fracture](bench-butter-3.png) with the
  preceding v23 screenshots in `docs/qa/2026-11-30/v23-butter-crack-visibility`.
  The user reference's deep chunky break remains more dramatic.
- Crunchy now shows 288 colored beads under 18 physical filler clusters in one
  instanced draw. Compare [shift](bench-crunchy-2.png) with the preceding
  96-bead v23 capture in `docs/qa/2026-11-30/v23-crunchy-bead-visibility`.
  The current clusters still do not fill the full reference volume.
- Giant's ears are smaller and its face details larger; a separate live Giant
  browser capture follows this bench archive.

The eight archived Butter and Crunchy images are real Chromium frames at four
fixed action phases per material. The bench completed with no page or HTTP
errors. All eight solver states had positive tetrahedral volume and zero
faults; the minimum ratio was 0.686 (Butter fracture) and 0.866 (Crunchy
shift). [Manifest](manifest.json) records bundle SHA and file hashes.

This software browser does not prove the player's device FPS or full visual
parity with the references. Memory Foam was not modified.
