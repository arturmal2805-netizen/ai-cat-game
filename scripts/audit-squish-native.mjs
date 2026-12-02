import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
export async function auditRelease({
  page,
  review,
  errors,
  httpErrors,
  desktop,
}) {
  const activate = (s) =>
    desktop ? page.locator(s).click() : page.locator(s).tap();
  await page.evaluate(async () => {
    const q = __lagoonQA;
    q.freeze = false;
    q.manualFrames = false;
    q.drawPaused = true;
    q.reviewHour = 12;
    q.terrainClock = 7;
    document.querySelector('[data-biome="autumn"]').click();
    console.log("SQUISH_NATIVE_FOCUS");
  });
  await page.waitForFunction(
    () => !!__lagoonQA.islands.get("autumn")?.userData.ocean?.warehouse,
    null,
    { timeout: 240000 },
  );
  await page.evaluate(async () => {
    const q = __lagoonQA;
    await q.warehouse().ensure();
  });
  await activate(".warehouse-access");
  await activate("[data-warehouse-interior]");
  await page.waitForFunction(() => !!__lagoonQA.warehouse().interior, null, {
    timeout: 180000,
  });
  await page.evaluate(() => {
    const q = __lagoonQA,
      m = q.warehouse().interior,
      p = m.userData.toys
        .find((t) => t.userData.material === "jelly")
        .getWorldPosition(new q.THREE.Vector3());
    q.manualFrames = true;
    q.testNow = performance.now();
    q.oceanReviewCamera = {
      eye: [p.x + 7, p.y + 5.5, p.z + 10],
      target: [p.x, p.y + 2, p.z],
      fov: 48,
      far: 20000,
    };
    q.manualStepping = true;
    q.step((q.testNow += 100));
    q.manualStepping = false;
  });
  const frame = async (name) => {
    const result = await page.evaluate(() => {
      const q = __lagoonQA;
      q.drawFrame();
      q.renderer.getContext().finish();
      const m = q.warehouse().interior,
        t = m.userData.toys.find(
          (t) => t.userData.material === (q.squishReviewMaterial || "jelly"),
        ),
        s = t.userData.solver;
      return {
        raw: q.renderer.domElement.toDataURL("image/png").split(",")[1],
        solver: s.diagnostics(),
        actorPosition:q.chichiCarrier.position.toArray(),
        actorYaw:q.chichiCarrier.rotation.y,
        actualInput:q.manualWalk().inputState,
        surfaceMaterial: {
          roughness: t.userData.meshes[0].material.roughness,
          opacity: t.userData.meshes[0].material.opacity,
          clearcoat: t.userData.meshes[0].material.clearcoat,
          clearcoatRoughness: t.userData.meshes[0].material.clearcoatRoughness,
          ior: t.userData.meshes[0].material.ior,
          envMapIntensity: t.userData.meshes[0].material.envMapIntensity,
        },
        camera: {
          position: q.camera.position.toArray(),
          target: q.look.toArray(),
          fov: q.camera.fov,
          aspect: q.camera.aspect,
          near: q.camera.near,
          far: q.camera.far,
        },
        renderer: {
          dpr: q.renderer.getPixelRatio(),
          shadow: q.renderer.shadowMap.type,
          toneMapping: q.renderer.toneMapping,
          info: { ...q.renderer.info.render },
        },
        time: s.time,
        sceneTime: q.terrainClock,
        reviewHour: q.reviewHour,
        seed: 4419,
        nativePaws: q.warehouse().pawDiagnostics,
        audio: q.warehouse().audioDiagnostics,
        contactMeasurements: q
          .warehouse()
          .measureSquish(q.squishReviewMaterial || "jelly"),
      };
    });
    await writeFile(
      join(review, name + ".png"),
      Buffer.from(result.raw, "base64"),
    );
    delete result.raw;
    await writeFile(
      join(review, name + ".json"),
      JSON.stringify(result, null, 2),
    );
    return result;
  };
  const step = (n) =>
    page.evaluate((n) => {
      const q = __lagoonQA;
      for (let i = 0; i < n; i++) {
        q.testNow += 1000 / 60;
        q.manualStepping = true;
        try {
          q.step(q.testNow);
        } finally {
          q.manualStepping = false;
        }
      }
    }, n);
  await frame("one-squish-rest");
  await activate('[data-squish-mode="press"]');
  const location = await page.evaluate(() => {
    const q = __lagoonQA,
      T = q.THREE,
      m = q.warehouse().interior,
      p = new T.Vector3(0, 2.6, 1.9);
    m.userData.toys
      .find((t) => t.userData.material === "jelly")
      .localToWorld(p);
    p.project(q.camera);
    const r = q.renderer.domElement.getBoundingClientRect();
    return {
      x: r.x + ((p.x + 1) * r.width) / 2,
      y: r.y + ((1 - p.y) * r.height) / 2,
    };
  });
  let cdp;
  if (desktop) {
    await page.mouse.move(location.x, location.y);
    await page.mouse.down();
  } else {
    cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ ...location, id: 7 }],
    });
  }
  await step(60);
  const pressed = await frame("one-squish-press");
  assert.equal(pressed.solver.contacts, 1, "real mouse/touch contact");
  assert(pressed.solver.maxDeformation > 0.2);
  assert(pressed.solver.minTetRatio > 0);
  assert.equal(pressed.solver.faults, 0);
  if (desktop) await page.mouse.up();
  else
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  await step(12);
  await frame("one-squish-release");
  await step(180);
  const recovered = await frame("one-squish-recovery");
  assert.equal(recovered.solver.contacts, 0);
  assert(recovered.solver.maxDeformation < 0.03);
  await cdp?.detach();
  await activate('[data-squish-mode="camera"]');
  const catMaterial = process.env.CHICHI_SQUISH_CAT_MATERIAL || "jelly";
  await activate(`[data-squish-zone="${catMaterial}"]`);
  await page.evaluate((id) => {
    const q = __lagoonQA,
      t = q
        .warehouse()
        .interior.userData.toys.find((t) => t.userData.material === id),
      p = t.getWorldPosition(new q.THREE.Vector3());
    q.squishReviewMaterial = id;
    q.oceanReviewCamera = {
      eye: id === "giant" ? [p.x + 16, p.y + 14, p.z + 23] : [p.x + 7, p.y + 6, p.z + 10],
      target: [p.x, p.y + (id === "giant" ? 4 : 3), p.z],
      fov: 48,
      far: 20000,
    };
  }, catMaterial);
  if (process.env.CHICHI_SQUISH_CONTACT_V19) await frame("v19-before-contact");
  await activate("[data-warehouse-squish-cat]");
  const phases = [];
  let found = false;
  const advance = (n) =>
    page.evaluate((n) => {
      const q = __lagoonQA;
      for (let i = 0; i < n; i++) {
        q.testNow += 1000 / 60;
        q.manualStepping = true;
        try {
          q.step(q.testNow);
        } finally {
          q.manualStepping = false;
        }
      }
      const w = q.warehouse(),
        v = w.runtime.get("chichi");
      return {
        manual: w.runtime.manual,
        wanted: v?.manualWanted,
        active: q.manualWalk().active,
        startFailure: q.manualWalk().startFailure,
        ground: (() => {
          const s = q.manualSurface(q.chichiCarrier.position, q.catRadius());
          return s ? { y: s.y, biome: s.biome } : null;
        })(),
        toySurface: (() => {
          const toy = w.interior?.userData.toys.find(t => t.userData.material === q.squishReviewMaterial);
          const p = q.chichiCarrier.position;
          return toy?.userData.surface(p.x, p.z) ?? null;
        })(),
        phase: v?.phase,
        squish: v?.frame?.squish?.state,
        paws: w.pawDiagnostics,
        position: q.chichiCarrier.position.toArray(),
      };
    }, n);
  for (let i = 0; i < 1200; i++) {
    const state = await advance(30);
    if (!phases.includes(state.phase)) {
      phases.push(state.phase);
      console.log("NATIVE_SQUISH_CAT_PHASE", state.phase);
    }
    if (
      state.squish &&
      state.paws.length >= 1 &&
      state.paws.every((p) => Math.abs(p.error) < 0.06)
    ) {
      found = true;
      await frame("one-squish-native-paws");
      await writeFile(
        join(review, "native-paw-contact.json"),
        JSON.stringify({ state, phases }, null, 2),
      );
      assert(
        state.paws.every((p) => Math.abs(p.error) < 0.06),
        "actual skinned paw positions follow deformed mesh",
      );
      break;
    }
  }
  assert(
    found,
    "original Chichi boards submarine, enters and jumps onto the squish",
  );
  if (process.env.CHICHI_SQUISH_GPU_AUDIT) {
    const { probeSquishGpu } = await import("./audit-squish-gpu.mjs");
    await writeFile(
      join(review, "gpu-cage-parity.json"),
      JSON.stringify(await probeSquishGpu(page), null, 2),
    );
  }
  if (process.env.CHICHI_SQUISH_CONTACT_V19) {
    const view = async (offset, targetY) =>
      page.evaluate(
        ({ offset, targetY }) => {
          const q = __lagoonQA,
            t = q
              .warehouse()
              .interior.userData.toys.find(
                (t) => t.userData.material === q.squishReviewMaterial,
              );
          const p = t.getWorldPosition(new q.THREE.Vector3());
          q.oceanReviewCamera = {
            eye: [p.x + offset[0], p.y + offset[1], p.z + offset[2]],
            target: [p.x, p.y + targetY, p.z],
            fov: 48,
            far: 20000,
          };
          q.camera.position.fromArray(q.oceanReviewCamera.eye);
          q.look.fromArray(q.oceanReviewCamera.target);
          q.camera.fov = 48;
          q.camera.lookAt(q.look);
          q.camera.updateProjectionMatrix();
          q.camera.updateMatrixWorld(true);
        },
        { offset, targetY },
      );
    await view([7, 6, 10], 3);
    await frame("v19-contact-original");
    await view([9, 3.8, 0], 2.2);
    await frame("v19-contact-side");
    await view([0, 12, 0.01], 1.9);
    await frame("v19-contact-top");
    await view([7, 6, 10], 3);
    await frame("v19-contact-debug");
    let paws = false,
      body = false,
      released = false;
    for (let i = 0; i < 100; i++) {
      const st = await advance(15),
        w = await page.evaluate(() =>
          __lagoonQA.warehouse().measureSquish(__lagoonQA.squishReviewMaterial),
        );
      if (!paws && w?.contacts.some((c) => c.kind === "paw")) {
        await frame("v19-paw-pressure");
        paws = true;
      }
      if (!body && w?.contacts.some((c) => c.kind === "body")) {
        await frame("v19-body-compression");
        body = true;
      }
      if ((paws || body) && !st.squish && w && !w.contacts.length) {
        released = true;
        await frame("v19-after-release");
        break;
      }
    }
    assert(paws || body, "actual native contact cycle recorded");
    assert(
      released,
      "native cat leaves the actual support and releases contacts",
    );
    await step(120);
    await frame("v19-recovery-2s");
    await step(480);
    await frame("v19-recovery-10s");
    await writeFile(
      join(review, "v19-cycle-result.json"),
      JSON.stringify({ paws, body, released, material: catMaterial }, null, 2),
    );
  }
  if (process.env.CHICHI_SQUISH_RECORD) {
    const hashes = [];
    const { createHash } = await import("node:crypto");
    for (let i = 0; i < 37; i++) {
      if (i) await advance(5);
      const name = `sequence-native-${String(i).padStart(3, "0")}`;
      const meta = await frame(name);
      const { readFile } = await import("node:fs/promises");
      const bytes = await readFile(join(review, name + ".png"));
      hashes.push({
        frame: i,
        physicsStep: i * 5,
        time: i / 12,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        nativePaws: meta.nativePaws,
      });
    }
    await writeFile(
      join(review, "native-sequence-frames.json"),
      JSON.stringify(
        {
          fps: 12,
          duration: 37 / 12,
          kind: "Actual native fixed-step game rendering; not wall-clock hardware FPS",
          frames: hashes,
        },
        null,
        2,
      ),
    );
  }

  await writeFile(
    join(review, "native-paw-contact-sequence.json"),
    JSON.stringify(await advance(12), null, 2),
  );
  await frame("one-squish-native-knead");
  if (process.env.CHICHI_SQUISH_MANUAL_AUDIT) {
    await activate("[data-warehouse-control]");
    let ready = false;
    const manualTrace = [];
    let lastManualState = null;
    for (let i = 0; i < 1600; i++) {
      const st = await advance(15);
      const key = [
        st.phase,
        st.manual,
        st.wanted,
        st.active,
        st.startFailure,
        st.squish,
      ].join(":");
      if (key !== lastManualState || i % 120 === 0) {
        manualTrace.push({ i, ...st });
        lastManualState = key;
        console.log("SQUISH_MANUAL_TRACE", JSON.stringify(manualTrace.at(-1)));
      }
      if (
        st.manual === "chichi" && st.active &&
        (desktop || (await page.locator(".chichi-walk-controls").isVisible()))
      ) {
        ready = true;
        break;
      }
    }
    await writeFile(
      join(review, "manual-handoff-trace.json"),
      JSON.stringify(
        {
          manualTrace,
          dom: await page.evaluate(() => {
            const e = document.querySelector(".chichi-walk-controls");
            return {
              hidden: e.hidden,
              display: getComputedStyle(e).display,
              coarse: matchMedia("(pointer:coarse)").matches,
            };
          }),
          errors,
          httpErrors,
        },
        null,
        2,
      ),
    );
    if (!ready) await frame("manual-handoff-failed");
    assert(
      ready,
      "actual UI starts existing native third-person controller after safe descent",
    );
    await page.evaluate(() => {
      __lagoonQA.oceanReviewCamera = null;
    });
    await advance(8);
    const floor = await page.evaluate(
      () => __lagoonQA.chichiCarrier.position.y,
    );
    const plan=await page.evaluate(()=>{
      const q=__lagoonQA,T=q.THREE,p=q.chichiCarrier.position,t=q.warehouse().interior.userData.toys.find(t=>t.userData.material===q.squishReviewMaterial).getWorldPosition(new T.Vector3()),forward=new T.Vector2(q.look.x-q.camera.position.x,q.look.z-q.camera.position.z).normalize(),side=new T.Vector2(forward.y,-forward.x),desired=new T.Vector2(t.x-p.x,t.z-p.z).normalize();
      const options=[['KeyW',1,0],['KeyS',-1,0],['KeyA',0,1],['KeyD',0,-1],['KeyW','KeyA',1,1],['KeyW','KeyD',1,-1],['KeyS','KeyA',-1,1],['KeyS','KeyD',-1,-1]];
      let best=null;for(const option of options){const f=option.at(-2),r=option.at(-1),v=forward.clone().multiplyScalar(f).addScaledVector(side,r).normalize(),score=v.dot(desired);if(!best||score>best.score)best={keys:option.slice(0,-2),score};}
      return{...best,from:p.toArray(),target:t.toArray(),cameraForward:forward.toArray(),policy:'Native WASD aims at actual toy from current authored AI exit yaw; no actor or camera coordinate mutation.'};
    });
    await writeFile(join(review,'manual-input-plan.json'),JSON.stringify(plan,null,2));
    let controlCdp;
    if (desktop) {
      for(const key of plan.keys)await page.keyboard.down(key);
      await page.keyboard.down("Space");
    } else {
      const points = await page.evaluate(keys =>
        [...keys.map(key=>'.chichi-walk-controls [data-walk-key="'+key+'"]'),"[data-warehouse-jump]"].map((s, i) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 51 + i };
        }),plan.keys,
      );
      controlCdp = await page.context().newCDPSession(page);
      await controlCdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: points,
      });
    }
    await advance(55);
    const air = await frame("manual-actual-jump");
    const height = await page.evaluate(
      () => __lagoonQA.chichiCarrier.position.y,
    );
    assert(
      height > floor + 2,
      "keyboard/touch produces real high jump, not a camera animation",
    );
    if (desktop) {
      for(const key of plan.keys)await page.keyboard.up(key);
      await page.keyboard.up("Space");
    } else {
      await controlCdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await controlCdp.detach();
    }
    await advance(70);
    const landingFrame = await frame("manual-soft-surface-landing");
    assert(landingFrame.audio.emitted > air.audio.emitted,
      "landing on the material emits an audible Warehouse cue");
    const landingCue = {
      butter: "butter-pressure", crunchy: "crunchy-beads", jelly: "jelly-impact",
      slime: "slime-stretch", giant: "giant-impact",
    }[catMaterial];
    if (landingCue) assert(
      landingFrame.audio.emittedByKind[landingCue] > air.audio.emittedByKind[landingCue],
      `landing on ${catMaterial} emits its own material sound`,
    );
    const landed = await page.evaluate(() => {
      const q = __lagoonQA,
        w = q.warehouse(),
        p = q.chichiCarrier.position,
        v = w.runtime.get("chichi");
      return {
        p: p.toArray(),
        manual: w.runtime.manual,
        wanted: v?.manualWanted,
        active: q.manualWalk().active,
        startFailure: q.manualWalk().startFailure,
        ground: (() => {
          const s = q.manualSurface(q.chichiCarrier.position, q.catRadius());
          return s ? { y: s.y, biome: s.biome } : null;
        })(),
        paws: w.pawDiagnostics,
        contacts: w.interior.userData.toys.reduce(
          (n, t) => n + t.userData.solver.contacts.size,
          0,
        ),
      };
    });
    await writeFile(join(review,'manual-landing-state.json'),JSON.stringify({floor,height,plan,landed},null,2));
    assert.equal(landed.manual, "chichi");
    assert(landed.contacts > 0, "manual actor actually loads soft surface");
    assert(landed.paws.every((p) => Math.abs(p.error) < 0.06));
    if (process.env.CHICHI_SQUISH_REPEAT_JUMP && desktop) {
      const repeated = [];
      for (let jump = 0; jump < 2; jump++) {
        await page.keyboard.down("Space");
        await advance(3);
        await page.keyboard.up("Space");
        let apex = -Infinity, minimumClearance = Infinity, supported = false;
        for (let i = 0; i < 18; i++) {
          const state = await advance(10);
          if (state.toySurface !== null) {
            const clearance = state.position[1] - state.toySurface;
            apex = Math.max(apex, clearance);
            minimumClearance = Math.min(minimumClearance, clearance);
          }
          supported ||= state.paws.some((p) => p.contact);
        }
        const state = await advance(25);
        const result = { jump: jump + 2, apex, minimumClearance,
          supported, finalClearance: state.position[1] - state.toySurface,
          pawContacts: state.paws.filter((p) => p.contact).length };
        repeated.push(result);
        await writeFile(join(review, "manual-repeated-jumps.json"), JSON.stringify(repeated, null, 2));
        assert(apex > 1, "repeated jump clears the same soft surface");
        assert(minimumClearance > -0.3, "repeated jump never tunnels through the toy");
        assert(result.pawContacts > 0, "repeated jump finishes supported");
      }
      await writeFile(join(review, "manual-repeated-jumps.json"), JSON.stringify(repeated, null, 2));
      await frame("manual-third-soft-landing");
    }
    await activate(".warehouse-access");
    await activate("[data-warehouse-return]");
    let released = false;
    for (let i = 0; i < 400; i++) {
      const st = await advance(15);
      if (st.manual !== "chichi") {
        released = true;
        break;
      }
    }
    assert(released, "return button releases after supported landing");
    await frame("manual-safe-release");
    await writeFile(
      join(review, "manual-native-result.json"),
      JSON.stringify(
        {
          passed: true,
          desktop,
          air,
          height,
          floor,
          landed,
          limitations:
            "Actual fixed-step native input/collision; not physical-device latency or FPS.",
        },
        null,
        2,
      ),
    );
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(httpErrors, []);
  await writeFile(
    join(review, "prototype-result.json"),
    JSON.stringify(
      {
        passed: true,
        desktop,
        pressed,
        recovered,
        actualInput: true,
        errors,
        httpErrors,
        limitations:
          "Stage-one single prop, not final interior/art or physical device FPS.",
      },
      null,
      2,
    ),
  );
  console.log("SQUISH_PROTOTYPE_NATIVE_PASS");
  if (process.env.CHICHI_SQUISH_AFTER_MATERIALS) {
    const { auditSquishMaterials } = await import(
      "./audit-squish-materials.mjs"
    );
    await auditSquishMaterials({ page, review, errors, httpErrors, desktop });
  }
  if (process.env.CHICHI_SQUISH_AFTER_BENCH) {
    const { auditSquishBench } = await import("./audit-squish-bench.mjs");
    await auditSquishBench({ page, review, errors, httpErrors, desktop });
  }
}
