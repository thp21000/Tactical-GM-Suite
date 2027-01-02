import OBR,{buildPath,Command,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneReady,subscribeSceneItems,subscribeSceneMetadata,subscribePlayerChange,subscribeSceneGrid,subscribeSceneLocalItems} from "../../core/obr/sdkEvents";
import {readGameSystem,subscribeGameSystem} from "../../core/preferences/roomGameSystem";
import {visionPreviewOwned} from "./visionSafetyModel";
import {clearRoomVisionRequest,watchVisionStop} from "./visionSafetyService";
import {createRenderQueue,createRenderRecovery} from "./environmentRenderQueue";
import {effectiveVisionProfile} from "./visionConditionModel";
import {localFogSignature} from "./fogCompatibilityService";
import {createContextExpiry} from "./contextAmbienceService";
import {buildVisionPreview,buildVisionSurface,buildOcclusionOutline,reconcileVisionPreview,localVisionInput,previewRadius,parseVisionPreview,VISION_PREVIEW_KEY,VISION_PREVIEW_OWNER,VISION_PREVIEW_STATUS,gmPreviewEligible,type GmPreviewStatus,type PreviewColor,type PreviewLine,type VisionSurface,type SurfaceColor,type PreviewPlanEntry} from "./visionPreviewModel";
const COLORS:Record<PreviewColor,string>= {occlusion:"#be8df2",field:"#489ee5",clear:"#38bc80",impaired:"#e6ad40",blocked:"#e25b61",unknown:"#9ca3af"};
type Commands=Parameters<ReturnType<typeof buildPath>["commands"]>[0];
const SURFACE_COLORS:Record<SurfaceColor,string>={bright:"#44ce8b",dim:"#318eac",dark:"#8372c6",grey:"#c6cbd3",impaired:"#e6ad40",unknown:"#9ca3af"};
let initialized=false;
type Plan=PreviewPlanEntry&{build:(tag:string)=>Item};
const owned=(key:string,signature:string)=>({[VISION_PREVIEW_OWNER]:{key,signature}});
function surfaceItems(surface:VisionSurface,origin:{x:number;y:number}):Plan[]{
 const half=surface.size/2;
 if(!Number.isFinite(half)||half<=0)return [];
 return (Object.keys(SURFACE_COLORS) as SurfaceColor[]).flatMap(color=>{
  const cells=surface.samples.filter(s=>s.color===color);
  if(!cells.length)return [];
  const commands=cells.flatMap(({point:p,size})=>{
   const half=(size??surface.size)/2;
   const x=p.x-origin.x,y=p.y-origin.y;
   return [[Command.MOVE,x-half,y-half],[Command.LINE,x+half,y-half],[Command.LINE,x+half,y+half],[Command.LINE,x-half,y+half],[Command.CLOSE]];
  }) as Commands;
  const key="surface/"+color,signature=JSON.stringify([origin,surface.size,cells]);
  return [{key,signature,build:tag=>buildPath().commands(commands).position(origin).fillColor(SURFACE_COLORS[color]).fillOpacity(.22).strokeColor(SURFACE_COLORS[color]).strokeWidth(Math.max(.5,Math.min(2,half*.06))).strokeOpacity(.48).layer("CONTROL").locked(true).disableHit(true).metadata(owned(key,tag)).build()}];
 });
}
function makeItem(line:PreviewLine,width:number,key:string):Plan{
 const origin=line.points[0];
 const commands=line.points.map((p,i)=>[i===0?Command.MOVE:Command.LINE,p.x-origin.x,p.y-origin.y]) as Commands;
 const signature=JSON.stringify([line,width]);
 return {key,signature,build:tag=>buildPath().commands(commands).position(origin).fillOpacity(0).strokeColor(COLORS[line.color]).strokeWidth(width).strokeOpacity(.9).layer("CONTROL").locked(true).disableHit(true).metadata(owned(key,tag)).build()};
}
export function setupVisionPreviewBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let surfaceKey="",surfaceCache:VisionSurface={size:0,samples:[]},occlusionCache:PreviewLine|null=null;
  let contextTimer:ReturnType<typeof setTimeout>|undefined;
  const clearContextTimer=()=>{if(contextTimer!==undefined)clearTimeout(contextTimer);contextTimer=undefined;};
  let tagCounter=0;
  const sessionTag=crypto.randomUUID();
  const planTags=new Map<string,{signature:string;tag:string}>();
  let epoch=0,signature="",localSeen="",previewSeen="",roleSeen:string|undefined,playerSeen:string|undefined;
  const request=()=>{try{return parseVisionPreview(localStorage.getItem(VISION_PREVIEW_KEY));}catch{return null;}};
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  const publish=(wanted:ReturnType<typeof parseVisionPreview>,state:GmPreviewStatus,count=0)=>{if(!wanted)return;try{const value=JSON.stringify({room:wanted.room,token:wanted.token,nonce:wanted.nonce,state,count});if(localStorage.getItem(VISION_PREVIEW_STATUS)!==value)localStorage.setItem(VISION_PREVIEW_STATUS,value);}catch{/* status only */}};
  const resetRequest=()=>clearRoomVisionRequest(VISION_PREVIEW_KEY,OBR.room.id);
  const clear=async(current:()=>boolean)=>{
   if(!current()||!await OBR.scene.isReady()||!current())return;
   const items=await OBR.scene.local.getItems(visionPreviewOwned);
   if(current()&&items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
  };
  const queue=createRenderQueue(async valid=>{
   const scene=epoch,room=OBR.room.id,sameScene=()=>scene===epoch&&room===OBR.room.id,scope=()=>valid()&&sameScene();
   const wanted=request();
   const current=()=>scope()&&enabled()&&JSON.stringify(request())===JSON.stringify(wanted);
   try{
    if(!scope()||!await OBR.scene.isReady()||!scope())return;
    if(!wanted||wanted.room!==room||!enabled()||await OBR.player.getRole()!=="GM"){
     signature="";surfaceKey="";surfaceCache={size:0,samples:[]};occlusionCache=null;planTags.clear();clearContextTimer();await clear(scope);if(scope())recovery.reset();return;
    }
    if(!current())return;
    const system=await readGameSystem();if(!current())return;
    // The full snapshot service is only needed during an authorized GM preview.
    const {readVisionSnapshot}=await import("./visionProfileService");
    if(!current())return;
    const snapshot=await readVisionSnapshot(system,current);if(!current())return;
    const observer=snapshot?.gm?snapshot.tokens.find(t=>t.id===wanted.token&&gmPreviewEligible(t)):undefined;
    const data=snapshot?.gm?snapshot.scene:null;
    clearContextTimer();if(data?.contextExpiresAt&&data.contextExpiresAt>Date.now())contextTimer=setTimeout(()=>{if(request())queue.schedule();},Math.max(1,data.contextExpiresAt-Date.now()+15));
    const input=observer&&data?{system,profile:observer.profile,observer:observer.position,observerRotation:observer.rotation,observerConditions:observer.conditions,magicalDarkness:false,...data}:null;
    const lines=input&&observer&&snapshot?.gm?buildVisionPreview(input,observer.id,snapshot.tokens,wanted.cells):[];
    // Cache one surface; unrelated target movements can update rays without resampling terrain.
    const surfaceInput=wanted.surface&&input?localVisionInput(input,previewRadius(effectiveVisionProfile(input.profile,input.observerConditions??[],input.system).effective,input.grid,wanted.cells)??0):null;
    const key=surfaceInput?JSON.stringify([surfaceInput,wanted.cells??null]):"";
    if(key!==surfaceKey){surfaceCache=surfaceInput?buildVisionSurface(surfaceInput,wanted.cells):{size:0,samples:[]};occlusionCache=surfaceInput?buildOcclusionOutline(surfaceInput,wanted.cells):null;surfaceKey=key;}
    const surface=surfaceCache;
    const width=Math.max(2,Math.min(8,(data?.grid.dpi??100)*.025));
    const plans=[...(observer?surfaceItems(surface,observer.position):[]),...lines.map((line,i)=>makeItem(line,width,line.color==="field"?"field":"ray/"+i)),...(occlusionCache?[makeItem(occlusionCache,width,"occlusion")]:[])];
    const liveKeys=new Set(plans.map(p=>p.key));
    for(const key of planTags.keys())if(!liveKeys.has(key))planTags.delete(key);
    const tagged=plans.map(p=>{let entry=planTags.get(p.key);if(!entry||entry.signature!==p.signature){entry={signature:p.signature,tag:sessionTag+"/"+String(++tagCounter)};planTags.set(p.key,entry);}return {...p,signature:entry.tag};});
    const next=JSON.stringify(tagged.map(({key,signature})=>[key,signature]));
    signature="";
    const items=await OBR.scene.local.getItems(visionPreviewOwned);
    if(!current()||await OBR.player.getRole()!=="GM"||!current())return;
    const existing=items.map(i=>{
     const tag=i.metadata[VISION_PREVIEW_OWNER] as {key?:unknown;signature?:unknown}|undefined;
     return {id:i.id,key:typeof tag?.key==="string"?tag.key:"",signature:typeof tag?.signature==="string"?tag.signature:""};
    });
    const delta=reconcileVisionPreview(existing,tagged);
    if(delta.remove.length)await OBR.scene.local.deleteItems(delta.remove);
    if(!current()||await OBR.player.getRole()!=="GM"||!current())return;
    const add=new Set(delta.add),created=tagged.filter(p=>add.has(p.key)).map(p=>p.build(p.signature));
    if(created.length)await OBR.scene.local.addItems(created);
    if(current()&&await OBR.player.getRole()==="GM"&&current()){const actual=await OBR.scene.local.getItems(visionPreviewOwned);if(!current())return;const count=actual.filter(i=>tagged.some(p=>p.signature===(i.metadata[VISION_PREVIEW_OWNER] as {signature?:unknown}|undefined)?.signature)).length;signature=next;publish(wanted,!observer?"inactive":count?"rendered":"empty",count);recovery.reset();}
    else if(sameScene()&&created.length){await OBR.scene.local.deleteItems(created.map(i=>i.id));queue.schedule(true);}
   }catch(error){signature="";surfaceKey="";surfaceCache={size:0,samples:[]};occlusionCache=null;if(scope()){if(current())publish(wanted,"error");try{await clear(scope);}catch{/* retry */}if(scope())recovery.fail();}throw error;}
  },error=>console.warn("[TGM vision preview]",error),120);
  const recovery=createRenderRecovery(()=>queue.schedule(true));
  watchVisionStop(()=>{resetRequest();signature="";recovery.reset();queue.schedule(true);});
  const expiry=createContextExpiry(()=>{if(request())queue.schedule();});
  const refresh=()=>{if(request())queue.schedule();};
  const reset=()=>{recovery.reset();epoch++;signature="";surfaceKey="";surfaceCache={size:0,samples:[]};occlusionCache=null;localSeen="";previewSeen="";expiry.clear();clearContextTimer();planTags.clear();resetRequest();queue.schedule(true);};
  subscribeSceneReady(reset);
  subscribeSceneItems(refresh);
  subscribeSceneMetadata(meta=>{if(request()){expiry.update(meta);refresh();}});
  subscribeSceneGrid(refresh);
  subscribeSceneLocalItems(items=>{const next=localFogSignature(items);if(next!==localSeen){localSeen=next;refresh();}const own=JSON.stringify(items.filter(visionPreviewOwned).map(i=>i.id).sort());if(own!==previewSeen){previewSeen=own;refresh();}if(!request()&&items.some(visionPreviewOwned))queue.schedule();});
  subscribePlayerChange(player=>{
   const changed=roleSeen!==undefined&&(roleSeen!==player.role||playerSeen!==player.id);
   roleSeen=player.role;playerSeen=player.id;
   if(changed||player.role!=="GM"&&request()){resetRequest();signature="";queue.schedule(true);}
  });
  subscribeGameSystem(()=>{signature="";refresh();});
  window.addEventListener("storage",e=>{
   if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES||e.key===VISION_PREVIEW_KEY){
    if(!enabled())resetRequest();
    signature="";queue.schedule(true);
   }
  });
  // A new background session must never revive a stale request from another scene.
  resetRequest();queue.schedule(true);
 });
}
