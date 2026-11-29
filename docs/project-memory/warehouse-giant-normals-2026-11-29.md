# Giant normal continuity candidate — 29 November 2026

Parent PassA `cc2659e5145cbee6e67521d78a973a42da78a5dd` showed a remaining
giant shading gap in the actual `interior-close-giant.png`. Read-only CPU
diagnosis confirmed two independent defects before any loaded deformation:

- `update(0)` replaced original analytic sphere/tube normals with triangle
  averages split at duplicated UV vertices. Coincident-position normals were
  continuous before update, then jumped up to12.49° on belly,13.10° on head,
  14.78° on paws and36.16° on tail. Head normals deviated up to6.55° from the
  original analytic normals despite zero solver displacement.
- Nonindexed ear extrusion bevels were already flat-shaded in original geometry:
  coincident vertices had differences up to68.82° before and after update.

The candidate changes only Giant body's and ears' normal handling. A fused
`sampleWithNormal` reads the same eight cage corners once, emits exactly the
existing sampled position and transports the cached source normal through the
same Jacobian/cofactor inverse transpose used by `CAGE_GLSL`. At identity
Jacobian, original normal bytes remain exact. No additional per-frame vertex
scan, allocations, mesh, pass, material, texture, normal matrix or GPU upload is
introduced. Existing arrays/attributes stay owned and stable. Normal uploads
still occur only on a solver revision. Existing foam relief normals, cloud GPU
path and every other material profile are unchanged.

Ear smoothing is construction-only, angle weighted at coincident corners and
limited to40° between original normals. Larger authored creases remain separate;
planar normals retain exact bytes. Positions, indices, silhouette, triangles and
actual collision remain unchanged. This improves shading on existing rounded
bevels; it does not increase silhouette tessellation or merge separate body
primitives. Real ear/contact shadows may still account for broader bands in the
image; a normal fix alone is not proof that every visible band is resolved.

Node22 scoped14 tests PASS:4 new giant-normal tests,2 existing giant tests,
4 optics tests and4 LOD tests. These cover fixed giant position/index SHA256,
rest/update/reset normals, UV continuity, stable attributes/arrays, no idle
normal uploads, affine inverse transpose, finite-difference deformed tangent
orthogonality and existing CPU GPU-parity reference, clamped cage derivatives,
physical loaded positions/positive tetrahedra, actual same collision surface,
crease preservation and exactly-once resource disposal. No GPU/build was run;
native shader/visual acceptance remains with the parent single-GPU run.

A local sequential CPU-only diagnostic compared80 warmed actual geometry-update
samples for the same deformed giant before/after: old median2.687ms/p953.545ms;
new median1.920ms/p952.772ms. This limited Node benchmark supports bounded work,
not browser/hardware FPS or a guaranteed general performance improvement.

Parent's subsequent Jelly alpha tuning (.24 density/.18 minimum alpha) is outside
this commit and must be preserved during integration.
