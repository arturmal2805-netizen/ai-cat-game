import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGame,saveGame,loadGame,SAVE_KEY } from '../public/economy.js';
import { gatherCats } from '../public/adoption.js';
import { moveResidentToBiome } from '../public/resident-actions.js';
import { activeCats } from '../public/cat-roster.js';
import { BIOMES,byBiome } from '../public/game-data.js';
import { captureCatLocations } from '../public/cat-locations.js';
import { mergeSharedWorld } from '../shared-world.mjs';

const now=Date.UTC(2026,10,28,20,54);
function seed(){
  const game=newGame(now);game.unlocked=BIOMES.map(b=>b.id);game.inventory.yarn=3;game.coins=5832;game.diamonds=37;
  const [id,other]=activeCats(game).map(c=>c.id),arrival=byBiome('homestead').arrival||[0,0];
  game.catDestinations[id]='homestead';game.catPosition={biome:'homestead',x:arrival[0],z:arrival[1]};game.care.resting=null;
  const location=(biome,x,z)=>({biome,x,y:.16,z,yaw:.2,at:now});
  // Venue travel moved the actual bodies, but their assigned home is unchanged.
  game.catLocations={chichi:location('autumn',1,2),[id]:location('autumn',4,5),[other]:location('moon',-3,2)};
  const autumn=byBiome('autumn'),actors=['chichi',id].map((id,i)=>({id,position:{x:autumn.center[0]+1+i*3,y:.16,z:autumn.center[1]+2+i*3},yaw:.2}));
  return{game,id,other,actors};
}

test('same-destination recall clears only the selected hero/resident location records',()=>{
  const {game,id,other}=seed(),before=structuredClone(game),next=gatherCats(game,'homestead',{ids:['chichi',id],now});
  assert.deepEqual(game,before,'the reducer does not mutate the input save');
  assert.deepEqual(next,{...before,catLocations:{[other]:before.catLocations[other]}},'all other state, identities, balances and unselected positions are retained');
});

test('same-destination resident move clears its old pose and preserves every other saved field',()=>{
  const {game,id}=seed(),before=structuredClone(game),next=moveResidentToBiome(game,id,'homestead');
  const expected=structuredClone(game);delete expected.catLocations[id];
  assert.deepEqual(game,before);assert.deepEqual(next,expected);
  const legacy=structuredClone(game);delete legacy.catLocations;
  assert(!Object.hasOwn(moveResidentToBiome(legacy,id,'homestead'),'catLocations'),'legacy saves do not need a new field');
  assert(!Object.hasOwn(gatherCats(legacy,'homestead',{ids:[id],now}),'catLocations'));
});

// Exercise the actual app commit implementation, including its existing option,
// with in-memory durable storage and the real cat-location capture/reload code.
// DOM/cloud adapters only collect calls; no browser or external save is involved.
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),start=app.indexOf('function commit('),
  commitSource=app.slice(start,app.indexOf('\nlet cityAIStatus',start));
function commitHarness(game,actors){
  const records=new Map(),storage={getItem:key=>records.get(key)||null,setItem:(key,value)=>records.set(key,value)},stats={snapshots:0,syncs:0};
  const world={snapshotCatLocations(next,previous){stats.snapshots++;return captureCatLocations(next,previous,actors,now+1);},sync(){stats.syncs++;}},
    cloud={simulationOwner:true,assertEditable(){},enqueue(){}},noop=()=>{};
  const create=new Function('cloud','resolveConstructionBoosts','world','saveGame','storage','setText','$','renderGame','renderShop','renderBowl','renderAdoption','renderBusiness','cityUI','initialGame',
    'let game=initialGame;'+commitSource+';return {commit,getGame:()=>game};');
  const api=create(cloud,value=>value,world,saveGame,storage,noop,()=>({open:false}),noop,noop,noop,noop,noop,null,game);
  return{...api,stats,reload:()=>loadGame(storage,now+2,{advance:false})};
}

test('movement commits skip old rendered coordinates even when the requested assignment value is identical',()=>{
  const {game,id,actors}=seed();
  const baselineReload=loadGame({getItem:key=>key===SAVE_KEY?JSON.stringify(game):null},now+2,{advance:false});
  const ordinary=commitHarness(game,actors);
  ordinary.commit(gatherCats(game,'homestead',{ids:['chichi',id],now}));
  assert.equal(ordinary.getGame().catDestinations[id],'autumn','regression fixture proves ordinary snapshots would undo this unchanged assignment');
  assert.equal(ordinary.getGame().catPosition.biome,'autumn');
  for(const kind of ['gather','move']){
    const h=commitHarness(game,actors),next=kind==='gather'?gatherCats(game,'homestead',{ids:['chichi',id],now}):moveResidentToBiome(game,id,'homestead');
    h.commit(next,true,{snapshotLocations:false});
    assert.equal(h.stats.snapshots,0);assert.equal(h.stats.syncs,1,'normal live-world synchronization is retained');
    const restored=h.reload();assert.equal(restored.catDestinations[id],'homestead');assert.equal(restored.catLocations[id],undefined);
    if(kind==='gather'){assert.equal(restored.catPosition.biome,'homestead');assert.equal(restored.catLocations.chichi,undefined);}
    assert.equal(restored.coins,game.coins);assert.equal(restored.diamonds,game.diamonds);assert.deepEqual(restored.inventory,baselineReload.inventory);assert.deepEqual(restored.placements,game.placements);
  }
});

test('cloud acknowledgement cannot restore the old physical island for an unchanged destination assignment',()=>{
  const {game,id,other}=seed();
  for(const kind of ['gather','move']){
    const command=kind==='gather'?gatherCats(game,'homestead',{ids:['chichi',id],now}):moveResidentToBiome(game,id,'homestead');
    const merged=mergeSharedWorld(game,game,command);
    assert.equal(merged.catDestinations[id],'homestead');assert.equal(merged.catLocations[id],undefined);
    assert.equal(merged.catPosition.biome,'homestead');assert.equal(merged.catLocations.chichi,undefined);
    assert.deepEqual(merged.catLocations[other],game.catLocations[other]);
    const restored=loadGame({getItem:key=>key===SAVE_KEY?JSON.stringify(merged):null},now+2,{advance:false});
    assert.equal(restored.catDestinations[id],'homestead');assert.equal(restored.catLocations[id],undefined);assert.equal(restored.coins,game.coins);assert.equal(restored.inventory.yarn,3);
  }
});
