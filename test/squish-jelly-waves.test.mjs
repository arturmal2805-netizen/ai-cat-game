import test from "node:test";
import assert from "node:assert/strict";
import { JellyImpactWaves } from "../public/squish-jelly-waves.js";
import { createSquishToy } from "../public/squish-model.js";

test("one real impulse creates a bounded travelling Jelly ring that decays and resets", () => {
  const waves = new JellyImpactWaves();
  const contact = {
    physicalLoad: true,
    point: [0, 3, 0],
    dynamic: { impactEvents: 1, impactImpulse: 14 },
  };
  const solver = { time: 0, contacts: new Map([["paw", contact]]) };
  assert(waves.sync(solver));
  assert.equal(waves.events.length, 1);
  assert(waves.sync(solver));
  assert.equal(waves.events.length, 1, "same landing cannot double-excite");
  solver.time = 0.35;
  assert(Math.abs(waves.sample(0.9, 0, solver.time)) > 0.005);
  assert.equal(waves.sample(3, 0, solver.time), 0, "distant skin stays still");
  solver.time = 2.5;
  assert.equal(waves.sync(solver), false);
  assert.equal(waves.sample(0.9, 0, solver.time), 0);
  waves.reset();
  assert.equal(waves.events.length, 0);
});

test("Jelly ring deforms the actual picked mesh after an impact, without changing cage rest data", () => {
  const toy = createSquishToy({ material: "jelly", shape: "cat" });
  const { solver, meshes, sources, jellyWaves, update } = toy.userData;
  const restCage = solver.rest.slice();
  solver.setContact("native:paw", {
    kind: "paw", point: [0, 3.1, 0], normal: [0, 1, 0],
    radius: 0.9, force: 21, physicalLoad: true,
    effectiveMass: 2.125, contactArea: 0.035,
    impactVelocity: 4, impactId: "one-landing",
  });
  for (let i = 0; i < 24; i++) {
    solver.step(1 / 60);
    update(1 / 60);
  }
  assert.equal(solver.impactEvents, 1);
  assert(jellyWaves.active);
  const base = sources[0];
  const positions = meshes[0].geometry.attributes.position.array;
  const sample = new Float64Array(3);
  let maxLocalWave = 0;
  for (let j = 0; j < base.length; j += 3) {
    if (base[j + 1] < solver.size[1] * 0.7) continue;
    solver.sample(base[j], base[j + 1], base[j + 2], sample);
    maxLocalWave = Math.max(maxLocalWave, Math.abs(positions[j + 1] - sample[1]));
  }
  assert(maxLocalWave > 0.01, `actual rendered skin carries ${maxLocalWave} m wave`);
  assert(positions.every(Number.isFinite));
  assert.deepEqual(solver.rest, restCage);
  const uploadedVersion = meshes[0].geometry.attributes.position.version;
  update(0);
  update(0);
  assert.equal(meshes[0].geometry.attributes.position.version, uploadedVersion,
    "paused render frames must not re-upload an unchanged impact wave");
  toy.userData.reset();
  assert.equal(jellyWaves.active, false);
  assert.deepEqual(positions, base);
  toy.userData.dispose();
});
