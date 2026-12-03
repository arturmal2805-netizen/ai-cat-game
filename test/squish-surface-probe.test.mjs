import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createSquishToy } from "../public/squish-model.js";

function raycastHeight(toy, x, z, pad) {
  toy.updateWorldMatrix(true, true);
  const ray = new T.Raycaster(
    new T.Vector3(x, toy.getWorldPosition(new T.Vector3()).y + toy.userData.solver.size[1] + 2, z),
    new T.Vector3(0, -1, 0),
  );
  return ray.intersectObjects(toy.userData.meshes.slice(0, pad ? 1 : 2), false)[0] || null;
}

test("indexed paw surface matches rendered ray triangles before and after physical deformation", () => {
  for (const material of ["jelly", "foam", "slime", "butter", "cloud", "crunchy"]) {
    const toy = createSquishToy({ material });
    toy.position.set(3060, -450, 1240);
    toy.rotation.y = 0.41;
    try {
      for (let stage = 0; stage < 3; stage++) {
        if (stage === 1) {
          toy.userData.solver.setContact("paw", {
            point: [-0.4, material === "foam" ? 1.2 : 3.2, 0],
            displacement: [0, -0.45, 0], radius: 0.7, force: 42,
          });
          for (let i = 0; i < 12; i++) {
            toy.userData.solver.step(1 / 60);
            toy.userData.update(1 / 60);
          }
        }
        if (stage === 2) toy.position.x += 0.37;
        for (let i = 0; i < 90; i++) {
          const x = toy.position.x + Math.sin(i * 2.321) * 2.1;
          const z = toy.position.z + Math.cos(i * 1.928) * 1.9;
          // Butter's breakable rind is cosmetic to collision: its core carries
          // the paws even after rind triangles detach.
          const expected = raycastHeight(toy, x, z,
            material === "foam" || material === "butter");
          const actual = toy.userData.surfaceInfo(x, z);
          assert.equal(!!actual, !!expected, `${material} stage ${stage} point ${i}`);
          assert.equal(toy.userData.surface(x, z), actual?.y ?? null);
          if (!expected) continue;
          assert(Math.abs(actual.y - expected.point.y) < 1e-6);
          assert.equal(actual.collider, expected.object.uuid);
          const normal = expected.face.normal.clone()
            .applyMatrix3(new T.Matrix3().getNormalMatrix(expected.object.matrixWorld))
            .normalize();
          assert(actual.normal.distanceTo(normal) < 1e-6);
        }
      }
    } finally {
      toy.userData.dispose();
    }
  }
});
