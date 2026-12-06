import {trackerDisplayName} from "../services/statPresetNames";
import {useI18n} from "../../../i18n";
import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "../../../shared/components/Button";
import { getTrackerIcon, getTrackerIconAccent } from "../services/statTrackerIcons";
import type { StatTracker } from "../statTypes";
import { parseInlineMath } from "../services/statTrackerNumbers";
import { canQuickModifyTracker } from "../services/statTrackers";

type Props = {
  canEdit: boolean;
  tracker: StatTracker;
  onChange: (delta: number) => void;
  onToggle?: () => void;
};

type ValueOrbProps = Props & {
  standalone?: boolean;
};

function StatValueOrb({ canEdit, onChange, standalone = false, tracker }: ValueOrbProps) {
  const {t}=useI18n();
  const value = tracker.value ?? tracker.current ?? 0;
  const icon = getTrackerIcon(tracker.iconId);
  const accent = getTrackerIconAccent(tracker.iconId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [editing, value]);

  const cancelEdit = () => {
    setDraft(String(value));
    setEditing(false);
  };

  const commitEdit = () => {
    const nextValue = parseInlineMath(draft, value);
    if (nextValue === null || !Number.isFinite(nextValue)) {
      cancelEdit();
      return;
    }

    const delta = nextValue - value;
    if (delta !== 0) onChange(delta);
    setDraft(String(nextValue));
    setEditing(false);
  };

  const style = {
    "--stat-counter-accent": accent,
  } as CSSProperties;

  return (
    <div
      className={`stat-counter-bar__orb${editing ? " is-editing" : ""}${
        standalone ? " stat-counter-bar__orb--standalone" : ""
      }`}
      style={style}
    >
      <span className="stat-counter-bar__orb-glass" aria-hidden="true" />
      <span className="stat-counter-bar__icon" aria-hidden="true">
        {icon.src ? <img alt="" draggable={false} src={icon.src} /> : icon.symbol ?? "◆"}
      </span>

      <span className="stat-counter-bar__value-slot">
        {editing ? (
          <input
            aria-label={t("ui.tracker.currentNamed",{name:trackerDisplayName(tracker,t)})}
            autoFocus
            className="stat-counter-bar__value-input"
            inputMode="decimal"
            placeholder="+3"
            title={t("ui.valeur.directe.ou.calcul.3.2.2.2")}
            type="text"
            value={draft}
            onBlur={commitEdit}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitEdit();
              } else if (event.key === "Escape") {
                event.preventDefault();
                cancelEdit();
              }
            }}
          />
        ) : (
          <button
            className="stat-counter-bar__value-button"
            disabled={!canEdit}
            title={
              canEdit
                ? t("ui.cliquer.pour.saisir.une.valeur.ou.un.calcul.3.2.2.2")
                : t("ui.lecture.seule")
            }
            type="button"
            onClick={() => {
              if (canEdit) setEditing(true);
            }}
          >
            {value}
          </button>
        )}
      </span>
    </div>
  );
}

function StatCounterBar({ canEdit, onChange, tracker }: Props) {
  const {t}=useI18n();
  const accent = getTrackerIconAccent(tracker.iconId);
  const style = {
    "--stat-counter-accent": accent,
  } as CSSProperties;

  return (
    <div className="stat-counter-bar" style={style} aria-label={t("ui.tracker.controlsNamed",{name:trackerDisplayName(tracker,t)})}>
      <div className="stat-counter-bar__rail">
        <button
          className="stat-counter-bar__step stat-counter-bar__step--minus-five"
          disabled={!canEdit}
          title={t("ui.retirer.5")}
          type="button"
          onClick={() => onChange(-5)}
        >
          -5
        </button>
        <button
          className="stat-counter-bar__step stat-counter-bar__step--minus-one"
          disabled={!canEdit}
          title={t("ui.retirer.1")}
          type="button"
          onClick={() => onChange(-1)}
        >
          −
        </button>
        <button
          className="stat-counter-bar__step stat-counter-bar__step--plus-one"
          disabled={!canEdit}
          title={t("ui.ajouter.1")}
          type="button"
          onClick={() => onChange(1)}
        >
          +
        </button>
        <button
          className="stat-counter-bar__step stat-counter-bar__step--plus-five"
          disabled={!canEdit}
          title={t("ui.ajouter.5")}
          type="button"
          onClick={() => onChange(5)}
        >
          +5
        </button>

        <StatValueOrb canEdit={canEdit} onChange={onChange} tracker={tracker} />
      </div>
    </div>
  );
}

function StatFixedOrb({ canEdit, onChange, tracker }: Props) {
  const {t}=useI18n();
  return (
    <div className="stat-fixed-orb" aria-label={t("ui.tracker.valueNamed",{name:trackerDisplayName(tracker,t)})}>
      <StatValueOrb canEdit={canEdit} onChange={onChange} standalone tracker={tracker} />
    </div>
  );
}

function StatToggleOrb({ canEdit, onChange, onToggle, tracker }: Props) {
  const {t}=useI18n();
  const icon = getTrackerIcon(tracker.iconId);
  const accent = getTrackerIconAccent(tracker.iconId);
  const enabled = tracker.enabled ?? false;
  const style = {
    "--stat-counter-accent": accent,
  } as CSSProperties;

  return (
    <div className="stat-fixed-orb stat-toggle-orb" aria-label={`${trackerDisplayName(tracker,t)} : ${t(enabled?"ui.actif":"ui.inactif")}`}>
      <button
        aria-pressed={enabled}
        className={`stat-counter-bar__orb stat-counter-bar__orb--standalone stat-toggle-orb__button${
          enabled ? " is-active" : " is-inactive"
        }`}
        disabled={!canEdit}
        style={style}
        title={canEdit ? (enabled ? t("ui.cliquer.pour.desactiver") : t("ui.cliquer.pour.activer")) : enabled ? t("ui.actif") : t("ui.inactif")}
        type="button"
        onClick={() => {
          if (!canEdit) return;
          if (onToggle) onToggle();
          else onChange(0);
        }}
      >
        <span className="stat-counter-bar__orb-glass" aria-hidden="true" />
        <span className="stat-counter-bar__icon" aria-hidden="true">
          {icon.src ? <img alt="" draggable={false} src={icon.src} /> : icon.symbol ?? "◆"}
        </span>
      </button>
    </div>
  );
}

export function StatTrackerValueControls({ canEdit, onChange, onToggle, tracker }: Props) {
  const {t}=useI18n();
  if (tracker.visualType === "counter") {
    return <StatCounterBar canEdit={canEdit} onChange={onChange} tracker={tracker} />;
  }

  if (tracker.visualType === "readonly") {
    return <StatFixedOrb canEdit={canEdit} onChange={onChange} tracker={tracker} />;
  }

  if (tracker.visualType === "toggle") {
    return (
      <StatToggleOrb
        canEdit={canEdit}
        onChange={onChange}
        onToggle={onToggle}
        tracker={tracker}
      />
    );
  }

  if (!canEdit || !canQuickModifyTracker(tracker)) return null;
  return (
    <div className="stat-tracker-controls" aria-label={t("ui.tracker.controlsNamed",{name:trackerDisplayName(tracker,t)})}>
      <Button onClick={() => onChange(-5)}>-5</Button>
      <Button onClick={() => onChange(-1)}>-1</Button>
      <Button onClick={() => onChange(1)}>+1</Button>
      <Button onClick={() => onChange(5)}>+5</Button>
    </div>
  );
}