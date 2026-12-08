import {elevation,hash,level} from './terrain.js';
// All supported LOD grids are multiples of sixteen. Every common edge is
// sampled on the same sixteen-segment polyline, even on the highest LOD.
export function edgeSample(p,c,i,j){const n=c.n,x=c.x0+(c.x1-c.x0)*i/n,z=c.z0+(c.z1-c.z0)*j/n;
 if(i!==0&&i!==n&&j!==0&&j!==n)return {x,z,h:elevation(p,x,z),normal:normalAt(p,x,z)};
 let horizontal=j===0||j===n,t=horizontal?i/n:j/n,k=Math.min(15,Math.floor(t*16)),f=t*16-k;
 let A=horizontal?[c.x0+(c.x1-c.x0)*k/16,z]:[x,c.z0+(c.z1-c.z0)*k/16],B=horizontal?[c.x0+(c.x1-c.x0)*(k+1)/16,z]:[x,c.z0+(c.z1-c.z0)*(k+1)/16];
 let a=normalAt(p,...A),b=normalAt(p,...B),normal=a.map((v,j)=>v+(b[j]-v)*f);
 // At corners the same analytic sample is shared by all four neighbors.
 return {x,z,h:elevation(p,...A)*(1-f)+elevation(p,...B)*f,normal};
}
export function normalAt(p,x,z){let dx=(elevation(p,x+1,z)-elevation(p,x-1,z))/2,dz=(elevation(p,x,z+1)-elevation(p,x,z-1))/2,l=Math.hypot(dx,1,dz);return [-dx/l,1/l,-dz/l]}
export function renderedHeight(p,c,x,z){let u=Math.max(0,Math.min(c.n,(x-c.x0)/(c.x1-c.x0)*c.n)),v=Math.max(0,Math.min(c.n,(z-c.z0)/(c.z1-c.z0)*c.n)),i=Math.min(c.n-1,Math.floor(u)),j=Math.min(c.n-1,Math.floor(v)),s=u-i,t=v-j,a=edgeSample(p,c,i,j).h,b=edgeSample(p,c,i+1,j).h,d=edgeSample(p,c,i,j+1).h,e=edgeSample(p,c,i+1,j+1).h;return s+t<=1?a+(b-a)*s+(d-a)*t:e+(d-e)*(1-s)+(b-e)*(1-t)}
export function plantBudget(p,c){let forest=p.type==='Orman',q=p.quality,area=(c.x1-c.x0)*(c.z1-c.z0)/16384,base=forest?(q==='high'?210:q==='medium'?155:100):(q==='high'?65:q==='medium'?50:32);return Math.min(420,Math.floor(base*area*p.forest/100))}
export function plantKind(p,n){if(p.type==='Orman')return n<.29?'canopy':n<.48?'tall':n<.64?'palm':n<.78?'young':n<.90?'shrub':'fern';return p.type==='Karlı'||p.type==='Dağlık'&&n>.30?'pine':n<.80?'oak':'shrub'}
export function plantHeight(kind,n){return {canopy:[13,23],tall:[22,34],palm:[9,18],young:[4,9],shrub:[1,2.8],fern:[.5,1.3],pine:[7,15],oak:[6,13]}[kind][0]+({canopy:10,tall:12,palm:9,young:5,shrub:1.8,fern:.8,pine:8,oak:7}[kind])*n}

export function groundSupport(p,c,x,z,height,kind){
 const r=Math.max(.10,height*(kind==='tall'?.025:kind==='fern'?.015:.035)),h=renderedHeight(p,c,x,z);
 let min=h,max=h;const sample=(a,b)=>a>=c.x0&&a<=c.x1&&b>=c.z0&&b<=c.z1?renderedHeight(p,c,a,b):elevation(p,a,b);
 for(let i=0;i<8;i++){let a=i*Math.PI/4,q=sample(x+Math.cos(a)*r,z+Math.sin(a)*r);min=Math.min(min,q);max=Math.max(max,q)}
 const slope=Math.hypot(...normalAt(p,x,z).filter((_,i)=>i!==1))/Math.max(.001,normalAt(p,x,z)[1]);
 return {ok:slope<(kind==='fern'||kind==='shrub'?1.05:.65)&&max-min<Math.max(.38,height*.085),y:h-.12,lowest:min,burial:height*.12+.12};
}
