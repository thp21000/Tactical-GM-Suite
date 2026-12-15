import OBR,{buildEffect,isEffect,type Uniform} from "@owlbear-rodeo/sdk";
import {postSksl} from "./vendor/tempest/render/shaders";
import type {SolarGrade} from "./solarModel";
const OWNER="fr.quentin.tactical-gm-suite/environment/localSolar";
const SHADER=postSksl("",[],[{prefix:"sun_",mask:"float sun_mask(vec2 p) { return sun_weight; }",time:true,filters:[]}]);
export async function reconcileSolar(grade:SolarGrade|null,current:()=>boolean){
 if(!current())return;
 const items=await OBR.scene.local.getItems(item=>item.metadata[OWNER]===true);if(!current())return;
 const existing=items.find(isEffect);
 const remove=items.filter(item=>!grade||item.id!==existing?.id).map(item=>item.id);
 if(remove.length)await OBR.scene.local.deleteItems(remove);
 if(!current()||!grade)return;
 const uniforms:Uniform[]=[{name:"sun_weight",value:1},{name:"sun_tint",value:{x:grade.tint[0],y:grade.tint[1],z:grade.tint[2]}},{name:"sun_bright",value:grade.brightness},{name:"sun_sat",value:grade.saturation},{name:"sun_contr",value:1}];
 if(existing){
  if(JSON.stringify(existing.uniforms)!==JSON.stringify(uniforms))await OBR.scene.local.updateItems([existing.id],items=>{for(const item of items)if(isEffect(item))item.uniforms=uniforms;});
 }else await OBR.scene.local.addItems([buildEffect().effectType("VIEWPORT").sksl(SHADER).position({x:0,y:0}).uniforms(uniforms).layer("POST_PROCESS").locked(true).disableHit(true).metadata({[OWNER]:true}).build()]);
}
