import {useId,type ReactNode} from "react";
import {ChevronRight} from "lucide-react";
export type DisclosureTone="default"|"gm"|"warning"|"success";
export function DisclosureChevron({className=""}:{className?:string}){
 return <ChevronRight className={"tgm-disclosure-chevron "+className} size={16} aria-hidden="true" focusable="false"/>;
}
type Props={title:ReactNode;summary?:ReactNode;meta?:ReactNode;open:boolean;onToggle:()=>void;children:ReactNode;tone?:DisclosureTone;empty?:boolean};
// Presentation only: callers keep their own persistence and opening policy.
// Children are mounted only when open, just as in the original calendar sections.
export function DisclosureFrame({title,summary,meta,open,onToggle,children,tone="default",empty=false}:Props){
 const id=useId();
 return <section className="tgm-disclosure" data-tone={tone} data-empty={empty} data-open={open}>
  <button type="button" className="tgm-disclosure__header" id={id+"-header"} aria-expanded={open} aria-controls={id+"-body"} onClick={onToggle}>
   <span className="tgm-disclosure__copy"><strong>{title}</strong>{summary!==undefined&&summary!==null&&<small>{summary}</small>}</span>
   {meta!==undefined&&meta!==null&&<span className="tgm-disclosure__meta">{meta}</span>}
   <DisclosureChevron/>
  </button>
  <div className="tgm-disclosure__body" id={id+"-body"} hidden={!open}>{open?children:null}</div>
 </section>;
}
