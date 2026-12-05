import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { StatConfirmAction } from "./StatConfirmAction";
import {
  STAT_TOKEN_TYPE_OPTIONS,
  STAT_TRACKER_VISIBILITY_LABELS,
  STAT_TRACKER_VISUAL_TYPE_LABELS,
} from "../services/statLabels";
import { getTrackerIcon } from "../services/statTrackerIcons";
import type {
  StatTokenType,
  StatTrackerInput,
  StatTrackerPresetMap,
} from "../statTypes";
import { StatTrackerForm } from "./StatTrackerForm";

type Props = {
  presets: StatTrackerPresetMap;
  onAddTracker: (tokenType: StatTokenType, input: StatTrackerInput) => void;
  onRemoveTracker: (tokenType: StatTokenType, trackerIndex: number) => void;
  onResetPreset: (tokenType: StatTokenType) => void;
  onResetPresets: () => void;
};

export function StatPresetManager({
  onAddTracker,
  onRemoveTracker,
  onResetPreset,
  onResetPresets,
  presets,
}: Props) {
  const [selectedType, setSelectedType] = useState<StatTokenType>("pc");
  const [isAddingTracker, setIsAddingTracker] = useState(false);

  const preset = presets[selectedType];

  return (
    <div className="stat-ws-surface stat-ws-presets">
      <header className="stat-ws-presets__head">
        <div><h2>Presets</h2><p>Trackers par défaut selon le type de token.</p></div>
        <button type="button" className="stat-ws-primary" onClick={() => setIsAddingTracker(true)}><Plus size={15}/> Tracker</button>
      </header>
      <label className="stat-ws-field">Type de token
        <select value={selectedType} onChange={event => setSelectedType(event.target.value as StatTokenType)}>
          {STAT_TOKEN_TYPE_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <div className="stat-ws-presets__list">
        {preset.trackers.length ? preset.trackers.map((tracker, index) => {
          const icon = getTrackerIcon(tracker.iconId);
          return (
            <div className="stat-ws-preset-row" key={`${tracker.name}-${index}`}>
              <span className="stat-ws-preset-icon">{icon.src ? <img src={icon.src} alt="" draggable={false}/> : icon.symbol}</span>
              <div><strong>{tracker.name}</strong><small>{STAT_TRACKER_VISUAL_TYPE_LABELS[tracker.visualType]} · {STAT_TRACKER_VISIBILITY_LABELS[tracker.visibility ?? "public"]}</small></div>
              <button type="button" className="stat-ws-icon-button" title="Retirer" aria-label={`Retirer ${tracker.name} du preset`} onClick={() => onRemoveTracker(selectedType,index)}><Trash2 size={15}/></button>
            </div>
          );
        }) : <p className="stat-ws-empty">Ce preset ne contient aucun tracker.</p>}
      </div>
      <details className="stat-ws-preset-reset">
        <summary>Réinitialisation des presets</summary>
        <StatConfirmAction label="Réinitialiser ce preset" confirmLabel="Confirmer ce preset" onConfirm={() => onResetPreset(selectedType)}/>
        <StatConfirmAction label="Réinitialiser tous les presets" confirmLabel="Confirmer tous les presets" onConfirm={onResetPresets}/>
      </details>
      {isAddingTracker ? <StatTrackerForm onCancel={() => setIsAddingTracker(false)}
        onSubmit={input => {onAddTracker(selectedType,input); setIsAddingTracker(false);}}/> : null}
    </div>
  );
}
