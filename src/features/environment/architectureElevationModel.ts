// Nonnegative SDK fog elevations only: negative zIndex has different static-fog semantics.
export const MAX_VISION_ELEVATION=20;
export const VISION_ELEVATIONS=Array.from({length:MAX_VISION_ELEVATION+1},(_,i)=>i);
export function validVisionElevation(value:unknown):value is number{
 return typeof value==="number"&&Number.isInteger(value)&&value>=0&&value<=MAX_VISION_ELEVATION;
}
export function elevationOf(value:{elevation?:number}){return validVisionElevation(value.elevation)?value.elevation:0;}
export const architectureElevationKey=(room:string)=>"fr.quentin.tactical-gm-suite/architecture-edit-elevation/"+room;
export function parseEditElevation(raw:string|null){if(raw===null||raw.trim()==="")return 0;const n=Number(raw);return validVisionElevation(n)?n:0;}
// Unknown and negative foreign wall heights must not be interpreted as lower
// native elevations. They conservatively remain in the diagnostic wall list.
export function wallsAtElevation<T extends {elevation?:number}>(walls:T[]|null,elevation:number):T[]|null{
 if(walls===null)return null;
 return walls.filter(w=>!validVisionElevation(w.elevation)||w.elevation>=elevation);
}
