import * as T from "three";
// Inertial filler packs carry beads bound INSIDE the same cage as the skin.
// One instanced draw, without per-bead rigid bodies or per-frame allocations.
export function createCrunchyFiller({ root, solver }) {
  const count = 40,
    beadsPerCluster = 24,
    beadCount = count * beadsPerCluster,
    p = new Float64Array(count * 3),
    v = new Float64Array(count * 3),
    rest = new Float64Array(count * 3),
    target = new Float64Array(count * 3),
    beadRest = new Float64Array(beadCount * 3),
    sample = new Float64Array(3),
    geometry = new T.SphereGeometry(1, 8, 6),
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
  mesh.name = `Crunchy filler · ${count} physical packs / ${beadCount} contained beads`;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.castShadow = false;
  const beadColors = [0xb64dff, 0xee7dd6, 0x9777ff, 0x82d7f6, 0xe9a7ff];
  for (let i = 0; i < beadCount; i++)
    mesh.setColorAt(i, new T.Color(beadColors[(i * 7 + Math.floor(i / beadsPerCluster)) % beadColors.length]));
  root.add(mesh);
  const [sx, sy, sz] = solver.size,
    rx = sx * 0.49,
    ry = sy * 0.37,
    rz = sz * 0.49,
    cy = sy * 0.38,
    golden = 2.399963229728653,
    beadRadius = 0.115;
  for (let i = 0; i < count; i++) {
    const latitude = 1 - 2 * (i + 0.5) / count,
      radial = Math.cbrt(((i * 17) % count + 0.5) / count) * 0.82,
      planar = Math.sqrt(1 - latitude * latitude) * radial,
      q = i * 3;
    rest[q] = Math.cos(i * golden) * planar * rx;
    rest[q + 1] = cy + latitude * radial * ry;
    rest[q + 2] = Math.sin(i * golden) * planar * rz;
    for (let b = 0; b < beadsPerCluster; b++) {
      const j = (i * beadsPerCluster + b) * 3,
        h = 1 - 2 * (b + 0.5) / beadsPerCluster,
        r = 0.09 + Math.cbrt(((b * 7) % beadsPerCluster + 0.5) / beadsPerCluster) * 0.23,
        a = (b + i * 0.618) * golden,
        horizontal = Math.sqrt(1 - h * h) * r,
        x = rest[q] + Math.cos(a) * horizontal,
        y = rest[q + 1] + h * r,
        z = rest[q + 2] + Math.sin(a) * horizontal,
        norm = Math.hypot(x / rx, (y - cy) / ry, z / rz),
        fit = Math.min(1, 0.86 / (norm || 1));
      beadRest[j] = x * fit;
      beadRest[j + 1] = cy + (y - cy) * fit;
      beadRest[j + 2] = z * fit;
    }
  }
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, cy, 0), Math.max(sx, sy, sz) * 1.2);
  let revision = -1,
    accumulator = 0,
    sleeping = false,
    energy = 0,
    collisions = 0,
    uploads = 0;
  function draw() {
    for (let i = 0; i < count; i++) {
      const q = i * 3,
        dx = p[q] - target[q],
        dy = p[q + 1] - target[q + 1],
        dz = p[q + 2] - target[q + 2],
        lag = Math.hypot(dx, dy, dz),
        retain = Math.min(1, 0.06 / (lag || 1));
      for (let b = 0; b < beadsPerCluster; b++) {
        const j = (i * beadsPerCluster + b) * 3;
        solver.sample(beadRest[j], beadRest[j + 1], beadRest[j + 2], sample);
        dummy.position.set(
          sample[0] + dx * retain,
          sample[1] + dy * retain,
          sample[2] + dz * retain,
        );
        dummy.scale.setScalar(beadRadius);
        dummy.updateMatrix();
        mesh.setMatrixAt(i * beadsPerCluster + b, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    uploads++;
  }
  function reset() {
    p.set(rest);
    target.set(rest);
    v.fill(0);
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
      for (let i = 0; i < count; i++)
        for (let j = i + 1; j < count; j++) {
          const a = i * 3,
            b = j * 3,
            dx = p[b] - p[a],
            dy = p[b + 1] - p[a + 1],
            dz = p[b + 2] - p[a + 2],
            d = Math.hypot(dx, dy, dz);
          if (d > 1e-7 && d < 0.6) {
            // Report real pack contacts to audio without ejecting beads from
            // the shell. The cage carries all visible positions.
            collisions++;
          }
        }
    }
    sleeping = !solver.contacts.size && energy < 1e-6;
    if (steps || changed) draw();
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
        finite: p.every(Number.isFinite),
      };
    },
    positions: p,
    rest,
    beadRest,
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
      root.remove(mesh);
    },
  };
}
