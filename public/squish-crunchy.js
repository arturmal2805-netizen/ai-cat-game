import * as T from "three";
// Dense inertial filler in one instanced draw. Beads shift separately inside
// each bounded pack, so a paw redistributes the filling instead of moving
// decorative clumps as rigid ornaments.
export function createCrunchyFiller({ root, solver }) {
  const count = 24,
    beadsPerCluster = 18,
    beadCount = count * beadsPerCluster,
    p = new Float64Array(count * 3),
    v = new Float64Array(count * 3),
    rest = new Float64Array(count * 3),
    target = new Float64Array(count * 3),
    beadRest = new Float64Array(beadCount * 3),
    beadP = new Float64Array(beadCount * 3),
    beadV = new Float64Array(beadCount * 3),
    sample = new Float64Array(3),
    geometry = new T.SphereGeometry(1, 12, 8),
    material = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 1,
      emissive: 0x642d8b,
      emissiveIntensity: 0.12,
    }),
    mesh = new T.InstancedMesh(geometry, material, beadCount),
    dummy = new T.Object3D();
  mesh.name = "Crunchy filler · 24 moving packs / 432 independent beads";
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.castShadow = true;
  const beadColors = [0xb64dff, 0xee7dd6, 0x9777ff, 0x82d7f6, 0xe9a7ff];
  for (let i = 0; i < beadCount; i++)
    mesh.setColorAt(i, new T.Color(beadColors[(i * 7 + Math.floor(i / beadsPerCluster)) % beadColors.length]));
  root.add(mesh);
  const [sx, sy, sz] = solver.size;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399963,
      radius = 0.18 + Math.sqrt((i % 8) / 7) * sx * 0.31;
    rest[i * 3] = Math.cos(angle) * radius;
    rest[i * 3 + 1] = 0.88 + Math.floor(i / 8) * sy * 0.19;
    rest[i * 3 + 2] = Math.sin(angle) * radius * 0.88;
    for (let b = 0; b < beadsPerCluster; b++) {
      const q = (i * beadsPerCluster + b) * 3,
        a = (b * 2.399963 + i * 0.37),
        h = 1 - 2 * (b + 0.5) / beadsPerCluster,
        r = Math.sqrt(1 - h * h) * (0.38 + (b % 3) * 0.055);
      beadRest[q] = Math.cos(a) * r;
      beadRest[q + 1] = h * 0.52;
      beadRest[q + 2] = Math.sin(a) * r;
    }
  }
  let revision = -1,
    accumulator = 0,
    sleeping = false,
    energy = 0,
    collisions = 0,
    uploads = 0;
  function draw() {
    for (let i = 0; i < count; i++)
      for (let b = 0; b < beadsPerCluster; b++) {
        const q = (i * beadsPerCluster + b) * 3;
        dummy.position.set(
          p[i * 3] + beadP[q],
          p[i * 3 + 1] + beadP[q + 1],
          p[i * 3 + 2] + beadP[q + 2],
        );
        dummy.scale.setScalar(0.145 + (b % 4) * 0.012);
        dummy.updateMatrix();
        mesh.setMatrixAt(i * beadsPerCluster + b, dummy.matrix);
      }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    uploads++;
  }
  function reset() {
    p.set(rest);
    v.fill(0);
    beadP.set(beadRest);
    beadV.fill(0);
    energy = 0;
    collisions = 0;
    accumulator = 0;
    sleeping = true;
    revision = solver.revision;
    draw();
  }
  reset();
  function update(dt) {
    if (sleeping && revision === solver.revision && !solver.contacts.size)
      return;
    const changed = revision !== solver.revision;
    revision = solver.revision;
    if (changed || solver.contacts.size)
      for (let i = 0; i < count; i++) {
        const q = i * 3;
        solver.sample(rest[q], rest[q + 1], rest[q + 2], sample);
        target.set(sample, q);
        for (const c of solver.contacts.values()) {
          const dx = rest[q] - c.point[0],
            dz = rest[q + 2] - c.point[2],
            dy = rest[q + 1] - c.point[1],
            d = Math.hypot(dx, dy, dz),
            w = Math.max(0, 1 - d / (c.radius * 1.8)),
            planar = Math.hypot(dx, dz) || 1;
          target[q] += (dx / planar) * w * 0.5;
          target[q + 2] += (dz / planar) * w * 0.5;
        }
      }
    accumulator += Math.min(0.1, Math.max(0, dt));
    let steps = 0;
    while (accumulator + 1e-9 >= 1 / 60 && steps++ < 6) {
      accumulator -= 1 / 60;
      energy = 0;
      for (let i = 0; i < p.length; i++) {
        // Heavy bead packs keep moving after the paw lifts; the previous
        // fast spring snapped them back before the player could read refill.
        v[i] = (v[i] + ((target[i] - p[i]) * 4) / 60) * Math.exp(-1.8 / 60);
        p[i] += v[i] / 60;
        energy += v[i] * v[i];
      }
      for (let i = 0; i < beadCount; i++) {
        const q = i * 3, cluster = Math.floor(i / beadsPerCluster) * 3;
        for (let axis = 0; axis < 3; axis++) {
          let goal = beadRest[q + axis];
          for (const c of solver.contacts.values()) {
            const dx = rest[cluster] + beadRest[q] - c.point[0],
              dz = rest[cluster + 2] + beadRest[q + 2] - c.point[2],
              distance = Math.hypot(dx, dz),
              pressure = Math.max(0, 1 - distance / (c.radius * 1.9));
            if (axis === 0) goal += (dx / (distance + 0.1)) * pressure * 0.16;
            if (axis === 1) goal -= pressure * 0.09;
            if (axis === 2) goal += (dz / (distance + 0.1)) * pressure * 0.16;
          }
          beadV[q + axis] = (beadV[q + axis] + (goal - beadP[q + axis]) * 7 / 60) * Math.exp(-3.2 / 60);
          beadP[q + axis] += beadV[q + axis] / 60;
          energy += beadV[q + axis] * beadV[q + axis] * 0.12;
        }
      }
      // Short-range bead contacts redistribute pressure within each pack.
      // Collision audio counts only moving contacts, never an idle overlap.
      for (let pack = 0; pack < count; pack++)
        for (let a = 0; a < beadsPerCluster; a++)
          for (let b = a + 1; b < beadsPerCluster; b++) {
            const ia = (pack * beadsPerCluster + a) * 3,
              ib = (pack * beadsPerCluster + b) * 3,
              dx = beadP[ib] - beadP[ia],
              dy = beadP[ib + 1] - beadP[ia + 1],
              dz = beadP[ib + 2] - beadP[ia + 2],
              distance = Math.hypot(dx, dy, dz);
            if (distance < 0.29 && distance > 1e-6) {
              const push = Math.min(0.025, (0.29 - distance) * 0.35) / distance;
              beadP[ia] -= dx * push; beadP[ia + 1] -= dy * push; beadP[ia + 2] -= dz * push;
              beadP[ib] += dx * push; beadP[ib + 1] += dy * push; beadP[ib + 2] += dz * push;
              if (solver.contacts.size && Math.hypot(beadV[ia] - beadV[ib],
                beadV[ia + 1] - beadV[ib + 1], beadV[ia + 2] - beadV[ib + 2]) > 0.06)
                collisions++;
            }
          }
      for (let i = 0; i < count; i++)
        for (let j = i + 1; j < count; j++) {
          const a = i * 3,
            b = j * 3,
            dx = p[b] - p[a],
            dy = p[b + 1] - p[a + 1],
            dz = p[b + 2] - p[a + 2],
            d = Math.hypot(dx, dy, dz);
          if (d > 1e-7 && d < 0.36) {
            const push = ((0.36 - d) * 0.5) / d;
            p[a] -= dx * push;
            p[a + 1] -= dy * push;
            p[a + 2] -= dz * push;
            p[b] += dx * push;
            p[b + 1] += dy * push;
            p[b + 2] += dz * push;
            collisions++;
          }
        }
    }
    sleeping = !solver.contacts.size && energy < 1e-6;
    if (steps) draw();
  }
  return {
    update,
    reset,
    get diagnostics() {
      return {
        clusters: count,
        beads: beadCount,
        energy,
        collisions,
        uploads,
        sleeping,
        finite: p.every(Number.isFinite) && beadP.every(Number.isFinite),
      };
    },
    positions: p,
    rest,
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
      root.remove(mesh);
    },
  };
}
