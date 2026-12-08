import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {level,waterHeight} from './terrain.js';
import {waterTriangles} from './water-math.js';
export function waterSurface(p,ground,material){
 const a=waterTriangles(p,ground.getAttribute('position').array,ground.index.array);
 if(!a.ground.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.positions,3));g.setAttribute('groundY',new T.Float32BufferAttribute(a.ground,1));g.computeBoundingSphere();
 const mesh=new T.Mesh(g,material);mesh.layers.set(1);mesh.frustumCulled=false;mesh.renderOrder=3;mesh.castShadow=false;mesh.receiveShadow=false;return mesh;
}
export function makeWater(p){
 let sea=p.type==='Ada',visible=p.water>0||sea,clock=0,L=level(p),rs=p.quality==='high'?256:p.quality==='medium'?128:0;
 let helper=null;const fallback=new T.DataTexture(new Uint8Array([130,165,180,255]),1,1);fallback.needsUpdate=true;
 if(rs&&visible){helper=new Reflector(new T.PlaneGeometry(2,2),{textureWidth:rs,textureHeight:rs,clipBias:.001});helper.rotation.x=-Math.PI/2;helper.position.y=L;helper.updateMatrixWorld(true)}
 const uniforms={...T.UniformsLib.fog,time:{value:0},waterY:{value:L},sea:{value:sea?1:0},reflectAmount:{value:0},reflection:{value:helper?helper.getRenderTarget().texture:fallback},reflectionMatrix:{value:helper?helper.material.uniforms.textureMatrix.value:new T.Matrix4()},deepColor:{value:new T.Color(sea?0x164e63:p.type==='Orman'?0x385c48:0x285666)},shallowColor:{value:new T.Color(sea?0x79b5ae:p.type==='Orman'?0x869271:0x78a4a0)},skyColor:{value:new T.Color(p.timeOfDay==='night'?0x182c48:p.weather==='rain'||p.weather==='fog'?0x839ba8:0x9ec5dc)},sunColor:{value:new T.Color(p.timeOfDay==='night'?0x34445d:0xffead1)}};
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,fog:true,vertexShader:
 'attribute float groundY;uniform float waterY;uniform mat4 reflectionMatrix;varying vec3 vWater;varying float vGround;varying vec4 vMirror;\n#include <fog_pars_vertex>\nvoid main(){vec3 p=position;p.y=waterY;vGround=groundY;vec4 wp=modelMatrix*vec4(p,1.0);vWater=wp.xyz;vMirror=reflectionMatrix*vec4(wp.x,wp.z*-1.0,0.,1.);vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
 fragmentShader:
 'uniform float time,waterY,sea,reflectAmount;uniform sampler2D reflection;uniform vec3 deepColor,shallowColor,skyColor,sunColor;varying vec3 vWater;varying float vGround;varying vec4 vMirror;\n#include <fog_pars_fragment>\nvoid main(){float depth=waterY-vGround; if(depth<.045)discard;vec2 p=vWater.xz;float a=sin(p.x*.83+p.y*.56-time*1.5),b=sin(p.x*1.6-p.y*.98+time*2.0),c=sin(p.x*.35+p.y*.88-time*.88);vec3 N=normalize(vec3(.045*a+.022*b,1.,.04*c-.018*b));vec3 V=normalize(cameraPosition-vWater);float F=.025+.75*pow(1.-clamp(dot(N,V),0.,1.),5.);float d=1.-exp(-depth*.65);vec3 col=mix(shallowColor,deepColor,d);vec2 uv=vMirror.xy/max(.0001,vMirror.w)+N.xz*.015;vec3 refl=skyColor;if(reflectAmount>0.&&vMirror.w>0.&&uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)refl=mix(skyColor,texture2D(reflection,uv).rgb,reflectAmount);col=mix(col,refl,F);vec3 H=normalize(V+normalize(vec3(.45,.8,.3)));col+=sunColor*pow(max(0.,dot(N,H)),90.)*.23;float line=.19+.07*sin(p.x*.7+p.y*.6-time*2.);float foam=(1.-smoothstep(.045,line+.10,depth))*smoothstep(.0,.22,depth)*(.45+.25*b);float wave=pow(.5+.5*sin(depth*15.-time*2.4+a*.8),8.)*exp(-depth*3.5);foam+=wave*mix(.12,.55,sea);col=mix(col,vec3(.87,.94,.92),clamp(foam,0.,.7));float alpha=smoothstep(.045,.18,depth)*mix(.66,.96,d);gl_FragColor=vec4(col,alpha);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}'});
 // Reflector's texture matrix is in the helper plane's local coordinates.
 // Convert world points through its inverse before applying the mirror matrix.
 material.vertexShader=material.vertexShader.replace('uniform mat4 reflectionMatrix;','uniform mat4 reflectionMatrix; uniform mat4 inversePlane;').replace('reflectionMatrix*vec4(wp.x,wp.z*-1.0,0.,1.)','reflectionMatrix*inversePlane*wp');
 uniforms.inversePlane={value:new T.Matrix4()};
 let last=-Infinity,prev=new T.Vector3(Infinity,0,0),prevQ=new T.Quaternion();
 return {material,visible,level:L,update(dt){clock+=dt;this.level=waterHeight(p,clock);uniforms.time.value=clock;uniforms.waterY.value=this.level;},reflect(renderer,scene,cam,force=false){if(!helper||!visible||cam.position.y<=this.level+.05)return;let now=performance.now();if(!force&&now-last<120&&prev.distanceTo(cam.position)<.35&&prevQ.angleTo(cam.quaternion)<.025)return;
 helper.position.y=this.level;helper.updateMatrixWorld(true);uniforms.inversePlane.value.copy(helper.matrixWorld).invert();
 // Water meshes use layer 1; Reflector's internal camera renders layer 0 only.
 const saved=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate;
 try{helper.onBeforeRender(renderer,scene,cam);uniforms.reflectAmount.value=sea?.88:.72;last=now;prev.copy(cam.position);prevQ.copy(cam.quaternion)}catch(e){uniforms.reflectAmount.value=0;console.warn('Water reflection fallback',e)}finally{renderer.setRenderTarget(saved);renderer.shadowMap.autoUpdate=shadow}
 },dispose(){material.dispose();fallback.dispose();if(helper){helper.geometry.dispose();helper.dispose()}}};
}
