import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {appendLight,newLight} from "./lightModel";
import {writeLights} from "./lightSceneService";
const TOOL="fr.quentin.tactical-gm-suite/environment/lightTool",MODE=TOOL+"/place";
let initialized=false;
export function setupEnvironmentLightTool(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,role:string|undefined,signature="",queue=Promise.resolve();
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true&&role==="GM";
  const tr=(key:string)=>translate(readPreferences().language,"environment.lights."+key);
  const notify=(key:string,variant:"INFO"|"ERROR"|"SUCCESS"="INFO")=>void OBR.notification.show(tr(key),variant).catch(()=>undefined);
  const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM lights tool]",error));};
  const remove=async()=>{await OBR.tool.removeMode(MODE).catch(()=>undefined);await OBR.tool.remove(TOOL).catch(()=>undefined);};
  const refresh=()=>{
   enqueue(async()=>{
    const wanted=enabled()?readPreferences().language:"off";if(wanted===signature)return;
    await remove();signature="";
    if(wanted==="off"){signature=wanted;return;}
    const icon=new URL("environment-light.svg",window.location.href).href;
    try{
     await OBR.tool.create({id:TOOL,icons:[{icon,label:tr("tool"),filter:{roles:["GM"]}}],disabled:{roles:["PLAYER"]},defaultMode:MODE});
     await OBR.tool.createMode({id:MODE,icons:[{icon,label:tr("tool"),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],
      onActivate(){if(enabled())notify("place");},
      onToolClick(_,event){
       if(!enabled())return false;
       const room=OBR.room.id,scene=epoch,point={...event.pointerPosition};
       const current=()=>enabled()&&epoch===scene&&OBR.room.id===room;
       enqueue(async()=>{
        try{const next=await writeLights(current,old=>appendLight(old,newLight(crypto.randomUUID(),tr("torch")+" "+(old.lights.length+1),{kind:"fixed",...point})));if(current())notify(next?"saved":"error",next?"SUCCESS":"ERROR");}
        catch(error){console.warn("[TGM light placement]",error);if(current())notify("error","ERROR");}
       });
       return false;
      }
     });
     signature=wanted;
    }catch(error){await remove();throw error;}
   });
  };
  subscribeSceneReady(()=>{epoch++;});
  subscribePlayerChange(player=>{if(role!==player.role){role=player.role;epoch++;refresh();}});
  void OBR.player.getRole().then(next=>{if(role===undefined){role=next;refresh();}}).catch(console.warn);
  window.addEventListener("storage",event=>{if(event.key===null||event.key===STORAGE_KEYS.PREFERENCES)refresh();});
  refresh();
 });
}
