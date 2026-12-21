import type {DetectionArt} from "./detectionArtModel.ts";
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
 // scene or token metadata; they are private local GM notes.
 return [...other,{observerId,targetId,state}].slice(-MAX_DETECTION_RECORDS);
}

// Persist only explicit decisions; no names, coordinates, images, stats or
// condition data. A corrupted document fails closed instead of being replaced.
export type DetectionDocument={v:1;records:DetectionRecord[]};
export function parseDetectionDocument(raw:unknown):DetectionDocument|null{
 if(raw===undefined)return {v:1,records:[]};
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 if(x.v!==1||!Array.isArray(x.records)||x.records.length>MAX_DETECTION_RECORDS)return null;
 const records:DetectionRecord[]=[];
 for(const rawRecord of x.records){
  if(!rawRecord||typeof rawRecord!=="object"||Array.isArray(rawRecord))return null;
  const r=rawRecord as Record<string,unknown>;
  if(typeof r.observerId!=="string"||!r.observerId||r.observerId.length>128||typeof r.targetId!=="string"||!r.targetId||r.targetId.length>128||r.observerId===r.targetId||!DETECTION_STATES.includes(r.state as DetectionState)||records.some(s=>s.observerId===r.observerId&&s.targetId===r.targetId))return null;
  records.push({observerId:r.observerId,targetId:r.targetId,state:r.state as DetectionState});
 }
 return {v:1,records};
}
export function activeDetectionRecords(records:readonly DetectionRecord[],ids:ReadonlySet<string>){
 return records.filter(r=>ids.has(r.observerId)&&ids.has(r.targetId));
}
export type DetectionPreviewTarget={id:string;name:string;position:{x:number;y:number};visible:boolean;hidden?:boolean};
export type DetectionPreviewMarker={kind:"observed";name:string;position:{x:number;y:number}}|{kind:"hidden";position:{x:number;y:number}};
export type DetectionProjection={markers:DetectionPreviewMarker[];presence:boolean};
// This is a data-minimizing GM preview, NOT a player authorization or fog
// check. Explicit decisions do not override the shared token's hide flag.
// No source ID, art, metadata, or unconfirmed/unnoticed target is projected.
export function projectDetection(records:readonly DetectionRecord[],observerId:string,targets:readonly DetectionPreviewTarget[]):DetectionProjection{
 const markers:DetectionPreviewMarker[]=[];let presence=false;
 if(!targets.some(t=>t.id===observerId&&t.visible&&!t.hidden))return {markers,presence};
 for(const target of targets){
  if(target.id===observerId)continue;
  const state=readDetection(records,observerId,target.id);
  if(!state||state==="unnoticed")continue;
  if(state==="undetected"){presence=true;continue;}
  if(!target.visible||target.hidden||![target.position.x,target.position.y].every(Number.isFinite))continue;
  const position={x:target.position.x,y:target.position.y};
  if(state==="hidden")markers.push({kind:"hidden",position});
  else if(state==="observed")markers.push({kind:"observed",name:target.name.slice(0,100),position});
 }
 return {markers,presence};
}

/** A manually delivered, per-character brief; never a player transport or a fog grant.
 * No global coordinates, target IDs, unknown counts, names of hidden targets or map data.
 */
export type DetectionBrief={markers:({kind:"observed";name:string;dx:number;dy:number;art?:DetectionArt}|{kind:"hidden";dx:number;dy:number})[];presence:boolean};
export function buildDetectionBrief(projection:DetectionProjection,origin:{x:number;y:number},dpi:number):DetectionBrief|null{
 if(!Number.isFinite(dpi)||dpi<=0||![origin.x,origin.y].every(Number.isFinite))return null;
 const markers:DetectionBrief["markers"]=[];
 for(const m of projection.markers){
  const x=(m.position.x-origin.x)/dpi,y=(m.position.y-origin.y)/dpi;
  if(![x,y].every(Number.isFinite)||Math.abs(x)>10000||Math.abs(y)>10000)return null;
  const round=(n:number)=>Math.round(n*10)/10||0;
  const dx=round(x),dy=round(y);
  if(m.kind==="observed")markers.push({kind:"observed",name:m.name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").slice(0,100),dx,dy});
  else markers.push({kind:"hidden",dx,dy});
 }
 return {markers,presence:projection.presence};
}

// Explicit per-request exceptions, only for currently GM-masked targets and
// existing confirmed observed/hidden rulings. Never persist these approvals.
export type MaskedDetectionCandidate={id:string;name:string;state:"observed"|"hidden";x:number;y:number;art?:DetectionArt};
export function maskedDetectionCandidates(records:readonly DetectionRecord[],observerId:string,targets:readonly DetectionPreviewTarget[]):MaskedDetectionCandidate[]{
 if(!targets.some(t=>t.id===observerId&&t.visible&&!t.hidden))return [];
 return targets.flatMap(t=>{
  const state=readDetection(records,observerId,t.id);
  if(t.id===observerId||(t.visible&&!t.hidden)||(state!=="observed"&&state!=="hidden")||![t.position.x,t.position.y].every(Number.isFinite))return [];
  return [{id:t.id,name:t.name,state,x:t.position.x,y:t.position.y}];
 }).sort((a,b)=>a.id.localeCompare(b.id));
}
export function projectApprovedDetection(records:readonly DetectionRecord[],observerId:string,targets:readonly DetectionPreviewTarget[],approved:readonly MaskedDetectionCandidate[]):DetectionProjection|null{
 if(approved.length>32||new Set(approved.map(x=>x.id)).size!==approved.length)return null;
 const candidates=maskedDetectionCandidates(records,observerId,targets);
 if(approved.some(a=>!candidates.some(c=>c.id===a.id&&c.name===a.name&&c.state===a.state&&c.x===a.x&&c.y===a.y)))return null;
 const ids=new Set(approved.map(a=>a.id));
 // Copy only the projection input; no SDK item mutation or global reveal.
 return projectDetection(records,observerId,targets.map(t=>ids.has(t.id)?{...t,visible:true,hidden:false}:t));
}

// The base projection remains unchanged. Only matching, explicitly selected
// observed candidates may contribute artwork, and ambiguous matches fail closed.
export function attachApprovedDetectionArt(brief:DetectionBrief,approved:readonly MaskedDetectionCandidate[],origin:{x:number;y:number},dpi:number):DetectionBrief{
 if(!Number.isFinite(dpi)||dpi<=0)return brief;
 const markers=brief.markers.map(m=>({...m}));
 for(const a of approved){
  if(a.state!=="observed"||!a.art)continue;
  const single=buildDetectionBrief({markers:[{kind:"observed",name:a.name,position:{x:a.x,y:a.y}}],presence:false},origin,dpi)?.markers[0];
  if(!single||single.kind!=="observed")continue;
  const matches=markers.filter(m=>m.kind==="observed"&&m.name===single.name&&m.dx===single.dx&&m.dy===single.dy);
  if(matches.length===1&&matches[0].kind==="observed"&&!matches[0].art)matches[0].art=a.art;
 }
 return {markers,presence:brief.presence};
}
