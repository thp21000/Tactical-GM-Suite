import {publicSpecialSenses} from "./specialSenseModel.ts";
import type {VisionSystem} from "./environmentModel.ts";
import type {VisionProfile} from "./visionProfileModel.ts";
import {effectiveVisionProfile,visualConditions,type VisionConditionRef,type NativeLightSignal} from "./visionConditionModel.ts";

// Deliberate allowlist. No coordinates, raw metadata, temporary sense links,
// other tokens or private condition instance identifiers in a player card.
export function playerVisionCard(id:string,name:string,profile:VisionProfile,authorized:readonly VisionConditionRef[],system:VisionSystem){
 const linked=profile.temporary?.conditionInstanceId;
 const allowedTemporary=!!linked&&authorized.some(c=>c.id===linked);
 const projected=effectiveVisionProfile({...profile,temporary:allowedTemporary?profile.temporary:undefined},authorized,system).effective;
 const base:VisionProfile={v:1,sense:projected.sense,range:projected.range,unit:projected.unit,blinded:profile.blinded};
 if(profile.enabled===false)base.enabled=false;
 if(profile.elevation)base.elevation=profile.elevation;
 if(profile.field)base.field={angle:profile.field.angle,offset:profile.field.offset,...(profile.field.limit?{limit:{value:profile.field.limit.value,unit:profile.field.limit.unit}}:{})};
 const senses=publicSpecialSenses(profile.specialSenses??[],authorized);if(senses.length)base.specialSenses=senses;
 const conditions=visualConditions(system,authorized).ids.map(conditionId=>({id:conditionId,conditionId}));
 return {id,name,profile:base,conditions};
}
export type PlayerVisionCard=ReturnType<typeof playerVisionCard>&{nativeSignal:NativeLightSignal};
export function playerVisionFocus(cards:readonly {id:string}[],preferred:string):string{
 return cards.some(c=>c.id===preferred)?preferred:cards.length===1?cards[0].id:"";
}
export function playerVisionMapFocus(cards:readonly {id:string}[],selection:readonly string[]|undefined):string{
 return selection?.length===1&&cards.some(c=>c.id===selection[0])?selection[0]:"";
}
export function summarizePlayerVision(cards:readonly PlayerVisionCard[],system:VisionSystem){
 let blind=0,dazzled=0,noKnownPenalty=0,localLightDetected=0,localLightUnknown=0;
 for(const c of cards){
  const state=visualConditions(system,c.conditions);
  if(c.profile.blinded||state.blinded)blind++;else if(state.dazzled)dazzled++;else noKnownPenalty++;
  if(c.nativeSignal==="detected")localLightDetected++;else if(c.nativeSignal==="unknown")localLightUnknown++;
 }
 return {total:cards.length,blind,dazzled,noKnownPenalty,localLightDetected,localLightUnknown};
}
