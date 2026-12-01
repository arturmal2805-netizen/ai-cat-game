import * as T from "three";

// The native paws repeatedly query the same deforming skin. Index its current
// world-space triangles once per geometry revision, then test only triangles
// under the paw. This preserves the actual rendered triangle, including the
// fine foam imprint, instead of substituting an analytic cage height.
export function createSquishSurfaceProbe(root, meshes, size) {
  const indexed = meshes.map((mesh) => ({ mesh, version: -1, matrix: [], cells: [] }));
  const cellSize = 0.45;
  const result = { y: -Infinity, nx: 0, ny: 1, nz: 0, object: null };

  function rebuild(entry) {
    const { mesh } = entry;
    const attr = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const matrix = mesh.matrixWorld.elements;
    const world = entry.world?.length === attr.count * 3
      ? entry.world : new Float64Array(attr.count * 3);
    const positions = attr.array;
    const direct = !attr.isInterleavedBufferAttribute && !attr.normalized && attr.itemSize === 3;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < attr.count; i++) {
      const j = i * 3;
      const x = direct ? positions[j] : attr.getX(i);
      const y = direct ? positions[j + 1] : attr.getY(i);
      const z = direct ? positions[j + 2] : attr.getZ(i);
      const wx = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
      const wy = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
      const wz = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
      world[j] = wx; world[j + 1] = wy; world[j + 2] = wz;
      minX = Math.min(minX, wx); maxX = Math.max(maxX, wx);
      minZ = Math.min(minZ, wz); maxZ = Math.max(maxZ, wz);
    }
    const nx = Math.max(1, Math.ceil((maxX - minX) / cellSize));
    const nz = Math.max(1, Math.ceil((maxZ - minZ) / cellSize));
    const cells = entry.cells.length === nx * nz
      ? entry.cells : new Array(nx * nz);
    if (cells === entry.cells)
      for (const cell of cells) if (cell) cell.length = 0;
    const triangles = index ? index.array : null;
    const count = Math.floor((index?.count ?? attr.count) / 3);
    for (let t = 0; t < count; t++) {
      const a = (triangles ? triangles[t * 3] : t * 3) * 3;
      const b = (triangles ? triangles[t * 3 + 1] : t * 3 + 1) * 3;
      const c = (triangles ? triangles[t * 3 + 2] : t * 3 + 2) * 3;
      const loX = Math.max(0, Math.floor((Math.min(world[a], world[b], world[c]) - minX) / cellSize));
      const hiX = Math.min(nx - 1, Math.floor((Math.max(world[a], world[b], world[c]) - minX) / cellSize));
      const loZ = Math.max(0, Math.floor((Math.min(world[a + 2], world[b + 2], world[c + 2]) - minZ) / cellSize));
      const hiZ = Math.min(nz - 1, Math.floor((Math.max(world[a + 2], world[b + 2], world[c + 2]) - minZ) / cellSize));
      for (let iz = loZ; iz <= hiZ; iz++)
        for (let ix = loX; ix <= hiX; ix++)
          (cells[iz * nx + ix] ||= []).push(t);
    }
    entry.world = world;
    entry.triangles = triangles;
    entry.count = count;
    entry.minX = minX;
    entry.maxX = maxX;
    entry.minZ = minZ;
    entry.maxZ = maxZ;
    entry.nx = nx;
    entry.nz = nz;
    entry.cells = cells;
    entry.version = attr.version;
    for (let i = 0; i < 16; i++) entry.matrix[i] = matrix[i];
  }

  function probe(x, z) {
    root.updateWorldMatrix(true, true);
    const ceiling = root.matrixWorld.elements[13] + size[1] + 2;
    result.y = -Infinity;
    result.object = null;
    for (const entry of indexed) {
      const attr = entry.mesh.geometry.attributes.position;
      const matrix = entry.mesh.matrixWorld.elements;
      if (entry.version !== attr.version || entry.matrix.some((v, i) => v !== matrix[i]))
        rebuild(entry);
      if (x < entry.minX || x > entry.maxX || z < entry.minZ || z > entry.maxZ) continue;
      const ix = Math.min(entry.nx - 1, Math.floor((x - entry.minX) / cellSize));
      const iz = Math.min(entry.nz - 1, Math.floor((z - entry.minZ) / cellSize));
      if (ix < 0 || iz < 0 || ix >= entry.nx || iz >= entry.nz) continue;
      const candidates = entry.cells[iz * entry.nx + ix];
      if (!candidates) continue;
      const p = entry.world, ids = entry.triangles;
      for (const t of candidates) {
        const a = (ids ? ids[t * 3] : t * 3) * 3;
        const b = (ids ? ids[t * 3 + 1] : t * 3 + 1) * 3;
        const c = (ids ? ids[t * 3 + 2] : t * 3 + 2) * 3;
        const abx = p[b] - p[a], abz = p[b + 2] - p[a + 2];
        const acx = p[c] - p[a], acz = p[c + 2] - p[a + 2];
        const normalY = abz * acx - abx * acz;
        // The existing raycaster sees only front-facing triangles.
        if (normalY <= 1e-12) continue;
        const qx = x - p[a], qz = z - p[a + 2];
        const u = (qz * acx - qx * acz) / normalY;
        const v = (abz * qx - abx * qz) / normalY;
        if (u < -1e-10 || v < -1e-10 || u + v > 1 + 1e-10) continue;
        const y = p[a + 1] + u * (p[b + 1] - p[a + 1]) + v * (p[c + 1] - p[a + 1]);
        if (y > ceiling || y <= result.y) continue;
        result.y = y;
        result.nx = (p[b + 1] - p[a + 1]) * acz - abz * (p[c + 1] - p[a + 1]);
        result.ny = normalY;
        result.nz = abx * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * acx;
        result.object = entry.mesh;
      }
    }
    return result.object ? result : null;
  }
  return {
    surface(x, z) { return probe(x, z)?.y ?? null; },
    surfaceInfo(x, z) {
      const hit = probe(x, z);
      return hit && {
        y: hit.y,
        point: new T.Vector3(x, hit.y, z),
        normal: new T.Vector3(hit.nx, hit.ny, hit.nz).normalize(),
        collider: hit.object.uuid,
      };
    },
  };
}
