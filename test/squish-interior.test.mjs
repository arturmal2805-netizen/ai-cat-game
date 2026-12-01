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
  assert(meshes < 70, "bounded room batches, not one draw per shelf or tube");
  assert.equal(lights, 0, "no global light variant changes");
  assert(instances >= 2000);
  // Published2828973: every original miniature body/smile vertex, index,
  // instance transform and colour survives the new collectible ornaments.
  const expected=["71763b6df1b2afe43fa7b88116fb7be988ac6cf2e000d25c814bccf7c04c95d8","42bb9c9293acee055fb00a77c712f54ce68b53d86b0880e3d8ce687e59a41763"];
  const body=[],smiles=[];
  art.traverse(o=>{if(o.isInstancedMesh)(o.name.includes('body instances')?body:smiles).push(o);});
  assert.equal(body.length,20);
  assert.equal(smiles.length,20);
  for(const [batches,wanted] of [[body,expected[0]],[smiles,expected[1]]]){
    assert.equal(batches.reduce((sum,o)=>sum+o.count,0),2220);
    assert(batches.every(o=>o.count===102||o.count===120));
    assert(batches.every(o=>o.castShadow));
    assert(batches.every(o=>o.boundingSphere?.radius<21),'each instance batch has a local frustum bound');
    const hash=createHash('sha256'),geometry=batches[0].geometry;
    for(const a of [geometry.attributes.position.array,geometry.index?.array])
      if(a)hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
    for(const o of batches){const a=o.instanceMatrix.array;hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}
    for(const o of batches){const a=o.instanceColor?.array;if(a)hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}
    assert.equal(hash.digest('hex'),wanted,'every original collectible vertex, transform and colour is retained in order');
  }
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
