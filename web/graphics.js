import * as T from 'three';

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {photos} from './photo-data.generated.js';
import {textureSize,particleBudget,reflectionSize} from './visual-math.js';
import {hash,level} from './terrain.js';
import {leafAtlas} from './foliage.js';
import {terrainShader} from './terrain-shader.js';
let images={};
export async function loadPhotos(){images=Object.fromEntries(await Promise.all(Object.entries(photos).map(([k,v])=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve([k,im]);im.onerror=()=>reject(Error('HD doku okunamadı: '+k));im.src=v}))));for(let k of ['grass','rock','sand','snow','soil','bark'])if(!images[k])throw Error('Doku eksik: '+k)}
const kinds=['grass','rock','sand','snow','soil'];
export function photoTexture(key,q){const c=document.createElement('canvas');c.width=c.height=textureSize(q);c.getContext('2d').drawImage(images[key],0,0,c.width,c.height);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=q==='high'?8:4;return t}
export function makeMaterials(p,exporting=false){
 const desert=p.type==='Çöl',tex=kinds.map(k=>photoTexture(k==='sand'&&desert&&images.desertSand?'desertSand':k,p.quality)),bark=photoTexture('bark',p.quality),alt=images.grassAlt?photoTexture('grassAlt',p.quality):tex[0],shader=terrainShader(p.quality,desert);
 const ground=new T.MeshStandardMaterial({roughness:.94,side:T.DoubleSide});
 ground.onBeforeCompile=s=>{
  for(let i=0;i<5;i++)s.uniforms['terrain'+i]={value:tex[i]};
  s.vertexShader='attribute vec4 blendA; attribute float blendB; varying vec4 vBlendA; varying float vBlendB; varying vec2 vTerrainXZ;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBlendA=blendA;vBlendB=blendB;vTerrainXZ=position.xz;');
  s.uniforms.grassAlt={value:alt};
  s.fragmentShader=shader.header+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',shader.fragment);
 };
 ground.customProgramCacheKey=()=> 'terrain-photoblend-v5-'+p.quality+'-'+desert;
 const layers=tex.map(map=>new T.MeshStandardMaterial({map,roughness:.94,side:T.DoubleSide}));
 const atlas=leafAtlas(images.ezLeaf||null),leaf=new T.MeshStandardMaterial({map:atlas,alphaTest:.44,transparent:false,color:0xffffff,vertexColors:true,roughness:.88,side:T.DoubleSide});leaf.shadowSide=T.DoubleSide;
 const wind={value:0};if(!exporting){leaf.onBeforeCompile=s=>{s.uniforms.windClock=wind;s.vertexShader='uniform float windClock;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x += sin(windClock*1.4+position.y*5.0)*position.y*position.y*0.018; transformed.z += cos(windClock*1.1+position.x*4.0)*position.y*position.y*0.012;');if(p.type==='Karlı'){s.vertexShader='varying float snowTop;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsnowTop=abs(normal.y);');s.fragmentShader='varying float snowTop;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat snowCover=smoothstep(.25,.85,snowTop)*.83;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.94,1.),snowCover);')} };leaf.customProgramCacheKey=()=> 'tree-wind-v3-'+(p.type==='Karlı'?'snow':'green')}
 const trunk=new T.MeshStandardMaterial({map:bark,roughness:1}),water=new T.MeshStandardMaterial({color:0x377d91,roughness:.28,transparent:true,opacity:.87,side:T.DoubleSide});
 return {ground,layers,leaf,trunk,water,wind,dispose(){[ground,...layers,leaf,trunk,water].forEach(m=>m.dispose());new Set([...tex,bark,atlas,alt]).forEach(t=>t.dispose())}}
}
function branch(a,b,r1,r2,sides=6){let A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),g=new T.CylinderGeometry(r2,r1,d.length(),sides,1);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));g.translate(...A.add(B).multiplyScalar(.5).toArray());return g}
function combine(list){let g=mergeGeometries(list);list.forEach(v=>v.dispose());return g}
function crown(x,y,z,sx,sy,sz,seed,detail){let g=new T.IcosahedronGeometry(1,detail),pos=g.getAttribute('position'),col=[],c=new T.Color();for(let i=0;i<pos.count;i++){let a=pos.getX(i),b=pos.getY(i),d=pos.getZ(i),n=.84+.28*hash(Math.round(a*100),Math.round(d*100+b*37),seed);pos.setXYZ(i,x+a*sx*n,y+b*sy*n,z+d*sz*n);c.setHSL(.25+hash(i,seed,11)*.045,.42+hash(i,seed,12)*.15,.19+hash(i,seed,13)*.14);col.push(c.r,c.g,c.b)}g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g}
export function treeGeometry(conifer,near,seed=12){const trunk=[branch([0,0,0],[.01,1,0],.025,.005)],leaves=[];if(conifer){
 let layers=near?7:4;for(let j=0;j<layers;j++){let y=.24+j*.65/layers,r=.22*(1-j/layers);for(let i=0;i<(near?5:3);i++){let a=i*Math.PI*2/(near?5:3)+j*1.9,x=Math.cos(a)*r,z=Math.sin(a)*r;trunk.push(branch([0,y,0],[x,y+.04,z],.009,.002,5));leaves.push(crown(x*.7,y+.07,z*.7,r*.63,.10,r*.63,seed+j*11+i,0))}}leaves.push(crown(0,.94,0,.07,.12,.07,seed,0));
 }else{let n=near?8:5;for(let i=0;i<n;i++){let a=i*2.39996,y=.45+.38*hash(i,3,seed),r=.13+.13*hash(i,8,seed),x=Math.cos(a)*r,z=Math.sin(a)*r;trunk.push(branch([0,.36+i*.02,0],[x,y,z],.014,.003));leaves.push(crown(x,y+.08,z,.16,.15,.16,seed+i,near?1:0));if(near)leaves.push(crown(x*1.35,y+.03,z*1.35,.10,.11,.10,seed+i+40,0))}leaves.push(crown(0,.88,0,.17,.16,.17,seed,near?1:0))}
 return {trunk:combine(trunk),leaf:combine(leaves)};
}
const weatherColors={clear:0x9dc7e2,cloudy:0xa3b4c1,rain:0x778b99,snow:0xc1d1dc,fog:0xb8c6ce};
export function atmosphere(scene,p){let type=p.weather||'clear',dark=p.timeOfDay==='night',skyColor=dark?0x172c4b:weatherColors[type]||weatherColors.clear;scene.background=new T.Color(skyColor);scene.fog=new T.FogExp2(skyColor,type==='fog'?.012:type==='rain'?.006:type==='snow'?.004:p.type==='Orman'?.0038:p.quality==='high'?.0017:.003);
 let sky=new T.Mesh(new T.SphereGeometry(1200,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{clock:{value:0},horizon:{value:new T.Color(skyColor)},zenith:{value:new T.Color(dark?0x060c1b:0x347aa9)},cloud:{value:type==='clear'?.25:type==='fog'?.5:.82},night:{value:dark?1:0}},vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 vDir;uniform float clock,cloud,night;uniform vec3 horizon,zenith;float n(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y);}void main(){vec3 d=normalize(vDir);vec3 c=mix(horizon,zenith,smoothstep(0.,.85,d.y));vec2 q=d.xz/max(.12,d.y+.18)*3.+vec2(clock*.012,0);float a=noise(q)*.55+noise(q*2.1)*.3+noise(q*4.3)*.15;float m=smoothstep(1.-cloud,1.-cloud+.22,a)*smoothstep(.01,.22,d.y);c=mix(c,mix(vec3(.92,.94,.96),vec3(.16,.2,.29),night),m*.8);gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'.replace('; #include',';\n#include')}));sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
 let rain=type==='rain',snow=type==='snow',particles=null,count=particleBudget(p.quality),arr,vel; if(rain||snow){arr=new Float32Array(count*(rain?6:3));vel=new Float32Array(count*3);for(let i=0;i<count;i++){vel[i*3]=(hash(i,0,13)-.5)*42;vel[i*3+1]=hash(i,1,13)*28;vel[i*3+2]=(hash(i,2,13)-.5)*42}let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(arr,3).setUsage(T.DynamicDrawUsage));particles=rain?new T.LineSegments(g,new T.LineBasicMaterial({color:0xb6d6e7,transparent:true,opacity:.53,depthWrite:false})):new T.Points(g,new T.PointsMaterial({color:0xf5f9ff,size:.12,transparent:true,opacity:.85,depthWrite:false}));particles.frustumCulled=false;scene.add(particles)}
 return {dark,type,update(dt,cam){sky.position.copy(cam.position);sky.material.uniforms.clock.value+=dt;if(particles){particles.position.copy(cam.position);for(let i=0;i<count;i++){let k=i*3;vel[k]+=(rain?2:.6)*dt;vel[k+1]-=(rain?18:2.1)*dt;if(vel[k+1]<-8){vel[k+1]=20;vel[k]=(hash(i,Math.floor(performance.now()/1000),21)-.5)*42}if(vel[k]>21)vel[k]-=42;let x=vel[k],y=vel[k+1],z=vel[k+2];if(rain)arr.set([x,y,z,x+.1,y+.85,z],i*6);else arr.set([x,y,z],k)}particles.geometry.attributes.position.needsUpdate=true}},dispose(){sky.geometry.dispose();sky.material.dispose();if(particles){particles.geometry.dispose();particles.material.dispose()}}}
}
