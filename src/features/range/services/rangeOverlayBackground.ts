import {subscribePlayerChange,subscribeSceneReady,subscribeSceneItems} from "../../../core/obr/sdkEvents";
import {translate} from "../../../i18n/translate";
import OBR,{buildPath,buildText,Command,type Item} from "@owlbear-rodeo/sdk";
import {readGameSystem,subscribeGameSystem} from "../../../core/preferences/roomGameSystem";
import {readPreferences} from "../../../core/storage/preferences";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {readInitiativeState,subscribeToInitiativeState} from "../../initiative/services/initiativeStorage";
import {initiativeTurnKey} from "../../initiative/services/initiativeTurnPresentationModel";
import {defaultRibbonSource,effectiveRangeProfile,readTurnRange} from "./rangeTurnModel";
import {rangeParticipantMap,rangeParticipantVisible,rangeSourceVisible,uniqueArrowOwner} from "./rangeInitiativeMembership";
import {canControlRange} from "./rangeControlPermissions";
import {TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY} from "../../../core/tokens/tokenPlayerAssignment";
import {updateRangeToken,RANGE_POINT_TOOL,RANGE_POINT_MODE,RANGE_SOURCE_MODE} from "./rangeTokenActions";
import {readRangeTokenProfile,movementRadii,selectedRangeOrigin,RANGE_TOKEN_PROFILE_KEY,DND_RANGE_TOKEN_PROFILE_KEY,type RangePoint} from "./rangeTokenProfile";
import {formatDistance,validDpi} from "./rangeUnits";
import {createMeasurement} from "./rangeGeometry";
import {itemToTrackedItem} from "./rangeItemSelection";
import {createRangeGeometryCache,geometryInputs,geometryInputsSignature} from "./rangeGeometryCache";
import {arrowGeometry} from "./rangeArrowGeometry";
import {reachFactors,reachFactorLabel} from "./reachModel";
import {formatNumber} from "./rangeUnits";
import {RANGE_ORIGIN_CONTEXT_MENU_ID,RANGE_TARGET_CONTEXT_MENU_ID,RANGE_CLEAR_TARGETS_CONTEXT_MENU_ID} from "../rangeConstants";
const KEY="fr.quentin.tactical-gm-suite/range-overlay";
const COLORS=["#50d88a","#ffbd50","#f05b61"];
type Plan={key:string;signature:string;build:()=>Item};
type Commands=Parameters<ReturnType<typeof buildPath>["commands"]>[0];
function ring(center:RangePoint,radius:number,color:string,key:string,signature:string,width:number,square=false,rx=radius,ry=radius){
 const k=radius*0.5522847498307936;
 const commands=(square?[[Command.MOVE,-rx,-ry],[Command.LINE,rx,-ry],[Command.LINE,rx,ry],[Command.LINE,-rx,ry],[Command.CLOSE]]:[[Command.MOVE,radius,0],[Command.CUBIC,radius,k,k,radius,0,radius],[Command.CUBIC,-k,radius,-radius,k,-radius,0],[Command.CUBIC,-radius,-k,-k,-radius,0,-radius],[Command.CUBIC,k,-radius,radius,-k,radius,0],[Command.CLOSE]]) as Commands;
 return buildPath().commands(commands).fillOpacity(0).strokeColor(color).strokeOpacity(.9).strokeWidth(width).position(center).layer("DRAWING").locked(true).disableHit(true).metadata({[KEY]:{key,signature}}).build();
}
function addArrow(plans:Plan[],key:string,a:RangePoint,b:RangePoint,measurement:string,dpi:number,both:boolean,color:string){
 const size=Math.max(10,dpi*.19),width=Math.max(2,dpi*.035),font=Math.max(12,dpi*.19);
 const {mid,segments}=arrowGeometry(a,b,size,both);
 const signature=JSON.stringify([a,b,measurement,dpi,both,color]);
 if(segments.length){
  const commands=segments.flatMap(([start,end])=>[[Command.MOVE,start.x-a.x,start.y-a.y],[Command.LINE,end.x-a.x,end.y-a.y]]) as Commands;
  const lineKey=key+"/line";
  plans.push({key:lineKey,signature,build:()=>buildPath().commands(commands).fillOpacity(0).strokeColor(color).strokeOpacity(.95).strokeWidth(width).position(a).layer("DRAWING").locked(true).disableHit(true).metadata({[KEY]:{key:lineKey,signature}}).build()});
 }
 const textKey=key+"/label",textWidth=Math.max(font*4,measurement.length*font*1.1),height=font*1.65;
 plans.push({key:textKey,signature,build:()=>buildText().textType("PLAIN").plainText(measurement).fontSize(font).fontWeight(700).fontFamily("Arial").lineHeight(1).padding(0).width(textWidth).height(height).textAlign("CENTER").textAlignVertical("MIDDLE").fillColor("#ffffff").strokeColor("#161923").strokeOpacity(1).strokeWidth(Math.max(2,font*.16)).position({x:mid.x-textWidth/2,y:mid.y-height/2}).layer("TEXT").locked(true).disableHit(true).metadata({[KEY]:{key:textKey,signature}}).build()});
}
export function setupRangeOverlayBackground(){
 OBR.onReady(()=>{
  for(const id of [RANGE_ORIGIN_CONTEXT_MENU_ID,RANGE_TARGET_CONTEXT_MENU_ID,RANGE_CLEAR_TARGETS_CONTEXT_MENU_ID])void OBR.contextMenu.remove(id).catch(()=>undefined);
  const icon=new URL(import.meta.env.BASE_URL+"range-point.svg",window.location.origin).href;
  const sourceIcon=new URL(import.meta.env.BASE_URL+"range-source.svg",window.location.origin).href;
  const tr=(key:string)=>translate(readPreferences().language,key);
  const notify=(key:string,variant:"INFO"|"ERROR"|"SUCCESS"="INFO")=>OBR.notification.show(tr(key),variant).catch(()=>undefined);
  const visibleMembers=async(state?:Awaited<ReturnType<typeof readInitiativeState>>,isGm=true)=>{
    const members=rangeParticipantMap(state??await readInitiativeState());
    return (await OBR.scene.items.getItems()).filter(isSupportedTacticalTokenItem).filter(i=>rangeParticipantVisible(members.get(i.id),i.visible!==false,isGm));
  };
  const controllableMembers=async(state:Awaited<ReturnType<typeof readInitiativeState>>)=>{
    const [role,id]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
    const members=rangeParticipantMap(state);
    return (await visibleMembers(state,role==="GM")).filter(i=>canControlRange(role==="GM",id,i,members.get(i.id)));
  };
  const choose=async(id:string)=>{
    const state=await readInitiativeState();
    const items=await controllableMembers(state);
    const item=items.find(i=>i.id===id);
    if(!item){await notify("range.tool.visibleToken","ERROR");return;}
    await OBR.tool.setMetadata(RANGE_POINT_TOOL,{tokenId:id,turnKey:initiativeTurnKey(state)??""});
    await OBR.tool.activateMode(RANGE_POINT_TOOL,RANGE_POINT_MODE);
    await notify("range.tool.destination");
  };
  const place=async(point:RangePoint)=>{
    if(!Number.isFinite(point.x)||!Number.isFinite(point.y))return;
    const state=await readInitiativeState();
    const items=await controllableMembers(state);
    const metadata=await OBR.tool.getMetadata(RANGE_POINT_TOOL);
    const selection=await OBR.player.getSelection();
    const selected=selection?.length===1?items.find(i=>i.id===selection[0]):undefined;
    const item=defaultRibbonSource(items,state,metadata,selected,selectedRangeOrigin(items,await readGameSystem()));
    if(!item){await notify("range.tool.chooseSource","ERROR");return;}
    await updateRangeToken(item.id,{ribbon:true,ribbonPoint:{x:point.x,y:point.y}});
    await OBR.tool.setMetadata(RANGE_POINT_TOOL,{tokenId:item.id,turnKey:initiativeTurnKey(state)??""});
    await notify("range.tool.saved","SUCCESS");
  };
  const report=(error:unknown)=>{console.warn("[Range tool]",error);void notify("range.tool.failed","ERROR");};
  const register=async()=>{
   await OBR.tool.create({id:RANGE_POINT_TOOL,icons:[{icon,label:tr("range.tool.title"),filter:{roles:["GM","PLAYER"]}}],defaultMode:RANGE_POINT_MODE,defaultMetadata:{tokenId:"",turnKey:""}});
   await OBR.tool.createMode({id:RANGE_SOURCE_MODE,icons:[{icon:sourceIcon,label:tr("range.tool.chooseToken"),filter:{activeTools:[RANGE_POINT_TOOL],roles:["GM","PLAYER"]}}],cursors:[{cursor:"crosshair"}],onToolClick(_,event){
    if(event.target)void choose(event.target.id).catch(report);
    else void notify("range.tool.visibleParticipant","ERROR");
    return false;
   }});
   await OBR.tool.createMode({id:RANGE_POINT_MODE,icons:[{icon,label:tr("range.tool.placePoint"),filter:{activeTools:[RANGE_POINT_TOOL],roles:["GM","PLAYER"]}}],cursors:[{cursor:"crosshair"}],
    onActivate(){void notify("range.tool.instructions");},
    onToolClick(_,event){void place(event.pointerPosition).catch(report);return false;},
    onToolDragEnd(_,event){void place(event.pointerPosition).catch(report);}
   });
  };
  void register().catch(report);
  const geometryCache=createRangeGeometryCache(itemToTrackedItem);
  let timer:ReturnType<typeof setTimeout>|undefined,running=false,dirty=false,revision=0,sceneSignature="",memberSignature="",geometryScope="",playerSignature="";
  const schedule=()=>{revision++;geometryCache.cancelPending();if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>void flush(),100);};
  async function flush(){
   timer=undefined;if(running){dirty=true;return;}running=true;const epoch=revision,roomId=OBR.room.id;
   const valid=()=>epoch===revision&&OBR.room.id===roomId;
   try{
    if(!await OBR.scene.isReady())return;
    const [role,playerId]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
    if(!valid())return;
    playerSignature=JSON.stringify([playerId,role]);
    const isGm=role==="GM";
    const existing=await OBR.scene.local.getItems(i=>i.metadata[KEY]!==undefined);
    const desired:Plan[]=[];
    {
     const state=await readInitiativeState(),system=await readGameSystem();
     const members=rangeParticipantMap(state);
     const sceneItems=await OBR.scene.items.getItems();
     const items=sceneItems.filter(isSupportedTacticalTokenItem).filter(i=>rangeParticipantVisible(members.get(i.id),i.visible!==false,isGm));
     const sourceIds=new Set(items.filter(i=>rangeSourceVisible(members.get(i.id),i.visible!==false,isGm)||canControlRange(isGm,playerId,i,members.get(i.id))).map(i=>i.id));
     const [dpi,scale,gridType]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.scene.grid.getType()]);
     const grid={dpi,rawScale:scale.raw,gridType},language=readPreferences().language,cell=validDpi(dpi)?dpi:100;
     const profiles=new Map(items.map(item=>[item.id,effectiveRangeProfile(readRangeTokenProfile(item.metadata,system),state,item.id)]));
     const active=items.filter(i=>{const p=profiles.get(i.id)!;return sourceIds.has(i.id)&&(p.circles||p.arrows||p.ribbon&&!!p.ribbonPoint||p.reachObjects.some(o=>o.show));});
     const nextScope=JSON.stringify([roomId,role,playerId,dpi,scale.raw,gridType]);
     if(nextScope!==geometryScope){geometryScope=nextScope;geometryCache.clear();}
     if(!valid())return;
     const wanted=active.some(i=>profiles.get(i.id)!.arrows)?items:active;
     const geometry=await geometryCache.resolve(geometryInputs(wanted,sceneItems));
     if(!geometry||!valid())return;
     const byId=new Map(geometry.map(g=>[g.itemId,g]));
     for(const item of active){
      const p=profiles.get(item.id)!,origin=byId.get(item.id);
      if(!origin)continue;
      const center=origin.center;
      const square=system==="DND5E"&&gridType==="SQUARE"&&p.mode==="square-grid";
      if(p.circles){
       const radii=movementRadii(p,grid,system);
       for(let n=radii.length-1;n>=0;n--){
        const radius=radii[n],key=item.id+"/circle/"+n,width=Math.max(2,cell*.035);
        const signature=JSON.stringify([center,radius,width,COLORS[n],square]);
        desired.push({key,signature,build:()=>ring(center,radius,COLORS[n],key,signature,width,square)});
       }
      }
      for(const obj of p.reachObjects.filter(o=>o.show)){
       const factors=reachFactors(obj,grid,system),name=obj.id==="builtin-fist"?translate(language,"range.fist"):obj.name;
       for(const factor of [...factors].reverse()){
        const key=item.id+"/reach/"+obj.id+"/"+factor.factor,width=Math.max(2,cell*.035);
        const rx=factor.radius+(square?Math.max(0,((origin.bounds?.width??cell)-cell)/2):0);
        const ry=factor.radius+(square?Math.max(0,((origin.bounds?.height??cell)-cell)/2):0);
        const signature=JSON.stringify([center,factor.radius,factor.color,width,square,rx,ry]);
        desired.push({key,signature,build:()=>ring(center,factor.radius,factor.color,key,signature,width,square,rx,ry)});
        const penalty=factor.penalty===0?"0":"−"+Math.abs(factor.penalty);
        const text=system==="DND5E"?name+" · "+formatNumber(factor.feet??0,language)+" ft · "+reachFactorLabel(factor,system,(key)=>translate(language,key)):name+" · "+formatNumber(factor.meters,language)+" m · "+penalty;
        const font=Math.max(12,cell*.16),textWidth=Math.max(font*4,text.length*font*.85),height=font*1.5;
        const labelKey=key+"/label",labelSignature=JSON.stringify([center,ry,text,font,factor.color]);
        desired.push({key:labelKey,signature:labelSignature,build:()=>buildText().textType("PLAIN").plainText(text).fontSize(font).fontWeight(700).fontFamily("Arial").lineHeight(1).padding(0).width(textWidth).height(height).textAlign("CENTER").textAlignVertical("MIDDLE").fillColor(factor.color).strokeColor("#161923").strokeOpacity(1).strokeWidth(Math.max(2,font*.16)).position({x:center.x-textWidth/2,y:center.y-ry-height/2}).layer("TEXT").locked(true).disableHit(true).metadata({[KEY]:{key:labelKey,signature:labelSignature}}).build()});
       }
      }
      const prefs={measurementMode:p.mode,defaultUnit:p.distanceUnit,presets:[]};
      if(p.ribbon&&p.ribbonPoint){
       const point=p.ribbonPoint;
       const m=createMeasurement(origin,{id:"point",itemId:"point",name:"",center:point},grid,{...prefs,measurementMode:square?"square-grid":"center-to-center"});
       addArrow(desired,item.id+"/ribbon",center,point,formatDistance(m,p.distanceUnit,language),cell,false,"#e5c986");
      }
      if(p.arrows){
       for(const target of geometry){
        if(target.itemId===item.id)continue;
        const other=profiles.get(target.itemId)!;
        // A private enemy arrow must not suppress or double a public PC arrow.
        const otherArrows=sourceIds.has(target.itemId)&&other.arrows;
        if(!uniqueArrowOwner(item.id,target.itemId,otherArrows))continue;
        const m=createMeasurement(origin,target,grid,prefs);
        const text=formatDistance(m,p.distanceUnit,language)+(m.usedCenterFallback?"*":"");
        addArrow(desired,"pair/"+[item.id,target.itemId].sort().join("/"),center,target.center,text,cell,otherArrows,"#90caff");
       }
      }
     }
    }
    if(!valid())return;
    const byKey=new Map(desired.map(p=>[p.key,p])),kept=new Set<string>(),remove:string[]=[];
    for(const i of existing){
     const m=i.metadata[KEY] as {key?:string;signature?:string}|undefined;
     const plan=m?.key?byKey.get(m.key):undefined;
     if(!plan||plan.signature!==m?.signature||kept.has(plan.key))remove.push(i.id);
     else kept.add(plan.key);
    }
    if(remove.length)await OBR.scene.local.deleteItems(remove);
    if(!valid())return;
    const add=desired.filter(p=>!kept.has(p.key)).map(p=>p.build());
    if(add.length)await OBR.scene.local.addItems(add);
   }catch(error){console.warn("[Range overlays]",error);}
   finally{running=false;if(dirty){dirty=false;schedule();}}
  }
  subscribeToInitiativeState(state=>{
   const signature=JSON.stringify([initiativeTurnKey(state),readTurnRange(state),[...rangeParticipantMap(state)].map(([id,p])=>[id,p.type,p.isActive,p.isHiddenFromPlayers]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
   if(signature!==memberSignature){memberSignature=signature;schedule();}
  });
  subscribeSceneItems(items=>{
   const tokens=items.filter(isSupportedTacticalTokenItem);
   const signature=JSON.stringify([geometryInputsSignature(geometryInputs(tokens,items)),tokens.map(i=>[i.id,i.metadata[RANGE_TOKEN_PROFILE_KEY],i.metadata[DND_RANGE_TOKEN_PROFILE_KEY],i.metadata[TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY]]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
   if(signature!==sceneSignature){sceneSignature=signature;schedule();}
  });
  subscribeGameSystem(schedule);
  window.addEventListener("storage",event=>{if(event.key===null||event.key.endsWith("preferences"))schedule();});
  OBR.scene.grid.onChange(()=>{geometryCache.clear();geometryScope="";schedule();});
  subscribeSceneReady(ready=>{geometryCache.clear();geometryScope="";sceneSignature="";if(ready)schedule();else revision++;});
  subscribePlayerChange(player=>{const signature=JSON.stringify([player.id,player.role]);if(signature===playerSignature)return;playerSignature=signature;geometryCache.clear();geometryScope="";schedule();});
  schedule();
 });
}
