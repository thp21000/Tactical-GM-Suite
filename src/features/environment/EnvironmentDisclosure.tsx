import type {ReactNode} from "react";
import {ChevronDown} from "lucide-react";
export function EnvironmentDisclosure({label,children}:{label:string;children:ReactNode}){
 return <details className="env-disclosure"><summary><span>{label}</span><ChevronDown size={14} aria-hidden="true"/></summary><div className="env-disclosure-body">{children}</div></details>;
}
