import {subscribeSceneReady,subscribeSceneItems} from "../../../core/obr/sdkEvents";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {needsNoteMigration,migrateScenePrivateNotes} from "./statPrivateNoteStorage";
import {readPreferences} from "../../../core/storage/preferences";
import {translate} from "../../../i18n/translate";
export function setupPrivateNoteMigration(){
 let disposed=false,gm=false,ready=false,running=false,reported=false,dirty=false;
 let timer:ReturnType<typeof setTimeout>|undefined,epoch=0;
 const schedule=()=>{
  if(disposed||!gm||!ready||running||!dirty||reported||timer!==undefined)return;
  timer=setTimeout(()=>{timer=undefined;void flush();},500);
 };
 async function flush(){
  if(disposed||!gm||!ready||running||!dirty)return;
  running=true;dirty=false;
  try{await migrateScenePrivateNotes();reported=false;}
  catch(error){console.warn("[Stats private notes migration]",error);if(!reported&&gm){reported=true;void OBR.notification.show(translate(readPreferences().language,"stats.privateNotes.migrationError"),"ERROR").catch(()=>undefined);}}
  finally{running=false;if(!reported)schedule();}
 }
 const inspect=(items:Item[])=>{if(gm&&ready&&items.some(needsNoteMigration)){dirty=true;schedule();}};
 async function refresh(){
  const run=++epoch;
  try{const [role,nextReady]=await Promise.all([OBR.player.getRole(),OBR.scene.isReady()]);
   if(disposed||run!==epoch)return;
   lastRole=role;gm=role==="GM";ready=nextReady;reported=false;
   if(gm&&ready){dirty=true;schedule();}
  }catch(error){console.warn("[Stats private notes readiness]",error);}
 }
 const offItems=subscribeSceneItems(inspect);
 const offScene=subscribeSceneReady(value=>{ready=false;dirty=false;epoch++;if(timer!==undefined)clearTimeout(timer);timer=undefined;if(value)void refresh();});
 let lastRole:string|undefined;
 const offRole=OBR.player.onChange(player=>{if(lastRole!==player.role){lastRole=player.role;gm=false;void refresh();}});
 void refresh();
 return ()=>{disposed=true;epoch++;if(timer!==undefined)clearTimeout(timer);offItems();offScene();offRole();};
}
