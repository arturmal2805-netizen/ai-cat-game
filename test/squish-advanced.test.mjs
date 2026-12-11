import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createSquishToy } from "../public/squish-model.js";
import { SquishSoftBody } from "../public/squish-soft-body.js";
import { SlimeFilament } from "../public/squish-slime.js";
const tick = (toy, n) => {
  for (let i = 0; i < n; i++) {
    toy.userData.solver.step(1 / 60);
    toy.userData.update(1 / 60);
  }
};
test("Butter's continuous core combines nearby native paw loads without inventing extra weight", () => {
  const solver = new SquishSoftBody({ material: "butter" });
  for (const [i, x, z] of [[0, -0.24, -0.24], [1, 0.24, -0.24],
    [2, -0.24, 0.24], [3, 0.24, 0.24]])
    solver.setContact(`cat:paw:${i}`, {
      kind: "paw", point: [x, 2.2, z], force: 20,
      physicalLoad: true, contactArea: 0.035, effectiveMass: 2.04,
    });
  solver.step(1 / 60);
  const state = solver.diagnostics();
  assert.equal(state.staticLoad, 80);
  assert.equal(state.dynamicContacts.length, 4);
  assert(state.dynamicContacts.every(c => c.effectiveCoreForce > 35 && c.effectiveCoreForce < 50),
    "overlapping paw stress is combined in the shared Butter core");
  assert(state.dynamicContacts.every(c => c.force === 20),
    "each original paw keeps its measured support load");
});
test("actual butter rind accumulates local cracks and sheds bounded physical fragments above a separate core", () => {
  const toy = createSquishToy({ material: "butter" }),
    s = toy.userData.solver;
  assert(toy.children.some((m) => m.name.includes("exposed core")));
  s.setContact("paw", {
    point: [0, 2.6, 1.9],
    displacement: [0, -0.1, -0.3],
    radius: 0.95,
    force: 35,
  });
  tick(toy, 60);
  const coreMesh = toy.userData.meshes[0],
    shellMesh = toy.userData.meshes.find(m => m.name.includes("Butter rind")),
    corePosition = coreMesh.geometry.attributes.position.array,
    shellPosition = shellMesh.geometry.attributes.position.array,
    coreNormal = coreMesh.geometry.attributes.normal.array;
  for (const vertex of [110, 240, 520]) {
    const k = vertex * 3;
    for (let axis = 0; axis < 3; axis++)
      assert(Math.abs(shellPosition[k + axis] - corePosition[k + axis] -
        coreNormal[k + axis] * 0.08) < 1e-5,
        "rind follows the currently compressed core instead of its rest pose");
  }
  assert.equal(toy.userData.butter.diagnostics.detached, 0);
  assert.equal(toy.userData.butter.diagnostics.removedTriangles, 0);
  s.setContact("paw", {
    point: [0, 2.6, 1.9], displacement: [0, -0.1, -0.65],
    radius: 0.95, force: 80,
  });
  tick(toy, 60);
  assert(toy.userData.butter.diagnostics.crackedVertices > 0,
    "stronger real contact propagates damage before the final heavy load");
  let furrowVertices = 0;
  for (let k = 0; k < shellPosition.length; k += 3) {
    if (toy.userData.sources[0][k + 1] <= 1.8) continue;
    const offset = (shellPosition[k] - corePosition[k]) * coreNormal[k] +
      (shellPosition[k + 1] - corePosition[k + 1]) * coreNormal[k + 1] +
      (shellPosition[k + 2] - corePosition[k + 2]) * coreNormal[k + 2];
    if (offset < 0.065) furrowVertices++;
  }
  assert(furrowVertices > 0,
    "measured contact carves actual rind geometry before petals detach");
  s.setContact("paw", {
    // The outer rim is outside the cat's pawprint. Fragments should release
    // only when the contact moves onto the loaded central crown.
    point: [0, 2.6, 0.6],
    displacement: [0, -0.2, -1],
    radius: 0.95,
    force: 160,
  });
  tick(toy, 180);
  assert(toy.userData.butter.diagnostics.detached > 0);
  assert(toy.userData.butter.diagnostics.visiblyCrackedCellIds.length <= 2,
    "one planted paw cannot paint fracture seams around the whole crown");
  assert.equal(toy.userData.butter.diagnostics.fractureCells, 14,
    "Butter has small fracture regions around the whole contact crown");
  assert(toy.userData.butter.diagnostics.patchTriangleCounts.every(n => n > 0),
    "every potential petal owns cuttable triangles in the real rind");
  const angles = toy.userData.butter.diagnostics.patchAngles;
  assert.equal(new Set(angles.map(a => a.toFixed(3))).size, angles.length,
    "fracture regions have distinct positions");
  assert(toy.userData.butter.diagnostics.removedTriangles > 0,
    "fracture cuts real rind triangles and exposes the separate soft core");
  assert(toy.userData.butter.diagnostics.patchLengthRatios.every(r => r < 0.22),
    "opened Butter pieces stay small relative to the original body");
  assert(toy.userData.butter.diagnostics.patchLiftRatios.every(r => r < 0.08),
    "opened Butter edges stay low instead of becoming rigid spikes");
  const rind = toy.userData.meshes.find(m => m.name.includes("Butter rind"));
  assert(rind.geometry.index.array.some((value, i, a) =>
    i % 3 === 0 && value === a[i + 1] && value === a[i + 2]));
  const pieces = toy.children.filter((m) => m.name.startsWith("Butter opened shell plate"));
  assert(pieces.length > 0 && pieces.length <= 12,
    "detached plates are bounded geometry driven by the cut rind");
  assert(pieces.every(m => m.geometry.attributes.position.count > 18),
    "each detached plate has a thick surface that follows the soft core");
  s.release("paw");
  tick(toy, 240);
  assert.equal(toy.userData.butter.diagnostics.activeFragments, 0);
  assert(pieces.every(m => m.position.toArray().every(Number.isFinite)));
  assert(pieces.every(m => m.parent === toy), "broken rind persists after settling");
  toy.userData.reset();
  assert.equal(toy.userData.butter.diagnostics.detached, 0);
  assert.equal(toy.userData.butter.diagnostics.removedTriangles, 0);
  const core = toy.userData.meshes[0].geometry.attributes.position.array,
    original = toy.userData.sources[0];
  assert.deepEqual(
    core,
    original,
    "reset updates the actual renderer even though the solver now sleeps",
  );
  toy.userData.dispose();
});
test("XPBD filament sags under gravity, thins by volume and pins both physical endpoints", () => {
  const f = new SlimeFilament(),
    a = new T.Vector3(),
    b = new T.Vector3(0.4, 0.5, 0);
  f.reset(a, b);
  const initialVolume = f.radius ** 2 * f.restLength;
  for (let i = 0; i < 120; i++) {
    b.x = 0.4 + (i / 120) * 1.4;
    f.step(1 / 60, a, b);
  }
  assert(f.radius < 0.09);
  assert(Math.abs(f.radius ** 2 * a.distanceTo(b) - initialVolume) < 1e-7);
  assert(f.position[13] < 0.25, "middle sags below the straight segment");
  assert.deepEqual(Array.from(f.position.slice(0, 3)), a.toArray());
  assert.deepEqual(Array.from(f.position.slice(-3)), b.toArray());
  assert(f.position.every(Number.isFinite));
});
test("real slime grip produces pooled strands and tears instead of permanently adhering", () => {
  const toy = createSquishToy({ material: "slime" }),
    s = toy.userData.solver;
  s.setContact("hand", {
    kind: "stretch",
    point: [0, 2.8, 1],
    displacement: [0.6, 0.5, 0.3],
    force: 90,
  });
  tick(toy, 20);
  assert(toy.userData.filaments.diagnostics.active > 0);
  s.setContact("hand", {
    kind: "stretch",
    point: [0, 2.8, 1],
    displacement: [3.4, 0, 0],
    force: 90,
  });
  tick(toy, 40);
  assert(s.contacts.get("hand").torn);
  assert(toy.userData.filaments.diagnostics.tears > 0);
  assert.equal(s.diagnostics().faults, 0);
  s.release("hand");
  tick(toy, 120);
  assert.equal(toy.userData.filaments.diagnostics.active, 0);
  toy.userData.dispose();
});
test("two actual implicit slime surfaces coalesce and separate with approximately conserved occupied volume", () => {
  const toy = createSquishToy({ material: "slime" }),
    m = toy.userData.coalescence;
  assert.equal(m.diagnostics.components, 2);
  m.merge();
  tick(toy, 240);
  const merged = m.diagnostics;
  assert.equal(merged.phase, "merged");
  assert.equal(merged.components, 1);
  assert(Math.abs(merged.volumeProxyRatio - 1) < 0.1);
  assert(merged.vertices > 0);
  m.split();
  tick(toy, 240);
  assert.equal(m.diagnostics.components, 2);
  assert(Math.abs(m.diagnostics.volumeProxyRatio - 1) < 0.1);
  toy.userData.dispose();
});

test("actual filament triangles have outward winding and continuous radial frames", () => {
  const toy = createSquishToy({ material: "slime" }),
    s = toy.userData.solver;
  s.setContact("grip", {
    kind: "stretch",
    point: [0, 2.8, 1],
    displacement: [0.7, 0.5, 0.3],
    force: 90,
  });
  tick(toy, 20);
  const mesh = toy.children.find((m) => m.name === "Slime physical filament 0"),
    g = mesh.geometry,
    p = g.attributes.position,
    n = g.attributes.normal,
    index = g.index.array,
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    normal = new T.Vector3();
  let good = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(p, index[i]);
    b.fromBufferAttribute(p, index[i + 1]).sub(a);
    c.fromBufferAttribute(p, index[i + 2]).sub(a);
    normal.fromBufferAttribute(n, index[i]);
    if (b.cross(c).dot(normal) > 0) good++;
  }
  assert(
    (good / index.length) * 3 > 0.9,
    "tube surfaces face outward rather than showing dark inside-out fans",
  );
  toy.userData.dispose();
});
