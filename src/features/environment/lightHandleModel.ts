import {moveLightBy} from "./lightNativeControlModel.ts";
import {beamSpot} from "./lightBeamMotion.ts";
import {areaProjection,diskLightOrigin} from "./lightAreaModel.ts";
import {lightFxSettings,widestLightFx,lightEffects,lightFxFields} from "./lightFxModel.ts";
import {parseLight,lineLightOrigin,type LightSource,type LightPoint} from "./lightModel.ts";
import {unitToPixels} from "../range/services/rangeUnits.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
export type LightHandle="move"|"bright"|"outer"|"direction"|"length"|"lengthStart"|"lengthEnd"|"fx"|"angle"|"spotReach"|"spotRadius";
export type LightEditSnapshot={source:LightSource;position:LightPoint;rotation:number;grid:RangeGridInfo};
export const lightEditKey=(room:string)=>"fr.quentin.tactical-gm-suite/environment/lightEdit/"+room;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function lightHandles(s:LightEditSnapshot){
 const {source:l,position:p,rotation,grid}=s,bright=unitToPixels(l.bright,l.unit,grid),outer=unitToPixels(l.outer,l.unit,grid);
 if(bright===undefined||outer===undefined||outer<=0||!Number.isFinite(outer)||outer>1000000||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(rotation))return [];
 const direction=(l.direction+rotation)*Math.PI/180;
 const at=(d:number,a:number)=>({x:p.x+d*Math.sin(a),y:p.y-d*Math.cos(a)});
 const aperture=l.projection==="windowBeam"||l.projection==="wall"&&l.length!==undefined;
 const half=l.projection==="line"||areaProjection(l.projection)||aperture?(unitToPixels(l.length??0,l.unit,grid)??0)/2:0;
 const side=l.shape==="cone"?l.coneAngle*Math.PI/540:Math.PI/2;
 const handles:{kind:LightHandle;point:LightPoint}[]=l.projection==="hearth"?[{kind:"bright",point:at(half+bright,direction-Math.PI/2)},{kind:"outer",point:at(half+outer,direction+Math.PI/2)}]:aperture?[{kind:"bright",point:{x:p.x-half*Math.cos(direction)+bright*Math.sin(direction),y:p.y-half*Math.sin(direction)-bright*Math.cos(direction)}},{kind:"outer",point:at(outer,direction)}]:[{kind:"bright",point:at(bright,direction-side)},{kind:"outer",point:at(outer,direction+side)}];
 if(l.shape==="cone"){
  handles.push({kind:"direction",point:at(outer+Math.max(half*.25,outer*.18),direction)});
  if(l.projection!=="wall"&&l.projection!=="windowBeam")handles.push({kind:"angle",point:at(outer,direction-l.coneAngle*Math.PI/360)});
 }
 if(l.projection==="searchBeam"&&l.beamMotion){const spot=beamSpot(outer,l.beamMotion),center=at(spot.distance,direction);handles.push({kind:"spotReach",point:center},{kind:"spotRadius",point:{x:center.x+spot.radius*Math.cos(direction),y:center.y+spot.radius*Math.sin(direction)}});}
 if((areaProjection(l.projection)||aperture)&&half>0){handles.push({kind:"length",point:at(half,direction+Math.PI/2)});handles.push({kind:"lengthStart",point:at(half,direction-Math.PI/2)});}
 if(l.projection==="line"){const length=unitToPixels(l.length??0,l.unit,grid);if(length&&Number.isFinite(length)){handles.push({kind:"length",point:at(length/2,direction)});handles.push({kind:"lengthStart",point:at(length/2,direction+Math.PI)});handles.push({kind:"direction",point:at(length/2+outer,direction)});}}
 const fx=widestLightFx(l);
 if(fx){
  const radius=outer*lightFxSettings(fx,l.color).radius/100;
  const half=l.projection==="line"||areaProjection(l.projection)||aperture?(unitToPixels(l.length??0,l.unit,grid)??0)/2:0;
  handles.push({kind:"fx",point:l.projection==="hearth"?at(half+radius,direction+Math.PI*.75):aperture?{x:p.x+half*Math.cos(direction)+radius*Math.sin(direction),y:p.y+half*Math.sin(direction)-radius*Math.cos(direction)}:l.projection==="line"?at(half+radius,direction+Math.PI):at(radius,direction+(l.shape==="cone"?l.coneAngle*Math.PI/540:Math.PI*.75))});
 }
 if(l.anchor.kind!=="shape")handles.push({kind:"move",point:p});
 return handles;
}
export function editLightHandle(s:LightEditSnapshot,kind:LightHandle,p:LightPoint):LightSource|null{
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
 const l=s.source,dx=p.x-s.position.x,dy=p.y-s.position.y,d=Math.hypot(dx,dy);
 if(kind==="move")return moveLightBy(l,{x:dx,y:dy});
 if(kind==="angle"){
  if(l.shape!=="cone"||l.projection==="wall"||l.projection==="windowBeam"||d<=.01)return null;
  const offset=((Math.atan2(dx,-dy)*180/Math.PI-l.direction-s.rotation+540)%360)-180;
  return parseLight({...l,coneAngle:clamp(Math.round(Math.abs(offset)*20)/10,5,180)});
 }
 if(kind==="direction")return (l.shape==="cone"||l.projection==="line")&&d>.01?parseLight({...l,direction:((Math.atan2(dx,-dy)*180/Math.PI-s.rotation)%360+360)%360}):null;
 const unit=unitToPixels(1,l.unit,s.grid);if(!unit||!Number.isFinite(unit))return null;
 if((kind==="spotReach"||kind==="spotRadius")&&l.projection==="searchBeam"&&l.beamMotion){
  const a=(l.direction+s.rotation)*Math.PI/180,outer=l.outer*unit,spot=beamSpot(outer,l.beamMotion);
  const along=dx*Math.sin(a)-dy*Math.cos(a),across=dx*Math.cos(a)+dy*Math.sin(a);
  const change=kind==="spotReach"?{reach:clamp(Math.round(along/outer*100),20,Math.min(95,100-l.beamMotion.spot))}:{spot:clamp(Math.round(Math.abs(across)/outer*100),3,Math.min(35,100-l.beamMotion.reach))};
  return parseLight({...l,beamMotion:{...l.beamMotion,...change}});
 }
 const radiusOrigin=l.projection==="line"?lineLightOrigin(s.position,l.direction+s.rotation,(l.length??0)*unit/2,p):l.projection==="hearth"?diskLightOrigin(s.position,(l.length??0)*unit/2,p):(l.projection==="windowBeam"||l.projection==="wall"&&l.length!==undefined)?lineLightOrigin(s.position,l.direction+s.rotation+90,(l.length??0)*unit/2,p):s.position;
 if(kind==="fx"){
  const origin=l.projection==="line"?lineLightOrigin(s.position,l.direction+s.rotation,(l.length??0)*unit/2,p):radiusOrigin;
  const distance=Math.hypot(p.x-origin.x,p.y-origin.y);
  const fx=widestLightFx(l);return fx?parseLight({...l,...lightFxFields(lightEffects(l).map(f=>f.kind===fx.kind?{...f,radius:clamp(Math.round(distance/(unit*l.outer)*100),10,100)}:f))}):null;
 }
 if(kind==="length"||kind==="lengthStart"||kind==="lengthEnd"){
  if(l.projection!=="line"&&!areaProjection(l.projection)&&!(l.projection==="wall"&&l.length!==undefined))return null;
  // Resize symmetrically around the anchor. Token-attached emitters never move their carrier.
  const axis=(l.direction+s.rotation+(l.projection==="line"?0:90))*Math.PI/180;
  const projected=l.projection==="hearth"?d:Math.abs(dx*Math.sin(axis)-dy*Math.cos(axis));
  return parseLight({...l,length:clamp(Math.round(projected*2/unit*10)/10,.1,500)});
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

// Guide the actual nominal native source (before wall clipping), without
// pretending the SDK's visibility polygon or attenuation pixels are known.
export function nativeLightGuidePoints(position:LightPoint,rotation:number,angle:number,radius:number):LightPoint[]{
 if(![position.x,position.y,rotation,angle,radius].every(Number.isFinite)||radius<=0||angle<=0||angle>360)return [];
 const direction=rotation*Math.PI/180,at=(a:number)=>({x:position.x+radius*Math.sin(a),y:position.y-radius*Math.cos(a)});
 if(angle===360)return Array.from({length:64},(_,i)=>at(i*2*Math.PI/64));
 const half=angle*Math.PI/360;
 return [position,...Array.from({length:33},(_,i)=>at(direction-half+i*half/16))];
}
export function searchSpotGuide(s:LightEditSnapshot):LightPoint[]{
 const l=s.source,outer=unitToPixels(l.outer,l.unit,s.grid);
 if(l.projection!=="searchBeam"||!l.beamMotion||!outer)return [];
 const spot=beamSpot(outer,l.beamMotion),a=(l.direction+s.rotation)*Math.PI/180;
 return nativeLightGuidePoints({x:s.position.x+Math.sin(a)*spot.distance,y:s.position.y-Math.cos(a)*spot.distance},0,360,spot.radius);
}
// Retain the pointer offset so grabbing the edge of a handle does not
// instantly change the stored range or position.
export function lightDragPoint(handle:LightPoint,start:LightPoint,pointer:LightPoint):LightPoint{
 return {x:handle.x+pointer.x-start.x,y:handle.y+pointer.y-start.y};
}
