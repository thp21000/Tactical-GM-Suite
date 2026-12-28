import {lightCullRadius} from "./lightSpatialCulling.ts";
import type {ResolvedLight,LightPoint} from "./lightModel.ts";
export type SolarBounds={min:LightPoint;max:LightPoint};
export type BoundedSolarPlan={position:LightPoint;width:number;height:number;map:SolarBounds|null};
const MAX_EXTENT=32768,MAX_COORD=1000000;
export function validSolarBounds(value:SolarBounds|null|undefined):value is SolarBounds{
 return !!value&&[value.min.x,value.min.y,value.max.x,value.max.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=MAX_COORD)&&value.max.x>value.min.x&&value.max.y>value.min.y;
}
// One finite world-space rectangle, independent of the camera or fog mask.
// Without a visible map, only the light footprint is drawn: never paint
// ambient darkness over the infinite empty canvas.
export function planBoundedSolar(map:SolarBounds|null,lights:readonly ResolvedLight[]):BoundedSolarPlan|null{
 const validMap=validSolarBounds(map)?map:null;
 let minX=validMap?.min.x??Infinity,minY=validMap?.min.y??Infinity,maxX=validMap?.max.x??-Infinity,maxY=validMap?.max.y??-Infinity;
 for(const light of lights){
  const r=lightCullRadius(light),p=light.position;
  if(![r,p.x,p.y].every(Number.isFinite)||r<=0)continue;
  minX=Math.min(minX,p.x-r);minY=Math.min(minY,p.y-r);maxX=Math.max(maxX,p.x+r);maxY=Math.max(maxY,p.y+r);
 }
 const bounds={min:{x:Math.floor(minX),y:Math.floor(minY)},max:{x:Math.ceil(maxX),y:Math.ceil(maxY)}};
 if(!validSolarBounds(bounds))return null;
 const width=bounds.max.x-bounds.min.x,height=bounds.max.y-bounds.min.y;
 if(width>MAX_EXTENT||height>MAX_EXTENT)return null;
 return {position:bounds.min,width,height,map:validMap};
}
export function boundedSolarUniforms(plan:BoundedSolarPlan){
 return [{name:"mapPresent",value:plan.map?1:0},{name:"mapMin",value:plan.map?.min??{x:0,y:0}},{name:"mapMax",value:plan.map?.max??{x:0,y:0}}];
}
