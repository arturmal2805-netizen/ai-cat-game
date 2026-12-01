import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

export async function auditTerrainProfileNative({page,review,errors,httpErrors}){
 const views=process.env.CHICHI_TERRAIN_PROFILE_VIEWS ? [
  {name:'coast',x:275,z:-25,d:21,a:1.5,e:.35},
  {name:'old-center',x:0,z:0,d:85,a:1.5,e:.45},
  {name:'warehouse',x:3520,z:450,d:280,a:1.5,e:.45},
 ] : process.env.CHICHI_TERRAIN_PROFILE_INTERIOR ? [] : [{name:'coast',x:275,z:-25,d:21,a:1.5,e:.35}];
 await page.evaluate(()=>{const q=__lagoonQA;q.drawPaused=true;q.faceCamera.setEnabled(false,q.look);document.querySelector('[data-biome="autumn"]').click();});
 await page.waitForFunction(()=>{const q=__lagoonQA;return !q.islands.get('autumn').userData.lowOnly&&q.shaderWarmup.idle();},null,{timeout:240000});
 const profiles=[];
 for(const view of views){
  await page.evaluate(v=>{const q=__lagoonQA,b=q.islands.get('autumn');q.reviewView(b.position.x+v.x,b.position.z+v.z,v.d);q.reviewOrbit(v.a,v.e);q.terrainClock=60;},view);
  await page.waitForFunction(v=>{const q=__lagoonQA;return q.look.distanceTo(q.desiredLook)<.05&&Math.abs(q.getDistance()-v.d)<.1&&q.shaderWarmup.idle();},view,{timeout:240000});
  const profile=await page.evaluate(()=>{const q=__lagoonQA,r=q.renderer,draw=r.renderBufferDirect,rows=[];r.renderBufferDirect=function(camera,scene,g,m,o,group){const tris=r.info.render.triangles,calls=r.info.render.calls,t=performance.now();const result=draw.apply(this,arguments),parents=[];for(let p=o;p;p=p.parent)if(p.name)parents.push(p.name);rows.push({triangles:r.info.render.triangles-tris,calls:r.info.render.calls-calls,cpu:performance.now()-t,shadow:camera!==q.camera,object:o.name||o.type,parents,material:m.name||m.type,map:m.map?.name,vertices:g.attributes.position.count,index:g.index?.count,instances:o.count??null,static:!!o.userData.staticSubmission,batched:!!o.isBatchedMesh});return result;};try{q.drawFrame();}finally{r.renderBufferDirect=draw;}return {rows:rows.sort((a,b)=>b.triangles-a.triangles),camera:q.camera.position.toArray(),look:q.look.toArray(),dpr:r.getPixelRatio(),total:{...r.info.render}};});
  profiles.push({name:view.name,...profile});
  console.log('Actual submissions',view.name,JSON.stringify({total:profile.total,top:profile.rows.slice(0,10)}));
 }
 if(process.env.CHICHI_TERRAIN_PROFILE_INTERIOR){
  await page.locator('.warehouse-access').click();
  await page.locator('[data-warehouse-interior]').click();
  await page.waitForFunction(()=>!!__lagoonQA.warehouse().interior,null,{timeout:180000});
  const profile=await page.evaluate(()=>{const q=__lagoonQA,r=q.renderer,draw=r.renderBufferDirect,rows=[],p=q.warehouse().interior.userData.toys.find(t=>t.userData.material==='jelly').getWorldPosition(new q.THREE.Vector3());q.manualFrames=true;q.oceanReviewCamera={eye:[p.x+7,p.y+5.5,p.z+10],target:[p.x,p.y+2,p.z],fov:48,far:20000};q.manualStepping=true;try{q.step(performance.now()+100);}finally{q.manualStepping=false;}r.renderBufferDirect=function(camera,scene,g,m,o,group){const tris=r.info.render.triangles,calls=r.info.render.calls,t=performance.now();const result=draw.apply(this,arguments),parents=[];for(let p=o;p;p=p.parent)if(p.name)parents.push(p.name);rows.push({triangles:r.info.render.triangles-tris,calls:r.info.render.calls-calls,cpu:performance.now()-t,shadow:camera!==q.camera,object:o.name||o.type,parents,material:m.name||m.type,map:m.map?.name,vertices:g.attributes.position.count,index:g.index?.count,instances:o.count??null,static:!!o.userData.staticSubmission,batched:!!o.isBatchedMesh});return result;};try{q.drawFrame();}finally{r.renderBufferDirect=draw;}return {rows:rows.sort((a,b)=>b.triangles-a.triangles),camera:q.camera.position.toArray(),look:q.look.toArray(),dpr:r.getPixelRatio(),total:{...r.info.render}};});
  profiles.push({name:'warehouse-interior-jelly',...profile});
  console.log('Actual submissions warehouse-interior-jelly',JSON.stringify({total:profile.total,top:profile.rows.slice(0,10)}));
  const parity=await page.evaluate(()=>{const q=__lagoonQA,T=q.THREE,art=q.warehouse().interior.userData.art,parts=[];art.traverse(o=>{if(o.isInstancedMesh&&o.name.startsWith('Static collectables'))parts.push(o);});const bodies=parts.filter(o=>o.name.includes('body instances')),faces=parts.filter(o=>o.name.includes('smile instances'));const merge=groups=>{const first=groups[0],merged=new T.InstancedMesh(first.geometry,first.material,groups.reduce((n,o)=>n+o.count,0));merged.name=first.name.split(' · ').slice(0,-1).join(' · ');merged.customDepthMaterial=first.customDepthMaterial;merged.customDistanceMaterial=first.customDistanceMaterial;merged.castShadow=first.castShadow;merged.receiveShadow=first.receiveShadow;let at=0;for(const o of groups){merged.instanceMatrix.array.set(o.instanceMatrix.array,at*16);if(o.instanceColor){if(!merged.instanceColor)merged.setColorAt(0,new T.Color());merged.instanceColor.array.set(o.instanceColor.array,at*3);}at+=o.count;}merged.instanceMatrix.needsUpdate=true;if(merged.instanceColor)merged.instanceColor.needsUpdate=true;merged.computeBoundingSphere();art.add(merged);return merged;};const whole=[merge(bodies),merge(faces)],gl=q.renderer.getContext(),bytes=gl.drawingBufferWidth*gl.drawingBufferHeight*4,baseline=new Uint8Array(bytes),candidate=new Uint8Array(bytes);try{for(const o of parts)o.visible=false;q.drawFrame();gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,baseline);for(const o of whole)o.visible=false;for(const o of parts)o.visible=true;q.drawFrame();gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,candidate);let changed=0,maxDelta=0;for(let i=0;i<bytes;i++){const d=Math.abs(baseline[i]-candidate[i]);if(d)changed++;maxDelta=Math.max(maxDelta,d);}return{changed,maxDelta,bytes,baselineDraws:2,candidateDraws:parts.length,candidateTotal:{...q.renderer.info.render},png:q.renderer.domElement.toDataURL('image/png').split(',')[1]};}finally{for(const o of whole){o.removeFromParent();o.dispose();}for(const o of parts)o.visible=true;}});
  await writeFile(join(review,'warehouse-interior-jelly.png'),Buffer.from(parity.png,'base64'));delete parity.png;
  await writeFile(join(review,'collection-parity.json'),JSON.stringify(parity,null,2));
  console.log('Collection A/B identical original instance data',JSON.stringify(parity));
  assert.equal(parity.changed,0,'complete native colour and shadow framebuffer must match');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(httpErrors,[]);
 const result=views.length===1&&!process.env.CHICHI_TERRAIN_PROFILE_INTERIOR
  ? {completed:true,...profiles[0],errors,httpErrors}
  : {completed:true,profiles,errors,httpErrors};
 await writeFile(join(review,'draw-profile.json'),JSON.stringify(result,null,2));
}
