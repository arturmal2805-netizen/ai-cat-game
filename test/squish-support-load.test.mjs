import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createCat, animateCat, disposeCat } from "../public/cat-model.js";
import { createSquishToy } from "../public/squish-model.js";
import { createSquishCatContacts } from "../public/squish-cat-contacts.js";
import { distributeSupportLoad, nativeCatCenterOfMass, SQUISH_CAT_MASS } from "../public/squish-support-load.js";

const near = (a, b, epsilon = 1e-8) => assert(Math.abs(a - b) <= epsilon, `${a} != ${b}`);
const paws = (points) => points.map(([x, z]) => ({ point: new T.Vector3(x, 0, z) }));
const resultant = (points) => points.reduce((sum, p) => sum.addScaledVector(p.point, p.supportShare), new T.Vector3());
function check(points, center, expected = center, epsilon = 1e-8) {
  distributeSupportLoad(points, center);
  near(points.reduce((sum, p) => sum + p.supportShare, 0), 1);
  assert(points.every((p) => Number.isFinite(p.supportShare) && p.supportShare >= 0 && p.supportShare <= 1));
  const r = resultant(points);
  near(r.x, expected.x, epsilon); near(r.z, expected.z, epsilon);
  return points.map((p) => p.supportShare);
}

test("native support solve conserves vertical force and pitch/roll torque with four/three/two/one supports", () => {
  const four = paws([[-1, -1], [1, -1], [-1, 1], [1, 1]]);
  assert.deepEqual(check(four, new T.Vector3()), [0.25, 0.25, 0.25, 0.25]);
  const right = check(four, new T.Vector3(0.6, 0, 0.2));
  assert(right[1] + right[3] > 0.79);
  check(paws([[-1, -1], [1, -1], [0, 1]]), new T.Vector3(0.2, 0, 0.1));
  check(paws([[-1, -1], [1, 1]]), new T.Vector3(0.3, 0, 0.3));
  check(paws([[0.2, -0.4]]), new T.Vector3(0.2, 0, -0.4));
  assert.doesNotThrow(() => distributeSupportLoad([], new T.Vector3()));
});

test("outside-hull COM projects to feasible nonnegative support, including coincident/near-degenerate toes", () => {
  check(paws([[-1, -1], [1, -1], [-1, 1], [1, 1]]), new T.Vector3(3, 0, 0.4), new T.Vector3(1, 0, 0.4));
  check(paws([[-1, 0], [1, 0]]), new T.Vector3(0.4, 0, 4), new T.Vector3(0.4, 0, 0));
  check(paws([[2, 3], [2, 3], [2, 3]]), new T.Vector3(99, 0, -80), new T.Vector3(2, 0, 3));
  check(paws([[-1, -1e-8], [1, -1e-8], [-1, 1e-8], [1, 1e-8]]), new T.Vector3(0.3, 0, 2e-9), undefined, 1e-7);
  check(paws([[1, 1]]), new T.Vector3(-4, 0, -7), new T.Vector3(1, 0, 1));
});

test("support shares are equivariant under native world yaw/translation and paw order", () => {
  const positions = [[-0.4, -0.6], [0.5, -0.5], [-0.3, 0.4], [0.4, 0.6]],
    center = new T.Vector3(0.1, 0, 0.2), baseline = check(paws(positions), center);
  for (const yaw of [0.7, 1.57, 2.9]) {
    const rotation = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), shift = new T.Vector3(3060, -450, 1240),
      transformed = paws(positions).map((p) => ({ point: p.point.applyQuaternion(rotation).add(shift) })),
      target = center.clone().applyQuaternion(rotation).add(shift), weights = check(transformed, target);
    weights.forEach((w, i) => near(w, baseline[i], 1e-9));
    const reverse = check(transformed.reverse(), target);
    reverse.forEach((w, i) => near(w, baseline[3 - i], 1e-9));
  }
});

test("real native body lean moves the estimated COM and loads planted toes without changing geometry", () => {
  const cat = createCat("happy");
  try {
    animateCat(cat, 0, false, true); cat.updateMatrixWorld(true);
    const buffer = cat.userData.body.geometry.attributes.position.array.slice(),
      before = nativeCatCenterOfMass(cat).clone(),
      supports = paws([[-0.5, -0.8], [0.5, -0.8], [-0.5, 0.8], [0.5, 0.8]]),
      baseline = check(supports, before);
    cat.userData.body.position.x += 0.3;
    cat.userData.head.position.x += 0.2;
    cat.updateMatrixWorld(true);
    const leaned = nativeCatCenterOfMass(cat).clone(), weights = check(supports, leaned);
    near(leaned.x - before.x, 0.64 * 0.3 + 0.25 * 0.2);
    assert(weights[1] + weights[3] > baseline[1] + baseline[3] + 0.2);
    assert.deepEqual(cat.userData.body.geometry.attributes.position.array, buffer);
    const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), 1.1), shift = new T.Vector3(3060, -450, 1240);
    cat.quaternion.copy(q); cat.position.copy(shift); cat.updateMatrixWorld(true);
    const expected = leaned.applyQuaternion(q).add(shift), rotated = nativeCatCenterOfMass(cat);
    near(rotated.distanceTo(expected), 0, 1e-9);
  } finally { disposeCat(cat); }
});

test("COM geometry cache avoids repeated vertex reads and refreshes after an attribute revision", () => {
  const model = new T.Group(), geometry = new T.BoxGeometry(1, 1, 1), body = new T.Mesh(geometry);
  model.add(body); model.userData.body = body; model.updateMatrixWorld(true);
  near(nativeCatCenterOfMass(model).x, 0);
  const position = geometry.attributes.position, getX = position.getX;
  position.getX = () => { throw new Error("per-frame geometry scan"); };
  try {
    body.position.x = 1; model.updateMatrixWorld(true);
    near(nativeCatCenterOfMass(model).x, 1);
  } finally { position.getX = getX; }
  geometry.translate(2, 0, 0);
  near(nativeCatCenterOfMass(model).x, 3);
  geometry.dispose(); body.material.dispose();
});

test("native contacts conserve 83.385N and one-shot landing impulse through lean and lifted paw", () => {
  const scene = new T.Scene(), cat = createCat("happy"), carrier = new T.Group(), toy = createSquishToy(), contacts = createSquishCatContacts();
  scene.add(toy, carrier); carrier.add(cat);
  const solver = toy.userData.solver, originalStep = solver.step, bodyX = cat.userData.body.position.x;
  solver.step = function(dt) {
    if (this.contacts.size === 4) {
      const com = nativeCatCenterOfMass(cat), resultant = new T.Vector3();
      for (const c of this.contacts.values())
        resultant.addScaledVector(toy.localToWorld(new T.Vector3(...c.point)), c.supportShare);
      near(resultant.x, com.x, 1e-8); near(resultant.z, com.z, 1e-8);
    }
    return originalStep.call(this, dt);
  };
  const frame = (impact = 0, state = "ManualWalk", age = 0) => {
    animateCat(cat, 0, false, true);
    carrier.position.set(0, toy.userData.surface(0, 0) + 0.012, 0);
    cat.userData.body.position.x = bodyX + 0.15;
    contacts.collect("native", cat, carrier, toy, age, false, { state, impact });
    contacts.flush(1 / 60, [toy]);
    const live = [...toy.userData.solver.contacts.values()];
    near(live.reduce((sum, c) => sum + c.force, 0), SQUISH_CAT_MASS * 9.81);
    near(live.reduce((sum, c) => sum + c.effectiveMass, 0), SQUISH_CAT_MASS);
    assert(live.every((c) => c.force >= 0));
    return live;
  };
  try {
    const live = frame(3), impulse = toy.userData.solver.totalImpactImpulse;
    assert.equal(live.length, 4);
    near(impulse, SQUISH_CAT_MASS * 3 * (1 + toy.userData.solver.dynamicProfile.reboundStrength));
    frame(3); near(toy.userData.solver.totalImpactImpulse, impulse);
    const planted = frame(0, "PawPress", Math.PI / 4.8);
    assert.equal(planted.length, 3, "native front paw lift removes its load");
    assert(!toy.userData.solver.contacts.has("native:paw:" + cat.userData.legs.findIndex((l) => l.position.z > 0 && l.position.x < 0)));
    frame(); near(toy.userData.solver.totalImpactImpulse, impulse);
    carrier.position.y += 10;
    animateCat(cat, 0, false, true);
    contacts.collect("native", cat, carrier, toy, 0, true, { state: "ManualWalk" }); contacts.flush(1 / 60, [toy]);
    assert.equal(toy.userData.solver.contacts.size, 0, "airborne paws apply no weight");
  } finally { contacts.clear(); disposeCat(cat); toy.userData.dispose(); }
});
