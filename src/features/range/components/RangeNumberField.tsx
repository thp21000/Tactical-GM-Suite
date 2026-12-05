import {useEffect,useState} from "react";
export function RangeNumberField({value,onValue,min=0}:{value:number;onValue:(value:number)=>void;min?:number}){
 const [draft,setDraft]=useState(String(value));
 const [focused,setFocused]=useState(false);
 useEffect(()=>{if(!focused)setDraft(String(value));},[value,focused]);
 return <input type="number" step="any" min={min} inputMode="decimal" value={draft} onFocus={()=>setFocused(true)} onChange={e=>{const text=e.target.value;setDraft(text);const next=Number(text);if(text.trim()&&Number.isFinite(next)&&next>=min)onValue(next);}} onBlur={()=>{setFocused(false);setDraft(String(value));}}/>;
}
