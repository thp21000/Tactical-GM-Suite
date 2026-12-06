import {readRoomMetadata,writeRoomMetadata} from "../../../core/obr/roomGateway";
import OBR from "@owlbear-rodeo/sdk";
import {ROOM_METADATA_KEYS} from "../../../core/constants/ids";
import {normalizeReachLibrary,type ReachCategory} from "./reachModel";
import type {GameSystemPreference} from "../../../core/config/appOptions";
const KEY=ROOM_METADATA_KEYS.RANGE_STATE;
const field=(system:GameSystemPreference)=>system==="DND5E"?"dndReachCategories":"reachCategories";
export async function readReachLibrary(system:GameSystemPreference="PF2E"):Promise<ReachCategory[]>{
 if(!OBR.isReady)throw Error("Owlbear not ready");
 const data=(await readRoomMetadata())[KEY] as Record<string,unknown>|undefined;
 return normalizeReachLibrary(data?.[field(system)]);
}
export function subscribeReachLibrary(fn:(categories:ReachCategory[])=>void,system:GameSystemPreference="PF2E"){
 return OBR.room.onMetadataChange(metadata=>{
  const data=metadata[KEY] as Record<string,unknown>|undefined;
  fn(normalizeReachLibrary(data?.[field(system)]));
 });
}
let queue:Promise<unknown>=Promise.resolve();
export function mutateReachLibrary(change:(categories:ReachCategory[])=>ReachCategory[],system:GameSystemPreference="PF2E"):Promise<ReachCategory[]>{
 const work=async()=>{
  if(await OBR.player.getRole()!=="GM")throw Error("GM only");
  const metadata=await readRoomMetadata(),current=metadata[KEY];
  const previous=current&&typeof current==="object"&&!Array.isArray(current)?current as Record<string,unknown>:{};
  const next=normalizeReachLibrary(change(normalizeReachLibrary(previous[field(system)])));
  await writeRoomMetadata({[KEY]:JSON.parse(JSON.stringify({...previous,[field(system)]:next}))});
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
