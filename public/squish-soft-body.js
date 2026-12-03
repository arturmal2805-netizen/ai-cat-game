import { squishMaterial } from "./squish-materials.js";
import {
  dynamicSquishProfile,
  materialLoadDepth,
  createDynamicContactState,
} from "./squish-dynamic-material.js";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// A small volumetric XPBD cage, six positively oriented tetrahedra per cell.
// Render meshes bind trilinearly; no scene objects or timers in this solver.
export class SquishSoftBody {
  constructor({
    material = "jelly",
    size = [5, 3, 4],
    resolution = [7, 6, 7],
    iterations = 5,
  } = {}) {
    this.profile = squishMaterial(material);
    this.dynamicProfile = dynamicSquishProfile(material);
    this.size = size.slice();
    this.resolution = resolution.slice();
    this.iterations = iterations;
    const [nx, ny, nz] = resolution,
      n = nx * ny * nz;
    this.count = n;
    this.position = new Float64Array(n * 3);
    this.previous = new Float64Array(n * 3);
    this.velocity = new Float64Array(n * 3);
    this.rest = new Float64Array(n * 3);
    this.original = new Float64Array(n * 3);
    this.inverseMass = new Float64Array(n);
    this.damage = new Float32Array(n);
    this.plasticAge = new Float32Array(n);
    // Retarded material strain, held in original cage coordinates. It survives
    // contact replacement/release and LOD, unlike a per-character sink timer.
    this.creep = new Float64Array(n);
    this.permanent = new Float64Array(n);
    this.dynamicInfluence = new Float32Array(n);
    this.impactEvents = 0;
    this.totalImpactImpulse = 0;
    this.contactField = new Float32Array(n);
    this.contacts = new Map();
    this.time = 0;
    this.accumulator = 0;
    this.steps = 0;
    this.revision = 0;
    this.droppedTime = 0;
    this.faults = 0;
    this.limitedSteps = 0;
    this.lastMs = 0;
    this.maxStrain = 0;
    const id = (x, y, z) => (y * nz + z) * nx + x;
    for (let y = 0; y < ny; y++)
      for (let z = 0; z < nz; z++)
        for (let x = 0; x < nx; x++) {
          const i = id(x, y, z),
            j = i * 3;
          this.rest[j] = (x / (nx - 1) - 0.5) * size[0];
          this.rest[j + 1] = (y / (ny - 1)) * size[1];
          this.rest[j + 2] = (z / (nz - 1) - 0.5) * size[2];
          this.inverseMass[i] = y === 0 ? 0 : n / this.profile.mass;
        }
    this.position.set(this.rest);
    this.previous.set(this.rest);
    this.original.set(this.rest);
    const tets = [],
      edges = new Map();
    const add = (a, b, c, d) => {
      const v = this.volume(a, b, c, d, this.rest);
      if (v < 0) [b, c] = [c, b];
      tets.push(a, b, c, d, Math.abs(v));
      for (const [p, q] of [
        [a, b],
        [a, c],
        [a, d],
        [b, c],
        [b, d],
        [c, d],
      ]) {
        const l = Math.min(p, q),
          h = Math.max(p, q);
        if (!edges.has(l + ":" + h)) {
          const j = l * 3,
            k = h * 3;
          edges.set(l + ":" + h, [
            l,
            h,
            Math.hypot(
              this.rest[j] - this.rest[k],
              this.rest[j + 1] - this.rest[k + 1],
              this.rest[j + 2] - this.rest[k + 2],
            ),
          ]);
        }
      }
    };
    for (let y = 0; y < ny - 1; y++)
      for (let z = 0; z < nz - 1; z++)
        for (let x = 0; x < nx - 1; x++) {
          const a = id(x, y, z),
            b = id(x + 1, y, z),
            c = id(x, y, z + 1),
            d = id(x + 1, y, z + 1),
            e = id(x, y + 1, z),
            f = id(x + 1, y + 1, z),
            g = id(x, y + 1, z + 1),
            h = id(x + 1, y + 1, z + 1);
          for (const t of [
            [a, b, d, h],
            [a, d, c, h],
            [a, c, g, h],
            [a, g, e, h],
            [a, e, f, h],
            [a, f, b, h],
          ])
            add(...t);
        }
    this.edges = new Float64Array([...edges.values()].flat());
    this.edgeRest = new Float64Array(this.edges.length / 3);
    this.sleeping = true;
    this.quietSteps = 0;
    this.tets = new Float64Array(tets);
    this.edgeLambda = new Float64Array(this.edges.length / 3);
    this.volumeLambda = new Float64Array(tets.length / 5);
    this.shapeLambda = new Float64Array(n * 3);
    this.grad = new Float64Array(12);
    this.sampleScratch = new Float64Array(3);
    this.sampleNormalScratch = new Float64Array(6);
    this.bounds = {
      min: [-size[0] / 2, 0, -size[2] / 2],
      max: [size[0] / 2, size[1], size[2] / 2],
    };
  }
  volume(a, b, c, d, p = this.position) {
    a *= 3;
    b *= 3;
    c *= 3;
    d *= 3;
    const x = p[b] - p[a],
      y = p[b + 1] - p[a + 1],
      z = p[b + 2] - p[a + 2],
      u = p[c] - p[a],
      v = p[c + 1] - p[a + 1],
      w = p[c + 2] - p[a + 2],
      s = p[d] - p[a],
      t = p[d + 1] - p[a + 1],
      r = p[d + 2] - p[a + 2];
    return (
      (x * (v * r - w * t) + y * (w * s - u * r) + z * (u * t - v * s)) / 6
    );
  }
  setSlimeMode(mode) {
    if (!['slime-soft','slime-gooey','slime-ultra'].includes(mode) ||
        !['slime','slime-soft','slime-gooey','slime-ultra'].includes(this.profile.materialId) || this.contacts.size) return false;
    // Keep the exact material-space field/history; never reset a toy to switch
    // an unloaded rheology. Active paws/grips must leave before changing it.
    this.profile = squishMaterial(mode);
    this.dynamicProfile = dynamicSquishProfile(mode);
    this.sleeping=false;this.quietSteps=0;
    return true;
  }
  setContact(
    id,
    {
      point,
      normal = [0, 1, 0],
      displacement = [0, -0.65, 0],
      radius = this.profile.interactionRadius,
      force = 70,
      velocity = [0, 0, 0],
      kind = "press",
      footprintRadius = 0,
      orientation = 0,
      duration = 0,
      penetration = 0,
      supportShare = 0,
      twist = 0,
      targetCompressionRatio = 0,
      physicalLoad = false,
      contactArea = 0.035,
      submergedArea = 0.0025,
      effectiveMass = force / 9.81,
      impactVelocity = 0,
      impactId = null,
      catId = null,
      limbId = null,
      squishId = null,
    } = {},
  ) {
    if (
      !point ||
      ![
        ...point,
        ...normal,
        ...displacement,
        ...velocity,
        radius,
        force,
        footprintRadius,
        orientation,
        duration,
        penetration,
        supportShare,
        twist,
        targetCompressionRatio,
        contactArea,
        submergedArea,
        effectiveMass,
        impactVelocity,
      ].every(Number.isFinite)
    )
      return false;
    const normalLength = Math.hypot(...normal);
    if (normal.length !== 3 || point.length !== 3 || normalLength < 1e-8)
      return false;
    if (!this.contacts.has(id) && this.contacts.size >= 16) return false;
    this.onBeforeContact?.();
    const c = this.contacts.get(id) || {
      point: new Float64Array(3),
      normal: new Float64Array(3),
      displacement: new Float64Array(3),
      velocity: new Float64Array(3),
      filtered: new Float64Array(3),
      torn: false,
      filteredTwist: 0,
      dynamic: createDynamicContactState(),
      lastImpactId: null,
    };
    c.physicalLoad = !!physicalLoad;
    c.contactArea = clamp(contactArea, 0.0001, 2);
    c.submergedArea = clamp(submergedArea, 0.00001, c.contactArea);
    c.catId = catId;
    c.limbId = limbId;
    c.squishId = squishId;
    c.activeState = "active";
    c.contactId = id;
    c.effectiveMass = clamp(effectiveMass, 0, 100);
    if (
      impactVelocity > 0 &&
      impactId !== null &&
      impactId !== c.lastImpactId
    ) {
      c.lastImpactId = impactId;
      c.dynamic.pendingImpactImpulse +=
        c.effectiveMass *
        impactVelocity *
        (1 + this.dynamicProfile.reboundStrength);
    }
    c.kind = kind;
    c.footprintRadius = clamp(footprintRadius, 0, 1);
    c.orientation = orientation;
    c.duration = Math.max(0, duration);
    c.penetration = Math.max(0, penetration);
    c.supportShare = clamp(supportShare, 0, 1);
    c.twist = clamp(twist, -1.4, 1.4);
    // A review target, not a direct scale/deformation command.
    c.targetCompressionRatio = clamp(targetCompressionRatio, 0, 0.5);
    c.pressureDepth = Math.max(0, -displacement[1]);
    c.point.set(point);
    for (let k = 0; k < 3; k++) c.normal[k] = normal[k] / normalLength;
    c.velocity.set(velocity);
    const n = Math.hypot(...displacement),
      s =
        n > this.profile.maximumDeformation
          ? this.profile.maximumDeformation / n
          : 1;
    for (let k = 0; k < 3; k++) c.displacement[k] = displacement[k] * s;
    // A mounted foam pad cannot consume most of its own thickness in one
    // coarse cell. Fine paw relief is resolved by the secondary surface field.
    if (this.profile.materialType === "foam")
      c.displacement[1] = Math.max(
        c.displacement[1],
        -Math.min(
          this.size[1] * 0.22,
          (this.size[1] / (this.resolution[1] - 1)) * 0.55,
        ),
      );
    c.radius = clamp(radius, 0.1, Math.max(...this.size));
    if (this.profile.materialType === "giant")
      c.radius = Math.max(c.radius, this.profile.interactionRadius);
    c.force = clamp(force, 0, 600);
    this.contacts.set(id, c);
    this.sleeping = false;
    this.quietSteps = 0;
    return true;
  }
  release(id) {
    this.contacts.delete(id);
  }
  reset() {
    this.position.set(this.original);
    this.previous.set(this.original);
    this.rest.set(this.original);
    this.velocity.fill(0);
    this.damage.fill(0);
    this.plasticAge.fill(0);
    this.creep.fill(0);
    this.permanent.fill(0);
    this.impactEvents = 0;
    this.totalImpactImpulse = 0;
    this.contacts.clear();
    this.accumulator = 0;
    this.sleeping = true;
    this.revision++;
  }
  step(dt) {
    if (this.sleeping && !this.contacts.size) {
      this.accumulator = 0;
      this.lastMs = 0;
      return 0;
    }
    if (!Number.isFinite(dt) || dt <= 0) return 0;
    const accepted = Math.min(dt, 0.1);
    this.droppedTime += Math.max(0, dt - accepted);
    this.accumulator += accepted;
    let n = 0;
    const start = globalThis.performance?.now?.() || 0;
    while (this.accumulator + 1e-10 >= 1 / 60 && n < 6) {
      this.fixed(1 / 60);
      this.accumulator -= 1 / 60;
      n++;
    }
    this.lastMs = (globalThis.performance?.now?.() || 0) - start;
    return n;
  }
  updateDynamicMaterial(dt) {
    const d = this.dynamicProfile,
      o = this.original;
    this.dynamicInfluence.fill(0);
    // A continuous Butter core feels the overlapping load of all planted
    // paws. Previously each 20 N paw solved a separate depth and the cage
    // averaged those targets, so an 83 N cat depressed it like one paw.
    // Keep each true contact force intact for weight, IK and diagnostics.
    const butterPaws = d.materialId === "butter"
      ? [...this.contacts.values()].filter(c => c.physicalLoad && c.kind === "paw")
      : null;
    for (const c of this.contacts.values()) {
      if (!c.physicalLoad) continue;
      const state = c.dynamic;
      if (!state.contactDuration) state.contactStartTime = this.time;
      state.contactDuration += dt;
      let coreForce = c.force;
      if (butterPaws?.includes(c)) {
        for (const other of butterPaws) {
          if (other === c) continue;
          const dx = c.point[0] - other.point[0], dz = c.point[2] - other.point[2];
          // Each paw contributes part of its stress to neighboring tissue;
          // the remaining force stays local beneath its own pad. This bounds
          // four-paw compression without counting the cat's weight twice.
          coreForce += other.force * 0.4 *
            Math.exp(-(dx * dx + dz * dz) / (2 * 1.35 ** 2));
        }
      }
      state.effectiveCoreForce = coreForce;
      const load = materialLoadDepth(
        d,
        coreForce,
        Math.max(0.001, c.point[1]),
        c.contactArea,
        c.submergedArea,
        c.load || (c.load = {}),
      );
      c.load = load;
      state.equilibriumDepth = load.elastic + load.creep;
      if (state.pendingImpactImpulse > 0) {
        state.impactImpulse = state.pendingImpactImpulse;
        state.impactVelocity -=
          state.pendingImpactImpulse / Math.max(0.1, c.effectiveMass);
        state.pendingImpactImpulse = 0;
        state.impactEvents++;
        this.impactEvents++;
        this.totalImpactImpulse += state.impactImpulse;
      }
      // A mass/spring/damper contact transient consumes J once. Its displacement
      // enters the SAME cage constraint as static load; it is never added to N.
      const omega = Math.sqrt(
        d.effectiveStiffness / Math.max(0.1, c.effectiveMass),
      );
      const damping = d.reboundStrength > 0.3 ? 3 : 2 * omega;
      state.impactVelocity +=
        (-omega * omega * state.impactOffset - damping * state.impactVelocity) *
        dt;
      state.impactOffset = clamp(
        state.impactOffset + state.impactVelocity * dt,
        -load.limit,
        load.limit * 0.15,
      );
      // A standing paw applies its full Newton load immediately, while the
      // elastic shape needs a short finite response time. Otherwise Jelly can
      // drop half a metre in the first 60 Hz step, outrunning the native paw
      // support correction. A real landing impulse takes the separate fast
      // path and is never delayed by this static-contact rise.
      const staticRise = state.impactEvents > 0
        ? 1
        : 1 - Math.exp(-state.contactDuration / 0.12);
      c.displacement[1] = -load.elastic * staticRise + state.impactOffset;
      // Broad contact growth reflects compression; the small geometric paw
      // area used for pressure/buoyancy stays distinct from cage resolution.
      c.effectiveRadius =
        c.radius *
        (1 + Math.min(0.45, state.accumulatedCreep / Math.max(0.1, c.radius)));
    }
    for (let i = 0; i < this.count; i++) {
      if (!this.inverseMass[i]) continue;
      const j = i * 3;
      let target = 0,
        total = 0,
        plasticDrive = 0;
      for (const c of this.contacts.values()) {
        if (!c.physicalLoad || c.torn) continue;
        const r = c.effectiveRadius || c.radius;
        // A rendered cat-head surface lies between coarse cage layers. Paw
        // pressure must reach the support nodes above and below that surface;
        // using a spherical 3D kernel left all four native paws between nodes
        // and produced only centimetres of visible dent despite 83 N load.
        const vertical = c.physicalLoad ? 0.35 : 1;
        const r2 =
          ((o[j] - c.point[0]) ** 2 +
            ((o[j + 1] - c.point[1]) * vertical) ** 2 +
            (o[j + 2] - c.point[2]) ** 2) /
          (r * r);
        if (r2 >= 4) continue;
        const influence = Math.exp(-r2 * 1.4) * (1 - r2 / 4) ** 2;
        target += c.load.creep * influence;
        plasticDrive +=
          Math.max(0, c.force / c.contactArea - d.yieldStress) * influence;
        total += influence;
      }
      this.dynamicInfluence[i] = Math.min(1, total);
      const prior = this.creep[i];
      const limit =
        o[j + 1] * Math.min(d.maximumCompression, d.maximumImmersion);
      target = clamp(target, 0, Math.max(0, limit - this.permanent[i]));
      const loadedTau =
        d.materialClass === "viscous-immersion"
          ? d.viscosity /
            Math.max(
              0.001,
              d.creepStiffness +
                d.effectiveBuoyancy * d.density * 9.81 * 0.0025,
            )
          : d.creepTimeConstant;
      const tau =
        total > 1e-5 ? loadedTau : 1 / Math.max(0.01, d.shapeRecoverySpeed);
      this.creep[i] +=
        (target - prior) * (1 - Math.exp(-dt / Math.max(0.05, tau)));
      if (d.plasticFlowRate && plasticDrive > 0) {
        const increment =
          ((d.plasticFlowRate * plasticDrive) /
            Math.max(1, d.yieldStress || 500)) *
          dt;
        this.permanent[i] = clamp(
          this.permanent[i] + increment,
          0,
          limit * d.plasticStrainLimit,
        );
      }
      // Butter keeps yield deformation; slime can relax its remanent flow.
      if (
        !total &&
        (d.materialClass === "viscoplastic-solid" ||
          d.materialClass === "viscous-immersion")
      )
        this.permanent[i] *= Math.exp(-d.shapeRecoverySpeed * dt * 0.25);
      if (this.creep[i] > 1e-8 || this.permanent[i] > 1e-8)
        this.rest[j + 1] = o[j + 1] - this.creep[i] - this.permanent[i];
    }
    for (const c of this.contacts.values()) {
      if (!c.physicalLoad) continue;
      const state = c.dynamic,
        prior = state.accumulatedCreep;
      state.accumulatedCreep = this.sampleScalar(this.creep, c.point);
      state.accumulatedPlasticStrain =
        this.sampleScalar(this.permanent, c.point) /
        Math.max(0.001, c.point[1]);
      state.sinkVelocity = (state.accumulatedCreep - prior) / dt;
    }
  }
  sampleScalar(array, point) {
    const [nx, ny, nz] = this.resolution,
      [sx, sy, sz] = this.size;
    const fx = clamp((point[0] / sx + 0.5) * (nx - 1), 0, nx - 1 - 1e-8),
      fy = clamp((point[1] / sy) * (ny - 1), 0, ny - 1 - 1e-8),
      fz = clamp((point[2] / sz + 0.5) * (nz - 1), 0, nz - 1 - 1e-8),
      ix = Math.floor(fx),
      iy = Math.floor(fy),
      iz = Math.floor(fz),
      tx = fx - ix,
      ty = fy - iy,
      tz = fz - iz;
    let result = 0;
    for (let y = 0; y < 2; y++)
      for (let z = 0; z < 2; z++)
        for (let x = 0; x < 2; x++)
          result +=
            array[((iy + y) * nz + iz + z) * nx + ix + x] *
            (x ? tx : 1 - tx) *
            (y ? ty : 1 - ty) *
            (z ? tz : 1 - tz);
    return result;
  }
  fixed(dt) {
    this.updateDynamicMaterial(dt);
    const p = this.position,
      v = this.velocity,
      rest = this.rest,
      o = this.original,
      w = this.inverseMass,
      m = this.profile,
      shapeAlpha = 1 / (Math.max(1, m.elasticity) * dt * dt),
      edgeAlpha = m.compliance / (dt * dt),
      volumeAlpha =
        ((1 - m.volumePreservation) *
          (m.volumePreservation < 0.9 ? 0.25 : 0.001)) /
        (dt * dt);
    this.previous.set(p);
    this.edgeLambda.fill(0);
    this.volumeLambda.fill(0);
    this.shapeLambda.fill(0);
    this.contactField.fill(0);
    this.maxStrain = 0;
    for (const c of this.contacts.values()) {
      const rate =
          m.materialType === "cloud"
            ? 2
            : m.materialType === "foam"
              ? 4
              : m.materialType === "slime"
                ? 8
                : Infinity,
        s = Number.isFinite(rate) ? 1 - Math.exp(-rate * dt) : 1;
      for (let k = 0; k < 3; k++)
        c.filtered[k] += (c.displacement[k] - c.filtered[k]) * s;
      c.filteredTwist += (c.twist - c.filteredTwist) * s;
      const angle = c.filteredTwist / (1 + m.twistResistance);
      c.twistCos = Math.cos(angle);
      c.twistSin = Math.sin(angle);
    }
    for (let e = 0, t = 0; e < this.edges.length; e += 3, t++) {
      const a = this.edges[e] * 3,
        b = this.edges[e + 1] * 3;
      this.edgeRest[t] = m.plasticity
        ? Math.hypot(
            rest[a] - rest[b],
            rest[a + 1] - rest[b + 1],
            rest[a + 2] - rest[b + 2],
          )
        : this.edges[e + 2];
    }
    for (let i = 0; i < this.count; i++)
      if (w[i]) {
        const j = i * 3;
        for (let k = 0; k < 3; k++) {
          v[j + k] *= Math.exp(-m.damping * dt);
          p[j + k] += v[j + k] * dt;
        }
      }
    for (let it = 0; it < this.iterations; it++) {
      // Stable finite-compliance attachment to original/plastic shape. The lower
      // cage face is the mounted stand boundary, not a globally scaled object.
      for (let i = 0; i < this.count; i++)
        if (w[i]) {
          const j = i * 3;
          for (let k = 0; k < 3; k++) {
            const q = j + k,
              dl =
                (-(p[q] - rest[q]) - shapeAlpha * this.shapeLambda[q]) /
                (w[i] + shapeAlpha);
            this.shapeLambda[q] += dl;
            p[q] += w[i] * dl;
          }
        }
      for (let e = 0, t = 0; e < this.edges.length; e += 3, t++) {
        const a = this.edges[e],
          b = this.edges[e + 1],
          ia = a * 3,
          ib = b * 3,
          dx = p[ia] - p[ib],
          dy = p[ia + 1] - p[ib + 1],
          dz = p[ia + 2] - p[ib + 2],
          l = Math.hypot(dx, dy, dz),
          l0 = this.edgeRest[t];
        if (l < 1e-10) continue;
        const C = l - l0;
        this.maxStrain = Math.max(this.maxStrain, Math.abs(C) / l0);
        const dl =
          (-C - edgeAlpha * this.edgeLambda[t]) / (w[a] + w[b] + edgeAlpha);
        this.edgeLambda[t] += dl;
        const s = dl / l;
        for (let k = 0; k < 3; k++) {
          const d = k === 0 ? dx : k === 1 ? dy : dz;
          p[ia + k] += w[a] * s * d;
          p[ib + k] -= w[b] * s * d;
        }
      }
      for (let t = 0, e = 0; t < this.tets.length; t += 5, e++) {
        const a = this.tets[t],
          b = this.tets[t + 1],
          c = this.tets[t + 2],
          d = this.tets[t + 3],
          ia = a * 3,
          ib = b * 3,
          ic = c * 3,
          idd = d * 3,
          g = this.grad;
        const ax = p[ib] - p[ia],
          ay = p[ib + 1] - p[ia + 1],
          az = p[ib + 2] - p[ia + 2],
          bx = p[ic] - p[ia],
          by = p[ic + 1] - p[ia + 1],
          bz = p[ic + 2] - p[ia + 2],
          cx = p[idd] - p[ia],
          cy = p[idd + 1] - p[ia + 1],
          cz = p[idd + 2] - p[ia + 2];
        g[3] = (by * cz - bz * cy) / 6;
        g[4] = (bz * cx - bx * cz) / 6;
        g[5] = (bx * cy - by * cx) / 6;
        g[6] = (cy * az - cz * ay) / 6;
        g[7] = (cz * ax - cx * az) / 6;
        g[8] = (cx * ay - cy * ax) / 6;
        g[9] = (ay * bz - az * by) / 6;
        g[10] = (az * bx - ax * bz) / 6;
        g[11] = (ax * by - ay * bx) / 6;
        for (let k = 0; k < 3; k++) g[k] = -g[k + 3] - g[k + 6] - g[k + 9];
        let den = volumeAlpha;
        for (let s = 0; s < 4; s++) {
          const i = this.tets[t + s];
          for (let k = 0; k < 3; k++) den += w[i] * g[s * 3 + k] ** 2;
        }
        const V =
            (ax * (by * cz - bz * cy) +
              ay * (bz * cx - bx * cz) +
              az * (bx * cy - by * cx)) /
            6,
          C = V - this.tets[t + 4],
          dl = (-C - volumeAlpha * this.volumeLambda[e]) / Math.max(1e-10, den);
        this.volumeLambda[e] += dl;
        for (let s = 0; s < 4; s++) {
          const i = this.tets[t + s],
            j = i * 3;
          for (let k = 0; k < 3; k++) p[j + k] += w[i] * dl * g[s * 3 + k];
        }
      }
      for (let i = 0; i < this.count; i++)
        if (w[i]) {
          const j = i * 3;
          let gx = 0,
            gy = 0,
            gz = 0,
            total = 0;
          for (const c of this.contacts.values()) {
            if (c.torn) continue;
            const dx = o[j] - c.point[0],
              dy = o[j + 1] - c.point[1],
              dz = o[j + 2] - c.point[2],
              vertical = c.physicalLoad ? 0.35 : 1,
              r2 =
                (dx * dx + (dy * vertical) ** 2 + dz * dz) /
                (c.effectiveRadius || c.radius) ** 2;
            if (r2 >= 4) continue;
            const influence =
              Math.exp(-r2 * 1.4) *
              (1 - r2 / 4) ** 2 *
              clamp(c.force / 70, 0, 2);
            total += influence;
            // A local angular contact rotates the material's offset vectors
            // around the actual grip normal, not the object/whole scene.
            let tx = 0,
              ty = 0,
              tz = 0;
            if (Math.abs(c.filteredTwist) > 1e-5) {
              const cosine = c.twistCos,
                sine = c.twistSin,
                nx = c.normal[0],
                ny = c.normal[1],
                nz = c.normal[2],
                dot = nx * dx + ny * dy + nz * dz;
              tx =
                dx * (cosine - 1) +
                (ny * dz - nz * dy) * sine +
                nx * dot * (1 - cosine);
              ty =
                dy * (cosine - 1) +
                (nz * dx - nx * dz) * sine +
                ny * dot * (1 - cosine);
              tz =
                dz * (cosine - 1) +
                (nx * dy - ny * dx) * sine +
                nz * dot * (1 - cosine);
            }
            gx += (c.filtered[0] + tx) * influence;
            gy +=
              (c.filtered[1] +
                ty -
                (c.physicalLoad ? this.creep[i] + this.permanent[i] : 0)) *
              influence;
            gz += (c.filtered[2] + tz) * influence;
          }
          this.contactField[i] = Math.max(
            this.contactField[i],
            Math.min(1, total),
          );
          if (total > 1e-5) {
            // Normalize the weighted contact target by its actual influence.
            // max(1,total) attenuated small paw loads TWICE (target and
            // stiffness), making a 42-N cloud contact only ~0.06m deep.
            const s = 1 / Math.max(1e-5, total),
              strength = m.materialType === "slime" ? 0.35 : 0.62;
            p[j] += (o[j] + gx * s - p[j]) * Math.min(1, total) * strength;
            p[j + 1] +=
              (o[j + 1] + gy * s - p[j + 1]) * Math.min(1, total) * strength;
            p[j + 2] +=
              (o[j + 2] + gz * s - p[j + 2]) * Math.min(1, total) * strength;
          }
          p[j + 1] = Math.max(
            this.dynamicInfluence[i] > 1e-5
              ? Math.max(
                  0.001,
                  o[j + 1] *
                    (1 -
                      Math.min(
                        this.dynamicProfile.maximumCompression,
                        this.dynamicProfile.maximumImmersion,
                      )),
                )
              : 0.001,
            p[j + 1],
          );
          const displacement = Math.hypot(
              p[j] - o[j],
              p[j + 1] - o[j + 1],
              p[j + 2] - o[j + 2],
            ),
            limit = m.maximumDeformation;
          if (displacement > limit) {
            const s = limit / displacement;
            for (let k = 0; k < 3; k++)
              p[j + k] = o[j + k] + (p[j + k] - o[j + k]) * s;
          }
        }
    }
    for (let i = 0; i < this.count; i++) {
      const j = i * 3,
        field = this.contactField[i];
      if (field > 0.1) {
        this.plasticAge[i] = 0;
        const strain =
          Math.hypot(p[j] - o[j], p[j + 1] - o[j + 1], p[j + 2] - o[j + 2]) /
          Math.max(0.2, m.interactionRadius);
        this.damage[i] = clamp(
          this.damage[i] + Math.max(0, strain - m.fractureThreshold) * dt * 0.8,
          0,
          1,
        );
        if (m.plasticity && this.dynamicInfluence[i] < 1e-5)
          for (let k = 0; k < 3; k++)
            rest[j + k] += (p[j + k] - rest[j + k]) * m.plasticity * dt * 2;
      } else if (this.creep[i] < 1e-8 && this.permanent[i] < 1e-8) {
        this.plasticAge[i] += dt;
        for (let k = 0; k < 3; k++)
          rest[j + k] +=
            (o[j + k] - rest[j + k]) *
            (1 -
              Math.exp(
                -m.recoverySpeed *
                  dt *
                  (m.materialType === "foam"
                    ? this.plasticAge[i] < 2
                      ? 0
                      : 1 - Math.exp(-(this.plasticAge[i] - 2))
                    : 1),
              ));
      }
      for (let k = 0; k < 3; k++) {
        const q = j + k;
        v[q] = w[i] ? clamp((p[q] - this.previous[q]) / dt, -16, 16) : 0;
        if (!Number.isFinite(p[q]) || !Number.isFinite(v[q])) {
          this.faults++;
          this.reset();
          return;
        }
      }
    }
    // A bounded signed-volume barrier protects every tetrahedron after contacts.
    // If an extreme grab would invert a cell, reduce that physical step rather
    // than publish inside-out geometry or reset the entire game scene.
    for (let pass = 0; pass < 6; pass++) {
      let bad = false;
      for (let t = 0; t < this.tets.length; t += 5)
        if (
          this.volume(
            this.tets[t],
            this.tets[t + 1],
            this.tets[t + 2],
            this.tets[t + 3],
          ) <
          this.tets[t + 4] * 0.08
        ) {
          bad = true;
          break;
        }
      if (!bad) break;
      for (let q = 0; q < p.length; q++) {
        p[q] = (p[q] + this.previous[q]) * 0.5;
        v[q] = (p[q] - this.previous[q]) / dt;
      }
    }
    for (let t = 0; t < this.tets.length; t += 5)
      if (
        this.volume(
          this.tets[t],
          this.tets[t + 1],
          this.tets[t + 2],
          this.tets[t + 3],
        ) <
        this.tets[t + 4] * 0.08
      ) {
        p.set(this.previous);
        v.fill(0);
        this.limitedSteps++;
        break;
      }
    let energy = 0,
      error = 0;
    for (let q = 0; q < p.length; q++) {
      energy = Math.max(energy, Math.abs(v[q]));
      error = Math.max(
        error,
        Math.abs(p[q] - o[q]),
        Math.abs(rest[q] - o[q]),
        this.creep[Math.floor(q / 3)],
        this.permanent[Math.floor(q / 3)],
      );
    }
    const retainedPlastic = this.permanent.some((d) => d > 1e-5);
    this.quietSteps =
      !this.contacts.size &&
      energy < 1e-4 &&
      (retainedPlastic ? Math.max(...this.creep) < 1e-4 : error < 1e-4)
        ? this.quietSteps + 1
        : 0;
    if (this.quietSteps > 30) {
      this.sleeping = true;
      if (!retainedPlastic) {
        p.set(o);
        rest.set(o);
      }
      v.fill(0);
    }
    this.time += dt;
    this.steps++;
    this.revision++;
  }
  // Trilinear skinning from unchanged rest-space coordinates. Both geometry
  // and contact queries use this same mapping, never separate visual squash.
  sample(x, y, z, out = this.sampleScratch) {
    const [nx, ny, nz] = this.resolution,
      [sx, sy, sz] = this.size,
      fx = clamp((x / sx + 0.5) * (nx - 1), 0, nx - 1 - 1e-8),
      fy = clamp((y / sy) * (ny - 1), 0, ny - 1 - 1e-8),
      fz = clamp((z / sz + 0.5) * (nz - 1), 0, nz - 1 - 1e-8),
      ix = Math.floor(fx),
      iy = Math.floor(fy),
      iz = Math.floor(fz),
      tx = fx - ix,
      ty = fy - iy,
      tz = fz - iz;
    out[0] = x;
    out[1] = y;
    out[2] = z;
    for (let dy = 0; dy < 2; dy++)
      for (let dz = 0; dz < 2; dz++)
        for (let dx = 0; dx < 2; dx++) {
          const i = (((iy + dy) * nz + iz + dz) * nx + ix + dx) * 3,
            s = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty) * (dz ? tz : 1 - tz);
          for (let k = 0; k < 3; k++)
            out[k] += (this.position[i + k] - this.original[i + k]) * s;
        }
    return out;
  }
  // Same eight corners as sample(), with the analytic cage Jacobian fused into
  // that traversal. Cofactor normal transport matches squishNormal(CAGE_GLSL),
  // preserving authored UV-seam normals without another geometry/vertex pass.
  sampleWithNormal(x, y, z, normalX, normalY, normalZ, out = this.sampleNormalScratch) {
    const [nx, ny, nz] = this.resolution,
      [sx, sy, sz] = this.size,
      rawX = (x / sx + .5) * (nx - 1),
      rawY = y / sy * (ny - 1),
      rawZ = (z / sz + .5) * (nz - 1),
      fx = clamp(rawX, 0, nx - 1 - 1e-8),
      fy = clamp(rawY, 0, ny - 1 - 1e-8),
      fz = clamp(rawZ, 0, nz - 1 - 1e-8),
      ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz),
      tx = fx - ix, ty = fy - iy, tz = fz - iz,
      derivativeX = rawX >= 0 && rawX <= nx - 1 ? (nx - 1) / sx : 0,
      derivativeY = rawY >= 0 && rawY <= ny - 1 ? (ny - 1) / sy : 0,
      derivativeZ = rawZ >= 0 && rawZ <= nz - 1 ? (nz - 1) / sz : 0;
    let j00 = 1, j10 = 0, j20 = 0,
      j01 = 0, j11 = 1, j21 = 0,
      j02 = 0, j12 = 0, j22 = 1;
    out[0] = x; out[1] = y; out[2] = z;
    for (let dy = 0; dy < 2; dy++)
      for (let dz = 0; dz < 2; dz++)
        for (let dx = 0; dx < 2; dx++) {
          const i = (((iy + dy) * nz + iz + dz) * nx + ix + dx) * 3,
            wx = dx ? tx : 1 - tx, wy = dy ? ty : 1 - ty, wz = dz ? tz : 1 - tz,
            weight = wx * wy * wz,
            gradX = (dx ? 1 : -1) * wy * wz * derivativeX,
            gradY = (dy ? 1 : -1) * wx * wz * derivativeY,
            gradZ = (dz ? 1 : -1) * wx * wy * derivativeZ,
            vx = this.position[i] - this.original[i],
            vy = this.position[i + 1] - this.original[i + 1],
            vz = this.position[i + 2] - this.original[i + 2];
          out[0] += vx * weight; out[1] += vy * weight; out[2] += vz * weight;
          j00 += vx * gradX; j10 += vy * gradX; j20 += vz * gradX;
          j01 += vx * gradY; j11 += vy * gradY; j21 += vz * gradY;
          j02 += vx * gradZ; j12 += vy * gradZ; j22 += vz * gradZ;
        }
    if (j00 === 1 && j11 === 1 && j22 === 1 &&
        j10 === 0 && j20 === 0 && j01 === 0 && j21 === 0 && j02 === 0 && j12 === 0) {
      out[3] = normalX; out[4] = normalY; out[5] = normalZ;
      return out;
    }
    const qx = (j11 * j22 - j21 * j12) * normalX +
        (j12 * j20 - j22 * j10) * normalY + (j10 * j21 - j20 * j11) * normalZ,
      qy = (j21 * j02 - j01 * j22) * normalX +
        (j22 * j00 - j02 * j20) * normalY + (j20 * j01 - j00 * j21) * normalZ,
      qz = (j01 * j12 - j11 * j02) * normalX +
        (j02 * j10 - j12 * j00) * normalY + (j00 * j11 - j10 * j01) * normalZ,
      lengthSquared = qx * qx + qy * qy + qz * qz;
    if (lengthSquared > 1e-12) {
      const inverseLength = 1 / Math.sqrt(lengthSquared);
      out[3] = qx * inverseLength; out[4] = qy * inverseLength; out[5] = qz * inverseLength;
    } else {
      out[3] = normalX; out[4] = normalY; out[5] = normalZ;
    }
    return out;
  }
  diagnostics() {
    let volume = 0,
      restVolume = 0,
      minRatio = Infinity;
    for (let t = 0; t < this.tets.length; t += 5) {
      const v = this.volume(
        this.tets[t],
        this.tets[t + 1],
        this.tets[t + 2],
        this.tets[t + 3],
      );
      volume += v;
      restVolume += this.tets[t + 4];
      minRatio = Math.min(minRatio, v / this.tets[t + 4]);
    }
    let max = 0;
    for (let i = 0; i < this.count; i++) {
      const j = i * 3;
      max = Math.max(
        max,
        Math.hypot(
          this.position[j] - this.original[j],
          this.position[j + 1] - this.original[j + 1],
          this.position[j + 2] - this.original[j + 2],
        ),
      );
    }
    return {
      sleeping: this.sleeping,
      particles: this.count,
      constraints: this.edges.length / 3 + this.tets.length / 5,
      contacts: this.contacts.size,
      materialClass: this.dynamicProfile.materialClass,
      materialId: this.dynamicProfile.materialId,
      staticLoad: [...this.contacts.values()].reduce((s, c) => s + (c.physicalLoad ? c.force : 0), 0),
      adhesiveLoad: [...this.contacts.values()].reduce((s, c) => s + (c.nativePawAttachment && !c.torn ? c.force : 0), 0),
      impactEvents: this.impactEvents,
      totalImpactImpulse: this.totalImpactImpulse,
      accumulatedCreep: Math.max(...this.creep),
      plasticStrain:
        Math.max(...this.permanent) / Math.max(0.001, this.size[1]),
      plasticDisplacement: Math.max(...this.permanent),
      dynamicContacts: [...this.contacts.values()]
        .filter((c) => c.physicalLoad)
        .map((c) => ({
          id: c.contactId,
          catId: c.catId,
          squishId: c.squishId,
          activeState: c.activeState,
          limbId: c.limbId,
          force: c.force,
          area: c.contactArea,
          ...c.dynamic,
          supportFloor: 0,
          targetEquilibriumDepth: c.dynamic.equilibriumDepth,
        })),
      steps: this.steps,
      time: this.time,
      volumeRatio: volume / restVolume,
      minTetRatio: minRatio,
      maxDeformation: max,
      maxStrain: this.maxStrain,
      damage: Math.max(...this.damage),
      faults: this.faults,
      limitedSteps: this.limitedSteps,
      lastPhysicsMs: this.lastMs,
      droppedTime: this.droppedTime,
    };
  }
}
