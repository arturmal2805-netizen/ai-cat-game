import * as T from 'three';
import { SQUISH_SECTORS } from './squish-interior-layout.js';

// Static, venue-owned diffuse bounce from the EXISTING shelf strips and gold
// podium rims. This is an irradiance approximation, not a ray-traced shadow or
// a reflected image. One shared atlas replaces per-fixture dynamic lights.
export const ROOM_LIGHT_BOUNDS = Object.freeze([-224, -136, 448, 160]);
export function* squishRoomLightSteps() {
  const width=256,height=128,data=new Uint16Array(width*height*4);
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      const px=ROOM_LIGHT_BOUNDS[0]+(x+.5)/width*ROOM_LIGHT_BOUNDS[2],
        pz=ROOM_LIGHT_BOUNDS[1]+(y+.5)/height*ROOM_LIGHT_BOUNDS[3];
      let r=.055,g=.065,b=.095,occlusion=1;
      for(const s of SQUISH_SECTORS){
        const dx=px-s.x,dz=pz-s.z,
          shelfX=Math.max(0,Math.abs(dx)-7.35),shelfZ=dz+6.55,
          d2=shelfX*shelfX+shelfZ*shelfZ;
        let shelf=0;
        for(let tier=0;tier<3;tier++){
          const h=1.68+tier*2.4,rr=d2+h*h;
          shelf+=h*13/(rr*Math.sqrt(rr));
        }
        const rimDistance=Math.abs(Math.hypot(dx,dz)-8.7),
          rim=.9/(1+rimDistance*rimDistance/1.8),
          underShelf=1/(1+(shelfX*shelfX+(dz+7.8)*(dz+7.8))/.8);
        r+=shelf*.9+rim;g+=shelf*.29+rim*.59;b+=shelf*.6+rim*.3;
        occlusion=Math.min(occlusion,1-underShelf*.5);
      }
      const i=(y*width+x)*4;
      data[i]=T.DataUtils.toHalfFloat(Math.min(4,r));data[i+1]=T.DataUtils.toHalfFloat(Math.min(4,g));data[i+2]=T.DataUtils.toHalfFloat(Math.min(4,b));data[i+3]=T.DataUtils.toHalfFloat(occlusion);
    }
    if(y%8===7)yield;
  }
  const texture=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType);
  texture.name='Warehouse existing shelf/rim static irradiance';
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

// Compose with the original physical-material, fog and GPU-cage callbacks.
// No renderer, scene light, scene environment or other venue is changed.
export function bindSquishRoomLighting(material,texture,root){
  if(material.userData.squishRoomLighting)return;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey(),
    before=material.onBeforeRender,origin=new T.Vector3(),
    uniforms={uSquishRoomLight:{value:texture},uSquishRoomOrigin:{value:origin}};
  material.onBeforeRender=function(...args){
    before?.apply(this,args);
    origin.setFromMatrixPosition(root.matrixWorld);
  };
  material.onBeforeCompile=function(shader,...args){
    compile.call(this,shader,...args);Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 vSquishRoomPosition;\nuniform vec3 uSquishRoomOrigin;\n'+shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvSquishRoomPosition=worldPosition.xyz-uSquishRoomOrigin;');
    shader.fragmentShader='varying vec3 vSquishRoomPosition;\nuniform sampler2D uSquishRoomLight;\n'+shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      vec2 roomUV=(vSquishRoomPosition.xz-vec2(-224.,-136.))/vec2(448.,160.);
      vec4 roomBounce=texture2D(uSquishRoomLight,clamp(roomUV,vec2(0.),vec2(1.)));
      float roomHeight=.3+.7*exp(-max(vSquishRoomPosition.y,0.)*.1);
      reflectedLight.indirectDiffuse*=.36*roomBounce.a;
      reflectedLight.directDiffuse*=.8;
      reflectedLight.indirectDiffuse+=BRDF_Lambert(material.diffuseColor)*roomBounce.rgb*roomHeight*1.4;`);
  };
  material.customProgramCacheKey=()=>key+'-room-bounce-v2';
  material.userData.squishRoomLighting={texture,origin};
}
