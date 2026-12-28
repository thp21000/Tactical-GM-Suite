import {nativeVisionEdges} from "./nativeBeamEdges.ts";
import {nativePlayerVisualOwned,NATIVE_PLAYER_OWNER} from "./nativePlayerOwnership.ts";
import {movingVisionTag} from "./nativeMovingLightVision.ts";
type VisualItem={id:string;type:string;layer:string;metadata:Record<string,unknown>;visible?:boolean;position?:{x:number;y:number};rotation?:number;scale?:{x:number;y:number};zIndex?:number;attachedTo?:string;points?:unknown;blocking?:boolean;doubleSided?:boolean;attenuationRadius?:number;sourceRadius?:number;falloff?:number;innerAngle?:number;outerAngle?:number;lightType?:string;disableAutoZIndex?:boolean;disableAttachmentBehavior?:string[];effectType?:string;sksl?:string;blendMode?:string;uniforms?:unknown};
// Track all checked properties, while suppressing ordinary host-driven
// attached movement and validated moving-beam updates. A modified beam
// whose geometry no longer matches its own signature still invalidates.
export function nativeVisualFingerprint(items:readonly VisualItem[]){
 return items.filter(i=>i.type==="WALL"||nativePlayerVisualOwned(i)).map(i=>{
  const raw=i.metadata[NATIVE_PLAYER_OWNER],beam=movingVisionTag(raw);
  let beamMismatch=false;
  if(beam){try{
   const a=JSON.parse(raw as string),p=a[5];
   beamMismatch=i.position?.x!==p?.x||i.position?.y!==p?.y||i.rotation!==(beam.part==="shaft"?beam.direction:0)||i.attenuationRadius!==a[6]||i.innerAngle!==nativeVisionEdges(a[7]).innerAngle||i.falloff!==nativeVisionEdges(a[7]).falloff||i.outerAngle!==a[7];
  }catch{beamMismatch=true;}}
  return [i.id,i.type,i.layer,beam?[beam.id,beam.key,beam.part]:i.metadata,i.visible,i.zIndex,i.attachedTo,i.attachedTo||beam?undefined:i.position,i.attachedTo||beam?undefined:i.rotation,i.type==="WALL"?i.scale:undefined,i.points,i.blocking,i.doubleSided,beam?undefined:i.attenuationRadius,i.sourceRadius,i.falloff,i.innerAngle,i.outerAngle,i.lightType,i.disableAutoZIndex,i.disableAttachmentBehavior?.slice().sort(),i.effectType,i.sksl,i.blendMode,i.uniforms,beamMismatch];
 }).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
}
