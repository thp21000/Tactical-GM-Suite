import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {useI18n} from "../../../i18n";
import { useState } from "react";
import {useRememberedChoice,useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import { Plus, Trash2, Pencil } from "lucide-react";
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
  onUpdateTracker: (tokenType: StatTokenType, trackerIndex: number, input: StatTrackerInput) => void;
  onRemoveTracker: (tokenType: StatTokenType, trackerIndex: number) => void;
  onResetPreset: (tokenType: StatTokenType) => void;
  onResetPresets: () => void;
};

export function StatPresetManager({
  onAddTracker,
  onUpdateTracker,
  onRemoveTracker,
  onResetPreset,
  onResetPresets,
  presets,
}: Props) {
  const {gameSystem}=useAppPreferences();const {t,language}=useI18n();
  const [selectedType, setSelectedType] = useRememberedChoice<StatTokenType>("stats/preset/type","pc",STAT_TOKEN_TYPE_OPTIONS.map(option=>option.value));
  const [isAddingTracker, setIsAddingTracker] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [removingIndex, setRemovingIndex] = useState<number | null>(null);

  const [resetOpen,setResetOpen]=useRememberedFlag("stats/preset/reset",false);
  const preset = presets[selectedType];

  return (
    <div className="stat-ws-surface stat-ws-presets">
      <header className="stat-ws-presets__head">
        <div><h2>Presets</h2><p>Trackers par défaut selon le type de token.</p></div>
        <button type="button" className="stat-ws-primary" onClick={() => {setEditingIndex(null); setRemovingIndex(null); setIsAddingTracker(true);}}><Plus size={15}/> Tracker</button>
      </header>
      <label className="stat-ws-field">Type de token
        <select value={selectedType} onChange={event => {setSelectedType(event.target.value as StatTokenType); setEditingIndex(null); setRemovingIndex(null); setIsAddingTracker(false);}}>
          {STAT_TOKEN_TYPE_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      {gameSystem==="DND5E"&&(selectedType==="pc"||selectedType==="npc"||selectedType==="enemy")?<button type="button" className="stat-ws-primary" onClick={()=>{
        for(let level=1;level<=9;level++){
          const name="Emplacements de sort N"+level;
          if(!preset.trackers.some(x=>x.name===name||x.name==="Spell slots L"+level))onAddTracker(selectedType,{name:language==="fr"?name:"Spell slots L"+level,visualType:"bar",iconId:"arcane_book",current:0,max:0,visibility:selectedType==="pc"?"private":"gm",canPlayerEdit:selectedType==="pc",showOnToken:false});
        }
      }}><Plus size={15}/>{t("stats.dnd.spellSlots")}</button>:null}
      <div className="stat-ws-presets__list">
        {preset.trackers.length ? preset.trackers.map((tracker, index) => {
          const icon = getTrackerIcon(tracker.iconId);
          return (
            <div className="stat-ws-preset-row" key={`${tracker.name}-${index}`}>
              <span className="stat-ws-preset-icon">{icon.src ? <img src={icon.src} alt="" draggable={false}/> : icon.symbol}</span>
              <div><strong>{tracker.name}</strong><small>{STAT_TRACKER_VISUAL_TYPE_LABELS[tracker.visualType]} · {STAT_TRACKER_VISIBILITY_LABELS[tracker.visibility ?? "public"]}</small></div>
              <div className="stat-ws-preset-actions">
                <button type="button" className="stat-ws-icon-button" title="Modifier" aria-label={`Modifier ${tracker.name} dans le preset`} onClick={() => {setEditingIndex(index); setRemovingIndex(null); setIsAddingTracker(false);}}><Pencil size={15}/></button>
                <button type="button" className="stat-ws-icon-button stat-ws-delete" title="Retirer" aria-label={`Retirer ${tracker.name} du preset`} onClick={() => setRemovingIndex(index)}><Trash2 size={15}/></button>
              </div>
              {removingIndex === index ? <div className="stat-ws-preset-confirm">
                <button type="button" className="stat-ws-delete" onClick={() => {onRemoveTracker(selectedType,index); setRemovingIndex(null);}}>Confirmer le retrait</button>
                <button type="button" onClick={() => setRemovingIndex(null)}>Annuler</button>
              </div> : null}
            </div>
          );
        }) : <p className="stat-ws-empty">Ce preset ne contient aucun tracker.</p>}
      </div>
      <details className="stat-ws-preset-reset" open={resetOpen} onToggle={event=>setResetOpen(event.currentTarget.open)}>
        <summary>Réinitialisation des presets</summary>
        <StatConfirmAction label="Réinitialiser ce preset" confirmLabel="Confirmer ce preset" onConfirm={() => onResetPreset(selectedType)}/>
        <StatConfirmAction label="Réinitialiser tous les presets" confirmLabel="Confirmer tous les presets" onConfirm={onResetPresets}/>
      </details>
      {editingIndex !== null && preset.trackers[editingIndex] ? <StatTrackerForm key={selectedType + ':' + editingIndex} tracker={{...preset.trackers[editingIndex], visibility: preset.trackers[editingIndex].visibility ?? 'public'}} onCancel={() => setEditingIndex(null)} onSubmit={input => {onUpdateTracker(selectedType,editingIndex,input); setEditingIndex(null);}}/> : null}
      {isAddingTracker ? <StatTrackerForm onCancel={() => setIsAddingTracker(false)}
        onSubmit={input => {onAddTracker(selectedType,input); setIsAddingTracker(false);}}/> : null}
    </div>
  );
}
