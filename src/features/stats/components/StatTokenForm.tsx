import {useI18n} from "../../../i18n";
import { FormEvent, useState } from "react";
import { Button } from "../../../shared/components/Button";
import { STAT_TOKEN_TYPE_OPTIONS } from "../services/statLabels";
import type {
  StatTokenInput,
  StatTokenType,
  StatTrackedToken,
} from "../statTypes";

type Props = {
  token?: StatTrackedToken;
  editNotes?:boolean;
  onCancel?: () => void;
  onSubmit: (input: StatTokenInput) => void;
};

export function StatTokenForm({ onCancel, onSubmit, token,editNotes=true }: Props) {
  const {t,ui}=useI18n();
  const [name, setName] = useState(token?.name ?? "");
  const [tokenType, setTokenType] = useState<StatTokenType>(
    token?.tokenType ?? "other",
  );
  const [notes, setNotes] = useState(token?.notes ?? "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    onSubmit({
      sourceItemId: token?.sourceItemId,
      name,
      tokenType,
      // L'assignation joueur est désormais administrée par les Token Tools du Core.
      // Le formulaire Stats la préserve mais ne la modifie plus.
      assignedPlayerId: token?.assignedPlayerId,
      assignedPlayerName: token?.assignedPlayerName,
      ...(editNotes?{notes}:{}),
      isHiddenFromPlayers: token?.isHiddenFromPlayers,
    });

    if (!token) {
      setName("");
      setTokenType("other");
      setNotes("");
    }
  }

  return (
    <form className="stat-form" onSubmit={submit}>
      <label>
        {t("ui.nom")}
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </label>

      <label>
        {t("ui.type")}
        <select
          value={tokenType}
          onChange={(event) =>
            setTokenType(event.target.value as StatTokenType)
          }
        >
          {STAT_TOKEN_TYPE_OPTIONS.map((item) => (
            <option key={item.value} value={item.value}>
              {ui(item.label)}
            </option>
          ))}
        </select>
      </label>

      {editNotes?<label className="stat-form__wide">
        {t("ui.notes")}
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
        />
      </label>:null}

      <div className="stat-form__actions">
        <Button type="submit">{token ? t("ui.enregistrer") : t("ui.ajouter")}</Button>
        {onCancel ? <Button onClick={onCancel}>{t("ui.annuler")}</Button> : null}
      </div>
    </form>
  );
}
