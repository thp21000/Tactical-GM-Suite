import {colorChannels,colorExtraUniform} from "./colorGradeModel.ts";
import {zoneStrokes,type ZoneScene} from "./zoneModel.ts";
import {maskFunction} from "./vendor/tempest/render/mask.ts";
export const colorZones=(zones:ZoneScene,protectedMode=false)=>protectedMode?[]:zones.zones.filter(z=>z.enabled&&z.colorGrade!==undefined);
export const zoneColorGeometryKey=(zones:ZoneScene,protectedMode=false)=>JSON.stringify(colorZones(zones,protectedMode).map(z=>[z.shape,z.operations??[],z.feather]));
export const zoneColorKey=(zones:ZoneScene,protectedMode=false)=>JSON.stringify(colorZones(zones,protectedMode).map(z=>[z.shape,z.operations??[],z.feather,z.colorGrade]));
export function zoneColorUniforms(zones:ZoneScene,protectedMode=false){
 return colorZones(zones,protectedMode).flatMap((z,i)=>{const g=z.colorGrade!;return [{name:"zoneGrade"+i,value:{x:g.brightness/100,y:g.contrast/100,z:g.saturation/100,w:g.strength/100}},{name:"zoneTint"+i,value:colorChannels(g.tint)},{name:"zoneDetail"+i,value:{x:(g.hue??0)*Math.PI/180,y:(g.grain??0)/100}},{name:"zoneExtra"+i,value:colorExtraUniform(g)}];});
}
export function zoneColorPlan(zones:ZoneScene,protectedMode=false){
 const active=colorZones(zones,protectedMode);
 const declarations=active.map((_,i)=>"uniform vec4 zoneGrade"+i+"; uniform vec3 zoneTint"+i+"; uniform vec2 zoneDetail"+i+"; uniform vec3 zoneExtra"+i+";").join("\n");
 const masks=active.map((z,i)=>maskFunction("zoneColorMask"+i,zoneStrokes(z),z.feather)).join("\n");
 const uniforms=zoneColorUniforms(zones,protectedMode);
 // Blend each explicit local grade against the same global result.
 // Later painted zones override earlier ones (including neutral grades).
 const apply=active.length?"vec3 localBase=graded;\n"+active.map((_,i)=>`{float mask=zoneColorMask${i}(coord); if(mask>0.001)graded=mix(graded,applyColorGrade(localBase,zoneGrade${i},zoneTint${i},zoneDetail${i},zoneExtra${i},screen),mask);}`).join("\n"):"";
 return {declarations,masks,uniforms,apply,active:active.length>0};
}
