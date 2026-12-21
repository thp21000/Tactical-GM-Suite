import type {VisionSystem,VisionResult} from "./environmentModel.ts";
import type {VisionProfile} from "./visionProfileModel.ts";
export type VisionConditionRef={id:string;conditionId:string};
export type VisionConditions={ids:string[];blinded:boolean;dazzled:boolean;invisible:boolean;concealed:boolean;relative:string[]};
const BOTH=["blinded","unconscious","petrified","invisible"];
const PF=["dazzled","concealed","hidden","undetected","unnoticed"];
export function visualConditions(system:VisionSystem,conditions:readonly VisionConditionRef[]):VisionConditions{
 const allowed=system==="PF2E"?[...BOTH,...PF]:system==="DND5E"?BOTH:[];
 const ids=allowed.filter(id=>conditions.some(c=>c.conditionId===id));
 return {ids,blinded:ids.some(id=>id==="blinded"||id==="unconscious"||id==="petrified"),dazzled:ids.includes("dazzled"),invisible:ids.includes("invisible"),concealed:ids.includes("concealed"),relative:ids.filter(id=>["concealed","hidden","undetected","unnoticed"].includes(id))};
}
export function effectiveVisionProfile(profile:VisionProfile,conditions:readonly VisionConditionRef[],system:VisionSystem){
 const state=visualConditions(system,conditions);
 const temporary=profile.temporary;
 const temporaryActive=!!temporary&&(!temporary.conditionInstanceId||conditions.some(c=>c.id===temporary.conditionInstanceId));
 const effective={...profile,...(temporaryActive&&temporary?{sense:temporary.sense,range:temporary.range,unit:temporary.unit}:{}),blinded:profile.blinded||state.blinded};
 return {effective,temporaryActive,state};
}
export function applyVisualConditions(result:VisionResult|null,system:VisionSystem,observer:VisionConditions,target:VisionConditions,options:{seeInvisible?:boolean;applyConcealment?:boolean}={}):VisionResult|null{
 if(observer.blinded||target.invisible&&!options.seeInvisible)return {visibility:"blocked",render:"uncolored"};
 if(!result||result.visibility!=="clear")return result;
 if(system==="PF2E"&&(observer.dazzled||target.concealed&&options.applyConcealment))return {...result,visibility:"concealed"};
 return result;
}

// Only direct, visible, local native lights can be confirmed. Absence is not proof of no vision.
export type NativeLightSignal="detected"|"notDetected"|"unknown";
export function nativeLightSignal(tokenId:string,items:readonly {type:string;visible:boolean;attachedTo?:string}[]|null):NativeLightSignal{
 if(items===null)return "unknown";
 return items.some(item=>item.type==="LIGHT"&&item.visible===true&&item.attachedTo===tokenId)?"detected":"notDetected";
}
export function smokeVisionAdvice(profile:VisionProfile,conditions:readonly VisionConditionRef[],system:VisionSystem){
 const {effective,state}=effectiveVisionProfile(profile,conditions,system);
 return {mode:effective.blinded||profile.enabled===false?"disable":effective.sense==="darkvision"||effective.sense==="greaterDarkvision"?"darkvision":effective.sense==="lowLight"?"lowLight":"normal",range:system==="DND5E"&&effective.sense==="darkvision"&&!effective.blinded&&profile.enabled!==false?{value:effective.range,unit:effective.unit}:null,dazzled:state.dazzled} as const;
}
