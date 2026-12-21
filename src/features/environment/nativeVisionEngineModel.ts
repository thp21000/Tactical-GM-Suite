import {elevationOf} from "./architectureElevationModel.ts";
// First independent backend: deterministic, per-viewer source plans. No SDK mutation.
// Native PRIMARY lights reveal fog, so a source is planned only where the entire
// scene has a known, uniform ambient light model. Mixed light and magical
// darkness require a separate visibility mask, not a larger primary light.
import {effectiveVisionProfile,type VisionConditionRef} from "./visionConditionModel.ts";
import {unitToPixels,validDpi} from "../range/services/rangeUnits.ts";
import {visionEnabled,type VisionProfile} from "./visionProfileModel.ts";
import type {LightLevel,VisionSystem} from "./environmentModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
export type NativeObserver={id:string;visible:boolean;configured:boolean;assignment?:{playerId?:string};profile:VisionProfile;conditions:VisionConditionRef[];position:{x:number;y:number};rotation:number;hidden?:boolean};
export type NativeSourcePlan={tokenId:string;position:{x:number;y:number};rotation:number;radius:number;angle:number;zIndex:number;lightType:"PRIMARY";render:"color"|"grey"};
export type NativePlanReason="unassigned"|"hidden"|"unconfigured"|"disabled"|"blind"|"unknownLight"|"mixedLight"|"dark"|"range";
export type NativeObserverPlan={ok:true;source:NativeSourcePlan}|{ok:false;reason:NativePlanReason};
export function planNativeObserver(input:{observer:NativeObserver;viewerId:string;system:VisionSystem;grid:RangeGridInfo;ambient:LightLevel|null;mixedLight:boolean;magicalDarkness?:boolean}):NativeObserverPlan{
 const {observer:o,viewerId,system,grid,ambient}=input;
 if(!viewerId||o.assignment?.playerId!==viewerId)return {ok:false,reason:"unassigned"};
 if(!o.visible||o.hidden)return {ok:false,reason:"hidden"};
 if(!o.configured)return {ok:false,reason:"unconfigured"};
 if(!visionEnabled(o.profile))return {ok:false,reason:"disabled"};
 const {effective:p}=effectiveVisionProfile(o.profile,o.conditions,system);
 if(p.blinded)return {ok:false,reason:"blind"};
 if(input.mixedLight)return {ok:false,reason:"mixedLight"};
 if(ambient===null)return {ok:false,reason:"unknownLight"};
 if(ambient==="dark"&&input.magicalDarkness&&(system!=="PF2E"||p.sense!=="greaterDarkvision"))return {ok:false,reason:"dark"};
 if(ambient==="dark"&&p.sense!=="darkvision"&&p.sense!=="greaterDarkvision")return {ok:false,reason:"dark"};
 // Never turn a rules darkvision radius into a general sight radius in daylight.
 const limit=p.field?.limit;
 if(!limit||!validDpi(grid.dpi)||![o.position.x,o.position.y,o.rotation].every(Number.isFinite))return {ok:false,reason:"range"};
 let radius=unitToPixels(limit.value,limit.unit,grid);
 if(radius===undefined||!Number.isFinite(radius)||radius<=0)return {ok:false,reason:"range"};
 // D&D dim light mixes colored and grey bands in darkness; only the dark band
 // is planned here. The future mask handles transitions between light levels.
 if(system==="DND5E"&&ambient==="dark"){
  const darkRadius=unitToPixels(p.range,p.unit,grid);
  if(darkRadius===undefined||!Number.isFinite(darkRadius)||darkRadius<=0)return {ok:false,reason:"range"};
  radius=Math.min(radius,darkRadius);
 }
 if(radius>6000)return {ok:false,reason:"range"};
 return {ok:true,source:{tokenId:o.id,position:{...o.position},rotation:((o.rotation+(p.field?.offset??0))%360+360)%360,radius,angle:p.field?.angle??360,zIndex:elevationOf(p),lightType:"PRIMARY",render:ambient==="dark"?"grey":"color"}};
}
