import type {SolarGrade,SolarHours} from "./solarModel.ts";
type RGB=[number,number,number];
const clamp=(v:number,min=0,max=1)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):min;
const mix=(a:RGB,b:RGB,t:number):RGB=>{
 const p=clamp(t),e=p*p*(3-2*p);
 return [a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*e,a[2]+(b[2]-a[2])*e];
};
const DAY:RGB=[1,1,1],DAWN:RGB=[1,.72,.42],DUSK:RGB=[1,.53,.20],BLUE:RGB=[.38,.58,1],NIGHT:RGB=[.24,.39,1];
// Default artistic chromatic cycle. Time is circular; compress shoulders
// in exceptionally short days/nights instead of overlapping transitions.
// Brightness and rules phases are intentionally calculated elsewhere.
export function naturalSolarTint(hour:number,hours:SolarHours):RGB{
 const {sunrise,sunset}=hours;
 const h=Number.isFinite(hour)?((hour%24)+24)%24:12;
 const dayLength=sunset-sunrise,nightLength=24-dayLength;
 if(h>=sunrise&&h<=sunset){
  const shoulder=Math.min(1.5,dayLength/2);
  if(h-sunrise<shoulder)return mix(DAWN,DAY,(h-sunrise)/shoulder);
  if(sunset-h<shoulder)return mix(DUSK,DAY,(sunset-h)/shoulder);
  return [...DAY];
 }
 const sinceSet=(h-sunset+24)%24,toRise=(sunrise-h+24)%24;
 const afterSunset=sinceSet<=toRise,d=afterSunset?sinceSet:toRise;
 const shoulder=Math.min(1.5,nightLength/2),blueAt=shoulder*.44;
 if(d<blueAt)return mix(afterSunset?DUSK:DAWN,BLUE,d/blueAt);
 if(d<shoulder)return mix(BLUE,NIGHT,(d-blueAt)/(shoulder-blueAt));
 return [...NIGHT];
}
type AtmosphereGrade=Pick<SolarGrade,"brightness"|"tint">;
// Native fog is a strict independent mask. Use bounded colored source-over
// instead of scene sampling or a destination-dependent blend. Luminance and
// chroma drive independent contributions so golden hour remains visible even
// while the calendar's scalar brightness is still near full daylight.
export function nativeAmbientColor(grade:AtmosphereGrade|null){
 if(!grade)return {rgb:{x:0,y:0,z:0},alpha:0};
 const brightness=clamp(grade.brightness);
 const tint=grade.tint.map(v=>clamp(v)) as RGB;
 const max=Math.max(...tint),min=Math.min(...tint);
 const chroma=max>0?(max-min)/max:0;
 const luminance=.2126*tint[0]+.7152*tint[1]+.0722*tint[2];
 const warmth=Math.max(0,tint[0]-tint[2]);
 // Dark blue nights stay dark; warm sunlight gets a brighter amber cast.
 const level=.04+.24*brightness+.25*warmth*brightness;
 const scale=level/Math.max(.05,luminance);
 const rgb={x:clamp(tint[0]*scale,.015,1),y:clamp(tint[1]*scale,.015,1),z:clamp(tint[2]*scale,.015,1)};
 const alpha=Math.min(.72,Math.max((1-brightness)*.95,chroma*.48));
 return {rgb,alpha};
}
// Preview only: composite the same ambient tint over neutral gray.
// The map's actual colors, light relief and fog are not represented.
export function solarAtmosphereSwatch(grade:AtmosphereGrade){
 const {rgb,alpha}=nativeAmbientColor(grade);
 return "rgb("+[rgb.x,rgb.y,rgb.z].map(c=>Math.round(255*(.62*(1-alpha)+c*alpha))).join(",")+")";
}
