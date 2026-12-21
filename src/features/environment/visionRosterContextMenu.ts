import OBR from "@owlbear-rodeo/sdk";
import {getTacticalTokenContextKeyFilters} from "../../core/tokens/tokenEligibility";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {registerVisionTokens} from "./visionProfileService";
const ID="fr.quentin.tactical-gm-suite/vision/register";
export function setupVisionRosterContextMenu(){
 if(!OBR.isAvailable)return;
 OBR.onReady(()=>{
  let epoch=0,role="",signature="",queue=Promise.resolve();
  const enabled=()=>role==="GM"&&readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  const tr=(key:string)=>translate(readPreferences().language,"environment.profiles."+key);
  const refresh=()=>{
   queue=queue.catch(()=>undefined).then(async()=>{
    const wanted=enabled()?readPreferences().language:"off";if(signature===wanted)return;
    await OBR.contextMenu.remove(ID).catch(()=>undefined);signature="";
    if(wanted!=="off")await OBR.contextMenu.create({id:ID,icons:[{icon:new URL("icon.svg",window.location.href).href,label:tr("rosterAdd"),filter:{min:1,roles:["GM"],every:getTacticalTokenContextKeyFilters()}}],onClick:async(context)=>{
     const room=OBR.room.id,scene=epoch,current=()=>enabled()&&epoch===scene&&OBR.room.id===room;
     try{if(!current())return;const system=await readGameSystem();const count=await registerVisionTokens(context.items.map(i=>i.id),system,current);if(current())await OBR.notification.show(tr(count?"rosterAdded":"rosterNothing"),count?"SUCCESS":"INFO");}catch{if(current())await OBR.notification.show(tr("error"),"ERROR").catch(()=>undefined);}
    }});
    signature=wanted;
   }).catch(()=>undefined);
  };
  subscribeSceneReady(()=>{epoch++;});
  subscribePlayerChange(p=>{if(role!==p.role){role=p.role;epoch++;refresh();}});
  void OBR.player.getRole().then(r=>{if(!role){role=r;refresh();}}).catch(()=>undefined);
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES)refresh();});
  refresh();
 });
}
