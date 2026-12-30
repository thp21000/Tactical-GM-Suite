import {DisclosureFrame} from "../../../../shared/components/DisclosureFrame";
import { createContext,useContext } from "react";
import {useRememberedFlag} from "../../../../shared/hooks/useRememberedUi";
type Props={title:string;defaultOpen?:boolean;storageKey?:string;children:React.ReactNode};
const ParentKey=createContext("root");
export const CollapsibleSection=({title,defaultOpen=false,storageKey,children}:Props)=>{
 const parent=useContext(ParentKey);
 const key=parent+"/"+(storageKey??title);
 const [open,setOpen]=useRememberedFlag("calendar/section/"+key,defaultOpen);
 return <DisclosureFrame title={title} open={open} onToggle={()=>setOpen(v=>!v)}><ParentKey.Provider value={key}>{children}</ParentKey.Provider></DisclosureFrame>;
};
