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
const crackGLSL = `varying float vButterDamage; varying vec2 vButterUV;uniform sampler2D uButterCracks;`;
export function createButterShell({ root, solver, body, attach }) {
  const g = body.geometry.clone(),
    pos = g.attributes.position,
    normal = g.attributes.normal,
    rest = pos.array.slice(),
    damage = new Float32Array(pos.count),
    intactIndex = g.index.array.slice(),
    cutTriangles = new Uint8Array(intactIndex.length / 3);
  g.setAttribute("butterRest", new T.BufferAttribute(rest, 3));
  g.setAttribute("squishDamage", new T.BufferAttribute(damage, 1));
  for (let i = 0; i < pos.count; i++)
    for (let k = 0; k < 3; k++)
      pos.array[i * 3 + k] += normal.array[i * 3 + k] * 0.08;
  const chart = retainCrackChart();
  const material = new T.MeshPhysicalMaterial({
    color: 0xffd78c,
    roughness: 0.31,
    clearcoat: 0.34,
    clearcoatRoughness: 0.25,
    emissive: 0xe5a84d,
    emissiveIntensity: 0.1,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uButterCracks = { value: chart };
    shader.vertexShader =
      "attribute float squishDamage;varying float vButterDamage;varying vec2 vButterUV;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvButterDamage=squishDamage;vButterUV=uv;",
    );
    shader.fragmentShader = crackGLSL + "\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 vec2 cell=texture2D(uButterCracks,vButterUV*vec2(2.1,1.5)).rg;float crack=cell.x*smoothstep(.10,.34,vButterDamage);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.19,.045),crack*.22);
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
    "warehouse-strain-butter-shell-v7-geometric-edges";
  const shell = attach(
    g,
    material,
    "Butter rind · strain cracks and actual exposed core",
  );
  body.material.color.setHex(0xf2b45d);
  body.material.roughness = 0.54;
  // Stable fracture cells are cut from the *rendered rind triangles*. Their
  // detached geometry is exactly the removed patch, rather than a chip prop.
  const pieceMaterial = new T.MeshPhysicalMaterial({
    color: 0xffdfaa, roughness: 0.36, clearcoat: 0.2,
    side: T.DoubleSide,
  });
  const exposedEdgeMaterial = new T.MeshStandardMaterial({
    color: 0xd59a55, roughness: 0.78, side: T.DoubleSide,
  });
  const innerEdgeMaterial = new T.MeshStandardMaterial({
    color: 0xe9b97c, roughness: 0.78, side: T.DoubleSide,
  });
  const cells = Array.from({ length: 24 }, (_, id) => {
    const band = Math.floor(id / 8);
    const ring = [0.38, 0.86, 1.48][band];
    const angle = ((id % 8) + band * 0.34) * Math.PI / 4;
    return {
      id, x: Math.cos(angle) * ring, z: Math.sin(angle) * ring,
      triangles: [], neighbors: [], broken: false, active: false,
      strain: 0, age: 0, mesh: null, edgeMesh: null,
      edgeIds: [], edgeDepth: [], sourceIds: [], sourceBack: [], sourceSide: [],
      anchorIds: [],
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
    if (y < 2.25 || Math.hypot(x, z) > 1.72) continue;
    let nearest = cells[0], distance = Infinity;
    for (const cell of cells) {
      const d = (x - cell.x) ** 2 + (z - cell.z) ** 2;
      if (d < distance) { nearest = cell; distance = d; }
    }
    // Leave continuous rind between failures. Nearest-cell assignment alone
    // joins neighboring holes into a spiky annulus under the cat's paws.
    const patchRadius = nearest.id >= 16 ? 0.48 : 0.32;
    if (distance < patchRadius ** 2) nearest.triangles.push(tri);
  }
  for (const cell of cells)
    cell.neighbors = cells.filter(other => other !== cell &&
      Math.hypot(cell.x - other.x, cell.z - other.z) < 0.62).map(other => other.id);
  let last = -1, cracked = 0, detached = 0, removedTriangles = 0,
    brokenLinks = 0;
  const livePosition = g.attributes.position.array;
  const liveNormal = g.attributes.normal.array;
  const bodyPosition = body.geometry.attributes.position.array;
  const bodyNormal = body.geometry.attributes.normal.array;
  const at = id => {
    const k = id * 3;
    return [livePosition[k], livePosition[k + 1], livePosition[k + 2]];
  };
  const under = id => {
    const k = id * 3;
    return [livePosition[k] - liveNormal[k] * 0.055,
      livePosition[k + 1] - liveNormal[k + 1] * 0.055,
      livePosition[k + 2] - liveNormal[k + 2] * 0.055];
  };
  function detach(cell) {
    if (cell.broken || !cell.triangles.length) return;
    const points = [], edgeMap = new Map(), sourceIds = [], sourceBack = [], sourceSide = [], anchorIds = [];
    const edgePoints = [], edgeIds = [], edgeDepth = [];
    let cx = 0, cy = 0, cz = 0, vertices = 0;
    const face = (a, b, c, ids, backs, side = false) => {
      points.push(...a, ...b, ...c);
      sourceIds.push(...ids); sourceBack.push(...backs);
      sourceSide.push(side, side, side);
    };
    for (const tri of cell.triangles) {
      const offset = tri * 3;
      const ids = [intactIndex[offset], intactIndex[offset + 1], intactIndex[offset + 2]];
      const front = ids.map(at), back = ids.map(under);
      face(front[0], front[1], front[2], ids, [0, 0, 0]);
      face(back[2], back[1], back[0], [ids[2], ids[1], ids[0]], [1, 1, 1]);
      anchorIds.push(...ids);
      for (const point of front) { cx += point[0]; cy += point[1]; cz += point[2]; vertices++; }
      for (let e = 0; e < 3; e++) {
        const a = ids[e], b = ids[(e + 1) % 3];
        const key = `${Math.min(a, b)}:${Math.max(a, b)}`;
        const edge = edgeMap.get(key);
        if (edge) edge.count++;
        else edgeMap.set(key, { a, b, count: 1 });
      }
      g.index.array[offset] = g.index.array[offset + 1] =
        g.index.array[offset + 2] = ids[0];
      cutTriangles[tri] = 1;
      removedTriangles++;
    }
    for (const edge of edgeMap.values()) {
      if (edge.count !== 1) continue;
      const a = at(edge.a), b = at(edge.b), ab = under(edge.a), bb = under(edge.b);
      face(a, b, bb, [edge.a, edge.b, edge.b], [0, 0, 1], true);
      face(a, bb, ab, [edge.a, edge.b, edge.a], [0, 1, 1], true);
      // The intact rind gets a separate, physical thickness at the freshly
      // exposed perimeter. A flat dark texture cannot produce this side wall.
      const edgeWall = (point, id, depth) => {
        edgePoints.push(...point); edgeIds.push(id); edgeDepth.push(depth);
      };
      const deepA = a.map((v, k) => v - liveNormal[edge.a * 3 + k] * 0.12);
      const deepB = b.map((v, k) => v - liveNormal[edge.b * 3 + k] * 0.12);
      edgeWall(a, edge.a, 0); edgeWall(b, edge.b, 0); edgeWall(deepB, edge.b, 0.12);
      edgeWall(a, edge.a, 0); edgeWall(deepB, edge.b, 0.12); edgeWall(deepA, edge.a, 0.12);
    }
    const edgeGeometry = new T.BufferGeometry();
    edgeGeometry.setAttribute('position', new T.Float32BufferAttribute(edgePoints, 3));
    edgeGeometry.computeVertexNormals();
    const edgeMesh = new T.Mesh(edgeGeometry,
      cell.id >= 16 ? exposedEdgeMaterial : innerEdgeMaterial);
    edgeMesh.name = `Butter exposed real rind edge ${cell.id}`;
    edgeMesh.receiveShadow = true;
    root.add(edgeMesh);
    cx /= vertices; cy /= vertices; cz /= vertices;
    for (let k = 0; k < points.length; k += 3) {
      points[k] -= cx; points[k + 1] -= cy; points[k + 2] -= cz;
    }
    const pieceGeometry = new T.BufferGeometry();
    pieceGeometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    pieceGeometry.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(points.length), 3));
    pieceGeometry.computeBoundingSphere();
    const piece = new T.Mesh(pieceGeometry, pieceMaterial);
    piece.name = `Butter detached actual rind cell ${cell.id}`;
    piece.castShadow = false;
    piece.receiveShadow = true;
    piece.position.set(cx, cy, cz);
    root.add(piece);
    cell.mesh = piece;
    cell.edgeMesh = edgeMesh;
    cell.edgeIds = edgeIds;
    cell.edgeDepth = edgeDepth;
    cell.sourceIds = sourceIds;
    cell.sourceBack = sourceBack;
    cell.sourceSide = sourceSide;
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
      for (let i = 0; i < livePosition.length; i++) {
        livePosition[i] = bodyPosition[i] + bodyNormal[i] * 0.08;
        liveNormal[i] = bodyNormal[i];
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
        const centralBreaks = cells.slice(0, 8).filter(cell => cell.broken).length;
        const outerBreaks = cells.slice(16).filter(cell => cell.broken).length;
        for (const cell of cells) {
          if (detached >= 8 || cell.broken || !cell.triangles.length) continue;
          // Once the paw basin has opened, continue along strained outer
          // crown cells so a real seam can be seen from the side as well.
          if (centralBreaks >= 3 && outerBreaks < 2 && cell.id < 16) continue;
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
          const rimWeakening = cell.id >= 16 ? 0.33 : cell.id >= 8 ? 0.05 : 0;
          const threshold = (weakened ? 0.57 : 0.65) - rimWeakening +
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
      const spread = 0.012 + settle * (cell.id >= 16 ? 0.36 : 0.17);
      const radial = Math.hypot(cell.x, cell.z) || 1;
      cell.mesh.position.set(cx - cell.z / radial * spread,
        // The broken skin settles into the yielding core instead of sitting
        // on top as paper-like spikes after the paw lifts.
        cy - settle * 0.26,
        cz + cell.x / radial * spread);
      cell.mesh.rotation.set(settle * (cell.z / radial) * 0.12,
        0, -settle * (cell.x / radial) * 0.12);
      const wallPositions = cell.edgeMesh.geometry.attributes.position.array;
      for (let i = 0; i < cell.edgeIds.length; i++) {
        const k = cell.edgeIds[i] * 3, j = i * 3;
        wallPositions[j] = livePosition[k] - liveNormal[k] * cell.edgeDepth[i];
        wallPositions[j + 1] = livePosition[k + 1] - liveNormal[k + 1] * cell.edgeDepth[i];
        wallPositions[j + 2] = livePosition[k + 2] - liveNormal[k + 2] * cell.edgeDepth[i];
      }
      cell.edgeMesh.geometry.attributes.position.needsUpdate = true;
      cell.edgeMesh.geometry.computeVertexNormals();
      cell.edgeMesh.geometry.computeBoundingSphere();
      const a = cell.mesh.geometry.attributes.position.array;
      const normals = cell.mesh.geometry.attributes.normal.array;
      for (let i = 0; i < cell.sourceIds.length; i++) {
        const k = cell.sourceIds[i] * 3, j = i * 3,
          depth = cell.sourceBack[i] ? 0.055 : 0;
        a[j] = livePosition[k] - liveNormal[k] * depth - cx;
        a[j + 1] = livePosition[k + 1] - liveNormal[k + 1] * depth - cy;
        a[j + 2] = livePosition[k + 2] - liveNormal[k + 2] * depth - cz;
        // Copy the continuous rind's smooth normals. Recomputing normals on
        // unindexed triangles made each genuine small shell patch look like
        // sharp folded cardboard after the cat stepped away.
        if (cell.sourceSide[i]) {
          const dx = livePosition[k] - cell.x, dz = livePosition[k + 2] - cell.z;
          const invLength = 1 / (Math.hypot(dx, dz) || 1);
          normals[j] = dx * invLength;
          normals[j + 1] = 0;
          normals[j + 2] = dz * invLength;
        } else {
          const direction = cell.sourceBack[i] ? -1 : 1;
          normals[j] = liveNormal[k] * direction;
          normals[j + 1] = liveNormal[k + 1] * direction;
          normals[j + 2] = liveNormal[k + 2] * direction;
        }
      }
      cell.mesh.geometry.attributes.position.needsUpdate = true;
      cell.mesh.geometry.attributes.normal.needsUpdate = true;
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
        if (cell.edgeMesh) {
          cell.edgeMesh.geometry.dispose();
          root.remove(cell.edgeMesh);
        }
        cell.mesh = cell.edgeMesh = null; cell.broken = cell.active = false;
        cell.strain = cell.age = 0;
        cell.sourceIds = []; cell.sourceBack = []; cell.sourceSide = []; cell.anchorIds = [];
        cell.edgeIds = []; cell.edgeDepth = [];
      }
      g.index.array.set(intactIndex);
      g.index.needsUpdate = true;
      cutTriangles.fill(0);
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
        cell.edgeMesh?.geometry.dispose();
        if (cell.edgeMesh) root.remove(cell.edgeMesh);
      }
      pieceMaterial.dispose();
      exposedEdgeMaterial.dispose();
      innerEdgeMaterial.dispose();
      releaseCrackChart();
    },
  };
}
