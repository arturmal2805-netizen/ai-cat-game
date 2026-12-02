import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createSquishNavigation } from "../public/squish-navigation.js";
import { createSquishManual } from "../public/squish-manual.js";
import { createSquishToy } from "../public/squish-model.js";
function setup() {
  const interior = new T.Group(),
    toy = createSquishToy();
  toy.position.y = 0.35;
  interior.add(toy);
  interior.userData = { toys: [toy] };
  const actor = { position: new T.Vector3(0, 0, 4.8), yaw: Math.PI },
    nav = createSquishNavigation({
      getInterior: () => interior,
      floor: 0,
      inside: (p) => Math.abs(p.x) < 20 && Math.abs(p.z) < 20,
    }),
    manual = createSquishManual({
      getActor: () => actor,
      getNavigation: () => nav,
      isActive: () => true,
      getRadius: () => 0.3,
      floor: 0,
    });
  return { toy, actor, nav, manual };
}
test("floor walking cannot pass through the body; manual jump lands on actual toy skin", () => {
  const { toy, actor, nav, manual } = setup();
  const blocked = nav.support({ x: 0, y: 0, z: 0 }, 0.3);
  assert(
    blocked === null || blocked.y > 2,
    "not an invisible floor through the toy",
  );
  manual.transport({ forward: 1, side: 0, heading: Math.PI, jump: true });
  let max = 0,
    landed = false;
  for (let i = 0; i < 150; i++) {
    manual.update(1 / 60);
    const f = manual.frame;
    actor.position.copy(f.position);
    max = Math.max(max, f.position.y);
    if (i === 45)
      manual.transport({ forward: 0, side: 0, heading: Math.PI, jump: false });
    if (i > 60 && !manual.airborne && f.squish) {
      landed = true;
      assert(
        Math.abs(
          f.position.y - toy.userData.surface(f.position.x, f.position.z),
        ) < 0.02,
      );
      break;
    }
  }
  assert(max > 3);
  assert(landed, "real jump reaches a supported soft surface");
  toy.userData.dispose();
});
test("stationary Warehouse jump samples its deforming surface once per physics step", () => {
  const { toy, nav, manual } = setup();
  const ground = nav.ground;
  let samples = 0;
  nav.ground = (...args) => {
    samples++;
    return ground(...args);
  };
  manual.transport({ forward: 0, side: 0, heading: 0, jump: true });
  for (let i = 0; i < 12; i++) {
    const before = samples;
    manual.update(1 / 60);
    assert.equal(samples - before, 1, `physics step ${i} repeated an unchanged surface query`);
  }
  assert(manual.airborne);
  toy.userData.dispose();
});
test("three jumps stay on a rebounding squish instead of passing through its moving skin", () => {
  const toy = { userData: { material: "jelly" } };
  let surface = 1;
  const actor = { position: new T.Vector3(0, surface, 0), yaw: 0 };
  const nav = {
    ground: () => ({ y: surface, toy }),
    support: () => ({ y: surface, toy }),
  };
  const manual = createSquishManual({
    getActor: () => actor,
    getNavigation: () => nav,
    isActive: () => true,
    getRadius: () => 0.3,
    floor: 0,
  });
  const still = { forward: 0, side: 0, heading: 0 };
  for (let jump = 0; jump < 3; jump++) {
    manual.transport({ ...still, jump: true });
    let peaked = false, rose = false, landed = false;
    for (let frame = 0; frame < 160; frame++) {
      manual.update(1 / 60);
      const pose = manual.frame;
      actor.position.copy(pose.position);
      if (frame === 0) manual.transport({ ...still, jump: false });
      if (pose.position.y > surface + 2) peaked = true;
      if (peaked && !rose && pose.position.y < surface + 0.35) {
        // The springing jelly rises faster than one collision step. A landing
        // must still recognize the same support that launched the cat.
        surface += 0.7;
        rose = true;
      }
      if (rose && !manual.airborne) {
        landed = true;
        assert(Math.abs(pose.position.y - surface) < 1e-6);
        break;
      }
    }
    assert(peaked && rose && landed, `jump ${jump + 1} landed on moving jelly`);
    surface -= 0.8;
    manual.update(1 / 60);
    actor.position.copy(manual.frame.position);
    assert.equal(manual.airborne, false, "planted paws follow deep compression");
    assert(Math.abs(actor.position.y - surface) < 1e-6);
  }
});
test("a rising Giant surface does not pass through Chichi during ascent", () => {
  const toy = { userData: { material: "giant" } };
  let height = 1;
  const actor = { position: new T.Vector3(0, height, 0), yaw: 0 };
  const nav = { ground: () => ({ y: height, toy }), support: () => ({ y: height, toy }) };
  const manual = createSquishManual({ getActor: () => actor, getNavigation: () => nav,
    isActive: () => true, getRadius: () => 0.3, floor: 0 });
  manual.transport({ forward: 0, side: 0, heading: 0, jump: true });
  manual.update(1 / 60);
  actor.position.copy(manual.frame.position);
  height += 0.8;
  manual.transport({ forward: 0, side: 0, heading: 0, jump: false });
  manual.update(1 / 60);
  assert(manual.airborne);
  assert(manual.frame.position.y >= height, "ascending paws remain above the rebounding skin");
});
test("Chichi can jump from the Warehouse floor onto Giant and load its actual skin", () => {
  const interior = new T.Group(), toy = createSquishToy({ material: "giant" });
  interior.add(toy);
  interior.userData = { toys: [toy] };
  const actor = { position: new T.Vector3(0, 0, 8.5), yaw: Math.PI };
  const nav = createSquishNavigation({ getInterior: () => interior, floor: 0, inside: () => true });
  const manual = createSquishManual({ getActor: () => actor, getNavigation: () => nav,
    isActive: () => true, getRadius: () => 0.6, floor: 0 });
  try {
    manual.transport({ forward: 1, side: 0, heading: Math.PI, jump: true });
    let peak = 0, landed = false;
    for (let i = 0; i < 180; i++) {
      if (i === 55) manual.transport({ forward: 0, side: 0, heading: Math.PI, jump: false });
      manual.update(1 / 60);
      const pose = manual.frame;
      actor.position.copy(pose.position);
      peak = Math.max(peak, actor.position.y);
      if (i > 55 && !manual.airborne && pose.squish?.toy === toy) {
        landed = true;
        assert(Math.abs(actor.position.y - toy.userData.surface(actor.position.x, actor.position.z)) < 0.03);
        break;
      }
    }
    assert(peak > 6, "jump clears Giant's side");
    assert(landed, "Chichi settles on Giant rather than falling through it");
  } finally { toy.userData.dispose(); }
});
test("repeated jumps land on the actual deforming Jelly, Butter, Crunchy and Giant meshes", () => {
  for (const material of ["jelly", "butter", "crunchy", "giant"]) {
    const interior = new T.Group(), toy = createSquishToy({ material });
    interior.add(toy);
    interior.userData = { toys: [toy] };
    const actor = { position: new T.Vector3(0, toy.userData.surface(0, 0), 0), yaw: 0 };
    const nav = createSquishNavigation({ getInterior: () => interior, floor: 0, inside: () => true });
    const manual = createSquishManual({
      getActor: () => actor, getNavigation: () => nav, isActive: () => true,
      getRadius: () => 0.3, floor: 0,
    });
    const input = { forward: 0, side: 0, heading: 0 };
    try {
      for (let jump = 0; jump < 3; jump++) {
        manual.transport({ ...input, jump: true });
        let peak = actor.position.y, landed = false;
        for (let frame = 0; frame < 160; frame++) {
          manual.update(1 / 60);
          const pose = manual.frame;
          actor.position.copy(pose.position);
          if (frame === 0) manual.transport({ ...input, jump: false });
          peak = Math.max(peak, pose.position.y);
          const s = toy.userData.solver;
          if (!manual.airborne) {
            s.setContact("cat", {
              point: [0, toy.userData.restSurfaceHeight(0, 0), 0],
              physicalLoad: true, force: 8.5 * 9.81, effectiveMass: 8.5,
              radius: s.dynamicProfile.contactRadius,
            });
          } else s.release("cat");
          s.step(1 / 60);
          toy.userData.update(1 / 60);
          if (frame > 20 && !manual.airborne) {
            landed = true;
            assert(pose.squish?.toy === toy, `${material} jump ${jump + 1} missed its soft surface`);
            const actualGround = nav.ground(actor.position, 0.3).y;
            const gap = actor.position.y - actualGround;
            assert(gap > -0.08 && gap < (material === "giant" ? 0.55 : 0.3),
              `${material} jump ${jump + 1}: actor ${actor.position.y}, surface ${actualGround}`);
            break;
          }
        }
        assert(peak > toy.userData.surface(0, 0) + 1, `${material} jumped`);
        assert(landed, `${material} jump ${jump + 1} landed`);
      }
      assert.equal(toy.userData.solver.diagnostics().faults, 0, material);
    } finally { toy.userData.dispose(); }
  }
});
test("raw jump height avoids edge samples while collision support still checks edges", () => {
  const interior = new T.Group();
  const toy = new T.Group();
  let samples = 0;
  toy.userData = { solver: { size: [4, 2, 4] }, surface: () => { samples++; return 1; } };
  interior.add(toy);
  interior.userData = { toys: [toy] };
  const nav = createSquishNavigation({ getInterior: () => interior, floor: 0, inside: () => true });
  const point = { x: 0, y: 1, z: 0 };
  assert.equal(nav.ground(point, .3).y, 1);
  assert.equal(samples, 1);
  assert.equal(nav.support(point, .3).y, 1);
  assert.equal(samples, 6);
});
test("manual release while airborne keeps ownership until a gravity-based landing on a clear floor", () => {
  const { toy, actor, manual } = setup();
  manual.transport({ forward: 1, side: 0, heading: Math.PI, jump: true });
  let released = false;
  for (let i = 0; i < 600; i++) {
    manual.update(1 / 60);
    const f = manual.frame;
    actor.position.copy(f.position);
    if (i === 40) {
      assert(manual.airborne);
      assert.equal(manual.requestRelease(), false);
    }
    if (manual.safeToRelease) {
      released = true;
      assert(Math.abs(f.position.y) < 0.1);
      assert.equal(f.squish, null);
      break;
    }
  }
  assert(released);
  toy.userData.dispose();
});

test("manual camera cannot cut through the actual soft skin", () => {
  const { toy, nav } = setup();
  assert.equal(
    nav.cameraClear(new T.Vector3(0, 2, 5), new T.Vector3(0, 2, -5)),
    false,
  );
  assert.equal(
    nav.cameraClear(new T.Vector3(0, 8, 5), new T.Vector3(0, 8, -5)),
    true,
  );
  toy.userData.dispose();
});

test("actual deep-water Warehouse floor is walkable when no toy is underneath", () => {
  const floor = -450.308,
    interior = new T.Group();
  interior.position.set(3060, floor + 0.36, 1240);
  interior.userData = { toys: [] };
  const nav = createSquishNavigation({
      getInterior: () => interior,
      floor,
      inside: () => true,
    }),
    p = { x: 3040, y: floor, z: 1258 };
  assert.equal(
    nav.support(p, 0.6).y,
    floor,
    "do not compare a negative world height with an invented zero-height obstacle",
  );
  const toy = createSquishToy();
  toy.position.set(30, 0, -36);
  interior.add(toy);
  interior.userData.toys.push(toy);
  assert.equal(nav.support(p, 0.6).y, floor);
  assert.equal(nav.support({ x: 3090, y: floor, z: 1204 }, 0.6), null);
  toy.userData.dispose();
});

import { createSoftCameraAdjustment } from "../public/squish-navigation.js";
test("venue camera rises over soft ears instead of zooming into the native cat face", () => {
  const { toy, nav } = setup(),
    p = new T.Vector3(-0.7, toy.userData.surface(-0.7, 1.9), 1.9),
    actor = { position: p };
  const adjust = createSoftCameraAdjustment({
    getActor: () => actor,
    clear: nav.cameraClear,
  });
  const result = adjust({ yaw: 0.2, pitch: 0.2, distance: 6 }),
    anchor = p.clone();
  anchor.y += 1.1;
  const eye = new T.Vector3(
    -Math.sin(0.2) * Math.cos(result.pitch),
    Math.sin(result.pitch),
    -Math.cos(0.2) * Math.cos(result.pitch),
  )
    .multiplyScalar(6)
    .add(anchor);
  assert(nav.cameraClear(anchor, eye));
  assert.equal(result.distance, 6);
  assert(result.pitch >= 0.2 && result.pitch <= 0.8);
  toy.userData.dispose();
});

import { createWarehouseThirdPersonCamera } from "../public/squish-manual-camera.js";
test("scoped third-person adapter retains a full cat view above real ears", () => {
  const { toy, nav } = setup(),
    actor = {
      position: new T.Vector3(-0.7, toy.userData.surface(-0.7, 1.9), 1.9),
    },
    camera = new T.PerspectiveCamera(60, 1, 0.12, 100),
    look = new T.Vector3(),
    canvas = { addEventListener() {}, removeEventListener() {} };
  const adapter = createWarehouseThirdPersonCamera({
    canvas,
    camera,
    look,
    getActor: () => actor,
    isActive: () => true,
    clear: nav.cameraClear,
  });
  adapter.update(1 / 60, { yaw: 0.2, pitch: 0.2 });
  assert(camera.position.distanceTo(actor.position) > 3);
  adapter.dispose();
  toy.userData.dispose();
});
