import * as T from "three";
import { SQUISH_CAT_MASS, nativeCatCenterOfMass, distributeSupportLoad } from "./squish-support-load.js";
// Contact markers are sampled from the approved SKINNED paw vertices. Original
// vertex buffers/anatomy are never edited. Native animateCat resets the small
// leg-height correction on the next frame and on cancellation.
const markers = new WeakMap();
function refresh(model) {
  model.updateWorldMatrix(true, false);
  model.updateMatrixWorld(true);
}
function pawMarkers(model) {
  if (markers.has(model)) return markers.get(model);
  const list = [];
  for (const [index, leg] of (model.userData.legs || []).entries()) {
    let mesh,
      vertex = 0,
      min = Infinity;
    leg.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i++)
        if (p.getY(i) < min) {
          min = p.getY(i);
          mesh = o;
          vertex = i;
        }
    });
    if (mesh)
      list.push({
        index,
        leg,
        mesh,
        vertex,
        point: new T.Vector3(),
        previous: new T.Vector3(),
        initialized: false,
        adhesion: {
          phase: "idle", anchor: new T.Vector3(), end: new T.Vector3(),
          root: new T.Vector3(), previousEnd: new T.Vector3(),
          sample: new Float64Array(3),
          force: 0, shakeTime: 0, detached: false,
        },
        jellyGrip: { attached: false, age: 0, anchor: new T.Vector3(), end: new T.Vector3() },
      });
  }
  const body = model.userData.body;
  if (body?.isMesh) {
    let index = 0,
      min = Infinity;
    const p = body.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) < min) {
        min = p.getY(i);
        index = i;
      }
    list.body = { mesh: body, vertex: index, point: new T.Vector3() };
  }
  list.supportOffset = 0;
  list.supports = [];
  list.withdrawal = list.find((p) => p.leg.position.z > 0 && p.leg.position.x < 0);
  markers.set(model, list);
  return list;
}
export function createSquishCatContacts() {
  const pending = [],
    activeKeys = new Map(),
    diagnostic = [],
    oriented = new Map(),
    landingStates = new WeakMap();
  let frameIndex = 0;
  function restore(model) {
    const q = oriented.get(model);
    if (q) {
      model.quaternion.copy(q);
      oriented.delete(model);
    }
  }
  function restoreFrame() {
    for (const [model, q] of oriented) model.quaternion.copy(q);
    oriented.clear();
  }
  const measure = (p) => {
    p.mesh.getVertexPosition(p.vertex, p.point);
    p.mesh.localToWorld(p.point);
    return p.point;
  };
  function collect(id, model, carrier, toy, age, reduced = false, acting = {}) {
    restore(model);
    if (pending.length >= 8) return;
    const paws = pawMarkers(model);
    if (!paws.length) return;
    const state = acting.state || "AlternatingKnead",
      blend = acting.blend ?? 1;
    if (acting.bodyContact) carrier.position.y += paws.supportOffset;
    else if (state === "StandRelease") {
      if (paws.supportState !== state)
        paws.transitionOffset = paws.supportOffset;
      paws.supportOffset =
        (paws.transitionOffset || 0) * (acting.supportBlend || 0);
      carrier.position.y += paws.supportOffset;
    } else paws.supportOffset = 0;
    paws.supportState = state;
    for (const p of paws) {
      const front = p.leg.position.z > 0,
        left = p.leg.position.x < 0;
      let lift = 0;
      const adhesive = p === paws.withdrawal && state === "SlimeStickyPaw" &&
        !reduced && toy.userData.solver.dynamicProfile.surfaceAdhesion > 0;
      if (!adhesive) {
        p.adhesion.phase = "idle";
        p.adhesion.force = 0;
      }
      if (front && !reduced && !acting.bodyContact) {
        const phase =
          age * (state === "SoftKnead" ? 2.5 : 4.5) + (left ? 0 : Math.PI);
        if (["AlternatingKnead", "SoftKnead"].includes(state))
          lift = Math.max(0, Math.sin(phase)) * 0.12;
        else if (state === "PawPress")
          lift = left ? Math.max(0, Math.sin(age * 2.4)) * 0.14 : 0;
        else if (state === "DoublePawPress")
          lift = Math.max(0, Math.sin(age * 2.4)) * 0.12;
        else if (
          ["SlimePull", "SlimeStretch", "PawShake"].includes(
            state,
          )
        ) {
          lift =
            Math.max(
              0,
              Math.sin(
                age * (state === "PawShake" ? 20 : 1.7) + (left ? 0 : Math.PI),
              ),
            ) * 0.12;
          p.leg.rotation.x -= Math.sin(age * 1.7) * 0.13 * blend;
        } else if (["SquishTwist", "SlimeFold"].includes(state))
          p.leg.rotation.z +=
            (left ? 1 : -1) * Math.sin(age * 1.6) * 0.15 * blend;
      }
      // Native limb lift meets local adhesion only while withdrawing from
      // immersed slime. This finite resistance never blocks manual control.
      const priorContact = toy.userData.solver.contacts.get(
        id + ":paw:" + p.index,
      );
      const immersed = priorContact?.dynamic?.accumulatedCreep || 0;
      const adhesion = toy.userData.solver.dynamicProfile.surfaceAdhesion;
      p.stickyResistance = adhesion * immersed;
      p.swing = (lift * blend) / (1 + 4 * p.stickyResistance);
      if (adhesive) {
        // One native front paw withdraws; the other three retain the full
        // compressive COM load. A detached paw shakes only after real tension.
        const a = p.adhesion;
        p.swing = Math.min(0.75, Math.max(0, age) * 0.85) /
          (1 + 3 * p.stickyResistance + a.force / 10);
        if (a.phase === "shake") {
          const fade = Math.max(0, 1 - a.shakeTime / 0.55);
          p.leg.rotation.x += Math.sin(a.shakeTime * 24) * 0.22 * fade;
          p.swing += Math.sin(a.shakeTime * 24) * 0.018 * fade;
        }
      }
      p.withdrawal = adhesive;
      p.leg.position.y += p.swing;
    }
    refresh(model);
    pending.push({ id, model, carrier, toy, age, paws, acting, reduced });
  }
  function flush(dt, toys) {
    diagnostic.length = 0;
    frameIndex++;
    const nextKeys = new Map();
    for (const v of pending) {
      const landing = landingStates.get(v.model) || {
        value: 0,
        frame: -2,
        event: 0,
      };
      const impactSpeed = Math.max(0, v.acting.impact || 0);
      const newLanding =
        impactSpeed > 0.2 &&
        (landing.frame < frameIndex - 1 || impactSpeed > landing.value + 0.2);
      if (newLanding) landing.event++;
      landing.value = impactSpeed;
      landing.frame = frameIndex;
      landingStates.set(v.model, landing);
      if (v.acting.state === "ManualWalk") {
        const x = v.carrier.position.x,
          z = v.carrier.position.z,
          h = 0.28,
          centre = v.toy.userData.surface(x, z),
          xp = v.toy.userData.surface(x + h, z),
          xm = v.toy.userData.surface(x - h, z),
          zp = v.toy.userData.surface(x, z + h),
          zm = v.toy.userData.surface(x, z - h);
        if (centre !== null) {
          const dx =
              xp !== null && xm !== null
                ? (xp - xm) / (2 * h)
                : xp !== null
                  ? (xp - centre) / h
                  : xm !== null
                    ? (centre - xm) / h
                    : 0,
            dz =
              zp !== null && zm !== null
                ? (zp - zm) / (2 * h)
                : zp !== null
                  ? (zp - centre) / h
                  : zm !== null
                    ? (centre - zm) / h
                    : 0,
            normal = new T.Vector3(-dx, 1, -dz)
              .normalize()
              .applyQuaternion(
                v.carrier.getWorldQuaternion(new T.Quaternion()).invert(),
              ),
            tilt = new T.Quaternion().setFromUnitVectors(
              new T.Vector3(0, 1, 0),
              normal,
            ),
            angle = 2 * Math.acos(T.MathUtils.clamp(tilt.w, -1, 1));
          if (angle > 0.55) tilt.slerp(new T.Quaternion(), 1 - 0.55 / angle);
          oriented.set(v.model, v.model.quaternion.clone());
          v.model.quaternion.premultiply(tilt);
          refresh(v.model);
        }
      }
      const solver = v.toy.userData.solver,
        keys = nextKeys.get(solver) || [];
      nextKeys.set(solver, keys);
      if (v.acting.bodyContact && v.paws.body) {
        const b = v.paws.body;
        measure(b);
        const surface = v.toy.userData.surface(b.point.x, b.point.z);
        if (surface !== null) {
          const adjust = T.MathUtils.clamp(surface - b.point.y, -0.16, 0.16);
          v.paws.supportOffset += adjust;
          v.carrier.position.y += adjust;
          refresh(v.model);
          measure(b);
          const local = v.toy.worldToLocal(b.point.clone()),
            key = v.id + ":body";
          solver.setContact(key, {
            kind: "body",
            point: [
              local.x,
              v.toy.userData.restSurfaceHeight(local.x, local.z),
              local.z,
            ],
            displacement: [0, -0.5, 0],
            radius: 1,
            force: SQUISH_CAT_MASS * 9.81,
            physicalLoad: true,
            contactArea: 0.22,
            submergedArea: 0.018,
            effectiveMass: SQUISH_CAT_MASS,
            impactVelocity: newLanding ? impactSpeed : 0,
            impactId: landing.event,
            catId: v.id,
            squishId: v.toy.uuid,
            limbId: "body",
            targetCompressionRatio: 0.17,
          });
          keys.push(key);
          diagnostic.push({
            id: v.id,
            kind: "body",
            point: b.point.toArray(),
            surface,
            error: b.point.y - surface,
            force: SQUISH_CAT_MASS * 9.81,
            material: v.toy.userData.material,
          });
        }
        continue;
      }
      const supports = v.paws.supports;
      supports.length = 0;
      const supportReach = v.toy.userData.material === "foam" ? 0.32 : 0.13;
      for (const p of v.paws) {
        measure(p);
        p.supportShare = 0;
        p.supportHit = v.toy.userData.surfaceInfo(p.point.x, p.point.z);
        const risingJellyToe = v.toy.userData.material === "jelly" &&
          v.acting.state === "ManualWalk" && v.acting.walking &&
          !v.reduced && p.leg.position.z > 0 &&
          p.supportHit && p.point.y - p.supportHit.y > 0.025;
        if (p.swing <= 0.04 && p.supportHit &&
          p.point.y - p.supportHit.y <= supportReach &&
          !risingJellyToe && !p.jellyGrip.attached)
          supports.push(p);
      }
      distributeSupportLoad(supports, nativeCatCenterOfMass(v.model));
      let supportAlignment = 0;
      for (const p of supports) supportAlignment += p.supportHit.y - p.point.y;
      supportAlignment = T.MathUtils.clamp(supportAlignment / Math.max(1, supports.length), -0.16, 0.16);
      for (const p of v.paws) {
        const hit = p.supportHit;
        const target = hit?.y ?? null;
        const a = p.adhesion, adhesionKey = v.id + ":adhesion:paw:" + p.index,
          prior = solver.contacts.get(v.id + ":paw:" + p.index),
          tether = solver.contacts.get(adhesionKey);
        const poolAvailable = v.toy.userData.filaments?.canAttachNative(adhesionKey);
        if (a.phase === "attached" && !poolAvailable && tether && !tether.torn && !a.detached) {
          a.phase = "released";
          a.force = 0;
        }
        if (a.phase === "attached" && (!tether || tether.torn || a.detached)) {
          a.phase = "shake";
          a.shakeTime = 0;
          a.force = 0;
        }
        if (a.phase === "shake") {
          a.shakeTime += Math.min(Math.max(0, dt), 1 / 15);
          if (a.shakeTime >= 0.55) a.phase = "released";
        }
        let otherAttachment = false;
        for (const [key, c] of solver.contacts)
          if (key !== adhesionKey && c.nativePawAttachment && !c.torn) otherAttachment = true;
        if (p.withdrawal && poolAvailable && !otherAttachment && a.phase === "idle" && p.swing > 0.04 && prior?.physicalLoad &&
          prior.dynamic.equilibriumDepth + prior.dynamic.accumulatedCreep > 0.008) {
          a.anchor.fromArray(prior.point);
          a.phase = "attached";
          a.detached = false;
          a.restLength = 0.08;
          a.force = 0;
          v.toy.worldToLocal(a.previousEnd.copy(p.point));
          // Free ONLY this actually lifted paw's former pressure slot before
          // acquiring its tensile slot. Never displace another planted contact
          // at the unchanged 16-contact cap.
          solver.release(v.id + ":paw:" + p.index);
        }
        if (p.withdrawal && a.phase === "attached") {
          // Predict only the existing support conformance performed below;
          // resetting a carrier to its centre height must not become tensile
          // velocity. The final endpoint is remeasured from skin after IK.
          a.end.copy(p.point);
          a.end.y += supportAlignment;
          v.toy.worldToLocal(a.end);
          v.toy.localToWorld(a.root.copy(a.anchor));
          const anchorHit = v.toy.userData.surfaceInfo(a.root.x, a.root.z);
          if (anchorHit) v.toy.worldToLocal(a.root.copy(anchorHit.point));
          else {
            solver.sample(a.anchor.x, a.anchor.y, a.anchor.z, a.sample);
            a.root.fromArray(a.sample);
          }
          const length = a.root.distanceTo(a.end),
            speed = a.end.distanceTo(a.previousEnd) / Math.max(1 / 120, Math.min(dt, 1 / 15)),
            extension = Math.max(0, length - a.restLength),
            tension = solver.dynamicProfile.surfaceAdhesion * (20 * extension + 0.12 * speed),
            maximum = 8 * solver.dynamicProfile.surfaceAdhesion;
          a.force = Math.min(maximum, tension);
          a.maximumForce = maximum;
          a.previousEnd.copy(a.end);
          if (length > 0.025) {
            const accepted = solver.setContact(adhesionKey, {
              kind: "stretch", point: a.anchor.toArray(),
              displacement: [a.end.x - a.anchor.x, a.end.y - a.anchor.y, a.end.z - a.anchor.z],
              radius: 0.35, force: a.force, physicalLoad: false,
              effectiveMass: 0, impactVelocity: 0, supportShare: 0,
              catId: v.id, limbId: "paw:" + p.index, squishId: v.toy.uuid,
            });
            const c = solver.contacts.get(adhesionKey);
            if (accepted && c) {
              c.nativePawAttachment = a;
              a.contact = c;
              keys.push(adhesionKey);
            } else {
              a.phase = "released";
              a.force = 0;
            }
          }
        }
        // The original skinned front toe lifts a small patch of Jelly while
        // walking. Keep it in the same finite contact pool and release on the
        // next swing; no extra cat rig, invisible collider or rope is created.
        const jelly = p.jellyGrip,
          jellyKey = v.id + ":jelly:paw:" + p.index,
          toeLift = target === null ? Infinity : p.point.y - target,
          canGripJelly = v.toy.userData.material === "jelly" &&
            v.acting.state === "ManualWalk" && v.acting.walking &&
            !v.reduced && p.leg.position.z > 0;
        if (!jelly.attached && canGripJelly && prior?.physicalLoad &&
          p.initialized && toeLift > 0.025 && toeLift < 0.2) {
          jelly.anchor.fromArray(prior.point);
          jelly.attached = true;
          jelly.age = 0;
          solver.release(v.id + ":paw:" + p.index);
        }
        if (jelly.attached) {
          jelly.age += Math.min(Math.max(dt, 0), 1 / 15);
          if (!canGripJelly || target === null || toeLift > 0.36 ||
            toeLift < -0.08 || (jelly.age > 0.05 && toeLift < 0.015) ||
            jelly.age > 0.34) {
            jelly.attached = false;
          } else {
            v.toy.worldToLocal(jelly.end.copy(p.point));
            const extension = Math.max(0, toeLift),
              force = Math.min(42, 18 + extension * 100),
              accepted = solver.setContact(jellyKey, {
                kind: "stretch", point: jelly.anchor.toArray(),
                displacement: [
                  T.MathUtils.clamp(jelly.end.x - jelly.anchor.x, -0.15, 0.15),
                  T.MathUtils.clamp(jelly.end.y - jelly.anchor.y, -0.25, 0.34),
                  T.MathUtils.clamp(jelly.end.z - jelly.anchor.z, -0.15, 0.15),
                ],
                radius: 0.7, force, physicalLoad: false,
                effectiveMass: 0, impactVelocity: 0, supportShare: 0,
                catId: v.id, limbId: "jelly:paw:" + p.index,
                squishId: v.toy.uuid,
              });
            if (accepted) {
              const grip = solver.contacts.get(jellyKey);
              grip.jellyGrip = { x: jelly.anchor.x, z: jelly.anchor.z, extension };
              keys.push(jellyKey);
            } else jelly.attached = false;
          }
        }
        if (p.swing > 0.04 || target === null ||
          p.point.y - target > supportReach || jelly.attached) {
          p.initialized = false;
          p.grip = null;
          continue;
        }
        const local = v.toy.worldToLocal(p.point.clone()),
          [sx, sy, sz] = solver.size,
          y = v.toy.userData.restSurfaceHeight(local.x, local.z),
          velocity = p.initialized
            ? p.point
                .clone()
                .sub(p.previous)
                .multiplyScalar(1 / Math.max(dt, 1 / 120))
            : new T.Vector3();
        p.contactAge = p.initialized ? (p.contactAge || 0) + dt : 0;
        p.previous.copy(p.point);
        p.initialized = true;
        // Weight remains N throughout contact. Landing velocity becomes an
        // independently queued N*s event, once per contact, at the fixed step.
        const force = SQUISH_CAT_MASS * 9.81 * p.supportShare,
          key = v.id + ":paw:" + p.index;
        // Continuous planted constraints preserve viscous filtering. Tangential
        // load follows actual toe movement, not an unrelated age-based sine.
        if (!p.grip || p.toy !== v.toy) p.grip = local.clone();
        p.toy = v.toy;
        const shear = local.clone().sub(p.grip);
        shear.y = 0;
        shear.clampLength(0, 0.38);
        p.force = force;
        const localNormal = hit.normal
          .clone()
          .applyMatrix3(
            new T.Matrix3().setFromMatrix4(v.toy.matrixWorld).transpose(),
          )
          .normalize();
        solver.setContact(key, {
          kind: ["SlimePull", "SlimeStretch"].includes(
            v.acting.state,
          )
            ? "stretch"
            : v.acting.state === "SquishTwist"
              ? "twist"
              : "paw",
          point: [local.x, y, local.z],
          normal: localNormal.toArray(),
          displacement: [
            shear.x - localNormal.x * 0.45,
            -localNormal.y * 0.45,
            shear.z - localNormal.z * 0.45,
          ],
          footprintRadius: v.toy.userData.material === "foam"
            ? 0.28
            : Math.sqrt(0.035 / Math.PI) * 1.8,
          orientation: v.carrier.rotation.y,
          // Material-specific transmission through the coarse cage. The
          // actual paw pressure area remains 0.035 m² below; spreading its
          // effect over more cage nodes does not manufacture extra force.
          radius: solver.dynamicProfile.contactRadius,
          force,
          physicalLoad: true,
          contactArea: 0.035,
          submergedArea: 0.0025,
          effectiveMass: SQUISH_CAT_MASS * p.supportShare,
          impactVelocity: newLanding ? impactSpeed : 0,
          impactId: landing.event,
          catId: v.id,
          squishId: v.toy.uuid,
          limbId: "paw:" + p.index,
          duration: p.contactAge,
          penetration: Math.max(0, target - p.point.y),
          supportShare: p.supportShare,
          targetCompressionRatio: (v.acting.impact || 0) > 2 ? 0.25 : 0.075,
          velocity: velocity.toArray(),
        });
        keys.push(key);
      }
    }
    for (const [solver, keys] of activeKeys)
      for (const key of keys)
        if (!nextKeys.get(solver)?.includes(key)) solver.release(key);
    activeKeys.clear();
    for (const [solver, keys] of nextKeys) activeKeys.set(solver, keys);
    for (const toy of toys) {
      toy.userData.preparePhysics?.();
      toy.userData.solver.step(dt);
      toy.userData.update(dt);
    }
    for (const v of pending) {
      if (v.acting.bodyContact) {
        const body = v.paws.body;
        if (body) {
          measure(body);
          const target = v.toy.userData.surface(body.point.x, body.point.z);
          if (target !== null) {
            const adjust = T.MathUtils.clamp(
              target - body.point.y,
              -0.12,
              0.12,
            );
            v.paws.supportOffset += adjust;
            v.carrier.position.y += adjust;
            refresh(v.model);
            measure(body);
            const d = diagnostic.find(
              (d) => d.id === v.id && d.kind === "body",
            );
            if (d) {
              d.point = body.point.toArray();
              d.surface = target;
              d.error = body.point.y - target;
            }
          }
        }
        for (const p of v.paws) {
          p.initialized = false;
          p.grip = null;
        }
        continue;
      }
      let sum = 0,
        n = 0;
      for (const p of v.paws) {
        if (p.swing > 0.04) continue;
        measure(p);
        const y = v.toy.userData.surface(p.point.x, p.point.z);
        if (y !== null) {
          sum += y - p.point.y;
          n++;
        }
      }
      if (n) v.carrier.position.y += T.MathUtils.clamp(sum / n, -0.16, 0.16);
      refresh(v.model);
      for (const p of v.paws) {
        if (p.swing > 0.04) continue;
        measure(p);
        const hit = v.toy.userData.surfaceInfo(p.point.x, p.point.z);
        if (!hit) continue;
        const y = hit.y, m = v.model.matrixWorld.elements,
          scale = Math.max(0.1, Math.hypot(m[4], m[5], m[6])),
          axisNormal = hit.normal.x * m[4] + hit.normal.y * m[5] + hit.normal.z * m[6];
        // Leg local Y is tilted with the original model. Meet the actual
        // triangle plane along that axis, including its horizontal toe motion.
        p.leg.position.y += T.MathUtils.clamp(
          ((y - p.point.y) * hit.normal.y) / Math.max(0.2 * scale, axisNormal),
          -(v.toy.userData.material === "jelly" ? 0.24 : 0.14) / scale,
          (v.toy.userData.material === "jelly" ? 0.24 : 0.14) / scale,
        );
        refresh(v.model);
        measure(p);
        const finalY = v.toy.userData.surface(p.point.x, p.point.z) ?? y;
        diagnostic.push({
          id: v.id,
          paw: p.index,
          point: p.point.toArray(),
          surface: finalY,
          error: p.point.y - finalY,
          contact: Math.abs(p.point.y - finalY) < 0.13,
          force: p.force ?? 22,
          area: 0.035,
          stickyResistance: p.stickyResistance || 0,
          material: v.toy.userData.material,
        });
      }
      // Carrier/other-paw conformance above can move the lifted toe too. Pin
      // the existing rope's native endpoint to its final same-frame skin pose.
      const withdrawal = v.paws.withdrawal;
      if (withdrawal?.adhesion.phase === "attached") {
        measure(withdrawal);
        v.toy.worldToLocal(withdrawal.adhesion.end.copy(withdrawal.point));
        withdrawal.adhesion.previousEnd.copy(withdrawal.adhesion.end);
      }
    }
    for (const toy of toys) toy.userData.filaments?.syncNativeEndpoints();
    pending.length = 0;
  }
  return {
    collect,
    flush,
    restoreFrame,
    get diagnostics() {
      return diagnostic;
    },
    clear() {
      restoreFrame();
      for (const [s, keys] of activeKeys)
        for (const key of keys) s.release(key);
      activeKeys.clear();
      pending.length = 0;
      diagnostic.length = 0;
    },
  };
}
