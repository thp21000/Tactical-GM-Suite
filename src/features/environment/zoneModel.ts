import {parseZoneFx,type ZoneFx} from "./environmentFxModel.ts";
export const ZONE_SCENE_KEY="fr.quentin.tactical-gm-suite/environment/zones";
export const LOCAL_ZONE_OUTLINES="fr.quentin.tactical-gm-suite/environment/zoneOutlines";
export const MAX_ZONES=8,MAX_VERTICES=32,ZONE_BYTES=7000;
export type ZonePoint={x:number;y:number};
export type ZoneShape={k:"rect";x:number;y:number;w:number;h:number}|{k:"circle";x:number;y:number;r:number}|{k:"poly";p:number[]};
export type ZoneWeather="inherit"|"none"|"rain"|"snow"|"fog";
export type ZoneLight="inherit"|"neutral"|"dim"|"dark";
export type ZoneRuleLight="inherit"|"bright"|"dim"|"dark";
export type EnvironmentZone={id:string;name:string;enabled:boolean;shape:ZoneShape;weather:ZoneWeather;light:ZoneLight;ruleLight?:ZoneRuleLight;fx?:ZoneFx;feather:number};
export type ZoneScene={v:1;zones:EnvironmentZone[]};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const num=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const coord=(x:unknown):x is number=>num(x,-1000000,1000000);
const round=(x:number)=>Math.round(x*10)/10;
const weather=["inherit","none","rain","snow","fog"] as const;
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
export function parseZone(x:unknown):EnvironmentZone|null{
 if(!record(x)||typeof x.id!=="string"||!x.id||x.id.length>64||typeof x.name!=="string"||!x.name.trim()||x.name.length>80||typeof x.enabled!=="boolean"||typeof x.weather!=="string"||!(weather as readonly string[]).includes(x.weather)||typeof x.light!=="string"||!(light as readonly string[]).includes(x.light)||!num(x.feather,0,200))return null;
 const shape=parseZoneShape(x.shape);if(!shape)return null;
 const fx=x.fx===undefined?undefined:parseZoneFx(x.fx);if(fx===null)return null;
 if(x.ruleLight!==undefined&&(typeof x.ruleLight!=="string"||!["inherit","bright","dim","dark"].includes(x.ruleLight)))return null;
 return {id:x.id,name:x.name,enabled:x.enabled,shape,weather:x.weather as ZoneWeather,light:x.light as ZoneLight,...(x.ruleLight===undefined?{}:{ruleLight:x.ruleLight as ZoneRuleLight}),...(fx?{fx}:{}),feather:round(x.feather)};
}
export function parseZones(x:unknown):ZoneScene{
 if(!record(x)||x.v!==1||!Array.isArray(x.zones)||x.zones.length>MAX_ZONES)return emptyZones();
 const zones=x.zones.map(parseZone);
 if(zones.some(z=>!z)||new Set(zones.map(z=>z?.id)).size!==zones.length)return emptyZones();
 const result:ZoneScene={v:1,zones:zones as EnvironmentZone[]};
 return new TextEncoder().encode(JSON.stringify(result)).length<=ZONE_BYTES?result:emptyZones();
}
export function makeDragShape(kind:"rect"|"circle",a:ZonePoint,b:ZonePoint):ZoneShape|null{
 return parseZoneShape(kind==="rect"?{k:"rect",x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y)}:{k:"circle",x:a.x,y:a.y,r:Math.hypot(b.x-a.x,b.y-a.y)});
}
export const makePolygon=(points:ZonePoint[])=>parseZoneShape({k:"poly",p:points.flatMap(p=>[p.x,p.y])});
export function createZone(state:ZoneScene,id:string,name:string,shape:ZoneShape):ZoneScene|null{
 if(state.zones.length>=MAX_ZONES||state.zones.some(z=>z.id===id))return null;
 const zone=parseZone({id,name,shape,enabled:true,weather:"none",light:"inherit",feather:8});if(!zone)return null;
 return {...state,zones:[...state.zones,zone]};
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
export function zoneAt(state:ZoneScene,point:ZonePoint){
 const hits=state.zones.filter(z=>z.enabled&&zoneContains(z.shape,point)).reverse();
 return {weather:hits.find(z=>z.weather!=="inherit")?.weather??"inherit",light:hits.find(z=>z.light!=="inherit")?.light??"inherit"};
}
