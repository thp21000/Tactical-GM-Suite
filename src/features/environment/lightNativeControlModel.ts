import {lightAnchorPosition,linkedLightToken,parseLight,type LightSource,type LightScene,type LightPoint} from "./lightModel.ts";
export const LIGHT_CONTROL="fr.quentin.tactical-gm-suite/environment/lightControl";
export const LIGHT_CONTROL_BASE=LIGHT_CONTROL+"/base",LIGHT_CONTROL_POS=LIGHT_CONTROL+"/position",LIGHT_CONTROL_ON=LIGHT_CONTROL+"/on";
export type ControlCarrier={id:string;position:LightPoint;rotation:number;visible:boolean};
export type LinkMode="follow"|"remote"|"detach";
export const anchorSignature=(l:LightSource)=>JSON.stringify(l.anchor);
export function linkLight(source:LightSource,carriers:readonly ControlCarrier[],target:ControlCarrier|undefined,mode:LinkMode):LightSource|null{
 if(source.anchor.kind==="shape"||mode!=="detach"&&(!target||!target.visible))return null;
 const a=source.anchor;const old=a.kind==="token"?carriers.find(c=>c.id===a.itemId):undefined;
 const point=lightAnchorPosition(source.anchor,old);if(!point)return null;
 const worldDirection=source.direction+(old?.rotation??0);
 const next:LightSource={...source,anchor:mode==="follow"&&target?{kind:"token",itemId:target.id,dx:point.x-target.position.x,dy:point.y-target.position.y}:{kind:"fixed",...point,...(mode==="remote"&&target?{linkedTokenId:target.id}:{})},direction:((worldDirection-(mode==="follow"?target?.rotation??0:0))%360+360)%360};
 // Changing owners never silently grants direct fog vision to another player.
 if(next.vision==="owner"&&linkedLightToken(source.anchor)!==linkedLightToken(next.anchor))delete next.vision;
 return parseLight(next);
}
export function moveLightBy(source:LightSource,delta:LightPoint):LightSource|null{
 if(!Number.isFinite(delta.x)||!Number.isFinite(delta.y)||source.anchor.kind==="shape")return null;
 const a=source.anchor;
 return parseLight({...source,anchor:a.kind==="fixed"?{...a,x:a.x+delta.x,y:a.y+delta.y}:{...a,dx:(a.dx??0)+delta.x,dy:(a.dy??0)+delta.y}});
}
export type ControlItem={id:string;type:string;layer:string;visible:boolean;position:LightPoint;attachedTo?:string;metadata:Record<string,unknown>};
export function lightControlOwned(i:ControlItem){return i.type==="SHAPE"&&i.layer==="POINTER"&&typeof i.metadata[LIGHT_CONTROL]==="string";}
type PositionItem={id:string;position:LightPoint};
export function controlRelativePosition(position:LightPoint,parent:PositionItem|undefined){
 return parent?{x:position.x-parent.position.x,y:position.y-parent.position.y}:position;
}
export function controlMove(scene:LightScene,item:ControlItem,items:readonly PositionItem[]=[]):LightSource|null{
 if(!lightControlOwned(item)||item.visible!==false)return null;
 const l=scene.lights.find(l=>l.id===item.metadata[LIGHT_CONTROL]);
 const p=item.metadata[LIGHT_CONTROL_POS] as LightPoint|undefined;
 if(!l||l.anchor.kind==="shape"||item.metadata[LIGHT_CONTROL_BASE]!==anchorSignature(l)||!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
 const parent=items.find(i=>i.id===item.attachedTo);
 if(item.attachedTo&&(!parent||l.anchor.kind!=="token"||l.anchor.itemId!==parent.id))return null;
 const relative=controlRelativePosition(item.position,parent);
 const delta={x:relative.x-p.x,y:relative.y-p.y};
 if(Math.hypot(delta.x,delta.y)<.25)return null;
 return moveLightBy(l,delta);
}

export function controlGestureKey(items:readonly ControlItem[],parents:readonly PositionItem[]=[]){
 return JSON.stringify(items.flatMap(i=>{
  if(!lightControlOwned(i)||i.visible)return [];
  const parent=parents.find(p=>p.id===i.attachedTo);
  if(i.attachedTo&&!parent)return [];
  const p=i.metadata[LIGHT_CONTROL_POS] as LightPoint|undefined,relative=controlRelativePosition(i.position,parent);
  return p&&[p.x,p.y,relative.x,relative.y].every(Number.isFinite)&&Math.hypot(relative.x-p.x,relative.y-p.y)>=.25?[[i.id,i.metadata[LIGHT_CONTROL_BASE],p,relative]]:[];
 }).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
}
export function controlCarrierKey(scene:LightScene,items:readonly {id:string;position:LightPoint;visible?:boolean;type?:string;layer?:string;rotation?:number}[],omitTokenMotion=false){
 const ids=new Set(scene.lights.flatMap(l=>l.anchor.kind==="fixed"?[]:[l.anchor.itemId]));
 const tokens=omitTokenMotion?new Set(scene.lights.flatMap(l=>l.anchor.kind==="token"?[l.anchor.itemId]:[])):null;
 return JSON.stringify(items.filter(i=>ids.has(i.id)).map(i=>[i.id,tokens?.has(i.id)?null:i.position,i.visible,i.type,i.layer,tokens?.has(i.id)?null:i.rotation]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
}
// Trailing-edge gate: do not write scene metadata while Move is emitting
// repeated intermediate positions. Only a new displacement arms the timer.
export function createControlSettle(schedule:(work:()=>void,delay:number)=>()=>void,onSettled:()=>void,delay=280){
 let key="[]",settled="[]",cancel:(()=>void)|undefined;
 return {update(next:string){
  if(next===key)return;
  key=next;settled="[]";cancel?.();cancel=undefined;
  if(next!=="[]")cancel=schedule(()=>{cancel=undefined;settled=key;onSettled();},delay);
 },matches(next:string){return next===key;},ready(next:string){return next!=="[]"&&next===settled;},pending(next:string){return next!=="[]"&&next===key&&next!==settled;},clear(){cancel?.();cancel=undefined;key=settled="[]";}};
}

export const LOCAL_NATIVE_LIGHT_CONTROLS="fr.quentin.tactical-gm-suite/environment/nativeLightControls";
export const nativeLightControlsEnabled=(raw:string|null)=>raw!=="0";
export function readNativeLightControls(){try{return nativeLightControlsEnabled(localStorage.getItem(LOCAL_NATIVE_LIGHT_CONTROLS));}catch{return true;}}
export function writeNativeLightControls(enabled:boolean){try{localStorage.setItem(LOCAL_NATIVE_LIGHT_CONTROLS,enabled?"1":"0");return readNativeLightControls()===enabled;}catch{return false;}}
