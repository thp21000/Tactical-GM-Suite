import {useCallback,useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {privateNotesSignal,type PrivateNotesDocument} from "../services/statPrivateNoteModel";
import {readStoredPrivateNotes,savePrivateNote} from "../services/statPrivateNoteStorage";
import type {StatTrackedToken} from "../statTypes";
export function usePrivateNotes(enabled:boolean){
 const [doc,setDoc]=useState<PrivateNotesDocument|undefined>(),[ready,setReady]=useState(false),[error,setError]=useState(false);
 const generation=useRef(0);
 const loadedRoom=useRef<string|undefined>(undefined);
 const roomId=enabled&&OBR.isAvailable&&OBR.isReady?OBR.room.id:undefined;
 const refresh=useCallback(async()=>{
  if(!roomId)return;
  const run=++generation.current;
  try{const next=await readStoredPrivateNotes(roomId);if(run===generation.current){loadedRoom.current=roomId;setDoc(next);setReady(true);setError(false);}}
  catch(cause){console.warn("[Stats notes]",cause);if(run===generation.current){setDoc(undefined);setReady(false);setError(true);}}
 },[roomId]);
 useEffect(()=>{
  generation.current++;loadedRoom.current=undefined;setDoc(undefined);setReady(false);setError(false);
  if(!roomId)return;
  void refresh();
  const changed=(e:StorageEvent)=>{if(e.key===null||e.key===privateNotesSignal(roomId))void refresh();};
  window.addEventListener("storage",changed);
  return ()=>{generation.current++;window.removeEventListener("storage",changed);};
 },[roomId,refresh]);
 const save=useCallback(async(token:StatTrackedToken,text:string)=>{
  if(!roomId||!ready||error)throw Error("privateNotesInvalid");
  await savePrivateNote(token,text);await refresh();
 },[roomId,ready,error,refresh]);
 return {doc:roomId&&loadedRoom.current===roomId?doc:undefined,ready:!!roomId&&loadedRoom.current===roomId&&ready,error:!!roomId&&error,save,refresh};
}
export type PrivateNotesController=ReturnType<typeof usePrivateNotes>;
