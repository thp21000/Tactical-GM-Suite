import {parseLight,type LightSource,type LightPoint} from "./lightModel.ts";
import {unitToPixels} from "../range/services/rangeUnits.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
export type LightHandle="move"|"bright"|"outer"|"direction";
export type LightEditSnapshot={source:LightSource;position:LightPoint;rotation:number;grid:RangeGridInfo};
export const lightEditKey=(room:string)=>"fr.quentin.tactical-gm-suite/environment/lightEdit/"+room;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function lightHandles(s:LightEditSnapshot){
 const {source:l,position:p,rotation,grid}=s,bright=unitToPixels(l.bright,l.unit,grid),outer=unitToPixels(l.outer,l.unit,grid);
 if(bright===undefined||outer===undefined||outer<=0||!Number.isFinite(outer)||outer>1000000||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(rotation))return [];
 const direction=(l.direction+rotation)*Math.PI/180;
 const at=(d:number,a:number)=>({x:p.x+d*Math.sin(a),y:p.y-d*Math.cos(a)});
 const handles:{kind:LightHandle;point:LightPoint}[]=[{kind:"bright",point:at(bright,direction-Math.PI/2)},{kind:"outer",point:at(outer,direction+Math.PI/2)}];
 if(l.shape==="cone")handles.push({kind:"direction",point:at(outer,direction)});
 if(l.anchor.kind==="fixed")handles.push({kind:"move",point:p});
 return handles;
}
export function editLightHandle(s:LightEditSnapshot,kind:LightHandle,p:LightPoint):LightSource|null{
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
 const l=s.source,dx=p.x-s.position.x,dy=p.y-s.position.y,d=Math.hypot(dx,dy);
 if(kind==="move")return l.anchor.kind==="fixed"?parseLight({...l,anchor:{kind:"fixed",...p}}):null;
 if(kind==="direction")return l.shape==="cone"&&d>.01?parseLight({...l,direction:((Math.atan2(dx,-dy)*180/Math.PI-s.rotation)%360+360)%360}):null;
 const unit=unitToPixels(1,l.unit,s.grid);if(!unit||!Number.isFinite(unit))return null;
 const radius=Math.round(d/unit*10)/10;
 return parseLight({...l,...(kind==="bright"?{bright:clamp(radius,0,l.outer)}:{outer:clamp(radius,Math.max(.1,l.bright),500)})});
}
