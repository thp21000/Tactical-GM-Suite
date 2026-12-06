import {useI18n} from "../../../i18n";
import { useState, useRef, useLayoutEffect, type ReactNode } from "react";

type Props = { label: string; confirmLabel: string; onConfirm: () => void; icon?: ReactNode };
export function StatConfirmAction({label, confirmLabel, onConfirm, icon}: Props) {
  const {t}=useI18n();
  const [armed, setArmed] = useState(false);
  const cancel=useRef<HTMLButtonElement>(null),trigger=useRef<HTMLButtonElement>(null),restore=useRef(false);
  useLayoutEffect(()=>{if(armed)cancel.current?.focus();else if(restore.current){restore.current=false;trigger.current?.focus();}},[armed]);
  const disarm=()=>{restore.current=true;setArmed(false);};
  return armed ? (
    <div className="stat-ws-confirm" role="group" aria-label={confirmLabel} onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();disarm();}}}>
      <button type="button" className="stat-ws-danger" onClick={() => {setArmed(false); onConfirm();}}>{icon}{confirmLabel}</button>
      <button ref={cancel} type="button" onClick={disarm}>{t("ui.annuler")}</button>
    </div>
  ) : (
    <button ref={trigger} type="button" className="stat-ws-danger" onClick={() => setArmed(true)}>{icon}{label}</button>
  );
}
