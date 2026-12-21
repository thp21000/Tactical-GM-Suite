import type {VisionDiagnosis} from "./visionProfileModel.ts";
import type {VisionSystem} from "./environmentModel.ts";
import type {VisionConditionRef} from "./visionConditionModel.ts";
import type {SpecialSenseAssessment} from "./specialSenseModel.ts";
export const DETECTION_STATES=["observed","hidden","undetected","unnoticed"] as const;
export type DetectionState=typeof DETECTION_STATES[number];
export type DetectionRecord={observerId:string;targetId:string;state:DetectionState};
export const MAX_DETECTION_RECORDS=128;
export type DetectionPotential="observed"|"hidden"|"undetected"|"unknown";
export type DetectionAssessment={potential:DetectionPotential;visual:boolean;senses:SpecialSenseAssessment[];needsRuling:boolean;relative:boolean;targetHidden:boolean};
const relativeIds=new Set(["hidden","undetected","unnoticed","invisible","concealed"]);
// A potential is an upper bound on a possible successful perception, not an
// adjudication of Stealth or proof that a player actually sees the token.
export function assessCreatureDetection(input:{system:VisionSystem;diagnosis:VisionDiagnosis;targetConditions?:readonly VisionConditionRef[];targetVisible:boolean;targetHidden?:boolean}):DetectionAssessment{
 const {diagnosis:d}=input;
 const relative=(input.targetConditions??[]).some(c=>relativeIds.has(c.conditionId));
 const targetHidden=!input.targetVisible||input.targetHidden===true;
 const senses=(d.specialSenses??[]).filter(s=>s.status==="inRange");
 const visual=!targetHidden&&!!d.result&&d.result.visibility!=="blocked";
 // Nonvisual special senses are candidates only. A visual special sense in
 // range does not by itself establish sight through darkness/illusions.
 const nonvisual=senses.filter(s=>!["seeInvisible","truesight"].includes(s.kind));
 let potential:DetectionPotential="unknown";
 if(!targetHidden){
  if(visual||nonvisual.some(s=>s.precision==="precise"&&!(input.system==="DND5E"&&s.kind==="tremorsense")))potential="observed";
  else if(nonvisual.some(s=>s.precision==="imprecise"||input.system==="DND5E"&&s.kind==="tremorsense"))potential="hidden";
  else if(nonvisual.some(s=>s.precision==="vague"))potential="undetected";
 }
 return {potential,visual,senses,relative,targetHidden,needsRuling:true};
}
export function readDetection(records:readonly DetectionRecord[],observerId:string,targetId:string):DetectionState|undefined{
 return records.find(r=>r.observerId===observerId&&r.targetId===targetId)?.state;
}
export function writeDetection(records:readonly DetectionRecord[],observerId:string,targetId:string,state:DetectionState|undefined):DetectionRecord[]{
 if(!observerId||!targetId||observerId===targetId||observerId.length>128||targetId.length>128||state!==undefined&&!DETECTION_STATES.includes(state))return [...records];
 const other=records.filter(r=>r.observerId!==observerId||r.targetId!==targetId);
 if(state===undefined)return other;
 // Oldest entries are evicted first. Never write these records into shared
 // scene or token metadata; they are private, temporary GM notes.
 return [...other,{observerId,targetId,state}].slice(-MAX_DETECTION_RECORDS);
}
