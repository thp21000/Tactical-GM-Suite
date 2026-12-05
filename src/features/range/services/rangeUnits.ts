import type { ParsedGridScale, RangeDistanceUnit, RangeMeasurement, RangeGridInfo } from "../rangeTypes";

export const rangeUnits:readonly RangeDistanceUnit[]=["grid","feet","meters","pixels"];
export function parseGridScale(rawScale?: string): ParsedGridScale {
  const raw=rawScale??"";
  const match=raw.trim().toLowerCase().replace(",",".").match(/^([0-9]+(?:\.[0-9]+)?)\s*(ft|feet|foot|m|meter|meters|metres|mètres|metre|mètre)$/);
  if(!match)return {raw,unit:"unknown",value:0};
  const value=Number(match[1]);
  if(!Number.isFinite(value)||value<=0)return {raw,unit:"unknown",value:0};
  return {raw,unit:match[2].startsWith("m")?"meters":"feet",value};
}
export function validDpi(dpi:unknown):dpi is number{return typeof dpi==="number"&&Number.isFinite(dpi)&&dpi>0;}
export function convertGridToFeet(grid:number|undefined,scale:ParsedGridScale):number|undefined{
  if(grid===undefined||scale.unit==="unknown")return undefined;
  return grid*scale.value*(scale.unit==="meters"?1/0.3048:1);
}
export function convertGridToMeters(grid:number|undefined,scale:ParsedGridScale):number|undefined{
  if(grid===undefined||scale.unit==="unknown")return undefined;
  return grid*scale.value*(scale.unit==="feet"?0.3048:1);
}
export function distanceInUnit(m:RangeMeasurement,unit:RangeDistanceUnit):number|undefined{
  return unit==="pixels"?m.distancePixels:unit==="grid"?m.distanceGrid:unit==="feet"?m.distanceFeet:m.distanceMeters;
}
export function unitToPixels(value:number,unit:RangeDistanceUnit,grid:RangeGridInfo):number|undefined{
  if(!Number.isFinite(value)||value<0)return undefined;
  if(unit==="pixels")return value;
  if(!validDpi(grid.dpi))return undefined;
  if(unit==="grid")return value*grid.dpi;
  const scale=parseGridScale(grid.rawScale);
  const perCell=unit==="feet"?convertGridToFeet(1,scale):convertGridToMeters(1,scale);
  return perCell!==undefined&&perCell>0?value/perCell*grid.dpi:undefined;
}
export function formatNumber(value:number,locale="fr"):string{
  return new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(value);
}
export function formatDistance(m:RangeMeasurement,unit:RangeDistanceUnit,locale="fr"):string{
  const v=distanceInUnit(m,unit);
  if(v===undefined)return "—";
  return formatNumber(v,locale)+" "+({grid:locale==="fr"?"cases":"cells",feet:"ft",meters:"m",pixels:"px"}[unit]);
}
