import {NATIVE_LIGHT_FX_SHADER} from "./nativeLightFxShader.ts";
import {fxCollisionSlots,FX_COLLISION_SHADER} from "./lightFxCollisionModel.ts";
import {polygonCullExtent,LIGHT_SPATIAL_CULL_SHADER} from "./lightSpatialCulling.ts";
import {lightOptics} from "./lightOpticsModel.ts";
import {AREA_LIGHT_SHADER,GLASS_COLORS} from "./lightAreaModel.ts";
import {movingProjection,BEAM_MOTION_SHADER,BEAM_MODES} from "./lightBeamMotion.ts";
import {LIGHT_FX_KINDS,lightFxSettings,lightFxAirVector,activeLightEffects} from "./lightFxModel.ts";
import {lightFxShaderForKinds,lightFxKernelName} from "./lightFxShader.ts";
import {lightAnimationCode} from "./lightAnimationPresets.ts";
import {LIGHT_FALLOFF_SHADER,FLAME_FIELD_SHADER,WALL_PENUMBRA_SHADER,lightPhase} from "./lightVisualModel.ts";
import {maskFunction,polygonFunction} from "./vendor/tempest/render/mask.ts";
import {zoneStrokes} from "./zoneModel.ts";
import {DENSE_LIGHT_WALLS,type ResolvedLight} from "./lightModel.ts";
import {wallSlots,wallUniformDeclarations,wallUniformValues,guardedWallCode} from "./lightWallUniforms.ts";
// For hard disk lights the nearest emitter point is on the center-to-target ray.
// The center ray already covers its entire remaining path. Keep the legacy
// two-origin path for soft shadows and other extended emitters.
const centerOnlyHardDisk=(l:ResolvedLight)=>!!l.compactHardWalls&&!!l.hardWallOnly&&l.areaRadius!==undefined;
const hardWallTest=(args:string)=>"  if (rayWall(origin, p, "+args+")) return 0.0;";
const wallTest=(args:string)=>hardWallTest(args)+"\n  if(soft>0.0)shadow=min(shadow,wallPenumbra(origin,p,"+args+",outer,soft));";
export function lightShader(sources:ResolvedLight[],nativeFx=false,ambientRelief=false,dualRelief=false,pairedRelief=false){
 if(!sources.length)return {declarations:"",functions:"",apply:""};
 const kinds=sources.flatMap(l=>activeLightEffects(l).map(f=>LIGHT_FX_KINDS.indexOf(f.kind)));
 // Keep the configured illumination field stable. Decorative flicker can
 // vary the glow, but must not repeatedly reapply the night veil.
 const reliefRadius=ambientRelief?"1.0":dualRelief?"(relief?1.0:animated.y)":"animated.y";
 const reliefMotion=ambientRelief?"max(0.85,animated.x)":dualRelief?"(relief?max(0.85,animated.x):animated.x)":"animated.x";
 const declarations="uniform float time;\n"+sources.map((l,i)=>"uniform vec3 lp"+i+"; uniform float lr"+i+"; uniform vec3 lc"+i+"; uniform float li"+i+"; uniform vec3 la"+i+"; uniform float lt"+i+"; uniform vec2 lm"+i+"; uniform vec3 lv"+i+"; uniform vec2 lo"+i+";"+(l.emitter?" uniform vec2 ls"+i+"; uniform float le"+i+";":"")+(l.lineHalfLength!==undefined?" uniform float ll"+i+";":"")+(l.areaRadius!==undefined?" uniform float lar"+i+";":"")+(l.projection==="windowBeam"?" uniform vec3 lgA"+i+"; uniform vec3 lgB"+i+"; uniform vec3 lgC"+i+";":"")+(movingProjection(l.projection)?" uniform vec3 lbm"+i+";":"")+(l.projection==="searchBeam"?" uniform vec2 lbs"+i+";":"")+wallUniformDeclarations(l,i)+activeLightEffects(l).map((_,j)=>fxDeclarations(fxIndex(i,j))).join("")).join("\n");
 const functions=`${LIGHT_SPATIAL_CULL_SHADER}${LIGHT_FALLOFF_SHADER}${FLAME_FIELD_SHADER}${sources.some(l=>l.areaRadius!==undefined||l.projection==="windowBeam")?AREA_LIGHT_SHADER:""}${sources.some(l=>movingProjection(l.projection))?BEAM_MOTION_SHADER:""}\nvec2 lineLightOrigin(vec2 center,vec2 axis,float halfLength,vec2 p){return center+axis*clamp(dot(p-center,axis),-halfLength,halfLength);}\nfloat cross2(vec2 a,vec2 b){return a.x*b.y-a.y*b.x;}
bool rayWall(vec2 source,vec2 target,vec2 a,vec2 b,float one){
 vec2 r=target-source; vec2 s=b-a; vec2 q=a-source;
 if(one>0.5 && cross2(s,source-a)<=0.0) return false;
 float det=cross2(r,s);
 if(abs(det)<0.00001) return false;
 float t=cross2(q,s)/det; float u=cross2(q,r)/det;
 return t>0.00001 && t<=1.0 && u>=0.0 && u<=1.0;
}
${sources.some(l=>!l.hardWallOnly&&l.segments.length<=DENSE_LIGHT_WALLS&&(l.segments.length>0||wallSlots(l)>0))?WALL_PENUMBRA_SHADER:""}
${kinds.length?(nativeFx?NATIVE_LIGHT_FX_SHADER:fxWallShader(sources)+FX_COLLISION_SHADER+lightFxShaderForKinds(kinds)):""}
`+sources.map((l,i)=>(l.clipZone?maskFunction("lightClip"+i,zoneStrokes(l.clipZone),l.clipZone.feather)+"\n":"")+(l.emitter?polygonFunction(l.emitter.points,0,"emitter"+i)+"\n":"")+(pairedRelief?pairedLightField(l,i):`float ${dualRelief?"lightField":"light"}${i}(vec2 p${dualRelief?",bool relief":""}){
 vec2 origin=${lightOrigin(l,i,"p")}; vec2 delta=p-origin; float centerDistance=length(delta);
 float d=${l.emitter?`max(0.0, emitter${i}_poly0(vec2(delta.x*ls${i}.x+delta.y*ls${i}.y,-delta.x*ls${i}.y+delta.y*ls${i}.x)))`:"centerDistance"};
 if(d>=lr${i}||li${i}<=0.0)return 0.0;
 float clock=mod(time,1000.0)*lm${i}.y;
 float phase=lv${i}.z;
 vec2 animated=animationField(lt${i},clock,phase,lm${i}.x);
 float flickerRadius=${reliefRadius};
 float outer=lr${i}*flickerRadius; float bright=lp${i}.z*flickerRadius;
 if(d>outer) return 0.0;
 vec2 axis=${movingProjection(l.projection)?`movingBeamAxis(la${i}.xy,lbm${i},time)`:`la${i}.xy`};
 float cone=centerDistance>0.00001?coneFalloff(dot(delta/centerDistance,axis),la${i}.z):1.0;
 ${l.projection==="searchBeam"?`float spotRadius=max(0.00001,outer*lbs${i}.x);
 float spotDistance=min(outer*lbs${i}.y,outer-spotRadius);
 float spot=1.0-smoothstep(spotRadius*0.30,spotRadius,length(delta-axis*spotDistance));
 if(cone<=0.0&&spot<=0.0)return 0.0;`:"if(cone<=0.0)return 0.0;"}
 float soft=clamp(lv${i}.x,0.0,1.0);
 float shadow=1.0;
${l.areaRadius!==undefined||l.projection==="windowBeam"||l.projection==="wall"&&l.lineHalfLength!==undefined?guardedWallCode(l,i,args=>`if(rayWall(lp${i}.xy,p,${args}))return 0.0;`):""}
${centerOnlyHardDisk(l)?"":guardedWallCode(l,i,l.hardWallOnly||l.segments.length>DENSE_LIGHT_WALLS?hardWallTest:wallTest)}
 // Ambient relief uses the configured bright range, not the inverse-square
 // colored halo. Keep the same cone, wall mask, animated radii and zone clip.
 float coreRelief=(bright>0.0?1.0:0.40)*pow(max(0.0,1.0-smoothstep(bright,max(outer,bright+0.00001),d)),0.85)*(1.0-smoothstep(max(bright,outer*0.90),max(outer,bright+0.00001),d));
 float strength=${ambientRelief?"coreRelief":dualRelief?"(relief?coreRelief:lightFalloff(d,bright,outer,lv"+i+".y))":"lightFalloff(d,bright,outer,lv"+i+".y)"}*cone*shadow;
 ${l.projection==="searchBeam"?`// A single field: the ground spot and beam are unioned, not added.\n float shaftEnd=1.0-smoothstep(spotDistance,spotDistance+spotRadius,d);\n strength=max(strength*${ambientRelief?"0.85":dualRelief?"(relief?0.85:0.42)":"0.42"}*shaftEnd,spot*shadow);`:""}
 float motion=${reliefMotion};
 return clamp(strength*${ambientRelief?`min(1.0,li${i}*motion*1.65)`:dualRelief?`(relief?min(1.0,li${i}*motion*1.65):li${i}*motion)`:`li${i}*motion`}${l.clipZone?"*lightClip"+i+"(p)":""},0.0,1.0);
}${dualRelief?`\nfloat light${i}(vec2 p){return lightField${i}(p,false);}\nfloat reliefLight${i}(vec2 p){return lightField${i}(p,true);}`:""}`)).join("\n");
 const apply=(pairedRelief?lightPairedFields(sources):"")+lightEnergy(sources,nativeFx,pairedRelief)+(dualRelief?lightCoverage(sources,"reliefLight",pairedRelief):"")+`
 // Restore illumination on the original texture and modulate its channels
 // with the same animated light field.
 vec3 original=clamp(rgb,0.0,1.0);
 graded=sqrt(max(mix(graded*graded,original*original,${dualRelief?"max(peak,smoothstep(0.0,0.75,coverage))":"peak"}),vec3(0.0)));
 ${LIGHT_RESPONSE_SHADER}
 // Only diffuse lift responds to the sampled albedo. Optical cores and
 // particles retain their emission, rather than being painted uniformly.
 vec3 positiveLift=max(delta,vec3(0.0));
 vec3 diffuseLift=min(positiveLift,0.30*diffuseColor);
 vec3 textureWeight=mix(vec3(1.0),clamp(original*1.6,0.0,1.0),textureResponse);
 graded=graded+(vec3(1.0)-graded)*(positiveLift-diffuseLift*(vec3(1.0)-textureWeight))+graded*min(delta,vec3(0.0));
 `;
 return {declarations,functions,apply};
}

// Dense native composition needs both the animated emission and the stable
// ambient opening at each pixel. Compute them together: one wall-ray scan,
// one animation evaluation and one coordinate transform per source.
function pairedLightField(l:ResolvedLight,i:number){
 const dense=!!l.hardWallOnly||l.segments.length>DENSE_LIGHT_WALLS;
 const hard=(args:string)=>"  if (rayWall(origin, p, "+args+")) return vec2(0.0);";
 const walls=centerOnlyHardDisk(l)?"":guardedWallCode(l,i,args=>hard(args)+(dense?"":"\n  if(soft>0.0)shadow=min(shadow,vec2(wallPenumbra(origin,p,"+args+",outer.x,soft),wallPenumbra(origin,p,"+args+",outer.y,soft)));"));
 return `vec2 lightPair${i}(vec2 p){
 vec2 origin=${lightOrigin(l,i,"p")}; vec2 delta=p-origin; float centerDistance=length(delta);
 float d=${l.emitter?`max(0.0, emitter${i}_poly0(vec2(delta.x*ls${i}.x+delta.y*ls${i}.y,-delta.x*ls${i}.y+delta.y*ls${i}.x)))`:"centerDistance"};
 if(d>=lr${i}||li${i}<=0.0)return vec2(0.0);
 vec2 animated=animationField(lt${i},mod(time,1000.0)*lm${i}.y,lv${i}.z,lm${i}.x);
 vec2 outer=lr${i}*vec2(animated.y,1.0); vec2 bright=lp${i}.z*vec2(animated.y,1.0);
 vec2 axis=${movingProjection(l.projection)?`movingBeamAxis(la${i}.xy,lbm${i},time)`:`la${i}.xy`};
 float cone=centerDistance>0.00001?coneFalloff(dot(delta/centerDistance,axis),la${i}.z):1.0;
 ${l.projection==="searchBeam"?`vec2 spotRadius=max(vec2(0.00001),outer*lbs${i}.x);
 vec2 spotDistance=min(outer*lbs${i}.y,outer-spotRadius);
 vec2 spot=vec2(1.0-smoothstep(spotRadius.x*0.30,spotRadius.x,length(delta-axis*spotDistance.x)),1.0-smoothstep(spotRadius.y*0.30,spotRadius.y,length(delta-axis*spotDistance.y)));
 if(cone<=0.0&&spot.x<=0.0&&spot.y<=0.0)return vec2(0.0);`:"if(cone<=0.0)return vec2(0.0);"}
 float soft=clamp(lv${i}.x,0.0,1.0); vec2 shadow=vec2(1.0);
 ${l.areaRadius!==undefined||l.projection==="windowBeam"||l.projection==="wall"&&l.lineHalfLength!==undefined?guardedWallCode(l,i,args=>`if(rayWall(lp${i}.xy,p,${args}))return vec2(0.0);`):""}
 ${walls}
 float coreRelief=(bright.y>0.0?1.0:0.40)*pow(max(0.0,1.0-smoothstep(bright.y,max(outer.y,bright.y+0.00001),d)),0.85)*(1.0-smoothstep(max(bright.y,outer.y*0.90),max(outer.y,bright.y+0.00001),d));
 vec2 strength=vec2(lightFalloff(d,bright.x,outer.x,lv${i}.y),coreRelief)*cone*shadow;
 ${l.projection==="searchBeam"?`vec2 shaftEnd=vec2(1.0)-smoothstep(spotDistance,spotDistance+spotRadius,vec2(d)); strength=max(strength*vec2(0.42,0.85)*shaftEnd,spot*shadow);`:""}
 if(d>outer.x)strength.x=0.0;
 return clamp(strength*vec2(li${i}*animated.x,min(1.0,li${i}*max(0.85,animated.x)*1.65))${l.clipZone?"*lightClip"+i+"(p)":""},vec2(0.0),vec2(1.0));
}`;
}
export function lightPairedFields(sources:readonly ResolvedLight[]){
 return sources.map((l,i)=>`vec2 pair${i}=vec2(0.0); if(lightMayReachPixel(coord,lp${i}.xy,${cullRadiusExpression(l,i)}))pair${i}=lightPair${i}(coord);`).join("\n");
}

export function lightUniformValues(sources:ResolvedLight[]){
 return sources.flatMap((l,i)=>{
  const rgb=Number.parseInt(l.color.slice(1),16),r=l.direction*Math.PI/180,optics=lightOptics(l);
  return [{name:"lp"+i,value:{x:l.position.x,y:l.position.y,z:l.bright}},{name:"lr"+i,value:l.outer},
   {name:"lc"+i,value:{x:((rgb>>16)&255)/255,y:((rgb>>8)&255)/255,z:(rgb&255)/255}},{name:"li"+i,value:l.intensity/100},
   {name:"la"+i,value:{x:Math.sin(r),y:-Math.cos(r),z:l.shape==="cone"?Math.cos(l.coneAngle*Math.PI/360):-2}},{name:"lt"+i,value:lightAnimationCode(l.animation)},
   {name:"lm"+i,value:{x:(l.animationStrength??100)/100,y:l.animationSpeed??1}},{name:"lv"+i,value:{x:(l.shadowSoftness??45)/100,y:(l.diffusion??50)/100,z:lightPhase(l.id)}},{name:"lo"+i,value:{x:optics.halo/100,y:optics.textureRetention/100}},
   ...(l.emitter?[{name:"ls"+i,value:{x:Math.cos((l.emitterRotation??0)*Math.PI/180),y:Math.sin((l.emitterRotation??0)*Math.PI/180)}},{name:"le"+i,value:polygonCullExtent(l.emitter)}]:[]),...(l.lineHalfLength!==undefined?[{name:"ll"+i,value:l.lineHalfLength}]:[]),...(l.areaRadius!==undefined?[{name:"lar"+i,value:l.areaRadius}]:[]),...glassUniforms(l,i),...beamUniforms(l,i),...wallUniformValues(l,i),...fxUniforms(l,i)];
 });
}

// All visual passes use the same animated radial/cone field and wall mask.
// Screen accumulation preserves texture contrast and combines overlapping
// sources without replacing their colors with an averaged translucent paint.
export const LIGHT_RESPONSE_SHADER="vec3 diffuseColor=mix(energy,vec3(peak),0.20*textureResponse); vec3 delta=0.30*diffuseColor-0.18*max(vec3(peak)-diffuseColor,vec3(0.0))+0.62*fxRadiance-vec3(0.42*fxExtinction)+0.18*haloEnergy;";
export function lightEnergy(sources:readonly ResolvedLight[],nativeFx=false,paired=false){
 const slots=nativeFx?[]:fxCollisionSlots(sources);
 const kinds=sources.flatMap(l=>activeLightEffects(l).map(f=>LIGHT_FX_KINDS.indexOf(f.kind)));
 return " float peak=0.0; vec3 energy=vec3(0.0); vec3 fxRadiance=vec3(0.0); float fxExtinction=0.0; vec3 haloEnergy=vec3(0.0); float textureResponse=0.0;\n"+sources.map((l,i)=>` if(${paired?"pair"+i+".x>0.0":`lightMayReachPixel(coord,lp${i}.xy,${cullRadiusExpression(l,i)})`}){float e${i}=${paired?"pair"+i+".x":`light${i}(coord)`}; if(e${i}>0.0){peak=max(peak,e${i}); vec3 emission${i}=clamp(${l.projection==="windowBeam"?`lc${i}.rgb*glassColor(dot(coord-lp${i}.xy,vec2(-la${i}.y,la${i}.x))/max(ll${i},0.00001),lgA${i},lgB${i},lgC${i})`:`lc${i}.rgb`}*e${i} ,0.0,1.0); energy=vec3(1.0)-(vec3(1.0)-energy)*(vec3(1.0)-emission${i}); vec3 opticalCore${i}=mix(emission${i},vec3(e${i}),0.60)*e${i}*e${i}*lo${i}.x; haloEnergy=vec3(1.0)-(vec3(1.0)-haloEnergy)*(vec3(1.0)-opticalCore${i}); textureResponse=max(textureResponse,e${i}*lo${i}.y);${activeLightEffects(l).map((fx,j)=>nativeFx?nativeFxApply(l,i,fxIndex(i,j),j):fxApply(l,i,fxIndex(i,j),j,lightFxKernelName(kinds,LIGHT_FX_KINDS.indexOf(fx.kind)),slots[i])).join("")}}}`).join("\n");
}

// Reuse the exact animated light field for ambient relief, without calculating
// color, optical halos or particles a second time.
export function lightCoverage(sources:readonly ResolvedLight[],field="light",paired=false){
 return "float coverage=0.0;\n"+sources.map((l,i)=>`if(${paired?"pair"+i+".y>0.0":`lightMayReachPixel(coord,lp${i}.xy,${cullRadiusExpression(l,i)})`}){float v${i}=${paired?"pair"+i+".y":`${field}${i}(coord)`};if(v${i}>0.0&&v${i}<=1.0)coverage=max(coverage,v${i});}`).join("\n");
}

function fxWallShader(sources:readonly ResolvedLight[]){
 const slots=fxCollisionSlots(sources);
 return "bool fxWallBlocked(float slot,vec2 from,vec2 to){\n"+sources.map((l,i)=>slots[i]<0?"":`if(slot==${i}.0){${guardedWallCode(l,i,args=>`if(rayWall(from,to,${args}))return true;`)}return false;}`).join("\n")+"\nreturn false;\n}\n";
}

// Use only existing dynamic geometry uniforms, plus polygon extent.
// The shader never depends on camera snapshots or source direction.
function cullRadiusExpression(l:ResolvedLight,i:number){return `lr${i}${l.lineHalfLength!==undefined?"+ll"+i:""}${l.areaRadius!==undefined?"+lar"+i:""}${l.emitter?"+le"+i:""}+1.0`;}

// Keep the first slot's existing shader names; subsequent slots are unique.
const fxIndex=(i:number,j:number)=>j===0?String(i):i+"_"+j;
function fxDeclarations(k:string){return " uniform vec3 lfa"+k+"; uniform vec3 lfb"+k+"; uniform vec3 lfc"+k+"; uniform vec3 lfd"+k+"; uniform vec2 lfe"+k+";";}
function nativeFxApply(l:ResolvedLight,i:number,k:string,j:number){
 return ` if(lfb${k}.z>0.0&&lfa${k}.y>0.0){float nr${k}=max(1.0,lr${i}*lfb${k}.x); vec2 na${k}=${movingProjection(l.projection)?`movingBeamAxis(la${i}.xy,lbm${i},time)`:`la${i}.xy`}; vec2 np${k}=nativeFxFrame((coord-${lightOrigin(l,i,"coord")})/nr${k},na${k}); float ne${k}=nativeFxField(np${k},lfa${k}.x,mod(time,1000.0)*lfb${k}.y,lfa${k}.y,lfa${k}.z,lv${i}.z+${(j*31.7).toFixed(1)},vec3(lfd${k}.xy+nativeFxFrame(lfe${k},na${k}),lfd${k}.z))*lfb${k}.z*sqrt(e${i}); if(ne${k}>0.0&&ne${k}<=1.0)fxRadiance=vec3(1.0)-(vec3(1.0)-fxRadiance)*(vec3(1.0)-clamp(lfc${k}*ne${k},0.0,1.0));}`;
}
function fxApply(l:ResolvedLight,i:number,k:string,j:number,kernel:string,slot:number){
 return ` if(lfb${k}.z>0.0&&lfa${k}.y>0.0){float fr${k}=max(1.0,lr${i}*lfb${k}.x); vec2 fa${k}=${movingProjection(l.projection)?`movingBeamAxis(la${i}.xy,lbm${i},time)`:`la${i}.xy`}; vec2 fp${k}=fxFrame((coord-lp${i}.xy)/fr${k},fa${k}); vec2 fq${k}=fxFrame((coord-${lightOrigin(l,i,"coord")})/fr${k},fa${k}); vec4 fx${k}=${kernel}(fp${k},fq${k},${l.areaRadius!==undefined?"2.0":l.lineHalfLength!==undefined?(l.projection==="windowBeam"||l.projection==="wall"?"3.0":"1.0"):"0.0"},${l.areaRadius!==undefined?`lar${i}/fr${k}`:l.lineHalfLength!==undefined?`ll${i}/fr${k}`:"0.0"},la${i}.z,mod(time,1000.0)*2.0,lfa${k}.x,lfa${k}.y,lfa${k}.z,lfb${k}.y,lv${i}.z${j?"+ "+(j*31.7).toFixed(1):""},lfc${k},vec3(lfd${k}.xy+fxFrame(lfe${k},fa${k}),lfd${k}.z),${slot}.0,lp${i}.xy,fa${k},fr${k})*lfb${k}.z*sqrt(e${i}); fxRadiance=vec3(1.0)-(vec3(1.0)-fxRadiance)*(vec3(1.0)-clamp(fx${k}.rgb,0.0,1.0)); fxExtinction=1.0-(1.0-fxExtinction)*(1.0-clamp(fx${k}.a,0.0,1.0));}`;
}
function fxUniforms(l:ResolvedLight,i:number){
 return activeLightEffects(l).flatMap((fx,j)=>{
  const k=fxIndex(i,j),s=lightFxSettings(fx,l.color),rgb=Number.parseInt(s.color.slice(1),16);
  return [{name:"lfa"+k,value:{x:LIGHT_FX_KINDS.indexOf(fx.kind),y:s.density/100,z:s.size/100}},{name:"lfb"+k,value:{x:s.radius/100,y:s.speed/100*s.flow,z:s.intensity/100}},{name:"lfc"+k,value:{x:((rgb>>16)&255)/255,y:((rgb>>8)&255)/255,z:(rgb&255)/255}},{name:"lfd"+k,value:lightFxAirVector(fx)},{name:"lfe"+k,value:fx.followWeather?l.weatherAir??{x:0,y:0}:{x:0,y:0}}];
 });
}

function beamUniforms(l:ResolvedLight,i:number){
 if(!movingProjection(l.projection)||!l.beamMotion)return [];
 const m=l.beamMotion;
 return [{name:"lbm"+i,value:{x:BEAM_MODES.indexOf(m.mode),y:l.motionFrozen?0:m.speed*Math.PI/180*(m.reverse?-1:1),z:m.arc*Math.PI/360}},...(l.projection==="searchBeam"?[{name:"lbs"+i,value:{x:m.spot/100,y:m.reach/100}}]:[])];
}

function lightOrigin(l:ResolvedLight,i:number,p:string){
 if(l.areaRadius!==undefined)return `diskLightOrigin(lp${i}.xy,lar${i},${p})`;
 if(l.lineHalfLength!==undefined)return `lineLightOrigin(lp${i}.xy,${l.projection==="windowBeam"||l.projection==="wall"?`vec2(-la${i}.y,la${i}.x)`:`la${i}.xy`},ll${i},${p})`;
 return `lp${i}.xy`;
}
function glassUniforms(l:ResolvedLight,i:number){
 if(l.projection!=="windowBeam")return [];
 return GLASS_COLORS[l.glass??"clear"].map((color,j)=>{const rgb=Number.parseInt(color.slice(1),16);return {name:"lg"+["A","B","C"][j]+i,value:{x:((rgb>>16)&255)/255,y:((rgb>>8)&255)/255,z:(rgb&255)/255}};});
}
