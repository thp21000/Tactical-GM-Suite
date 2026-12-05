import { useState } from "react";

type Props = { label: string; confirmLabel: string; onConfirm: () => void };
export function StatConfirmAction({label, confirmLabel, onConfirm}: Props) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <div className="stat-ws-confirm">
      <button type="button" className="stat-ws-danger" onClick={() => {setArmed(false); onConfirm();}}>{confirmLabel}</button>
      <button type="button" onClick={() => setArmed(false)}>Annuler</button>
    </div>
  ) : (
    <button type="button" className="stat-ws-danger" onClick={() => setArmed(true)}>{label}</button>
  );
}
