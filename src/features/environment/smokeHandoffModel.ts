import {effectiveVisionProfile,type VisionConditionRef} from "./visionConditionModel.ts";
import type {VisionProfile} from "./visionProfileModel.ts";
import type {VisionSystem} from "./environmentModel.ts";
import type {LightUnit} from "./lightModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {unitToPixels,parseGridScale,validDpi} from "../range/services/rangeUnits.ts";
export type SmokeReviewToken={id:string;name:string;visible:boolean;configured:boolean;profile:VisionProfile;conditions:VisionConditionRef[];assignment?:{playerId?:string;playerName?:string}};
type Distance={value:number;unit:LightUnit};
function distance(value:Distance,grid:RangeGridInfo){
 const pixels=unitToPixels(value.value,value.unit,grid),scale=parseGridScale(grid.rawScale);
 const cells=pixels!==undefined&&validDpi(grid.dpi)?pixels/grid.dpi:null;
 const mapValue=cells!==null&&scale.unit!=="unknown"?cells*scale.value:null;
 return {...value,cells,mapValue,mapUnit:scale.unit};
}
export function smokeHandoff(token:SmokeReviewToken,system:VisionSystem,grid:RangeGridInfo){
 const {effective,state,temporaryActive}=effectiveVisionProfile(token.profile,token.conditions,system);
 const field=effective.field,blind=effective.blinded;
 // Darkvision range is NOT the total sight range. Do not invent a radius.
 const darkvision=system==="DND5E"&&effective.sense==="darkvision"?distance({value:effective.range,unit:effective.unit},grid):null;
 const cap=field?.limit?distance(field.limit,grid):null;
 const warnings:string[]=[];
 if(!token.configured)warnings.push("defaultProfile");
 if(!token.assignment?.playerId)warnings.push("unassigned");
 if(temporaryActive)warnings.push("temporary");
 if(state.dazzled)warnings.push("dazzled");
 if(state.invisible||state.relative.length)warnings.push("relative");
 if(effective.sense==="darkvision"||effective.sense==="greaterDarkvision")warnings.push("greyscale");
 if(effective.sense==="greaterDarkvision")warnings.push("greater");
 if(effective.sense==="lowLight")warnings.push("lowLight");
 if(field&&field.angle<360&&field.offset!==0)warnings.push("offset");
 if((darkvision&&darkvision.cells===null)||(cap&&cap.cells===null))warnings.push("scaleUnknown");
 const plan={blind,sense:effective.sense,darkvision,cap,angle:field?.angle??360,offset:field?.offset??0,temporaryActive,warnings,assignment:token.assignment?.playerName??null,assigned:!!token.assignment?.playerId};
 return {...plan,key:JSON.stringify([system,token.id,token.configured,token.assignment?.playerId??null,plan,state.ids])};
}
export function smokeReviewTokens(tokens:readonly SmokeReviewToken[]){
 return tokens.filter(t=>t.visible&&(t.configured||!!t.assignment?.playerId)).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
