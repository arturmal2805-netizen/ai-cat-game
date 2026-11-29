import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
// Construction-only, local smoothing of the soft ear's nonindexed bevel.
// Average coincident corners within 40 degrees; deliberate sharper creases
// retain separate normals. Positions/indices/triangles never weld or change.
export function smoothGiantEarNormals(geometry, creaseAngle = 40 * Math.PI / 180) {
  const position = geometry.attributes.position,
    normal = geometry.attributes.normal,
    original = normal.array.slice(),
    weights = new Float32Array(position.count),
    groups = new Map(),
    threshold = Math.cos(creaseAngle);
  if (geometry.index) throw new TypeError("Giant ears must retain their nonindexed geometry");
  for (let i = 0; i < position.count; i++) {
    const key = position.getX(i) + "," + position.getY(i) + "," + position.getZ(i);
    let group = groups.get(key);
    if (!group) groups.set(key, group = []);
    group.push(i);
    const first = Math.floor(i / 3) * 3,
      a = first + (i + 1) % 3, b = first + (i + 2) % 3,
      ux = position.getX(a) - position.getX(i),
      uy = position.getY(a) - position.getY(i),
      uz = position.getZ(a) - position.getZ(i),
      vx = position.getX(b) - position.getX(i),
      vy = position.getY(b) - position.getY(i),
      vz = position.getZ(b) - position.getZ(i);
    weights[i] = Math.atan2(Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), ux * vx + uy * vy + uz * vz);
  }
  for (const group of groups.values()) {
    for (const i of group) {
      const k = i * 3;
      let x = 0, y = 0, z = 0, different = false;
      for (const j of group) {
        const q = j * 3;
        if (original[k] * original[q] + original[k + 1] * original[q + 1] + original[k + 2] * original[q + 2] < threshold) continue;
        different ||= (original[k] - original[q]) ** 2 +
          (original[k + 1] - original[q + 1]) ** 2 +
          (original[k + 2] - original[q + 2]) ** 2 > 1e-12;
        x += original[q] * weights[j];
        y += original[q + 1] * weights[j];
        z += original[q + 2] * weights[j];
      }
      const length = Math.hypot(x, y, z);
      if (different && length > 1e-8) normal.setXYZ(i, x / length, y / length, z / length);
    }
  }
  normal.needsUpdate = true;
}
export function giantCatGeometry(size) {
  const [sx, sy, sz] = size,
    parts = [];
  const ellipsoid = (scale, centre, segments = 40) => {
    const g = new T.SphereGeometry(1, segments, 24);
    g.scale(...scale);
    g.translate(...centre);
    parts.push(g);
  };
  // One continuous plush torso replaces intersecting belly/head spheres, whose
  // overlapping surfaces made two hard crescent seams in the rendered giant.
  const torso = new T.SphereGeometry(1, 64, 48);
  torso.scale(sx * 0.43, sy * 0.37, sz * 0.43);
  torso.translate(0, sy * 0.35, -sz * 0.01);
  parts.push(torso);
  // Four independently loaded paws still bind to the shared soft-body cage.
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      ellipsoid(
        [sx * 0.17, sy * 0.115, sz * 0.16],
        [x * sx * 0.3, sy * 0.12, z * sz * 0.34],
        28,
      );
  const tail = new T.CatmullRomCurve3([
    new T.Vector3(sx * 0.22, sy * 0.22, -sz * 0.34),
    new T.Vector3(sx * 0.4, sy * 0.22, -sz * 0.42),
    new T.Vector3(sx * 0.48, sy * 0.3, -sz * 0.27),
    new T.Vector3(sx * 0.38, sy * 0.32, -sz * 0.23),
  ]);
  parts.push(new T.TubeGeometry(tail, 40, sy * 0.055, 10, false));
  const geometry = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return geometry;
}
export function giantRestHeight(size, x, z) {
  const [sx, sy, sz] = size;
  let top = 0;
  const ellipse = (cx, cy, cz, rx, ry, rz) => {
    const q = 1 - ((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2;
    if (q >= 0) top = Math.max(top, cy + ry * Math.sqrt(q));
  };
  ellipse(0, sy * 0.35, -sz * 0.01, sx * 0.43, sy * 0.37, sz * 0.43);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      ellipse(
        a * sx * 0.3,
        sy * 0.12,
        b * sz * 0.34,
        sx * 0.17,
        sy * 0.115,
        sz * 0.16,
      );
  return top;
}
