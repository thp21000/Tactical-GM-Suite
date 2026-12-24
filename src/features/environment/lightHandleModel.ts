import {areaProjection,diskLightOrigin} from "./lightAreaModel.ts";
import {lightFxSettings,widestLightFx,lightEffects,lightFxFields} from "./lightFxModel.ts";
import {parseLight,lineLightOrigin,type LightSource,type LightPoint} from "./lightModel.ts";
import {unitToPixels} from "../range/services/rangeUnits.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
export type LightHandle="move"|"bright"|"outer"|"direction"|"length"|"lengthStart"|"lengthEnd"|"fx";
export type LightEditSnapshot={source:LightSource;position:LightPoint;rotation:number;grid:RangeGridInfo};
export const lightEditKey=(room:string)=>"fr.quentin.tactical-gm-suite/environment/lightEdit/"+room;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function lightHandles(s:LightEditSnapshot){
 const {source:l,position:p,rotation,grid}=s,bright=unitToPixels(l.bright,l.unit,grid),outer=unitToPixels(l.outer,l.unit,grid);
 if(bright===undefined||outer===undefined||outer<=0||!Number.isFinite(outer)||outer>1000000||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(rotation))return [];
 const direction=(l.direction+rotation)*Math.PI/180;
 const at=(d:number,a:number)=>({x:p.x+d*Math.sin(a),y:p.y-d*Math.cos(a)});
 const aperture=l.projection==="windowBeam"||l.projection==="wall"&&l.length!==undefined;
 const half=areaProjection(l.projection)||aperture?(unitToPixels(l.length??0,l.unit,grid)??0)/2:0;
 const handles:{kind:LightHandle;point:LightPoint}[]=l.projection==="hearth"?[{kind:"bright",point:at(half+bright,direction-Math.PI/2)},{kind:"outer",point:at(half+outer,direction+Math.PI/2)}]:aperture?[{kind:"bright",point:{x:p.x-half*Math.cos(direction)+bright*Math.sin(direction),y:p.y-half*Math.sin(direction)-bright*Math.cos(direction)}},{kind:"outer",point:at(outer,direction)}]:[{kind:"bright",point:at(bright,direction-Math.PI/2)},{kind:"outer",point:at(outer,direction+Math.PI/2)}];
 if(l.shape==="cone")handles.push({kind:"direction",point:at(aperture?outer+Math.max(half*.25,outer*.15):outer,direction)});
 if((areaProjection(l.projection)||aperture)&&half>0){handles.push({kind:"length",point:at(half,direction+Math.PI/2)});handles.push({kind:"lengthStart",point:at(half,direction-Math.PI/2)});}
 if(l.projection==="line"){const length=unitToPixels(l.length??0,l.unit,grid);if(length&&Number.isFinite(length)){handles.push({kind:"length",point:at(length/2,direction)});handles.push({kind:"lengthStart",point:at(length/2,direction+Math.PI)});handles.push({kind:"direction",point:at(length/2+outer,direction)});}}
 const fx=widestLightFx(l);
 if(fx){
  const radius=outer*lightFxSettings(fx,l.color).radius/100;
  const half=l.projection==="line"||areaProjection(l.projection)||aperture?(unitToPixels(l.length??0,l.unit,grid)??0)/2:0;
  handles.push({kind:"fx",point:l.projection==="hearth"?at(half+radius,direction+Math.PI*.75):aperture?{x:p.x+half*Math.cos(direction)+radius*Math.sin(direction),y:p.y+half*Math.sin(direction)-radius*Math.cos(direction)}:l.projection==="line"?at(half+radius,direction+Math.PI):at(radius,direction+(l.shape==="cone"?l.coneAngle*Math.PI/540:Math.PI*.75))});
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
 const radiusOrigin=l.projection==="hearth"?diskLightOrigin(s.position,(l.length??0)*unit/2,p):(l.projection==="windowBeam"||l.projection==="wall"&&l.length!==undefined)?lineLightOrigin(s.position,l.direction+s.rotation+90,(l.length??0)*unit/2,p):s.position;
 if(kind==="fx"){
  const origin=l.projection==="line"?lineLightOrigin(s.position,l.direction+s.rotation,(l.length??0)*unit/2,p):radiusOrigin;
  const distance=Math.hypot(p.x-origin.x,p.y-origin.y);
  const fx=widestLightFx(l);return fx?parseLight({...l,...lightFxFields(lightEffects(l).map(f=>f.kind===fx.kind?{...f,radius:clamp(Math.round(distance/(unit*l.outer)*100),10,100)}:f))}):null;
 }
 if(kind==="length"||kind==="lengthStart"||kind==="lengthEnd"){
  if(l.projection!=="line"&&!areaProjection(l.projection)&&!(l.projection==="wall"&&l.length!==undefined))return null;
  // Resize symmetrically around the anchor. Token-attached emitters never move their carrier.
  return parseLight({...l,length:clamp(Math.round(d*2/unit*10)/10,.1,500)});
 }
 const radius=Math.round(Math.hypot(p.x-radiusOrigin.x,p.y-radiusOrigin.y)/unit*10)/10;
 return parseLight({...l,...(kind==="bright"?{bright:clamp(radius,0,l.outer)}:{outer:clamp(radius,Math.max(.1,l.bright),500)})});
}

// Outline in world coordinates, used only for the GM's editing guides.
export function lightGuidePoints(s:LightEditSnapshot,radius:number):LightPoint[]{
 const {source:l,position:p,rotation,grid}=s;
 if(!Number.isFinite(radius)||radius<=0)return [];
 const direction=(l.direction+rotation)*Math.PI/180;
 const at=(d:number,a:number,offset=0)=>({x:p.x+d*Math.sin(a)+offset*Math.sin(direction),y:p.y-d*Math.cos(a)-offset*Math.cos(direction)});
 if(l.projection==="hearth"){const length=unitToPixels(l.length??0,l.unit,grid);if(!length)return [];return Array.from({length:64},(_,i)=>at(radius+length/2,i*2*Math.PI/64));}
 if(l.projection==="windowBeam"||l.projection==="wall"&&l.length!==undefined){const length=unitToPixels(l.length??0,l.unit,grid);if(!length)return [];const half=length/2,edge=(a:number,offset:number)=>({x:p.x+radius*Math.sin(a)+offset*Math.cos(direction),y:p.y-radius*Math.cos(a)+offset*Math.sin(direction)});return [...Array.from({length:17},(_,i)=>edge(direction-Math.PI/2+i*Math.PI/32,-half)),...Array.from({length:17},(_,i)=>edge(direction+i*Math.PI/32,half))];}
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
