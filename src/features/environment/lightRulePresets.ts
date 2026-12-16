import {applyLightPreset,type LightSource,type LightPreset} from "./lightModel.ts";
type RulePreset={visual:LightPreset;bright:number;outer:number;coneAngle?:number};
// Distances in feet; outer is total range, not additional dim radius.
// PF2e Player Core: Torch, Lantern (Hooded/Bull's Eye).
// https://pathdb.net/equipment/torch
// https://roll20.net/compendium/pf2/Hooded%20Lantern
// https://pathdb.net/equipment/lantern-bull-s-eye
// D&D Basic Rules 2014/2024: https://www.dndbeyond.com/sources/dnd/br-2024/equipment
const common:Record<string,RulePreset>={ruleTorch:{visual:"torch",bright:20,outer:40},ruleHooded:{visual:"lantern",bright:30,outer:60},ruleBullseye:{visual:"hooded",bright:60,outer:120,coneAngle:53.1}};
export function ruleLightPresets(system:string):Record<string,RulePreset>{
 if(system==="PF2E")return common;
 if(system==="DND5E")return {...common,ruleLamp:{visual:"lantern",bright:15,outer:45},ruleHoodedClosed:{visual:"lantern",bright:0,outer:5}};
 return {};
}
export function applyRuleLightPreset(source:LightSource,system:string,key:string):LightSource|null{
 const presets=ruleLightPresets(system);if(!Object.prototype.hasOwnProperty.call(presets,key))return null;
 const p=presets[key],next=applyLightPreset(source,p.visual);
 return {...next,decorative:undefined,unit:"feet",bright:p.bright,outer:p.outer,...(p.coneAngle===undefined?{}:{coneAngle:p.coneAngle})};
}
