import {useCallback,useSyncExternalStore,type Dispatch,type SetStateAction} from "react";
import {uiMemory,type UiValue} from "../../core/storage/uiMemory";

function useRememberedValue<T extends UiValue>(key:string,fallback:T,valid:(value:unknown)=>value is T):[T,Dispatch<SetStateAction<T>>]{
  const snapshot=()=>{const value=uiMemory.read(key);return valid(value)?value:fallback;};
  const subscribe=useCallback((listener:()=>void)=>uiMemory.subscribe(key,listener),[key]);
  const value=useSyncExternalStore(subscribe,snapshot,()=>fallback);
  const set:Dispatch<SetStateAction<T>>=useCallback(next=>{
    const stored=uiMemory.read(key);
    const current=valid(stored)?stored:fallback;
    const result=typeof next==="function"?(next as (previous:T)=>T)(current):next;
    if(valid(result))uiMemory.write(key,result);
  },[key,fallback,valid]);
  return [value,set];
}
export function useRememberedFlag(key:string,fallback:boolean){
  return useRememberedValue(key,fallback,(value):value is boolean=>typeof value==="boolean");
}
export function useRememberedChoice<T extends string>(key:string,fallback:T,choices:readonly T[]){
  return useRememberedValue(key,fallback,(value):value is T=>typeof value==="string"&&choices.includes(value as T));
}
const isRememberedText=(value:unknown):value is string=>typeof value==="string"&&value.length<=4096;
export function useRememberedText(key:string,fallback=""){
  return useRememberedValue(key,fallback,isRememberedText);
}
