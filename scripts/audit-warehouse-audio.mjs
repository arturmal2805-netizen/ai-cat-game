import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function auditWarehouseAudio({ page, review, errors, httpErrors, desktop }) {
  const activate = (selector) => desktop
    ? page.locator(selector).click() : page.locator(selector).tap();
  await page.evaluate(() => {
    const q = __lagoonQA;
    q.freeze = false;
    q.drawPaused = true;
    document.querySelector('[data-biome="autumn"]').click();
  });
  await page.waitForFunction(
    () => !!__lagoonQA.islands.get("autumn")?.userData.ocean?.warehouse,
    null, { timeout: 240000 },
  );
  await activate(".warehouse-access");
  await activate("[data-warehouse-interior]");
  await page.waitForFunction(() => !!__lagoonQA.warehouse().interior,
    null, { timeout: 180000 });
  const step = () => page.evaluate(() => {
    const q = __lagoonQA;
    q.manualFrames = true;
    q.testNow = Math.max(q.testNow || 0, performance.now());
    for (let i = 0; i < 16; i++) {
      q.manualStepping = true;
      try { q.step((q.testNow += 1000 / 60)); }
      finally { q.manualStepping = false; }
    }
    return q.warehouse().audioDiagnostics;
  });
  const on = await step();
  assert.equal(on.enabled, true);
  assert.equal(on.unlocked, true, "trusted Warehouse tap unlocks WebAudio");
  assert.equal(on.ambient, true, "ambient starts inside the Warehouse");
  await activate("[data-squish-sound]");
  const off = await step();
  assert.equal(off.enabled, false);
  assert.equal(off.ambient, false);
  await activate("[data-squish-sound]");
  const resumed = await step();
  assert.equal(resumed.enabled, true);
  assert.equal(resumed.ambient, true);
  const materialCues = {};
  for (const kind of ["butter-pressure", "butter-microcrack",
    "butter-fracture", "butter-fragment-shift", "butter-core", "butter-release"]) {
    const selector = `[data-squish-test-action="sound-${kind}"]`;
    if (!(await page.locator(selector).count())) continue;
    const before = (await step()).emittedByKind[kind];
    await activate(selector);
    const after = await step();
    assert(after.unlocked && after.asmrBus,
      `${kind}: trusted browser gesture must reach a running ASMR WebAudio bus`);
    assert(after.emittedByKind[kind] > before,
      `${kind}: the browser must schedule an actual audio voice`);
    materialCues[kind] = { before, after: after.emittedByKind[kind] };
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(httpErrors, []);
  await writeFile(join(review, "warehouse-audio-result.json"),
    JSON.stringify({ passed: true, on, off, resumed, materialCues,
      final: await step(), errors, httpErrors }, null, 2));
  console.log("WAREHOUSE_AUDIO_BROWSER_PASS");
}
