import {ModalDialog} from "../../../shared/components/ModalDialog";
import OBR from "@owlbear-rodeo/sdk";
import {StatPrivateNote} from "./StatPrivateNote";
import type {PrivateNotesController} from "../hooks/usePrivateNotes";
import {useI18n} from "../../../i18n";
import type { TokenSoundPolicy } from "../services/statTokenSoundSettings";
import { useState } from "react";
import {changeSceneTracker,type QuickStatChange} from "../services/statPlayerActions";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import {uiEntityKey} from "../../../core/storage/uiMemory";
import { ChevronDown, Plus, MoreHorizontal, Eye, EyeOff, Pencil, Layers, RefreshCw, Trash2, Type } from "lucide-react";
import { statAssignmentLabel } from "../services/statPanelSearch";
import { StatConfirmAction } from "./StatConfirmAction";
import { createOrUpdateTokenOverlay, deleteTokenOverlay } from "../services/statTokenOverlayObrSync";
import type { TrackerMoveDirection } from "../services/statTrackerOrder";
import { CollapsibleSection } from "../../../shared/components/CollapsibleSection";
import { STAT_TOKEN_TYPE_LABELS } from "../services/statLabels";
import { canViewerEditTracker, type StatPermissionViewer } from "../services/statPermissions";
import type {
  StatDisplayGroup,
  StatTrackedToken,
  StatTokenInput,
  StatTrackerInput,
} from "../statTypes";
import { StatTokenForm } from "./StatTokenForm";
import { StatTrackerCard } from "./StatTrackerCard";
import { StatTrackerForm } from "./StatTrackerForm";

type Props = {
  group: StatDisplayGroup;
  assignmentLabels?: ReadonlyMap<string, string>;
  soundPolicy?: Readonly<TokenSoundPolicy> | null;
  privateNotes?:PrivateNotesController;
  isGm: boolean;
  viewer: StatPermissionViewer;
  onAddTracker: (tokenId: string, input: StatTrackerInput) => void;
  onChangeAllTrackers: (token:StatTrackedToken,mode:"clear"|"preset") => Promise<void>;
  onChangeTrackerValue: (tokenId: string, trackerId: string, delta: number) => void;
  onRemoveToken: (tokenId: string) => void;
  onRemoveTracker: (tokenId: string, trackerId: string) => void;
  onMoveTracker?: (tokenId: string, trackerId: string, direction: TrackerMoveDirection) => void;
  onToggleTracker: (tokenId: string, trackerId: string) => void;
  onUpdateToken: (tokenId: string, input: Partial<StatTokenInput>) => void;
  onUpdateTracker: (
    tokenId: string,
    trackerId: string,
    input: Partial<StatTrackerInput>,
  ) => void;
};

function getTokenInstanceKey(token: StatTrackedToken): string {
  return `${token.id}:${token.sourceItemId ?? "manual"}`;
}

type TokenCardProps = Omit<Props, "group"> & { token: StatTrackedToken };

function TokenCard({
  token, assignmentLabels, soundPolicy, privateNotes,isGm, viewer, onAddTracker, onChangeAllTrackers, onChangeTrackerValue,
  onRemoveToken, onRemoveTracker, onMoveTracker, onToggleTracker, onUpdateToken, onUpdateTracker,
}: TokenCardProps) {
  const {t,ui}=useI18n();
  const memory=uiEntityKey("stats/token",token.id,token.sourceItemId??"manual");
  const [open, setOpen] = useRememberedFlag(memory+"/open",true);
  const [menuOpen, setMenuOpen] = useRememberedFlag(memory+"/actions",false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [bulkAction,setBulkAction]=useState<"clear"|"preset"|null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{message: string; error: boolean} | null>(null);

  const shown = token.trackers.filter(tracker => tracker.showOnToken).length;
  const assignment = statAssignmentLabel(token, assignmentLabels);
  const description = [ui(STAT_TOKEN_TYPE_LABELS[token.tokenType]), (assignment==='MJ'||assignment==='Joueur assigné'?ui(assignment):assignment), token.isHiddenFromPlayers && isGm ? t("ui.masque.aux.joueurs") : null].filter(Boolean).join(" · ");

  async function playerChange(trackerId:string,change:QuickStatChange){
    if(!token.sourceItemId)return;
    setResult(null);
    try{await changeSceneTracker(token.sourceItemId,trackerId,change);}
    catch(error){setResult({message:error instanceof Error?error.message:String(error),error:true});}
  }

  async function confirmBulkAction(){
    if(!bulkAction||busy)return;
    setBusy(true);setResult(null);
    try{
      await onChangeAllTrackers(token,bulkAction);
      setBulkAction(null);setOpen(true);setMenuOpen(false);
    }catch(error){
      setBulkAction(null);
      setResult({message:t("stats.bulk.error"),error:true});
      console.warn("[Stats bulk trackers]",error);
    }finally{setBusy(false);}
  }

  async function runSync(remove = false) {
    if (busy) return;
    setBusy(true);
    setResult(null);
    try {
      // These actions target Stats only; Conditions remain independent.
      const response = await (remove ? deleteTokenOverlay(token) : createOrUpdateTokenOverlay(token));
      setResult({message: response.message, error: response.status === "error" || response.status === "unavailable" || response.status === "not-ready"});
    } catch (error) {
      setResult({message: error instanceof Error ? error.message : String(error), error: true});
    } finally { setBusy(false); }
  }

  return (
    <article className="stat-ws-token">
      <header className="stat-ws-token__header">
        <button type="button" className="stat-ws-token__identity" aria-expanded={open}
          onClick={() => setOpen(value => !value)}>
          <ChevronDown size={16} className={open ? "stat-ws-chevron is-open" : "stat-ws-chevron"} aria-hidden="true"/>
          <span className="stat-ws-token__identity-copy">
            <strong>{token.name}</strong>
            <small title={description}>{description}</small>
          </span>
        </button>
        {isGm ? (
          <div className="stat-ws-token__tools">
            <span className="stat-ws-dock-count" title={t("ui.dock.configured",{count:shown})}>
              {shown ? <Eye size={14} aria-hidden="true"/> : <EyeOff size={14} aria-hidden="true"/>}
              {shown}/{token.trackers.length}
            </span>
            <button type="button" className="stat-ws-icon-button stat-ws-name-toggle" aria-pressed={token.showNameOnToken === true}
              disabled={!token.sourceItemId}
              title={token.showNameOnToken ? t("ui.masquer.le.nom.sur.le.token") : t("ui.afficher.le.nom.sur.le.token")}
              aria-label={t("ui.token.nameToggle",{name:token.name})}
              onClick={() => onUpdateToken(token.id, {showNameOnToken: token.showNameOnToken !== true})}><Type size={16}/></button>
            <button type="button" className="stat-ws-icon-button" title={t("ui.ajouter.un.tracker")} aria-label={t("ui.token.addNamed",{name:token.name})} onClick={() => {setAdding(true); setOpen(true);}}><Plus size={17}/></button>
            <button type="button" className="stat-ws-icon-button" aria-expanded={menuOpen} title={t("ui.actions.du.token")} aria-label={t("ui.token.actionsNamed",{name:token.name})} onClick={() => setMenuOpen(value => !value)}><MoreHorizontal size={19}/></button>
          </div>
        ) : null}
      </header>

      {isGm && menuOpen ? (
        <div className="stat-ws-token__menu" role="group" aria-label={t("ui.actions.du.token")}>
          <button type="button" onClick={() => {setEditing(true); setOpen(true); setMenuOpen(false);}}><Pencil size={14}/> {t("ui.modifier.le.token")}</button>
          <button type="button" disabled={busy} onClick={()=>setBulkAction("preset")}><Layers size={14}/> {t("ui.appliquer.le.preset")}</button>
          <button type="button" disabled={!token.sourceItemId || busy} onClick={() => void runSync()}><RefreshCw size={14}/> {busy ? t("ui.synchronisation") : t("ui.actualiser.le.stat.dock")}</button>
          <button type="button" disabled={!token.sourceItemId || busy} onClick={() => void runSync(true)}><EyeOff size={14}/> {t("ui.retirer.le.stat.dock")}</button>
          <button type="button" className="stat-ws-danger" disabled={busy||token.trackers.length===0} onClick={()=>setBulkAction("clear")}><Trash2 size={14}/> {t("stats.bulk.clear")}</button>
          <StatConfirmAction icon={<Trash2 size={14} aria-hidden="true"/>} label={t("ui.retirer.du.stat.tracker")} confirmLabel={t("ui.confirmer.le.retrait")} onConfirm={() => onRemoveToken(token.id)}/>
        </div>
      ) : null}

      {result ? <div role={result.error ? "alert" : "status"} className={`stat-ws-sync-result${result.error ? " is-error" : ""}`}>
        <span>{result.message}</span><button type="button" aria-label={t("ui.fermer.le.message")} onClick={() => setResult(null)}>×</button>
      </div> : null}

      <div hidden={!open} className="stat-ws-token__body">
        {isGm&&OBR.isAvailable&&token.sourceItemId&&privateNotes&&open?<StatPrivateNote token={token} controller={privateNotes}/>:isGm&&(!OBR.isAvailable||!token.sourceItemId)&&token.notes?<p className="stat-ws-note">{token.notes}</p>:null}
        {isGm && editing ? (
          <div className="stat-ws-form"><StatTokenForm token={token} editNotes={!OBR.isAvailable||!token.sourceItemId}
            onCancel={() => setEditing(false)}
            onSubmit={input => {onUpdateToken(token.id, input); setEditing(false);}}/></div>
        ) : null}
        {token.trackers.length === 0 ? (
          <div className="stat-ws-empty">{t("ui.aucun.tracker")}
            {isGm ? <button type="button" onClick={() => setAdding(true)}>{t("ui.ajouter.un.tracker")}</button> : null}
          </div>
        ) : (
          <div className="stat-tracker-list">
            {token.trackers.map((tracker, index) => (
              <StatTrackerCard key={tracker.id} soundPolicy={soundPolicy}
                orderControls={isGm && onMoveTracker ? {
                  canMoveUp: index > 0,
                  canMoveDown: index < token.trackers.length - 1,
                  onMove: direction => onMoveTracker(token.id, tracker.id, direction),
                } : undefined}
                canEdit={canViewerEditTracker(token, tracker, viewer)}
                isGm={isGm} token={token} tracker={tracker}
                onChangeValue={delta => isGm?onChangeTrackerValue(token.id, tracker.id, delta):void playerChange(tracker.id,{delta})}
                onRemove={() => onRemoveTracker(token.id, tracker.id)}
                onToggle={() => isGm?onToggleTracker(token.id, tracker.id):void playerChange(tracker.id,{toggle:true})}
                onUpdate={input => isGm?onUpdateTracker(token.id, tracker.id, input):void playerChange(tracker.id,{input})}/>
            ))}
          </div>
        )}

      </div>
      {isGm&&bulkAction?<ModalDialog label={t(bulkAction==="preset"?"stats.bulk.presetTitle":"stats.bulk.clear")} onClose={()=>{if(!busy)setBulkAction(null);}}>
        <header className="tgm-dialog__header"><h2>{t(bulkAction==="preset"?"stats.bulk.presetTitle":"stats.bulk.clear")}</h2></header>
        <div className="tgm-dialog__body"><p>{t(bulkAction==="preset"?"stats.bulk.presetWarning":"stats.bulk.clearWarning",{name:token.name})}</p><p>{t("stats.bulk.preserve")}</p></div>
        <footer className="tgm-dialog__footer">
          <button type="button" data-dialog-initial-focus disabled={busy} onClick={()=>setBulkAction(null)}>{t("ui.annuler")}</button>
          <button type="button" className="stat-ws-danger" disabled={busy} onClick={()=>void confirmBulkAction()}>{t(bulkAction==="preset"?"stats.bulk.confirmPreset":"stats.bulk.confirmClear")}</button>
        </footer>
      </ModalDialog>:null}
      {isGm && adding ? <StatTrackerForm onCancel={() => setAdding(false)}
        onSubmit={input => {onAddTracker(token.id, input); setAdding(false);}}/> : null}
    </article>
  );
}

export function StatTrackedTokenBlock({group, ...props}: Props) {
  const children = group.tokens.map(token => <TokenCard key={getTokenInstanceKey(token)} token={token} {...props}/>);
  // A standalone token should never have two headers containing the same name.
  if (!group.isGroup && group.tokens.length === 1) return children[0];
  return (
    <section className="stat-ws-group">
      <CollapsibleSection memoryKey={uiEntityKey('stats/group',group.id)} title={group.name} summary={`${group.tokens.length} tokens`} defaultOpen={!group.isCollapsed}>
        <div className="stat-ws-group__body">{children}</div>
      </CollapsibleSection>
    </section>
  );
}
