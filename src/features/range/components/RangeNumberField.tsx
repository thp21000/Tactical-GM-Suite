import {useState,useRef} from "react";
export function RangeNumberField({value,onValue,min=0,disabled=false}:{value:number;onValue:(value:number)=>void;min?:number;disabled?:boolean}){
 const [draft,setDraft]=useState<string|null>(null);
 const cancel=useRef(false);
 function commit(){const text=draft;setDraft(null);if(cancel.current){cancel.current=false;return;}if(text===null)return;const next=Number(text);if(text.trim()&&Number.isFinite(next)&&next>=min&&next!==value)onValue(next);}
 return <input type="number" step="any" min={min} inputMode="decimal" disabled={disabled} value={draft??String(value)} onChange={e=>setDraft(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}else if(e.key==="Escape"){e.preventDefault();cancel.current=true;e.currentTarget.blur();}}}/>;
}
