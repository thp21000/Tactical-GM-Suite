import {movingProjection,beamOffset,beamSpot} from "./lightBeamMotion.ts";
import {resolveLights,type LightSource,type LightWall,type ResolvedLight} from "./lightModel.ts";
import {validDpi} from "../range/services/rangeUnits.ts";
import {nativeVisionEdges,safeSearchSpotRadius,NATIVE_VISION_RANGE_MAX} from "./nativeBeamEdges.ts";
import {nativePlayerOwned,NATIVE_PLAYER_OWNER} from "./nativePlayerOwnership.ts";
import type {NativePlayerItem,NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes.ts";
export const MOVING_VISION_INTERVAL=200,MAX_MOVING_VISION_LIGHTS=2;
const wrap=(n:number)=>((n%360)+360)%360;
export function movingVisionClock(now:number){return Math.floor((now-1767225600000)/MOVING_VISION_INTERVAL)*MOVING_VISION_INTERVAL/1000;}
export function movingVisionKey(l:LightSource){
 return JSON.stringify([l.id,l.anchor,l.projection,l.direction,l.coneAngle,l.beamMotion,l.vision,l.unit,l.outer,l.animation,l.animationStrength,l.intensity,l.walls,l.zoneId??null,"soft-v3"]);
}
type BeamTag={id:string;key:string;part:"shaft"|"spot";direction:number};
export function movingVisionTag(raw:unknown):BeamTag|null{
 if(typeof raw!=="string"||raw.length>4096)return null;
 try{const a=JSON.parse(raw);if(!Array.isArray(a)||a.length!==8||a[0]!=="moving-light-vision"||typeof a[1]!=="string"||typeof a[2]!=="string"||(a[3]!=="shaft"&&a[3]!=="spot")||typeof a[4]!=="number"||!Number.isFinite(a[4]))return null;return {id:a[1],key:a[2],part:a[3],direction:a[4]};}catch{return null;}
}
export function planMovingLightVision(l:LightSource,grid:RangeGridInfo,walls:readonly LightWall[]|null,budget:number,seconds:number,frozen:boolean,weatherCap=Infinity):NativePlayerPlan[]{
 if(!movingProjection(l.projection)||!l.beamMotion||l.anchor.kind!=="fixed"||!l.vision||l.vision==="owner"||!l.enabled||l.intensity<=0||!l.decorative||!l.walls||l.zoneId||!validDpi(grid.dpi)||!Number.isInteger(budget)||budget<=0||!walls||!Number.isFinite(seconds)||!(weatherCap>0))return [];
 if(walls.some(w=>![w.a.x,w.a.y,w.b.x,w.b.y].every(Number.isFinite)))return [];
 const source=resolveLights({v:1,lights:[l]},[],grid,[...walls]).sources[0];if(!source)return [];
 const direction=wrap(Math.round(wrap(l.direction+beamOffset(l.beamMotion,seconds,frozen))*10)/10);
 const steady=frozen||l.animation==="steady"||l.animationStrength===0;
 // The animation field has a minimum radius factor of 0.5; its
 // visual fluctuation cannot make the conservative shaft exceed that range.
 const outer=source.outer*(steady?1:1-.5*(l.animationStrength??100)/100);
 // Direct moving vision is explicitly authorized, unlike ordinary emitters.
 const cap=Math.min(NATIVE_VISION_RANGE_MAX,weatherCap),key=movingVisionKey(l);
 const spot=beamSpot(outer,l.beamMotion);
 const radius=Math.min(cap,l.projection==="searchBeam"?spot.distance+spot.radius:outer);
 const angle=l.coneAngle;
 if(radius<.1||angle<1)return [];
 const make=(part:"shaft"|"spot",position:{x:number;y:number},r:number,a:number,rotation:number):NativePlayerPlan=>({tokenId:"light:"+l.id+":"+part,position,rotation,radius:r,angle:a,...nativeVisionEdges(a),zIndex:0,lightType:"PRIMARY",render:"color",fixed:true,signature:JSON.stringify(["moving-light-vision",l.id,key,part,direction,position,r,a])});
 const out=[make("shaft",source.position,radius,angle,direction)];
 // The spot must be reachable from the original source. Limit its disk
 // to the same range/weather cap and a wall-free path, not a whole
 // wall-free circle around the emitter (which excluded distant spots
 // even when a nearby wall was entirely beside or behind the beam).
 if(l.projection==="searchBeam"&&budget>1&&steady&&spot.distance<cap){
  const a=direction*Math.PI/180,center={x:source.position.x+Math.sin(a)*spot.distance,y:source.position.y-Math.cos(a)*spot.distance};
  const r=safeSearchSpotRadius(source.position,center,Math.min(spot.radius,cap-spot.distance),walls);
  if(r>=.1)out.push(make("spot",center,r,360,0));
 }
 return out;
}
export function reusableMovingBeam(i:NativePlayerItem,p:NativePlayerPlan){
 const a=movingVisionTag(i.metadata[NATIVE_PLAYER_OWNER]),b=movingVisionTag(p.signature);
 return !!a&&!!b&&a.id===b.id&&a.key===b.key&&a.part===b.part&&p.fixed===true&&p.lightType==="PRIMARY"&&nativePlayerOwned(i)&&i.layer==="FOG"&&i.attachedTo===undefined&&i.visible===true&&i.lightType==="PRIMARY"&&i.zIndex===p.zIndex&&i.disableAutoZIndex===true&&i.sourceRadius===0&&i.falloff===(p.falloff??0)&&i.innerAngle===(p.innerAngle??p.angle)&&i.outerAngle===p.angle&&!!i.position&&[i.position.x,i.position.y,i.rotation,i.attenuationRadius].every(Number.isFinite);
}
type BeamItem={type:string;metadata:Record<string,unknown>;visible?:boolean;rotation?:number;position?:{x:number;y:number};lightType?:string;attachedTo?:string};
export function movingBeamVisualKey(items:readonly BeamItem[]){
 return JSON.stringify(items.flatMap(i=>{const t=movingVisionTag(i.metadata[NATIVE_PLAYER_OWNER]);return nativePlayerOwned(i)&&t?.part==="shaft"?[[t,i.rotation,i.position,i.visible]]:[];}));
}
// The authorized viewer's rendered beam follows the observed native shaft
// rather than an unrelated GPU clock. Other viewers retain visual motion.
export function syncMovingBeamVisual(l:ResolvedLight,saved:LightSource|undefined,items:readonly BeamItem[]):ResolvedLight{
 if(!saved||!l.vision||!movingProjection(l.projection)||saved.anchor.kind!=="fixed"||l.anchor.kind!=="fixed"||l.id!==saved.id)return l;
 const key=movingVisionKey(saved);
 for(const i of items){
  const t=movingVisionTag(i.metadata[NATIVE_PLAYER_OWNER]);
  if(nativePlayerOwned(i)&&t?.part==="shaft"&&t.id===l.id&&t.key===key&&i.visible===true&&i.lightType==="PRIMARY"&&i.attachedTo===undefined&&i.rotation===t.direction&&i.position?.x===l.position.x&&i.position?.y===l.position.y)return {...l,direction:t.direction,motionFrozen:true};
 }
 return l;
}
