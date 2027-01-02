import {decodeCompactLights,encodeCompactLights,isCompactLightRecord,sameLightWire} from "./lightSceneCodec.ts";
import {parseLightGroups,type LightGroup} from "./lightGroupModel.ts";
import {areaProjection,diskLightOrigin,validGlass,type GlassPalette} from "./lightAreaModel.ts";
import {movingProjection,defaultBeamMotion,parseBeamMotion,beamOffset,beamSpot,lightMotionSeconds,type BeamMotion,type MovingProjection} from "./lightBeamMotion.ts";
import {parseLightFxStack,type LightFx} from "./lightFxModel.ts";
import {validVisionElevation} from "./architectureElevationModel.ts";
import {emitterDistance,type ShapeEmitter} from "./lightCarrierGeometry.ts";
import {containsZone,type EnvironmentZone,type ZoneScene} from "./zoneModel.ts";
import type {LightLevel} from "./environmentModel.ts";
import {unitToPixels} from "../range/services/rangeUnits.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
export const LIGHT_SCENE_KEY="fr.quentin.tactical-gm-suite/environment/lights";
import {MAX_LIGHTS,LIGHT_BYTES} from "./lightLimits.ts";
export {MAX_LIGHTS,LIGHT_BYTES};
export const MAX_WALLS=2048,MAX_NEAR_WALLS=256,MAX_WALL_VERTICES=8192;
export const DENSE_LIGHT_WALLS=96;
// Lighting only: local culling keeps distant architecture out of each shader.
export const LIGHT_SCENE_WALLS=16384,LIGHT_SCENE_VERTICES=32768;
export type LightPoint={x:number;y:number};
export type LightAnchor={kind:"fixed";x:number;y:number;linkedTokenId?:string}|{kind:"token";itemId:string;dx?:number;dy?:number}|{kind:"shape";itemId:string};
export type LightUnit="grid"|"feet"|"meters";
export type {LightAnimation} from "./lightAnimationPresets.ts";
import {LIGHT_ANIMATIONS,type LightAnimation} from "./lightAnimationPresets.ts";
export const LIGHT_SWITCH_STYLES=["instant","flame","electric","warmup","magic","soft"] as const;
export type LightSwitchStyle=typeof LIGHT_SWITCH_STYLES[number];
export type LightProjection="wall"|"line"|"hearth"|"windowBeam"|MovingProjection;
export type LightSource={id:string;name:string;enabled:boolean;anchor:LightAnchor;unit:LightUnit;bright:number;outer:number;shape:"circle"|"cone";direction:number;coneAngle:number;color:string;intensity:number;animation:LightAnimation;walls:boolean;animationStrength?:number;animationSpeed?:number;shadowSoftness?:number;diffusion?:number;halo?:number;textureRetention?:number;switchStyle?:LightSwitchStyle;fx?:LightFx;fxExtra?:LightFx[];projection?:LightProjection;length?:number;beamMotion?:BeamMotion;glass?:GlassPalette;graphicPreset?:string;vision?:"gm"|"all"|"owner";zoneId?:string;day?:boolean;decorative?:true};
export type LightScene={v:1;lights:LightSource[];groups?:LightGroup[]};
export type LightCarrier={id:string;position:LightPoint;rotation:number;visible:boolean;emitter?:ShapeEmitter};
export type LightWall={a:LightPoint;b:LightPoint;oneSided:boolean;elevation?:number};
export type NativeWall={points:LightPoint[];position:LightPoint;scale:LightPoint;rotation:number;visible:boolean;doubleSided:boolean;zIndex?:number};
export type ResolvedLight=Omit<LightSource,"bright"|"outer"|"direction">&{position:LightPoint;bright:number;outer:number;direction:number;segments:LightWall[];wallUniformSlots?:number;hardWallOnly?:boolean;compactHardWalls?:boolean;clipZone?:EnvironmentZone;emitter?:ShapeEmitter;emitterRotation?:number;lineHalfLength?:number;areaRadius?:number;weatherAir?:LightPoint;motionFrozen?:boolean};
export type LightFrame={sources:ResolvedLight[];skipped:number;skippedRules?:number;wallLimited?:number};
export const emptyLights=():LightScene=>({v:1,lights:[]});
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const num=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const coord=(x:unknown):x is number=>num(x,-1000000,1000000);
const text=(x:unknown,max:number):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
const oneOf=<T extends string>(x:unknown,values:readonly T[]):x is T=>typeof x==="string"&&(values as readonly string[]).includes(x);
const tenth=(x:number)=>Math.round(x*10)/10;
const angle=(x:number)=>(x%360+360)%360;
export function parseLight(x:unknown):LightSource|null{
 if(!record(x)||!text(x.id,64)||!text(x.name,80)||typeof x.enabled!=="boolean"||!record(x.anchor)||!oneOf(x.unit,["grid","feet","meters"] as const)||!num(x.bright,0,500)||!num(x.outer,0.1,500)||x.bright>x.outer||!oneOf(x.shape,["circle","cone"] as const)||!num(x.direction,0,360)||!num(x.coneAngle,5,180)||typeof x.color!=="string"||!/^#[0-9a-f]{6}$/i.test(x.color)||!num(x.intensity,0,100)||!oneOf(x.animation,LIGHT_ANIMATIONS)||typeof x.walls!=="boolean")return null;
 if(x.shadowSoftness!==undefined&&!num(x.shadowSoftness,0,100)||x.diffusion!==undefined&&!num(x.diffusion,0,100))return null;
 if(x.switchStyle!==undefined&&!oneOf(x.switchStyle,LIGHT_SWITCH_STYLES))return null;
 if(x.halo!==undefined&&!num(x.halo,0,100)||x.textureRetention!==undefined&&!num(x.textureRetention,0,100))return null;
 if(x.projection!==undefined&&!oneOf(x.projection,["wall","line","rotatingBeam","searchBeam","hearth","windowBeam"] as const))return null;
 if(x.projection==="wall"&&(x.shape!=="cone"||x.coneAngle!==180))return null;
 if(x.projection==="line"&&(x.shape!=="circle"||x.anchor.kind==="shape"||!num(x.length,.1,500)))return null;
 if(areaProjection(x.projection)&&(x.anchor.kind==="shape"||!num(x.length,.1,500)||x.shape!==(x.projection==="hearth"?"circle":"cone")||x.projection==="windowBeam"&&x.coneAngle!==180))return null;
 if(x.projection==="wall"&&x.length!==undefined&&(x.anchor.kind==="shape"||!num(x.length,.1,500)))return null;
 if(x.projection!=="line"&&x.projection!=="wall"&&!areaProjection(x.projection)&&x.length!==undefined)return null;
 if(x.projection==="windowBeam"?!validGlass(x.glass):x.glass!==undefined)return null;
 const motion=movingProjection(x.projection)?parseBeamMotion(x.beamMotion,x.projection):undefined;
 if(movingProjection(x.projection)&&(x.shape!=="cone"||x.anchor.kind==="shape"||!motion)||!movingProjection(x.projection)&&x.beamMotion!==undefined)return null;
 if(x.graphicPreset!==undefined&&!text(x.graphicPreset,32))return null;
 if(x.vision!==undefined&&(!oneOf(x.vision,["gm","all","owner"] as const)||aVisionInvalid(x)))return null;
 const effects=parseLightFxStack(x.fx,x.fxExtra);if(!effects)return null;
 if(x.decorative!==undefined&&x.decorative!==true)return null;
 if(x.day!==undefined&&typeof x.day!=="boolean")return null;
 if(x.animationStrength!==undefined&&!num(x.animationStrength,0,100)||x.animationSpeed!==undefined&&!num(x.animationSpeed,.25,3)||x.zoneId!==undefined&&!text(x.zoneId,64))return null;
 const a=x.anchor;
 if(a.linkedTokenId!==undefined&&(a.kind!=="fixed"||!text(a.linkedTokenId,128))||(a.dx!==undefined||a.dy!==undefined)&&(a.kind!=="token"||!coord(a.dx)||!coord(a.dy)))return null;
 const anchor:LightAnchor|null=a.kind==="fixed"&&coord(a.x)&&coord(a.y)?{kind:"fixed",x:tenth(a.x),y:tenth(a.y),...(typeof a.linkedTokenId==="string"?{linkedTokenId:a.linkedTokenId}:{})}:a.kind==="token"&&text(a.itemId,128)?{kind:"token",itemId:a.itemId,...(typeof a.dx==="number"&&typeof a.dy==="number"&&(tenth(a.dx)!==0||tenth(a.dy)!==0)?{dx:tenth(a.dx),dy:tenth(a.dy)}:{})}:a.kind==="shape"&&text(a.itemId,128)?{kind:"shape",itemId:a.itemId}:null;
 if(!anchor)return null;
 return {id:x.id,name:x.name,enabled:x.enabled,anchor,unit:x.unit,bright:tenth(x.bright),outer:tenth(x.outer),shape:x.shape,direction:tenth(angle(x.direction)),coneAngle:tenth(x.coneAngle),color:x.color.toLowerCase(),intensity:tenth(x.intensity),animation:x.animation,walls:x.walls,...(typeof x.animationStrength==="number"?{animationStrength:tenth(x.animationStrength)}:{}),...(typeof x.animationSpeed==="number"?{animationSpeed:Math.round(x.animationSpeed*100)/100}:{}),...(typeof x.shadowSoftness==="number"?{shadowSoftness:tenth(x.shadowSoftness)}:{}),...(typeof x.diffusion==="number"?{diffusion:tenth(x.diffusion)}:{}),...(typeof x.halo==="number"?{halo:tenth(x.halo)}:{}),...(typeof x.textureRetention==="number"?{textureRetention:tenth(x.textureRetention)}:{}),...(oneOf(x.switchStyle,LIGHT_SWITCH_STYLES)?{switchStyle:x.switchStyle}:{}),...(effects.fx?{fx:effects.fx}:{}),...(effects.fxExtra?{fxExtra:effects.fxExtra}:{}),...(typeof x.graphicPreset==="string"?{graphicPreset:x.graphicPreset}:{}),...(x.vision==="gm"||x.vision==="all"||x.vision==="owner"?{vision:x.vision}:{}),...(x.projection==="wall"||x.projection==="line"||movingProjection(x.projection)||areaProjection(x.projection)?{projection:x.projection}:{}),...(motion?{beamMotion:motion}:{}),...((x.projection==="line"||x.projection==="wall"||areaProjection(x.projection))&&typeof x.length==="number"?{length:tenth(x.length)}:{}),...(validGlass(x.glass)?{glass:x.glass}:{}),...(typeof x.zoneId==="string"?{zoneId:x.zoneId}:{}),...(typeof x.day==="boolean"?{day:x.day}:{}),...(x.decorative===true?{decorative:true as const}:{})};
}
// Normalize runtime data without imposing the verbose wire size. Only
// callers that validate the chosen serialized format may write it.
export function normalizeLightScene(x:unknown):LightScene|null{
 if(!record(x)||x.v!==1||!Array.isArray(x.lights)||x.lights.length>MAX_LIGHTS)return null;
 const lights=x.lights.map(parseLight);
 if(lights.some(l=>!l)||new Set(lights.map(l=>l?.id)).size!==lights.length)return null;
 const groups=parseLightGroups(x.groups,new Set((lights as LightSource[]).map(l=>l.id)));if(!groups)return null;
 const state={v:1 as const,lights:lights as LightSource[],...(groups.length?{groups}:{})};
 return state;
}
/** Compatibility with standard and compact records written before 0.8.28. */
export function realLightScene(scene:LightScene):LightScene{
 return {...scene,lights:scene.lights.map(l=>{if(!l.decorative)return l;const {decorative:_,...real}=l;return real;})};
}
export function parseLightRecord(raw:unknown):LightScene|null{
 if(isCompactLightRecord(raw)){
  const state=normalizeLightScene(decodeCompactLights(raw));
  return state&&sameLightWire(raw,encodeCompactLights(state))?realLightScene(state):null;
 }
 const state=normalizeLightScene(raw);
 return state&&new TextEncoder().encode(JSON.stringify(state)).length<=LIGHT_BYTES?realLightScene(state):null;
}
export function parseLights(raw:unknown):LightScene{return parseLightRecord(raw)??emptyLights();}
export const LIGHT_PRESETS={
 torch:{bright:4,outer:8,color:"#ffad52",shape:"circle",animation:"flicker",coneAngle:60},
 lantern:{bright:6,outer:12,color:"#ffdb94",shape:"circle",animation:"steady",coneAngle:60},
 campfire:{bright:4,outer:8,color:"#ff8844",shape:"circle",animation:"campfireFlicker",coneAngle:60},
 magic:{bright:4,outer:8,color:"#a6ccff",shape:"circle",animation:"magicWave",coneAngle:60},
 beam:{bright:6,outer:12,color:"#f3f5ff",shape:"cone",animation:"steady",coneAngle:60},
 candle:{bright:1,outer:2,color:"#ffc27a",shape:"circle",animation:"candleFlicker",coneAngle:60},
 hooded:{bright:12,outer:24,color:"#ffd59a",shape:"cone",animation:"steady",coneAngle:53},
 spotlight:{bright:18,outer:30,color:"#fff4dc",shape:"cone",animation:"steady",coneAngle:30},
 window:{bright:.5,outer:3,color:"#ffcf8a",shape:"circle",animation:"steady",coneAngle:60},
 glow:{bright:.5,outer:2,color:"#b48cff",shape:"circle",animation:"bioluminescence",coneAngle:60},
 embers:{bright:.5,outer:2,color:"#ff6a2a",shape:"circle",animation:"embersGlow",coneAngle:60},
 flashlight:{bright:8,outer:18,color:"#e5efff",shape:"cone",animation:"steady",coneAngle:38},
 streetLamp:{bright:5,outer:10,color:"#ffe1aa",shape:"circle",animation:"steady",coneAngle:60},
 neon:{bright:1.5,outer:5,color:"#ec65ff",shape:"circle",animation:"unstableNeon",coneAngle:60},
 emergency:{bright:3,outer:7,color:"#ff5145",shape:"circle",animation:"emergencyPulse",coneAngle:60},
 reactor:{bright:5,outer:12,color:"#70eaff",shape:"circle",animation:"reactorPulse",coneAngle:60}
} as const;
export type LightPreset=keyof typeof LIGHT_PRESETS;
// Artistic values, not photometric measurements. Rule presets override ranges separately.
export const LIGHT_VISUAL_PRESETS:Record<LightPreset,Pick<LightSource,"intensity"|"animationStrength"|"animationSpeed"|"day"|"shadowSoftness"|"diffusion">>={
  "torch": {
    "intensity": 95,
    "animationStrength": 85,
    "animationSpeed": 1.15,
    "day": false,
    "shadowSoftness": 55,
    "diffusion": 55
  },
  "lantern": {
    "intensity": 90,
    "animationStrength": 0,
    "animationSpeed": 1,
    "day": false,
    "shadowSoftness": 45,
    "diffusion": 65
  },
  "campfire": {
    "intensity": 100,
    "animationStrength": 90,
    "animationSpeed": 1.1,
    "day": true,
    "shadowSoftness": 80,
    "diffusion": 70
  },
  "magic": {
    "intensity": 95,
    "animationStrength": 85,
    "animationSpeed": 0.8,
    "day": true,
    "shadowSoftness": 65,
    "diffusion": 65
  },
  "beam": {
    "intensity": 100,
    "animationStrength": 0,
    "animationSpeed": 1,
    "day": true,
    "shadowSoftness": 15,
    "diffusion": 35
  },
  "candle": {
    "intensity": 78,
    "animationStrength": 80,
    "animationSpeed": 1,
    "day": false,
    "shadowSoftness": 65,
    "diffusion": 40
  },
  "hooded": {
    "intensity": 94,
    "animationStrength": 0,
    "animationSpeed": 1,
    "day": false,
    "shadowSoftness": 25,
    "diffusion": 55
  },
  "spotlight": {
    "intensity": 100,
    "animationStrength": 0,
    "animationSpeed": 1,
    "day": true,
    "shadowSoftness": 20,
    "diffusion": 45
  },
  "window": {
    "intensity": 85,
    "animationStrength": 0,
    "animationSpeed": 1,
    "day": true,
    "shadowSoftness": 70,
    "diffusion": 75
  },
  "glow": {
    "intensity": 90,
    "animationStrength": 85,
    "animationSpeed": 0.65,
    "day": true,
    "shadowSoftness": 75,
    "diffusion": 65
  },
  "embers": {
    "intensity": 75,
    "animationStrength": 80,
    "animationSpeed": 0.55,
    "day": false,
    "shadowSoftness": 70,
    "diffusion": 35
  },
  "flashlight": {
    "intensity": 100,
    "animationStrength": 0,
    "animationSpeed": 1,
    "day": true,
    "shadowSoftness": 15,
    "diffusion": 40
  },
  "streetLamp": {
    "intensity": 90,
    "animationStrength": 0,
    "animationSpeed": 1,
    "day": true,
    "shadowSoftness": 55,
    "diffusion": 70
  },
  "neon": {
    "intensity": 90,
    "animationStrength": 85,
    "animationSpeed": 0.9,
    "day": true,
    "shadowSoftness": 60,
    "diffusion": 55
  },
  "emergency": {
    "intensity": 90,
    "animationStrength": 95,
    "animationSpeed": 0.8,
    "day": true,
    "shadowSoftness": 35,
    "diffusion": 55
  },
  "reactor": {
    "intensity": 98,
    "animationStrength": 90,
    "animationSpeed": 0.75,
    "day": true,
    "shadowSoftness": 65,
    "diffusion": 70
  }
};
export function applyLightPreset(source:LightSource,preset:LightPreset):LightSource{const next={...source,...LIGHT_PRESETS[preset],...LIGHT_VISUAL_PRESETS[preset],unit:"grid" as const};delete next.projection;delete next.length;delete next.beamMotion;delete next.glass;delete next.graphicPreset;delete next.vision;delete next.decorative;return next;}
export function newLight(id:string,name:string,anchor:LightAnchor):LightSource{
 return {id,name,anchor,enabled:true,unit:"grid",...LIGHT_PRESETS.torch,direction:0,...LIGHT_VISUAL_PRESETS.torch,walls:true};
}
export function appendLight(state:LightScene,source:LightSource):LightScene|null{
 const parsed=parseLight(source);if(!parsed||state.lights.length>=MAX_LIGHTS||state.lights.some(l=>l.id===parsed.id))return null;
 return {...state,lights:[...state.lights,parsed]};
}
const cross=(a:LightPoint,b:LightPoint)=>a.x*b.y-a.y*b.x;
const sub=(a:LightPoint,b:LightPoint)=>({x:a.x-b.x,y:a.y-b.y});
const dot=(a:LightPoint,b:LightPoint)=>a.x*b.x+a.y*b.y;
export function sharedWallSegments(walls:NativeWall[],expandedLighting=false):LightWall[]|null{
 const result:LightWall[]=[];let vertices=0;
 for(const w of walls){
  if(!w.visible)continue;
  if(!Array.isArray(w.points)||w.points.length>(expandedLighting?LIGHT_SCENE_VERTICES:MAX_WALL_VERTICES)-vertices)return null;
  vertices+=w.points.length;
  if(!Array.isArray(w.points)||!w.points.every(p=>p&&coord(p.x)&&coord(p.y))||!coord(w.position.x)||!coord(w.position.y)||!num(w.rotation,-1e6,1e6)||!num(w.scale.x,-1000,1000)||!num(w.scale.y,-1000,1000))return null;
  const r=w.rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  const pts=w.points.map(p=>({x:tenth(w.position.x+p.x*w.scale.x*c-p.y*w.scale.y*s),y:tenth(w.position.y+p.x*w.scale.x*s+p.y*w.scale.y*c)}));
  if(pts.some(p=>!coord(p.x)||!coord(p.y)))return null;
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i];if(a.x===b.x&&a.y===b.y)continue;
   result.push({a,b,oneSided:!w.doubleSided,...(validVisionElevation(w.zIndex)?{elevation:w.zIndex}:{})});
   if(result.length>(expandedLighting?LIGHT_SCENE_WALLS:MAX_WALLS))return null;
  }
 }
 return result;
}
function distanceToWall(p:LightPoint,w:LightWall){
 const d=sub(w.b,w.a),n=dot(d,d);
 const t=n?Math.max(0,Math.min(1,dot(sub(p,w.a),d)/n)):0;
 return Math.hypot(p.x-w.a.x-d.x*t,p.y-w.a.y-d.y*t);
}
export function rayWallFraction(source:LightPoint,target:LightPoint,w:LightWall):number|null{
 const r=sub(target,source),s=sub(w.b,w.a),q=sub(w.a,source);
 if(w.oneSided&&cross(s,sub(source,w.a))<=0)return null;
 const d=cross(r,s);
 if(Math.abs(d)<.00001)return null;
 const t=cross(q,s)/d,u=cross(q,r)/d;
 return t>.00001&&t<=1&&u>=0&&u<=1?t:null;
}
export function rayBlocked(source:LightPoint,target:LightPoint,w:LightWall){
 return rayWallFraction(source,target,w)!==null;
}
// Cheap axis-aligned rejection before the exact distance calculation. Reject only clearly distant
// segments; near the boundary the exact existing distance test decides.
export function nearbyLightWalls(p:LightPoint,radius:number,walls:readonly LightWall[],limit=MAX_NEAR_WALLS){
 const segments:LightWall[]=[];
 const margin=1e-6*Math.max(1,radius,Math.abs(p.x),Math.abs(p.y));
 const reach=radius+margin;
 for(const w of walls){
  if(Math.min(w.a.x,w.b.x)>p.x+reach||Math.max(w.a.x,w.b.x)<p.x-reach||Math.min(w.a.y,w.b.y)>p.y+reach||Math.max(w.a.y,w.b.y)<p.y-reach)continue;
  if(distanceToWall(p,w)<=radius){segments.push(w);if(segments.length>limit)break;}
 }
 return segments;
}
// Follow offsets are world-space translations; carrier rotation still turns
// the beam. A distant link is an association, not a transform dependency.
export function lightAnchorPosition(anchor:LightAnchor,carrier?:{position:LightPoint;visible?:boolean}):LightPoint|undefined{
 if(anchor.kind==="fixed")return {x:anchor.x,y:anchor.y};
 if(!carrier||carrier.visible===false)return undefined;
 return {x:carrier.position.x+(anchor.kind==="token"?anchor.dx??0:0),y:carrier.position.y+(anchor.kind==="token"?anchor.dy??0:0)};
}
export function linkedLightToken(anchor:LightAnchor){return anchor.kind==="token"?anchor.itemId:anchor.kind==="fixed"?anchor.linkedTokenId:undefined;}
// A conservative tile halo avoids regenerating shader source on every
// tiny motion. Extra walls cannot remove a real blocker; if the full halo
// would exceed the existing budget, use the exact original selection.
export function stableVisualWalls(p:LightPoint,radius:number,walls:readonly LightWall[],dpi:number|undefined){
 const exact=nearbyLightWalls(p,radius,walls);
 if(typeof dpi!=="number"||!Number.isFinite(dpi)||dpi<=0||exact.length>DENSE_LIGHT_WALLS)return exact;
 const tile=Math.max(32,Math.min(256,dpi*1.5));
 const center={x:(Math.floor(p.x/tile)+.5)*tile,y:(Math.floor(p.y/tile)+.5)*tile};
 const broad=nearbyLightWalls(center,radius+Math.SQRT2*tile/2,walls,DENSE_LIGHT_WALLS);
 return broad.length<=DENSE_LIGHT_WALLS&&broad.length<=exact.length+12?broad:exact;
}
export function resolveLights(state:LightScene,carriers:LightCarrier[],grid:RangeGridInfo,walls:LightWall[]|null,zones?:ZoneScene,stableVisual=false):LightFrame{
 const byId=new Map(carriers.map(c=>[c.id,c]));
 const sources:ResolvedLight[]=[];let skipped=0,skippedRules=0,wallLimited=0;
 for(const l of state.lights){
  if(!l.enabled||l.intensity===0)continue;
  const skip=()=>{skipped++;skippedRules++;};
  const clipZone=l.zoneId?zones?.zones.find(z=>z.id===l.zoneId&&z.enabled):undefined;
  if(l.zoneId&&!clipZone){skip();continue;}
  const carrier=l.anchor.kind!=="fixed"?byId.get(l.anchor.itemId):undefined;
  const emitter=l.anchor.kind==="shape"?carrier?.emitter:undefined;
  if(l.anchor.kind==="token"&&carrier?.emitter){skip();continue;}
  if(l.anchor.kind==="shape"&&!emitter){skip();continue;}
  const p=lightAnchorPosition(l.anchor,carrier);
  const bright=unitToPixels(l.bright,l.unit,grid),outer=unitToPixels(l.outer,l.unit,grid);
  if(!p||!coord(p.x)||!coord(p.y)||bright===undefined||outer===undefined||!num(bright,0,1000000)||!num(outer,.01,1000000)||carrier&&!num(carrier.rotation,-1e6,1e6) ){skip();continue;}
  if(l.walls&&walls===null){wallLimited++;skip();continue;}
  const extended=l.projection==="line"||areaProjection(l.projection)||l.projection==="wall"&&l.length!==undefined,extent=extended?unitToPixels(l.length??0,l.unit,grid):undefined;
  if(extended&&(extent===undefined||!num(extent,.01,1000000))){skip();continue;}
  const half=extent===undefined?undefined:extent/2;
  const reach=outer+(emitter?.radius??0)+(half??0);
  const segments=l.walls?(stableVisual?stableVisualWalls(p,reach,walls??[],grid.dpi):nearbyLightWalls(p,reach,walls??[])):[];
  if(segments.length>MAX_NEAR_WALLS){wallLimited++;skip();continue;}
  sources.push({...l,position:p,bright,outer,direction:angle(l.direction+(carrier?.rotation??0)),segments,...(half===undefined?{}:l.projection==="hearth"?{areaRadius:half}:{lineHalfLength:half}),...(clipZone?{clipZone}:{}),...(emitter?{emitter,emitterRotation:carrier!.rotation}:{})});
 }
 return {sources,skipped,...(skippedRules!==skipped?{skippedRules}:{}),...(wallLimited?{wallLimited}:{})};
}
// Rule illumination is independent of permission to reveal fog from a light.
// Use the actual emitter footprint and current beam direction; wall crossings
// from the central source remain a conservative constraint for area emitters.
export function artificialLightAt(sources:ResolvedLight[],point:LightPoint,motion={seconds:lightMotionSeconds(Date.now()),frozen:false}):LightLevel{
 let light:LightLevel="dark";
 for(const l of sources){
  if(!l.enabled||l.intensity<=0||l.clipZone&&!containsZone(l.clipZone,point))continue;
  const direction=l.direction+(l.beamMotion?beamOffset(l.beamMotion,motion.seconds,motion.frozen||!!l.motionFrozen):0);
  const aperture=l.projection==="windowBeam"||l.projection==="wall";
  const origin=l.areaRadius!==undefined?diskLightOrigin(l.position,l.areaRadius,point):l.lineHalfLength!==undefined?lineLightOrigin(l.position,direction+(aperture?90:0),l.lineHalfLength,point):l.position;
  const d=sub(point,origin),centerDistance=Math.hypot(d.x,d.y),distance=l.emitter?emitterDistance(l.emitter,sub(point,l.position),l.emitterRotation??0):centerDistance;
  const rad=direction*Math.PI/180,axis={x:Math.sin(rad),y:-Math.cos(rad)};
  if(l.segments.some(w=>rayBlocked(l.position,point,w)||rayBlocked(origin,point,w)))continue;
  let inCone=l.shape==="circle"||centerDistance<=.00001||dot(d,axis)/centerDistance>=Math.cos(l.coneAngle*Math.PI/360);
  if(l.projection==="searchBeam"&&l.beamMotion){
   const spot=beamSpot(l.outer,l.beamMotion),center={x:l.position.x+axis.x*spot.distance,y:l.position.y+axis.y*spot.distance};
   if(Math.hypot(point.x-center.x,point.y-center.y)<=spot.radius){if(l.bright>0)return "bright";light="dim";continue;}
   if(distance>spot.distance+spot.radius)inCone=false;
  }
  if(!inCone||distance>l.outer)continue;
  if(l.bright>0&&distance<=l.bright)return "bright";
  light="dim";
 }
 return light;
}
export function orphanLightIds(state:LightScene,existingIds:ReadonlySet<string>){return state.lights.flatMap(l=>l.anchor.kind!=="fixed"&&!existingIds.has(l.anchor.itemId)?[l.id]:[]);}
export function combineLight(ambient:LightLevel,artificial:LightLevel):LightLevel{
 return ambient==="bright"||artificial==="bright"?"bright":ambient==="dim"||artificial==="dim"?"dim":"dark";
}

// Existing circular/conical emitters retain their settings. A linear light
// cannot be represented faithfully by a native point fog light.
export function setLightProjection(l:LightSource,kind:"circle"|"cone"|LightProjection):LightSource{
 const next={...l};delete next.projection;delete next.length;delete next.beamMotion;delete next.glass;delete next.graphicPreset;delete next.vision;delete next.decorative;
 if(areaProjection(kind)&&l.anchor.kind!=="shape")return {...next,projection:kind,shape:kind==="hearth"?"circle":"cone",coneAngle:kind==="windowBeam"?180:l.coneAngle,length:l.projection===kind&&l.length?l.length:Math.max(.1,Math.min(500,Math.round(l.outer*(kind==="hearth"?.25:.5)*10)/10)),animation:l.projection===kind?l.animation:kind==="hearth"?"campfireFlicker":"steady",...(kind==="windowBeam"?{glass:l.glass??"clear",day:true,color:l.projection===kind?l.color:"#ffffff"}:{})};
 if(kind==="line"&&l.anchor.kind!=="shape")return {...next,shape:"circle",projection:"line",length:l.length??Math.max(.1,Math.min(500,l.outer))};
 if(movingProjection(kind)&&l.anchor.kind!=="shape")return {...next,shape:"cone",projection:kind,coneAngle:l.projection===kind?l.coneAngle:kind==="rotatingBeam"?25:18,beamMotion:l.projection===kind&&l.beamMotion?l.beamMotion:defaultBeamMotion(kind),animation:l.projection===kind?l.animation:"steady"};
 if(kind==="wall")return {...next,shape:"cone",coneAngle:180,projection:"wall",...(l.projection==="wall"&&l.length!==undefined?{length:l.length}:{})};
 return {...next,shape:kind==="cone"?"cone":"circle"};
}
export function lineLightOrigin(center:LightPoint,direction:number,halfLength:number,p:LightPoint):LightPoint{
 const angle=direction*Math.PI/180,axis={x:Math.sin(angle),y:-Math.cos(angle)};
 const t=Math.max(-halfLength,Math.min(halfLength,(p.x-center.x)*axis.x+(p.y-center.y)*axis.y));
 return {x:center.x+axis.x*t,y:center.y+axis.y*t};
}

export function extendedLightVision(l:{projection?:unknown;length?:unknown}){
 return l.projection==="line"||areaProjection(l.projection)||l.projection==="wall"&&l.length!==undefined;
}
export function requiresVisualProjection(l:{projection?:unknown;length?:unknown}){return extendedLightVision(l)||movingProjection(l.projection);}
// Hearth emission has a conservative central point-light rules approximation.
// Keep the full extended graphical field and explicit direct-vision scope.
export function requiresDecorativeLight(_l:{projection?:unknown;length?:unknown}){return false;}

function aVisionInvalid(x:Record<string,unknown>){
 if(!record(x.anchor)||x.walls!==true||x.zoneId!==undefined||x.vision==="owner"&&x.anchor.kind!=="token"&&!(x.anchor.kind==="fixed"&&text(x.anchor.linkedTokenId,128)))return true;
 if(movingProjection(x.projection))return x.anchor.kind==="shape"||!parseBeamMotion(x.beamMotion,x.projection);
 if(extendedLightVision(x))return x.anchor.kind==="shape"||!num(x.length,.1,500);
 return (x.anchor.kind!=="fixed"&&x.anchor.kind!=="token")||x.length!==undefined||x.projection!==undefined&&x.projection!=="wall";
}
export function lightVisionEligible(l:LightSource){return !aVisionInvalid(l);}
