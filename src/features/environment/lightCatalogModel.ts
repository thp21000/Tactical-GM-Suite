import type {GraphicPreset} from "./lightGraphicPresets.ts";
import type {LightFxKind} from "./lightFxModel.ts";
import type {LightScene,LightSource} from "./lightModel.ts";
import {lightOperatingState} from "./lightDayPolicy.ts";

export const GRAPHIC_FAMILIES={
 fire:["torch","candle","campfire","embers","brazier"],
 fixtures:["lantern","hooded","wallTorch","window","stainedGlass","streetLamp"],
 beams:["beam","spotlight","flashlight","lighthouse","searchlight"],
 magic:["magic","glow","arcaneCrystal","sacredAltar","necroticRune","portal","alienSpore"],
 technology:["neon","emergency","reactor","holographicConsole","holographicProjector","energyBarrier"]
} as const satisfies Record<string,readonly GraphicPreset[]>;
export const FX_FAMILIES={
 fire:["embers","sparks","smoke","heat","ash"],
 magic:["magicRays","runes","enchantedDust","divineRays","necroticMist","spectralVeil"],
 nature:["fireflies","pollen","mist","beamDust","spores"],
 technology:["electricArcs","neonInterference","hologram","energyField"]
} as const satisfies Record<string,readonly LightFxKind[]>;
export type LightListFilter={query:string;state:"all"|"on"|"standby"|"off";group:string};
export const defaultLightListFilter=():LightListFilter=>({query:"",state:"all",group:"all"});
export function normalizeLightSearch(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();}
export function filteredLights(scene:LightScene,filter:LightListFilter,daytime:boolean,label:(l:LightSource)=>string=()=>"" ){
 const query=normalizeLightSearch(filter.query);
 const groups=scene.groups??[],selected=filter.group.startsWith("id:")?groups.find(g=>g.id===filter.group.slice(3)):undefined;
 const grouped=new Set(groups.flatMap(g=>g.members));
 return scene.lights.filter(l=>{
  if(filter.state!=="all"&&lightOperatingState(l,daytime)!==filter.state)return false;
  if(filter.group==="ungrouped"&&grouped.has(l.id))return false;
  if(filter.group.startsWith("id:")&&(!selected||!selected.members.includes(l.id)))return false;
  return !query||normalizeLightSearch([l.name,label(l),...groups.filter(g=>g.members.includes(l.id)).map(g=>g.name)].join(" ")).includes(query);
 });
}
export function lightListCounts(scene:LightScene,daytime:boolean){
 const counts={on:0,standby:0,off:0};
 for(const l of scene.lights)counts[lightOperatingState(l,daytime)]++;
 return counts;
}
