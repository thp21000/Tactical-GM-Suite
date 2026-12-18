import {parseZoneWeatherProfile,localWeatherGroups,MAX_LOCAL_WEATHER_GROUPS} from "./zoneWeatherModel.ts";
import type {WeatherScene} from "./weatherSceneModel.ts";
import {simplifyStroke,type Stroke} from "./vendor/tempest/render/mask.ts";
import {parseZoneColorGrade,type ZoneColorGrade} from "./colorGradeModel.ts";
import {parseZoneMapAnchor,type ZoneMapAnchor} from "./zoneMapAnchorModel.ts";
import {parseZoneFx,type ZoneFx} from "./environmentFxModel.ts";
export const ZONE_SCENE_KEY="fr.quentin.tactical-gm-suite/environment/zones";
export const LOCAL_ZONE_OUTLINES="fr.quentin.tactical-gm-suite/environment/zoneOutlines";
export const MAX_ZONES=8,MAX_VERTICES=32,ZONE_BYTES=7000,MAX_ZONE_OPERATIONS=24,MAX_ZONE_SEGMENTS=96,MAX_SCENE_SEGMENTS=240,MAX_BRUSH_POINTS=33;
export type ZonePoint={x:number;y:number};
export type ZoneShape={k:"rect";x:number;y:number;w:number;h:number}|{k:"circle";x:number;y:number;r:number}|{k:"poly";p:number[]};
export type BrushShape={k:"brush";p:number[];r:number};
export type PaintedShape=ZoneShape|BrushShape;
export type ZoneOperation={shape:PaintedShape;erase?:true;feather?:number};
export type ZoneWeather="inherit"|"none"|"rain"|"snow"|"fog"|"custom";
export type ZoneLight="inherit"|"neutral"|"dim"|"dark";
export type ZoneRuleLight="inherit"|"bright"|"dim"|"dark";
export type ZoneDarkness="block"|"clear";
export type EnvironmentZone={id:string;name:string;enabled:boolean;shape:ZoneShape;operations?:ZoneOperation[];weather:ZoneWeather;weatherProfile?:WeatherScene;light:ZoneLight;ruleLight?:ZoneRuleLight;darkness?:ZoneDarkness;fx?:ZoneFx;colorGrade?:ZoneColorGrade;feather:number;mapAnchor?:ZoneMapAnchor};
export type ZoneScene={v:1;zones:EnvironmentZone[]};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const num=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const coord=(x:unknown):x is number=>num(x,-1000000,1000000);
const round=(x:number)=>Math.round(x*10)/10;
const weather=["inherit","none","rain","snow","fog","custom"] as const;
const light=["inherit","neutral","dim","dark"] as const;
export const emptyZones=():ZoneScene=>({v:1,zones:[]});
function polygonArea(p:number[]){
 let a=0;
 for(let i=0;i<p.length;i+=2){const j=(i+2)%p.length;a+=p[i]*p[j+1]-p[j]*p[i+1];}
 return Math.abs(a/2);
}
export function parseZoneShape(x:unknown):ZoneShape|null{
 if(!record(x))return null;
 if(x.k==="rect"&&coord(x.x)&&coord(x.y)&&num(x.w,2,1000000)&&num(x.h,2,1000000)&&coord(x.x+x.w)&&coord(x.y+x.h))return {k:"rect",x:round(x.x),y:round(x.y),w:round(x.w),h:round(x.h)};
 if(x.k==="circle"&&coord(x.x)&&coord(x.y)&&num(x.r,1,500000)&&coord(x.x-x.r)&&coord(x.x+x.r)&&coord(x.y-x.r)&&coord(x.y+x.r))return {k:"circle",x:round(x.x),y:round(x.y),r:round(x.r)};
 if(x.k==="poly"&&Array.isArray(x.p)&&x.p.length>=6&&x.p.length<=MAX_VERTICES*2&&x.p.length%2===0&&x.p.every(coord)){
  const p=x.p.map(round);
  if(polygonArea(p)<2)return null;
  if(new Set(Array.from({length:p.length/2},(_,i)=>p.slice(i*2,i*2+2).join(","))).size!==p.length/2)return null;
  return {k:"poly",p};
 }
 return null;
}
export function parsePaintedShape(x:unknown):PaintedShape|null{
 if(record(x)&&x.k==="brush"){
  if(!num(x.r,1,10000)||!Array.isArray(x.p)||x.p.length<2||x.p.length>MAX_BRUSH_POINTS*2||x.p.length%2!==0||!x.p.every(coord))return null;
  const r=round(x.r),p=x.p.map(round);
  if(p.some(v=>!coord(v-r)||!coord(v+r)))return null;
  return {k:"brush",p,r};
 }
 return parseZoneShape(x);
}
export function shapeCost(shape:PaintedShape){return shape.k==="poly"?shape.p.length/2:shape.k==="brush"?Math.max(1,shape.p.length/2-1):1;}
export function zoneCost(zone:EnvironmentZone){return shapeCost(zone.shape)+(zone.operations??[]).reduce((n,o)=>n+shapeCost(o.shape),0);}
export function zoneOperations(zone:EnvironmentZone):ZoneOperation[]{return [{shape:zone.shape},...(zone.operations??[])];}
function parseOperation(x:unknown):ZoneOperation|null{
 if(!record(x)||x.erase!==undefined&&x.erase!==true||x.feather!==undefined&&!num(x.feather,0,200))return null;
 const shape=parsePaintedShape(x.shape);if(!shape)return null;
 return {shape,...(x.erase===true?{erase:true as const}:{}),...(typeof x.feather==="number"?{feather:round(x.feather)}:{})};
}
export function zoneStrokes(zone:EnvironmentZone):Stroke[]{
 return zoneOperations(zone).flatMap((op):Stroke[]=>{
  const s=op.shape,flags={...(op.erase?{erase:true}:{}),...(op.feather!==undefined?{feather:op.feather}:{})};
  if(s.k!=="brush")return [{...s,...flags}];
  if(s.p.length===2)return [{k:"circle",x:s.p[0],y:s.p[1],r:s.r,...flags}];
  return Array.from({length:s.p.length/2-1},(_,i)=>({k:"line",x1:s.p[i*2],y1:s.p[i*2+1],x2:s.p[i*2+2],y2:s.p[i*2+3],r:s.r,...flags}));
 });
}
export function makeBrush(points:ZonePoint[],radius:number):BrushShape|null{
 if(!points.length||points.length>512||!num(radius,1,10000)||!points.every(p=>coord(p.x)&&coord(p.y)))return null;
 const simple=simplifyStroke(points,Math.max(1,radius*.12));
 // Reject complex gestures instead of silently cutting off part of the path.
 const parsed=parsePaintedShape({k:"brush",r:radius,p:simple.flatMap(p=>[p.x,p.y])});
 return parsed?.k==="brush"?parsed:null;
}
export function parseZone(x:unknown):EnvironmentZone|null{
 if(!record(x)||typeof x.id!=="string"||!x.id||x.id.length>64||typeof x.name!=="string"||!x.name.trim()||x.name.length>80||typeof x.enabled!=="boolean"||typeof x.weather!=="string"||!(weather as readonly string[]).includes(x.weather)||typeof x.light!=="string"||!(light as readonly string[]).includes(x.light)||!num(x.feather,0,200))return null;
 const shape=parseZoneShape(x.shape);if(!shape)return null;
 const mapAnchor=x.mapAnchor===undefined?undefined:parseZoneMapAnchor(x.mapAnchor);if(mapAnchor===null)return null;
 const weatherProfile=x.weather==="custom"?parseZoneWeatherProfile(x.weatherProfile):undefined;
 if(weatherProfile===null||x.weather!=="custom"&&x.weatherProfile!==undefined)return null;
 const colorGrade=x.colorGrade===undefined?undefined:parseZoneColorGrade(x.colorGrade);if(colorGrade===null)return null;
 const fx=x.fx===undefined?undefined:parseZoneFx(x.fx);if(fx===null)return null;
 if(x.ruleLight!==undefined&&(typeof x.ruleLight!=="string"||!["inherit","bright","dim","dark"].includes(x.ruleLight)))return null;
 if(x.darkness!==undefined&&x.darkness!=="block"&&x.darkness!=="clear")return null;
 let operations:ZoneOperation[]|undefined;
 if(x.operations!==undefined){
  if(!Array.isArray(x.operations)||x.operations.length>MAX_ZONE_OPERATIONS)return null;
  const parsed=x.operations.map(parseOperation);if(parsed.some(o=>!o))return null;
  operations=parsed as ZoneOperation[];
 }
 if(shapeCost(shape)+(operations??[]).reduce((n,o)=>n+shapeCost(o.shape),0)>MAX_ZONE_SEGMENTS)return null;
 return {id:x.id,name:x.name,enabled:x.enabled,shape,...(operations?.length?{operations}:{}),weather:x.weather as ZoneWeather,...(weatherProfile?{weatherProfile}:{}),light:x.light as ZoneLight,...(x.ruleLight===undefined?{}:{ruleLight:x.ruleLight as ZoneRuleLight}),...(x.darkness!==undefined?{darkness:x.darkness as ZoneDarkness}:{}),...(fx?{fx}:{}),...(colorGrade?{colorGrade}:{}),feather:round(x.feather),...(mapAnchor?{mapAnchor}:{})};
}
export function parseZones(x:unknown):ZoneScene{
 if(!record(x)||x.v!==1||!Array.isArray(x.zones)||x.zones.length>MAX_ZONES)return emptyZones();
 const zones=x.zones.map(parseZone);
 if(zones.some(z=>!z)||new Set(zones.map(z=>z?.id)).size!==zones.length)return emptyZones();
 const result:ZoneScene={v:1,zones:zones as EnvironmentZone[]};
 return localWeatherGroups(result.zones).length<=MAX_LOCAL_WEATHER_GROUPS&&result.zones.reduce((n,z)=>n+zoneCost(z),0)<=MAX_SCENE_SEGMENTS&&new TextEncoder().encode(JSON.stringify(result)).length<=ZONE_BYTES?result:emptyZones();
}
export function makeDragShape(kind:"rect"|"circle",a:ZonePoint,b:ZonePoint):ZoneShape|null{
 return parseZoneShape(kind==="rect"?{k:"rect",x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y)}:{k:"circle",x:a.x,y:a.y,r:Math.hypot(b.x-a.x,b.y-a.y)});
}
export const makePolygon=(points:ZonePoint[])=>parseZoneShape({k:"poly",p:points.flatMap(p=>[p.x,p.y])});
export function createZone(state:ZoneScene,id:string,name:string,shape:ZoneShape):ZoneScene|null{
 if(state.zones.length>=MAX_ZONES||state.zones.some(z=>z.id===id))return null;
 const zone=parseZone({id,name,shape,enabled:true,weather:"none",light:"inherit",feather:8});if(!zone)return null;
 const next=parseZones({...state,zones:[...state.zones,zone]});return next.zones.length===state.zones.length+1?next:null;
}
export function moveZone(state:ZoneScene,id:string,offset:-1|1):ZoneScene{
 const zones=[...state.zones],i=zones.findIndex(z=>z.id===id),j=i+offset;
 if(i<0||j<0||j>=zones.length)return state;
 [zones[i],zones[j]]=[zones[j],zones[i]];
 return {...state,zones};
}
export function zoneContains(shape:ZoneShape,p:ZonePoint){
 if(shape.k==="rect")return p.x>=shape.x&&p.x<=shape.x+shape.w&&p.y>=shape.y&&p.y<=shape.y+shape.h;
 if(shape.k==="circle")return Math.hypot(p.x-shape.x,p.y-shape.y)<=shape.r;
 let inside=false;
 for(let i=0,j=shape.p.length-2;i<shape.p.length;j=i,i+=2){
  const ax=shape.p[i],ay=shape.p[i+1],bx=shape.p[j],by=shape.p[j+1];
  if((ay>p.y)!==(by>p.y)&&p.x<(bx-ax)*(p.y-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside;
}
export function paintedContains(shape:PaintedShape,p:ZonePoint){
 if(shape.k!=="brush")return zoneContains(shape,p);
 for(let i=0;i<shape.p.length;i+=2){
  const ax=shape.p[i],ay=shape.p[i+1],j=Math.min(i+2,shape.p.length-2),dx=shape.p[j]-ax,dy=shape.p[j+1]-ay;
  const d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((p.x-ax)*dx+(p.y-ay)*dy)/d)):0;
  if(Math.hypot(p.x-ax-t*dx,p.y-ay-t*dy)<=shape.r)return true;
 }
 return false;
}
export function containsZone(zone:EnvironmentZone,p:ZonePoint){
 let inside=false;
 for(const op of zoneOperations(zone))if(paintedContains(op.shape,p))inside=!op.erase;
 return inside;
}
export function appendZoneOperation(state:ZoneScene,id:string,operation:ZoneOperation):ZoneScene|null{
 const op=parseOperation(operation);if(!op||!state.zones.some(z=>z.id===id))return null;
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===id?{...z,operations:[...(z.operations??[]),op]}:z)});
 return next.zones.length===state.zones.length?next:null;
}
export function replaceZoneOperation(state:ZoneScene,id:string,index:number,shape:ZoneShape):ZoneScene|null{
 const z=state.zones.find(z=>z.id===id),parsed=parseZoneShape(shape);
 if(!z||!parsed||!Number.isInteger(index)||index<0||index>(z.operations?.length??0))return null;
 const edited=index===0?{...z,shape:parsed}:{...z,operations:z.operations!.map((op,i)=>i===index-1?{...op,shape:parsed}:op)};
 const next=parseZones({...state,zones:state.zones.map(old=>old.id===id?edited:old)});
 return next.zones.length===state.zones.length?next:null;
}
export function zoneAt(state:ZoneScene,point:ZonePoint){
 const hits=state.zones.filter(z=>z.enabled&&containsZone(z,point)).reverse();
 return {weather:hits.find(z=>z.weather!=="inherit")?.weather??"inherit",light:hits.find(z=>z.light!=="inherit")?.light??"inherit"};
}

/** Last enabled explicit darkness override wins at the tested point, including painted cutouts. */
export function magicalDarknessAt(state:ZoneScene,point:ZonePoint):boolean{
 if(!Number.isFinite(point.x)||!Number.isFinite(point.y))return false;
 for(let i=state.zones.length-1;i>=0;i--){
  const z=state.zones[i];
  if(z.enabled&&z.darkness&&containsZone(z,point))return z.darkness==="block";
 }
 return false;
}

/** Partition the ray at shape boundaries; evaluate actual composite/priority membership
 * between consecutive cuts. A tangent alone does not block unless an endpoint is inside.
 * Brush capsules are split at end circles and their parallel sides. No fixed sampling step. */
export function firstMagicalDarknessDistance(state:ZoneScene,a:ZonePoint,b:ZonePoint):number|null{
 if(![a.x,a.y,b.x,b.y].every(Number.isFinite))return null;
 const active=state.zones.filter(z=>z.enabled&&z.darkness);
 if(!active.some(z=>z.darkness==="block"))return null;
 const local:ZoneScene={v:1,zones:active};
 if(magicalDarknessAt(local,a))return 0;
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 if(!Number.isFinite(len)||len===0)return null;
 const ux=dx/len,uy=dy/len,cuts=[0,len];
 const cut=(s:number)=>{if(Number.isFinite(s)&&s>0&&s<len)cuts.push(s);};
 const circle=(x:number,y:number,r:number)=>{
  const cx=x-a.x,cy=y-a.y,along=cx*ux+cy*uy,perp=cx*uy-cy*ux;
  const h=r*r-perp*perp;if(h<0)return;
  const d=Math.sqrt(h);cut(along-d);cut(along+d);
 };
 const edge=(x:number,y:number,X:number,Y:number)=>{
  const ex=X-x,ey=Y-y,den=ux*ey-uy*ex;
  if(den===0){ // Collinear overlap: vertex projections are sufficient.
   if((x-a.x)*uy-(y-a.y)*ux===0){cut((x-a.x)*ux+(y-a.y)*uy);cut((X-a.x)*ux+(Y-a.y)*uy);}
   return;
  }
  const qx=x-a.x,qy=y-a.y;
  const t=(qx*uy-qy*ux)/den;
  if(t>=0&&t<=1)cut((qx*ey-qy*ex)/den);
 };
 for(const z of active)for(const {shape:s} of zoneOperations(z)){
  if(s.k==="circle"){circle(s.x,s.y,s.r);continue;}
  if(s.k==="rect"){
   edge(s.x,s.y,s.x+s.w,s.y);edge(s.x+s.w,s.y,s.x+s.w,s.y+s.h);
   edge(s.x+s.w,s.y+s.h,s.x,s.y+s.h);edge(s.x,s.y+s.h,s.x,s.y);continue;
  }
  if(s.k==="poly"){for(let i=0;i<s.p.length;i+=2){const j=(i+2)%s.p.length;edge(s.p[i],s.p[i+1],s.p[j],s.p[j+1]);}continue;}
  for(let i=0;i<s.p.length;i+=2){
   const x=s.p[i],y=s.p[i+1];circle(x,y,s.r);
   if(i+2>=s.p.length)continue;
   const X=s.p[i+2],Y=s.p[i+3],n=Math.hypot(X-x,Y-y);if(!n)continue;
   const ox=-(Y-y)/n*s.r,oy=(X-x)/n*s.r;
   edge(x+ox,y+oy,X+ox,Y+oy);edge(x-ox,y-oy,X-ox,Y-oy);
  }
 }
 cuts.sort((x,y)=>x-y);
 for(let i=1;i<cuts.length;i++){
  if(cuts[i]<=cuts[i-1])continue;
  const mid=cuts[i-1]+(cuts[i]-cuts[i-1])/2;
  if(magicalDarknessAt(local,{x:a.x+ux*mid,y:a.y+uy*mid}))return cuts[i-1];
 }
 return magicalDarknessAt(local,b)?len:null;
}
export function magicalDarknessAlong(state:ZoneScene,a:ZonePoint,b:ZonePoint):boolean{
 return firstMagicalDarknessDistance(state,a,b)!==null;
}
