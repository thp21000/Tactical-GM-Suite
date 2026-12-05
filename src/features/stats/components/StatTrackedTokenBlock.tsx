import { useState } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import type { TrackerMoveDirection } from "../services/statTrackerOrder";
import "./statTrackerOrder.css";
import { Badge } from "../../../shared/components/Badge";
import { Button } from "../../../shared/components/Button";
import { CollapsibleSection } from "../../../shared/components/CollapsibleSection";
import { STAT_TOKEN_TYPE_LABELS } from "../services/statLabels";
import { canViewerEditTracker, type StatPermissionViewer } from "../services/statPermissions";
import type {
  StatDisplayGroup,
  StatTokenInput,
  StatTrackerInput,
} from "../statTypes";
import { StatTokenForm } from "./StatTokenForm";
import { StatTokenDisplayPreview } from "./StatTokenDisplayPreview";
import { StatTokenSyncPreview } from "./StatTokenSyncPreview";
import { StatTokenOverlayPlanPreview } from "./StatTokenOverlayPlanPreview";
import { StatTokenOverlaySvgPreview } from "./StatTokenOverlaySvgPreview";
import { StatTokenObrOverlayPreparePreview } from "./StatTokenObrOverlayPreparePreview";
import { StatTrackerCard } from "./StatTrackerCard";
import { StatTrackerForm } from "./StatTrackerForm";

type Props = {
  group: StatDisplayGroup;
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

function formatCount(value: number, singular: string, plural: string): string {
  return `${value} ${value > 1 ? plural : singular}`;
}

function getPlayerAssignmentLabel(token: {
  assignedPlayerId?: string;
  assignedPlayerName?: string;
}): string | null {
  if (token.assignedPlayerName) return token.assignedPlayerName;
  if (token.assignedPlayerId) return token.assignedPlayerId;
  return null;
}

function getTokenInstanceKey(token: { id: string; sourceItemId?: string }): string {
  return `${token.id}:${token.sourceItemId ?? "manual"}`;
}

export function StatTrackedTokenBlock({
  group,
  isGm,
  viewer,
  onAddTracker,
  onApplyPreset,
  onChangeTrackerValue,
  onRemoveToken,
  onRemoveTracker,
  onMoveTracker,
  onToggleTracker,
  onUpdateToken,
  onUpdateTracker,
}: Props) {
  const [editingTokenId, setEditingTokenId] = useState<string | null>(null);
  const [addingTrackerTokenId, setAddingTrackerTokenId] = useState<string | null>(null);

  const trackerCount = group.tokens.reduce(
    (total, token) => total + token.trackers.length,
    0,
  );

  const summary = [
    formatCount(group.tokens.length, "token", "tokens"),
    formatCount(trackerCount, "tracker", "trackers"),
  ].join(" · ");

  return (
    <CollapsibleSection
      title={group.name}
      summary={summary}
      defaultOpen={!group.isCollapsed}
    >
      <div className="stat-token-group">
        {group.isGroup ? <Badge>Groupe lié</Badge> : null}

        {group.tokens.map((token) => {
          const instanceKey = getTokenInstanceKey(token);
          const tokenTypeLabel = STAT_TOKEN_TYPE_LABELS[token.tokenType];
          const sourceLabel = token.sourceItemId ? "Owlbear" : "Manuel";
          const playerAssignmentLabel = getPlayerAssignmentLabel(token);
          const isEditing = editingTokenId === instanceKey;
          const isAddingTracker = addingTrackerTokenId === instanceKey;

          return (
            <article className="stat-token-block" key={instanceKey}>
              <div className="stat-token-block__header">
                <div>
                  <h3>{token.name}</h3>
                  <span>
                    {tokenTypeLabel} · {sourceLabel}
                    {playerAssignmentLabel
                      ? ` · Assigné à ${playerAssignmentLabel}`
                      : ""}
                  </span>
                </div>

                <div className="stat-token-block__badges">
                  {group.isGroup ? <Badge>Lié</Badge> : null}
                  {playerAssignmentLabel ? (
                    <Badge>Joueur : {playerAssignmentLabel}</Badge>
                  ) : null}
                  <Badge>{token.isHiddenFromPlayers ? "Masqué joueurs" : "MJ"}</Badge>
                </div>
              </div>

              {token.notes ? <p className="stat-notes">{token.notes}</p> : null}

              <StatTokenDisplayPreview isGm={isGm} token={token} />
              <StatTokenSyncPreview isGm={isGm} token={token} />
              <StatTokenOverlayPlanPreview isGm={isGm} token={token} />
              <StatTokenOverlaySvgPreview isGm={isGm} token={token} />
              <StatTokenObrOverlayPreparePreview isGm={isGm} token={token} />

              {isEditing ? (
                <StatTokenForm
                  token={token}
                  onCancel={() => setEditingTokenId(null)}
                  onSubmit={(input) => {
                    onUpdateToken(token.id, input);
                    setEditingTokenId(null);
                  }}
                />
              ) : null}

              {isGm ? (
                <div className="stat-card__actions">
                  <Button onClick={() => setEditingTokenId(instanceKey)}>
                    Modifier token
                  </Button>

                  <Button
                    onClick={() =>
                      setAddingTrackerTokenId(isAddingTracker ? null : instanceKey)
                    }
                  >
                    Ajouter tracker
                  </Button>

                  <Button onClick={() => onApplyPreset(token.id)}>
                    Appliquer preset
                  </Button>

                  <Button onClick={() => onRemoveToken(token.id)}>
                    Retirer du Stat Tracker
                  </Button>
                </div>
              ) : null}

              {isGm && isAddingTracker ? (
                <StatTrackerForm
                  onCancel={() => setAddingTrackerTokenId(null)}
                  onSubmit={(input) => {
                    onAddTracker(token.id, input);
                    setAddingTrackerTokenId(null);
                  }}
                />
              ) : null}

              {token.trackers.length === 0 ? (
                <p className="muted">
                  Aucun tracker. Appliquez le preset du type ou ajoutez un suivi
                  personnalisé.
                </p>
              ) : (
                <div className="stat-tracker-list">
                  {token.trackers.map((tracker, index) => (
                    <div className={isGm && onMoveTracker ? "stat-tracker-order-row" : undefined} key={tracker.id}>
                      {isGm && onMoveTracker ? (
                        <div className="stat-tracker-order-controls" role="group" aria-label={`Ordre de ${tracker.name}`}>
                          <button type="button" className="stat-tracker-order-button"
                            disabled={index === 0} title="Monter" aria-label={`Monter ${tracker.name}`}
                            onClick={() => onMoveTracker(token.id, tracker.id, -1)}>
                            <ChevronUp size={15} aria-hidden="true" />
                          </button>
                          <button type="button" className="stat-tracker-order-button"
                            disabled={index === token.trackers.length - 1} title="Descendre" aria-label={`Descendre ${tracker.name}`}
                            onClick={() => onMoveTracker(token.id, tracker.id, 1)}>
                            <ChevronDown size={15} aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}
                      <div className="stat-tracker-order-content">
                    <StatTrackerCard
                      canEdit={canViewerEditTracker(token, tracker, viewer)}
                      isGm={isGm}
                      token={token}
                      tracker={tracker}
                      onChangeValue={(delta) =>
                        onChangeTrackerValue(token.id, tracker.id, delta)
                      }
                      onRemove={() => onRemoveTracker(token.id, tracker.id)}
                      onToggle={() => onToggleTracker(token.id, tracker.id)}
                      onUpdate={(input) =>
                        onUpdateTracker(token.id, tracker.id, input)
                      }
                    />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </CollapsibleSection>
  );
}
