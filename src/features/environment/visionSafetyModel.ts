import {VISION_PREVIEW_OWNER} from "./visionPreviewModel.ts";
import {nativePilotOwned,NATIVE_PILOT_OWNER} from "./nativeVisionPilotModel.ts";
export const VISION_STOP_KEY="fr.quentin.tactical-gm-suite/environment/visionStop";
export type VisionLocalItem={id:string;type:string;metadata:Record<string,unknown>};
// Only our local SDK PATH and LIGHT items are eligible for removal. Never
// pass shared items to the cleanup routine or use an external provider tag.
export const visionPreviewOwned=(i:VisionLocalItem)=>i.type==="PATH"&&i.metadata[VISION_PREVIEW_OWNER]!==undefined;
export const visionLocalOwned=(i:VisionLocalItem)=>visionPreviewOwned(i)||nativePilotOwned(i);
export function visionLocalCounts(items:readonly VisionLocalItem[]|null){
 if(items===null)return null;
 return {preview:items.filter(visionPreviewOwned).length,pilot:items.filter(nativePilotOwned).length};
}
export function localVisionRequestMatches(raw:string|null,room:string,nonce?:string){
 try{const x=JSON.parse(raw??"null");return !!x&&typeof x.room==="string"&&x.room===room&&(nonce===undefined||x.nonce===nonce);}catch{return false;}
}
export const VISION_VALIDATION_CASES=["assignment","privacy","localOnly","conditions","wall","external","stop","lifecycle"] as const;
export type VisionValidationCase=typeof VISION_VALIDATION_CASES[number];
export type VisionValidationResult="pass"|"fail"|"untested";
export function validationTotals(results:Partial<Record<VisionValidationCase,VisionValidationResult>>){
 const pass=VISION_VALIDATION_CASES.filter(k=>results[k]==="pass").length;
 const fail=VISION_VALIDATION_CASES.filter(k=>results[k]==="fail").length;
 return {pass,fail,untested:VISION_VALIDATION_CASES.length-pass-fail,complete:pass===VISION_VALIDATION_CASES.length};
}
