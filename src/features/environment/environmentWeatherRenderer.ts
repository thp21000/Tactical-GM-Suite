import {weatherDensityFactor,weatherParticleDepth} from "./weatherVisualTuning";
import {renderTelemetry} from "./renderTelemetry";
import {ownsRenderItem} from "./environmentRenderOwnership";
import {localWeatherGroups} from "./zoneWeatherModel";
import {tintOf} from "./weatherEffectSettings";
import OBR,{buildEffect,isEffect,type Uniform} from "@owlbear-rodeo/sdk";
import {defaultEffect,optionsOf} from "./vendor/tempest/state";
import {weatherSksl,NATURAL_TINTS,SHAPE_TINTS} from "./vendor/tempest/render/shaders";
import {createWeatherMaskPlan} from "./zoneMasks";
import type {ZoneScene} from "./zoneModel";
import type {WeatherQuality} from "./weatherSceneModel";
import type {WeatherLayer,WeatherRenderFrame} from "./weatherRenderFrame";
import {boundedMemo,createSnapshotMemo} from "./environmentRenderQueue";
import {weatherMaskGeometryKey} from "./environmentRenderInputs";
const shaderMemo=boundedMemo<string>(24);
const maskMemo=boundedMemo<ReturnType<typeof createWeatherMaskPlan>>(4);
const zoneGroupsMemo=createSnapshotMemo<ReturnType<typeof localWeatherGroups>>();
const OWNER="fr.quentin.tactical-gm-suite/environment/localWeather";
export function clearWeatherRenderCache(){shaderMemo.clear();maskMemo.clear();zoneGroupsMemo.clear();}


export async function reconcileWeather(frame:WeatherRenderFrame,quality:WeatherQuality,dpi:number,zones:ZoneScene,current:()=>boolean){
 if(!current())return;
 if(quality==="off")clearWeatherRenderCache();
 renderTelemetry.increment("weather","reconciles");
 const localLayers:(WeatherLayer&{local:boolean;indices:number[];group:number})[]=quality==="off"?[]:zoneGroupsMemo.get([zones],()=>localWeatherGroups(zones.zones)).map((g,group)=>({...g.layer,local:true,indices:g.indices,group}));
 const inputs=quality==="off"?[]:[...frame.map(layer=>({...layer,local:false,indices:[] as number[],group:-1})),...localLayers];
 const geometry=inputs.length?weatherMaskGeometryKey(zones):"";
 // Heat is drawn by the existing solar post-process, never by a competing viewport pass.
 const wanted=quality==="off"?[]:inputs.filter(layer=>layer.kind!=="heat").map(layer=>{
  const kind=layer.kind;
  const effect=defaultEffect(kind,"scene",kind),settings=layer.settings;
  const shape=kind==="leaves"?settings?.shape??effect.shape:undefined;
  const turbulence=settings?.turbulence!==undefined?settings.turbulence/100:effect.turbulence,patches=settings?.patches!==undefined?settings.patches/100:effect.patches;
  const cartoon=layer.style==="cartoon";
  const tint=settings?.color?tintOf(settings.color):shape?SHAPE_TINTS[shape]:NATURAL_TINTS[kind];
  const uniforms:Uniform[]=[
   {name:"unit",value:dpi},{name:"angle",value:layer.angle??effect.direction},{name:"speed",value:layer.speed??effect.speed},
   {name:"density",value:layer.intensity/100*weatherDensityFactor(kind,quality)},{name:"drops",value:settings?.scale!==undefined?settings.scale/100:effect.scale},
   {name:"opacity",value:(settings?.opacity!==undefined?settings.opacity/100:effect.opacity)*layer.opacity},{name:"layers",value:weatherParticleDepth(quality,inputs.length)},{name:"tint",value:tint},
   {name:"turbulence",value:turbulence},{name:"gusts",value:settings?.gusts!==undefined?settings.gusts/100:effect.gusts},{name:"variety",value:settings?.variety!==undefined?settings.variety/100:effect.variety},{name:"patches",value:patches},
   ...optionsOf(kind).map(key=>({name:"o_"+key,value:settings?.options?.[key]!==undefined?settings.options[key]/100:effect.options[key]??0})),
   ...(shape==="confetti"?[{name:"multi",value:settings?.color?0:1}]:[])
  ];
  const signature=JSON.stringify([kind,layer.group,quality==="low",shape,cartoon,turbulence>0,patches>0]);
  const sksl=shaderMemo(JSON.stringify([signature,geometry,layer.indices]),()=>{const mask=maskMemo(geometry,()=>createWeatherMaskPlan(zones));return weatherSksl(kind,layer.local?mask.local(layer.indices):mask.global,{low:quality==="low",shape,cartoon,turbulent:turbulence>0,patchy:patches>0});});
  return {kind,shape:signature,sksl,uniforms};
 });
 if(!current())return;
 renderTelemetry.increment("weather","reads");
 const items=await OBR.scene.local.getItems(item=>ownsRenderItem(item,"localWeather"));
 if(!current())return;
 const keep=new Set<string>(),add:ReturnType<ReturnType<typeof buildEffect>["build"]>[]=[],updates=new Map<string,Uniform[]>();
 const byShape=new Map<string,typeof items>();
 for(const item of items){const key=item.metadata[OWNER];if(typeof key!=="string"||!isEffect(item)||item.layer!=="DRAWING"||item.effectType!=="VIEWPORT"||!item.visible)continue;const list=byShape.get(key);if(list)list.push(item);else byShape.set(key,[item]);}
 for(const plan of wanted){
  const found=byShape.get(plan.shape)?.find(item=>!keep.has(item.id)&&isEffect(item)&&item.sksl===plan.sksl);
  if(found&&isEffect(found)){
   keep.add(found.id);
   if(JSON.stringify(found.uniforms)!==JSON.stringify(plan.uniforms))updates.set(found.id,plan.uniforms);
  }else{
   add.push(buildEffect().effectType("VIEWPORT").sksl(plan.sksl).position({x:0,y:0}).uniforms(plan.uniforms).blendMode(plan.kind==="sunrays"?"SCREEN":"SRC_OVER").layer("DRAWING").locked(true).disableHit(true).metadata({[OWNER]:plan.shape}).build());
  }
 }
 const remove=items.filter(item=>!keep.has(item.id)).map(item=>item.id);
 if(!current())return;
 if(remove.length)await (renderTelemetry.increment("weather","deletes"), OBR.scene.local.deleteItems(remove));
 if(!current())return;
 if(add.length)await (renderTelemetry.increment("weather","adds"), OBR.scene.local.addItems(add));
 if(!current())return;
 if(updates.size)await (renderTelemetry.increment("weather","updates"), OBR.scene.local.updateItems([...updates.keys()],items=>{for(const item of items){const uniforms=updates.get(item.id);if(uniforms&&isEffect(item))item.uniforms=uniforms;}}));
}
