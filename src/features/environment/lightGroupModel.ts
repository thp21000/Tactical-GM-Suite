import {MAX_LIGHTS} from "./lightLimits.ts";
import type {LightScene} from "./lightModel.ts";
export const MAX_LIGHT_GROUPS=8;
export type LightGroup={id:string;name:string;members:string[]};
export function parseLightGroups(raw:unknown,ids:ReadonlySet<string>):LightGroup[]|null{
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>MAX_LIGHT_GROUPS)return null;
 const result:LightGroup[]=[];
 for(const g of raw){
  if(!g||typeof g.id!=="string"||!g.id.trim()||g.id.length>64||typeof g.name!=="string"||!g.name.trim()||g.name.length>60||!Array.isArray(g.members)||g.members.length>MAX_LIGHTS||g.members.some((id:unknown)=>typeof id!=="string"||id.length>64)||result.some(x=>x.id===g.id))return null;
  result.push({id:g.id,name:g.name.trim(),members:[...new Set<string>(g.members)].filter(id=>ids.has(id))});
 }
 return result;
}
export function saveLightGroup(scene:LightScene,group:LightGroup,expected:LightGroup|null):LightScene|null{
 const old=scene.groups??[],found=old.find(g=>g.id===group.id);
 if(expected?JSON.stringify(found)!==JSON.stringify(expected):!!found)return null;
 if(group.members.some(id=>!scene.lights.some(l=>l.id===id)))return null;
 const groups=parseLightGroups([...old.filter(g=>g.id!==group.id),group],new Set(scene.lights.map(l=>l.id)));
 return groups?{...scene,groups}:null;
}
export function groupLightState(scene:LightScene,g:LightGroup){
 const members=scene.lights.filter(l=>g.members.includes(l.id)),on=members.filter(l=>l.enabled).length;
 return {total:members.length,on,state:!on?"off":on===members.length?"on":"mixed"};
}
export function toggleLightGroup(scene:LightScene,expected:LightGroup,enabled:boolean):LightScene|null{
 const g=scene.groups?.find(x=>x.id===expected.id);
 if(!g||JSON.stringify(g)!==JSON.stringify(expected)||!g.members.length)return null;
 return {...scene,lights:scene.lights.map(l=>g.members.includes(l.id)?{...l,enabled}:l)};
}
export function deleteLightGroup(scene:LightScene,expected:LightGroup):LightScene|null{
 if(!scene.groups?.some(g=>JSON.stringify(g)===JSON.stringify(expected)))return null;
 return {...scene,groups:scene.groups.filter(g=>g.id!==expected.id)};
}
