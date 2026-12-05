import {useCallback,useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import type {ObrReadyState} from "../../../core/obr/obrReady";
import type {InitiativeEncounterState,InitiativeParticipantInput} from "../initiativeTypes";
import {createEmptyEncounter} from "../services/initiativeParticipants";
import {readInitiativeState,subscribeToInitiativeState,mutateInitiativeState} from "../services/initiativeStorage";
import {activeParticipant,addParticipants,editParticipant,removeParticipant,toggleParticipant,sortEncounter,stepEncounter,newEncounter,startCombat,endCombat} from "../services/initiativeEncounter";

export function useInitiativeState(obr:ObrReadyState){
 const [encounter,setEncounter]=useState(createEmptyEncounter);
 const [role,setRole]=useState<"GM"|"PLAYER"|null>(null);
 const [loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
 const [retry,setRetry]=useState(0);
 const revision=useRef(0),generation=useRef(0),pending=useRef(false);
 useEffect(()=>{
   const epoch=++generation.current;
   let alive=true,roleRevision=0;
   setLoaded(false);setRole(null);setError(null);setBusy(false);
   if(obr.isAvailable&&!obr.isReady)return;
   const update=(state:InitiativeEncounterState)=>{revision.current++;if(alive){setEncounter(state);setLoaded(true);}};
   const off=subscribeToInitiativeState(update);
   const offRole=obr.isAvailable?OBR.player.onChange(p=>{roleRevision++;if(alive)setRole(p.role);}):()=>undefined;
   const initialRevision=revision.current,initialRole=roleRevision;
   void Promise.all([readInitiativeState(),obr.isAvailable?OBR.player.getRole():Promise.resolve("GM" as const)]).then(([state,nextRole])=>{
     if(!alive||epoch!==generation.current)return;
     if(initialRevision===revision.current)update(state);
     if(initialRole===roleRevision)setRole(nextRole);
   }).catch(e=>{if(alive)setError(e instanceof Error?e.message:String(e));});
   return()=>{alive=false;off();offRole();generation.current++;};
 },[obr.isAvailable,obr.isReady,retry]);
 const isGm=role==="GM";
 const change=useCallback(async(operation:(state:InitiativeEncounterState)=>InitiativeEncounterState):Promise<boolean>=>{
   if(!loaded||!isGm||pending.current)return false;
   pending.current=true;setBusy(true);setError(null);
   const epoch=generation.current,rev=revision.current;
   try{
     const state=await mutateInitiativeState(operation);
     if(epoch===generation.current&&rev===revision.current)setEncounter(state);
     return true;
   }catch(e){if(epoch===generation.current)setError(e instanceof Error?e.message:String(e));return false;}
   finally{pending.current=false;if(epoch===generation.current)setBusy(false);}
 },[loaded,isGm]);
 return {encounter,activeParticipant:activeParticipant(encounter),isGm,roleKnown:role!==null,loaded,busy,error,retry:()=>setRetry(n=>n+1),
   addParticipant:(input:InitiativeParticipantInput)=>change(s=>addParticipants(s,[input])),
   updateParticipant:(id:string,input:InitiativeParticipantInput)=>change(s=>editParticipant(s,id,input)),
   removeParticipant:(id:string)=>change(s=>removeParticipant(s,id)),
   toggleActive:(id:string)=>change(s=>toggleParticipant(s,id,"isActive")),
   toggleDefeated:(id:string)=>change(s=>toggleParticipant(s,id,"isDefeated")),
   toggleHidden:(id:string)=>change(s=>toggleParticipant(s,id,"isHiddenFromPlayers")),
   sortParticipants:()=>change(sortEncounter),goToNextTurn:()=>change(s=>stepEncounter(s,1)),goToPreviousTurn:()=>change(s=>stepEncounter(s,-1)),resetEncounter:()=>change(newEncounter),startCombat:()=>change(startCombat),endCombat:()=>change(endCombat)};
}
