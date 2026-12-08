import {level,tideAmplitude,waterHeight} from './terrain.js';
export const wetThreshold=.045;
export function potentialWater(p,heights){return (p.water>0||p.type==='Ada')&&heights.some(h=>h<level(p)+tideAmplitude(p)+.1)}
// The water projection shares exactly the same triangles as terrain.
// Ground height interpolates across these triangles in the water shader.
export function waterTriangles(p,positions,indices){let out=[],ground=[];for(let i=0;i<indices.length;i+=3){let ids=[indices[i],indices[i+1],indices[i+2]],h=ids.map(k=>positions[k*3+1]);if(!potentialWater(p,h))continue;for(let j=0;j<3;j++){let k=ids[j]*3;out.push(positions[k],0,positions[k+2]);ground.push(h[j])}}return {positions:out,ground}}
export function visibleDepth(p,h,t){return Math.max(0,waterHeight(p,t)-h-wetThreshold)}
