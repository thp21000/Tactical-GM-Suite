import {DisclosureFrame,type DisclosureTone} from "../../../../../shared/components/DisclosureFrame";
import {type ReactNode} from "react";
import {useRememberedFlag} from "../../../../../shared/hooks/useRememberedUi";

type CollapsibleTone=DisclosureTone;

export const CollapsibleDetailSection = ({
  title,
  memoryKey,
  children,
  defaultOpen = false,
  empty = false,
  meta,
  tone = "default"
}: {
  title: string;
  memoryKey?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  empty?: boolean;
  meta?: string;
  tone?: CollapsibleTone;
}) => {
  const [isOpen, setIsOpen] = useRememberedFlag("calendar/detail/"+(memoryKey??title),defaultOpen);
  return <DisclosureFrame title={title} meta={meta} open={isOpen} tone={tone} empty={empty} onToggle={()=>setIsOpen(current=>!current)}>{children}</DisclosureFrame>;
};
