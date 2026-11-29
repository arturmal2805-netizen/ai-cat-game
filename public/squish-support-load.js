import * as T from "three";

export const SQUISH_CAT_MASS = 8.5;
const centroids = new WeakMap(), estimates = new WeakMap();

// Uniform closed-surface volume centroid, computed once per immutable geometry.
// Degenerate/invalid volume estimates use the bounded vertex mean instead.
function centroid(geometry) {
  const p = geometry.attributes.position, index = geometry.index;
  let cached = centroids.get(geometry);
  if (cached?.position === p && cached.version === p.version && cached.index === index && cached.indexVersion === index?.version)
    return cached.point;
  let volume = 0, x = 0, y = 0, z = 0;
  for (let i = 0, n = index?.count ?? p.count; i + 2 < n; i += 3) {
    const a = index ? index.getX(i) : i,
      b = index ? index.getX(i + 1) : i + 1,
      c = index ? index.getX(i + 2) : i + 2,
      ax = p.getX(a), ay = p.getY(a), az = p.getZ(a),
      bx = p.getX(b), by = p.getY(b), bz = p.getZ(b),
      cx = p.getX(c), cy = p.getY(c), cz = p.getZ(c),
      v = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    volume += v;
    x += v * (ax + bx + cx); y += v * (ay + by + cy); z += v * (az + bz + cz);
  }
  const point = new T.Vector3(x, y, z).multiplyScalar(1 / (4 * volume));
  // A centroid of native anatomy must stay inside its vertex bounds.
  const low = new T.Vector3(Infinity, Infinity, Infinity), high = low.clone().negate(), mean = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    x = p.getX(i); y = p.getY(i); z = p.getZ(i);
    low.x = Math.min(low.x, x); low.y = Math.min(low.y, y); low.z = Math.min(low.z, z);
    high.x = Math.max(high.x, x); high.y = Math.max(high.y, y); high.z = Math.max(high.z, z);
    mean.x += x; mean.y += y; mean.z += z;
  }
  if (!Number.isFinite(point.lengthSq()) || Math.abs(volume) < 1e-10 ||
      point.x < low.x || point.y < low.y || point.z < low.z ||
      point.x > high.x || point.y > high.y || point.z > high.z)
    point.copy(mean).multiplyScalar(1 / Math.max(1, p.count));
  centroids.set(geometry, { position: p, version: p.version, index, indexVersion: index?.version, point });
  return point;
}

// Bounded anatomical mass estimate, not measured animal tissue density:
// torso 64%, native face/head 25%, four articulated limbs 10%, tail 1%.
// Overlapping chest, fur, eyes and accessories do not add duplicate mass.
// Only current matrices/bones are sampled each frame; never scan posed vertices.
export function nativeCatCenterOfMass(model) {
  let e = estimates.get(model);
  if (!e) {
    const d = model.userData;
    e = { point: new T.Vector3(), scratch: new T.Vector3(), parts: [] };
    for (const [mesh, weight] of [[d.body, 0.64], [d.head?.getObjectByName("Face"), 0.25], [d.tailTip?.getObjectByName("TailCoat"), 0.01]])
      if (mesh?.geometry) e.parts.push({ mesh, weight });
    for (const j of d.legJoints || []) {
      e.parts.push({ mesh: j.shoulder, weight: 0.0125 });
      e.parts.push({ mesh: j.ankle, weight: 0.0125 });
    }
    estimates.set(model, e);
  }
  e.point.set(0, 0, 0);
  let total = 0;
  for (const p of e.parts) {
    if (p.mesh.geometry) e.scratch.copy(centroid(p.mesh.geometry)).applyMatrix4(p.mesh.matrixWorld);
    else e.scratch.setFromMatrixPosition(p.mesh.matrixWorld);
    e.point.addScaledVector(e.scratch, p.weight); total += p.weight;
  }
  if (total) e.point.multiplyScalar(1 / total);
  else e.point.setFromMatrixPosition(model.matrixWorld);
  return e.point;
}

// At most four planted native toes. Project the COM onto their convex hull,
// then minimize sum(share²) subject to nonnegative shares, sum=1 and resultant
// at that projection. Outside the hull torque balance is impossible: the nearest
// feasible resultant is used, without negative pulling forces or invented paws.
// Exhaustive active sets (<=15) avoid iteration, heap scratch and singular solves.
export function distributeSupportLoad(paws, center) {
  const n = Math.min(4, paws.length);
  if (!n) return;
  for (let i = 0; i < n; i++) paws[i].supportShare = 0;
  const ox = paws[0].point.x, oz = paws[0].point.z,
    tx = center.x - ox, tz = center.z - oz;
  let qx = 0, qz = 0, distance = Infinity, inside = false, scale = 0;
  for (let i = 0; i < n; i++) {
    const ax = paws[i].point.x - ox, az = paws[i].point.z - oz;
    scale = Math.max(scale, ax * ax + az * az);
    for (let j = i; j < n; j++) {
      const dx = paws[j].point.x - ox - ax, dz = paws[j].point.z - oz - az,
        length = dx * dx + dz * dz,
        t = length ? Math.max(0, Math.min(1, ((tx - ax) * dx + (tz - az) * dz) / length)) : 0,
        x = ax + t * dx, z = az + t * dz, d = (tx - x) ** 2 + (tz - z) ** 2;
      if (d < distance) { distance = d; qx = x; qz = z; }
      for (let k = j + 1; k < n; k++) {
        const ex = paws[k].point.x - ox - ax, ez = paws[k].point.z - oz - az,
          det = dx * ez - dz * ex;
        if (Math.abs(det) <= 1e-12 * Math.max(length, ex * ex + ez * ez)) continue;
        const b = ((tx - ax) * ez - (tz - az) * ex) / det,
          c = (dx * (tz - az) - dz * (tx - ax)) / det;
        if (b >= 0 && c >= 0 && b + c <= 1) inside = true;
      }
    }
  }
  if (inside) { qx = tx; qz = tz; }
  let best = Infinity, bestMask = 0, bestX = 0, bestZ = 0, bestMeanX = 0, bestMeanZ = 0, bestCount = 1;
  for (let mask = 1; mask < 1 << n; mask++) {
    let count = 0, mx = 0, mz = 0;
    for (let i = 0; i < n; i++) if (mask & 1 << i) { count++; mx += paws[i].point.x - ox; mz += paws[i].point.z - oz; }
    mx /= count; mz /= count;
    let xx = 0, xz = 0, zz = 0;
    for (let i = 0; i < n; i++) if (mask & 1 << i) {
      const x = paws[i].point.x - ox - mx, z = paws[i].point.z - oz - mz;
      xx += x * x; xz += x * z; zz += z * z;
    }
    // Sum of squared cross products avoids catastrophic cancellation in
    // xx*zz-xz*xz for nearly collinear rotated supports.
    let det = 0;
    for (let i = 0; i < n; i++) if (mask & 1 << i)
      for (let j = i + 1; j < n; j++) if (mask & 1 << j) {
        const cross = (paws[i].point.x - ox - mx) * (paws[j].point.z - oz - mz) -
          (paws[i].point.z - oz - mz) * (paws[j].point.x - ox - mx);
        det += cross * cross;
      }
    const dx = qx - mx, dz = qz - mz, trace = xx + zz;
    let lx = 0, lz = 0;
    if (det > 1e-24 * trace * trace) {
      lx = (zz * dx - xz * dz) / det; lz = (xx * dz - xz * dx) / det;
    } else if (trace > 0) {
      // Rank-one covariance pseudoinverse (coincident/collinear toes).
      lx = (xx * dx + xz * dz) / (trace * trace);
      lz = (xz * dx + zz * dz) / (trace * trace);
    }
    let cost = 0, rx = 0, rz = 0, feasible = true;
    for (let i = 0; i < n; i++) if (mask & 1 << i) {
      const x = paws[i].point.x - ox, z = paws[i].point.z - oz,
        w = 1 / count + (x - mx) * lx + (z - mz) * lz;
      if (w < -1e-10 || !Number.isFinite(w)) feasible = false;
      cost += w * w; rx += w * x; rz += w * z;
    }
    if (!feasible || (rx - qx) ** 2 + (rz - qz) ** 2 > 1e-18 * Math.max(scale, 1e-12)) continue;
    if (cost < best) { best = cost; bestMask = mask; bestX = lx; bestZ = lz; bestMeanX = mx; bestMeanZ = mz; bestCount = count; }
  }
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const w = bestMask & 1 << i ? Math.max(0, 1 / bestCount + (paws[i].point.x - ox - bestMeanX) * bestX + (paws[i].point.z - oz - bestMeanZ) * bestZ) : 0;
    paws[i].supportShare = w; sum += w;
  }
  // Finite fallback for unsupported malformed geometry; ordinary native inputs
  // always have at least a feasible nearest vertex/edge active set.
  if (!sum) { paws[0].supportShare = 1; return; }
  for (let i = 0; i < n; i++) paws[i].supportShare /= sum;
}
