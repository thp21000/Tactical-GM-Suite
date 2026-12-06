import OBR from "@owlbear-rodeo/sdk";
import {StatPrivateNote} from "./StatPrivateNote";
import type {PrivateNotesController} from "../hooks/usePrivateNotes";
import {useI18n} from "../../../i18n";
import type { TokenSoundPolicy } from "../services/statTokenSoundSettings";
import { useState } from "react";
import {changeSceneTracker,type QuickStatChange} from "../services/statPlayerActions";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import {uiEntityKey} from "../../../core/storage/uiMemory";
import { ChevronDown, Plus, MoreHorizontal, Eye, EyeOff, Pencil, Layers, RefreshCw, Wrench, Trash2, Type } from "lucide-react";
import { statAssignmentLabel } from "../services/statPanelSearch";
import { StatConfirmAction } from "./StatConfirmAction";
import { useStatTokenOverlaySync } from "../hooks/useStatTokenOverlaySync";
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
import { StatTokenDisplayPreview } from "./StatTokenDisplayPreview";
import { StatTokenSyncPreview } from "./StatTokenSyncPreview";
import { StatTokenOverlayPlanPreview } from "./StatTokenOverlayPlanPreview";
import { StatTokenOverlaySvgPreview } from "./StatTokenOverlaySvgPreview";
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
  onApplyPreset: (tokenId: string) => void;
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
  token, assignmentLabels, soundPolicy, privateNotes,isGm, viewer, onAddTracker, onApplyPreset, onChangeTrackerValue,
  onRemoveToken, onRemoveTracker, onMoveTracker, onToggleTracker, onUpdateToken, onUpdateTracker,
}: TokenCardProps) {
  const {t,ui}=useI18n();
  const memory=uiEntityKey("stats/token",token.id,token.sourceItemId??"manual");
  const [open, setOpen] = useRememberedFlag(memory+"/open",true);
  const [menuOpen, setMenuOpen] = useRememberedFlag(memory+"/actions",false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [diagnostics, setDiagnostics] = useRememberedFlag(memory+"/diagnostics",false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{message: string; error: boolean} | null>(null);
  const sync = useStatTokenOverlaySync();
  const shown = token.trackers.filter(tracker => tracker.showOnToken).length;
  const assignment = statAssignmentLabel(token, assignmentLabels);
  const description = [ui(STAT_TOKEN_TYPE_LABELS[token.tokenType]), (assignment==='MJ'||assignment==='Joueur assigné'?ui(assignment):assignment), token.isHiddenFromPlayers && isGm ? t("ui.masque.aux.joueurs") : null].filter(Boolean).join(" · ");

  async function playerChange(trackerId:string,change:QuickStatChange){
    if(!token.sourceItemId)return;
    setResult(null);
    try{await changeSceneTracker(token.sourceItemId,trackerId,change);}
    catch(error){setResult({message:error instanceof Error?error.message:String(error),error:true});}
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
          <button type="button" onClick={() => {onApplyPreset(token.id); setOpen(true); setMenuOpen(false);}}><Layers size={14}/> {t("ui.appliquer.le.preset")}</button>
          <button type="button" disabled={!token.sourceItemId || busy} onClick={() => void runSync()}><RefreshCw size={14}/> {busy ? t("ui.synchronisation") : t("ui.actualiser.le.stat.dock")}</button>
          <button type="button" disabled={!token.sourceItemId || busy} onClick={() => void runSync(true)}><EyeOff size={14}/> {t("ui.retirer.le.stat.dock")}</button>
          <button type="button" aria-expanded={diagnostics} onClick={() => {setDiagnostics(value => !value); setOpen(true); setMenuOpen(false);}}><Wrench size={14}/> {diagnostics ? t("ui.masquer.les.diagnostics") : t("ui.diagnostics.avances")}</button>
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
        {isGm && diagnostics ? (
          <section className="stat-ws-diagnostics" aria-label={t("ui.diagnostics.avances")}>
            <header><strong>{t("ui.diagnostics.avances")}</strong><button type="button" onClick={() => setDiagnostics(false)}>{t("ui.fermer")}</button></header>
            <p>{t("ui.les.anciens.apercus.techniques.sont.conserves.a.titre.de.diagnostic.ils.ne.representent.pas.necessairement.le.rendu.actuel")}</p>
            <StatTokenDisplayPreview isGm={isGm} token={token}/>
            <StatTokenSyncPreview isGm={isGm} token={token}/>
            <StatTokenOverlayPlanPreview isGm={isGm} token={token}/>
            <StatTokenOverlaySvgPreview isGm={isGm} token={token}/>
            <div className="stat-ws-legacy-actions">
              <button type="button" disabled={!token.sourceItemId || sync.isLoading} onClick={() => void sync.createOrUpdateOverlay(token)}>{t("ui.actualiser.stats.et.conditions")}</button>
              <button type="button" disabled={!token.sourceItemId || sync.isLoading} onClick={() => void sync.deleteOverlay(token)}>{t("ui.retirer.stats.et.conditions")}</button>
            </div>
            {sync.lastResult ? <p role="status">{sync.lastResult.message}</p> : null}
          </section>
        ) : null}
      </div>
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
