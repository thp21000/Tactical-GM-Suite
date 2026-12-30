import { useId, useState, type ReactNode } from "react";
import {useRememberedFlag} from "../hooks/useRememberedUi";
import {DisclosureFrame} from "./DisclosureFrame";

type CollapsibleSectionProps = {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  memoryKey?: string;
  children: ReactNode;
};

export function CollapsibleSection({
  title,
  summary,
  defaultOpen = false,
  memoryKey,
  children,
}: CollapsibleSectionProps) {
  const id=useId();
  const [localOpen,setLocalOpen]=useState(defaultOpen);
  const [remembered,setRemembered]=useRememberedFlag(memoryKey??"unused/"+id,defaultOpen);
  const isOpen=memoryKey?remembered:localOpen;
  const setIsOpen=memoryKey?setRemembered:setLocalOpen;

  return <DisclosureFrame title={title} summary={summary} open={isOpen} onToggle={()=>setIsOpen(current=>!current)}>{children}</DisclosureFrame>;
}
