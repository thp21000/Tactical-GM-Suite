import {lightGlyph,type LightGlyph} from "./lightGraphicPresets.ts";
import {lightOperatingState} from "./lightDayPolicy.ts";
import {lightAnchorPosition,type LightScene,type LightPoint} from "./lightModel.ts";
export type SwitchCarrier={id:string;position:LightPoint};
export type LightSwitch={id:string;position:LightPoint;radius:number;enabled:boolean;operating:"off"|"standby"|"on";color:string;glyph:LightGlyph};
// Stable map-space targets, including switched-off lights. Multiple lights
// on the same origin fan out instead of hiding one another.
export function planLightSwitches(scene:LightScene,carriers:readonly SwitchCarrier[],dpi:number,daytime=false):LightSwitch[]{
 const radius=Math.min(32,Math.max(10,Number.isFinite(dpi)?dpi*.14:14)),byId=new Map(carriers.map(i=>[i.id,i.position]));
 const groups=new Map<string,{position:LightPoint;lights:LightScene["lights"]}>();
 for(const l of scene.lights){
  const p=lightAnchorPosition(l.anchor,l.anchor.kind==="fixed"?undefined:byId.get(l.anchor.itemId)?{position:byId.get(l.anchor.itemId)!}:undefined);
  if(!p||![p.x,p.y].every(Number.isFinite))continue;
  const key=JSON.stringify([p.x,p.y]),g=groups.get(key);
  if(g)g.lights.push(l);else groups.set(key,{position:{x:p.x,y:p.y},lights:[l]});
 }
 return [...groups.values()].flatMap(({position,lights})=>lights.map((l,i)=>({id:l.id,enabled:l.enabled,operating:lightOperatingState(l,daytime),color:l.color,glyph:lightGlyph(l),radius,position:{x:position.x+(i-(lights.length-1)/2)*radius*2.6,y:position.y-(l.anchor.kind==="fixed"?0:radius*2.5)}})));
}
export function hitLightSwitch(switches:readonly LightSwitch[],point:LightPoint):LightSwitch|undefined{
 return switches.map(s=>({s,d:Math.hypot(s.position.x-point.x,s.position.y-point.y)})).filter(x=>x.d<=x.s.radius*1.35).sort((a,b)=>a.d-b.d||a.s.id.localeCompare(b.s.id))[0]?.s;
}
export function toggleLightSwitch(scene:LightScene,id:string,expected:boolean):LightScene|null{
 const source=scene.lights.find(l=>l.id===id);
 return source&&source.enabled===expected?{...scene,lights:scene.lights.map(l=>l.id===id?{...l,enabled:!expected}:l)}:null;
}
