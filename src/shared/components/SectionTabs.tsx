import type {ReactNode} from "react";
import "./sectionTabs.css";

type SectionTab<T extends string>={id:T;label:string;icon?:ReactNode};
// These are section navigation buttons, not ARIA tabs: all remain reachable
// with Tab, and the selected section is exposed through aria-pressed.
export function SectionTabs<T extends string>({label,value,items,onChange,className=""}:{
 label:string;value:T;items:readonly SectionTab<T>[];onChange:(value:T)=>void;className?:string;
}){
 return <nav className={["tgm-section-tabs",className].filter(Boolean).join(" ")} aria-label={label}>
  {items.map(item=><button type="button" key={item.id} aria-pressed={value===item.id} onClick={()=>onChange(item.id)}>
   {item.icon?<span className="tgm-section-tabs__icon" aria-hidden="true">{item.icon}</span>:null}
   <span className="tgm-section-tabs__label">{item.label}</span>
  </button>)}
 </nav>;
}
