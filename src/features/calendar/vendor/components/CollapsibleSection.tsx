import { createContext,useContext } from "react";
import {useRememberedFlag} from "../../../../shared/hooks/useRememberedUi";
type Props={title:string;defaultOpen?:boolean;storageKey?:string;children:React.ReactNode};
const ParentKey=createContext("root");
export const CollapsibleSection=({title,defaultOpen=false,storageKey,children}:Props)=>{
 const parent=useContext(ParentKey);
 const key=parent+"/"+(storageKey??title);
 const [open,setOpen]=useRememberedFlag("calendar/section/"+key,defaultOpen);
 return <section style={{border:"1px solid #374151",borderRadius:8,marginBottom:8,overflow:"hidden"}}>
   <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} style={{width:"100%",textAlign:"left",background:"#161b2b",color:"#e5e7eb",border:0,padding:"8px 10px",fontWeight:700,display:"flex",justifyContent:"space-between"}}><span>{title}</span><span>{open?"▾":"▸"}</span></button>
   {open?<ParentKey.Provider value={key}><div style={{padding:8,background:"#10131a"}}>{children}</div></ParentKey.Provider>:null}
 </section>;
};
