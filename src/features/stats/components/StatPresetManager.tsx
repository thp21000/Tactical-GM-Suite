import {trackerDisplayName,builtinTrackerNameKey} from "../services/statPresetNames";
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
  const {gameSystem}=useAppPreferences();const {t,ui,language}=useI18n();
  const [selectedType, setSelectedType] = useRememberedChoice<StatTokenType>("stats/preset/type","pc",STAT_TOKEN_TYPE_OPTIONS.map(option=>option.value));
  const [isAddingTracker, setIsAddingTracker] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [removingIndex, setRemovingIndex] = useState<number | null>(null);

  const [resetOpen,setResetOpen]=useRememberedFlag("stats/preset/reset",false);
  const preset = presets[selectedType];

  return (
    <div className="stat-ws-surface stat-ws-presets">
      <header className="stat-ws-presets__head">
        <div><h2>{t("stats.tabs.presets")}</h2><p>{t("ui.trackers.par.defaut.selon.le.type.de.token")}</p></div>
        <button type="button" className="stat-ws-primary" onClick={() => {setEditingIndex(null); setRemovingIndex(null); setIsAddingTracker(true);}}><Plus size={15}/> {t("ui.ajouter.un.tracker")}</button>
      </header>
      <label className="stat-ws-field">{t("ui.type.de.token")}
        <select value={selectedType} onChange={event => {setSelectedType(event.target.value as StatTokenType); setEditingIndex(null); setRemovingIndex(null); setIsAddingTracker(false);}}>
          {STAT_TOKEN_TYPE_OPTIONS.map(option => <option key={option.value} value={option.value}>{ui(option.label)}</option>)}
        </select>
      </label>
      {gameSystem==="DND5E"&&(selectedType==="pc"||selectedType==="npc"||selectedType==="enemy")?<button type="button" className="stat-ws-primary" onClick={()=>{
        for(let level=1;level<=9;level++){
          const name="Emplacements de sort N"+level;
          if(!preset.trackers.some(x=>x.name===name||x.name==="Spell slots L"+level))onAddTracker(selectedType,{name,nameKey:builtinTrackerNameKey(name),visualType:"bar",iconId:"arcane_book",current:0,max:0,visibility:selectedType==="pc"?"private":"gm",canPlayerEdit:selectedType==="pc",showOnToken:false});
        }
      }}><Plus size={15}/>{t("stats.dnd.spellSlots")}</button>:null}
      <div className="stat-ws-presets__list">
        {preset.trackers.length ? preset.trackers.map((tracker, index) => {
          const icon = getTrackerIcon(tracker.iconId);
          return (
            <div className="stat-ws-preset-row" key={`${tracker.name}-${index}`}>
              <span className="stat-ws-preset-icon">{icon.src ? <img src={icon.src} alt="" draggable={false}/> : icon.symbol}</span>
              <div><strong>{trackerDisplayName(tracker,t)}</strong><small>{ui(STAT_TRACKER_VISUAL_TYPE_LABELS[tracker.visualType])} · {ui(STAT_TRACKER_VISIBILITY_LABELS[tracker.visibility ?? "public"])}</small></div>
              <div className="stat-ws-preset-actions">
                <button type="button" className="stat-ws-icon-button" title={t("ui.modifier")} aria-label={t("ui.preset.editNamed",{name:trackerDisplayName(tracker,t)})} onClick={() => {setEditingIndex(index); setRemovingIndex(null); setIsAddingTracker(false);}}><Pencil size={15}/></button>
                <button type="button" className="stat-ws-icon-button stat-ws-delete" title={t("ui.retirer")} aria-label={t("ui.preset.removeNamed",{name:trackerDisplayName(tracker,t)})} onClick={() => setRemovingIndex(index)}><Trash2 size={15}/></button>
              </div>
              {removingIndex === index ? <div className="stat-ws-preset-confirm">
                <button type="button" className="stat-ws-delete" onClick={() => {onRemoveTracker(selectedType,index); setRemovingIndex(null);}}>{t("ui.confirmer.le.retrait")}</button>
                <button type="button" onClick={() => setRemovingIndex(null)}>{t("ui.annuler")}</button>
              </div> : null}
            </div>
          );
        }) : <p className="stat-ws-empty">{t("ui.ce.preset.ne.contient.aucun.tracker")}</p>}
      </div>
      <details className="stat-ws-preset-reset" open={resetOpen} onToggle={event=>setResetOpen(event.currentTarget.open)}>
        <summary>{t("ui.reinitialisation.des.presets")}</summary>
        <StatConfirmAction label={t("ui.reinitialiser.ce.preset")} confirmLabel={t("ui.confirmer.ce.preset")} onConfirm={() => onResetPreset(selectedType)}/>
        <StatConfirmAction label={t("ui.reinitialiser.tous.les.presets")} confirmLabel={t("ui.confirmer.tous.les.presets")} onConfirm={onResetPresets}/>
      </details>
      {editingIndex !== null && preset.trackers[editingIndex] ? <StatTrackerForm key={selectedType + ':' + editingIndex} tracker={{...preset.trackers[editingIndex], visibility: preset.trackers[editingIndex].visibility ?? 'public'}} onCancel={() => setEditingIndex(null)} onSubmit={input => {onUpdateTracker(selectedType,editingIndex,input); setEditingIndex(null);}}/> : null}
      {isAddingTracker ? <StatTrackerForm onCancel={() => setIsAddingTracker(false)}
        onSubmit={input => {onAddTracker(selectedType,input); setIsAddingTracker(false);}}/> : null}
    </div>
  );
}
