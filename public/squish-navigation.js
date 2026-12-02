import * as T from "three";
// Venue-local height queries reuse the actual deformed CPU skin. No proxy floor
// through a toy; blocked support must not fall through into another biome.
export function createSquishNavigation({ getInterior, floor, inside }) {
  const origin = new T.Vector3(),
    point = new T.Vector3(),
    ray = new T.Raycaster(),
    delta = new T.Vector3(),
    box = new T.Box3(),
    local = new T.Vector3(),
    down = new T.Vector3(0,-1,0),
    probe = new T.Vector3(),
    inverse = new T.Matrix4(),
    hits = [];
  function staticHeight(art,p){
    if(!art?.userData.walkSurfaces?.length)return null;
    local.set(p.x,p.y,p.z).applyMatrix4(inverse);
    let height=null;
    for(const surface of art.userData.walkSurfaces){
      const bounds=surface.userData.walkBounds;
      if(local.x<bounds.min.x||local.x>bounds.max.x||local.z<bounds.min.z||local.z>bounds.max.z)continue;
      surface.matrixWorld.multiplyMatrices(art.matrixWorld,surface.matrix);
      box.copy(bounds).applyMatrix4(art.matrixWorld);
      probe.set(p.x,box.max.y+.1,p.z);ray.set(probe,down);ray.near=0;ray.far=box.max.y-box.min.y+.2;
      hits.length=0;ray.intersectObject(surface,false,hits);
      if(hits.length){const y=hits[0].point.y+.012;if(height===null||y>height)height=y;}
    }
    return height;
  }
  function query(p, radius = 0.6, from = null, { raw = false, airborne = false } = {}) {
    if (!inside(p, radius)) return null;
    const interior = getInterior();
    if (!interior) return { biome: "autumn", y: floor, toy: null };
    interior.getWorldPosition(origin);
    for (const b of interior.userData.art?.userData.blockers || []) {
      const depth = (q) =>
        Math.min(
          b.w / 2 + radius - Math.abs(q.x - origin.x - b.x),
          b.d / 2 + radius - Math.abs(q.z - origin.z - b.z),
        );
      if (
        p.y < origin.y + b.h &&
        depth(p) > 0 &&
        (!from || depth(from) <= 0 || depth(p) > depth(from) + 1e-8)
      )
        return null;
    }
    const art=interior.userData.art;
    if(art?.userData.walkSurfaces?.length){art.updateWorldMatrix(true,false);inverse.copy(art.matrixWorld).invert();}
    const platform=staticHeight(art,p);
    let staticEdge=floor;
    if(radius>0&&!raw)for(const [dx,dz]of [[radius,0],[-radius,0],[0,radius],[0,-radius]]){
      probe.set(p.x+dx,p.y,p.z+dz);const h=staticHeight(art,probe);if(h!==null)staticEdge=Math.max(staticEdge,h);
    }
    let y = Math.max(floor,platform??floor),
      toy = null,
      edge = staticEdge;
    for (const t of interior.userData.toys) {
      t.getWorldPosition(point);
      const s = t.userData.solver.size;
      if (
        Math.abs(p.x - point.x) > s[0] / 2 + radius ||
        Math.abs(p.z - point.z) > s[2] / 2 + radius
      )
        continue;
      const centre = t.userData.surface(p.x, p.z);
      if (centre !== null && centre > y) {
        y = centre;
        toy = t;
      }
      if (radius > 0 && !raw)
        for (const [dx, dz] of [
          [radius, 0],
          [-radius, 0],
          [0, radius],
          [0, -radius],
        ]) {
          const h = t.userData.surface(p.x + dx, p.z + dz);
          if (h !== null) edge = Math.max(edge, h);
        }
    }
    // Feet may stand on the top; a capsule at floor level cannot intersect a side.
    if (!raw && edge > Math.max(y, p.y) + 0.65) return null;
    if (!raw && !airborne && Math.abs(p.y - y) > 0.65) return null;
    return { biome: "autumn", y, toy };
  }
  function cameraClear(a, b) {
    const interior = getInterior();
    if (!interior) return true;
    delta.copy(b).sub(a);
    const length = delta.length();
    if (length < 1e-6) return true;
    ray.set(a, delta.normalize());
    ray.far = length;
    interior.updateWorldMatrix(true, true);
    interior.getWorldPosition(origin);
    for (const block of interior.userData.art?.userData.blockers || []) {
      box.min.set(
        origin.x + block.x - block.w / 2 - 0.2,
        origin.y - 0.36,
        origin.z + block.z - block.d / 2 - 0.2,
      );
      box.max.set(
        origin.x + block.x + block.w / 2 + 0.2,
        origin.y + block.h,
        origin.z + block.z + block.d / 2 + 0.2,
      );
      const hit = ray.ray.intersectBox(box, point);
      if (hit && point.distanceTo(a) < length) return false;
    }
    for (const toy of interior.userData.toys)
      for (const mesh of toy.userData.meshes.slice(
        0,
        toy.userData.material === "foam" ? 1 : 2,
      )) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        box
          .copy(mesh.geometry.boundingBox)
          .applyMatrix4(mesh.matrixWorld)
          .expandByScalar(0.2);
        if (!ray.ray.intersectsBox(box)) continue;
        if (ray.intersectObject(mesh, false).some((h) => h.distance < length))
          return false;
      }
    return true;
  }
  return {
    support: query,
    ground: (p, radius = 0.6) => query(p, radius, null, { raw: true }),
    airGround: (p, radius = 0.6) => query(p, radius, null, { raw: true, airborne: true }),
    jumpAssist(p) {
      const toys = getInterior()?.userData.toys || [];
      for (const toy of toys) {
        if (toy.userData.material !== "giant") continue;
        toy.getWorldPosition(point);
        const [width, , depth] = toy.userData.solver.size;
        if (Math.abs(p.x - point.x) > width / 2 + 2.5 ||
            Math.abs(p.z - point.z) > depth / 2 + 2.5) continue;
        if (p.y >= point.y + 3) continue;
        return { toy, velocity: 12.3 };
      }
      return null;
    },
    cameraClear,
  };
}

// Keep the existing follower, but raise a Warehouse camera over soft ears when
// its requested orbit is obstructed. This adapter is never used in other venues.
export function createSoftCameraAdjustment({
  getActor,
  clear,
  targetHeight = 1.1,
}) {
  const anchor = new T.Vector3(),
    eye = new T.Vector3();
  return ({ yaw, pitch, distance }) => {
    const actor = getActor();
    if (!actor) return null;
    anchor.copy(actor.position);
    anchor.y += targetHeight;
    for (let angle = pitch; angle <= 0.8; angle += 0.08) {
      eye
        .set(
          -Math.sin(yaw) * Math.cos(angle),
          Math.sin(angle),
          -Math.cos(yaw) * Math.cos(angle),
        )
        .multiplyScalar(distance)
        .add(anchor);
      if (clear(anchor, eye)) return { pitch: angle, distance };
    }
    return { pitch: 0.8, distance };
  };
}
