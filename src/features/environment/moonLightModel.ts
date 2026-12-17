import {validHex,colorChannels} from "./colorGradeModel.ts";
export type MoonSignal={id:string;illumination:number};
export type MoonProfile={id:string;enabled:boolean;intensity:number;color:string;window?:{rise:number;set:number}};
export type MoonLight={illumination:number;tint:[number,number,number]};
export const MAX_MOON_PROFILES=16;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const int=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isInteger(x)&&x>=min&&x<=max;
const validId=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=128;
export const defaultMoonProfile=(id:string):MoonProfile=>({id,enabled:true,intensity:100,color:"#ffffff"});
export function parseMoonProfiles(x:unknown):MoonProfile[]|null{
 if(!Array.isArray(x)||x.length>MAX_MOON_PROFILES)return null;
 const result:MoonProfile[]=[];
 for(const raw of x){
  if(!record(raw)||!validId(raw.id)||typeof raw.enabled!=="boolean"||!int(raw.intensity,0,100)||!validHex(raw.color)||result.some(p=>p.id===raw.id))return null;
  let window:MoonProfile["window"];
  if(raw.window!==undefined){const w=raw.window;if(!record(w)||!int(w.rise,0,1439)||!int(w.set,0,1439)||w.rise===w.set)return null;window={rise:w.rise,set:w.set};}
  result.push({id:raw.id,enabled:raw.enabled,intensity:raw.intensity,color:raw.color,...(window?{window}:{})});
 }
 return result;
}
export function updateMoonProfiles(profiles:readonly MoonProfile[],id:string,profile:MoonProfile|null){
 if(!validId(id)||profile&&profile.id!==id)return null;
 return parseMoonProfiles([...profiles.filter(p=>p.id!==id),...(profile?[profile]:[])]);
}
const mod=(n:number)=>((n%1440)+1440)%1440;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export function moonWindowFactor(window:MoonProfile["window"],minute:number){
 if(!Number.isFinite(minute))return 0;
 if(!window)return 1;
 const span=mod(window.set-window.rise),elapsed=mod(minute-window.rise);
 if(span===0||elapsed>=span)return 0;
 const ramp=Math.min(30,span/2),x=clamp(Math.min(elapsed,span-elapsed)/ramp);
 return x*x*(3-2*x);
}
// Missing individual data must not fabricate a moon; old mode keeps its legacy
// aggregate separately. The uncapped sum is used only for the weighted tint.
export function combineMoonLight(signals:readonly MoonSignal[]|undefined,profiles:readonly MoonProfile[],minute:number,cloud=1):MoonLight{
 let total=0,r=0,g=0,b=0;const seen=new Set<string>(),byId=new Map(profiles.map(p=>[p.id,p]));
 for(const moon of signals??[]){
  if(!validId(moon.id)||seen.has(moon.id)||!Number.isFinite(moon.illumination)||moon.illumination<0||moon.illumination>100)continue;
  seen.add(moon.id);const p=byId.get(moon.id)??defaultMoonProfile(moon.id);
  if(!p.enabled)continue;
  const weight=moon.illumination*p.intensity/100*moonWindowFactor(p.window,minute);
  if(weight<=0)continue;const c=colorChannels(p.color);
  total+=weight;r+=weight*c.x;g+=weight*c.y;b+=weight*c.z;
 }
 return {illumination:Math.min(100,total)*clamp(cloud),tint:total>0?[r/total,g/total,b/total]:[1,1,1]};
}
export function tintMoonlight(base:[number,number,number],moon:MoonLight|undefined,nightWeight:number):[number,number,number]{
 if(!moon)return base;
 const weight=clamp(moon.illumination/100*nightWeight)*.45;
 return base.map((c,i)=>Math.round(clamp(c+(moon.tint[i]-c)*weight)*100)/100) as [number,number,number];
}
