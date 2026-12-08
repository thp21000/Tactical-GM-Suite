import OBR,{buildImage,isImage} from "@owlbear-rodeo/sdk";
import {createOperationScope} from "../../core/obr/operationScope";
import {subscribeSceneReady} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {normalizeNpcToken,presetTokenPath,type NpcToken} from "./tavernNpcModel";
import type {TavernPerson} from "./tavernLifeModel";
import {TAVERN_NPC_KEY as KEY} from "./tavernDialogueModel";
export type SceneTokenOption={name:string;token:Extract<NpcToken,{kind:"scene"}>};
export function npcTokenUrl(token:NpcToken){return token.kind==="preset"?new URL(import.meta.env.BASE_URL+presetTokenPath(token),window.location.origin).href:token.url;}
async function scoped<T>(roomId:string,work:(check:()=>void)=>Promise<T>):Promise<T>{
 if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==roomId)throw Error("scope");
 const scope=createOperationScope(()=>OBR.room.id),off=subscribeSceneReady(()=>scope.invalidate());
 try{
  if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())throw Error("scope");scope.assertCurrent();
  return await work(scope.assertCurrent);
 }finally{off();scope.close();}
}
export async function listSceneTokens(roomId:string):Promise<SceneTokenOption[]>{
 return scoped(roomId,async check=>{
  const items=await OBR.scene.items.getItems();check();
  return items.filter(isImage).filter(isSupportedTacticalTokenItem).flatMap(item=>{
   try{const token=normalizeNpcToken({kind:"scene",itemId:item.id,...item.image});return token.kind==="scene"?[{name:item.name||item.id,token}]:[];}catch{return [];}
  }).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,200);
 });
}
let queue:Promise<unknown>=Promise.resolve();
export function showNpcToken(roomId:string,tavernId:string,person:TavernPerson){
 const token=person.token;if(!token)return Promise.reject(Error("token"));
 // The scope starts before queuing, so changing scene while waiting cancels.
 return scoped(roomId,check=>{
  const work=async()=>{
   check();const items=await OBR.scene.items.getItems();check();
   const marker=tavernId+"/"+person.id;
   const existing=items.find(i=>isSupportedTacticalTokenItem(i)&&i.metadata[KEY]===marker)??(token.kind==="scene"?items.find(i=>i.id===token.itemId&&isSupportedTacticalTokenItem(i)&&(!i.metadata[KEY]||i.metadata[KEY]===marker)):undefined);
   if(await OBR.player.getRole()!=="GM")throw Error("scope");check();
   if(existing){if(!existing.visible||existing.metadata[KEY]!==marker)await OBR.scene.items.updateItems([existing.id],drafts=>{check();for(const i of drafts){if(i.metadata[KEY]&&i.metadata[KEY]!==marker)throw Error("scope");i.visible=true;i.metadata[KEY]=marker;}});check();return;}
   const width=token.kind==="preset"?256:token.width,height=token.kind==="preset"?256:token.height;
   const [w,h]=await Promise.all([OBR.viewport.getWidth(),OBR.viewport.getHeight()]);check();
   const position=await OBR.viewport.inverseTransformPoint({x:w/2,y:h/2});check();
   const item=buildImage({width,height,url:npcTokenUrl(token),mime:token.kind==="preset"?"image/svg+xml":token.mime},{dpi:Math.max(width,height),offset:{x:width/2,y:height/2}}).layer("CHARACTER").position(position).name(person.name).plainText(person.name).metadata({[KEY]:marker}).build();
   if(await OBR.player.getRole()!=="GM")throw Error("scope");check();await OBR.scene.items.addItems([item]);check();
  };
  const next=queue.catch(()=>undefined).then(work);queue=next;return next;
 });
}
