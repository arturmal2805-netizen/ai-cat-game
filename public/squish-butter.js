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
// Eight small, precomputed crown patches. Their radial length is about 9% of
// the Butter diameter and their lift is capped below 5% of that diameter.
const BUTTER_SECTORS = 8;
const SECTOR_ANGLE = Math.PI * 2 / BUTTER_SECTORS;
const crackGLSL = `varying float vButterDamage; varying vec2 vButterUV;varying vec3 vButterRest;uniform sampler2D uButterCracks;uniform float uButterOpen[8];`;
export function createButterShell({ root, solver, body, attach }) {
  const g = body.geometry.clone(),
    pos = g.attributes.position,
    normal = g.attributes.normal,
    rest = pos.array.slice(),
    damage = new Float32Array(pos.count),
    opening = new Float32Array(BUTTER_SECTORS),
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
 int sector=int(floor(angle/0.78539816));float opened=0.;
 for(int n=0;n<8;n++){if(n==sector)opened=uButterOpen[n];}
 float radius=length(vButterRest.xz);
 float q=(radius-.85)/.285;
 float halfWidth=.045+.255*sqrt(max(0.,1.-q*q*q*q));
 if(opened>.5&&vButterRest.y>2.02&&abs(q)<1.&&abs(angle-(float(sector)+.5)*.78539816)<halfWidth)discard;
 vec2 cell=texture2D(uButterCracks,vButterUV*vec2(2.1,1.5)).rg;float crack=cell.x*smoothstep(.018,.19,vButterDamage);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.43,.16),crack*.17);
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
    "warehouse-strain-butter-shell-v18-rounded-patches";
  const shell = attach(
    g,
    material,
    "Butter rind · strain cracks and actual exposed core",
  );
  // The exposed centre is the *same* deforming collision body. Tint its crown
  // like soft buttercream, fading into a warm base under the unbroken rind.
  // Vertex colour follows the original body vertices through every solver step.
  const coreTint = new Float32Array(rest.length),
    cream = new T.Color(0xffda93), base = new T.Color(0xe8af65),
    tint = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const k = i * 3, radius = Math.hypot(rest[k], rest[k + 2]);
    const edge = T.MathUtils.smoothstep(radius, 0.38, 2.12);
    tint.copy(cream).lerp(base, edge * edge);
    coreTint[k] = tint.r; coreTint[k + 1] = tint.g; coreTint[k + 2] = tint.b;
  }
  body.geometry.setAttribute("color", new T.BufferAttribute(coreTint, 3));
  body.material.color.setHex(0xffffff);
  body.material.vertexColors = true;
  body.material.emissive.setHex(0xb77d3b);
  body.material.emissiveIntensity = 0.055;
  body.material.roughness = 0.28;
  body.material.clearcoat = 0.68;
  body.material.clearcoatRoughness = 0.2;
  // Stable fracture cells cut real rendered rind triangles. The displaced
  // plate is a smooth, thick surface fitted to the same deforming core.
  const pieceMaterial = new T.MeshPhysicalMaterial({
    color: 0xf4c577, roughness: 0.4, clearcoat: 0.17,
    emissive: 0xf7bf70, emissiveIntensity: 0.31,
    side: T.DoubleSide,
  });
  const brokenEdgeMaterial = new T.MeshPhysicalMaterial({
    color: 0xffdda0, roughness: 0.49, clearcoat: 0.14,
    emissive: 0xffcf8c, emissiveIntensity: 0.55,
    side: T.DoubleSide,
  });
  const cells = Array.from({ length: BUTTER_SECTORS }, (_, id) => {
    const angle = (id + 0.5) * SECTOR_ANGLE;
    return {
      id, x: Math.cos(angle) * 0.95, z: Math.sin(angle) * 0.95,
      triangles: [], neighbors: [], broken: false, active: false,
      strain: 0, age: 0, openAmount: 0, mesh: null, plate: null, anchorIds: [],
      maxLift: 0,
    };
  });
  for (let tri = 0; tri < cutTriangles.length; tri++) {
    const offset = tri * 3;
    const a = intactIndex[offset] * 3, b = intactIndex[offset + 1] * 3,
      c = intactIndex[offset + 2] * 3;
    const y = (rest[a + 1] + rest[b + 1] + rest[c + 1]) / 3;
    const x = (rest[a] + rest[b] + rest[c]) / 3;
    const z = (rest[a + 2] + rest[b + 2] + rest[c + 2]) / 3;
    // Only the compressed crown can tear. The ears, cheeks and face remain
    // continuous and the source triangles are removed only where a patch lifts.
    if (y < 2.1) continue;
    const radius = Math.hypot(x, z);
    if (radius < 0.62 || radius > 1.08) continue;
    const angle = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
    const sector = Math.floor(angle / SECTOR_ANGLE);
    const center = (sector + 0.5) * SECTOR_ANGLE;
    const t = (radius - 0.62) / 0.46;
    const halfWidth = 0.035 + 0.205 *
      Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 4));
    if (Math.abs(angle - center) < halfWidth) cells[sector].triangles.push(tri);
  }
  for (const cell of cells)
    cell.neighbors = cells.filter(other => other !== cell &&
      Math.hypot(cell.x - other.x, cell.z - other.z) < 1.12).map(other => other.id);
  let last = -1, cracked = 0, detached = 0, removedTriangles = 0,
    brokenLinks = 0, fractureCooldown = 0;
  const livePosition = g.attributes.position.array;
  const liveNormal = g.attributes.normal.array;
  const bodyPosition = body.geometry.attributes.position.array;
  const bodyNormal = body.geometry.attributes.normal.array;
  function smoothPlate(cell) {
    const rows = 10, columns = 10, width = columns + 1,
      count = (rows + 1) * width,
      restPoints = new Float32Array(count * 3),
      restNormals = new Float32Array(count * 3),
      indices = [],
      angle = (cell.id + 0.5) * SECTOR_ANGLE,
      [sx, sy, sz] = solver.size,
      rx = sx * 0.49, ry = sy * 0.37, rz = sz * 0.49,
      centerY = sy * 0.38;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      for (let column = 0; column <= columns; column++) {
        const side = Math.abs(column / columns * 2 - 1),
          // Rounded corners keep the opened pieces from reading as sharp
          // triangles. The crown is still cut from its original indexed mesh.
          radius = 0.62 + 0.46 * t - 0.035 * Math.pow(side, 4) * t * t,
          halfWidth = 0.035 + 0.205 *
            Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 4)),
          theta = angle + (column / columns - 0.5) * 2 * halfWidth,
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
      }
    const upperIndexCount = indices.length;
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const a = row * width + column, b = a + width;
        quad(count + b, count + b + 1, count + a, count + a + 1);
      }
    // A middle edge ring gives each broken plate a rounded, visible cross
    // section. The former two-surface strip read as a thin paper wedge.
    const boundary = [];
    for (let column = 0; column < columns; column++) boundary.push(column);
    for (let row = 0; row < rows; row++) boundary.push(row * width + columns);
    for (let column = columns; column > 0; column--)
      boundary.push(rows * width + column);
    for (let row = rows; row > 0; row--) boundary.push(row * width);
    for (let i = 0; i < boundary.length; i++) {
      const j = (i + 1) % boundary.length,
        a = boundary[i], b = boundary[j],
        m = count * 2 + i, n = count * 2 + j;
      quad(a, b, m, n);
      quad(m, n, count + a, count + b);
    }
    const positions = new Float32Array((count * 2 + boundary.length) * 3);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.addGroup(0, upperIndexCount, 0);
    geometry.addGroup(upperIndexCount, indices.length - upperIndexCount, 1);
    let maxSpan = 0;
    for (let i = 0; i < count; i++)
      for (let j = i + 1; j < count; j++)
        maxSpan = Math.max(maxSpan, Math.hypot(
          restPoints[i * 3] - restPoints[j * 3],
          restPoints[i * 3 + 2] - restPoints[j * 3 + 2]));
    return { geometry, restPoints, restNormals, count, rows, columns, width,
      boundary, maxLengthRatio: maxSpan / Math.max(sx, sz) };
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
    const piece = new T.Mesh(plate.geometry,
      [pieceMaterial, brokenEdgeMaterial]);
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
    cell.openAmount = 0;
    brokenLinks += cell.neighbors.filter(id => cells[id].broken).length;
    detached++;
    g.index.needsUpdate = true;
  }
  function update(dt) {
    cracked = 0;
    const h = Math.min(Math.max(dt, 0), 0.05);
    fractureCooldown = Math.max(0, fractureCooldown - h);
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
          open = Math.max(open, (1 - T.MathUtils.smoothstep(distance, 0.22, 0.65)) * 0.07);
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
          if (detached >= 6 || fractureCooldown > 0 || cell.broken ||
              !cell.triangles.length) continue;
          if (!contacts.some(contact =>
            Math.hypot(contact.point[0] - cell.x, contact.point[2] - cell.z) < 1.45))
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
          const threshold = (weakened ? 0.29 : 0.32) +
            (cell.id % 3) * 0.018;
          if (cell.strain - threshold > excess) {
            candidate = cell; excess = cell.strain - threshold;
          }
        }
        if (candidate) {
          detach(candidate);
          // One physical tear at a time. Further tears need continuing
          // measured strain *and* a short propagation interval; the entire
          // crown no longer explodes in the first eligible solver frame.
          fractureCooldown = 0.72;
        }
      }
    }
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
      // A released edge follows the measured local shell damage. Once the
      // pressure leaves it relaxes toward a partially open residual crease.
      let localDamage = cell.strain;
      for (const id of cell.anchorIds)
        localDamage = Math.max(localDamage, damage[id]);
      const targetOpen = solver.contacts.size ?
        T.MathUtils.clamp(localDamage * 1.5, 0.4, 1) : 0.25;
      cell.openAmount += (targetOpen - cell.openAmount) *
        (1 - Math.exp(-h * 2.1));
      const settle = cell.openAmount;
      const radial = Math.hypot(cell.x, cell.z) || 1;
      cell.mesh.position.set(cx, cy, cz);
      cell.mesh.rotation.set(0, 0, 0);
      const platePositions = cell.mesh.geometry.attributes.position.array;
      const point = [0, 0, 0];
      const center = [cx, cy, cz];
      cell.maxLift = 0;
      for (let i = 0; i < cell.plate.count; i++) {
        const k = i * 3;
        solver.sample(cell.plate.restPoints[k], cell.plate.restPoints[k + 1],
          cell.plate.restPoints[k + 2], point);
        const row = Math.floor(i / cell.plate.width),
          column = i % cell.plate.width,
          t = row / cell.plate.rows,
          side = Math.abs(column / cell.plate.columns * 2 - 1),
          // Open the outer lip up and away while the inner edge follows the
          // depressed core. This creates a bowl, not flat wedges on a sphere.
          spread = settle * (0.015 + 0.09 * t),
          curl = settle * (-0.012 * (1 - t) ** 2 + 0.11 * t * t +
            0.025 * (1 - side * side) * Math.sin(Math.PI * t)),
          belly = (1 - side * side) * Math.sin(Math.PI * t),
          thickness = 0.055 + 0.012 * t + 0.025 * belly,
          skin = 0.075 + 0.015 * t + 0.02 * belly;
        for (let axis = 0; axis < 3; axis++) {
          const outward = axis === 0 ? cell.x / radial :
            axis === 2 ? cell.z / radial : 0;
          const top = point[axis] + cell.plate.restNormals[k + axis] * skin +
            outward * spread + (axis === 1 ? curl : 0);
          if (axis === 1) cell.maxLift = Math.max(cell.maxLift, top - point[1]);
          platePositions[k + axis] = top - center[axis];
          platePositions[(i + cell.plate.count) * 3 + axis] = top -
            cell.plate.restNormals[k + axis] * thickness - center[axis];
        }
      }
      for (let i = 0; i < cell.plate.boundary.length; i++) {
        const vertex = cell.plate.boundary[i], k = vertex * 3,
          edge = (cell.plate.count * 2 + i) * 3;
        for (let axis = 0; axis < 3; axis++) {
          platePositions[edge + axis] =
            (platePositions[k + axis] +
              platePositions[(cell.plate.count + vertex) * 3 + axis]) * 0.5 +
            cell.plate.restNormals[k + axis] * 0.012;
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
        cell.strain = cell.age = cell.openAmount = cell.maxLift = 0;
        cell.anchorIds = []; cell.plate = null;
      }
      g.index.array.set(intactIndex);
      g.index.needsUpdate = true;
      cutTriangles.fill(0);
      opening.fill(0);
      last = -1; cracked = detached = removedTriangles = brokenLinks = 0;
      fractureCooldown = 0;
    },
    get diagnostics() {
      const maxSurfaceDamage = Math.max(...damage);
      // Reporting only: fracture remains driven by contact and cage damage.
      const stage = !solver.contacts.size ? (detached ? 8 : 1) :
        detached >= 5 ? 7 : detached >= 2 ? 6 : detached ? 5 :
          maxSurfaceDamage >= 0.2 ? 4 : maxSurfaceDamage >= 0.04 ? 3 : 2;
      return { stage, crackedVertices: cracked, maxSurfaceDamage,
        detached, removedTriangles, brokenLinks,
        fractureCells: cells.length,
        patchTriangleCounts: cells.map(cell => cell.triangles.length),
        patchStrain: cells.map(cell => cell.strain),
        patchLengthRatios: cells.filter(cell => cell.broken)
          .map(cell => cell.plate.maxLengthRatio),
        patchLiftRatios: cells.filter(cell => cell.broken)
          .map(cell => cell.maxLift / Math.max(solver.size[0], solver.size[2])),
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
      brokenEdgeMaterial.dispose();
      releaseCrackChart();
    },
  };
}
