// Local visual transitions. No scene writes, native fog changes, or
// retained resolved geometry. Re-resolve every fading source against the
// current scene; deletion, geometry edits and zero intensity snap immediately.
import {LIGHT_SWITCH_STYLES,type LightSwitchStyle,type LightScene,type LightSource,type ResolvedLight} from "./lightModel.ts";
import {lightOperatingState} from "./lightDayPolicy.ts";
export {LIGHT_SWITCH_STYLES,type LightSwitchStyle};
const families:Record<string,LightSwitchStyle>={
 torch:"flame",candle:"flame",campfire:"flame",embers:"flame",brazier:"flame",wallTorch:"flame",lantern:"flame",hooded:"flame",
 neon:"electric",emergency:"electric",flashlight:"electric",holographicConsole:"electric",holographicProjector:"electric",
 lighthouse:"warmup",searchlight:"warmup",spotlight:"warmup",streetLamp:"warmup",reactor:"warmup",
 magic:"magic",glow:"magic",arcaneCrystal:"magic",sacredAltar:"magic",necroticRune:"magic",portal:"magic",energyBarrier:"magic",alienSpore:"magic",
 beam:"soft",window:"soft",stainedGlass:"soft"
};
export function lightSwitchStyle(l:Pick<LightSource,"switchStyle"|"graphicPreset"|"animation">):LightSwitchStyle{
 if(l.switchStyle)return l.switchStyle;
 if(l.graphicPreset&&Object.prototype.hasOwnProperty.call(families,l.graphicPreset))return families[l.graphicPreset];
 return l.animation==="flicker"?"flame":"soft";
}
const duration:Record<LightSwitchStyle,readonly [number,number]>={instant:[0,0],flame:[650,480],electric:[380,140],warmup:[1250,320],magic:[900,650],soft:[500,350]};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(x:number)=>x*x*(3-2*x);
export function lightSwitchDuration(style:LightSwitchStyle,on:boolean){return duration[style][on?0:1];}
export function lightSwitchCurve(style:LightSwitchStyle,on:boolean,progress:number){
 const p=clamp(progress);
 if(p===0||p===1)return p;
 if(style==="instant")return 1;
 if(!on)return style==="flame"?1-Math.pow(1-p,2):style==="electric"?Math.sqrt(p):smooth(p);
 // No strobe, no overshoot; electric ignition has a short hesitation.
 if(style==="flame")return smooth(Math.pow(p,.72));
 if(style==="electric")return p<.28?.12*smooth(p/.28):.12+.88*smooth((p-.28)/.72);
 if(style==="warmup")return smooth(Math.pow(p,1.8));
 return smooth(p);
}
type Entry={key:string;target:boolean;from:number;start:number;duration:number;style:LightSwitchStyle};
function valueAt(entry:Entry,now:number){
 const to=entry.target?1:0;
 if(entry.duration<=0)return to;
 return clamp(entry.from+(to-entry.from)*lightSwitchCurve(entry.style,entry.target,(now-entry.start)/entry.duration));
}
function sourceKey(l:LightSource){
 const {enabled,day,...rest}=l;void enabled;void day;
 return JSON.stringify(rest);
}
export function createLightSwitchTransitions(){
 let entries=new Map<string,Entry>(),initialized=false;
 const clear=()=>{entries.clear();initialized=false;};
 return {clear,update(scene:LightScene,daytime:boolean,now:number,animate:boolean){
  if(!Number.isFinite(now)){clear();animate=false;now=0;}
  const next=new Map<string,Entry>(),levels=new Map<string,number>(),lights:LightSource[]=[];
  let transitioning=0;
  for(const l of scene.lights){
   const on=lightOperatingState(l,daytime)==="on",key=sourceKey(l),style=lightSwitchStyle(l),old=entries.get(l.id);
   let entry:Entry={key,target:on,from:on?1:0,start:now,duration:0,style};
   if(animate&&initialized&&l.intensity>0&&old?.key===key&&style!=="instant"){
    if(old.target===on)entry=old;
    else{const from=valueAt(old,now),distance=Math.abs((on?1:0)-from);entry={key,target:on,from,start:now,duration:lightSwitchDuration(style,on)*distance,style};}
   }else if(animate&&initialized&&!old&&on&&style!=="instant"){
    entry={key,target:true,from:0,start:now,duration:lightSwitchDuration(style,true),style};
   }
   next.set(l.id,entry);
   const level=valueAt(entry,now),inProgress=entry.duration>0&&now<entry.start+entry.duration;
   if(inProgress)transitioning++;
   if(on||level>0){lights.push(l.enabled?l:{...l,enabled:true});levels.set(l.id,level);}
  }
  entries=next;initialized=true;
  return {scene:{...scene,lights},levels,transitioning};
 }};
}
export function applyLightSwitchLevels(lights:ResolvedLight[],levels:ReadonlyMap<string,number>){
 return lights.map(l=>{const level=levels.get(l.id)??1;return level===1?l:{...l,intensity:l.intensity*level};});
}
