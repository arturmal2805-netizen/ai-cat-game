import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createCat, animateCat, disposeCat } from "../public/cat-model.js";
import { createSquishToy } from "../public/squish-model.js";
import { createSquishCatContacts } from "../public/squish-cat-contacts.js";

test("walking Chichi lifts the real Jelly skin with her front toes and releases it", () => {
  const scene = new T.Scene(), toy = createSquishToy({ material: "jelly" }),
    carrier = new T.Group(), cat = createCat(), contacts = createSquishCatContacts();
  scene.add(toy, carrier);
  carrier.add(cat);
  let frames = 0, maxExtension = 0, maxGrips = 0, minLoad = Infinity;
  try {
    for (let i = 0; i < 140; i++) {
      animateCat(cat, i / 60, true, false);
      carrier.position.set(0, toy.userData.surface(0, 0) + 0.012, 0);
      contacts.collect("chichi", cat, carrier, toy, i / 60, false,
        { state: "ManualWalk", walking: true, blend: 1 });
      contacts.flush(1 / 60, [toy]);
      const grips = [...toy.userData.solver.contacts.values()].filter(c => c.jellyGrip);
      if (grips.length) frames++;
      maxGrips = Math.max(maxGrips, grips.length);
      for (const grip of grips) {
        assert.equal(grip.physicalLoad, false);
        assert.equal(grip.effectiveMass, 0);
        maxExtension = Math.max(maxExtension, grip.jellyGrip.extension);
      }
      minLoad = Math.min(minLoad, toy.userData.solver.diagnostics().staticLoad);
      assert(toy.userData.solver.contacts.size <= 16);
      assert.equal(toy.userData.solver.diagnostics().faults, 0);
    }
    assert(frames > 20, "the skinned toes acquire a visible transient grip");
    assert(maxExtension > 0.08, "the Jelly skin follows the lifted toe");
    assert(maxGrips > 0 && maxGrips <= 2, "only the two original front paws grip");
    assert(Math.abs(minLoad - 8.5 * 9.81) < 1e-6, "other paws carry Chichi's full weight");
    for (let i = 0; i < 30; i++) {
      animateCat(cat, (140 + i) / 60, false, false);
      carrier.position.set(0, toy.userData.surface(0, 0) + 0.012, 0);
      contacts.collect("chichi", cat, carrier, toy, (140 + i) / 60, false,
        { state: "ManualWalk", walking: false, blend: 1 });
      contacts.flush(1 / 60, [toy]);
    }
    assert.equal(toy.userData.solver.contacts.size, 4);
    assert.equal(toy.userData.jellyWaves.grips.length, 0);
  } finally {
    contacts.clear();
    disposeCat(cat);
    toy.userData.dispose();
  }
});
