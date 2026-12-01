import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { squishInteriorArtSteps } from '../public/squish-interior-art.js';
import { SQUISH_SECTORS } from '../public/squish-interior-layout.js';
import { createSquishNavigation } from '../public/squish-navigation.js';
import { createSquishManual } from '../public/squish-manual.js';
import { createSquishToy } from '../public/squish-model.js';
import { createSquishCatVisits } from '../public/squish-cat-visits.js';
import { WAREHOUSE_ACCESS as A } from '../public/warehouse-access-data.js';

const iterator=squishInteriorArtSteps();let step;do{step=iterator.next();}while(!step.done);
const art=step.value,interior=new T.Group(),floor=A.foot;
interior.position.set(1000,floor+.36,2000);interior.add(art);interior.userData={art,toys:[],scratch:new T.Vector3()};
const nav=createSquishNavigation({getInterior:()=>interior,floor,inside:p=>Math.abs(p.x-1000)<77&&p.z>1870&&p.z<2018}),
  world=(x,z,y=floor)=>({x:1000+x,y,z:2000+z});

test('the twenty low platform query meshes reuse original rendered cylinder geometry, material and exact transforms',()=>{
  const surfaces=art.userData.walkSurfaces;assert.equal(surfaces.length,20);
  assert.equal(new Set(surfaces.map(s=>s.geometry)).size,1,'all queries reuse the one original cylinder buffer');
  const rendered=[];art.traverse(o=>{if(o.isMesh)rendered.push(o);});
  const collection=rendered.filter(o=>o.name.startsWith('Static collectables ·'));
  assert.equal(collection.length,40,'twenty spatial collection batches use two original shared meshes each');
  assert(rendered.length-collection.length<33,'platform queries never add a render submission');
  for(const surface of surfaces){
    assert.equal(surface.parent,null);assert(!rendered.includes(surface),'a physical query does not add a render submission');
    const draw=rendered.find(m=>m.material===surface.material);assert(draw,'query retains the actual rendered material');
    const vertex=new T.Vector3().fromBufferAttribute(surface.geometry.attributes.position,0).applyMatrix4(surface.matrix),positions=draw.geometry.attributes.position;
    let found=false;for(let i=0;i<positions.count;i++)if(Math.abs(positions.getX(i)-vertex.x)<1e-4&&Math.abs(positions.getY(i)-vertex.y)<1e-4&&Math.abs(positions.getZ(i)-vertex.z)<1e-4){found=true;break;}
    assert(found,'the exact original geometry transform is present in its visible material batch');
  }
});

test('native triangle support resolves every .472m sector step, lower gold rim, actual circular edge and base fallback',()=>{
  for(const s of SQUISH_SECTORS){
    const point=world(s.x,s.z+4.8),hit=nav.support(point,.3);assert(hit);assert(Math.abs(hit.y-floor-.472)<1e-8);assert.equal(hit.toy,null);
  }
  const s=SQUISH_SECTORS[0];
  assert(Math.abs(nav.ground(world(s.x+8.9,s.z),0).y-floor-.402)<1e-8,'the original larger gold cap supports its outer lip');
  assert.equal(nav.ground(world(s.x+9.01,s.z),0).y,floor);
  assert.equal(nav.ground(world(s.x+8.7,s.z+8.7),0).y,floor,'a point inside the broad-phase box but outside the actual cylinder has no cap support');
  assert.equal(nav.support(world(s.x,s.z-7.8),.3),null,'the existing shelf blocker retains priority');
  assert.equal(nav.ground(world(90,0),.3),null,'an unsupported exterior point cannot fall back to the floor');
});

test('deformed toy skin still has priority over its rendered platform and raised static ground releases safely',()=>{
  const s=SQUISH_SECTORS[0],toy=createSquishToy();toy.position.set(s.x,.35,s.z);interior.add(toy);interior.userData.toys.push(toy);
  try{
    const p=world(s.x,s.z),top=toy.userData.surface(p.x,p.z),hit=nav.ground(p,.3);assert.equal(hit.toy,toy);assert(Math.abs(hit.y-top)<1e-8);
    const actor={position:new T.Vector3(s.x+1000,floor+.472,s.z+2000+4.8),yaw:0},manual=createSquishManual({getActor:()=>actor,getNavigation:()=>nav,isActive:()=>true,getRadius:()=>.3,floor});
    manual.transport({forward:0,side:0,heading:0,jump:false});assert.equal(manual.requestRelease(),true);assert.equal(manual.safeToRelease,true);assert.equal(manual.airborne,false);
    const unsupported=createSquishManual({getActor:()=>({position:new T.Vector3(1100,floor,2000)}),getNavigation:()=>nav,isActive:()=>true,getRadius:()=>.3,floor});
    assert.equal(unsupported.requestRelease(),false,'release never treats missing native support as a safe base floor');
  }finally{interior.userData.toys.length=0;toy.userData.dispose();toy.removeFromParent();}
});

test('walking queries raycast only nearby original caps and a real jump from the raised platform lands on toy skin',()=>{
  const s=SQUISH_SECTORS[0],original=art.userData.walkSurfaces.map(surface=>surface.raycast);let rays=0;
  art.userData.walkSurfaces.forEach(surface=>{const native=surface.raycast;surface.raycast=function(...args){rays++;return native.apply(this,args);};});
  try{nav.ground(world(0,12),.3);assert.equal(rays,0);nav.ground(world(s.x,s.z+4.8),.3);assert(rays>0&&rays<=10,'only the two local caps and five foot samples need triangle queries');}
  finally{art.userData.walkSurfaces.forEach((surface,i)=>surface.raycast=original[i]);}
  const toy=createSquishToy();toy.position.set(s.x,0,s.z);interior.add(toy);interior.userData.toys.push(toy);
  const actor={position:new T.Vector3(1000+s.x,floor+.472,2000+s.z+4.8),yaw:Math.PI},manual=createSquishManual({getActor:()=>actor,getNavigation:()=>nav,isActive:()=>true,getRadius:()=>.3,floor});
  try{
    manual.transport({forward:1,side:0,heading:Math.PI,jump:true});let landed=false;
    for(let i=0;i<180;i++){
      manual.update(1/60);actor.position.copy(manual.frame.position);
      if(i===45)manual.transport({forward:0,side:0,heading:Math.PI,jump:false});
      if(i>60&&!manual.airborne&&manual.frame.squish){landed=true;assert(Math.abs(actor.position.y-toy.userData.surface(actor.position.x,actor.position.z))<.02);break;}
    }
    assert(landed,'the native jump reaches the real soft support above the visible raised floor');
  }finally{interior.userData.toys.length=0;toy.userData.dispose();toy.removeFromParent();}
});

test('native AI grounded approach uses the visible platform without inventing soft contact',()=>{
  const s=SQUISH_SECTORS[0],toy=createSquishToy();toy.position.set(s.x,0,s.z);interior.add(toy);interior.userData.toys.push(toy);
  const origin={x:0,z:0},visits=createSquishCatVisits({getInterior:()=>interior,origin,getGround:(_id,p)=>nav.ground(p,.3)}),
    v={id:'existing-cat',local:{...world(s.x,s.z+4.9)},activity:{action:'explore'},boat:1,walkPhase:0,squishWanted:true,frame:{reaction:{},walking:false,locomotion:null}};
  try{
    // Start the authored approach on its final platform section. No jump,
    // target replacement or alternate actor is used by the grounded callback.
    visits.update(v,.1,0);const state=visits.get(v.id);state.phase='approach';state.route=[{...world(s.x,s.z+4.8)}];state.waypoint=0;
    for(let i=0;i<30&&state.phase==='approach';i++)visits.update(v,.1,i*.1);
    assert.equal(state.phase,'anticipate');assert(Math.abs(v.local.y-floor-.472)<1e-8);
    assert(!v.frame.squish);
  }finally{interior.userData.toys.length=0;toy.userData.dispose();toy.removeFromParent();}
});

test('AI exit caches the real raised landing height and keeps its entire descent ballistic above the cap',()=>{
  const s=SQUISH_SECTORS[0],toy=createSquishToy();toy.position.set(s.x,0,s.z);interior.add(toy);interior.userData.toys.push(toy);
  const x=1000+s.x,z=2000+s.z,top=toy.userData.surface(x,z),dt=1/60;
  try{
    for(const grounded of [true,false]){
      const visits=createSquishCatVisits({getInterior:()=>interior,origin:{x:0,z:0},...(grounded?{getGround:(_id,p)=>nav.ground(p,.3)}:{})}),
        v={id:'exit-fixture',local:{x,y:top+.012,z},activity:{action:'explore'},boat:1,walkPhase:0,squishWanted:true,frame:{}};
      visits.update(v,dt,0);const state=visits.get(v.id);state.phase='exit';v.manualWanted=true;
      const positions=[];let target=null,ballistic=0,finished=false;
      for(let i=0;i<300;i++){
        const running=visits.update(v,dt,i*dt),current=visits.get(v.id);positions.push(v.local.y);
        if(current?.from&&!target){target={...current.to};assert.equal(target.x,x);assert.equal(target.z,z+4.8);assert(Math.abs(target.y-floor-(grounded?.472:0))<1e-8);}
        if(grounded){const support=nav.ground(v.local,.3);if(support&&!support.toy)assert(v.local.y>=support.y-1e-7,'exit trajectory never enters the visible cap before handoff');}
        if(current?.from&&i>=2){const a=(positions[i]-2*positions[i-1]+positions[i-2])/(dt*dt);assert(Math.abs(a+9.81)<1e-4,'the descent keeps native gravity, without air clamping');ballistic++;}
        if(!running){finished=true;break;}
      }
      assert(finished&&ballistic>10);assert(target);
      assert(Math.abs(v.local.y-floor-(grounded?.472:0))<1e-8,'omitting the support callback retains the original floor endpoint');
      assert(v.local.y<=positions.at(-2)+1e-7,'the final grounded handoff does not snap upward');
      assert.equal(v.local.x,target.x);assert.equal(v.local.z,target.z);
    }
  }finally{interior.userData.toys.length=0;toy.userData.dispose();toy.removeFromParent();}
});

test('disposing the art releases shared platform resources once and removes query ownership',()=>{
  const geometry=art.userData.walkSurfaces[0].geometry,material=art.userData.walkSurfaces[0].material;let geometryDisposals=0,materialDisposals=0;
  geometry.addEventListener('dispose',()=>geometryDisposals++);material.addEventListener('dispose',()=>materialDisposals++);
  art.userData.dispose();assert.equal(geometryDisposals,1);assert.equal(materialDisposals,1);assert.equal(art.userData.walkSurfaces.length,0);
});
