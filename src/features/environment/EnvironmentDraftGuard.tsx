import {createContext,useContext,useLayoutEffect,useId,useCallback,useRef,useState} from "react";
import {draftNavigationDecision,type DraftState} from "./environmentDraftModel";
type Register=(id:string,state:DraftState|null)=>void;
export const EnvironmentDraftContext=createContext<Register|null>(null);
export function useEnvironmentDraft(dirty:boolean,busy:boolean){
 const register=useContext(EnvironmentDraftContext),id=useId();
 useLayoutEffect(()=>{
  if(!register)return;
  register(id,{dirty,busy});
  return()=>register(id,null);
 },[register,id,dirty,busy]);
}
export function useEnvironmentDraftRegistry(){
 const states=useRef(new Map<string,DraftState>()),[decision,setDecision]=useState<ReturnType<typeof draftNavigationDecision>>("allow");
 const register=useCallback<Register>((id,state)=>{
  if(state)states.current.set(id,state);else states.current.delete(id);
  setDecision(draftNavigationDecision(states.current.values()));
 },[]);
 return {register,decision,current:()=>draftNavigationDecision(states.current.values())};
}
