import {unitToPixels,validDpi} from "../range/services/rangeUnits.ts";
import {effectiveVisionProfile,type VisionConditionRef} from "./visionConditionModel.ts";
import type {VisionProfile} from "./visionProfileModel.ts";
import type {VisionSystem} from "./environmentModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
const prefix="fr.quentin.tactical-gm-suite/environment/";
export const NATIVE_PILOT_REQUEST=prefix+"nativePilotRequest";
export const NATIVE_PILOT_STATUS=prefix+"nativePilotStatus";
export const NATIVE_PILOT_OWNER=prefix+"localNativePilot";
export const NATIVE_PILOT_MS=30000;
export const NATIVE_PILOT_MAX_CELLS=12;
export type NativePilotRequest={room:string;token:string;nonce:string;issued:number;expires:number;cells:number};
export function parseNativePilot(raw:string|null,now:number):NativePilotRequest|null{
 try{
  const x=JSON.parse(raw??"null");
  if(!x||!["room","token","nonce"].every(k=>typeof x[k]==="string"&&x[k].length>0&&x[k].length<=128)||!Number.isFinite(now)||!Number.isFinite(x.issued)||!Number.isFinite(x.expires)||x.issued>now||x.expires!==x.issued+NATIVE_PILOT_MS||x.expires<=now||!Number.isInteger(x.cells)||x.cells<1||x.cells>NATIVE_PILOT_MAX_CELLS)return null;
  return {room:x.room,token:x.token,nonce:x.nonce,issued:x.issued,expires:x.expires,cells:x.cells};
 }catch{return null;}
}
export type NativePilotReason="inactive"|"external"|"fog"|"foreign"|"token"|"blind"|"cone"|"range"|"error";
export function nativePilotPlan(input:{gm:boolean;enabled:boolean;paused:boolean;external:boolean;filled:boolean|null;foreignLights:number|null;token:{visible:boolean;profile:VisionProfile;conditions:VisionConditionRef[]}|null;system:VisionSystem;grid:RangeGridInfo;cells:number}):{ok:true;radius:number}|{ok:false;reason:NativePilotReason}{
 if(!input.gm||!input.enabled||input.paused)return {ok:false,reason:"inactive"};
 if(input.external)return {ok:false,reason:"external"};
 if(input.filled!==true)return {ok:false,reason:"fog"};
 if(input.foreignLights!==0)return {ok:false,reason:"foreign"};
 if(!input.token?.visible||input.token.profile.enabled===false)return {ok:false,reason:"token"};
 const {effective}=effectiveVisionProfile(input.token.profile,input.token.conditions,input.system);
 if(effective.blinded)return {ok:false,reason:"blind"};
 // This first SDK trial is deliberately circular, never an approximate cone.
 if(effective.field&&effective.field.angle!==360)return {ok:false,reason:"cone"};
 if(!validDpi(input.grid.dpi)||!Number.isInteger(input.cells)||input.cells<1||input.cells>NATIVE_PILOT_MAX_CELLS)return {ok:false,reason:"range"};
 let radius=input.cells*input.grid.dpi;
 if(effective.field?.limit){
  const limit=unitToPixels(effective.field.limit.value,effective.field.limit.unit,input.grid);
  if(limit===undefined||!Number.isFinite(limit)||limit<=0)return {ok:false,reason:"range"};
  radius=Math.min(radius,limit);
 }
 if(input.system==="DND5E"&&effective.sense==="darkvision"){
  const limit=unitToPixels(effective.range,effective.unit,input.grid);
  if(limit===undefined||!Number.isFinite(limit)||limit<=0)return {ok:false,reason:"range"};
  radius=Math.min(radius,limit);
 }
 // Absolute SDK geometry cap as well as a grid-cell cap.
 return Number.isFinite(radius)&&radius>0&&radius<=6000?{ok:true,radius}:{ok:false,reason:"range"};
}
export function nativePilotOwned(item:{type:string;metadata:Record<string,unknown>}){
 return item.type==="LIGHT"&&typeof item.metadata[NATIVE_PILOT_OWNER]==="string";
}
