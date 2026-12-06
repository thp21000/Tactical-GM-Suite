import {trackerDisplayName} from "../services/statPresetNames";
import {useI18n} from "../../../i18n";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import type { TrackerMoveDirection } from "../services/statTrackerOrder";
import "./statTrackerOrder.css";
import { Badge } from "../../../shared/components/Badge";
import { Button } from "../../../shared/components/Button";
import { STAT_TRACKER_VISUAL_TYPE_LABELS } from "../services/statLabels";
import { getTrackerEditBadgeLabel, getTrackerVisibilityBadgeLabel } from "../services/statPermissions";
import { barRatio, parseInlineMath } from "../services/statTrackerNumbers";
import { changeTrackerValue, getTrackerDisplayValue, toggleTracker, updateTracker } from "../services/statTrackers";
import { DEFAULT_TOKEN_SOUND_POLICY, type TokenSoundPolicy } from "../services/statTokenSoundSettings";
import { playTrackerChangeSound } from "../services/statTrackerSounds";
import { getTrackerIcon, getTrackerIconAccent } from "../services/statTrackerIcons";
import type { StatTrackedToken, StatTracker, StatTrackerInput } from "../statTypes";
import { StatTrackerForm } from "./StatTrackerForm";
import { StatTrackerValueControls } from "./StatTrackerValueControls";

type Props = {
  soundPolicy?: Readonly<TokenSoundPolicy> | null;
  orderControls?: { canMoveUp: boolean; canMoveDown: boolean; onMove: (direction: TrackerMoveDirection) => void };
  canEdit: boolean;
  isGm: boolean;
  token: StatTrackedToken;
  tracker: StatTracker;
  onChangeValue: (delta: number) => void;
  onRemove: () => void;
  onToggle: () => void;
  onUpdate: (input: StatTrackerInput) => void;
};

type BarTrackerProps = {
  canEdit: boolean;
  isGm: boolean;
  tracker: StatTracker;
  onEdit: () => void;
  onRemove: () => void;
  onUpdate: (input: StatTrackerInput) => void;
};

type CounterTrackerProps = {
  canEdit: boolean;
  isGm: boolean;
  tracker: StatTracker;
  onChangeValue: (delta: number) => void;
  onEdit: () => void;
  onRemove: () => void;
  onUpdate: (input: StatTrackerInput) => void;
};

type BubbleSpec = {
  x: number;
  y: number;
  size: number;
  opacity: number;
};

function trackerToInput(
  tracker: StatTracker,
  overrides: Partial<StatTrackerInput> = {},
): StatTrackerInput {
  return {
    name: tracker.name,
    nameKey:tracker.nameKey,
    visualType: tracker.visualType,
    semanticRole: tracker.semanticRole,
    iconId: tracker.iconId,
    current: tracker.current,
    max: tracker.max,
    value: tracker.value,
    enabled: tracker.enabled,
    visibility: tracker.visibility,
    canPlayerEdit: tracker.canPlayerEdit,
    showOnToken: tracker.showOnToken,
    showTitleOnToken: tracker.showTitleOnToken !== false,
    soundOnValueChange: tracker.soundOnValueChange !== false,
    ...overrides,
  };
}

function createSeed(value: string): number {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function createSeededRandom(seed: number): () => number {
  let state = seed || 1;

  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBubbleSpecs(seedKey: string, count: number): BubbleSpec[] {
  const random = createSeededRandom(createSeed(seedKey));

  return Array.from({ length: count }, () => ({
    x: 4 + random() * 92,
    y: 14 + random() * 72,
    size: 1.3 + random() * 3.2,
    opacity: 0.18 + random() * 0.42,
  }));
}

function StatMaxValueBar({
  canEdit,
  isGm,
  tracker,
  onEdit,
  onRemove,
  onUpdate,
}: BarTrackerProps) {
  const {t,ui}=useI18n();
  const [editingValue, setEditingValue] = useState(false);
  const [draftValue, setDraftValue] = useState(String(tracker.current ?? 0));
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);

  const icon = getTrackerIcon(tracker.iconId);
  const accent = getTrackerIconAccent(tracker.iconId);
  const current = tracker.current ?? 0;
  const max = tracker.max ?? 0;
  const displayedCurrent = dragValue ?? current;
  const percent = barRatio(displayedCurrent, max) * 100;
  const fillRatio = percent / 100;
  const bubbleSpecs = useMemo(
    () => buildBubbleSpecs(`${tracker.id}:${tracker.iconId}`, 56),
    [tracker.id, tracker.iconId],
  );
  const visibleBubbleCount = Math.min(
    bubbleSpecs.length,
    Math.round(bubbleSpecs.length * Math.pow(fillRatio, 1.35)),
  );
  const visibleBubbles = bubbleSpecs.slice(0, visibleBubbleCount);

  useEffect(() => {
    if (!editingValue && !dragging) {
      setDraftValue(String(current));
    }
  }, [current, editingValue, dragging]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const closeFromOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const closeFromEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", closeFromOutside);
    document.addEventListener("keydown", closeFromEscape);
    return () => {
      document.removeEventListener("pointerdown", closeFromOutside);
      document.removeEventListener("keydown", closeFromEscape);
    };
  }, [menuOpen]);

  const cancelValueEdit = () => {
    setDraftValue(String(current));
    setEditingValue(false);
  };

  const commitValue = () => {
    const parsed = parseInlineMath(draftValue, current);
    if (parsed === null || !Number.isFinite(parsed)) {
      cancelValueEdit();
      return;
    }

    const upperBound = Math.max(0, max);
    const nextCurrent = Math.max(0, Math.min(upperBound, parsed));
    if (nextCurrent !== current) {
      onUpdate(trackerToInput(tracker, { current: nextCurrent }));
    }
    setDraftValue(String(nextCurrent));
    setEditingValue(false);
  };

  const getValueFromPointer = (clientX: number): number => {
    const rail = railRef.current;
    if (!rail || max <= 0) return current;

    const rect = rail.getBoundingClientRect();
    if (rect.width <= 0) return current;

    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * max);
  };

  const beginDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canEdit || editingValue || max <= 0) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    setDragValue(getValueFromPointer(event.clientX));
  };

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging || !canEdit) return;

    event.preventDefault();
    setDragValue(getValueFromPointer(event.clientX));
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;

    event.preventDefault();
    const nextCurrent = getValueFromPointer(event.clientX);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    setDragging(false);
    setDragValue(null);

    if (nextCurrent !== current) {
      onUpdate(trackerToInput(tracker, { current: nextCurrent }));
    }
  };

  const cancelDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    setDragging(false);
    setDragValue(null);
  };

  const handleRailKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!canEdit || editingValue || max <= 0) return;

    let nextCurrent: number | null = null;

    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      nextCurrent = Math.max(0, current - 1);
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      nextCurrent = Math.min(max, current + 1);
    } else if (event.key === "Home") {
      nextCurrent = 0;
    } else if (event.key === "End") {
      nextCurrent = max;
    }

    if (nextCurrent === null) return;

    event.preventDefault();
    if (nextCurrent !== current) {
      onUpdate(trackerToInput(tracker, { current: nextCurrent }));
    }
  };

  const style = {
    "--stat-bar-accent": accent,
    "--stat-bar-fill": `${percent}%`,
    "--stat-bar-fill-ratio": fillRatio,
    "--stat-bar-icon-grayscale": `${100 - percent}%`,
  } as CSSProperties;

  const fillClassName = `stat-max-bar__fill${
    percent >= 99.999 ? " is-full" : ""
  }${percent <= 0 ? " is-empty" : ""}`;

  return (
    <div className={`stat-max-bar${dragging ? " is-dragging" : ""}`} style={style}>
      <div className="stat-max-bar__header">
        <span className="stat-max-bar__name" title={trackerDisplayName(tracker,t)}>
          {trackerDisplayName(tracker,t)}
        </span>

        {isGm ? (
          <div className="stat-max-bar__menu" ref={menuRef}>
            <button
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label={t("ui.tracker.actionsNamed",{name:trackerDisplayName(tracker,t)})}
              className="stat-max-bar__menu-trigger"
              title={t("ui.actions")}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
            >
              ⋯
            </button>

            {menuOpen ? (
              <div className="stat-max-bar__menu-panel" role="menu">
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    onUpdate(
                      trackerToInput(tracker, {
                        showOnToken: !tracker.showOnToken,
                      }),
                    );
                    setMenuOpen(false);
                  }}
                >
                  {tracker.showOnToken ? "Masquer du token" : "Afficher sur le token"}
                </button>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit();
                  }}
                >
                  {t("ui.modifier")}
                </button>
                <button
                  className="is-danger"
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRemove();
                  }}
                >
                  {t("ui.supprimer")}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="stat-max-bar__assembly">
        <div
          ref={railRef}
          aria-label={t("ui.tracker.amount",{name:trackerDisplayName(tracker,t),current:displayedCurrent,max})}
          aria-valuemax={max}
          aria-valuemin={0}
          aria-valuenow={displayedCurrent}
          className="stat-max-bar__rail"
          role="slider"
          tabIndex={canEdit ? 0 : -1}
          title={canEdit ? t("ui.cliquer.ou.faire.glisser.pour.modifier.la.valeur") : t("ui.lecture.seule")}
          onKeyDown={handleRailKeyDown}
          onPointerCancel={cancelDrag}
          onPointerDown={beginDrag}
          onPointerMove={moveDrag}
          onPointerUp={finishDrag}
        >
          <span className={fillClassName}>
            <span className="stat-max-bar__bubble-layer" aria-hidden="true">
              {visibleBubbles.map((bubble, index) => (
                <span
                  className="stat-max-bar__bubble"
                  key={`${index}-${bubble.x.toFixed(3)}`}
                  style={
                    {
                      left: `${bubble.x}%`,
                      top: `${bubble.y}%`,
                      width: `${bubble.size}px`,
                      height: `${bubble.size}px`,
                      opacity: bubble.opacity,
                    } as CSSProperties
                  }
                />
              ))}
            </span>
          </span>
          <span className="stat-max-bar__shine" aria-hidden="true" />
        </div>

        <span className="stat-max-bar__ornament" aria-hidden="true" />

        <span className="stat-max-bar__icon" aria-hidden="true">
          {icon.src ? (
            <img alt="" draggable={false} decoding="async" src={icon.src} />
          ) : (
            icon.symbol ?? "◆"
          )}
        </span>

        <div className="stat-max-bar__value-slot">
          {editingValue ? (
            <input
              aria-label={t("ui.tracker.currentNamed",{name:trackerDisplayName(tracker,t)})}
              autoFocus
              className="stat-max-bar__value-input"
              inputMode="decimal"
              placeholder="+3, -2, ×2, ÷2"
              title={t("ui.valeur.directe.ou.calcul.3.2.2.2")}
              type="text"
              value={draftValue}
              onBlur={commitValue}
              onChange={(event) => setDraftValue(event.target.value)}
              onFocus={(event) => event.currentTarget.select()}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitValue();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  cancelValueEdit();
                }
              }}
            />
          ) : (
            <button
              className="stat-max-bar__value-button"
              disabled={!canEdit}
              title={
                canEdit
                  ? "Cliquer pour saisir une valeur ou un calcul (+3, -2, *2, /2)"
                  : t("ui.lecture.seule")
              }
              type="button"
              onClick={() => {
                if (canEdit) setEditingValue(true);
              }}
            >
              {displayedCurrent}
            </button>
          )}
        </div>

        <span className="stat-max-bar__max">max {max}</span>
      </div>
    </div>
  );
}

function StatTrackerActionHeader({
  isGm,
  tracker,
  onEdit,
  onRemove,
  onUpdate,
}: Omit<BarTrackerProps, "canEdit">) {
  const {t,ui}=useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const closeFromOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const closeFromEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", closeFromOutside);
    document.addEventListener("keydown", closeFromEscape);
    return () => {
      document.removeEventListener("pointerdown", closeFromOutside);
      document.removeEventListener("keydown", closeFromEscape);
    };
  }, [menuOpen]);

  return (
    <div className="stat-counter-card__header">
      <span className="stat-counter-card__name" title={trackerDisplayName(tracker,t)}>
        {trackerDisplayName(tracker,t)}
      </span>

      {isGm ? (
        <div className="stat-max-bar__menu stat-counter-card__menu" ref={menuRef}>
          <button
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label={t("ui.tracker.actionsNamed",{name:trackerDisplayName(tracker,t)})}
            className="stat-max-bar__menu-trigger"
            title={t("ui.actions")}
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
          >
            ⋯
          </button>

          {menuOpen ? (
            <div className="stat-max-bar__menu-panel" role="menu">
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  onUpdate(
                    trackerToInput(tracker, {
                      showOnToken: !tracker.showOnToken,
                    }),
                  );
                  setMenuOpen(false);
                }}
              >
                {tracker.showOnToken ? "Masquer du token" : "Afficher sur le token"}
              </button>
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit();
                }}
              >
                {t("ui.modifier")}
              </button>
              <button
                className="is-danger"
                role="menuitem"
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onRemove();
                }}
              >
                {t("ui.supprimer")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function StatCounterValueTracker({
  canEdit,
  isGm,
  tracker,
  onChangeValue,
  onEdit,
  onRemove,
  onUpdate,
  onToggle,
}: CounterTrackerProps & { onToggle?: () => void }) {
  const {t,ui}=useI18n();
  return (
    <div className="stat-counter-card">
      <StatTrackerActionHeader
        isGm={isGm}
        tracker={tracker}
        onEdit={onEdit}
        onRemove={onRemove}
        onUpdate={onUpdate}
      />

      <StatTrackerValueControls
        canEdit={canEdit}
        tracker={tracker}
        onChange={onChangeValue}
        onToggle={onToggle}
      />
    </div>
  );
}

function StatIconUnitsTracker({
  canEdit,
  isGm,
  tracker,
  onEdit,
  onRemove,
  onUpdate,
}: BarTrackerProps) {
  const {t,ui}=useI18n();
  const icon = getTrackerIcon(tracker.iconId);
  const max = Math.min(6, Math.max(1, Math.round(tracker.max ?? 1)));
  const current = Math.max(0, Math.min(max, Math.round(tracker.current ?? 0)));

  const setFromUnit = (unit: number) => {
    if (!canEdit) return;

    const nextCurrent = unit <= current ? unit - 1 : unit;
    if (nextCurrent === current) return;

    onUpdate(trackerToInput(tracker, { current: nextCurrent, max }));
  };

  return (
    <div className="stat-counter-card stat-icon-units-card">
      <StatTrackerActionHeader
        isGm={isGm}
        tracker={tracker}
        onEdit={onEdit}
        onRemove={onRemove}
        onUpdate={onUpdate}
      />

      <div
        className="stat-icon-units"
        aria-label={t("ui.tracker.activeIcons",{name:trackerDisplayName(tracker,t),current,max})}
      >
        {Array.from({ length: max }, (_, index) => {
          const unit = index + 1;
          const active = unit <= current;

          return (
            <button
              aria-pressed={active}
              className={`stat-icon-units__item${active ? " is-active" : " is-inactive"}`}
              disabled={!canEdit}
              key={unit}
              title={
                canEdit
                  ? active
                    ? t("ui.desactiver.cette.icone.et.toutes.celles.apres")
                    : t("ui.activer.cette.icone.et.toutes.celles.avant")
                  : active
                    ? "Active"
                    : "Inactive"
              }
              type="button"
              onClick={() => setFromUnit(unit)}
            >
              {icon.src ? (
                <img alt="" draggable={false} decoding="async" src={icon.src} />
              ) : (
                <span aria-hidden="true">{icon.symbol ?? "◆"}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function StatTrackerCard({
  soundPolicy = DEFAULT_TOKEN_SOUND_POLICY,
  orderControls,
  onChangeValue,
  onRemove,
  onToggle,
  onUpdate,
  canEdit,
  isGm,
  token,
  tracker,
}: Props) {
  const {t,ui}=useI18n();
  const [editing, setEditing] = useState(false);
  // Shared by the main panel and the quick context menu. Keep the effects
  // outside React state updaters and scene listeners: no replay on hydration.
  const changeWithSound = (delta: number) => {
    if (!canEdit) return;
    playTrackerChangeSound(token.tokenType, tracker, changeTrackerValue(tracker, delta), soundPolicy,token.isHiddenFromPlayers);
    onChangeValue(delta);
  };
  const toggleWithSound = () => {
    if (!canEdit) return;
    playTrackerChangeSound(token.tokenType, tracker, toggleTracker(tracker), soundPolicy,token.isHiddenFromPlayers);
    onToggle();
  };
  const updateWithSound = (input: StatTrackerInput) => {
    if (!canEdit && !isGm) return;
    playTrackerChangeSound(token.tokenType, tracker, updateTracker(tracker, input), soundPolicy,token.isHiddenFromPlayers);
    onUpdate(input);
  };

  const icon = getTrackerIcon(tracker.iconId);
  const visualTypeLabel = ui(STAT_TRACKER_VISUAL_TYPE_LABELS[tracker.visualType]);
  const visibilityLabel = ui(getTrackerVisibilityBadgeLabel(tracker));
  const editLabel = ui(getTrackerEditBadgeLabel(token, tracker));
  const isBar = tracker.visualType === "bar";
  const isCounter = tracker.visualType === "counter";
  const isReadonly = tracker.visualType === "readonly";
  const isToggle = tracker.visualType === "toggle";
  const isIcon = tracker.visualType === "icon";

  return (
    <article
      className={`stat-tracker-card stat-tracker-card--${tracker.visualType}${
        isBar ? " stat-tracker-card--bar-compact" : ""
      }${isGm && orderControls ? " stat-tracker-card--reorderable" : ""}`}
    >
      {isGm && orderControls ? (
        <div className="stat-tracker-order-controls" role="group" aria-label={t("ui.tracker.order",{name:trackerDisplayName(tracker,t)})}>
          <button type="button" className="stat-tracker-order-button"
            disabled={!orderControls.canMoveUp} title={t("ui.monter")} aria-label={t("ui.tracker.up",{name:trackerDisplayName(tracker,t)})}
            onClick={() => orderControls.onMove(-1)}>
            <ChevronUp size={12} aria-hidden="true" />
          </button>
          <button type="button" className="stat-tracker-order-button"
            disabled={!orderControls.canMoveDown} title={t("ui.descendre")} aria-label={t("ui.tracker.down",{name:trackerDisplayName(tracker,t)})}
            onClick={() => orderControls.onMove(1)}>
            <ChevronDown size={12} aria-hidden="true" />
          </button>
        </div>
      ) : null}
      {editing ? (
        <StatTrackerForm
          tracker={tracker}
          onCancel={() => setEditing(false)}
          onSubmit={(input) => {
            updateWithSound(input);
            setEditing(false);
          }}
        />
      ) : null}

      {isBar ? (
        <StatMaxValueBar
          canEdit={canEdit}
          isGm={isGm}
          tracker={tracker}
          onEdit={() => setEditing(true)}
          onRemove={onRemove}
          onUpdate={updateWithSound}
        />
      ) : isCounter || isReadonly || isToggle ? (
        <StatCounterValueTracker
          canEdit={canEdit}
          isGm={isGm}
          tracker={tracker}
          onChangeValue={changeWithSound}
          onEdit={() => setEditing(true)}
          onRemove={onRemove}
          onUpdate={updateWithSound}
          onToggle={isToggle ? toggleWithSound : undefined}
        />
      ) : isIcon ? (
        <StatIconUnitsTracker
          canEdit={canEdit}
          isGm={isGm}
          tracker={tracker}
          onEdit={() => setEditing(true)}
          onRemove={onRemove}
          onUpdate={updateWithSound}
        />
      ) : (
        <>
          <div className="stat-tracker-card__header">
            <span className="stat-tracker-card__icon" aria-hidden>
              {icon.src ? (
                <img alt="" draggable={false} decoding="async" src={icon.src} />
              ) : (
                icon.symbol ?? "◆"
              )}
            </span>

            <div>
              <h4>{trackerDisplayName(tracker,t)}</h4>
              <span>
                {icon.label} · {visualTypeLabel}
              </span>
            </div>

            <div className="stat-tracker-card__badges">
              <Badge>{visibilityLabel}</Badge>
              <Badge>{editLabel}</Badge>
            </div>
          </div>

          <strong className="stat-tracker-card__value">
            {ui(getTrackerDisplayValue(tracker))}
          </strong>

          <StatTrackerValueControls
            canEdit={canEdit}
            tracker={tracker}
            onChange={changeWithSound}
            onToggle={toggleWithSound}
          />

          <div className="stat-tracker-card__actions">
            <Badge tone={tracker.showOnToken ? "success" : "default"}>
              Token {tracker.showOnToken ? "ON" : "OFF"}
            </Badge>

            {isGm ? <Button onClick={() => setEditing(true)}>{t("ui.modifier")}</Button> : null}
            {isGm ? <Button onClick={onRemove}>{t("ui.supprimer")}</Button> : null}
          </div>
        </>
      )}
    </article>
  );
}
