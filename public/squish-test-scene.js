import * as T from "three";
import { createCat, animateCat, reactCat, disposeCat } from "./cat-model.js";
import { applyAtollSit } from "./atoll-slide-acting.js";
import { createSquishToy } from "./squish-model.js";
import { createSquishCatContacts } from "./squish-cat-contacts.js";
import { measureSquish } from "./squish-diagnostics.js";
import { WAREHOUSE_ACCESS as A } from "./warehouse-access-data.js";

// The actual interior root is A.foot + .36 above its authored floor.
export const SQUISH_TEST_FLOOR_Y = A.floor - (A.foot + 0.36);
export const SQUISH_TEST_CARRIER_GROUND_Y = SQUISH_TEST_FLOOR_Y + 0.012;

export const SQUISH_TEST_STATES = Object.freeze({
  foam: ["NORMAL", "PAW PRESS", "DEEP COMPRESSION", "SLOW RECOVERY"],
  jelly: ["NORMAL", "COMPRESSION", "WOBBLE", "RECOVERY"],
  slime: ["REST", "STRETCH", "TWIST / STRANDS", "MERGE / RELAX"],
  butter: ["INTACT", "STRONG COMPRESSION", "CRACKS", "LOCAL FRACTURE"],
  cloud: ["FLUFFY REST", "SOFT SINK", "WIDE COMPRESSION", "SLOW RECOVERY"],
  crunchy: ["FILLED REST", "PAW PRESS", "BEAD SHIFT", "GRADUAL REFILL"],
});
// Developer-only diagnostic bench, explicitly requested by V19. It never
// replaces a live toy/native actor, never mutates game saves or zone anchors.
// Six real solver models and ONE original-factory native rig, fixed seed/step.
export function createSquishTestScene({
  parent,
  container,
  environment,
  onCamera,
  onAudioCue = () => false,
  getAudioDiagnostics = () => null,
}) {
  const root = new T.Group();
  root.name = "V19 developer test bench · temporary";
  root.position.set(0, 0, -165);
  parent.add(root);
  const toys = Object.keys(SQUISH_TEST_STATES).map((material, i) => {
    const toy = createSquishToy({ material, shape: "cat" });
    toy.position.x = (i - 2) * 10;
    toy.userData.testId = "v19-test-" + material;
    toy.traverse((o) => {
      if (o.isMesh && o.material.isMeshStandardMaterial) {
        o.material.envMap = environment;
        o.material.envMapIntensity = material === "jelly" ? 1.5 : 1.05;
      }
    });
    root.add(toy);
    return toy;
  });
  // Developer-only supports terminate at each actual rendered rest bottom.
  // These six instances never attach to production toys or sector anchors.
  const plinthGeometry = new T.CylinderGeometry(3.4, 3.55, 1, 48),
    plinthMaterial = new T.MeshStandardMaterial({
      color: 0xf6eadc,
      roughness: 0.35,
      metalness: 0.25,
    }),
    plinths = new T.InstancedMesh(plinthGeometry, plinthMaterial, toys.length),
    plinthMatrix = new T.Matrix4();
  plinths.name = "Developer bench · six floor-supported plinths";
  plinths.castShadow = plinths.receiveShadow = true;
  for (let i = 0; i < toys.length; i++) {
    const toy = toys[i],
      source = toy.userData.sources[0];
    let bottom = Infinity;
    for (let j = 1; j < source.length; j += 3)
      bottom = Math.min(bottom, source[j]);
    const height = bottom - SQUISH_TEST_FLOOR_Y;
    plinthMatrix.makeScale(1, height, 1);
    plinthMatrix.setPosition(
      toy.position.x,
      SQUISH_TEST_FLOOR_Y + height / 2,
      0,
    );
    plinths.setMatrixAt(i, plinthMatrix);
  }
  plinths.instanceMatrix.needsUpdate = true;
  root.add(plinths);
  const debugGeometry = new T.SphereGeometry(0.045, 6, 4),
    debugNodeMaterial = new T.MeshBasicMaterial({ color: 0x36eaf5, depthTest: false }),
    debugContactMaterial = new T.MeshBasicMaterial({ color: 0xffc239, depthTest: false }),
    debugNodes = new T.InstancedMesh(debugGeometry, debugNodeMaterial, 1000),
    debugContacts = new T.InstancedMesh(debugGeometry, debugContactMaterial, 16),
    debugDummy = new T.Object3D();
  debugNodes.count = debugContacts.count = 0;
  debugNodes.frustumCulled = debugContacts.frustumCulled = false;
  debugNodes.renderOrder = debugContacts.renderOrder = 100;
  root.add(debugNodes, debugContacts);
  const butterToy = toys.find(toy => toy.userData.material === "butter");
  const originalButter = new T.Mesh(
    butterToy.userData.meshes[0].geometry.clone(),
    new T.MeshBasicMaterial({ color: 0x5eeaff, wireframe: true,
      transparent: true, opacity: 0.32, depthWrite: false }),
  );
  originalButter.name = "BUTTER PHYSICS INSPECTOR · original core surface";
  originalButter.visible = false;
  butterToy.add(originalButter);
  const loadGeometry = new T.BufferGeometry();
  loadGeometry.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(16 * 6), 3));
  loadGeometry.setDrawRange(0, 0);
  const loadVectors = new T.LineSegments(loadGeometry,
    new T.LineBasicMaterial({ color: 0xff6262, depthTest: false }));
  loadVectors.name = "BUTTER PHYSICS INSPECTOR · real paw load vectors";
  loadVectors.frustumCulled = false;
  loadVectors.visible = false;
  root.add(loadVectors);
  function refreshNativeWorld() {
    // updateWorldMatrix alone skips SkinnedMesh.updateMatrixWorld's attached
    // bindMatrixInverse refresh. CPU picking must match the next native draw.
    root.updateWorldMatrix(true, false);
    root.updateMatrixWorld(true);
  }
  const actor = createCat("happy"),
    carrier = new T.Group();
  carrier.add(actor);
  root.add(carrier);
  const contacts = createSquishCatContacts();
  const document = container.ownerDocument;
  const panel = document.createElement("div");
  panel.dataset.squishTest = "";
  panel.style.cssText =
    "position:absolute;left:8px;top:90px;max-width:85%;padding:8px;border-radius:10px;background:#1e163ce8;color:#fff;z-index:28;display:flex;gap:5px;flex-wrap:wrap";
  const label = document.createElement("strong");
  label.textContent = "V19 · тест фізики (тимчасовий стенд)";
  panel.append(label);
  const inspectorStatus = document.createElement("span");
  inspectorStatus.dataset.butterPhysicsInspector = "";
  inspectorStatus.hidden = true;
  panel.append(inspectorStatus);
  let butterInspector = false;
  let inspectorMetrics = null;
  let selected = "foam",
    cameraPreset = "full",
    time = 0,
    accumulator = 0,
    playing = false,
    steps = 0,
    temporal = null,
    nativeSlime = null;
  let cameraView = null;
  function updateDebug() {
    debugNodes.count = debugContacts.count = 0;
    originalButter.visible = butterInspector && selected === "butter";
    loadVectors.visible = originalButter.visible;
    inspectorStatus.hidden = !originalButter.visible;
    if (cameraPreset !== "debug" && !originalButter.visible) return;
    const toy = selectedToy(),
      solver = toy.userData.solver,
      x = toy.position.x;
    for (let i = 0; cameraPreset === "debug" && i < solver.count; i++) {
      debugDummy.position.set(x + solver.position[i * 3],
        solver.position[i * 3 + 1], solver.position[i * 3 + 2]);
      debugDummy.scale.setScalar(1);
      debugDummy.updateMatrix();
      debugNodes.setMatrixAt(i, debugDummy.matrix);
    }
    debugNodes.count = solver.count;
    if (cameraPreset !== "debug") debugNodes.count = 0;
    debugNodes.instanceMatrix.needsUpdate = true;
    const native = originalButter.visible
      ? contacts.diagnostics.filter(p => p.material === "butter") : [];
    let vectorCount = 0;
    const vectorPositions = loadGeometry.attributes.position.array;
    const markerContacts = originalButter.visible
      ? native.map(p => ({ force: p.force,
        point: root.worldToLocal(new T.Vector3(...p.point)).toArray(), physicalLoad: true }))
      : [...solver.contacts.values()];
    for (const contact of markerContacts) {
      if (debugContacts.count >= 16) break;
      debugDummy.position.set((originalButter.visible ? 0 : x) + contact.point[0],
        contact.point[1], contact.point[2]);
      debugDummy.scale.setScalar(2.5);
      debugDummy.updateMatrix();
      debugContacts.setMatrixAt(debugContacts.count++, debugDummy.matrix);
      if (originalButter.visible && contact.physicalLoad && vectorCount < 16) {
        const i = vectorCount++ * 6;
        vectorPositions.set([debugDummy.position.x, contact.point[1], contact.point[2],
          debugDummy.position.x, contact.point[1] - contact.force / 60,
          contact.point[2]], i);
      }
    }
    debugContacts.instanceMatrix.needsUpdate = true;
    loadGeometry.setDrawRange(0, vectorCount * 2);
    loadGeometry.attributes.position.needsUpdate = true;
    if (originalButter.visible) {
      const current = toy.userData.meshes[0].geometry.attributes.position.array;
      const rest = toy.userData.sources[0];
      let renderDisplacement = 0;
      for (let i = 0; i < current.length; i += 3)
        renderDisplacement = Math.max(renderDisplacement,
          Math.hypot(current[i] - rest[i], current[i + 1] - rest[i + 1],
            current[i + 2] - rest[i + 2]));
      const nativeLoad = native.reduce((sum, p) => sum + p.force, 0);
      const pawError = Math.max(0, ...native.map(p => Math.abs(p.error)));
      const solverState = solver.diagnostics();
      const coreCollider = native.length > 0 && native.every(p =>
        toy.userData.surfaceInfo(p.point[0], p.point[2])?.collider ===
        toy.userData.meshes[0].uuid);
      const fracture = toy.userData.butter?.diagnostics,
        audio = getAudioDiagnostics();
      inspectorMetrics = { nativePaws: native.length, nativeLoad,
        solverLoad: solverState.staticLoad,
        solverDisplacement: solverState.maxDeformation,
        renderDisplacement, pawError, coreCollider, fracture,
        plasticStrain: solverState.plasticStrain,
        lastPhysicsMs: solverState.lastPhysicsMs,
        audio };
      inspectorStatus.textContent = `Butter physics · лапи ${native.length} · ${nativeLoad.toFixed(1)} Н ` +
        `· етап ${fracture?.stage ?? 1}/12 ` +
        `· прогин ${fracture?.centerSink.toFixed(2) ?? "0"} м ` +
        `· пластика ${solverState.plasticStrain.toFixed(2)} ` +
        `· розломи ${fracture?.detached ?? 0}/${fracture?.angularCoverage ?? 0} секторів ` +
        `· підйом ${fracture?.maxFragmentLift.toFixed(2) ?? "0"} м ` +
        `· звук ${audio?.emitted ?? 0} · фізика ${solverState.lastPhysicsMs.toFixed(1)} мс ` +
        `· похибка лап ${pawError.toFixed(3)} м`;
    }
  }
  const button = (text, action, key) => {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = action;
    if (key) b.dataset.squishTestAction = key;
    panel.append(b);
    return b;
  };
  for (const id of Object.keys(SQUISH_TEST_STATES))
    button(id, () => select(id), id);
  for (const name of ["front", "side", "top", "close", "full", "debug"])
    button(name, () => setCameraPreset(name), "camera-" + name);
  button("▶ / Ⅱ", () => (playing = !playing), "play");
  button("↺", () => reset(), "reset");
  button("BUTTER PHYSICS INSPECTOR", () => {
    butterInspector = !butterInspector;
    updateDebug();
  }, "butter-physics-inspector");
  for (const [name, kind] of [["🔊 Butter press", "butter-pressure"],
    ["🔊 Microcrack", "butter-microcrack"],
    ["🔊 Shell snap", "butter-fracture"],
    ["🔊 Fragment settle", "butter-fragment-shift"],
    ["🔊 Core squish", "butter-core"],
    ["🔊 Release", "butter-release"]])
    button(name, () => onAudioCue(kind), `sound-${kind}`);
  button("🔊 TEST BUTTER ASMR", () => {
    const win = container.ownerDocument.defaultView;
    ["butter-pressure", "butter-microcrack", "butter-fracture",
      "butter-fragment-shift", "butter-core", "butter-release"]
      .forEach((kind, i) => win.setTimeout(() => onAudioCue(kind), i * 350));
  }, "sound-butter-sequence");
  const status = document.createElement("span");
  panel.append(status);
  container.append(panel);
  function selectedToy() {
    return toys.find((t) => t.userData.material === selected);
  }
  function isolateSelectedToy() {
    const index = toys.findIndex((t) => t.userData.material === selected);
    toys.forEach((toy, i) => { toy.visible = i === index; });
  }
  function focus() {
    isolateSelectedToy();
    const p = selectedToy().getWorldPosition(new T.Vector3());
    const position = [p.x, p.y, p.z];
    const view = {
      front: { eye: [0, 6.2, 10], target: [0, 2.4, 0], fov: 42 },
      side: { eye: [10, 5.2, 0], target: [0, 2.4, 0], fov: 42 },
      top: { eye: [0, 15, 0.01], target: [0, 2.4, 0], fov: 43 },
      close: { eye: [3.3, 5.8, 5.4], target: [0, 3.1, 0], fov: 39 },
      full: { eye: [6, 5.8, 9], target: [0, 2.4, 0], fov: 48 },
      debug: { eye: [7, 7.5, 9], target: [0, 2.4, 0], fov: 48 },
    }[cameraPreset];
    cameraView = {
      eye: view.eye.map((v, i) => v + position[i]),
      target: view.target.map((v, i) => v + position[i]),
      fov: view.fov,
      far: 20000,
    };
    onCamera(cameraView);
  }
  function setCameraPreset(name) {
    if (!["front", "side", "top", "close", "full", "debug"].includes(name)) return false;
    cameraPreset = name;
    focus();
    updateDebug();
    return true;
  }
  function reset() {
    temporal = null;
    nativeSlime = null;
    contacts.clear();
    for (const toy of toys) toy.userData.reset();
    time = 0;
    steps = 0;
    accumulator = 0;
    actor.visible = false;
    carrier.visible = true;
  }
  function select(material) {
    if (!SQUISH_TEST_STATES[material]) return false;
    reset();
    selected = material;
    focus();
    updateDebug();
    return true;
  }
  // Optional deterministic V22 audit mode: a static original-factory native
  // pose loads the same five actual cage/render meshes continuously. Times are
  // measured physics steps, never authored depth or carrier-height curves.
  function temporalPose() {
    const toy = selectedToy();
    contacts.restoreFrame();
    animateCat(actor, 0, false, false);
    reactCat(actor, { ride: true }, false);
    applyAtollSit(actor, { ride: true }, false);
    actor.visible = true;
    carrier.rotation.y = 0.1;
    if (temporal.loading) {
      const world = root.localToWorld(new T.Vector3(toy.position.x, 0, 0));
      const surface = toy.userData.surface(world.x, world.z);
      const local = root.worldToLocal(
        new T.Vector3(world.x, surface ?? world.y, world.z),
      );
      carrier.position.set(toy.position.x, local.y + 0.012, 0);
      refreshNativeWorld();
      contacts.collect(
        "v22-temporal-native",
        actor,
        carrier,
        toy,
        time,
        false,
        { state: "ManualWalk", blend: 1, impact: 0 },
      );
    } else {
      const age = time - temporal.releaseTime;
      carrier.position.set(
        toy.position.x,
        Math.max(
          SQUISH_TEST_CARRIER_GROUND_Y,
          temporal.releaseY + 3.8 * age - 4.905 * age * age,
        ),
        Math.min(4.5, age * 3),
      );
      if (carrier.position.y > SQUISH_TEST_CARRIER_GROUND_Y + 1e-6)
        reactCat(actor, { ride: true, paw: 0.2, hindTuck: 0.15 }, false);
      refreshNativeWorld();
    }
  }
  function fixedTemporal() {
    time += 1 / 60;
    steps++;
    temporalPose();
    contacts.flush(1 / 60, toys);
    updateDebug();
    status.textContent = `${selected}: V22 ${temporal.loading ? "STATIC NATIVE LOAD" : "RELEASE / RECOVERY"} · ${time.toFixed(2)}s`;
  }
  function startTemporal(material) {
    if (!select(material)) return false;
    temporal = { loading: true, releaseTime: null, releaseY: 0 };
    temporalPose();
    // Register actual original skinned paw contacts at t=0, without advancing
    // a fixed step. The first captured frame is the true undeformed cage.
    contacts.flush(0, toys);
    updateDebug();
    return true;
  }
  function releaseTemporal() {
    if (!temporal || !temporal.loading) return false;
    temporal.loading = false;
    temporal.releaseTime = time;
    temporal.releaseY = carrier.position.y;
    contacts.clear();
    return true;
  }
  function fixed() {
    if (temporal) {
      fixedTemporal();
      return;
    }
    if (nativeSlime) {
      fixedNativeSlime();
      return;
    }
    const toy = selectedToy(),
      u = toy.userData,
      s = u.solver;
    time += 1 / 60;
    steps++;
    contacts.restoreFrame();
    const state = time < 1 ? 0 : time < 3 ? 1 : time < 5 ? 2 : 3;
    status.textContent = `${selected}: ${SQUISH_TEST_STATES[selected][state]} · ${time.toFixed(2)}s`;
    animateCat(actor, time, false, false);
    carrier.position.set(toy.position.x, 0.012, 0);
    carrier.rotation.y = 0.1;
    let grounded = time >= 1 && time < 5;
    let reaction = { ride: true },
      acting = { state: "PawPress", blend: 1 };
    if (selected === "foam" || selected === "cloud") {
      const body = time >= 3 && time < 5;
      reaction = body
        ? { ride: true, waterProne: 0.75, eyeClose: 0.65 }
        : { ride: true };
      acting = {
        state: body ? "RelaxedSquishRest" : "DoublePawPress",
        blend: 1,
        bodyContact: body,
      };
    }
    if (selected === "jelly" && time >= 1 && time < 5) {
      const phase = (time - 1) % 1.2,
        vy = 4.905,
        flight = Math.max(0, phase - 0.2);
      const height = Math.max(0, vy * flight - 4.905 * flight * flight);
      grounded = phase < 0.2 || height < 0.025;
      carrier.position.y += height;
      acting = { state: "JellyBounce", blend: 1, impact: grounded ? vy : 0 };
    }
    if (selected === "slime" && time >= 1 && time < 5) {
      const twist = time >= 3,
        angle = Math.max(0, time - 3) * 0.65;
      s.setContact("test-grip", {
        kind: twist ? "twist" : "stretch",
        // Withdraw from the camera-facing skin so the fixed front QA view
        // can actually inspect the physical strands.
        point: [0.8, 3.1, 1.0],
        displacement: [0.6, Math.min(1.5, (time - 1) * 0.75), 1.35],
        twist: twist ? angle : 0,
        force: 100,
        radius: 1.1,
        duration: time - 1,
      });
      acting = { state: twist ? "SquishTwist" : "SlimeStretch", blend: 1 };
    } else s.release("test-grip");
    // Butter's validation must show the actual cat load. The former extra
    // 125 N test-pressure hid failures in the native paw → solver chain.
    if (selected === "butter") s.release("test-pressure");
    if (time >= 5) {
      // One native model physically leaves along a true gravity arc. It never
      // writes a teleport into player state; this is an isolated test actor.
      const age = Math.min(1.2, time - 5),
        top =
          u.surface(
            toy.getWorldPosition(new T.Vector3()).x,
            toy.getWorldPosition(new T.Vector3()).z,
          ) - toy.getWorldPosition(new T.Vector3()).y;
      carrier.position.z = age * 4;
      carrier.position.y = Math.max(0, top + 3 * age - 4.905 * age * age);
      actor.visible = time < 7;
      if (selected === "slime") u.coalescence?.merge();
    } else {
      actor.visible = time >= 1;
      const p = root.localToWorld(new T.Vector3(toy.position.x, 0, 0));
      const top = u.surface(p.x, p.z);
      const local = root.worldToLocal(new T.Vector3(p.x, top ?? p.y, p.z));
      carrier.position.y += local.y;
    }
    reactCat(actor, reaction, false);
    applyAtollSit(actor, reaction, false);
    refreshNativeWorld();
    if (grounded)
      contacts.collect(
        "v19-test-native",
        actor,
        carrier,
        toy,
        time,
        false,
        acting,
      );
    contacts.flush(1 / 60, toys);
    updateDebug();
  }
  function startNativeSlimePull() {
    select("slime");
    nativeSlime = { frames: 0, attachedFrames: 0, peakLength: 0, tears: 0 };
    actor.visible = true;
    return true;
  }
  function fixedNativeSlime() {
    const toy = selectedToy(), u = toy.userData,
      frame = nativeSlime.frames++;
    time = frame / 60;
    steps++;
    contacts.restoreFrame();
    animateCat(actor, 0, false, false);
    carrier.rotation.y = 0;
    const centre = root.localToWorld(new T.Vector3(toy.position.x, 0, 0)),
      surface = u.surface(centre.x, centre.z),
      local = root.worldToLocal(new T.Vector3(centre.x, surface ?? centre.y, centre.z));
    carrier.position.set(toy.position.x, local.y + 0.012, 0);
    refreshNativeWorld();
    const state = frame < 60 ? "Stand" : frame < 160 ? "SlimeStickyPaw" : "ManualWalk";
    contacts.collect("v23-native-slime", actor, carrier, toy,
      Math.max(0, (frame - 60) / 60), false, { state, blend: 1 });
    contacts.flush(1 / 60, toys);
    const strand = u.filaments.diagnostics;
    if (strand.filaments.some((f) => f.nativePaw && !f.releasing))
      nativeSlime.attachedFrames++;
    nativeSlime.peakLength = Math.max(nativeSlime.peakLength,
      ...strand.filaments.map((f) => f.length));
    nativeSlime.tears = strand.tears;
    status.textContent = `slime native paw: ${state} · ${time.toFixed(2)}s`;
    updateDebug();
  }
  reset();
  return {
    root,
    toys,
    actor,
    carrier,
    select,
    reset,
    focus,
    setCameraPreset,
    get cameraView() {
      return cameraView && { eye: [...cameraView.eye], target: [...cameraView.target], fov: cameraView.fov };
    },
    startTemporal,
    releaseTemporal,
    startNativeSlimePull,
    setPlaying(value) {
      playing = !!value;
    },
    advanceFixed(frames) {
      for (let i = 0; i < Math.min(6000, Math.max(0, frames)); i++) fixed();
    },
    update(dt) {
      root.visible = parent.visible;
      panel.hidden = !root.visible;
      if (!playing || !root.visible) return;
      accumulator += Math.min(0.1, dt);
      let n = 0;
      while (accumulator >= 1 / 60 && n++ < 6) {
        accumulator -= 1 / 60;
        fixed();
      }
    },
    get diagnostics() {
      return {
        seed: 4419,
        fixedStep: 1 / 60,
        steps,
        time,
        selected,
        playing,
        floor: {
          localY: SQUISH_TEST_FLOOR_Y,
          worldY: root.localToWorld(new T.Vector3(0, SQUISH_TEST_FLOOR_Y, 0)).y,
          carrierGroundLocalY: SQUISH_TEST_CARRIER_GROUND_Y,
        },
        temporal: temporal
          ? { ...temporal, actorPosition: carrier.position.toArray() }
          : null,
        nativeSlime: nativeSlime ? { ...nativeSlime } : null,
        nativePaws: contacts.diagnostics,
        butterInspector: inspectorMetrics,
        nativeActor:
          "original createCat factory; isolated temporary test actor, not player replacement",
        materials: toys.map(measureSquish),
      };
    },
    dispose() {
      contacts.clear();
      disposeCat(actor);
      for (const toy of toys) toy.userData.dispose();
      plinthGeometry.dispose();
      plinthMaterial.dispose();
      debugGeometry.dispose();
      debugNodeMaterial.dispose();
      debugContactMaterial.dispose();
      originalButter.geometry.dispose();
      originalButter.material.dispose();
      loadGeometry.dispose();
      loadVectors.material.dispose();
      root.removeFromParent();
      panel.remove();
    },
  };
}
