import OBR,{buildRuler,buildPath,Command,type Item} from "@owlbear-rodeo/sdk";
import {readPreferences} from "../../../core/storage/preferences";
import {isRangeTracked,updateRangeToken,RANGE_POINT_TOOL,RANGE_POINT_MODE} from "./rangeTokenActions";
import {readRangeTokenProfile,movementRadii,type RangePoint} from "./rangeTokenProfile";
import {formatNumber,validDpi,parseGridScale,convertGridToFeet,convertGridToMeters} from "./rangeUnits";
import {RANGE_ORIGIN_CONTEXT_MENU_ID,RANGE_TARGET_CONTEXT_MENU_ID,RANGE_CLEAR_TARGETS_CONTEXT_MENU_ID} from "../rangeConstants";
import type {RangeGridInfo,RangeDistanceUnit} from "../rangeTypes";
const KEY="fr.quentin.tactical-gm-suite/range-overlay";
const COLORS=["#50d88a","#ffbd50","#f05b61"];
type Plan={key:string;signature:string;build:()=>Item};
function label(a:RangePoint,b:RangePoint,unit:RangeDistanceUnit,grid:RangeGridInfo,language:"fr"|"en"){
 const px=Math.hypot(a.x-b.x,a.y-b.y),cells=validDpi(grid.dpi)?px/grid.dpi:undefined,scale=parseGridScale(grid.rawScale);
 const value=unit==="pixels"?px:unit==="grid"?cells:unit==="feet"?convertGridToFeet(cells,scale):convertGridToMeters(cells,scale);
 return value===undefined?formatNumber(px,language)+" px":formatNumber(value,language)+" "+(unit==="grid"?(language==="fr"?"cases":"cells"):unit==="feet"?"ft":unit==="meters"?"m":"px");
}
function ring(center:RangePoint,radius:number,color:string,key:string,signature:string,width:number){
 const k=radius*0.5522847498307936;
 // Path local coordinates have the same origin as the token center.
 const commands=[[Command.MOVE,radius,0],[Command.CUBIC,radius,k,k,radius,0,radius],[Command.CUBIC,-k,radius,-radius,k,-radius,0],[Command.CUBIC,-radius,-k,-k,-radius,0,-radius],[Command.CUBIC,k,-radius,radius,-k,radius,0],[Command.CLOSE]] as Parameters<ReturnType<typeof buildPath>["commands"]>[0];
 return buildPath().commands(commands).fillOpacity(0).strokeColor(color).strokeOpacity(.9).strokeWidth(width).position(center).layer("DRAWING").locked(true).disableHit(true).metadata({[KEY]:{key,signature}}).build();
}
export function setupRangeOverlayBackground(){
 OBR.onReady(()=>{
  // Retire the obsolete independent context menu entries.
  for(const id of [RANGE_ORIGIN_CONTEXT_MENU_ID,RANGE_TARGET_CONTEXT_MENU_ID,RANGE_CLEAR_TARGETS_CONTEXT_MENU_ID])void OBR.contextMenu.remove(id).catch(()=>undefined);
  const icon=new URL(import.meta.env.BASE_URL+"icon.svg",window.location.origin).href;
  const fr=readPreferences().language==="fr";
  const register=async()=>{
   await OBR.tool.create({id:RANGE_POINT_TOOL,icons:[{icon,label:fr?"Point de mesure Tactical GM":"Tactical GM measure point",filter:{roles:["GM"]}}],defaultMode:RANGE_POINT_MODE});
   await OBR.tool.createMode({id:RANGE_POINT_MODE,icons:[{icon,label:fr?"Placer le point":"Place point",filter:{activeTools:[RANGE_POINT_TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],onToolClick(context,event){
    const id=context.metadata.tokenId;
    if(typeof id==="string"&&Number.isFinite(event.pointerPosition.x)&&Number.isFinite(event.pointerPosition.y)){
     void updateRangeToken(id,{ribbon:true,ribbonPoint:{...event.pointerPosition}}).catch(error=>console.warn("[Range point]",error));
    }
    return false;
   }});
  };
  void register().catch(error=>console.warn("[Range tool]",error));
  let timer:ReturnType<typeof setTimeout>|undefined,running=false,dirty=false,revision=0,sceneSignature="";
  const schedule=()=>{revision++;if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>void flush(),120);};
  async function flush(){
   timer=undefined;if(running){dirty=true;return;}running=true;const epoch=revision;
   try{
    if(!await OBR.scene.isReady())return;
    const isGm=await OBR.player.getRole()==="GM";
    const existing=(await OBR.scene.local.getItems()).filter(i=>i.metadata[KEY]!==undefined);
    const desired:Plan[]=[];
    if(isGm){
     const items=(await OBR.scene.items.getItems()).filter(isRangeTracked).filter(i=>i.visible!==false);
     const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
     const grid={dpi,rawScale:scale.raw},language=readPreferences().language;
     for(const item of items){
      const p=readRangeTokenProfile(item.metadata);
      if(!p.circles&&(!p.ribbon||!p.ribbonPoint))continue;
      let center:RangePoint;
      try{center=(await OBR.scene.items.getItemBounds([item.id])).center;}catch{center=item.position;}
      if(p.circles){
       const radii=movementRadii(p,grid);
       for(let n=radii.length-1;n>=0;n--){
        const radius=radii[n],key=item.id+"/circle/"+n,width=Math.max(2,(validDpi(dpi)?dpi:100)*.035);
        const signature=JSON.stringify([center,radius,width,COLORS[n]]);
        desired.push({key,signature,build:()=>ring(center,radius,COLORS[n],key,signature,width)});
       }
      }
      if(p.ribbon&&p.ribbonPoint){
       const point=p.ribbonPoint,key=item.id+"/ribbon",measurement=label(center,point,p.distanceUnit,grid,language);
       const signature=JSON.stringify([center,point,measurement]);
       desired.push({key,signature,build:()=>buildRuler().startPosition(center).endPosition(point).measurement(measurement).variant("FILLED").layer("RULER").locked(true).disableHit(true).metadata({[KEY]:{key,signature}}).build()});
      }
     }
    }
    if(epoch!==revision)return;
    const byKey=new Map(desired.map(p=>[p.key,p])),kept=new Set<string>(),remove:string[]=[];
    for(const i of existing){
     const m=i.metadata[KEY] as {key?:string;signature?:string}|undefined;
     const plan=m?.key?byKey.get(m.key):undefined;
     if(!plan||plan.signature!==m?.signature||kept.has(plan.key))remove.push(i.id);
     else kept.add(plan.key);
    }
    if(remove.length)await OBR.scene.local.deleteItems(remove);
    if(epoch!==revision)return;
    const add=desired.filter(p=>!kept.has(p.key)).map(p=>p.build());
    if(add.length)await OBR.scene.local.addItems(add);
   }catch(error){console.warn("[Range overlays]",error);}
   finally{running=false;if(dirty){dirty=false;schedule();}}
  }
  OBR.scene.items.onChange(items=>{
   const signature=JSON.stringify(items.filter(isRangeTracked).map(i=>[i.id,i.visible,i.position,i.scale,i.rotation,i.metadata["fr.quentin.tactical-gm-suite/range-token-profile"]]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
   if(signature!==sceneSignature){sceneSignature=signature;schedule();}
  });
  OBR.scene.grid.onChange(schedule);
  OBR.scene.onReadyChange(ready=>{sceneSignature="";if(ready)schedule();else revision++;});
  OBR.player.onChange(schedule);
  schedule();
 });
}
