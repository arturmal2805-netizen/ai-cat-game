import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

// Runs the original factory cat, the game's actual paw contact collector and
// the existing XPBD strands inside the native Warehouse browser scene.
export async function auditSquishNativeSlime({ page, review, errors, httpErrors, desktop }) {
  const activate = (s) =>
    desktop ? page.locator(s).click() : page.locator(s).tap();
  await page.evaluate(() => {
    const q = __lagoonQA;
    q.freeze = false;
    q.drawPaused = true;
    q.reviewHour = 12;
    q.terrainClock = 7;
    document.querySelector('[data-biome="autumn"]').click();
  });
  await page.waitForFunction(
    () => !!__lagoonQA.islands.get("autumn")?.userData.ocean?.warehouse,
    null, { timeout: 240000 },
  );
  await activate(".warehouse-access");
  await activate("[data-warehouse-interior]");
  await page.waitForFunction(
    () => typeof __lagoonQA.warehouse().testScene?.startNativeSlimePull === "function",
    null, { timeout: 180000 },
  );
  await page.evaluate(() => {
    const q = __lagoonQA,
      bench = q.warehouse().testScene;
    q.manualFrames = true;
    q.drawPaused = true;
    q.testNow = Math.max(q.testNow || 0, performance.now());
    bench.setPlaying(false);
    bench.startNativeSlimePull();
    bench.setCameraPreset("front");
  });
  const advance = async (frames) => {
    while (frames > 0) {
      const n = Math.min(20, frames);
      await page.evaluate((count) => __lagoonQA.warehouse().testScene.advanceFixed(count), n);
      frames -= n;
    }
  };
  const capture = async (name) => {
    const r = await page.evaluate(() => {
      const q = __lagoonQA,
        bench = q.warehouse().testScene,
        toy = bench.toys.find((t) => t.userData.material === "slime"),
        view = bench.cameraView;
      q.look.fromArray(view.target);
      q.camera.position.fromArray(view.eye);
      q.camera.fov = view.fov;
      q.camera.updateProjectionMatrix();
      q.camera.lookAt(q.look);
      q.camera.updateMatrixWorld();
      const gl = q.renderer.getContext(), before = [];
      for (let i = 0; i < 16; i++) {
        const code = gl.getError();
        if (code === gl.NO_ERROR) break;
        before.push(code);
      }
      q.drawFrame();
      gl.finish();
      const raw = q.renderer.domElement.toDataURL("image/png").split(",")[1], after = [];
      for (let i = 0; i < 16; i++) {
        const code = gl.getError();
        if (code === gl.NO_ERROR) break;
        after.push(code);
      }
      return {
        raw,
        native: bench.diagnostics.nativeSlime,
        actor: bench.diagnostics.nativeActor,
        paws: bench.diagnostics.nativePaws,
        filaments: toy.userData.filaments.diagnostics,
        solver: toy.userData.solver.diagnostics(),
        renderer: { ...q.renderer.info.render },
        glErrors: { before, after },
        camera: { eye: view.eye, target: view.target, fov: view.fov },
      };
    });
    await writeFile(join(review, `native-slime-${name}.png`), Buffer.from(r.raw, "base64"));
    delete r.raw;
    await writeFile(join(review, `native-slime-${name}.json`), JSON.stringify(r, null, 2));
    assert(r.solver.minTetRatio > 0, name + " positive tetrahedra");
    assert.equal(r.solver.faults, 0, name + " solver faults");
    assert.deepEqual(r.glErrors, { before: [], after: [] }, name + " WebGL errors");
    return { name, ...r };
  };
  await advance(60);
  const frames = [await capture("loaded")];
  let first = false, stretched = false, torn = false;
  for (let i = 0; i < 100; i++) {
    const state = await page.evaluate(() => {
      const bench = __lagoonQA.warehouse().testScene;
      bench.advanceFixed(1);
      const toy = bench.toys.find((t) => t.userData.material === "slime"),
        filaments = toy.userData.filaments.diagnostics;
      return {
        attachedFrames: bench.diagnostics.nativeSlime.attachedFrames,
        peakLength: bench.diagnostics.nativeSlime.peakLength,
        tears: filaments.tears,
        native: filaments.filaments.some((f) => f.nativePaw && !f.releasing),
      };
    });
    if (!first && state.native) {
      frames.push(await capture("first-paw"));
      first = true;
    }
    if (!stretched && state.native && state.peakLength > 0.32) {
      frames.push(await capture("stretched"));
      stretched = true;
    }
    if (!torn && state.tears > 0) {
      frames.push(await capture("tear"));
      torn = true;
    }
  }
  assert(first && stretched && torn, "native paw attachment, stretch and tear all appeared");
  await advance(90);
  frames.push(await capture("recovered"));
  const result = {
    passed: true,
    originalRig: true,
    fixedStep: 1 / 60,
    phases: frames.map(({ name, native, filaments, solver }) => ({
      name, frame: native.frames, attachedFrames: native.attachedFrames,
      peakLength: native.peakLength, tears: filaments.tears,
      activeStrands: filaments.active, minTetRatio: solver.minTetRatio,
    })),
    errors,
    httpErrors,
    limitations: ["headless Linux software WebGL, not player hardware FPS", "developer native-paw sequence, not a manually controlled player"],
  };
  assert(result.phases.at(-1).activeStrands === 0, "released strands retract");
  await writeFile(join(review, "native-slime-result.json"), JSON.stringify(result, null, 2));
  console.log("SQUISH_NATIVE_SLIME_PASS");
  return result;
}
