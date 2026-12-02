# Warehouse sound and Giant browser check — 2026-12-02

The shipped Warehouse sound uses WebAudio after a trusted player gesture. It
includes a quiet two-tone room bed, distinct floor and soft-surface footsteps,
jump and landing cues, entry and submarine cues, plus the existing measured
material responses. The sound button can mute and resume it. The browser audio
gate records unlocked sound, active ambience, successful mute/resume, and zero
page or HTTP errors in `warehouse-audio-result.json`. This verifies audio
plumbing, not perceived loudness on the player's speakers.

The live native Chichi browser route walked from the Warehouse floor, jumped
onto Giant, and completed two more jumps. `manual-repeated-jumps.json` records
the additional jumps: apex clearances 3.42 m and 3.52 m; minimum clearances
-0.016 m; four paw contacts after each landing. The small negative clearance
is within sampled skin/actor timing and far less than the earlier -0.85 m
penetration. The browser check passed with no page or HTTP errors.

`one-squish-native-paws.png` shows the Giant in context;
`manual-third-soft-landing.png` shows the player-camera view. The player camera
is still too close to Giant at the third landing, and the Giant's appearance
still lacks the rich volume, material and setting of the user's reference.
These are honest visual differences, not a claim of 1:1 parity. They do not
prevent checking the sound or contact fixes in this release.
