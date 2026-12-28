import {boundedMemo} from "./environmentRenderQueue.ts";
import {fxZoneKey} from "./environmentRenderInputs.ts";
import {MASK_HELPERS,maskFunction,polygonFunction} from "./vendor/tempest/render/mask.ts";
import {zoneStrokes,type ZoneScene} from "./zoneModel.ts";
import {surfaceDefaults,type EnvironmentEvent,type ZoneFx} from "./environmentFxModel.ts";
import {atmosphereUniforms,atmosphereShader} from "./atmosphereModel.ts";
import {colorChannels} from "./colorGradeModel.ts";
import {fluidColorUniform} from "./fluidPresets.ts";
import {networkSegments,nearestNetworkPath} from "./fluidNetworkModel.ts";
import {waterSurfaceShader} from "./waterSurfaceModel.ts";
import {aquaticMaterialShader} from "./aquaticMaterialModel.ts";
import {waterfallMaterialShader,waterfallImpactShader} from "./waterfallMaterialModel.ts";
import {oceanMaterialShader} from "./oceanMaterialModel.ts";
import {lavaMaterialShader} from "./lavaMaterialModel.ts";
import {magicMaterialShader,magicSourcesShader} from "./magicMaterialModel.ts";
import {smokeMaterialShader} from "./smokeMaterialModel.ts";
import type {FlowPath} from "./fluidFlowModel.ts";
import {fluidPolygonOffsets,polygonAreaRadius} from "./fluidPolygonModel.ts";
import {parseFluidFeatures,rockTangent,type FluidFeature} from "./fluidFeatureModel.ts";
import type {WeatherQuality} from "./weatherSceneModel.ts";
const f=(n:number)=>{const v=n.toFixed(5);return v;};
const filterColors:Record<Exclude<ZoneFx["filter"],"none"|"custom">,string>={frost:"vec3(0.5,0.78,1.0)",sepia:"vec3(0.66,0.44,0.24)",arcane:"vec3(0.55,0.22,0.8)",gloom:"vec3(0.0,0.0,0.0)",toxic:"vec3(0.38,0.64,0.18)"};
const eventColors:Record<EnvironmentEvent["kind"],string>={lightning:"vec3(0.84,0.89,1.0)",gust:"vec3(0.68,0.59,0.44)",magic:"vec3(0.55,0.33,0.92)",ash:"vec3(0.35,0.33,0.32)",mist:"vec3(0.68,0.78,0.8)",rain:"vec3(0.67,0.82,0.96)",frost:"vec3(0.91,0.95,0.98)",sparks:"vec3(1.0,0.65,0.21)",smoke:"vec3(0.31,0.33,0.35)",sand:"vec3(0.75,0.49,0.23)",leaves:"vec3(0.76,0.39,0.12)"};
const eventOpacity:Record<EnvironmentEvent["kind"],number>={lightning:.18,gust:.32,magic:.52,ash:.46,mist:.40,rain:.48,frost:.46,sparks:.55,smoke:.52,sand:.48,leaves:.48};
const eventPatterns:Partial<Record<EnvironmentEvent["kind"],string>>={
  gust:"vec2 p=coord/max(unit,1.0); float stream=patternNoise(p*vec2(0.35,4.0)-vec2(clock*2.0,0.0)); a*=smoothstep(0.48,0.85,stream);",
  magic:"vec2 p=coord/max(unit,1.0); float flow=patternNoise(p*0.9+vec2(clock*0.15,-clock*0.10)); float ribbon=1.0-smoothstep(0.05,0.23,abs(sin(p.x*2.0+p.y*1.1+flow*4.5-clock*0.65))); a*=0.12+0.60*ribbon+0.28*smoothstep(0.4,0.8,flow);",
  ash:"vec2 p=coord/max(unit,1.0); float ashCloud=patternNoise(p*1.4-vec2(clock*0.25,-clock*0.32)); float grains=noiseFx(p*vec2(13.0,11.0)+vec2(0.0,clock*1.1)); a*=0.75*smoothstep(0.3,0.8,ashCloud)+0.25*smoothstep(0.8,0.95,grains);",
  mist:"vec2 p=coord/max(unit,1.0); float mistBank=patternNoise(p*vec2(0.65,1.1)-vec2(clock*0.10,clock*0.025)); a*=smoothstep(0.22,0.78,mistBank);",
  "rain": "vec2 q=coord/max(unit,1.0); q=vec2(q.x*5.8+q.y*1.5,q.y*1.8-clock*4.2); vec2 cell=floor(q); vec2 v=fract(q); float seed=hashFx(cell); float streak=(1.0-smoothstep(0.025,0.09,abs(v.x-(0.18+0.64*seed))))*smoothstep(0.02,0.15,v.y)*(1.0-smoothstep(0.5,0.86,v.y)); a*=0.12+0.88*streak*step(0.25,seed);",
  "frost": "vec2 p=coord/max(unit,1.0); vec2 q=p*4.5-vec2(clock*1.1,-clock*0.25); vec2 cell=floor(q); vec2 v=fract(q)-vec2(0.5); float seed=hashFx(cell); float crystal=(1.0-smoothstep(0.025,0.075,min(abs(v.x),abs(v.x*0.5+v.y*0.866))))*(1.0-smoothstep(0.10,0.30,length(v))); a*=0.18+0.45*patternNoise(p*2.0-vec2(clock*0.6,0.0))+0.37*crystal*step(0.3,seed);",
  "sparks": "vec2 p=coord/max(unit,1.0); vec2 q=vec2(p.x*3.4-p.y*1.2,p.y*3.5+clock*2.6); vec2 cell=floor(q); vec2 v=fract(q)-vec2(0.5); float seed=hashFx(cell); float spark=(1.0-smoothstep(0.018,0.07,abs(v.x)))*(1.0-smoothstep(0.06,0.35,abs(v.y))); float halo=exp(-dot(v,v)*28.0); a*=max(spark,0.35*halo)*step(0.55,seed);",
  "smoke": "vec2 p=coord/max(unit,1.0); float billow=patternNoise(p*0.8+vec2(-clock*0.12,clock*0.3)); float detail=patternNoise(p*2.0+vec2(clock*0.07,clock*0.4)); a*=smoothstep(0.24,0.76,billow*0.75+detail*0.25);",
  "sand": "vec2 p=coord/max(unit,1.0); float wall=patternNoise(p*vec2(0.85,1.8)-vec2(clock*1.8,clock*0.15)); float grains=noiseFx(p*vec2(9.0,15.0)-vec2(clock*10.0,0.0)); a*=smoothstep(0.15,0.8,wall*0.78+grains*0.22);",
  "leaves": "vec2 p=coord/max(unit,1.0); vec2 q=p*2.8-vec2(clock*0.7,-clock*0.35); vec2 cell=floor(q); float seed=hashFx(cell); vec2 v=fract(q)-vec2(0.5+0.16*sin(clock*1.5+seed*6.28),0.5); float angle=seed*6.28+clock*0.9; vec2 u=vec2(cos(angle),sin(angle)); vec2 oval=vec2(dot(v,u),dot(v,vec2(-u.y,u.x))); float leaf=1.0-smoothstep(0.7,1.0,length(oval/vec2(0.17,0.07))); a*=leaf*step(0.32,seed);"
};
const fluidColors:Record<Exclude<ZoneFx["fluid"],"none">,[string,string]>={water:["vec3(0.07,0.3,0.43)","vec3(0.48,0.78,0.84)"],pool:["vec3(0.10,0.37,0.47)","vec3(0.55,0.83,0.87)"],waterfall:["vec3(0.15,0.38,0.52)","vec3(0.85,0.92,0.95)"],lava:["vec3(0.34,0.045,0.018)","vec3(1.0,0.53,0.12)"],smoke:["vec3(0.24,0.27,0.28)","vec3(0.68,0.72,0.72)"],heat:["vec3(0.72,0.38,0.12)","vec3(1.0,0.78,0.38)"],ocean:["vec3(0.025,0.16,0.3)","vec3(0.12,0.51,0.65)"],magicFluid:["vec3(0.21,0.055,0.38)","vec3(0.7,0.3,0.92)"]};
// Finite, validated geometry only; no user strings in shader source.
function flowFunction(path:FlowPath,index:number,quality:WeatherQuality,travel=false,branches:FlowPath[]=[]){
 const network=networkSegments(path,branches,travel);
 // Low quality retains the cheaper nearest-segment mapping. Higher tiers
 // blend in world coordinates with a bounded half-grid transition width.
 if(quality!=="low"){
  const samples=network.map(({s,ends,cost,origin,widths},i)=>{return `
   float distance${i}; vec3 value${i};
   {
    vec2 a=vec2(${f(s.a.x)},${f(s.a.y)}),b=vec2(${f(s.b.x)},${f(s.b.y)});
    vec2 d=b-a; float len=length(d); vec2 u=d/max(len,0.00001);
    float raw=dot(coord-a,u),t=clamp(raw,0.0,len);
    float fraction=t/max(len,0.00001);
    float localWidth=mix(${f(widths.start)},${f(widths.end)},smoothstep(0.0,1.0,fraction));
    distance${i}=length(coord-a-u*t)/localWidth;
    best=min(best,distance${i});
    float speed=mix(${f(ends.start/100)},${f(s.speed/100)},smoothstep(0.0,0.25,fraction));
    speed=mix(speed,${f(ends.end/100)},smoothstep(0.75,1.0,fraction));
    ${cost?`float travelFraction=clamp(raw,-width,len+width)/max(len,0.00001);
    float travelT=clamp(travelFraction,0.0,1.0);
    float travelU=clamp(travelT*4.0,0.0,1.0),travelV=clamp((travelT-0.75)*4.0,0.0,1.0);
    float travelA=travelU-travelU*travelU*travelU+0.5*travelU*travelU*travelU*travelU;
    float travelB=travelV*travelV*travelV-0.5*travelV*travelV*travelV*travelV;
    float travelCoord=${f(cost.start+origin)}+len*(travelT*${f(cost.inverseMiddle)}+0.25*${f(cost.inverseStart-cost.inverseMiddle)}*travelA+0.25*${f(cost.inverseEnd-cost.inverseMiddle)}*travelB+min(0.0,travelFraction)*${f(cost.inverseStart)}+max(0.0,travelFraction-1.0)*${f(cost.inverseEnd)});`:""}
    value${i}=vec3(${cost?"travelCoord":f(s.start+origin)+"+clamp(raw,-width,len+width)"},dot(coord-a,vec2(-u.y,u.x))/localWidth,speed);
   }`;}).join("\n");
  const blend=network.map((_,i)=>`{float weight=1.0-smoothstep(0.0,width,distance${i}-best);sum+=value${i}*weight;total+=weight;}`).join("\n");
  return `vec3 flowCoords${index}(vec2 coord){
   float width=max(1.0,unit*0.5),best=1.0e30;
   ${samples}
   vec3 sum=vec3(0.0); float total=0.0;
   ${blend}
   return sum/max(total,0.00001);
  }`;
 }
 const segments=network.map(({s,ends,origin,widths})=>{return `{
  vec2 a=vec2(${f(s.a.x)},${f(s.a.y)}),b=vec2(${f(s.b.x)},${f(s.b.y)});
  vec2 d=b-a; float len=length(d); vec2 u=d/max(len,0.00001);
  float t=clamp(dot(coord-a,u),0.0,len);
  float fraction=t/max(len,0.00001);
  float localWidth=mix(${f(widths.start)},${f(widths.end)},smoothstep(0.0,1.0,fraction));
  vec2 offset=(coord-a-u*t)/localWidth; float dist=dot(offset,offset);
  if(dist<best){
   best=dist;
   float speed=mix(${f(ends.start/100)},${f(s.speed/100)},smoothstep(0.0,0.25,fraction));
   speed=mix(speed,${f(ends.end/100)},smoothstep(0.75,1.0,fraction));
   result=vec3(${f(s.start+origin)}+t,dot(coord-a,vec2(-u.y,u.x))/localWidth,speed);
  }
 }`;}).join("\n");
 return `vec3 flowCoords${index}(vec2 coord){
  float best=1.0e30; vec3 result=vec3(0.0,0.0,1.0);
  ${segments}
  return result;
 }`;
}
function featureFunction(features:FluidFeature[],index:number,quality:WeatherQuality){
 const polygons=features.map((s,i)=>s.polygon?polygonFunction(fluidPolygonOffsets(s.polygon,s.r).flatMap(p=>[p.x,p.y]),i,"fluidShape"+index):"").join("\n");
 const body=features.map((s,i)=>{
  const d="length(coord-vec2("+f(s.x)+","+f(s.y)+"))/"+f(s.r),strength=f(s.strength/100);
  if(s.kind==="source"){
   if(quality==="low")return "{float d="+d+"; ripple=max(ripple,(1.0-smoothstep(0.0,1.0,d))*"+strength+"*(0.5+0.5*sin(d*22.0-clock*speed*3.0*"+f((s.rate??100)/100)+")));}";
   return "{float d="+d+"; if(d<1.0){float sourcePhase=mod(time*speed*3.0*"+f((s.rate??100)/100)+",6.28318530718); float ring=0.5+0.5*sin(d*22.0-sourcePhase); ripple=max(ripple,(1.0-smoothstep(0.0,1.0,d))*"+strength+"*ring*ring);}}";
  }
  const rim=s.polygon?`if(d<1.36) d=1.0+fluidShape${index}_poly${i}(coord-vec2(${f(s.x)},${f(s.y)}))/${f(s.r)};`:"";
  return "{float d="+d+"; "+rim+" float m=smoothstep(0.92,1.0,d); mask*=m;"+(s.kind==="rock"?" foam=max(foam,(1.0-smoothstep(1.0,1.35,d))*m*"+strength+");":"")+"}";
 }).join("\n");
 return polygons+"\nvec3 fluidFeatures"+index+"(vec2 coord,float clock,float speed){float mask=1.0;float foam=0.0;float ripple=0.0;"+body+"return vec3(mask,foam,ripple);}";
}
// Fixed per-rock tangent when a path exists; otherwise use live direction
// (including weather). All authored values are validated finite numbers.
function rockFunction(features:FluidFeature[],path:FlowPath|undefined,index:number,branches?:FlowPath[]){
 const body=features.map((s,featureIndex)=>{
  if(s.kind!=="rock"||!((s.bend??0)>0||(s.wake??0)>0))return "";
  const tangent=rockTangent(s,nearestNetworkPath(path,branches,s)),direction=tangent?"vec2("+f(tangent.x)+","+f(tangent.y)+")":"dir";
  if(s.polygon){
   const equivalent=polygonAreaRadius(s.polygon,s.r),offsets=fluidPolygonOffsets(s.polygon,s.r);
   // Build a bounded expression from validated vertices. Direction remains
   // a live uniform when no authored path supplies a fixed tangent.
   const projected=(axis:string,absolute:boolean,minimum:number)=>offsets.reduce((value,v)=>{
    const dot="dot(vec2("+f(v.x)+","+f(v.y)+"),"+axis+")";
    return "max("+value+","+(absolute?"abs("+dot+")":dot)+")";
   },f(minimum));
   return `{vec2 offset=coord-vec2(${f(s.x)},${f(s.y)});
    if(length(offset)<${f(6*s.r)}){
     vec2 u=${direction}; vec2 n=vec2(-u.y,u.x);
     float alongWorld=dot(offset,u),acrossWorld=dot(offset,n);
     float alongRadius=${projected("u",true,.15*equivalent)},acrossRadius=${projected("n",true,.15*equivalent)};
     float downstreamEdge=${projected("u",false,0)};
     float along=alongWorld/alongRadius,across=acrossWorld/acrossRadius;
     float distance=fluidShape${index}_poly${featureIndex}(offset);
     float rim=smoothstep(0.0,${f(.12*equivalent)},distance);
     float d=length(vec2(along,across));
     float potential=${f(.6*equivalent*(s.bend??0)/100)}*(1.0-smoothstep(1.4,3.5,d))*rim/max(1.0,along*along+across*across);
     shift+=(u*along-n*across)*potential;
     float downstream=(alongWorld-downstreamEdge)/${f(equivalent)};
     float trail=smoothstep(-0.25,0.65,downstream)*(1.0-smoothstep(1.0,4.0,downstream))*(1.0-smoothstep(0.4,1.3,abs(across)/(1.0+0.15*max(0.0,downstream))))*rim*${f((s.wake??0)/100)};
     foam=max(foam,trail*${f(s.strength/100)}); speed=min(speed,1.0-0.45*trail);
    }} `;
  }
  return `{vec2 u=${direction}; vec2 n=vec2(-u.y,u.x);
   vec2 delta=(coord-vec2(${f(s.x)},${f(s.y)}))/${f(s.r)};
   float along=dot(delta,u),across=dot(delta,n),d=length(delta);
   float rim=smoothstep(0.92,1.0,d);
   float potential=${f(s.r*.6*(s.bend??0)/100)}*(1.0-smoothstep(1.4,3.5,d))*rim/max(1.0,dot(delta,delta));
   shift+=(u*along-n*across)*potential;
   float trail=smoothstep(0.0,1.0,along)*(1.0-smoothstep(1.0,4.0,along))*(1.0-smoothstep(0.4,1.3,abs(across)))*rim*${f((s.wake??0)/100)};
   foam=max(foam,trail*${f(s.strength/100)}); speed=min(speed,1.0-0.45*trail);
  }`;
 }).filter(Boolean).join("\n");
 return body?"vec4 rockFlow"+index+"(vec2 coord,vec2 dir){vec2 shift=vec2(0.0);float foam=0.0;float speed=1.0;"+body+"return vec4(shift,foam,speed);}":"";
}
export function fxPlan(zones:ZoneScene,event:EnvironmentEvent|null,quality:WeatherQuality,reduced:boolean){
 const active=quality==="off"?[]:zones.zones.filter(z=>z.enabled&&z.fx&&z.fx.intensity>0&&(z.fx.fluid!=="none"||z.fx.filter!=="none"||!!z.fx.atmosphere));
 const eventZone=event?.zoneId?zones.zones.find(z=>z.id===event.zoneId&&z.enabled):undefined;
 const visibleEvent=quality!=="off"&&!reduced&&event&&(!event.zoneId||eventZone)?event:null;
 if(!active.length&&!visibleEvent)return null;
 const masks=active.map((z,i)=>maskFunction("fxmask"+i,zoneStrokes(z),z.feather)).join("\n");
 const eventMask=visibleEvent?maskFunction("eventMask",eventZone?zoneStrokes(eventZone):null,eventZone?.feather??0):"";
 const features=active.map(z=>parseFluidFeatures(z.fx!.features??[])??[]);
 const featureCode=features.map((entries,i)=>entries.length?featureFunction(entries,i,quality):"").join("\n");
 const rocks=features.map((entries,i)=>quality==="low"?"":rockFunction(entries,active[i].fx!.flow,i,active[i].fx!.branches));
 const realisticWater=(fx:ZoneFx)=>quality!=="low"&&(fx.fluid==="water"||fx.fluid==="pool");
 const specializedFall=(fx:ZoneFx)=>quality!=="low"&&fx.fluid==="waterfall";
 const specializedOcean=(fx:ZoneFx)=>quality!=="low"&&fx.fluid==="ocean";
 const specializedLava=(fx:ZoneFx)=>quality!=="low"&&fx.fluid==="lava";
 const specializedMagic=(fx:ZoneFx)=>quality!=="low"&&fx.fluid==="magicFluid";
 const enhanced=(fx:ZoneFx)=>realisticWater(fx)||specializedFall(fx)||specializedLava(fx)||!!fx.features?.length||!!fx.appearance||!!fx.shore||!!fx.flow||!!fx.surface||fx.fluid==="ocean"||fx.fluid==="magicFluid";
 const declarations=active.map((z,i)=>"uniform vec4 fx"+i+";"+(enhanced(z.fx!)&&z.fx!.fluid!=="none"?"\nuniform vec4 surface"+i+";":"")+(z.fx!.shore?"\nuniform vec4 shore"+i+";":"")+(z.fx!.appearance?"\nuniform vec4 baseColor"+i+";\nuniform vec4 highlightColor"+i+";\nuniform vec4 crestColor"+i+";":"")+(z.fx!.filterStyle?"\nuniform vec4 overlay"+i+";":"")+(z.fx!.atmosphere?"\nuniform vec4 atmosphereColor"+i+";\nuniform vec2 atmosphereMotion"+i+";":"")).join("\n");
 const uniforms=active.flatMap((z,i)=>{const fx=z.fx!,angle=fx.direction*Math.PI/180;
  const base={name:"fx"+i,value:{x:fx.intensity/100,y:reduced?0:fx.speed/100,z:Math.sin(angle),w:-Math.cos(angle)}};
  const overlay=fx.filterStyle?[{name:"overlay"+i,value:{...colorChannels(fx.filterStyle.color),w:fx.filterStyle.opacity/100}}]:[];
  const atmosphere=fx.atmosphere?atmosphereUniforms(fx.atmosphere,i,reduced):[];
  if(!enhanced(fx)||fx.fluid==="none")return [base,...overlay,...atmosphere];
  const s=fx.surface??surfaceDefaults(fx.fluid);
  return [base,...overlay,...atmosphere,{name:"surface"+i,value:{x:s.scale/100,y:s.waves/100,z:s.foam/100,w:0}},...(fx.shore?[{name:"shore"+i,value:{x:fx.shore.width/100,y:fx.shore.foam/100,z:fx.shore.slow/100,w:0}}]:[]),...(fx.appearance?[{name:"baseColor"+i,value:fluidColorUniform(fx.appearance.base,fx.appearance.depth/100)},{name:"highlightColor"+i,value:fluidColorUniform(fx.appearance.highlight,fx.appearance.opacity/100)},{name:"crestColor"+i,value:fluidColorUniform(fx.appearance.crest,0)}]:[])];
 });
 const flows=active.map((z,i)=>z.fx!.flow?flowFunction(z.fx!.flow,i,quality,realisticWater(z.fx!)||specializedFall(z.fx!)||specializedLava(z.fx!)||specializedMagic(z.fx!),z.fx!.branches):"").join("\n");
 const fallOutlets=active.map((z,i)=>specializedFall(z.fx!)?waterfallImpactShader(z.fx!.flow,z.fx!.branches,i):"");
 const magicSources=active.map((z,i)=>specializedMagic(z.fx!)?magicSourcesShader(features[i],i):"");
 const maskReads=active.map((_,i)=>"float m"+i+" = fxmask"+i+"(coord);").join("\n");
 const weight=(i:number,kind:"fluid"|"filter")=>"m"+i+active.slice(i+1).map((z,j)=>z.fx![kind]!=="none"?" * (1.0-m"+(i+j+1)+")":"").join("");
 const fluidCode=active.map((z,i)=>{
  const kind=z.fx!.fluid;if(kind==="none")return "";
  const [a,b]=fluidColors[kind];
  // Smoke uses a dedicated density/compositing path, not liquid surface controls.
  if(kind==="smoke"&&quality!=="low")return `{float w=${weight(i,"fluid")}*fx${i}.x;
   if(w>0.001){
    vec2 dir=fx${i}.zw,p=coord/max(unit,1.0)*0.7;
    p=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
    float smokeTime=mod(time*fx${i}.y*0.35,16.0);
    vec2 smokeLook=smokeMaterial(p,smokeTime,fx${i}.y*0.5);
    float a=w*0.42*smokeLook.x;
    outColor+=vec4(mix(${a},${b},smokeLook.y)*a,a);
   }}`;
  const custom=z.fx!.appearance,water=realisticWater(z.fx!),fall=specializedFall(z.fx!),ocean=specializedOcean(z.fx!),lava=specializedLava(z.fx!),magic=specializedMagic(z.fx!);
  if(enhanced(z.fx!)){
   const motion=kind==="pool"?"vec2(0.12,0.07)":kind==="waterfall"?"vec2(2.0,0.0)":kind==="lava"?"vec2(0.24,0.0)":kind==="ocean"?"vec2(0.45,0.0)":kind==="magicFluid"?"vec2(0.38,0.16)":"vec2(1.0,0.0)";
   const stretch=kind==="waterfall"?"vec2(1.1,5.0)":kind==="water"?"vec2(0.75,2.4)":kind==="ocean"?"vec2(0.8,1.2)":kind==="lava"?"vec2(1.1,1.3)":"vec2(1.0,1.0)";
   const crest=kind==="lava"?"vec3(1.0,0.74,0.25)":kind==="magicFluid"?"vec3(0.78,0.65,1.0)":"vec3(0.83,0.94,0.98)";
   const phase=kind==="ocean"?"p.x*3.1+sin(p.y*1.6)*0.85":kind==="waterfall"?"p.y*6.4+p.x*0.9":kind==="magicFluid"?"p.x*3.2+p.y*2.7+sin(p.y*2.0)":kind==="lava"?"p.x*1.8+p.y*2.2":"p.x*3.8+sin(p.y*2.1)*0.6";
   const opacity=kind==="lava"?"0.82":water?"0.78":"0.55";
   // Probe the same painted mask, not the underlying map. The low tier uses
   // the existing feather only; higher tiers add at most four mask reads.
   const shoreCode=z.fx!.shore?`float edge=0.0;
    if(shore${i}.y>0.0||(shore${i}.z>0.0&&localSpeed>0.0)){
    ${quality==="low"?`edge=clamp(4.0*m${i}*(1.0-m${i}),0.0,1.0);`:ocean?`float reach=max(unit,1.0)*shore${i}.x;
    edge=oceanCoastExposure(m${i},fxmask${i}(coord+dir*reach*0.33333),fxmask${i}(coord+dir*reach*0.66667),fxmask${i}(coord+dir*reach));`:`float reach=max(unit,1.0)*shore${i}.x;
    float inside=min(min(fxmask${i}(coord+vec2(reach,0.0)),fxmask${i}(coord-vec2(reach,0.0))),min(fxmask${i}(coord+vec2(0.0,reach)),fxmask${i}(coord-vec2(0.0,reach))));
    edge=smoothstep(0.0,1.0,clamp(m${i}-inside,0.0,1.0));`}
    }
    localSpeed*=1.0-edge*shore${i}.z;`:"";
   const shoreFoam=z.fx!.shore&&!ocean&&!lava?`foam=max(foam,edge*shore${i}.y*(0.45+0.55*n));`:"";
   return `{float w=${weight(i,"fluid")}*fx${i}.x;
   if(w>0.001){
    ${features[i].length?`vec3 features=fluidFeatures${i}(coord,clock,fx${i}.y); w*=features.x;`:""}
    vec2 dir=fx${i}.zw;
    ${rocks[i]?`vec4 rock=rockFlow${i}(coord,dir); vec2 sampleCoord=coord+rock.xy;`:"vec2 sampleCoord=coord;"}
    vec2 p=sampleCoord/max(unit,1.0)/max(surface${i}.x,0.25);
    ${z.fx!.flow?`vec3 path=flowCoords${i}(sampleCoord); p=path.xy/max(unit,1.0)/max(surface${i}.x,0.25); float localSpeed=min(2.0,fx${i}.y*path.z);`:`p=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x))); float localSpeed=fx${i}.y;`}
    ${shoreCode}
    ${rocks[i]?"localSpeed*=rock.w;":""}
    ${water?`// Travel-coordinate mapping uses a common clock, rather than multiplying
    // cumulative elapsed time by a varying per-segment speed.
    ${kind==="pool"?`vec2 basinPoint=mod(p,16.0); float basinTime=mod(time*fx${i}.y*0.5/max(surface${i}.x,0.25),16.0);`:""}
    p=mod(p-mod(${motion}*(time*fx${i}.y*0.5/max(surface${i}.x,0.25)),16.0),16.0);
    vec4 waterLook=waterSurface(p,surface${i}.y,surface${i}.z,localSpeed*0.5);
    ${kind==="pool"?`waterLook=poolMaterial(basinPoint,basinTime,surface${i}.y,surface${i}.z,localSpeed*0.5,waterLook);`:`waterLook=riverMaterial(p,surface${i}.y,surface${i}.z,localSpeed*0.5,waterLook);`}
    float n=waterLook.w;
    float q=waterLook.x;`:fall?`float fallTime=mod(time*fx${i}.y*0.5/max(surface${i}.x,0.25),16.0);
    ${fallOutlets[i]?`vec2 impact=fallOutlets${i}(coord,fallTime);`:`float downstream=fxmask${i}(coord+dir*max(unit,1.0)*0.8);
    float impactEdge=smoothstep(0.0,1.0,clamp(m${i}-downstream,0.0,1.0));
    float ring=0.5+0.5*sin(0.3926990817*(8.0*p.x-5.0*fallTime));
    vec2 impact=vec2(impactEdge,impactEdge*ring*ring);`}
    vec4 fallLook=waterfallMaterial(p,fallTime,surface${i}.y,surface${i}.z,localSpeed*0.5,impact);
    float n=fallLook.w; float q=fallLook.x;`:ocean?`float seaTime=mod(time*fx${i}.y*0.5/max(surface${i}.x,0.25),16.0);
    vec4 seaLook=oceanMaterial(p,seaTime,surface${i}.y,surface${i}.z,localSpeed*0.5,${z.fx!.shore?"edge":"0.0"},${z.fx!.shore?`shore${i}.y`:"0.0"});
    float n=seaLook.w; float q=seaLook.x;`:lava?`float lavaTime=mod(time*fx${i}.y*0.12/max(surface${i}.x,0.25),16.0);
    vec4 lavaLook=lavaMaterial(p,lavaTime,surface${i}.y,surface${i}.z,localSpeed*0.5,${z.fx!.shore?"edge":"0.0"},${z.fx!.shore?`shore${i}.y`:"0.0"});
    float n=lavaLook.w; float q=lavaLook.x;`:magic?`float magicTime=time*fx${i}.y*0.28/max(surface${i}.x,0.25);
    float vortexSource=${magicSources[i]?`magicSources${i}(coord,magicTime)`:"0.0"};
    vec4 magicLook=magicMaterial(p,magicTime,surface${i}.y,surface${i}.z,localSpeed*0.5,vortexSource);
    float n=magicLook.w; float q=magicLook.x;`:`p-=${motion}*clock*localSpeed*0.5;
    float n=patternNoise(p*${stretch});
    float wave=0.5+0.5*sin(${phase}+n*1.8);
    float q=mix(n,wave,surface${i}.y*0.75);`}
    ${features[i].length?"q=mix(q,1.0,features.z*0.65);":""}
    float foam=${water?"waterLook.y":fall?"fallLook.y":ocean?"seaLook.y":lava?"lavaLook.y":magic?"magicLook.y":"smoothstep(0.84,0.98,q)*surface"+i+".z"};
    ${shoreFoam}
    ${features[i].length?"foam=max(foam,features.y);":""}
    ${rocks[i]?"foam=max(foam,rock.z*(0.5+0.5*n));":""}
    ${custom?`float shade=mix(q,q*q,baseColor${i}.w);
    float a=w*${opacity}*highlightColor${i}.w*(0.6+0.4*shade);
    vec3 col=mix(mix(baseColor${i}.xyz,highlightColor${i}.xyz,shade),crestColor${i}.xyz,foam);`:`float a=w*${opacity}*(0.6+0.4*q);
    vec3 col=mix(mix(${a},${b},q),${crest},foam);`}
    ${water||fall||ocean||lava||magic?`col=mix(col,${custom?`crestColor${i}.xyz`:crest},${water?"waterLook":fall?"fallLook":ocean?"seaLook":lava?"lavaLook":"magicLook"}.z*0.48);`:""}
    outColor+=vec4(col*a,a);
   }}`;
  }
  const pattern=kind==="waterfall"?"clamp(0.35+0.65*n,0.0,1.0)":kind==="lava"?"smoothstep(0.35,0.8,n)":kind==="smoke"?"smoothstep(0.18,0.85,n)":kind==="heat"?"smoothstep(0.55,0.95,n)":"smoothstep(0.28,0.85,n)";
  const opacity=kind==="heat"?".14":kind==="smoke"?".42":kind==="lava"?".82":".55";
  return `{float w=${weight(i,"fluid")}*fx${i}.x;
  if(w>0.001){
   vec2 dir=fx${i}.zw; vec2 p=coord/max(unit,1.0);
   vec2 along=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
   p=${kind==="pool"?"p":"along"};
   p-=vec2(${kind==="pool"?"0.12,0.07":kind==="waterfall"?"2.0,0.0":"1.0,0.0"})*clock*fx${i}.y*0.5;
   float n=patternNoise(p${kind==="waterfall"?"*vec2(1.2,5.0)":kind==="smoke"?"*0.7":"*2.0"});
   float q=${pattern}; float a=w*${opacity}*${kind==="smoke"||kind==="heat"?"q":"(0.6+0.4*q)"};
   outColor+=vec4(mix(${a},${b},q)*a,a);
  }}`;
 }).join("\n");
 const filterCode=active.map((z,i)=>{
  const fx=z.fx!,kind=fx.filter;if(kind==="none")return "";
  const tint=fx.filterStyle?`overlay${i}.xyz`:kind==="custom"?"vec3(1.0)":filterColors[kind];
  const opacity=fx.filterStyle?`overlay${i}.w`:"0.30";
  return `{float a=${weight(i,"filter")}*fx${i}.x*${opacity}; vec4 c=vec4(${tint}*a,a); outColor=c+outColor*(1.0-a);}`;
 }).join("\n");
 const atmosphereCode=active.map((z,i)=>z.fx!.atmosphere?atmosphereShader(z.fx!.atmosphere,i,"m"+i+active.slice(i+1).map((next,j)=>next.fx!.atmosphere?" * (1.0-m"+(i+j+1)+")":"").join("")):"").join("\n");
 const ev=visibleEvent?`{float a=eventMask(coord)*eventAlpha*${eventOpacity[visibleEvent.kind].toFixed(2)};${visibleEvent.kind==="lightning"?"":eventPatterns[visibleEvent.kind]??"a *= 0.35+0.65*patternNoise(coord/max(unit,1.0)-vec2(clock*0.35,clock*0.15));"} vec4 c=vec4(${eventColors[visibleEvent.kind]}*a,a);outColor=c+outColor*(1.0-a);}`:"";
 const shader=`uniform float time;
uniform float unit;
${declarations}
${visibleEvent?"uniform float eventAlpha;":""}
${MASK_HELPERS}
${masks}
${flows}
${featureCode}
${rocks.join("\n")}
${eventMask}
float hashFx(vec2 p){return fract(sin(dot(mod(p,1024.0),vec2(12.9898,78.233)))*43758.5453);}
float noiseFx(vec2 p){vec2 i=floor(p);vec2 v=fract(p);v=v*v*(3.0-2.0*v);return mix(mix(hashFx(i),hashFx(i+vec2(1.0,0.0)),v.x),mix(hashFx(i+vec2(0.0,1.0)),hashFx(i+vec2(1.0,1.0)),v.x),v.y);}
float patternNoise(vec2 p){return ${quality==="low"?"noiseFx(p)":"0.65*noiseFx(p)+0.35*noiseFx(p*2.4+vec2(7.0,3.0))"};}
${active.some(z=>realisticWater(z.fx!))?waterSurfaceShader(quality==="high"):""}
${aquaticMaterialShader(quality!=="low"&&active.some(z=>z.fx!.fluid==="water"),quality!=="low"&&active.some(z=>z.fx!.fluid==="pool"))}
${active.some(z=>specializedFall(z.fx!))?waterfallMaterialShader(fallOutlets.some(Boolean)):""}
${fallOutlets.join("\n")}
${active.some(z=>specializedOcean(z.fx!))?oceanMaterialShader():""}
${active.some(z=>specializedLava(z.fx!))?lavaMaterialShader():""}
${active.some(z=>specializedMagic(z.fx!))?magicMaterialShader():""}
${magicSources.join("\n")}
${quality!=="low"&&active.some(z=>z.fx!.fluid==="smoke")?smokeMaterialShader(quality==="high"):""}
half4 main(float2 coord){
 float clock=mod(time,1000.0);
 vec4 outColor=vec4(0.0);
 ${maskReads}
 ${fluidCode}
 ${filterCode}
 ${atmosphereCode}
 ${ev}
 return half4(clamp(outColor,0.0,1.0));
}`;
 return {shader,uniforms,hasEvent:!!visibleEvent};
}


// Reuse the complete immutable-by-convention plan during event fades.
// Only the event kind and effective mask affect generated code; event
// identity, timing, intensity and opacity are not shader inputs here.
// Cache null as well; the bounded LRU never retains an unbounded history.
export function createFxPlanCache(limit=8){
 const memo=boundedMemo<ReturnType<typeof fxPlan>>(limit);
 const get=(zones:ZoneScene,event:EnvironmentEvent|null,quality:WeatherQuality,reduced:boolean)=>{
  if(quality==="off"){memo.clear();return null;}
  const zone=event?.zoneId?zones.zones.find(z=>z.id===event.zoneId&&z.enabled):undefined;
  const visible=!reduced&&event&&(!event.zoneId||zone)?event:null;
  const key=JSON.stringify([quality,reduced,fxZoneKey(zones),visible?[visible.kind,zone?[zone.shape,zone.operations??[],zone.feather]:null]:null]);
  return memo(key,()=>fxPlan(zones,visible,quality,reduced));
 };
 return Object.assign(get,{clear:()=>memo.clear()});
}
