import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {squishRoomLightSteps,bindSquishRoomLighting,ROOM_LIGHT_BOUNDS} from '../public/squish-room-lighting.js';

function bake(){const it=squishRoomLightSteps();let r,n=0;do{r=it.next();n++;}while(!r.done);return {texture:r.value,steps:n};}
function pixel(t,x,z){const [a,b,w,h]=ROOM_LIGHT_BOUNDS,ix=Math.max(0,Math.min(t.image.width-1,Math.floor((x-a)/w*t.image.width))),iy=Math.max(0,Math.min(t.image.height-1,Math.floor((z-b)/h*t.image.height)));return [...t.image.data.slice((iy*t.image.width+ix)*4,(iy*t.image.width+ix)*4+4)].map(T.DataUtils.fromHalfFloat);}
test('one immutable shared irradiance field follows actual fixture positions with bounded energy and cooperative baking',()=>{
 const a=bake(),b=bake();
 try{
  assert(a.steps>=16);assert.equal(a.texture.image.data.byteLength,256*128*4*2);
  assert.equal(a.texture.type,T.HalfFloatType,'filterable WebGL2 half float, no optional float32 linear-filter extension');
  assert.deepEqual(a.texture.image.data,b.texture.image.data);
  assert(a.texture.image.data.every(v=>Number.isFinite(T.DataUtils.fromHalfFloat(v))));assert(a.texture.image.data.reduce((m,v)=>Math.max(m,T.DataUtils.fromHalfFloat(v)),0)<4.001);
  const shelf=pixel(a.texture,30,-42.55),aisle=pixel(a.texture,15,15),rim=pixel(a.texture,38.7,-36);
  assert(shelf[0]>aisle[0]*3,'real shelf strip irradiance exceeds unlit aisle');
  assert(rim[0]>aisle[0]*2,'original gold podium rim contributes local warm light');
  assert(shelf[0]>shelf[1]&&shelf[2]>shelf[1],'pink shelf bounce remains local');
  assert.equal(a.texture.generateMipmaps,false);assert.equal(a.texture.isRenderTargetTexture,false);
 }finally{a.texture.dispose();b.texture.dispose();}
});
test('local light binding composes existing GPU/normal/fog hooks and tracks only its owning root transform',()=>{
 const {texture}=bake(),root=new T.Group(),other=new T.MeshPhysicalMaterial(),material=new T.MeshPhysicalMaterial({envMap:new T.Texture()});
 let before=0,compile=0;material.onBeforeRender=()=>before++;material.onBeforeCompile=s=>{compile++;s.vertexShader+='\n// original cage';s.fragmentShader+='\n// original fog';};material.customProgramCacheKey=()=> 'original-cage';
 const oldOther=other.onBeforeCompile,oldUUID=material.uuid;
 bindSquishRoomLighting(material,texture,root);const callback=material.onBeforeCompile;
 bindSquishRoomLighting(material,texture,root);assert.equal(material.onBeforeCompile,callback,'no stacked binding on shared material');
 root.position.set(300,-450,800);root.updateMatrixWorld(true);material.onBeforeRender();
 const shader={vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader,uniforms:{}};material.onBeforeCompile(shader);
 assert.equal(before,1);assert.equal(compile,1);assert.equal(material.uuid,oldUUID);
 assert.equal(shader.uniforms.uSquishRoomLight.value,texture);assert.deepEqual(shader.uniforms.uSquishRoomOrigin.value.toArray(),[300,-450,800]);
 assert(shader.vertexShader.includes('// original cage'));assert(shader.fragmentShader.includes('// original fog'));
 assert.equal(other.onBeforeCompile,oldOther);assert.equal(material.transmission,0);assert.equal(material.transparent,false);
 const data=texture.image.data.slice(),version=texture.version;root.position.x+=20;root.updateMatrixWorld(true);material.onBeforeRender();assert.equal(shader.uniforms.uSquishRoomOrigin.value.x,320);assert.equal(texture.version,version);assert.deepEqual(texture.image.data,data);
 material.dispose();other.dispose();texture.dispose();
});
