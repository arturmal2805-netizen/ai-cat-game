import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as T from "three";
import { WebGLRenderLists } from "three/src/renderers/webgl/WebGLRenderLists.js";
import { createSquishToy, squishSurfaceMaterial } from "../public/squish-model.js";
import { bindGpuCage } from "../public/squish-gpu-cage.js";

const hash = (array) => createHash("sha256").update(Buffer.from(array.buffer, array.byteOffset, array.byteLength)).digest("hex");
// Actual published 2828973 shell/face geometry. Only decorative bubble21 moves
// +.10m Y; that approved correction has its own complete-buffer checksum.
const published = [
  [6305, 36288, "8c61e344476c1254d335ab719cbf1e7e2e5f1c38ed28dec1a1998b2ab57e3353", "2c147f60fe46317033457725061f37c59bd8dc6c1b8b834b7b185dc4c9ea2c58"],
  [6096, 0, "e70cd0748a5724004c39535b85a21cbc726ffadf98259c716c8f3af4e2bc01d3", null],
  [593, 2808, "5bdca3d94d3b52a319b8603381cbd5cb43d073aca142054dc2aa3d25f43a6ae0", "c5e527c0737b845e530b03d348ff2073a16f2e4d29071015fc4683447ec68dba"],
  [378, 1440, "28997bdd1c498bfd0c21dec4bb62c5147ad68762e9914b807e29fe306f571375", "fb8bfc3a6b4a5b8fbb8d1c390d447d219ab715f047b9c458872026abb4a0e32d"],
  [2016, 7680, "7d6b579f38aaaf66cebcd861f34ad77b6722fa0c566253196408698007a6122c", "a8102cd38c56c4a8321e19650d60cfb3ccd3cdeba05078cc7d7018ee0906b3d8"],
];

test("Jelly optics preserve published shell/face vertices and every index; existing resources dispose once", () => {
  const toy = createSquishToy(), u = toy.userData;
  const geometry = new Set(u.meshes.map(m => m.geometry));
  const materials = new Set(u.meshes.map(m => m.material));
  let disposedGeometry = 0, disposedMaterial = 0;
  try {
    assert.equal(geometry.size, 5);
    assert.equal(materials.size, 5);
    assert.deepEqual(u.meshes.map((m, i) => [m.geometry.attributes.position.count, m.geometry.index?.count || 0, hash(u.sources[i]), m.geometry.index ? hash(m.geometry.index.array) : null]), published);
    for (const g of geometry) g.addEventListener("dispose", () => disposedGeometry++);
    for (const m of materials) {
      assert.equal(m.transmission || 0, 0, "no screen transmission pass");
      assert.equal(m.map, null);
      m.addEventListener("dispose", () => disposedMaterial++);
    }
  } finally { u.dispose(); }
  assert.equal(disposedGeometry, 5);
  assert.equal(disposedMaterial, 5);
});

test("Three's actual transparent list puts contained bubbles before single-pass ears/body from either camera side", () => {
  const toy = createSquishToy(), u = toy.userData;
  const lists = new WebGLRenderLists(), camera = new T.PerspectiveCamera();
  try {
    const [body, ears, , , bubbles] = u.meshes;
    for (const m of [body, ears, bubbles]) {
      assert.equal(m.material.depthWrite, false);
      assert.equal(m.material.depthTest, true);
      assert.equal(m.material.side, T.FrontSide, "no rear/front double-draw");
      assert.equal(m.material.transparent, true);
    }
    for (const side of [-1, 1]) {
      const list = lists.get(toy, 0);
      list.init();
      // Deliberately adverse object-centre depths: ordering must be stable.
      for (const [i, m] of u.meshes.entries()) list.push(m, m.geometry, m.material, 0, side * i, null, camera);
      list.finish(); list.sort();
      assert.equal(list.transmissive.length, 0);
      assert.equal(list.opaque.length, 2, "original face retains opaque depth");
      assert.deepEqual(list.transparent.map(item => item.object), [bubbles, ears, body]);
    }
  } finally { lists.dispose(); u.dispose(); }
});

function assertBubbleBoundsInsideBody(u) {
  const body = u.meshes[0], bubbles = u.meshes[4].geometry.attributes.position;
  const ray = new T.Raycaster(), point = new T.Vector3();
  // Every actual inclusion vertex, measured against actual body triangles.
  for (let i = 0; i < bubbles.count; i++) {
      point.fromBufferAttribute(bubbles, i);
      for (const side of [-1, 1]) {
        ray.set(new T.Vector3(point.x, point.y, side * 10), new T.Vector3(0, 0, -side));
        const hit = ray.intersectObject(body, false)[0];
        assert(hit, "actual body triangle bounds inclusion");
        assert(side * (hit.point.z - point.z) > .02, "bubble stays behind the actual shell with clearance");
      }
  }
}

test("original contact deforms the same shell and all 32 contained inclusions with positive physical volume", () => {
  const toy = createSquishToy(), u = toy.userData, solver = u.solver;
  try {
    toy.updateMatrixWorld(true);
    assertBubbleBoundsInsideBody(u);
    const bubbles = u.meshes[4].geometry.attributes.position;
    let outside = 0, maxRadiusSquared = 0;
    for (let i = 0; i < bubbles.count; i++) {
      const radiusSquared = (bubbles.getX(i) / 2.45) ** 2 + ((bubbles.getY(i) - 1.672) / 1.628) ** 2 + (bubbles.getZ(i) / 2.205) ** 2;
      if (radiusSquared > 1) { outside++; assert.equal(Math.floor(i / 63), 21); }
      maxRadiusSquared = Math.max(maxRadiusSquared, radiusSquared);
    }
    assert.equal(outside, 0);
    assert(maxRadiusSquared < .96, "corrected inclusion clears the rest ellipsoid");
    const contact = { point: [0, 3.3, 0], force: 42, physicalLoad: true, radius: .8, catId: "native", limbId: "paw" };
    solver.setContact("native-paw", contact);
    const contactIdentity = solver.contacts;
    for (let frame = 0; frame < 60; frame++) solver.step(1 / 60);
    u.update(1);
    assert.equal(solver.contacts, contactIdentity);
    assert.equal(solver.diagnostics().contacts, 1);
    assert(solver.diagnostics().minTetRatio >= .08);
    assert.equal(solver.diagnostics().faults, 0);
    assert(solver.diagnostics().maxDeformation > .01);
    for (const n of [0, 1, 4]) {
      const m = u.meshes[n], rest = u.sources[n], a = m.geometry.attributes.position.array;
      for (let i = 0; i < rest.length; i += 3) {
        const actual = solver.sample(rest[i], rest[i + 1], rest[i + 2]);
        for (let k = 0; k < 3; k++) assert(Math.abs(a[i + k] - actual[k]) < 5e-7, "actual visible vertex follows the contact cage");
      }
    }
    assertBubbleBoundsInsideBody(u);
  } finally { u.dispose(); }
});

test("Jelly optical path distinguishes thin ears and composes with existing GPU cage compilation/cache", () => {
  const toy = createSquishToy(), u = toy.userData;
  let binding;
  try {
    const [body, ears] = u.meshes;
    assert.equal(body.material.envMapIntensity, 1.85, "broader softboxes remain legible through the glass shell");
    assert.equal(body.material.userData.squishJellyPath.value, 4.41);
    assert.equal(ears.material.userData.squishJellyPath.value, .64);
    const key = body.material.customProgramCacheKey();
    binding = bindGpuCage(body, u.solver);
    const shader = { vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader, uniforms: {} };
    body.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uSquishJellyPath, body.material.userData.squishJellyPath);
    assert.equal(shader.uniforms.uSquishCage, binding.uniforms.uSquishCage);
    assert.equal(body.material.customProgramCacheKey(), key + "-gpu-cage-v1");
    assert.equal(ears.material.customProgramCacheKey(), key);
    assert(shader.fragmentShader.includes("jellyFresnel"));
    assert(shader.fragmentShader.includes("exp(-.38*jellyThickness)"));
    assert(shader.vertexShader.includes("transformed+=squishD;"));
    for (const type of ["foam", "cloud", "butter", "slime", "crunchy", "mochi", "giant"]) {
      const m = squishSurfaceMaterial(type);
      assert.equal(m.depthWrite, type !== "crunchy",
        "dense Crunchy filler remains visible through the single translucent membrane");
      assert.equal(m.userData.squishJellyPath, undefined);
      assert.notEqual(m.customProgramCacheKey(), key);
      m.dispose();
    }
  } finally { binding?.dispose(); u.dispose(); }
});
