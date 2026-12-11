import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

// Invoked by the existing private native harness with STAGE=bench and
// CHICHI_SQUISH_TEMPORAL=1; add squishTest=1 to CHICHI_PROFILE_QUERY.
// This module never creates a mock renderer, alternative cat or fake image.
export async function auditSquishTemporal({
  page,
  review,
  errors,
  httpErrors,
  desktop,
}) {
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
    null,
    { timeout: 240000 },
  );
  await activate(".warehouse-access");
  await activate("[data-warehouse-interior]");
  await page.waitForFunction(
    () => typeof __lagoonQA.warehouse().testScene?.startTemporal === "function",
    null,
    { timeout: 180000 },
  );
  await page.evaluate(() => {
    const q = __lagoonQA;
    q.manualFrames = true;
    q.drawPaused = true;
    q.testNow = Math.max(q.testNow || 0, performance.now());
    q.warehouse().testScene.setPlaying(false);
    // Exact immutable vertex-byte signature of the approved native body/limbs.
    q.v22NativeSignature = () => {
      let hash = 2166136261,
        count = 0,
        meshes = 0;
      q.warehouse().testScene.actor.traverse((o) => {
        const a = o.geometry?.attributes?.position?.array;
        if (!o.isMesh || !a) return;
        const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
        meshes++;
        for (const byte of bytes) {
          hash ^= byte;
          hash = Math.imul(hash, 16777619) >>> 0;
        }
        count += a.length / 3;
      });
      return { hash: hash.toString(16), vertices: count, meshes };
    };
  });
  const materials = process.env.CHICHI_SQUISH_MATERIALS?.split(",") || [
    "jelly",
    "foam",
    "slime",
    "butter",
    "cloud",
  ];
  const eightStageButter = process.env.CHICHI_SQUISH_EIGHT_STAGE === "1" &&
    materials.length === 1 && materials[0] === "butter";
  const twelveStageButter = process.env.CHICHI_SQUISH_TWELVE_STAGE === "1" &&
    materials.length === 1 && materials[0] === "butter";
  const times = twelveStageButter
    ? [0, 0.2, 0.5, 0.8, 1, 1.25, 1.4, 1.5, 1.75, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.2, 5.35, 5.5, 6, 6.5, 7, 8, 10]
    : eightStageButter
    ? [0, 0.2, 0.5, 1, 2, 2.5, 3, 3.5, 4, 6, 10]
    : [0, 0.2, 0.5, 1, 2, 4, 6, 10],
    all = [],
    cameraSet = process.env.CHICHI_SQUISH_CAMERA_SET?.split(",").filter(Boolean) || [];
  const advance = async (frames) => {
    // Bounded actual fixed steps. Rendering pauses do not fabricate physics time.
    while (frames > 0) {
      const count = Math.min(30, frames);
      await page.evaluate(
        (n) => __lagoonQA.warehouse().testScene.advanceFixed(n),
        count,
      );
      frames -= count;
    }
  };
  const capture = async (material, time, phase) => {
    const result = await page.evaluate(() => {
      const q = __lagoonQA,
        b = q.warehouse().testScene,
        T = q.THREE;
      const toy = b.toys.find(
        (t) => t.userData.material === b.diagnostics.selected,
      );
      const measure = b.diagnostics.materials.find(
        (m) => m.material === b.diagnostics.selected,
      );
      const catMin = new T.Vector3(Infinity, Infinity, Infinity),
        catMax = new T.Vector3(-Infinity, -Infinity, -Infinity),
        v = new T.Vector3();
      b.actor.updateWorldMatrix(true, false);
      b.actor.updateMatrixWorld(true);
      let nativeVertices = 0;
      b.actor.traverse((o) => {
        const p = o.geometry?.attributes?.position;
        if (!o.isMesh || !p) return;
        for (let i = 0; i < p.count; i++) {
          o.getVertexPosition(i, v);
          o.localToWorld(v);
          catMin.min(v);
          catMax.max(v);
          nativeVertices++;
        }
      });
      const gl = q.renderer.getContext(),
        before = [];
      for (let i = 0; i < 16; i++) {
        const code = gl.getError();
        if (code === gl.NO_ERROR) break;
        before.push(code);
      }
      const start = performance.now();
      q.drawFrame();
      const raw = q.renderer.domElement.toDataURL("image/png").split(",")[1],
        after = [];
      for (let i = 0; i < 16; i++) {
        const code = gl.getError();
        if (code === gl.NO_ERROR) break;
        after.push(code);
      }
      const point = toy.getWorldPosition(new T.Vector3());
      const filler = toy.userData.crunchy;
      let fillerMaxDisplacement = 0;
      if (filler) for (let i = 0; i < filler.positions.length; i += 3)
        fillerMaxDisplacement = Math.max(fillerMaxDisplacement, Math.hypot(
          filler.positions[i] - filler.rest[i],
          filler.positions[i + 1] - filler.rest[i + 1],
          filler.positions[i + 2] - filler.rest[i + 2],
        ));
      return {
        raw,
        bench: b.diagnostics,
        measure,
        effects: {
          foam: toy.userData.foam?.diagnostics || null,
          butter: toy.userData.butter?.diagnostics || null,
          slime: toy.userData.filaments?.diagnostics || null,
          crunchy: toy.userData.crunchy?.diagnostics || null,
          fillerMaxDisplacement,
        },
        nativeSignature: q.v22NativeSignature(),
        nativeBounds: {
          min: catMin.toArray(),
          max: catMax.toArray(),
          vertices: nativeVertices,
        },
        glErrors: { before, after },
        contextLost: gl.isContextLost(),
        renderReadbackMs: performance.now() - start,
        objectPosition: point.toArray(),
        camera: {
          position: q.camera.position.toArray(),
          target: q.look.toArray(),
          fov: q.camera.fov,
          aspect: q.camera.aspect,
        },
        renderer: {
          dpr: q.renderer.getPixelRatio(),
          shadow: q.renderer.shadowMap.type,
          toneMapping: q.renderer.toneMapping,
          info: { ...q.renderer.info.render },
        },
        seed: 4419,
        reviewHour: q.reviewHour,
        sceneTime: q.terrainClock,
      };
    });
    const name = `temporal-${material}-${phase}-${String(time).replace(".", "p")}s`;
    await writeFile(
      join(review, name + ".png"),
      Buffer.from(result.raw, "base64"),
    );
    delete result.raw;
    const frame = { name, material, phase, requestedTime: time, ...result };
    await writeFile(
      join(review, name + ".json"),
      JSON.stringify(frame, null, 2),
    );
    all.push(frame);
    if (cameraSet.length && ((phase === "intact") ||
        (phase === "load" && [0, 2, 10].includes(time)) ||
        (phase === "release" && time === 2))) {
      const beforeSteps = frame.bench.steps;
      for (const preset of cameraSet) {
        const shot = await page.evaluate((camera) => {
          const q = __lagoonQA, b = q.warehouse().testScene;
          if (!b.setCameraPreset(camera)) throw Error("unknown fixed camera " + camera);
          const view = b.cameraView;
          q.look.fromArray(view.target);
          q.camera.position.fromArray(view.eye);
          q.camera.fov = view.fov;
          q.camera.updateProjectionMatrix();
          q.camera.lookAt(q.look);
          q.camera.updateMatrixWorld();
          q.drawFrame();
          return { raw: q.renderer.domElement.toDataURL("image/png").split(",")[1],
            steps: b.diagnostics.steps, eye: q.camera.position.toArray(),
            target: q.look.toArray(), camera };
        }, preset);
        assert.equal(shot.steps, beforeSteps, "camera review never advances physical time");
        const shotName = `${name}-${preset}`;
        await writeFile(join(review, shotName + ".png"), Buffer.from(shot.raw, "base64"));
        delete shot.raw;
        await writeFile(join(review, shotName + ".json"), JSON.stringify(shot, null, 2));
      }
      await page.evaluate(() => {
        const q = __lagoonQA;
        q.warehouse().testScene.setCameraPreset("full");
        q.manualStepping = true;
        try { q.step((q.testNow += 100)); } finally { q.manualStepping = false; }
      });
    }
    assert.equal(frame.contextLost, false, material + " context remains live");
    assert.deepEqual(
      frame.glErrors,
      { before: [], after: [] },
      material + " native GL",
    );
    assert.equal(frame.measure.solver.faults, 0);
    assert(
      frame.measure.solver.minTetRatio >= 0.08,
      material + " positive cage",
    );
    assert(
      frame.nativeBounds.min.every(Number.isFinite) &&
        frame.nativeBounds.max.every(Number.isFinite),
    );
    assert(
      frame.nativeBounds.vertices > 1000,
      "actual original native vertices sampled",
    );
    assert(
      frame.nativeBounds.min[1] >=
        (phase === "load"
          ? frame.objectPosition[1]
          : frame.bench.floor.worldY) -
          0.03,
      material +
        " native cat never crosses " +
        (phase === "load" ? "physical toy bottom" : "actual Warehouse floor"),
    );
    return frame;
  };
  for (const material of materials) {
    if (eightStageButter || twelveStageButter) {
      await page.evaluate(() => {
        const b = __lagoonQA.warehouse().testScene;
        b.select("butter");
        b.setCameraPreset("top");
      });
      const intact = await capture(material, 0, "intact");
      assert.equal(intact.effects.butter.stage, 1,
        "Butter reference test starts with an intact shell");
    }
    await page.evaluate((material) => {
      const q = __lagoonQA,
        b = q.warehouse().testScene;
      if (!b.startTemporal(material))
        throw Error("unknown temporal material " + material);
      const toy = b.toys.find((t) => t.userData.material === material),
        p = toy.getWorldPosition(new q.THREE.Vector3());
      q.oceanReviewCamera = {
        eye: [p.x + 6, p.y + 5.8, p.z + 9],
        target: [p.x, p.y + 2.4, p.z],
        fov: 48,
        far: 20000,
      };
      q.manualStepping = true;
      try {
        q.step((q.testNow += 100));
      } finally {
        q.manualStepping = false;
      }
    }, material);
    if (material === "butter" && process.env.CHICHI_BUTTER_INSPECTOR)
      await activate('[data-squish-test-action="butter-physics-inspector"]');
    const loaded = [];
    let previous = 0;
    for (const time of times) {
      const target = Math.round(time * 60);
      await advance(target - previous);
      previous = target;
      const frame = await capture(material, time, "load");
      loaded.push(frame);
      assert.equal(
        frame.bench.steps,
        target,
        material + " actual continuous step count",
      );
      assert.equal(
        frame.measure.contacts.length,
        4,
        material + " four original native paws",
      );
      assert(
        Math.abs(frame.measure.supportForce - 8.5 * 9.81) < 1e-8,
        material + " stationary weight stays applied",
      );
      assert(
        frame.bench.nativePaws.every((p) => Math.abs(p.error) < 0.04),
        material + " actual skinned paws on actual triangles",
      );
      assert.equal(
        frame.measure.solver.impactEvents,
        0,
        "standing never invents impact",
      );
      assert.deepEqual(
        frame.nativeSignature,
        loaded[0].nativeSignature,
        "approved rig vertex bytes unchanged",
      );
    }
    const at2 = loaded.find((f) => f.requestedTime === 2),
      at10 = loaded.at(-1);
    if (material === "jelly")
      assert(
        Math.abs(at10.measure.maxContactDepth - at2.measure.maxContactDepth) <
          0.06,
        "jelly static equilibrium",
      );
    else
      assert(
        at10.measure.maxContactDepth - at2.measure.maxContactDepth > 0.02,
        material + " continuous creep under actual static native load",
      );
    await page.evaluate(() =>
      __lagoonQA.warehouse().testScene.releaseTemporal(),
    );
    previous = 0;
    let recovered;
    for (const time of [0.2, 0.5, 2, 6, 10]) {
      const target = Math.round(time * 60);
      await advance(target - previous);
      previous = target;
      recovered = await capture(material, time, "release");
      assert.equal(
        recovered.measure.contacts.length,
        0,
        material + " release ends all static contacts",
      );
      assert.deepEqual(recovered.nativeSignature, loaded[0].nativeSignature);
    }
    assert(
      recovered.measure.maxVertexDisplacement <
        at10.measure.maxVertexDisplacement,
      material + " actual mesh recovers after release",
    );
    if (eightStageButter) {
      const stages = new Set(all.map(frame => frame.effects.butter?.stage));
      assert.deepEqual([...stages].sort((a,b) => a-b), [1,2,3,4,5,6,7,8],
        "ButterV24_4_EightStageTest observes all eight physical states");
    }
    if (twelveStageButter) {
      const frames = all.filter(frame => frame.material === "butter"),
        loadedButter = frames.filter(frame => frame.phase === "load"),
        counts = loadedButter.map(frame => frame.effects.butter?.detached || 0),
        developed = loadedButter.at(-1)?.effects.butter;
      assert(counts.every((count, i) => i === 0 || count >= counts[i - 1]),
        "Butter petals open progressively under real native load");
      assert(developed.fractureCells >= 12 && developed.detached >= 4 &&
        developed.detached <= 8,
        "Butter fractures only the shell patches nearest planted paws");
      assert(developed.visiblyCrackedCellIds.length <= 8 &&
        developed.brokenCellIds.every(id =>
          developed.visiblyCrackedCellIds.includes(id)),
        "four planted paws cannot paint seams across the whole Butter crown");
      assert(developed.openedPatchContactDistances.every(distance =>
        distance < 0.91),
      "every opened Butter patch remains near a real planted paw");
      assert(developed.coreCapRemoved > 0,
        "native four-paw load exposes the actual creamy collision core");
      const angles = developed.brokenCellIds.map(id => developed.patchAngles[id]);
      assert(new Set(angles.map(angle => Math.floor(angle / (Math.PI / 2)))).size >= 2,
        "opened shell regions follow more than one planted paw");
      assert(developed.patchLengthRatios.every(ratio => ratio < 0.22) &&
        developed.patchLiftRatios.every(ratio => ratio < 0.08),
        "petals stay below the authored size and lift limits");
      const observedLoadedStages = [...new Set(frames.filter(frame =>
        frame.phase === "intact" || frame.phase === "load").map(frame =>
        frame.effects.butter?.stage))].sort((a, b) => a - b);
      assert(observedLoadedStages[0] === 1 &&
        observedLoadedStages.at(-1) >= 9 &&
        observedLoadedStages.every((stage, index) =>
          index === 0 || stage > observedLoadedStages[index - 1]),
        "native load advances through measured Butter states before release");
      const releaseStages = [...new Set(frames.filter(frame =>
        frame.phase === "release").map(frame => frame.effects.butter?.stage))];
      assert.deepEqual(releaseStages.sort((a, b) => a - b), [12],
        "the reference's twelfth Butter stage is partial recovery after release");
    }
    console.log("SQUISH_V22_TEMPORAL_MATERIAL_PASS", material);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(httpErrors, [], JSON.stringify(httpErrors));
  let browserAudio = null;
  if (twelveStageButter) {
    // A trusted browser gesture verifies that the real Warehouse WebAudio
    // graph is running and accepts the Butter snap. Mechanical event timing is
    // tested by the sampler; this manual cue is only a playback-path check.
    await activate('[data-squish-test-action="sound-butter-fracture"]');
    await page.waitForFunction(() =>
      __lagoonQA.warehouse().audioDiagnostics.unlocked, null, { timeout: 8000 });
    await activate('[data-squish-test-action="sound-butter-fracture"]');
    browserAudio = await page.evaluate(() => __lagoonQA.warehouse().audioDiagnostics);
    assert(browserAudio.enabled && browserAudio.unlocked &&
      browserAudio.emittedByKind["butter-fracture"] > 0,
      "trusted Chromium gesture plays the real Butter crack recipe");
  }
  await writeFile(
    join(review, "temporal-result.json"),
    JSON.stringify(
      {
        passed: true,
        testName: twelveStageButter ? "ButterV24_7_TwelveStageReferenceTest" :
          eightStageButter ? "ButterV24_4_EightStageTest" : undefined,
        desktop,
        frames: all,
        errors,
        httpErrors,
        browserAudio,
        scope:
          "Actual existing developer bench models and original createCat factory native rig. Continuous fixed60 static load and real mesh/paw measurements. Not production hero proof, physical-device FPS, reference acceptance or complete V22.",
        reference:
          "Original inline user-reference bytes remain unmounted; no generated substitute is used.",
      },
      null,
      2,
    ),
  );
  const curves = materials.map((material) => ({
    material,
    points: all
      .filter((f) => f.material === material)
      .map((f) => ({
        phase: f.phase,
        time: f.requestedTime,
        depth: f.measure.maxContactDepth,
        meshDisplacement: f.measure.maxVertexDisplacement,
        force: f.measure.supportForce,
        contacts: f.measure.contacts.length,
      })),
  }));
  await writeFile(
    join(review, "temporal-curves.json"),
    JSON.stringify(curves, null, 2),
  );
  const escape = (s) =>
    String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  await writeFile(
    join(review, "temporal-board.html"),
    `<!doctype html><meta charset="utf-8"><title>V22 actual temporal native frames</title><style>body{background:#211a2c;color:#fff;font:14px sans-serif}table{border-collapse:collapse}td,th{border:1px solid #796783;padding:8px}img{width:300px}</style><h1>V22 actual native static-load and release timeline</h1><p>Actual game captures. Fixed seed4419; original native rig; identical per-material camera. User reference bytes are not mounted. Semantic review, videos and production hero proof remain open.</p>${materials
      .map(
        (material) =>
          `<h2>${escape(material)}</h2><table><tr>${all
            .filter((f) => f.material === material)
            .map(
              (f) =>
                `<td>${f.phase} t=${f.requestedTime}s<br><img src="${f.name}.png"><br>depth ${f.measure.maxContactDepth.toFixed(4)}m<br><a href="${f.name}.json">Actual source/mesh/paw data</a></td>`,
            )
            .join("")}</tr></table>`,
      )
      .join("")}`,
  );
  console.log("SQUISH_V22_TEMPORAL_NATIVE_PASS");
}
