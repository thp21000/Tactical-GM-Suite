import {usePrivateNotes} from "../hooks/usePrivateNotes";
import {resolveConditionText} from "../services/statConditionPrivateText";
import {TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY} from "../../../core/tokens/tokenPlayerAssignment";
import {GM_VIEWER,type StatPermissionViewer} from "../services/statPermissions";
import {playerConditionView} from "../services/statMutationPolicy";
import {useStatRoomSettings} from "../hooks/useStatRoomSettings";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {
  applyThemeVariables,
  createTgmThemeFromObrTheme,
  fallbackTgmTheme,
} from "../../../core/theme/obrTheme";
import { useAppPreferences } from "../../../core/preferences/AppPreferencesProvider";
import { useI18n } from "../../../i18n";
import type { InitiativeEncounterState } from "../../initiative/initiativeTypes";
import {
  readInitiativeState,
  subscribeToInitiativeState,
} from "../../initiative/services/initiativeStorage";
import type {
  StatConditionDurationType,
  StatTrackerVisibility,
  StatTokenCondition,
  StatTrackedToken,
} from "../statTypes";
import { getConditionAssetUrl } from "../services/statConditionAssets";
import {
  getActiveTokenCondition,
  getConditionDisplayName,
  getConditionDurationListText,
  getConditionDurationText,
  removeQuickCondition,
  type StatConditionQuickConfig,
  upsertQuickCondition,
} from "../services/statConditionContextActions";
import {
  getSystemStatConditionDefinitions,
  type SystemStatConditionDefinition,
} from "../services/statConditionCatalog";
import { updateOrCreateEmbeddedConditionToken } from "../services/statEmbeddedProfileActions";
import { isSupportedStatTokenItem } from "../services/statTokenEligibility";
import { readEmbeddedStatToken,STAT_TOKEN_LINK_METADATA_KEY } from "../services/statTokenSceneLinks";
import { getTrackerIcon } from "../services/statTrackerIcons";
import "./statConditionContextMenu.css";

type EditorState = { conditionId: string };
type HoveredConditionState = {
  conditionId: string;
  top: number;
  bottom: number;
  left: number;
  width: number;
};
type CompactSelectOption = { value: string; label: string; disabled?: boolean };

type CompactSelectProps = {
  ariaLabel: string;
  value: string;
  options: readonly CompactSelectOption[];
  disabled?: boolean;
  onChange: (value: string) => void;
};

function CompactSelect({
  ariaLabel,
  value,
  options,
  disabled = false,
  onChange,
}: CompactSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div
      className={`stat-condition-context__select${open ? " is-open" : ""}`}
      ref={rootRef}
    >
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className="stat-condition-context__select-trigger"
        disabled={disabled}
        type="button"
        onClick={() => setOpen((current) => !current)}
      >
        <span>{selected?.label ?? value}</span>
        <span className="stat-condition-context__select-chevron" aria-hidden="true">▾</span>
      </button>
      {open ? (
        <div aria-label={ariaLabel} className="stat-condition-context__select-menu" role="listbox">
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                aria-disabled={option.disabled || undefined}
                aria-selected={isSelected}
                className={`stat-condition-context__select-option${isSelected ? " is-selected" : ""}`}
                disabled={option.disabled}
                key={option.value}
                role="option"
                type="button"
                onClick={() => {
                  if (option.disabled) return;
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                <span>{option.label}</span>
                <span className="stat-condition-context__select-check" aria-hidden="true">
                  {isSelected ? "✓" : ""}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

type QuickEditorProps = {
  definition: SystemStatConditionDefinition;
  condition?: StatTokenCondition;
  busy: boolean;
  viewer:StatPermissionViewer;
  assigned:boolean;
  isInInitiative: boolean;
  initiativeEncounterId?: string;
  initiativeRound?: number;
  onCancel: () => void;
  onSubmit: (config: StatConditionQuickConfig) => void;
};

function QuickEditor({
  definition,
  condition,
  busy,
  viewer,assigned,
  isInInitiative,
  initiativeEncounterId,
  initiativeRound,
  onCancel,
  onSubmit,
}: QuickEditorProps) {
  const { t } = useI18n();
  const {gameSystem:durationSystem}=useAppPreferences();
  const needsValue = definition.severityType !== "none";
  const [value, setValue] = useState(String(condition?.value ?? 1));
  const [durationType, setDurationType] = useState<StatConditionDurationType>(
    condition?.durationType ?? "manual",
  );
  const [rounds, setRounds] = useState(
    String(condition?.remainingRounds ?? condition?.durationValue ?? 1),
  );
  const [visibility, setVisibility] = useState<StatTrackerVisibility>(
    condition?.visibility ?? "public",
  );

  const durationOptions = useMemo<CompactSelectOption[]>(
    () => [
      { value: "manual", label: t("stats.conditions.duration.manual") },
      {
        value: "rounds",
        label: t("stats.conditions.duration.rounds"),
        disabled: !isInInitiative,
      },
      {
        value: "encounter",
        label: t("stats.conditions.duration.encounter"),
        disabled: !isInInitiative,
      },
      { value: "rest", label: t("stats.conditions.duration.rest") },
    ],
    [isInInitiative, t],
  );
  const visibilityOptions = useMemo<CompactSelectOption[]>(
    () => [
      { value: "public", label: t("stats.conditions.visibility.public") },
      { value: "private", label: t("stats.conditions.visibility.private") },
      { value: "gm", label: t("stats.conditions.visibility.gm") },
    ].filter(option=>viewer.role==="gm"||option.value==="public"||option.value==="private"&&assigned),
    [t,viewer.role,assigned],
  );

  return (
    <form
      className="stat-condition-context__editor"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          value: needsValue ? Math.max(1, Number(value) || 1) : undefined,
          durationType,
          rounds: durationType === "rounds" ? Math.max(1, Number(rounds) || 1) : undefined,
          visibility,
          initiativeEncounterId:
            durationType === "rounds" || durationType === "encounter"
              ? isInInitiative
                ? initiativeEncounterId
                : condition?.initiativeEncounterId
              : undefined,
          initiativeRound:
            durationType === "rounds" && isInInitiative ? initiativeRound : undefined,
        });
      }}
    >
      <div className="stat-condition-context__editor-header">
        <button
          aria-label={t("stats.conditions.editor.back")}
          className="stat-condition-context__back-button"
          type="button"
          onClick={onCancel}
        >
          ‹
        </button>
        <div className="stat-condition-context__editor-title">
          <span className="stat-condition-context__eyebrow">
            {condition ? t("stats.conditions.editor.edit") : t("stats.conditions.editor.add")}
          </span>
          <strong>{definition.label}</strong>
        </div>
      </div>

      <div className="stat-condition-context__editor-grid">
        {needsValue ? (
          <label>
            <span>
              {definition.valueLabelKey
                ? t(definition.valueLabelKey)
                : t("stats.conditions.editor.level")}
            </span>
            <input
              max={definition.maxValue}
              min="1"
              type="number"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
        ) : null}

        <label>
          <span>{t("stats.conditions.editor.duration")}</span>
          <CompactSelect
            ariaLabel={t("stats.conditions.editor.duration")}
            disabled={busy}
            options={durationOptions}
            value={durationType}
            onChange={(nextValue) => setDurationType(nextValue as StatConditionDurationType)}
          />
        </label>

        {durationSystem==="DND5E"?<p className="muted">{t("stats.dnd.durationHelp")}</p>:null}
        {durationType === "rounds" ? (
          <label>
            <span>{t("stats.conditions.editor.roundCount")}</span>
            <input
              disabled={!isInInitiative}
              min="1"
              title={!isInInitiative ? t("stats.conditions.initiative.required") : undefined}
              type="number"
              value={rounds}
              onChange={(event) => setRounds(event.target.value)}
            />
          </label>
        ) : null}

        <label>
          <span>{t("stats.conditions.editor.visibility")}</span>
          <CompactSelect
            ariaLabel={t("stats.conditions.editor.visibility")}
            disabled={busy}
            options={visibilityOptions}
            value={visibility}
            onChange={(nextValue) => setVisibility(nextValue as StatTrackerVisibility)}
          />
        </label>
      </div>

      <p className="stat-condition-context__hint">
        {isInInitiative
          ? t("stats.conditions.editor.hint.inInitiative")
          : t("stats.conditions.editor.hint.notInInitiative")}
      </p>

      <div className="stat-condition-context__editor-actions">
        <button type="button" onClick={onCancel} disabled={busy}>
          {t("stats.conditions.editor.cancel")}
        </button>
        <button className="is-primary" type="submit" disabled={busy}>
          {busy
            ? "…"
            : condition
              ? t("stats.conditions.editor.save")
              : t("stats.conditions.editor.add")}
        </button>
      </div>
    </form>
  );
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function StatConditionContextMenuApp() {
  const { gameSystem } = useAppPreferences();
  const { t } = useI18n();
  const definitions = useMemo(
    () => getSystemStatConditionDefinitions(gameSystem, t),
    [gameSystem, t],
  );
  const [rawToken, setToken] = useState<StatTrackedToken | null>(null);
  const [viewer,setViewer]=useState<StatPermissionViewer>({role:"player"});
  const [roleReady,setRoleReady]=useState(false);
  const roomSettings=useStatRoomSettings(roleReady);
  const privateNotes=usePrivateNotes(roleReady&&viewer.role==="gm");
  const canMutate=roleReady&&(viewer.role==="gm"||!rawToken?.isHiddenFromPlayers)&&(viewer.role==="gm"||!roomSettings.loading&&!roomSettings.error&&roomSettings.settings.allowPlayerConditions);
  const token=useMemo(()=>rawToken?playerConditionView(rawToken,viewer):null,[rawToken,viewer]);
  const assigned=!!rawToken?.assignedPlayerId&&viewer.role==="player"&&rawToken.assignedPlayerId===viewer.playerId;
  const [itemId, setItemId] = useState<string | null>(null);
  const [initiative, setInitiative] = useState<InitiativeEncounterState | null>(null);
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [hoveredCondition, setHoveredCondition] = useState<HoveredConditionState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRef=useRef<string|null>(null);
  const profileSignature=useRef<string|null>(null);
  const refreshEpoch=useRef(0);
  const applyItem=useCallback((item:Item|undefined)=>{
    const eligible=item&&isSupportedStatTokenItem(item)?item:undefined;
    const signature=JSON.stringify(eligible?[eligible.id,eligible.visible,eligible.metadata[STAT_TOKEN_LINK_METADATA_KEY],eligible.metadata[TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY]]:null);
    if(signature===profileSignature.current)return;
    profileSignature.current=signature;
    const embedded=eligible?readEmbeddedStatToken(eligible):undefined;
    setItemId(eligible?.id??null);
    setToken(embedded?{...embedded,isHiddenFromPlayers:embedded.isHiddenFromPlayers||eligible?.visible===false}:null);
  },[]);
  const refresh = useCallback(async () => {
    const epoch=++refreshEpoch.current;
    try {
      const selection = await OBR.player.getSelection();
      if(epoch!==refreshEpoch.current)return;
      const selectedItemId=selection?.length===1?selection[0]:undefined;
      selectedRef.current=selectedItemId??null;
      if(!selectedItemId){applyItem(undefined);return;}
      const [item]=await OBR.scene.items.getItems([selectedItemId]);
      if(epoch!==refreshEpoch.current)return;
      applyItem(item);
    } catch {
      setError(t("stats.conditions.error.readToken"));
    }
  }, [t,applyItem]);

  useEffect(() => {
    setEditor(null);
    setQuery("");
    setHoveredCondition(null);
  }, [gameSystem]);

  useEffect(() => {
    let unsubscribePlayer: (() => void) | undefined;
    let unsubscribeItems: (() => void) | undefined;
    let unsubscribeTheme: (() => void) | undefined;
    let unsubscribeInitiative: (() => void) | undefined;
    let mounted = true;

    document.body.classList.add("stat-condition-context-host");
    applyThemeVariables(fallbackTgmTheme);

    OBR.onReady(() => {
      if (!mounted) return;
      void OBR.theme
        .getTheme()
        .then((obrTheme) => {
          if (mounted) applyThemeVariables(createTgmThemeFromObrTheme(obrTheme));
        })
        .catch(() => applyThemeVariables(fallbackTgmTheme));
      unsubscribeTheme = OBR.theme.onChange((obrTheme) => {
        applyThemeVariables(createTgmThemeFromObrTheme(obrTheme));
      });
      void readInitiativeState().then((state) => {
        if (mounted) setInitiative(state);
      });
      unsubscribeInitiative = subscribeToInitiativeState((state) => {
        if (mounted) setInitiative(state);
      });
      let observedRole=false;
      void Promise.all([OBR.player.getRole(),OBR.player.getId()]).then(([role,id])=>{if(mounted&&!observedRole){setViewer(role==="GM"?GM_VIEWER:{role:"player",playerId:id});setRoleReady(true);}}).catch(()=>undefined);
      void refresh();
      unsubscribePlayer = OBR.player.onChange(player=>{observedRole=true;setViewer(previous=>previous.role==="gm"&&player.role==="GM"?previous:player.role==="GM"?GM_VIEWER:{role:"player",playerId:player.id});setRoleReady(true);void refresh();});
      unsubscribeItems = OBR.scene.items.onChange(items=>{
        const id=selectedRef.current;if(!mounted||!id)return;
        refreshEpoch.current++;
        applyItem(items.find(item=>item.id===id));
      });
    });

    return () => {
      mounted = false;refreshEpoch.current++;
      document.body.classList.remove("stat-condition-context-host");
      unsubscribePlayer?.();
      unsubscribeItems?.();
      unsubscribeTheme?.();
      unsubscribeInitiative?.();
    };
  }, [refresh,applyItem]);

  const filteredDefinitions = useMemo(() => {
    const needle = normalizeSearch(query.trim());
    if (!needle) return definitions;
    return definitions.filter((definition) =>
      normalizeSearch(definition.label).includes(needle),
    );
  }, [definitions, query]);

  const hoveredDefinition = useMemo(
    () => definitions.find((definition) => definition.id === hoveredCondition?.conditionId),
    [definitions, hoveredCondition?.conditionId],
  );

  const mutate = useCallback(
    async (update: (current: StatTrackedToken) => StatTrackedToken) => {
      if (!itemId||!canMutate) return false;
      setBusy(true);
      setError(null);
      try {
        const updated = await updateOrCreateEmbeddedConditionToken(itemId, update);
        if (!updated) {
          setError(t("stats.conditions.error.tokenMissing"));
          return false;
        }
        setToken(updated);
        // The background observes the persisted condition profile.
        return true;
      } catch (cause) {
        setError(cause instanceof Error&&cause.message==="statsPermission"?t("stats.security.denied"):t("stats.conditions.error.update"));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [itemId, t,canMutate],
  );

  if (!itemId) {
    return (
      <main className="stat-condition-context stat-condition-context--empty">
        <p>{error ?? t("stats.conditions.empty.selectToken")}</p>
      </main>
    );
  }

  const isInInitiative =
    (initiative?.combatActive ?? Boolean(initiative?.participants.length)) && (initiative?.participants.some((participant) => participant.sourceItemId === itemId) ?? false);
  const editorDefinition = editor
    ? definitions.find((definition) => definition.id === editor.conditionId)
    : undefined;
  const editorCondition =
    editorDefinition && token
      ? getActiveTokenCondition(token, editorDefinition.id)
      : undefined;

  if (editorDefinition) {
    const privateText=viewer.role==="gm"&&editorCondition?resolveConditionText(editorCondition,privateNotes.doc):undefined;
    return (
      <main className="stat-condition-context stat-condition-context--editor">
        {error?<p role="alert" className="stat-condition-context__error">{error}</p>:null}
        {privateText&&(privateText.text||privateText.status==="missing")?<section className="stat-condition-context__hint" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>
          <strong>{t("stats.privateNotes.conditionTitle")}</strong>
          {privateText.text?.source!==undefined?<p>{t("stats.privateNotes.conditionSource")} : {privateText.text.source}</p>:null}
          {privateText.text?.note!==undefined?<p>{privateText.text.note}</p>:null}
          {privateNotes.ready&&privateText.status==="missing"?<p role="alert">{t("stats.privateNotes.missing")}</p>:null}
          {privateText.status==="conflict"?<p role="alert">{t("stats.privateNotes.conflict")}</p>:null}
          {privateText.status==="legacy"?<p>{t("stats.privateNotes.legacy")}</p>:null}
          {privateNotes.error?<p role="alert">{t("stats.privateNotes.storageError")}</p>:null}
        </section>:null}
        <QuickEditor
          key={`${editorDefinition.id}:${editorCondition?.updatedAt ?? "new"}`}
          definition={editorDefinition}
          condition={editorCondition}
          busy={busy||!canMutate}
          viewer={viewer} assigned={assigned}
          isInInitiative={isInInitiative}
          initiativeEncounterId={initiative?.id}
          initiativeRound={initiative?.round}
          onCancel={() => setEditor(null)}
          onSubmit={(config) => {
            void mutate((current) =>
              upsertQuickCondition(current, editorDefinition, config),
            ).then(ok => {if(ok)setEditor(null);});
          }}
        />
      </main>
    );
  }

  const hoverCardBelow = Boolean(hoveredCondition && hoveredCondition.top < 190);
  const hoverCardStyle = hoveredCondition
    ? {
        left: hoveredCondition.left,
        width: hoveredCondition.width,
        top: hoverCardBelow ? hoveredCondition.bottom + 5 : hoveredCondition.top - 5,
        transform: hoverCardBelow ? "none" : "translateY(-100%)",
      }
    : undefined;

  return (
    <main className="stat-condition-context">
      <div className="stat-condition-context__search-wrap">
        <span aria-hidden="true">⌕</span>
        <input
          autoComplete="off"
          placeholder={t("stats.conditions.search.placeholder")}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {hoveredDefinition ? (
        <aside
          className="stat-condition-context__hover-card"
          aria-live="polite"
          style={hoverCardStyle}
        >
          <strong>{hoveredDefinition.label}</strong>
          <span>{t("stats.conditions.hover.description")}</span>
          <p>{hoveredDefinition.description}</p>
          <span>{t("stats.conditions.hover.rulesSummary")}</span>
          <p>{hoveredDefinition.rulesSummary}</p>
        </aside>
      ) : null}

      {error ? <p className="stat-condition-context__error">{error}</p> : null}

      <div className="stat-condition-context__list" aria-label={t("stats.conditions.list.aria")}>
        {filteredDefinitions.map((definition) => {
          const active = token
            ? getActiveTokenCondition(token, definition.id)
            : undefined;
          const assetUrl = getConditionAssetUrl({
            conditionId: definition.id,
            label: definition.label,
            shortLabel: definition.shortLabel,
          });
          const fallback = getTrackerIcon(definition.iconId);
          const durationListText = active
            ? getConditionDurationListText(active, t)
            : undefined;

          return (
            <div
              className={`stat-condition-context__condition${active ? " is-active" : ""}`}
              key={definition.id}
              onMouseEnter={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                setHoveredCondition({
                  conditionId: definition.id,
                  top: rect.top,
                  bottom: rect.bottom,
                  left: rect.left,
                  width: rect.width,
                });
              }}
              onMouseLeave={() =>
                setHoveredCondition((current) =>
                  current?.conditionId === definition.id ? null : current,
                )
              }
            >
              <button
                className="stat-condition-context__condition-main"
                disabled={busy||!canMutate}
                type="button"
                onClick={() => {
                  if (active) {
                    void mutate((current) => removeQuickCondition(current, definition.id));
                  } else {
                    setEditor({ conditionId: definition.id });
                  }
                }}
              >
                <span className="stat-condition-context__condition-icon" aria-hidden="true">
                  {assetUrl ? (
                    <img src={assetUrl} loading="lazy" decoding="async" alt="" />
                  ) : fallback.src ? (
                    <img src={fallback.src} loading="lazy" decoding="async" alt="" />
                  ) : (
                    fallback.symbol
                  )}
                </span>
                <span className="stat-condition-context__condition-label">
                  {definition.label}
                  {typeof active?.value === "number" ? (
                    <span className="stat-condition-context__condition-level">
                      {` + ${active.value}`}
                    </span>
                  ) : null}
                </span>
                {durationListText ? (
                  <span className="stat-condition-context__condition-duration">
                    {durationListText}
                  </span>
                ) : null}
              </button>

              {active ? (
                <button
                  aria-label={t("stats.conditions.action.editNamed", { name: definition.label })}
                  className="stat-condition-context__edit"
                  disabled={busy||!canMutate}
                  type="button"
                  title={t("stats.conditions.action.editNamed", { name: definition.label })}
                  onClick={() => setEditor({ conditionId: definition.id })}
                >
                  ✎
                </button>
              ) : null}
            </div>
          );
        })}

        {gameSystem === "GENERIC" && filteredDefinitions.length === 0 ? (
          <p className="stat-condition-context__no-result">
            {t("stats.conditions.generic.empty")}
          </p>
        ) : filteredDefinitions.length === 0 ? (
          <p className="stat-condition-context__no-result">
            {t("stats.conditions.noResult")}
          </p>
        ) : null}
      </div>
    </main>
  );
}
