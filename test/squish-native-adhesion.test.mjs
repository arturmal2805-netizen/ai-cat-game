import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createCat, animateCat, disposeCat } from "../public/cat-model.js";
import { createSquishToy } from "../public/squish-model.js";
import { createSquishCatContacts } from "../public/squish-cat-contacts.js";
import { measureSquish } from "../public/squish-diagnostics.js";

const near = (a, b, e = 1e-8) => assert(Math.abs(a - b) < e, `${a} != ${b}`);
function fixture() {
  const scene = new T.Scene(), cat = createCat(), carrier = new T.Group(),
    toy = createSquishToy({ material: "slime" }), contacts = createSquishCatContacts();
  toy.position.set(3060, -450, 1240); toy.rotation.y = 0.7;
  scene.add(carrier, toy); carrier.add(cat);
  const index = cat.userData.legs.findIndex((l) => l.position.z > 0 && l.position.x < 0), leg = cat.userData.legs[index];
  let mesh, vertex, lowest = Infinity;
  leg.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < lowest) { lowest = p.getY(i); mesh = o; vertex = i; }
  });
  const original = mesh.geometry.attributes.position.array.slice();
  function frame(state = "Stand", age = 0, reduced = false, dt = 1 / 60) {
    animateCat(cat, 0, false, false);
    carrier.position.set(3060, toy.userData.surface(3060, 1240) + 0.012, 1240);
    contacts.collect("native", cat, carrier, toy, age, reduced, { state, blend: 1 });
    contacts.flush(dt, [toy]);
    near(carrier.position.x, 3060); near(carrier.position.z, 1240);
    const all = [...toy.userData.solver.contacts.values()], planted = all.filter((c) => c.physicalLoad),
      adhesive = all.find((c) => c.nativePawAttachment);
    near(planted.reduce((n, c) => n + c.force, 0), 8.5 * 9.81);
    near(planted.reduce((n, c) => n + c.effectiveMass, 0), 8.5);
    near(toy.userData.solver.diagnostics().staticLoad, 8.5 * 9.81);
    if (adhesive) {
      assert.equal(adhesive.physicalLoad, false); assert.equal(adhesive.effectiveMass, 0);
      assert.equal(adhesive.supportShare, 0); assert(adhesive.force >= 0 && adhesive.force <= 8);
      assert(!toy.userData.solver.contacts.has("native:paw:" + index));
    }
    return adhesive;
  }
  for (let i = 0; i < 60; i++) frame();
  return { cat, carrier, toy, contacts, leg, index, frame, original,
    toe() { const p = mesh.getVertexPosition(vertex, new T.Vector3()); mesh.localToWorld(p); return toy.worldToLocal(p); },
    dispose() { contacts.clear(); assert.deepEqual(mesh.geometry.attributes.position.array, original); disposeCat(cat); toy.userData.dispose(); },
  };
}

test("loaded original paw withdraws into the existing XPBD pool, thins, tears, shakes and recovers", () => {
  const f = fixture(), solver = f.toy.userData.solver;
  let attachedFrames = 0, positivePull = false, thinned = false, attachment, shook = false, releasing = false, peakLength = 0;
  try {
    assert([...solver.contacts.values()].some((c) => c.dynamic.accumulatedCreep > 0.001), "actual preceding immersion");
    for (let i = 0; i < 160; i++) {
      const c = f.frame("SlimeStickyPaw", i / 60), d = f.toy.userData.filaments.diagnostics;
      assert(d.active <= 3); assert(d.filaments.every((v) => v.finite));
      if (c && !c.torn) {
        attachedFrames++; attachment = c.nativePawAttachment; positivePull ||= c.force > 0.05;
        near(solver.diagnostics().adhesiveLoad, c.force);
        const measured = measureSquish(f.toy);
        near(measured.supportForce, 8.5 * 9.81); near(measured.adhesiveForce, c.force);
        assert.equal(measured.activePaws, 3);
        const toe = f.toe(); near(toe.distanceTo(attachment.end), 0, 1e-7);
        for (const strand of d.filaments.filter((s) => s.nativePaw && !s.releasing)) {
          peakLength = Math.max(peakLength, strand.length);
          near(new T.Vector3(...strand.endpoint).distanceTo(toe), 0, 1e-7);
          const root = f.toy.localToWorld(new T.Vector3(...strand.root));
          near(root.y, f.toy.userData.surface(root.x, root.z), 1e-6);
          if (strand.length > strand.restLength) near(strand.radius ** 2 * strand.length, 0.12 ** 2 * strand.restLength, 1e-8);
          thinned ||= strand.radius < 0.09;
        }
      }
      if (attachment?.phase === "shake") shook ||= Math.abs(f.leg.rotation.x) > 0.01;
      releasing ||= d.filaments.some((s) => s.nativePaw && s.releasing);
    }
    assert(attachedFrames >= 4, "sustained actual attachment, frames=" + attachedFrames);
    assert(positivePull && thinned && attachment?.detached && shook && releasing,
      JSON.stringify({ positivePull, thinned, detached: attachment?.detached, shook, releasing, peakLength }));
    assert(f.toy.userData.filaments.diagnostics.tears > 0);
    near(solver.diagnostics().adhesiveLoad, 0); assert.equal(solver.impactEvents, 0);
    assert.equal(f.toy.userData.filaments.diagnostics.active, 0);
    const depth = solver.diagnostics().maxDeformation;
    f.contacts.clear();
    for (let i = 0; i < 240; i++) { solver.step(1 / 60); f.toy.userData.update(1 / 60); }
    assert(solver.diagnostics().maxDeformation < depth, "same real cage relaxes after release");
    assert(solver.diagnostics().minTetRatio > 0 && solver.diagnostics().faults === 0);
    animateCat(f.cat, 0, false, true); near(f.leg.rotation.x, 0);
  } finally { f.dispose(); }
});

test("manual handoff, reduced motion and missing collection release native adhesion without blocking the actor", () => {
  for (const cancel of ["manual", "reduced", "missing", "largeDt"]) {
    const f = fixture();
    try {
      let attached;
      for (let i = 0; i < 30 && !attached; i++) attached = f.frame("SlimeStickyPaw", i / 60);
      assert(attached && !attached.torn);
      if (cancel === "largeDt") {
        f.frame("SlimeStickyPaw", 2, false, 10);
        f.frame("ManualWalk");
      } else if (cancel === "missing") f.contacts.flush(1 / 60, [f.toy]);
      else f.frame(cancel === "manual" ? "ManualWalk" : "SlimeStickyPaw", 0.2, cancel === "reduced");
      assert(![...f.toy.userData.solver.contacts.values()].some((c) => c.nativePawAttachment));
      for (let i = 0; i < 90; i++) f.toy.userData.update(i === 0 ? 10 : 1 / 60);
      assert.equal(f.toy.userData.filaments.diagnostics.active, 0);
      f.toy.userData.filaments.update(NaN);
      f.toy.userData.filaments.update(-1);
      assert.equal(f.toy.children.filter((m) => m.name.startsWith("Slime physical filament")).length, 3);
      animateCat(f.cat, 0, false, true); near(f.leg.rotation.x, 0);
      assert(f.toy.userData.solver.diagnostics().minTetRatio > 0);
    } finally { f.dispose(); }
  }
});

test("ordinary hand stretch is neither cat static weight nor native adhesive load", () => {
  const toy = createSquishToy({ material: "slime" });
  try {
    toy.userData.solver.setContact("hand", { kind: "stretch", point: [0, 3, 0], displacement: [0, 0.4, 0], force: 70 });
    near(toy.userData.solver.diagnostics().staticLoad, 0);
    near(toy.userData.solver.diagnostics().adhesiveLoad, 0);
  } finally { toy.userData.dispose(); }
});

test("the fixed pool retracts native attachment before transferring to a new hand grip", () => {
  const f = fixture(), solver = f.toy.userData.solver;
  try {
    let attached;
    for (let i = 0; i < 30 && !(attached?.force > 0.5); i++) attached = f.frame("SlimeStickyPaw", i / 60);
    assert(attached && f.toy.userData.filaments.diagnostics.active > 0);
    f.frame("ManualWalk");
    solver.setContact("new-hand", { kind: "stretch", point: [1, 3, 0], displacement: [0.5, 0.5, 0], force: 70 });
    f.toy.userData.update(1 / 60);
    assert(f.toy.userData.filaments.diagnostics.filaments.every((s) => s.nativePaw && s.releasing));
    for (let i = 0; i < 90; i++) f.toy.userData.update(1 / 60);
    const d = f.toy.userData.filaments.diagnostics;
    assert(d.active > 0 && d.active <= 3);
    assert(d.filaments.every((s) => !s.nativePaw && s.finite));
    near(solver.diagnostics().adhesiveLoad, 0);
    solver.release("new-hand");
    for (let i = 0; i < 90; i++) f.toy.userData.update(1 / 60);
    assert.equal(f.toy.userData.filaments.diagnostics.active, 0);
  } finally { f.dispose(); }
});

test("four native cats at the 16-contact cap preserve every planted weight while sharing one three-strand attachment", () => {
  const scene = new T.Scene(), toy = createSquishToy({ material: "slime" }), contacts = createSquishCatContacts(),
    // Deliberately crowded cap-stress placements on the actual central skin;
    // this fixture verifies bounded loads, not production actor clearance.
    actors = [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z], i) => {
      const model = createCat("happy", { detail: "npc" }), carrier = new T.Group();
      carrier.add(model); scene.add(carrier); return { model, carrier, x, z, id: "native-" + i };
    });
  scene.add(toy);
  let saturated = false, attached = false;
  try {
    for (let frame = 0; frame < 120; frame++) {
      for (const a of actors) {
        animateCat(a.model, 0, false, false);
        a.carrier.position.set(a.x, toy.userData.surface(a.x, a.z) + 0.012, a.z);
        contacts.collect(a.id, a.model, a.carrier, toy, Math.max(0, (frame - 60) / 60), false,
          { state: frame < 60 ? "Stand" : "SlimeStickyPaw", blend: 1 });
      }
      contacts.flush(1 / 60, [toy]);
      const all = [...toy.userData.solver.contacts.values()], adhesive = all.filter((c) => c.nativePawAttachment);
      assert(all.length <= 16); assert(adhesive.length <= 1);
      saturated ||= all.length === 16;
      attached ||= adhesive.length === 1 && !adhesive[0].torn;
      for (const a of actors) {
        const planted = all.filter((c) => c.catId === a.id && c.physicalLoad);
        near(planted.reduce((n, c) => n + c.force, 0), 8.5 * 9.81);
        near(planted.reduce((n, c) => n + c.effectiveMass, 0), 8.5);
      }
      near(toy.userData.solver.diagnostics().staticLoad, 4 * 8.5 * 9.81);
      if (adhesive.some((c) => !c.torn)) {
        const d = toy.userData.filaments.diagnostics;
        assert.equal(d.active, 3); assert(d.filaments.every((s) => s.nativePaw));
      }
    }
    assert(saturated && attached, JSON.stringify({ saturated, attached }));
    contacts.clear(); assert.equal(toy.userData.solver.contacts.size, 0);
    for (let i = 0; i < 120; i++) toy.userData.update(1 / 60);
    assert.equal(toy.userData.filaments.diagnostics.active, 0);
    assert(toy.userData.solver.diagnostics().minTetRatio > 0);
  } finally { contacts.clear(); actors.forEach((a) => disposeCat(a.model)); toy.userData.dispose(); }
});

test("an occupied three-strand hand pool defers native attachment without phantom pull or lost weight", () => {
  const f = fixture(), solver = f.toy.userData.solver;
  try {
    solver.setContact("hand", { kind: "stretch", point: [1, 3, 0], displacement: [0.5, 0.5, 0], force: 70 });
    f.toy.userData.update(1 / 60);
    assert.equal(f.toy.userData.filaments.diagnostics.active, 3);
    for (let i = 0; i < 25; i++) {
      assert.equal(f.frame("SlimeStickyPaw", i / 60), undefined);
      near(solver.diagnostics().adhesiveLoad, 0);
      assert(f.toy.userData.filaments.diagnostics.filaments.every((s) => !s.nativePaw));
    }
    f.contacts.clear(); solver.release("hand");
    for (let i = 0; i < 120; i++) f.toy.userData.update(1 / 60);
    assert.equal(f.toy.userData.filaments.diagnostics.active, 0);
  } finally { f.dispose(); }
});
