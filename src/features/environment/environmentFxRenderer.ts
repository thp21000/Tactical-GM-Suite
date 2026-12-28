import {renderTelemetry} from "./renderTelemetry";
import {ownsRenderItem} from "./environmentRenderOwnership";
import OBR,{buildEffect,isEffect,type Uniform} from "@owlbear-rodeo/sdk";
import {fxSdkUniforms} from "./fxSdkUniforms";
import {createFxPlanCache} from "./environmentFxShader";
import type {ZoneScene} from "./zoneModel";
import type {EnvironmentEvent} from "./environmentFxModel";
import type {WeatherQuality} from "./weatherSceneModel";
const cachedPlan=createFxPlanCache();
export function clearFxRenderCache(){cachedPlan.clear();}
const OWNER="fr.quentin.tactical-gm-suite/environment/localFx";
export async function reconcileFx(zones:ZoneScene,event:EnvironmentEvent|null,alpha:number,quality:WeatherQuality,dpi:number,reduced:boolean,current:()=>boolean,force=false){
 if(!current())return;
 renderTelemetry.increment("fx","reconciles");
 const raw=cachedPlan(zones,event,quality,reduced);
 const plan=raw?{...raw,...fxSdkUniforms(raw.shader,raw.uniforms)}:null;
 if(!current())return;
 renderTelemetry.increment("fx","reads");
 const items=await OBR.scene.local.getItems(item=>ownsRenderItem(item,"localFx"));if(!current())return;
 const found=plan&&!force?items.find(i=>isEffect(i)&&i.sksl===plan.shader&&i.layer==="DRAWING"&&i.visible&&i.effectType==="VIEWPORT"):undefined;
 const remove=items.filter(i=>i.id!==found?.id).map(i=>i.id);
 if(remove.length)await (renderTelemetry.increment("fx","deletes"), OBR.scene.local.deleteItems(remove));
 if(!plan||!current())return;
 const uniforms:Uniform[]=[{name:"unit",value:dpi},...plan.uniforms,...(plan.hasEvent?[{name:"eventAlpha",value:alpha}]:[])];
 if(found&&isEffect(found)){
  if(JSON.stringify(found.uniforms)!==JSON.stringify(uniforms))await (renderTelemetry.increment("fx","updates"), OBR.scene.local.updateItems([found.id],items=>{for(const item of items)if(isEffect(item))item.uniforms=uniforms;}));
 }else await (renderTelemetry.increment("fx","adds"), OBR.scene.local.addItems([buildEffect().effectType("VIEWPORT").sksl(plan.shader).position({x:0,y:0}).uniforms(uniforms).blendMode("SRC_OVER").layer("DRAWING").locked(true).disableHit(true).metadata({[OWNER]:true}).build()]));
}
