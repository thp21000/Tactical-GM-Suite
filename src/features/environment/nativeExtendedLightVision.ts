import {extendedLightVision,resolveLights,type LightSource,type LightWall,type LightPoint} from "./lightModel.ts";
import {validDpi} from "../range/services/rangeUnits.ts";
import {nativeVisionEdges,NATIVE_VISION_RANGE_MAX,safeSearchSpotRadius} from "./nativeBeamEdges.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes.ts";
// Each native source sits on a real emitting point. The native walls
// clip its rays individually, instead of cutting the entire radius to the
// nearest obstacle. A remote sample may not jump across a blocking wall.
// This remains a sampled union of real emitter geometry, not an exact mask.
export function planExtendedLightVision(source:LightSource,grid:RangeGridInfo,walls:readonly LightWall[]|null,budget:number,weatherCap=Infinity):NativePlayerPlan[]{
 if(!extendedLightVision(source)||source.anchor.kind!=="fixed"||source.projection!=="hearth"&&source.decorative!==true||!source.walls||source.zoneId||!source.enabled||source.intensity<=0||!validDpi(grid.dpi)||!Number.isInteger(budget)||budget<=0||!walls||!(weatherCap>0))return [];
 if(walls.some(w=>![w.a.x,w.a.y,w.b.x,w.b.y].every(Number.isFinite)))return [];
 // Use the visual renderer's own source validation and wall-complexity cap.
 const l=resolveLights({v:1,lights:[source]},[],grid,[...walls]).sources[0];
 if(!l)return [];
 const center=l.position,extent=l.areaRadius??l.lineHalfLength;
 if(extent===undefined||!Number.isFinite(extent)||extent<=0)return [];
 const rad=l.direction*Math.PI/180,forward={x:Math.sin(rad),y:-Math.cos(rad)};
 const aperture=l.projection==="windowBeam"||l.projection==="wall";
 const axis=aperture?{x:-forward.y,y:forward.x}:forward;
 const dot=(p:LightPoint)=>(p.x-center.x)*forward.x+(p.y-center.y)*forward.y;
 // For apertures only, walls entirely behind the emitting plane cannot
 // intersect a forward ray. Require strictly behind, or exactly collinear;
 // uncertain near-plane geometry remains a blocker.
 const relevant=walls.filter(w=>!aperture||dot(w.a)>0||dot(w.b)>0);
 // Refuse ambiguous origins on blocking geometry, but do not use wall
 // distance as the radius of every emitter.
 const offsets=l.areaRadius!==undefined?[{x:0,y:0},{x:extent,y:0},{x:-extent,y:0},{x:0,y:extent},{x:0,y:-extent}]:[{x:0,y:0},{x:axis.x*extent,y:axis.y*extent},{x:-axis.x*extent,y:-axis.y*extent}];
 // Add bounded intermediate emitters for long tubes/apertures and diagonal
 // samples on disks. Every offset is still inside the real emitting shape.
 // Preserve center/end samples first when the scene budget is tight.
 const range=Math.min(l.outer,NATIVE_VISION_RANGE_MAX,weatherCap);
 if(l.areaRadius!==undefined){
  const d=extent/Math.SQRT2;
  for(const [x,y] of [[d,d],[d,-d],[-d,d],[-d,-d]])offsets.push({x,y});
 }else if(extent>range){
  const steps=Math.min(4,Math.ceil(extent/range));
  for(let i=1;i<steps;i++){
   const d=extent*i/steps;offsets.push({x:axis.x*d,y:axis.y*d},{x:-axis.x*d,y:-axis.y*d});
  }
 }
 const plans:NativePlayerPlan[]=[];
 for(let i=0;i<offsets.length&&plans.length<budget;i++){
  const o=offsets[i],position={x:center.x+o.x,y:center.y+o.y};
  if(safeSearchSpotRadius(center,position,.25,relevant)<=0)continue;
  const radius=range;
  if(!Number.isFinite(radius)||radius<.1)continue;
  const angle=aperture?180:360,rotation=aperture?l.direction:0;
  plans.push({tokenId:"light:"+l.id+":area:"+i,position,rotation,radius,angle,...nativeVisionEdges(angle),zIndex:0,lightType:"PRIMARY",render:"color",fixed:true,signature:JSON.stringify(["extended-light-vision",l.id,i,position,rotation,angle,radius])});
 }
 return plans;
}
