import * as T from "three";
import { groomFur } from "./chichi-sculpt.js";
// Shape the load-bearing rest surface and its groom source identically. The
// facial overlay occupies the upper hemisphere, so only the lower skirt is
// scalloped; native paws still land on the original smooth crown.
export function shapeCloudRestGeometry(geometry, size) {
  const a = geometry.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i),
      nx = x / (size[0] * 0.49),
      ny = (y - size[1] * 0.38) / (size[1] * 0.37),
      nz = z / (size[2] * 0.49),
      theta = Math.atan2(nz, nx),
      phi = Math.acos(T.MathUtils.clamp(ny, -1, 1)),
      side = Math.sin(phi) ** 1.5,
      lower = T.MathUtils.smoothstep(-ny, 0.08, 0.72),
      lobe = side * lower * (
        0.13 * Math.sin(8 * theta + 1.3 * Math.cos(3 * phi)) +
        0.055 * Math.sin(13 * theta - 2 * phi)
      );
    a.setXYZ(i, x + nx * lobe, y + ny * lobe, z + nz * lobe);
  }
  geometry.computeVertexNormals();
  return geometry;
}
// Reuse the original game's continuous groom authoring for a NEW toy prop.
// This returns its own clone; no approved cat geometry/anatomy is modified.
export function cloudFleeceGeometry(size, count = 8000) {
  const surface = new T.SphereGeometry(1, 48, 32);
  surface.scale(size[0] * 0.49, size[1] * 0.37, size[2] * 0.49);
  surface.translate(0, size[1] * 0.38, 0);
  shapeCloudRestGeometry(surface, size);
  const g = groomFur(surface, count, {
    seed: 4419,
    length: 0.12,
    width: 0.003,
    region: "warehouse-cloud",
    colorRange: 1,
    surfaceKey: "warehouse-cloud-wool-v3-" + size.join(","),
  });
  surface.dispose();
  const p = g.attributes.position,
    uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = Math.atan2(p.getX(i), p.getZ(i)) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = p.getY(i) / size[1];
  }
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  return g;
}
