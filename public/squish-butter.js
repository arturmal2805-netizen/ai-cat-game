import * as T from "three";
// A finite rind over a distinct deforming core. Damage comes from the solver's
// measured local strain; neither a click nor a timer can independently fracture it.
export function cageScalar(s, field, x, y, z) {
  const [nx, ny, nz] = s.resolution,
    [sx, sy, sz] = s.size,
    c = T.MathUtils.clamp,
    fx = c((x / sx + 0.5) * (nx - 1), 0, nx - 1 - 1e-8),
    fy = c((y / sy) * (ny - 1), 0, ny - 1 - 1e-8),
    fz = c((z / sz + 0.5) * (nz - 1), 0, nz - 1 - 1e-8),
    ix = Math.floor(fx),
    iy = Math.floor(fy),
    iz = Math.floor(fz),
    tx = fx - ix,
    ty = fy - iy,
    tz = fz - iz;
  let v = 0;
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++)
      for (let d = 0; d < 2; d++)
        v +=
          field[((iy + a) * nz + iz + b) * nx + ix + d] *
          (a ? ty : 1 - ty) *
          (b ? tz : 1 - tz) *
          (d ? tx : 1 - tx);
  return v;
}
let crackChart = null,
  chartOwners = 0;
function retainCrackChart() {
  chartOwners++;
  if (crackChart) return crackChart;
  const width = 256,
    height = 256,
    // Large, irregular rind plates read as a broken butter crust. The former
    // 9x chart tiled 3x2 produced a fine honeycomb even under one paw.
    cells = 5,
    data = new Uint8Array(width * height * 4),
    hash = (x, y, k) => {
      const n =
        Math.sin(
          (((x % cells) + cells) % cells) * 127.1 +
            (((y % cells) + cells) % cells) * 311.7 +
            k * 74.7,
        ) * 43758.5453;
      return n - Math.floor(n);
    };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const px = (x / width) * cells,
        py = (y / height) * cells,
        bx = Math.floor(px),
        by = Math.floor(py),
        fx = px - bx,
        fy = py - by;
      let first = 10,
        second = 10,
        id = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const d = Math.hypot(
            dx + hash(bx + dx, by + dy, 0) - fx,
            dy + hash(bx + dx, by + dy, 1) - fy,
          );
          if (d < first) {
            second = first;
            first = d;
            id = hash(bx + dx, by + dy, 2);
          } else second = Math.min(second, d);
        }
      const i = (y * width + x) * 4;
      data[i] = Math.round(
        (1 - T.MathUtils.smoothstep(second - first, 0.035, 0.17)) * 255,
      );
      data[i + 1] = Math.round(id * 255);
      data[i + 2] = Math.round(first * 180);
      data[i + 3] = 255;
    }
  const texture = new T.DataTexture(data, width, height);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  crackChart = texture;
  return texture;
}
function releaseCrackChart() {
  if (--chartOwners <= 0) {
    crackChart?.dispose();
    crackChart = null;
    chartOwners = 0;
  }
}
const crackGLSL = `varying float vButterDamage; varying vec2 vButterUV;varying vec3 vButterRest;uniform sampler2D uButterCracks;uniform float uButterOpen[8];`;
export function createButterShell({ root, solver, body, attach }) {
  const g = body.geometry.clone(),
    pos = g.attributes.position,
    normal = g.attributes.normal,
    rest = pos.array.slice(),
    damage = new Float32Array(pos.count),
    opening = new Float32Array(8),
    intactIndex = g.index.array.slice(),
    cutTriangles = new Uint8Array(intactIndex.length / 3);
  g.setAttribute("butterRest", new T.BufferAttribute(rest, 3));
  g.setAttribute("squishDamage", new T.BufferAttribute(damage, 1));
  for (let i = 0; i < pos.count; i++)
    for (let k = 0; k < 3; k++)
      pos.array[i * 3 + k] += normal.array[i * 3 + k] * 0.08;
  const chart = retainCrackChart();
  const material = new T.MeshPhysicalMaterial({
    color: 0xf4c172,
    roughness: 0.31,
    clearcoat: 0.34,
    clearcoatRoughness: 0.25,
    emissive: 0xe5a84d,
    emissiveIntensity: 0.04,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uButterCracks = { value: chart };
    shader.uniforms.uButterOpen = { value: opening };
    shader.vertexShader =
      "attribute float squishDamage;attribute vec3 butterRest;varying float vButterDamage;varying vec2 vButterUV;varying vec3 vButterRest;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvButterDamage=squishDamage;vButterUV=uv;vButterRest=butterRest;",
    );
    shader.fragmentShader = crackGLSL + "\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 float angle=atan(vButterRest.z,vButterRest.x);if(angle<0.)angle+=6.2831853;
 int sector=int(floor(angle/.78539816));float opened=0.;
 for(int n=0;n<8;n++){if(n==sector)opened=uButterOpen[n];}
 float radius=length(vButterRest.xz);
 if(opened>.5&&vButterRest.y>2.1&&radius>.16&&radius<1.86&&abs(angle-(float(sector)+.5)*.78539816)<.385)discard;
 vec2 cell=texture2D(uButterCracks,vButterUV*vec2(2.1,1.5)).rg;float crack=cell.x*smoothstep(.10,.34,vButterDamage);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.43,.16),crack*.12);
 `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+crack*.35,0.,1.);",
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      T.ShaderChunk.fog_fragment.replace(
        "fogFactor );",
        "min(fogFactor,.08) );",
      ),
    );
  };
  material.customProgramCacheKey = () =>
    "warehouse-strain-butter-shell-v14-smooth-cut";
  const shell = attach(
    g,
    material,
    "Butter rind · strain cracks and actual exposed core",
  );
  body.material.color.setHex(0xe9aa58);
  body.material.emissive.setHex(0xb77d3b);
  body.material.emissiveIntensity = 0.08;
  body.material.roughness = 0.54;
  // Stable fracture cells cut real rendered rind triangles. The displaced
  // plate is a smooth, thick surface fitted to the same deforming core.
  const pieceMaterial = new T.MeshPhysicalMaterial({
    color: 0xf4c577, roughness: 0.4, clearcoat: 0.17,
    emissive: 0xd9944b, emissiveIntensity: 0.12,
    side: T.DoubleSide,
  });
  const cells = Array.from({ length: 8 }, (_, id) => {
    const angle = (id + 0.5) * Math.PI / 4;
    return {
      id, x: Math.cos(angle) * 0.95, z: Math.sin(angle) * 0.95,
      triangles: [], neighbors: [], broken: false, active: false,
      strain: 0, age: 0, mesh: null, plate: null, anchorIds: [],
    };
  });
  for (let tri = 0; tri < cutTriangles.length; tri++) {
    const offset = tri * 3;
    const a = intactIndex[offset] * 3, b = intactIndex[offset + 1] * 3,
      c = intactIndex[offset + 2] * 3;
    const y = (rest[a + 1] + rest[b + 1] + rest[c + 1]) / 3;
    const x = (rest[a] + rest[b] + rest[c]) / 3;
    const z = (rest[a + 2] + rest[b + 2] + rest[c + 2]) / 3;
    // A paw breaks the crown. Keeping the cheeks and face in the continuous
    // rind prevents a single cell from becoming a giant hanging face slab.
    if (y < 2.1 || Math.hypot(x, z) > 1.86) continue;
    const radius = Math.hypot(x, z);
    if (radius < 0.16) continue;
    const angle = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
    const sector = Math.floor(angle / (Math.PI / 4));
    const center = (sector + 0.5) * Math.PI / 4;
    // Wide rounded crown plates run from the paw basin to the outer rim.
    // Actual source triangles are cut out, so the opening reveals the core.
    if (Math.abs(angle - center) < 0.365) cells[sector].triangles.push(tri);
  }
  for (const cell of cells)
    cell.neighbors = cells.filter(other => other !== cell &&
      Math.hypot(cell.x - other.x, cell.z - other.z) < 0.84).map(other => other.id);
  let last = -1, cracked = 0, detached = 0, removedTriangles = 0,
    brokenLinks = 0;
  const livePosition = g.attributes.position.array;
  const liveNormal = g.attributes.normal.array;
  const bodyPosition = body.geometry.attributes.position.array;
  const bodyNormal = body.geometry.attributes.normal.array;
  function smoothPlate(cell) {
    const rows = 12, columns = 12, width = columns + 1,
      count = (rows + 1) * width,
      restPoints = new Float32Array(count * 3),
      restNormals = new Float32Array(count * 3),
      positions = new Float32Array(count * 6),
      indices = [],
      angle = (cell.id + 0.5) * Math.PI / 4,
      [sx, sy, sz] = solver.size,
      rx = sx * 0.49, ry = sy * 0.37, rz = sz * 0.49,
      centerY = sy * 0.38;
    for (let row = 0; row <= rows; row++) {
      const radius = 0.16 + (1.84 - 0.16) * row / rows;
      for (let column = 0; column <= columns; column++) {
        const theta = angle + (column / columns - 0.5) * 0.76,
          x = radius * Math.cos(theta), z = radius * Math.sin(theta),
          y = centerY + ry * Math.sqrt(Math.max(0.04,
            1 - x * x / (rx * rx) - z * z / (rz * rz))),
          i = (row * width + column) * 3,
          n = new T.Vector3(x / (rx * rx), (y - centerY) / (ry * ry),
            z / (rz * rz)).normalize();
        restPoints.set([x, y, z], i);
        restNormals.set([n.x, n.y, n.z], i);
      }
    }
    const quad = (a, b, c, d) => indices.push(a, b, c, b, d, c);
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const a = row * width + column, b = a + width;
        quad(a, a + 1, b, b + 1);
        quad(count + b, count + b + 1, count + a, count + a + 1);
      }
    const side = (a, b) => quad(a, count + a, b, count + b);
    for (let column = 0; column < columns; column++) {
      side(column + 1, column);
      side(rows * width + column, rows * width + column + 1);
    }
    for (let row = 0; row < rows; row++) {
      side(row * width, (row + 1) * width);
      side((row + 1) * width + columns, row * width + columns);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    return { geometry, restPoints, restNormals, count };
  }
  function detach(cell) {
    if (cell.broken || !cell.triangles.length) return;
    const anchorIds = [];
    let cx = 0, cy = 0, cz = 0;
    for (const tri of cell.triangles) {
      const offset = tri * 3;
      const firstId = intactIndex[offset];
      for (let axis = 0; axis < 3; axis++) {
        const id = intactIndex[offset + axis], k = id * 3;
        anchorIds.push(id);
        cx += livePosition[k];
        cy += livePosition[k + 1];
        cz += livePosition[k + 2];
      }
      // Cutting the indexed source rind exposes the distinct deforming core.
      g.index.array[offset] = g.index.array[offset + 1] =
        g.index.array[offset + 2] = firstId;
      cutTriangles[tri] = 1;
      removedTriangles++;
    }
    const inv = 1 / anchorIds.length;
    cx *= inv; cy *= inv; cz *= inv;
    const plate = smoothPlate(cell);
    const piece = new T.Mesh(plate.geometry, pieceMaterial);
    piece.name = `Butter opened shell plate ${cell.id}`;
    piece.receiveShadow = true;
    piece.position.set(cx, cy, cz);
    root.add(piece);
    cell.mesh = piece;
    cell.plate = plate;
    opening[cell.id] = 1;
    cell.anchorIds = anchorIds;
    cell.active = cell.broken = true;
    cell.age = 0;
    brokenLinks += cell.neighbors.filter(id => cells[id].broken).length;
    detached++;
    g.index.needsUpdate = true;
  }
  function update(dt) {
    cracked = 0;
    const geometryDirty = last !== solver.revision;
    if (geometryDirty) {
      last = solver.revision;
      const contacts = [...solver.contacts.values()];
      // The shell is the current displaced surface of the soft core. Keeping
      // its clone at the rest pose hid the actual compression beneath a rigid
      // cream cap, which also made separated pieces appear to grow upward.
      for (let i = 0; i < livePosition.length; i += 3) {
        let open = 0;
        for (const cell of cells) {
          if (!cell.broken) continue;
          const distance = Math.hypot(bodyPosition[i] - cell.x,
            bodyPosition[i + 2] - cell.z);
          // A broken plate lifts the adjoining rind away from the creamy
          // core. This is actual displaced geometry; the core remains the
          // collision surface that supports all four paws.
          open = Math.max(open, (1 - T.MathUtils.smoothstep(distance, 0.42, 1.32)) * 0.38);
        }
        for (let k = 0; k < 3; k++) {
          livePosition[i + k] = bodyPosition[i + k] + bodyNormal[i + k] * (0.08 + open);
          liveNormal[i + k] = bodyNormal[i + k];
        }
      }
      g.attributes.position.needsUpdate = true;
      g.attributes.normal.needsUpdate = true;
      g.computeBoundingSphere();
      for (let i = 0; i < pos.count; i++) {
        const d = cageScalar(solver, solver.damage,
          rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]);
        damage[i] = d;
        if (d > 0.2) cracked++;
      }
      g.attributes.squishDamage.needsUpdate = true;
      // Damage is sampled from the physical cage. A failed or stationary
      // contact cannot create a detached patch on its own.
      if (contacts.length) {
        let candidate = null, excess = 0;
        for (const cell of cells) {
          if (detached >= 5 || cell.broken || !cell.triangles.length) continue;
          if (!contacts.some(contact =>
            Math.hypot(contact.point[0] - cell.x, contact.point[2] - cell.z) < 1.35))
            continue;
          let peak = 0, sum = 0, count = 0;
          for (const tri of cell.triangles) {
            for (let k = 0; k < 3; k++) {
              const d = damage[intactIndex[tri * 3 + k]];
              peak = Math.max(peak, d); sum += d; count++;
            }
          }
          cell.strain = peak * 0.88 + (sum / count) * 0.12;
          const weakened = cell.neighbors.some(id => cells[id].broken);
          const threshold = (weakened ? 0.55 : 0.62) +
            (cell.id % 3) * 0.025;
          if (cell.strain - threshold > excess) {
            candidate = cell; excess = cell.strain - threshold;
          }
        }
        if (candidate) detach(candidate);
      }
    }
    const h = Math.min(Math.max(dt, 0), 0.05);
    for (const cell of cells) {
      if (!cell.mesh) continue;
      if (cell.active) cell.age += h;
      if (cell.age > 2.5) cell.active = false;
      if (!geometryDirty && !cell.active) continue;
      let cx = 0, cy = 0, cz = 0;
      for (const id of cell.anchorIds) {
        const k = id * 3;
        cx += livePosition[k]; cy += livePosition[k + 1]; cz += livePosition[k + 2];
      }
      const inv = 1 / cell.anchorIds.length;
      cx *= inv; cy *= inv; cz *= inv;
      const settle = Math.min(cell.age * 2.5, 1);
      const spread = 0.012 + settle * 0.43;
      const radial = Math.hypot(cell.x, cell.z) || 1;
      cell.mesh.position.set(cx + cell.x / radial * spread,
        cy + settle * 0.1,
        cz + cell.z / radial * spread);
      cell.mesh.rotation.set(settle * (cell.z / radial) * 0.6,
        0, -settle * (cell.x / radial) * 0.6);
      const platePositions = cell.mesh.geometry.attributes.position.array;
      const point = [0, 0, 0];
      const center = [cx, cy, cz];
      for (let i = 0; i < cell.plate.count; i++) {
        const k = i * 3;
        solver.sample(cell.plate.restPoints[k], cell.plate.restPoints[k + 1],
          cell.plate.restPoints[k + 2], point);
        for (let axis = 0; axis < 3; axis++) {
          const top = point[axis] + cell.plate.restNormals[k + axis] * 0.3;
          platePositions[k + axis] = top - center[axis];
          platePositions[(i + cell.plate.count) * 3 + axis] = top -
            cell.plate.restNormals[k + axis] * 0.16 - center[axis];
        }
      }
      cell.mesh.geometry.attributes.position.needsUpdate = true;
      cell.mesh.geometry.computeVertexNormals();
      cell.mesh.geometry.computeBoundingSphere();
    }
    return { damageVertices: cracked, detached, removedTriangles,
      activeFragments: cells.filter(cell => cell.active).length, brokenLinks };
  }
  return {
    update,
    reset() {
      for (const cell of cells) {
        if (cell.mesh) {
          cell.mesh.geometry.dispose();
          root.remove(cell.mesh);
        }
        cell.mesh = null; cell.broken = cell.active = false;
        cell.strain = cell.age = 0;
        cell.anchorIds = []; cell.plate = null;
      }
      g.index.array.set(intactIndex);
      g.index.needsUpdate = true;
      cutTriangles.fill(0);
      opening.fill(0);
      last = -1; cracked = detached = removedTriangles = brokenLinks = 0;
    },
    get diagnostics() {
      return { crackedVertices: cracked, maxSurfaceDamage: Math.max(...damage),
        detached, removedTriangles, brokenLinks,
        fractureCells: cells.length,
        brokenCellIds: cells.filter(cell => cell.broken).map(cell => cell.id),
        activeFragments: cells.filter(cell => cell.active).length };
    },
    dispose() {
      for (const cell of cells) {
        if (!cell.mesh) continue;
        cell.mesh.geometry.dispose();
        root.remove(cell.mesh);
      }
      pieceMaterial.dispose();
      releaseCrackChart();
    },
  };
}
