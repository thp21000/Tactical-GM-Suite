import type {ReactNode} from "react";
import {ChevronDown} from "lucide-react";
export function EnvironmentDisclosure({label,children,onOpenChange}:{label:string;children:ReactNode;onOpenChange?:(open:boolean)=>void}){
 return <details className="env-disclosure" onToggle={e=>onOpenChange?.(e.currentTarget.open)}><summary><span>{label}</span><ChevronDown size={14} aria-hidden="true"/></summary><div className="env-disclosure-body">{children}</div></details>;
}
