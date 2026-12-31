import {enrollBoss,removeBossMode} from "../boss/bossActions";
import {readBossProfile} from "../boss/bossModel";
import {isCombatActive} from "../initiative/services/initiativeEncounter";
import {Crown,Type,Eye} from "lucide-react";
import {visionProfileKey,parseVision,visionEnabled} from "../environment/visionProfileModel";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneReady} from "../../core/obr/sdkEvents";
import {setTacticalTokenName} from "./tokenNameActions";
import {STAT_TOKEN_TYPE_OPTIONS} from "../stats/services/statLabels";
import type {StatTokenType} from "../stats/statTypes";
import {MODULE_IDS} from "../../core/constants/ids";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import OBR, { type Item, type Player } from "@owlbear-rodeo/sdk";
import { ArrowLeft, Check, ChevronRight, Minus, Plus, UserRound } from "lucide-react";
import { readTokenPlayerAssignment } from "../../core/tokens/tokenPlayerAssignment";
import { useI18n } from "../../i18n";
import {
  addSceneItemsToStatTracker,
  removeSceneItemsFromStatTracker,
  needsStatTokenType,
} from "../stats/services/statContextMenuActions";
import {
  isStatTokenTrackedItem,
  readEmbeddedStatToken,
} from "../stats/services/statTokenSceneLinks";
import {
  assignTacticalTokenToPlayer,
  ensureCoreAssignmentForStatToken,
} from "./tokenPlayerAssignmentIntegration";
import {readInitiativeState,subscribeToInitiativeState,mutateInitiativeState} from "../initiative/services/initiativeStorage";
import {addParticipants,removeParticipant,assignParticipantGroup} from "../initiative/services/initiativeEncounter";
import {initiativeInputForItem} from "../initiative/services/initiativeSceneState";
import type {InitiativeEncounterState} from "../initiative/initiativeTypes";
import {readRangeTokenProfile} from "../range/services/rangeTokenProfile";
import {setRangeOrigin,updateRangeToken} from "../range/services/rangeTokenActions";
import "./tokenToolsPopover.css";

type ViewMode = "actions" | "players" | "groups" | "stat-type";
const GROUP_MODAL_ID="fr.quentin.tactical-gm-suite/initiative-group";

function normalizeRoomPlayers(players: Player[], locale: string): Player[] {
  const byId = new Map<string, Player>();
  for (const player of players) {
    if (player.role !== "PLAYER") continue;
    byId.set(player.id, player);
  }
  return [...byId.values()].sort((left, right) =>
    left.name.localeCompare(right.name, locale, { sensitivity: "base" }),
  );
}

export function TokenToolsPopoverApp() {
  const { language, t,ui } = useI18n();
  const {gameSystem:system,moduleStates}=useAppPreferences();
  const statsEnabled=moduleStates[MODULE_IDS.STATS],initiativeEnabled=moduleStates[MODULE_IDS.INITIATIVE],rangeEnabled=moduleStates[MODULE_IDS.RANGE];
  const visionEnabledLocally=moduleStates[MODULE_IDS.VISION]===true;
  const queryItemId = new URLSearchParams(window.location.search).get("itemId");
  const [item, setItem] = useState<Item | null>(null);
  const [multiple,setMultiple]=useState<Item[]>([]);
  const scope=useRef({revision:0,key:"",read:0});
  const [players, setPlayers] = useState<Player[]>([]);
  const groupDialog=new URLSearchParams(window.location.search).get("groupDialog")==="1";
  const [mode, setMode] = useState<ViewMode>(groupDialog?"groups":"actions");
  const [groupId,setGroupId]=useState("");
  const [statType,setStatType]=useState<StatTokenType|"">("");
  const [statTarget,setStatTarget]=useState<string|null>(null);
  const [groupName,setGroupName]=useState("");
  const [groupInactive,setGroupInactive]=useState(false);
  const [busy, setBusy] = useState(false);
  const [initiative,setInitiative]=useState<InitiativeEncounterState|null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshItem = useCallback(async () => {
    const ticket=++scope.current.read;
    try {
      const selection = queryItemId ? undefined : await OBR.player.getSelection();
      if(ticket!==scope.current.read)return;
      const ids=queryItemId?[queryItemId]:selection??[],key=JSON.stringify([...ids].sort());
      if(scope.current.key!==key){scope.current.key=key;scope.current.revision++;}
      if(ids.length>1&&ids.length<=100){
        const selected=await OBR.scene.items.getItems(ids);
        if(ticket!==scope.current.read)return;
        const valid=selected.length===ids.length&&selected.every(isSupportedTacticalTokenItem);
        setItem(null);setMultiple(valid?selected:[]);setError(valid?null:t("tokenTools.error.token"));return;
      }
      setMultiple([]);
      const targetItemId=ids.length===1?ids[0]:undefined;

      if (!targetItemId) {
        setItem(null);
        setError(t("tokenTools.error.token"));
        return;
      }

      let [nextItem] = await OBR.scene.items.getItems([targetItemId]);
      if(ticket!==scope.current.read)return;
      if (!nextItem||!isSupportedTacticalTokenItem(nextItem)) {
        setItem(null);
        setError(t("tokenTools.error.token"));
        return;
      }

      // Migration douce de l'ancien lien Stats vers la métadonnée Core.
      if (!readTokenPlayerAssignment(nextItem) && readEmbeddedStatToken(nextItem)) {
        await ensureCoreAssignmentForStatToken(nextItem);
        [nextItem] = await OBR.scene.items.getItems([targetItemId]);
      }

      if(ticket!==scope.current.read)return;
      if (!nextItem||!isSupportedTacticalTokenItem(nextItem)) {
        setItem(null);
        setError(t("tokenTools.error.token"));
        return;
      }
      setItem(nextItem);
      setError(null);
    } catch {
      if(ticket!==scope.current.read)return;
      setItem(null);setMultiple([]);setError(t("tokenTools.error.token"));
    }
  }, [queryItemId, t]);

  useEffect(() => {
    let mounted = true;
    let unsubscribeParty: (() => void) | undefined;
    let unsubscribePlayer: (() => void) | undefined;
    let unsubscribeInitiative: (()=>void)|undefined,offScene:(()=>void)|undefined;

    document.body.classList.add("token-tools-host");

    OBR.onReady(() => {
      if (!mounted) return;

      let initiativeChanged=false;
      unsubscribeInitiative=subscribeToInitiativeState(state=>{initiativeChanged=true;if(mounted)setInitiative(state);});
      void readInitiativeState().then(state=>{if(mounted&&!initiativeChanged)setInitiative(state);}).catch(()=>undefined);
      offScene=subscribeSceneReady(ready=>{scope.current.revision++;scope.current.read++;scope.current.key="";setItem(null);setMultiple([]);if(ready)void refreshItem();});
      void refreshItem();
      void OBR.party
        .getPlayers()
        .then((roomPlayers) => {
          if (mounted) setPlayers(normalizeRoomPlayers(roomPlayers, language));
        })
        .catch(() => {
          if (mounted) setPlayers([]);
        });

      // Le ContextMenuEmbed n'a pas besoin de relire le token pour chaque
      // changement de la scène. Les deux actions du menu rafraîchissent déjà
      // explicitement l'item après leur écriture. Éviter ce listener global
      // empêche les overlays Stats/Conditions et les autres changements OBR de
      // provoquer des rerenders permanents du sous-menu.
      unsubscribePlayer = OBR.player.onChange(player => {
        if(player.role!=="GM"){scope.current.revision++;scope.current.read++;scope.current.key="";setItem(null);setMultiple([]);return;}
        if (!queryItemId){const key=JSON.stringify([...(player.selection??[])].sort());if(key!==scope.current.key){scope.current.revision++;scope.current.key=key;setItem(null);setMultiple([]);void refreshItem();}}
      });
      unsubscribeParty = OBR.party.onChange((roomPlayers) => {
        if (mounted) setPlayers(normalizeRoomPlayers(roomPlayers, language));
      });
    });

    return () => {
      mounted = false;scope.current.revision++;scope.current.read++;scope.current.key="";offScene?.();
      document.body.classList.remove("token-tools-host");
      unsubscribeParty?.();
      unsubscribePlayer?.();
      unsubscribeInitiative?.();
    };
  }, [language, queryItemId, refreshItem]);

  const assignment = item ? readTokenPlayerAssignment(item) : undefined;
  const tracked = item ? isStatTokenTrackedItem(item) : false;
  const nameShown=item?readEmbeddedStatToken(item)?.showNameOnToken===true:false;
  const participant=item?initiative?.participants.find(p=>p.sourceItemId===item.id):undefined;
  const inInitiative=!!participant;
  const inGroup=!!participant?.groupId;
  const rangeProfile=readRangeTokenProfile(item?.metadata??{},system);
  const selectedPlayer = useMemo(
    () => players.find((player) => player.id === assignment?.playerId),
    [assignment?.playerId, players],
  );
  const assignmentName = assignment?.playerId
    ? assignment.playerName ?? selectedPlayer?.name ?? assignment.playerId
    : undefined;

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      setError(null);
      try {
        await action();
        await refreshItem();
      } catch {
        setError(t("tokenTools.error.update"));
      } finally {
        setBusy(false);
      }
    },
    [refreshItem, t],
  );

  const visionTargets=multiple.length?multiple:item?[item]:[];
  const availableVision=visionTargets.filter(i=>i.metadata[visionProfileKey(system)]===undefined);
  const profile=item?parseVision(item.metadata[visionProfileKey(system)],system):null;
  const addVision=()=>void run(async()=>{
    const revision=scope.current.revision,room=OBR.room.id,ids=visionTargets.map(i=>i.id),key=JSON.stringify([...ids].sort());
    const current=()=>scope.current.revision===revision&&scope.current.key===key&&OBR.room.id===room&&readPreferences().moduleStates[MODULE_IDS.VISION]===true;
    const {registerVisionTokens}=await import("../environment/visionProfileService");
    if(!current())return;
    const selected=queryItemId?[queryItemId]:await OBR.player.getSelection();
    if(JSON.stringify([...(selected??[])].sort())!==key||!current())return;
    const count=await registerVisionTokens(ids,system,current);
    if(current())await OBR.notification.show(t(count?"environment.profiles.rosterAdded":"environment.profiles.rosterNothing"),count?"SUCCESS":"INFO");
  });
  const visionRow=visionEnabledLocally&&visionTargets.length>0?<button className="token-tools__row" type="button" disabled={busy||!availableVision.length} onClick={addVision}><Eye size={16} aria-hidden="true"/><span>{t(availableVision.length?"tokenTools.vision.add":profile?(visionEnabled(profile)?"environment.profiles.rosterOn":"environment.profiles.rosterOff"):"tokenTools.vision.registered")}{multiple.length>0?` (${availableVision.length}/${multiple.length})`:""}</span>{availableVision.length?<Plus size={15}/>:<Check size={15}/>}</button>:null;
  if(multiple.length)return <main className="token-tools"><div className="token-tools__list">{visionRow??<p>{t("modules.localDisabled")}</p>}</div>{error?<p role="alert" className="token-tools__error">{error}</p>:null}</main>;

  if (!item) {
    return (
      <main className="token-tools token-tools--empty">
        <p>{error ?? t("tokenTools.loading")}</p>
      </main>
    );
  }

  if(mode==="stat-type"){
    if(!statsEnabled||statTarget!==item.id)return <main className="token-tools"><p>{t(!statsEnabled?"modules.localDisabled":"tokenTools.error.token")}</p><button type="button" onClick={()=>setMode("actions")}>{t("tokenTools.back")}</button></main>;
    return <main className="token-tools token-tools--group">
      <h3>{t("stats.addType.title")}</h3>
      <p className="token-tools__empty-note">{t("stats.addType.help",{name:item.name})}</p>
      <label>{t("ui.type")}<select value={statType} disabled={busy} onChange={event=>setStatType(event.target.value as StatTokenType|"")}>
        <option value="">{t("stats.addType.choose")}</option>
        {STAT_TOKEN_TYPE_OPTIONS.map(option=><option key={option.value} value={option.value}>{ui(option.label)}</option>)}
      </select></label>
      <div className="token-tools__group-actions">
        <button type="button" disabled={busy} onClick={()=>setMode("actions")}>{t("ui.annuler")}</button>
        <button type="button" disabled={busy||!statType} onClick={()=>void run(async()=>{
          if(!statType)return;
          await addSceneItemsToStatTracker([item],statType);
          setMode("actions");
        })}>{t("ui.ajouter")}</button>
      </div>
      {error?<p role="alert" className="token-tools__error">{error}</p>:null}
    </main>;
  }
  if(mode==="groups"&&!initiativeEnabled){
    return <main className="token-tools"><p>{t("modules.localDisabled")}</p><button type="button" onClick={()=>groupDialog?void OBR.modal.close(GROUP_MODAL_ID):setMode("actions")}>{t("tokenTools.back")}</button></main>;
  }
  if(mode==="groups"){
    const groups=[...new Map((initiative?.participants??[]).filter(p=>p.groupId).map(p=>[p.groupId!,p])).values()];
    const existing=groups.find(p=>p.groupId===groupId);
    return <main className="token-tools token-tools--group">
      <h3>{t("tokenTools.initiative.groupAdd")}</h3>
      <label>{t("tokenTools.initiative.groupSelect")}<select value={groupId} onChange={e=>{const id=e.target.value;setGroupId(id);setGroupInactive(id!=="new"&&!!initiative?.participants.filter(p=>p.groupId===id).every(p=>!p.isActive));}}>
       <option value="">{t("tokenTools.initiative.groupChoose")}</option>
       {groups.map(g=><option key={g.groupId} value={g.groupId}>{g.groupName}</option>)}
       <option value="new">{t("tokenTools.initiative.groupNew")}</option>
      </select></label>
      {groupId==="new"?<label>{t("tokenTools.initiative.groupName")}<input value={groupName} maxLength={100} onChange={e=>setGroupName(e.target.value)}/></label>:null}
      <label className="token-tools__group-check"><input type="checkbox" checked={groupInactive} onChange={e=>setGroupInactive(e.target.checked)}/>{t("tokenTools.initiative.groupInactive")}</label>
      <div className="token-tools__group-actions">
       <button type="button" disabled={busy} onClick={()=>groupDialog?void OBR.modal.close(GROUP_MODAL_ID):setMode("actions")}>{t("tokenTools.back")}</button>
       <button type="button" disabled={busy||!tracked||!initiative||(!existing&&(groupId!=="new"||!groupName.trim()))} onClick={()=>void run(async()=>{
         const [fresh]=await OBR.scene.items.getItems([item.id]);
         if(!fresh||!isStatTokenTrackedItem(fresh))throw Error("Token is not tracked");
         const newId=groupId==="new"?crypto.randomUUID():groupId;
         const next=await mutateInitiativeState(s=>{
           const group=s.participants.find(p=>p.groupId===newId);
           if(groupId!=="new"&&!group)throw Error("Group no longer exists");
           // Membership may have changed while the modal was open.
           if(s.participants.some(p=>p.sourceItemId===fresh.id))throw Error("Token already in initiative");
           return assignParticipantGroup(s,{...initiativeInputForItem(fresh),groupId:newId,groupName:group?.groupName??groupName.trim(),isActive:!groupInactive});
         });
         setInitiative(next);
         if(groupDialog)await OBR.modal.close(GROUP_MODAL_ID);else setMode("actions");
       })}>{t("tokenTools.initiative.groupConfirm")}</button>
      </div>
      {error?<p className="token-tools__error">{error}</p>:null}
    </main>;
  }

  if (mode === "players") {
    const currentIsOffline = Boolean(
      assignment?.playerId &&
        !players.some((player) => player.id === assignment.playerId),
    );

    return (
      <main className="token-tools">
        <button
          className="token-tools__back"
          type="button"
          onClick={() => setMode("actions")}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>{t("tokenTools.back")}</span>
        </button>

        <div className="token-tools__list token-tools__list--players">
          <button
            className="token-tools__row"
            disabled={busy}
            type="button"
            onClick={() =>
              void run(async () => {
                await assignTacticalTokenToPlayer(item.id);
                setMode("actions");
              })
            }
          >
            <UserRound size={16} aria-hidden="true" />
            <span>{t("tokenTools.assignment.none")}</span>
            {!assignment?.playerId ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <span />
            )}
          </button>

          {currentIsOffline ? (
            <div className="token-tools__row is-muted" aria-disabled="true">
              <UserRound size={16} aria-hidden="true" />
              <span>
                {t("tokenTools.assignment.offline", {
                  name: assignmentName ?? assignment?.playerId ?? "—",
                })}
              </span>
              <Check size={15} aria-hidden="true" />
            </div>
          ) : null}

          {players.map((player) => (
            <button
              className="token-tools__row"
              disabled={busy}
              key={player.id}
              type="button"
              onClick={() =>
                void run(async () => {
                  await assignTacticalTokenToPlayer(item.id, player);
                  setMode("actions");
                })
              }
            >
              <UserRound size={16} aria-hidden="true" />
              <span>{player.name}</span>
              {assignment?.playerId === player.id ? (
                <Check size={15} aria-hidden="true" />
              ) : (
                <span />
              )}
            </button>
          ))}

          {players.length === 0 && !currentIsOffline ? (
            <p className="token-tools__empty-note">
              {t("tokenTools.assignment.noPlayers")}
            </p>
          ) : null}
        </div>
        {error ? <p className="token-tools__error">{error}</p> : null}
      </main>
    );
  }

  return (
    <main className="token-tools">
      <div className="token-tools__list">
        <button className="token-tools__row" type="button" disabled={busy} aria-pressed={nameShown} onClick={()=>void run(()=>setTacticalTokenName(item.id,!nameShown))}><Type size={16} aria-hidden="true"/><span>{t(nameShown?"tokenTools.name.hide":"tokenTools.name.show")}</span>{nameShown?<Check size={15} aria-hidden="true"/>:<span/>}</button>
        {moduleStates[MODULE_IDS.BOSS]&&statsEnabled&&initiativeEnabled?<button className="token-tools__row" type="button" disabled={busy||!initiative||(!readBossProfile(item.metadata)&&isCombatActive(initiative))} onClick={()=>void run(async()=>{if(readBossProfile(item.metadata))await removeBossMode(item.id);else setInitiative(await enrollBoss(item.id));})}><Crown size={16} aria-hidden="true"/><span>{t(readBossProfile(item.metadata)?"boss.remove":"boss.add")}</span><span/></button>:null}
        {statsEnabled?<button
          className="token-tools__row"
          disabled={busy}
          type="button"
          onClick={()=>{
            if(!tracked&&needsStatTokenType(item)){
              setError(null);setStatType("");setStatTarget(item.id);setMode("stat-type");return;
            }
            void run(async()=>{
              if(tracked)await removeSceneItemsFromStatTracker([item]);
              else await addSceneItemsToStatTracker([item]);
            });
          }}
        >
          {tracked ? (
            <Minus size={16} aria-hidden="true" />
          ) : (
            <Plus size={16} aria-hidden="true" />
          )}
          <span>
            {t(tracked ? "tokenTools.stat.remove" : "tokenTools.stat.add")}
          </span>
          <span />
        </button>:null}

        {visionRow}
        {initiativeEnabled&&!inGroup?<button className="token-tools__row" disabled={busy||!initiative||(!tracked&&!inInitiative)} type="button" onClick={()=>void run(async()=>{
          const [fresh]=await OBR.scene.items.getItems([item.id]);
          const next=await mutateInitiativeState(s=>{
            const existing=s.participants.find(p=>p.sourceItemId===item.id);
            if(inInitiative)return existing&&!existing.groupId?removeParticipant(s,existing.id):s;
            if(existing||!fresh||!isStatTokenTrackedItem(fresh))return s;
            // Solo is an explicit choice, independent of the last saved group.
            return addParticipants(s,[{...initiativeInputForItem(fresh),groupId:undefined,groupName:undefined}]);
          });
          setInitiative(next);
        })}>
          {inInitiative?<Minus size={16} aria-hidden="true"/>:<Plus size={16} aria-hidden="true"/>}
          <span>{t(inInitiative?"tokenTools.initiative.remove":"tokenTools.initiative.add")}</span><span/>
        </button>:null}
        {initiativeEnabled&&(!inInitiative||inGroup)?<button className="token-tools__row" disabled={busy||!initiative||(!tracked&&!inGroup)} type="button" onClick={()=>void run(async()=>{
          if(inGroup){
            const next=await mutateInitiativeState(s=>{
              const existing=s.participants.find(p=>p.sourceItemId===item.id);
              return existing?.groupId?removeParticipant(s,existing.id):s;
            });
            setInitiative(next);
            return;
          }
          const url=new URL(window.location.href);
          url.searchParams.set("itemId",item.id);url.searchParams.set("groupDialog","1");
          await OBR.modal.open({id:GROUP_MODAL_ID,url:url.href,width:360,height:300});
        })}>{inGroup?<Minus size={16}/>:<Plus size={16}/>}<span>{t(inGroup?"tokenTools.initiative.groupRemove":"tokenTools.initiative.groupAdd")}</span>{inGroup?<span/>:<ChevronRight size={15}/>}</button>:null}
        {rangeEnabled&&inInitiative?<><button className="token-tools__row" type="button" disabled={busy} onClick={()=>void run(async()=>{
          if(rangeProfile.originAt>0)await updateRangeToken(item.id,{originAt:0});else await setRangeOrigin(item.id);
        })}>{rangeProfile.originAt>0?<Minus size={16}/>:<Plus size={16}/>}<span>{t(rangeProfile.originAt>0?"tokenTools.range.clearOrigin":"tokenTools.range.origin")}</span><span/></button>
        {rangeProfile.originAt===0?<button className="token-tools__row" type="button" disabled={busy} onClick={()=>void run(()=>updateRangeToken(item.id,{target:!rangeProfile.target}))}>{rangeProfile.target?<Minus size={16}/>:<Plus size={16}/>}<span>{t(rangeProfile.target?"tokenTools.range.removeTarget":"tokenTools.range.target")}</span><span/></button>:null}</>:null}
        <button
          className="token-tools__row"
          disabled={busy}
          type="button"
          onClick={() => setMode("players")}
        >
          <UserRound size={16} aria-hidden="true" />
          <span>
            {assignmentName
              ? t("tokenTools.assignment.linked", { name: assignmentName })
              : t("tokenTools.assignment.none")}
          </span>
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
      {error ? <p className="token-tools__error">{error}</p> : null}
    </main>
  );
}
