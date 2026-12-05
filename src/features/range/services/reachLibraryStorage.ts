import OBR from "@owlbear-rodeo/sdk";
import {ROOM_METADATA_KEYS} from "../../../core/constants/ids";
import {normalizeReachLibrary,type ReachCategory} from "./reachModel";
const KEY=ROOM_METADATA_KEYS.RANGE_STATE;
export async function readReachLibrary():Promise<ReachCategory[]>{
 if(!OBR.isReady)throw Error("Owlbear not ready");
 const data=(await OBR.room.getMetadata())[KEY] as {reachCategories?:unknown}|undefined;
 return normalizeReachLibrary(data?.reachCategories);
}
export function subscribeReachLibrary(fn:(categories:ReachCategory[])=>void){
 return OBR.room.onMetadataChange(metadata=>{
  const data=metadata[KEY] as {reachCategories?:unknown}|undefined;
  fn(normalizeReachLibrary(data?.reachCategories));
 });
}
let queue:Promise<unknown>=Promise.resolve();
export function mutateReachLibrary(change:(categories:ReachCategory[])=>ReachCategory[]):Promise<ReachCategory[]>{
 const work=async()=>{
  if(await OBR.player.getRole()!=="GM")throw Error("GM only");
  const metadata=await OBR.room.getMetadata(),current=metadata[KEY];
  const previous=current&&typeof current==="object"&&!Array.isArray(current)?current as Record<string,unknown>:{};
  const next=normalizeReachLibrary(change(normalizeReachLibrary(previous.reachCategories)));
  await OBR.room.setMetadata({[KEY]:JSON.parse(JSON.stringify({...previous,reachCategories:next}))});
  return next;
 };
 const run=()=>typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request("tactical-gm-suite:reach-library",work):work();
 const next=queue.catch(()=>undefined).then(run);queue=next;return next;
}
export const REACH_LIBRARY_MODAL="fr.quentin.tactical-gm-suite/reach-library";
export async function openReachLibrary(){
 const url=new URL(import.meta.env.BASE_URL,window.location.origin);
 url.searchParams.set("view","reach-library");
 await OBR.modal.open({id:REACH_LIBRARY_MODAL,url:url.href,width:680,height:660});
}
