import { giantCatGeometry, giantRestHeight, smoothGiantEarNormals } from "./squish-giant.js";
import { FoamImprints } from "./squish-foam.js";
import { JellyImpactWaves } from "./squish-jelly-waves.js";
import { bindGpuCage } from "./squish-gpu-cage.js";
import { createSquishPhysicsLOD } from "./squish-physics-lod.js";
import { createCrunchyFiller } from "./squish-crunchy.js";
import { createButterShell } from "./squish-butter.js";
import { createSlimeFilaments } from "./squish-slime.js";
import { createSlimeCoalescence } from "./squish-slime-merge.js";
import { cloudFleeceGeometry, shapeCloudRestGeometry } from "./squish-cloud-geometry.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SquishSoftBody } from "./squish-soft-body.js";
const colours = {
  jelly: 0xff4eae,
  butter: 0xffd479,
  slime: 0x9d7aff,
  cloud: 0xffd5ee,
  foam: 0xda8bbf,
  crunchy: 0xff94d5,
  mochi: 0xffcfdf,
  giant: 0xfff2ec,
};
export function squishSurfaceMaterial(type, { opticalThickness = 4.4 } = {}) {
  const matte = ["cloud", "foam", "giant"].includes(type),
    m = new T.MeshPhysicalMaterial({
      color: type === "jelly" ? 0xff92cf : colours[type] || colours.jelly,
      roughness: matte
        ? 0.86
        : type === "butter"
          ? 0.33
          : type === "jelly"
            ? 0.1
            : 0.15,
      metalness: 0,
      clearcoat: matte ? 0 : 1,
      clearcoatRoughness: type === "jelly" ? 0.055 : 0.14,
      ior: type === "jelly" ? 1.38 : 1.5,
      envMapIntensity: type === "jelly" ? 1.85 : 1,
      sheen: matte ? 0.8 : 0,
      sheenColor: new T.Color(0xffe0ee),
      emissive: colours[type] || colours.jelly,
      emissiveIntensity: matte ? 0.1 : type === "jelly" ? 0.025 : 0.18,
      transparent: ["jelly", "slime", "crunchy"].includes(type),
      opacity:
        type === "jelly"
          ? 0.6
          : ["slime", "crunchy"].includes(type)
            ? type === "crunchy" ? 0.5 : 0.68
            : 1,
      depthWrite: type !== "jelly",
    });
  // One front-surface colour pass. The original opaque shadow/picking geometry
  // stays intact; depth writes here would hide every actual internal bubble.
  const jellyPath = { value: opticalThickness };
  if (type === "jelly") m.userData.squishJellyPath = jellyPath;
  m.onBeforeCompile = (s) => {
    if (type === "cloud" || type === "foam") {
      s.vertexShader =
        "varying vec2 vSquishWoolUV;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvSquishWoolUV=uv;",
        );
      s.fragmentShader = "varying vec2 vSquishWoolUV;\n" + s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      float woolThread=vSquishWoolUV.x*1250.+sin(vSquishWoolUV.y*240.)*2.;float woolFade=1.-smoothstep(1.,5.,fwidth(woolThread));float woolNap=sin(woolThread)*woolFade;float woolUnder=sin(vSquishWoolUV.y*650.)*sin(vSquishWoolUV.x*420.);diffuseColor.rgb*=.98+woolNap*.035+woolUnder*.012;`,
      );
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal=normalize(normal+vec3(woolNap*.025,woolUnder*.012,0.));",
      );
    }
    if (type === "jelly") {
      // Convex chord / Beer-Lambert approximation, not screen refraction. The
      // shell and its real inclusions share the same deformed original surface.
      // Native PBR retains the owned environment and dielectric specular lobe.
      s.uniforms.uSquishJellyPath = jellyPath;
      s.fragmentShader = "uniform float uSquishJellyPath;\n" + s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        float jellyView=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
        float jellyThickness=uSquishJellyPath*jellyView;
        vec3 jellyTransmission=exp(-vec3(.035,.30,.12)*jellyThickness);
        float jellyDensity=1.-exp(-.38*jellyThickness);
        float jellyFresnel=.0255+.9745*pow(1.-jellyView,5.);
        diffuseColor.rgb*=mix(vec3(1.),jellyTransmission,.45);
        diffuseColor.a=clamp(jellyFresnel+(1.-jellyFresnel)*jellyDensity,.18,.94);`,
      );
    }
    s.fragmentShader = s.fragmentShader.replace(
      "#include <fog_fragment>",
      T.ShaderChunk.fog_fragment.replace(
        "fogFactor );",
        "min(fogFactor,0.08) );",
      ),
    );
  };
  m.customProgramCacheKey = () =>
    "warehouse-local-squish-pbr-" + (type === "jelly" ? "v6-" : "v3-") + type;
  return m;
}
// A new toy prop, never a replacement for an approved live cat mesh.
export function createSquishToy({
  material = "jelly",
  size = null,
  resolution = null,
  shape = null,
} = {}) {
  const dynamicMaterial = material;
  if (["slime-soft", "slime-gooey", "slime-ultra"].includes(material))
    material = "slime";
  const pad = material === "foam" && shape !== "cat";
  size ||= pad
    ? [5, 1.4, 4.5]
    : material === "giant"
      ? [14, 9, 14]
      : [5, 4.4, 4.5];
  const giant = material === "giant";
  resolution ||= giant ? [11, 9, 11] : [7, 7, 7];
  const root = new T.Group();
  root.name = "SquishPhysics · " + material;
  root.userData.squishPhysics = true;
  const solver = new SquishSoftBody({
      material: dynamicMaterial,
      size,
      resolution,
    }),
    meshes = [],
    sources = [],
    effects = [],
    ownedEffectMaterials = [];
  const physicsLOD = createSquishPhysicsLOD(solver);
  const gpuBindings = [];
  let physicsView = {};
  const attach = (geometry, mat, name) => {
    const mesh = new T.Mesh(geometry, mat);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    // Roof-rib shadows were cutting hard dark bands across the very large,
    // matte plush surface. Keep its floor shadow (castShadow) but shade the
    // body softly from its local bounce field rather than stamping the cage.
    if (material === "giant") mesh.receiveShadow = false;
    root.add(mesh);
    meshes.push(mesh);
    sources.push(geometry.attributes.position.array.slice());
    return mesh;
  };
  const body = giant
    ? giantCatGeometry(size)
    : pad
      ? new T.BoxGeometry(size[0], size[1], size[2], 64, 10, 64)
      : new T.SphereGeometry(
          1,
          ["jelly", "slime", "foam"].includes(material) ? 96 : 48,
          ["jelly", "slime", "foam"].includes(material) ? 64 : 32,
        );
  if (pad) {
    const a = body.attributes.position,
      r = 0.27;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        y = a.getY(i),
        z = a.getZ(i),
        cx = T.MathUtils.clamp(x, -size[0] / 2 + r, size[0] / 2 - r),
        cy = T.MathUtils.clamp(y, -size[1] / 2 + r, size[1] / 2 - r),
        cz = T.MathUtils.clamp(z, -size[2] / 2 + r, size[2] / 2 - r),
        v = new T.Vector3(x - cx, y - cy, z - cz).normalize().multiplyScalar(r);
      a.setXYZ(i, cx + v.x, cy + v.y + size[1] / 2, cz + v.z);
    }
    body.computeVertexNormals();
  } else if (!giant) {
    body.scale(size[0] * 0.49, size[1] * 0.37, size[2] * 0.49);
    body.translate(0, size[1] * 0.38, 0);
    if (material === "cloud") shapeCloudRestGeometry(body, size);
  }
  attach(
    body,
    squishSurfaceMaterial(material, { opticalThickness: size[2] * 0.98 }),
    "Soft cat body · volumetric cage skin",
  );
  if (material === "foam" && !pad) {
    const color = new Float32Array(body.attributes.position.count * 3);
    color.fill(1);
    body.setAttribute("color", new T.BufferAttribute(color, 3));
    meshes[0].material.vertexColors = true;
  }
  if (material === "jelly") meshes[0].renderOrder = 12;
  if (!pad) {
    const earGeos = [];
    for (const side of [-1, 1]) {
      const shape = new T.Shape();
      shape.moveTo(-0.58, 0);
      shape.quadraticCurveTo(-0.62, 0.12, -0.42, 0.42);
      shape.lineTo(-0.08, 1.02);
      shape.quadraticCurveTo(0, 1.16, 0.12, 1.03);
      shape.lineTo(0.59, 0.12);
      shape.quadraticCurveTo(0.66, -0.02, 0.46, -0.05);
      shape.closePath();
      const g = new T.ExtrudeGeometry(shape, {
        depth: 0.42,
        bevelEnabled: true,
        bevelThickness: 0.11,
        bevelSize: 0.11,
        bevelSegments: 4,
        curveSegments: 16,
      });
      g.scale(size[0] / 5, size[1] / 4.4, size[2] / 4.5);
      g.translate(
        side * size[0] * (giant ? 0.2 : 0.29),
        size[1] * 0.65,
        giant ? size[2] * 0.15 : -0.17,
      );
      earGeos.push(g);
    }
    const ear = mergeGeometries(earGeos);
    earGeos.forEach((g) => g.dispose());
    if (giant) smoothGiantEarNormals(ear);
    attach(
      ear,
      squishSurfaceMaterial(material, { opticalThickness: size[2] * 0.64 / 4.5 }),
      "Independent rounded triangular cat ears",
    );
    if (material === "jelly") meshes[1].renderOrder = 11;
    const dark = new T.MeshStandardMaterial({
        color: 0x542c51,
        roughness: 0.4,
        emissive: 0x542c51,
        emissiveIntensity: 0.2,
      }),
      pink = new T.MeshStandardMaterial({
        color: 0xf067b8,
        roughness: 0.5,
        emissive: 0x8d275e,
        emissiveIntensity: 0.15,
      });
    const face = [];
    const curve = (points, r = 0.025) => {
      const c = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
      face.push(new T.TubeGeometry(c, 16, r, 6, false));
    };
    const y = size[1] * 0.47,
      z = size[2] * 0.463;
    for (const side of [-1, 1]) {
      const x = side * size[0] * 0.19;
      curve(
        [
          [x - 0.22, y - 0.01, z],
          [x - 0.13, y + 0.1, z + 0.025],
          [x, y + 0.15, z + 0.04],
          [x + 0.13, y + 0.1, z + 0.025],
          [x + 0.22, y - 0.01, z],
        ],
        0.045,
      );
    }
    const nose = new T.SphereGeometry(0.09, 12, 8);
    nose.scale(1, 0.65, 0.5);
    nose.translate(0, y - 0.15, z + 0.08);
    face.push(nose);
    for (const side of [-1, 1])
      curve(
        [
          [0, y - 0.18, z + 0.08],
          [side * 0.14, y - 0.32, z + 0.09],
          [side * 0.28, y - 0.25, z + 0.05],
        ],
        0.033,
      );
    const f = mergeGeometries(face);
    face.forEach((g) => g.dispose());
    const fp = f.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i),
        y = fp.getY(i),
        surface =
          size[2] *
          0.49 *
          Math.sqrt(
            Math.max(
              0.01,
              1 -
                (x / (size[0] * 0.49)) ** 2 -
                ((y - size[1] * 0.38) / (size[1] * 0.37)) ** 2,
            ),
          );
      const front = giant
        ? size[2] * 0.15 +
          size[2] *
            0.24 *
            Math.sqrt(
              Math.max(
                0.01,
                1 -
                  (x / (size[0] * 0.33)) ** 2 -
                  ((y - size[1] * 0.43) / (size[1] * 0.29)) ** 2,
              ),
            )
        : surface;
      fp.setZ(i, front + 0.025 + (fp.getZ(i) - z) * 0.65);
    }
    f.computeVertexNormals();
    attach(f, dark, "Smile eyes and nose · surface bound");
    const cheeks = [];
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const g = new T.SphereGeometry(1, 8, 6);
        g.scale(0.14, 0.018, 0.015);
        g.rotateZ(side * 0.2);
        g.translate(
          side * (size[0] * 0.28),
          y - 0.25 - i * 0.09,
          size[2] * 0.407,
        );
        cheeks.push(g);
      }
    const cg = mergeGeometries(cheeks);
    cheeks.forEach((g) => g.dispose());
    if (giant) {
      const a = cg.attributes.position;
      for (let i = 0; i < a.count; i++)
        a.setZ(
          i,
          size[2] * 0.15 +
            size[2] *
              0.24 *
              Math.sqrt(
                Math.max(
                  0.01,
                  1 -
                    (a.getX(i) / (size[0] * 0.33)) ** 2 -
                    ((a.getY(i) - size[1] * 0.43) / (size[1] * 0.29)) ** 2,
                ),
              ) +
            0.04,
        );
      cg.computeVertexNormals();
    }
    attach(cg, pink, "Pastel cheek marks · surface bound");
  }
  if (material === "cloud") {
    const fleece = squishSurfaceMaterial(material);
    fleece.vertexColors = true;
    const hair = attach(
      cloudFleeceGeometry(size),
      fleece,
      "Dense groomed cloud fleece · same contact cage",
    );
    hair.castShadow = false;
    gpuBindings.push(bindGpuCage(hair, solver));
  }
  if (["jelly", "slime"].includes(material)) {
    const inclusions = [];
    for (let i = 0; i < 32; i++) {
      const angle = i * 2.399963,
        r = 0.15 + Math.sqrt((i % 11) / 11) * size[0] * 0.25,
        // Original inclusion21 grazed the lower wall while depth-hidden. Lift
        // only that decorative centre 10cm at the original size; retain each
        // sphere's shape/radius, all 32 inclusions and the original soft shell.
        y = 0.3 + ((i % 7) / 7) * size[1] * 0.55 +
          (material === "jelly" && i === 21 ? size[1] / 44 : 0),
        g = new T.SphereGeometry(0.035 + (i % 3) * 0.025, 8, 6);
      g.translate(Math.cos(angle) * r, y, Math.sin(angle) * r * 0.7);
      inclusions.push(g);
    }
    const g = mergeGeometries(inclusions);
    inclusions.forEach((g) => g.dispose());
    const bubbles = attach(
      g,
      new T.MeshPhysicalMaterial({
        color: material === "jelly" ? 0xffeffc : 0xffe3f7,
        roughness: 0.06,
        metalness: 0,
        clearcoat:1,
        clearcoatRoughness:.04,
        transparent:true,
        opacity:material === "jelly" ? .68 : .55,
        depthWrite:false,
        emissive: 0xe4a2ff,
        emissiveIntensity: 0.04,
      }),
      "Floating jelly inclusions · same deformation",
    );
    // Draw real volume geometry before the thin front shell, independently of
    // camera-side object-centre ties. Neither layer punches holes in depth.
    if (material === "jelly") bubbles.renderOrder = 10;
  }
  let butter = null,
    filaments = null,
    coalescence = null;
  if (material === "butter") {
    butter = createButterShell({ root, solver, body: meshes[0], attach });
    effects.push(butter);
  }
  if (material === "slime") {
    const mat = squishSurfaceMaterial("slime");
    ownedEffectMaterials.push(mat);
    const threadMat = mat.clone();
    threadMat.opacity = 0.9;
    threadMat.emissiveIntensity = 0.3;
    threadMat.onBeforeCompile = mat.onBeforeCompile;
    threadMat.customProgramCacheKey = mat.customProgramCacheKey;
    ownedEffectMaterials.push(threadMat);
    filaments = createSlimeFilaments({ root, solver, material: threadMat });
    coalescence = createSlimeCoalescence({ root, material: mat });
    const bowl = new T.Group();
    bowl.name = "Slime merge · supported shallow glass dish";
    bowl.position.set(-3.7, 0.28, 2.9);
    const baseMat = new T.MeshPhysicalMaterial({
        color: 0xffdfef,
        metalness: 0.15,
        roughness: 0.2,
        clearcoat: 1,
      }),
      rimMat = new T.MeshStandardMaterial({
        color: 0xf4cc7d,
        metalness: 0.7,
        roughness: 0.2,
      });
    ownedEffectMaterials.push(baseMat, rimMat);
    const base = new T.Mesh(
        new T.CylinderGeometry(1.65, 1.55, 0.12, 64),
        baseMat,
      ),
      rim = new T.Mesh(new T.TorusGeometry(1.62, 0.065, 8, 64), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.1;
    bowl.add(base, rim);
    root.add(bowl);
    effects.push(filaments, coalescence, {
      update() {},
      reset() {},
      dispose() {
        base.geometry.dispose();
        rim.geometry.dispose();
        root.remove(bowl);
      },
    });
  }
  // The cat-shaped Memory Foam exhibit needs the same persistent, local paw
  // relief as the flat pads; the volumetric cage alone blurs four paws into
  // one broad dent. A smaller bounded field matches the cat head mesh density.
  const foam = material === "foam" ? new FoamImprints(size, pad ? 65 : 49) : null,
    jellyWaves = material === "jelly" ? new JellyImpactWaves() : null,
    crunchy =
      material === "crunchy" ? createCrunchyFiller({ root, solver }) : null;
  if (crunchy) effects.push(crunchy);
  let lastFoam = -1;
  let lastTime = solver.time;
  let lastStep = -1;
  let lastWaveTime = -1;
  let lastWaveActive = false;
  // Keep authored analytic sphere/tube normals, including duplicated UV seams.
  // Giant ears retain their construction-only crease-aware soft bevel normals.
  const normalSources = giant
      ? meshes.slice(0, 2).map(m => m.geometry.attributes.normal.array.slice())
      : [],
    scratch = new Float64Array(6);
  const update = (dt) => {
    dt = Number.isFinite(dt) ? dt : Math.max(0, solver.time - lastTime);
    lastTime = solver.time;
    foam?.step(dt, solver.contacts);
    const waveActive = jellyWaves?.sync(solver) || false;
    const waveDirty = jellyWaves && solver.time !== lastWaveTime &&
      (waveActive || lastWaveActive);
    lastWaveTime = solver.time;
    lastWaveActive = waveActive;
    const cageDirty = lastStep !== solver.revision;
    if (cageDirty || (foam && lastFoam !== foam.revision) || waveDirty) {
      lastFoam = foam?.revision ?? -1;
      lastStep = solver.revision;
      for (let n = 0; n < meshes.length; n++) {
        if (meshes[n].userData.squishGpuCage) continue;
        if (!cageDirty && waveDirty && n > 0 && !foam) continue;
        const g = meshes[n].geometry,
          a = g.attributes.position,
          base = sources[n],
          sourceNormal = normalSources[n],
          normal = g.attributes.normal,
          imprintColor = foam && !pad && n === 0 ? g.attributes.color : null;
        for (let j = 0; j < base.length; j += 3) {
          if (sourceNormal) {
            solver.sampleWithNormal(base[j], base[j + 1], base[j + 2],
              sourceNormal[j], sourceNormal[j + 1], sourceNormal[j + 2], scratch);
            normal.array[j] = scratch[3];
            normal.array[j + 1] = scratch[4];
            normal.array[j + 2] = scratch[5];
          } else solver.sample(base[j], base[j + 1], base[j + 2], scratch);
          a.array[j] = scratch[0];
          const topBlend = foam
            ? T.MathUtils.smoothstep(base[j + 1], size[1] * 0.45, size[1] * 0.9)
            : 0;
          // Fine foam relief resolves the remaining contact compression, never
          // adds the same pressure a second time on top of the volume cage.
          const fineDepth = foam && topBlend > 0
            ? foam.sample(base[j], base[j + 2]) * topBlend
            : 0;
          if (imprintColor) {
            const shade = Math.min(0.22, fineDepth * 0.82);
            imprintColor.array[j] = 1 - shade;
            imprintColor.array[j + 1] = 1 - shade;
            imprintColor.array[j + 2] = 1 - shade;
          }
          const coarseDepth = Math.max(0, base[j + 1] - scratch[1]);
          // A cat-shaped foam head needs a separate sub-cell toe print on the
          // actual rendered/picked triangle. The coarse cage controls its
          // overall volume; this 0.27 m bounded field resolves the small paw
          // texture that the seven-node cage cannot represent.
          const wave = jellyWaves && n === 0
            ? jellyWaves.sample(base[j], base[j + 2], solver.time) *
              T.MathUtils.smoothstep(base[j + 1], size[1] * 0.34, size[1] * 0.7)
            : 0;
          a.array[j + 1] = foam && !pad
            ? Math.max(0.01, scratch[1] - fineDepth)
            : scratch[1] - Math.max(0, fineDepth - coarseDepth) + wave;
          a.array[j + 2] = scratch[2];
        }
        a.needsUpdate = true;
        if (imprintColor) imprintColor.needsUpdate = true;
        if (sourceNormal) normal.needsUpdate = true;
        else g.computeVertexNormals();
        g.computeBoundingSphere();
        g.computeBoundingBox();
      }
    }
    for (const binding of gpuBindings) binding.update();
    for (const e of effects) e.update(dt);
  };
  const ray = new T.Raycaster(),
    down = new T.Vector3(0, -1, 0);
  const surfaceInfo = (worldX, worldZ) => {
    root.updateWorldMatrix(true, true);
    ray.set(
      new T.Vector3(
        worldX,
        root.getWorldPosition(new T.Vector3()).y + size[1] + 2,
        worldZ,
      ),
      down,
    );
    const hits = ray.intersectObjects(meshes.slice(0, pad ? 1 : 2), false);
    const hit = hits[0];
    if (!hit) return null;
    return {
      y: hit.point.y,
      point: hit.point,
      normal: hit.face.normal
        .clone()
        .applyMatrix3(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld))
        .normalize(),
      collider: hit.object.uuid,
    };
  };
  const surface = (worldX, worldZ) => surfaceInfo(worldX, worldZ)?.y ?? null;
  root.userData = {
    ...root.userData,
    solver,
    meshes,
    sources,
    update,
    get meshRevision() {
      return lastStep;
    },
    surface,
    surfaceInfo,
    restPoint(hit) {
      const n = meshes.indexOf(hit.object),
        face = hit.face;
      if (n < 0 || !face) return root.worldToLocal(hit.point.clone());
      const geometry = meshes[n].geometry,
        position = geometry.attributes.position;
      const local = hit.object.worldToLocal(hit.point.clone());
      const weights = T.Triangle.getBarycoord(
        local,
        new T.Vector3().fromBufferAttribute(position, face.a),
        new T.Vector3().fromBufferAttribute(position, face.b),
        new T.Vector3().fromBufferAttribute(position, face.c),
        new T.Vector3(),
      );
      if (!weights) return root.worldToLocal(hit.point.clone());
      const base = sources[n],
        point = new T.Vector3();
      for (const [i, w] of [
        [face.a, weights.x],
        [face.b, weights.y],
        [face.c, weights.z],
      ])
        point.addScaledVector(
          new T.Vector3(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]),
          w,
        );
      return point;
    },
    material,
    physicsLOD,
    gpuBindings,
    pickMeshes: meshes.slice(0, pad ? 1 : 2),
    preparePhysics(options) {
      if (options) physicsView = options;
      physicsLOD.prepare(physicsView);
    },
    butter,
    filaments,
    coalescence,
    foam,
    jellyWaves,
    crunchy,
    reset() {
      solver.reset();
      foam?.reset();
      jellyWaves?.reset();
      for (const e of effects) e.reset?.();
      update(0);
    },
    restSurfaceHeight(x, z) {
      return giant
        ? giantRestHeight(size, x, z)
        : pad
          ? size[1]
          : size[1] * 0.38 +
            size[1] *
              0.37 *
              Math.sqrt(
                Math.max(
                  0,
                  1 - (x / (size[0] * 0.49)) ** 2 - (z / (size[2] * 0.49)) ** 2,
                ),
              );
    },
    dispose() {
      for (const binding of gpuBindings) binding.dispose();
      for (const e of effects) e.dispose();
      for (const m of ownedEffectMaterials) m.dispose();
      const materials = new Set();
      for (const m of meshes) {
        m.geometry.dispose();
        materials.add(m.material);
      }
      materials.forEach((m) => m.dispose());
      root.removeFromParent();
    },
  };
  return root;
}
