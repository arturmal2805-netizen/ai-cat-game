# CHICHI V23: squish physics and Warehouse frame time

## Reference and scope

The supplied six-column V22 image is the target for Jelly, Memory Foam, Slime, Butter, Cloud and Crunchy at rest, under load and after release. V23 changes existing squishes only; Warehouse, SPA, Mall, lagoon, save data, cat rig, camera, jump and teleport positions remain fixed.

| Material | Reference under Chichi | Reference after release | Current validation |
| --- | --- | --- | --- |
| Jelly | Large local elastic pocket and a visible ring | Fast rebound with oscillation | Source/test only; real capture pending |
| Memory Foam | Paw or body-shaped deep compression | Persistent imprint, slow flattening | Source/test only; real capture pending |
| Slime | Paws and body sink into fluid with surrounding rim | Drawn strands merge back into the pool | Source/test only; real capture pending |
| Butter | Folded, squeezed surface with local shell damage | Fold and cracks remain partly visible | Source/test only; real capture pending |
| Cloud | Broad plush depression with little bounce | Wide depression slowly lifts | Source/test only; real capture pending |
| Crunchy | Displaced bead fill and compressible surface | Gradual refill and surface recovery | Source/test only; real capture pending |

V23.1 requires repeating real-game captures and comparison after every substantive physics edit. None of the six rows is accepted on code measurements alone.

## Diagnosis from the two uploaded reports

The two new JSON reports are byte-identical, so they count as one observation, not two independent samples. Its 21.867-second Warehouse window reports 13.67 FPS, 3.16 FPS at the 1% low, 23.7 ms median CPU, 84.4 ms p95 CPU, and 19.99 ms median GPU. The 874 measured calls accumulated 21.38 s in `frame.residency`, 12.51 s in `frame.warehouseContacts`, and 6.80 s in `frame.warehouseTravel`. This is not an isolated graphics-card limit. The visible geometry working set reached about 654 MB against a 192 MB soft GPU residency target, while the sampled window recorded no geometry evictions or refaults. Repeated attempts to collect an unchanged active working set therefore consumed CPU without reducing that working set. These phase totals overlap real frame timing and must not be added to derive FPS.

## Existing physics confirmed in source and tests

- Three.js 0.186.1 renders the toys. `SquishSoftBody` uses a 3D XPBD cage, local contacts, impact impulse, material creep, strain and positive-volume constraints.
- Native cat paws transfer continuous load through `squish-cat-contacts.js`; the visible toy vertices and contact raycasts use the same updated mesh. An 8.5 kg cat's static load is 83.385 N in the native QA harness.
- Material profiles are specialized: Jelly elastically recovers, Foam retains a delayed imprint, Slime flows and forms filaments, Butter plastically folds and cracks, Cloud has wide slow compression, Crunchy has 12 physical filler clusters and 96 instanced beads. They share the cage solver but do not rely on a uniform scale animation.
- The baseline 42 N / 4 m body test measured 10-second dents of 0.393 m Jelly, 0.681 m Foam, 0.833 m Slime, 0.556 m Butter, 1.042 m Cloud and **0.158 m Crunchy**. Crunchy's roughly 4% compression was too hard to read at Warehouse camera distance.

## Implemented in this pass

1. Residency scans only the cold prefix of the last-use ordered records. After repeated sweeps that retire nothing, an unchanged above-budget scene is revisited at 500 ms intervals; new uploads wake the sweep immediately. A controlled 5,000-geometry no-victim benchmark took 18.74 ms before and 3.90 ms after for 100 sweeps. This is a synthetic CPU comparison, not a claimed live FPS gain.
2. Walking/inspecting Warehouse visitors no longer raycast a squish surface until the jump, knead, stand or exit phase needs it. Native visitor, jump, support and paw tests pass.
3. Crunchy now yields about 0.299 m after 10 s under the same 42 N load, while remaining firmer than Jelly. Its cage stayed finite and positive in the measured run. All six materials are now included in the sustained-load regression.

## Verification and remaining visual work

The geometry-residency suite passed 15/15. The six-material, contact, deformation and filler tests passed 25/25. Warehouse native navigation, manual jump, choreography and adhesive contact tests passed 27/27. A controlled headless material sequence and a repeat FPS report on the published build are still needed to claim 1:1 reference appearance or a live FPS improvement. Keep this tracker open until those are measured; the current state is a working V23 pass, not final visual parity.
