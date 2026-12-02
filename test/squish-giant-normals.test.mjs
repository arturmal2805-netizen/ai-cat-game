import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as T from "three";
import { createSquishToy } from "../public/squish-model.js";
import { SquishSoftBody } from "../public/squish-soft-body.js";
import { smoothGiantEarNormals } from "../public/squish-giant.js";
import { cageNormal } from "../public/squish-gpu-cage.js";

test("giant rest/update/reset retains authored smooth UV normals and attribute identities", () => {
  const toy = createSquishToy({ material: "giant" }), u = toy.userData;
  const hash = a => createHash("sha256").update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest("hex");
  assert.deepEqual(u.meshes.slice(0, 2).map((m, i) => [hash(u.sources[i]), m.geometry.index ? hash(m.geometry.index.array) : null]), [
    ["4675472a1b213c319e1c3ee8a80941523b640d2cbf9de0647555ebf8f88c8b32", "9b979be2c1ccc0f39043a886ebf23f5f9a41ed1ffa259941f7921582cd803c80"],
    ["e35ef351a8744cff586e0971d389766acdeffb469f711fa390873fbb373a18f2", null],
  ], "authored giant body and smaller rounded ear positions remain stable");
  const snapshots = u.meshes.slice(0, 2).map(m => ({
    position: m.geometry.attributes.position,
    positionArray: m.geometry.attributes.position.array,
    rest: m.geometry.attributes.position.array.slice(),
    normal: m.geometry.attributes.normal,
    normalArray: m.geometry.attributes.normal.array,
    normals: m.geometry.attributes.normal.array.slice(),
    index: m.geometry.index,
  }));
  try {
    u.update(0);
    for (const [i, snap] of snapshots.entries()) {
      const g = u.meshes[i].geometry;
      assert.equal(g.attributes.position, snap.position);
      assert.equal(g.attributes.position.array, snap.positionArray);
      assert.equal(g.attributes.normal, snap.normal);
      assert.equal(g.attributes.normal.array, snap.normalArray);
      assert.equal(g.index, snap.index);
      assert.deepEqual(g.attributes.position.array, snap.rest);
      assert.deepEqual(g.attributes.normal.array, snap.normals);
    }
    const g = u.meshes[0].geometry, p = g.attributes.position, n = g.attributes.normal;
    const groups = new Map();
    for (const i of new Set(g.index.array)) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e5)).join(",");
      const previous = groups.get(key);
      const normal = new T.Vector3().fromBufferAttribute(n, i);
      if (previous) assert(normal.distanceTo(previous) < 1e-6, "coincident UV seams retain continuous authored normals");
      else groups.set(key, normal);
    }
    const version = n.version;
    u.update(0);
    assert.equal(n.version, version, "idle revisions do not re-upload normals");
    u.reset();
    for (const [i, snap] of snapshots.entries()) assert.deepEqual(u.meshes[i].geometry.attributes.normal.array, snap.normals);
  } finally { u.dispose(); }
});

test("fused cage sampling matches original positions, affine inverse transpose and actual deformed tangents", () => {
  const s = new SquishSoftBody({ size: [5, 4, 4], resolution: [7, 7, 7] });
  const deformation = new T.Matrix4().set(1.08, .15, -.08, .2, -.12, .82, .09, .1, .04, -.13, 1.12, -.15, 0, 0, 0, 1);
  for (let i = 0; i < s.count; i++) {
    const p = new T.Vector3().fromArray(s.original, i * 3).applyMatrix4(deformation);
    s.position.set(p.toArray(), i * 3);
  }
  const normal = new T.Vector3(.3, .8, -.4).normalize();
  const expected = normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(deformation)).normalize();
  const tangent = normal.clone().cross(new T.Vector3(1, 0, 0)).normalize();
  for (const point of [[.137, 2.173, -.269], [-1.117, .319, 1.137], [2.113, 3.119, -1.371]]) {
    const output = s.sampleWithNormal(...point, ...normal.toArray());
    assert.equal(output, s.sampleNormalScratch, "reuses one fixed solver scratch array");
    assert.deepEqual(output.slice(0, 3), s.sample(...point));
    const actualNormal = new T.Vector3().fromArray(output, 3);
    assert(actualNormal.distanceTo(expected) < 1e-12);
    assert(actualNormal.distanceTo(cageNormal(s, point, normal.toArray())) < 1e-9, "matches the existing independent finite-difference GPU parity reference");
    const plus = new T.Vector3(...point).addScaledVector(tangent, 1e-5), minus = new T.Vector3(...point).addScaledVector(tangent, -1e-5);
    const a = s.sample(...plus.toArray(), new Float64Array(3)), b = s.sample(...minus.toArray(), new Float64Array(3));
    const deformedTangent = new T.Vector3().fromArray(a).sub(new T.Vector3().fromArray(b)).normalize();
    assert(Math.abs(actualNormal.dot(deformedTangent)) < 1e-10);
  }
  // Outside a clamped cage axis, only the remaining derivative columns apply.
  const point = [-3.1, 2.173, -.269], output = s.sampleWithNormal(...point, ...normal.toArray());
  assert(new T.Vector3().fromArray(output, 3).distanceTo(cageNormal(s, point, normal.toArray())) < 1e-9);
});

test("loaded giant skin keeps actual collision positions, transported normals and positive volume without reallocating attributes", () => {
  const toy = createSquishToy({ material: "giant" }), u = toy.userData, s = u.solver;
  const caches = u.meshes.slice(0, 2).map(m => ({ geometry: m.geometry, position: m.geometry.attributes.position.array, normal: m.geometry.attributes.normal.array }));
  let geometries = 0, materials = 0;
  const gs = new Set(u.meshes.map(m => m.geometry)), ms = new Set(u.meshes.map(m => m.material));
  for (const g of gs) g.addEventListener("dispose", () => geometries++);
  for (const m of ms) m.addEventListener("dispose", () => materials++);
  try {
    s.setContact("actual-paw", { point: [0, 6, 2], force: 42, physicalLoad: true, radius: 1, displacement: [.1, -.5, 0] });
    for (let i = 0; i < 40; i++) s.step(1 / 60);
    u.update(40 / 60);
    assert(s.diagnostics().minTetRatio >= .08);
    assert.equal(s.diagnostics().faults, 0);
    for (const [n, cache] of caches.entries()) {
      assert.equal(u.meshes[n].geometry, cache.geometry);
      assert.equal(cache.geometry.attributes.position.array, cache.position);
      assert.equal(cache.geometry.attributes.normal.array, cache.normal);
      for (let i = 0; i < cache.position.length; i += 3) {
        const position = s.sample(u.sources[n][i], u.sources[n][i + 1], u.sources[n][i + 2]);
        for (let k = 0; k < 3; k++) assert(Math.abs(cache.position[i + k] - position[k]) < 5e-7);
        const normal = new T.Vector3().fromArray(cache.normal, i);
        assert(Math.abs(normal.length() - 1) < 2e-7);
      }
    }
    const surface = u.surface(0, 2);
    assert(surface > 4 && surface < u.restSurfaceHeight(0, 2) - 1,
      "actual CPU triangles support a paw with visibly deeper Giant compression");
  } finally { u.dispose(); }
  assert.equal(geometries, gs.size);
  assert.equal(materials, ms.size);
});

test("construction-only ear smoothing softens bevels and retains deliberate sharp creases and all vertex bytes", () => {
  for (const [angle, smooth] of [[20, true], [90, false]]) {
    const radians = angle * Math.PI / 180;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, -Math.cos(radians), Math.sin(radians)], 3));
    g.computeVertexNormals();
    const positions = g.attributes.position.array.slice(), normals = g.attributes.normal.array.slice(), attribute = g.attributes.normal;
    smoothGiantEarNormals(g);
    assert.deepEqual(g.attributes.position.array, positions);
    assert.equal(g.index, null);
    assert.equal(g.attributes.normal, attribute);
    const a = new T.Vector3().fromBufferAttribute(attribute, 0), b = new T.Vector3().fromBufferAttribute(attribute, 4);
    if (smooth) { assert(a.distanceTo(b) < 1e-6); assert(a.distanceTo(new T.Vector3().fromArray(normals)) > .1); }
    else assert.deepEqual(g.attributes.normal.array, normals);
    g.dispose();
  }
});
