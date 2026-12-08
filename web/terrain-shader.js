// World-space domain warping and smoothly mixed rotated photo samples.
// No chunk IDs or per-chunk UV reset: the material is continuous across boundaries.
export function terrainShader(quality,desert){
const extra=quality==='low'?'0.0':'1.0';
return {
header:
'varying vec4 vBlendA; varying float vBlendB; varying vec2 vTerrainXZ; uniform sampler2D terrain0,terrain1,terrain2,terrain3,terrain4,grassAlt;\n'+
`
float tgHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float tgNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tgHash(i),tgHash(i+vec2(1,0)),f.x),mix(tgHash(i+vec2(0,1)),tgHash(i+vec2(1,1)),f.x),f.y);}
vec2 tgRotate(vec2 p){return mat2(.7547,-.6561,.6561,.7547)*p;}
vec2 tgWarp(vec2 p){return p+vec2(tgNoise(p*.047+vec2(7.1,19.)),tgNoise(p*.051+vec2(-13.,4.7)))*11.+vec2(tgNoise(p*.17),tgNoise(p*.19+31.))*1.8;}
`,
fragment:`
vec2 P=vTerrainXZ;
vec2 Q=tgWarp(P);
float nearDetail=1.-smoothstep(35.,175.,length(cameraPosition.xz-P));
float broad=tgNoise(P*.011+vec2(9.,31.));
float patchNoise=tgNoise(tgRotate(P)*.043+vec2(-8.,7.));
float mixField=smoothstep(.22,.78,.65*broad+.35*patchNoise);
vec3 grassA=texture2D(terrain0,tgRotate(Q)/2.7).rgb;
vec3 sandA=texture2D(terrain2,Q/3.6).rgb;
vec3 grassB=grassA,sandB=sandA;
if(${extra}>.5){
 grassB=texture2D(grassAlt,vec2(-Q.y,Q.x)/4.13+vec2(.37,.71)).rgb;
 sandB=texture2D(terrain2,tgRotate(Q)/6.1+vec2(.49,.27)).rgb;
}
vec3 grassCol=mix(grassA,grassB,mixField*.68);
vec3 grassMacro=mix(vec3(.72,.84,.62),vec3(.92,.88,.66),smoothstep(.25,.8,broad));
grassCol*=grassMacro*(.82+.33*patchNoise);
vec3 grassFar=mix(vec3(.15,.22,.066),vec3(.34,.31,.12),mixField);
grassCol=mix(grassFar,grassCol,.35+.65*nearDetail);
vec3 sandCol=mix(sandA,sandB,mixField*.65);
float sandMacro=.77+.30*broad+.15*patchNoise;
vec3 sandFar=mix(vec3(.41,.27,.125),vec3(.72,.51,.27),smoothstep(.18,.83,broad*.7+patchNoise*.3));
if(${desert?'1.0':'0.0'}>.5){
 // Fine wind ripples fade before they alias; the actual terrain supplies large dune slopes.
 float ripple=sin((Q.x*.82+Q.y*.57)*17.+tgNoise(P*.25)*4.);
 float rippleFade=1.-smoothstep(.20,.65,max(length(dFdx(P)),length(dFdy(P))));
 sandCol=mix(sandFar,sandCol*vec3(1.07,.99,.87)*sandMacro,.24+.76*nearDetail);
 sandCol*=1.+ripple*.055*rippleFade*nearDetail;
}else sandCol*=.91+.16*broad;
vec3 rockCol=texture2D(terrain1,tgRotate(Q)/4.5).rgb*(.85+.26*broad);
vec3 soilCol=texture2D(terrain4,Q/3.8).rgb*(.83+.30*patchNoise);
vec3 snowTex=texture2D(terrain3,Q/2.).rgb;
float snowLum=dot(snowTex,vec3(.2126,.7152,.0722));
vec3 snowCol=mix(vec3(.83,.89,.96),vec3(.98,.99,1.),clamp(snowLum,0.,1.))*(.985+.015*broad);
vec4 wa=max(vBlendA,vec4(0.));float wb=max(vBlendB,0.);
float dryPatch=wa.x*smoothstep(.55,.90,.7*broad+.3*patchNoise)*.28;
wa.x-=dryPatch;wb+=dryPatch;
vec3 groundCol=grassCol*wa.x+rockCol*wa.y+sandCol*wa.z+snowCol*wa.w+soilCol*wb;
diffuseColor.rgb*=groundCol;
`
};
}
