# Warehouse Jelly optics candidate — 29 November 2026

Based on published main `2828973a15de1c17dbcfb4376a822038a51b345b`.
Scoped candidate for parent reference-polish integration; not a published or
artistically approved result. No GPU/build is run by this agent: the parent owns
the single native GPU and actual matched-camera PC/phone/reference validation.

The published transparent Jelly shell wrote depth, hiding its actual merged
internal bubble geometry. The candidate retains the original single FrontSide
surface pass, disables only Jelly colour depth writes, and orders original
inclusions → ears → body. The body and thin ears use separate optical path
uniforms (4.41m / .64m at original size). Bounded Beer-Lambert chord absorption
and IOR1.38 Schlick edge opacity replace the nearly opaque plastic-like centre.
The existing PBR/environment supplies specular highlights. This is a convex
optical approximation, not physically traced refraction or screen transmission.

No new mesh/material/texture/render target/shadow pass, no global lighting,
exposure, environment, geometry detail, actor/controller/solver/contact/save or
anchor changes. Non-Jelly material profiles and their shader cache keys remain
unchanged. Existing GPU cage compilation composes with the optical uniform/key.

An actual triangle containment test exposed published inclusion21 crossing the
lower wall: 34 of 2016 inclusion vertices lay outside the mathematical rest
ellipsoid, max normalized radius squared 1.0476159430192171. Parent explicitly
authorized moving only this decorative centre +.10m Y at the original size
(`size[1]/44`), retaining all32 spheres/radii/shapes. Original shell, ears, face
rest vertex buffers and every original index buffer are byte-identical; tests
pin their SHA256 values. No bubble was dropped or hidden.

Node22 verification: original scoped16 tests PASS before the decorative-centre
correction (`squish-jelly-optics`, `squish-lod`, `squish-paws`,
`squish-dynamic-material`). After correction all4 strengthened optics tests
PASS, including every one of2016 actual bubble vertices between actual near/far
body triangles with >.02m ray clearance both at rest and after60 fixed steps of
42N physical contact; positive tetrahedra and unchanged solver/contact identity;
visible body/ear/bubble positions equal cage samples; Three's native transparent
render list in both camera directions; five original mesh/material resources
disposed exactly once; zero screen transmission; composed GPU cage uniforms and
cache key. CPU tests establish geometry/material invariants, not visual quality
or hardware frame rate. Parent must inspect the combined actual rendered result.
