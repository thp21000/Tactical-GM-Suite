import type {ReactNode} from "react";
export function EnvironmentDisclosure({label,children,onOpenChange}:{label:string;children:ReactNode;onOpenChange?:(open:boolean)=>void}){
 return <details className="tgm-disclosure tgm-native-disclosure" onToggle={e=>onOpenChange?.(e.currentTarget.open)}><summary><span>{label}</span></summary><div className="tgm-disclosure__body env-disclosure-body">{children}</div></details>;
}
