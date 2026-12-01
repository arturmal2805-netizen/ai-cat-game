import test from "node:test";
import assert from "node:assert/strict";
import { createSquishToy } from "../public/squish-model.js";

test("Cloud keeps a bounded fleece silhouette on the original deforming and picked body", () => {
  const toy = createSquishToy({ material: "cloud", shape: "cat" });
  const { solver, meshes, sources, update } = toy.userData;
  const size = solver.size;
  const positions = sources[0];
  let maxRestLobe = 0;
  for (let j = 0; j < positions.length; j += 3) {
    const radial = Math.hypot(
      positions[j] / (size[0] * 0.49),
      (positions[j + 1] - size[1] * 0.38) / (size[1] * 0.37),
      positions[j + 2] / (size[2] * 0.49),
    );
    maxRestLobe = Math.max(maxRestLobe, Math.abs(radial - 1));
  }
  assert(maxRestLobe > 0.04 && maxRestLobe < 0.15,
    `bounded visible fleece lobes: ${maxRestLobe}`);
  const rest = toy.userData.surface(0, 0);
  solver.setContact("cat", {
    kind: "paw", point: [0, rest, 0], normal: [0, 1, 0],
    force: 83.385, radius: 0.9, physicalLoad: true,
    contactArea: 0.14, effectiveMass: 8.5,
  });
  for (let i = 0; i < 120; i++) {
    solver.step(1 / 60);
    update(1 / 60);
  }
  assert(rest - toy.userData.surface(0, 0) > 0.1);
  assert(meshes[0].geometry.attributes.position.array.every(Number.isFinite));
  assert(solver.diagnostics().minTetRatio > 0);
  toy.userData.dispose();
});
