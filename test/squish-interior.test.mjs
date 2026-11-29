import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createHash } from "node:crypto";
import { squishInteriorArtSteps } from "../public/squish-interior-art.js";
import { SQUISH_SECTORS } from "../public/squish-interior-layout.js";
import { WAREHOUSE as W } from "../public/mosasaur-expansion-data.js";
test("ten distinct sectors stay inside the frozen shell with bounded static draws and complete disposal", () => {
  const unchanged = JSON.stringify(W),
    iterator = squishInteriorArtSteps();
  let out,
    steps = 0;
  do {
    out = iterator.next();
    steps++;
  } while (!out.done);
  const art = out.value;
  assert.equal(new Set(SQUISH_SECTORS.map((s) => s.id)).size, 10);
  assert(art.userData.collectables >= 2000);
  assert(steps > 100, "cooperative construction");
  let meshes = 0,
    lights = 0,
    instances = 0;
  art.traverse((o) => {
    if (o.isMesh) {
      meshes++;
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
    }
    if (o.isInstancedMesh) instances += o.count;
    if (o.isLight) lights++;
  });
  assert(meshes < 35, "material batches, not one draw per shelf or tube");
  assert.equal(lights, 0, "no global light variant changes");
  assert(instances >= 2000);
  // Published2828973: every original miniature body/smile vertex, index,
  // instance transform and colour survives the new collectible ornaments.
  const expected=["71763b6df1b2afe43fa7b88116fb7be988ac6cf2e000d25c814bccf7c04c95d8","42bb9c9293acee055fb00a77c712f54ce68b53d86b0880e3d8ce687e59a41763"];
  let checked=0;
  art.traverse(o=>{if(!o.isInstancedMesh)return;const hash=createHash('sha256');for(const a of [o.geometry.attributes.position.array,o.geometry.index?.array,o.instanceMatrix.array,o.instanceColor?.array])if(a)hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));assert.equal(o.count,2220);assert.equal(hash.digest('hex'),expected[checked++]);});
  assert.equal(checked,2);
  assert.deepEqual(art.userData.accessoryCounts,{crowns:247,bows:247,stars:246});
  for (const s of SQUISH_SECTORS) {
    assert(Math.abs(s.x) < W.width / 2 - 20);
    assert(s.z > -W.depth + 70 && s.z < 40);
  }
  const scene = new T.Scene();
  scene.add(art);
  art.userData.dispose();
  assert.equal(art.parent, null);
  assert.equal(JSON.stringify(W), unchanged);
});
