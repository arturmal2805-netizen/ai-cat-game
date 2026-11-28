import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createChichiCamera } from '../public/chichi-camera.js';

function setup({profile=null}={}){
  const carrier=new T.Group(),head=new T.Object3D(),camera=new T.PerspectiveCamera(48,.8,.1,1000),look=new T.Vector3(2,1,-4),changes=[];
  carrier.position.set(2,.16,-4);head.position.set(0,.8,0);head.scale.setScalar(.8);head.rotation.set(.1,.3,0);carrier.add(head);
  camera.position.set(12,8,17);let clear=true;
  const control=createChichiCamera(camera,head,{onChange:value=>changes.push(value),getViewLift:()=>.4,getViewProfile:()=>profile,resolveEye:()=>clear});
  control.setEnabled(true,look);control.zoom(.25);
  return{carrier,head,camera,look,control,changes,block:()=>{clear=false;}};
}
const near=(a,b,message)=>assert(a.distanceTo(b)<1e-8,message);
function translated(a,b,delta){
  near(b.camera.position,a.camera.position.clone().add(delta),'camera remains in the translated reference frame');
  near(b.look,a.look.clone().add(delta),'the external orbit look target translates exactly once');
  assert(1-Math.abs(a.camera.quaternion.dot(b.camera.quaternion))<1e-10,'look interpolation and orientation are preserved');
  assert(Math.abs(b.camera.position.distanceTo(b.carrier.position)-a.camera.position.distanceTo(a.carrier.position))<1e-8,'eye-to-cat distance is unchanged by the portal');
}

for(const regime of ['in-flight transition','steady follow'])test('170m portal rebase preserves '+regime+' without restarting camera controls',()=>{
  const a=setup(),b=setup(),delta=new T.Vector3(170,-12,37);
  for(let i=0;i<(regime==='steady follow'?12:2);i++){a.control.update(.05,a.look);b.control.update(.05,b.look);}
  b.carrier.position.add(delta);b.control.rebase(delta,b.look);
  translated(a,b,delta);assert.equal(b.control.enabled,true);assert.deepEqual(b.changes,[true],'rebase emits no false/true UI mode callbacks');
  for(let i=0;i<25;i++){
    a.head.rotation.y+=.03;b.head.rotation.y+=.03;
    a.control.update(.04,a.look);b.control.update(.04,b.look);translated(a,b,delta);
  }
  assert.deepEqual(b.changes,[true]);
});

test('an occluded followed camera keeps the translated last safe eye after a portal',()=>{
  const profile={targetDrop:.28,distanceScale:1.6,downAngle:Math.PI/12},a=setup({profile}),b=setup({profile}),delta=new T.Vector3(-170,0,30);
  a.control.update(1,a.look);b.control.update(1,b.look);
  const safeEye=a.camera.position.clone();a.block();b.block();
  b.carrier.position.add(delta);b.control.rebase(delta,b.look);
  a.control.update(.1,a.look);b.control.update(.1,b.look);
  near(a.camera.position,safeEye,'ordinary occlusion preserves the existing safe camera');
  translated(a,b,delta);assert.deepEqual(b.changes,[true]);
});

test('a portal between the world orbit pass and final face pass does not restart a settled follow transition',()=>{
  const b=setup(),delta=new T.Vector3(170,0,20);
  b.control.update(1,b.look);assert(b.camera.position.distanceTo(b.carrier.position)<5);
  // world.loop sets the ordinary orbit before teleport.update, and applies
  // faceCamera.update later. Toggling follow here captures this temporary eye
  // as a new .65s transition origin, causing the measured native excursion.
  b.camera.position.copy(b.carrier.position).add(new T.Vector3(20,18,26));
  b.carrier.position.add(delta);b.control.rebase(delta,b.look);b.control.update(.1,b.look);
  assert(b.camera.position.distanceTo(b.carrier.position)<5,'the final face pass retains its completed blend');
  assert.deepEqual(b.changes,[true]);
});
