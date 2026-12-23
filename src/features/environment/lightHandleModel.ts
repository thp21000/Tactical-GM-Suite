import {lightFxSettings} from "./lightFxModel.ts";
import {parseLight,lineLightOrigin,type LightSource,type LightPoint} from "./lightModel.ts";
import {unitToPixels} from "../range/services/rangeUnits.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
export type LightHandle="move"|"bright"|"outer"|"direction"|"length"|"fx";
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
 if(l.projection==="line"){const length=unitToPixels(l.length??0,l.unit,grid);if(length&&Number.isFinite(length)){handles.push({kind:"length",point:at(length/2,direction)});handles.push({kind:"direction",point:at(length/2+outer,direction)});}}
 if(l.fx?.enabled){
  const radius=outer*lightFxSettings(l.fx,l.color).radius/100;
  const half=l.projection==="line"?(unitToPixels(l.length??0,l.unit,grid)??0)/2:0;
  handles.push({kind:"fx",point:l.projection==="line"?at(half+radius,direction+Math.PI):at(radius,direction+(l.shape==="cone"?l.coneAngle*Math.PI/540:Math.PI*.75))});
 }
 if(l.anchor.kind==="fixed")handles.push({kind:"move",point:p});
 return handles;
}
export function editLightHandle(s:LightEditSnapshot,kind:LightHandle,p:LightPoint):LightSource|null{
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
 const l=s.source,dx=p.x-s.position.x,dy=p.y-s.position.y,d=Math.hypot(dx,dy);
 if(kind==="move")return l.anchor.kind==="fixed"?parseLight({...l,anchor:{kind:"fixed",...p}}):null;
 if(kind==="direction")return (l.shape==="cone"||l.projection==="line")&&d>.01?parseLight({...l,direction:((Math.atan2(dx,-dy)*180/Math.PI-s.rotation)%360+360)%360}):null;
 const unit=unitToPixels(1,l.unit,s.grid);if(!unit||!Number.isFinite(unit))return null;
 if(kind==="fx"){
  const origin=l.projection==="line"?lineLightOrigin(s.position,l.direction+s.rotation,(l.length??0)*unit/2,p):s.position;
  const distance=Math.hypot(p.x-origin.x,p.y-origin.y);
  return l.fx?.enabled?parseLight({...l,fx:{...l.fx,radius:clamp(Math.round(distance/(unit*l.outer)*100),10,100)}}):null;
 }
 if(kind==="length")return l.projection==="line"?parseLight({...l,length:clamp(Math.round(d*2/unit*10)/10,.1,500)}):null;
 const radius=Math.round(d/unit*10)/10;
 return parseLight({...l,...(kind==="bright"?{bright:clamp(radius,0,l.outer)}:{outer:clamp(radius,Math.max(.1,l.bright),500)})});
}

// Outline in world coordinates, used only for the GM's editing guides.
export function lightGuidePoints(s:LightEditSnapshot,radius:number):LightPoint[]{
 const {source:l,position:p,rotation,grid}=s;
 if(!Number.isFinite(radius)||radius<=0)return [];
 const direction=(l.direction+rotation)*Math.PI/180;
 const at=(d:number,a:number,offset=0)=>({x:p.x+d*Math.sin(a)+offset*Math.sin(direction),y:p.y-d*Math.cos(a)-offset*Math.cos(direction)});
 if(l.projection==="line"){
  const length=unitToPixels(l.length??0,l.unit,grid);if(!length)return [];
  const half=length/2;
  return [...Array.from({length:25},(_,i)=>at(radius,direction-Math.PI/2+i*Math.PI/24,half)),...Array.from({length:25},(_,i)=>at(radius,direction+Math.PI/2+i*Math.PI/24,-half))];
 }
 if(l.shape==="cone"){
  const a=l.coneAngle*Math.PI/180;
  return [p,...Array.from({length:33},(_,i)=>at(radius,direction-a/2+i*a/32))];
 }
 return Array.from({length:64},(_,i)=>at(radius,i*2*Math.PI/64));
}
