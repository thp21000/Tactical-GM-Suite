import {useI18n} from "../../../i18n";
import { useState, type ReactNode } from "react";

type Props = { label: string; confirmLabel: string; onConfirm: () => void; icon?: ReactNode };
export function StatConfirmAction({label, confirmLabel, onConfirm, icon}: Props) {
  const {t}=useI18n();
  const [armed, setArmed] = useState(false);
  return armed ? (
    <div className="stat-ws-confirm">
      <button type="button" className="stat-ws-danger" onClick={() => {setArmed(false); onConfirm();}}>{icon}{confirmLabel}</button>
      <button type="button" onClick={() => setArmed(false)}>{t("ui.annuler")}</button>
    </div>
  ) : (
    <button type="button" className="stat-ws-danger" onClick={() => setArmed(true)}>{icon}{label}</button>
  );
}
