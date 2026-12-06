import {ModalDialog} from "../../../../../shared/components/ModalDialog";
import { absoluteDayToCalendarDate } from "../../calendar/dateEngine";
import { isLunarEventManuallyPublished } from "../../calendar/eventPublicationLogic";
import { getNextMoonEventActivationDays } from "../../calendar/moonEventsLogic";
import type { CalendarProject, MoonEvent } from "../../domain/types";
import { t } from "../../i18n/messages";
import { notifyMoonEventToPlayers, setMoonEventPublicationFromUi } from "./manualEventPublication";
import { Badge, CollapsibleDetailSection, SecondaryButton } from "../ui";


const formatMoonEventVisibility = (project: CalendarProject, visibility: "gm" | "players" | "revealOnTrigger") => {
  if (visibility === "gm") return t(project.locale, "events.visibilityGm");
  if (visibility === "players") return t(project.locale, "events.visibilityPlayers");
  return t(project.locale, "events.visibilityRevealOnTrigger");
};

const formatMoonCountMeta = (project: CalendarProject, count: number): string =>
  count === 0 ? t(project.locale, "moonEvents.nextActivationUnknown") : t(project.locale, "common.datesCount").replace("{count}", String(count));

export const MoonEventDetailsPopup = ({ project, event, onClose, contextDateLabel, onProjectUpdate }: { project: CalendarProject; event: MoonEvent; onClose: () => void; contextDateLabel?: string; onProjectUpdate?: (project: CalendarProject) => void }) => {
  const moon = project.moons.find((item) => item.id === event.moonId);
  const nextActivationDays = getNextMoonEventActivationDays(project, event, project.currentTime.absoluteDay, 3);
  const nextActivationLabels = nextActivationDays.map((absoluteDay) => {
    const date = absoluteDayToCalendarDate({ absoluteDay, hour: 0, minute: 0 }, project.calendarSystem);
    const month = project.calendarSystem.months.find((item) => item.id === date.monthId);
    return `${date.dayOfMonth} ${month?.name ?? date.monthId} ${date.year}`;
  });

  const canSendToPlayers = event.visibility === "players" || (event.visibility === "revealOnTrigger" && event.status === "triggered");
  const isManualPublication = event.visibilityMode === "manual";
  const isPublished = isLunarEventManuallyPublished(project, event.id);
  
  return (
    <ModalDialog label={event.name} onClose={onClose} maxWidth={360} dismissOnBackdrop>
      <div className="tgm-dialog__body">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
            <span>{event.icon ?? "🌕"}</span>
            <strong style={{ lineHeight: 1.2, overflowWrap: "anywhere" }}>{event.name}</strong>
          </div>
          <button type="button" onClick={onClose} title={t(project.locale, "month.closeDayDetails")} style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid var(--tgm-obr-border)", background: "var(--tgm-obr-overlay)", color: "var(--tgm-obr-text)", fontSize: 18, lineHeight: 1, cursor: "pointer" }}>×</button>
        </div>

        <div style={{ display: "grid", gap: 6, marginBottom: 10 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <Badge>{t(project.locale, "moonEvents.detailsTitle")}</Badge>
            <Badge>{t(project.locale, "events.visibility")}: {formatMoonEventVisibility(project, event.visibility)}</Badge>
            <Badge>{t(project.locale, "moonEvents.activationEnabled")}: {event.enabled ? t(project.locale, "moonEvents.activationEnabledYes") : t(project.locale, "moonEvents.activationEnabledNo")}</Badge>
            <Badge>{t(project.locale, "moonEvents.notifyOnTrigger")}: {event.notifyOnTrigger ? t(project.locale, "common.yes") : t(project.locale, "common.no")}</Badge>
          </div>
          <div style={{ fontSize: 12, color: "var(--tgm-obr-text)" }}>
            {moon?.name ?? t(project.locale, "moonEvents.unknownMoon")} · {t(project.locale, `moon.phase.${event.phaseId}`)}
          </div>
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          {event.summary ? (
            <CollapsibleDetailSection title={t(project.locale, "moonEvents.summary")}>
              <div style={{ whiteSpace: "pre-wrap", color: "var(--tgm-obr-text)" }}>{event.summary}</div>
            </CollapsibleDetailSection>
          ) : null}
          <CollapsibleDetailSection title={t(project.locale, "moonEvents.playerDescription")} empty={!event.playerDescription?.trim()} meta={!event.playerDescription?.trim() ? t(project.locale, "common.empty") : undefined}>
            <div style={{ whiteSpace: "pre-wrap", color: "var(--tgm-obr-text)" }}>{event.playerDescription?.trim() || t(project.locale, "moonEvents.noPlayerDescription")}</div>
          </CollapsibleDetailSection>
          <CollapsibleDetailSection title={t(project.locale, "moonEvents.gmDescription")} empty={!event.gmDescription?.trim()} tone="gm" meta={event.gmDescription?.trim() ? t(project.locale, "common.gm") : t(project.locale, "common.empty")}>
            <div style={{ whiteSpace: "pre-wrap", color: "var(--tgm-obr-text)" }}>{event.gmDescription?.trim() || t(project.locale, "moonEvents.noGmDescription")}</div>
          </CollapsibleDetailSection>
          <CollapsibleDetailSection title={t(project.locale, "moonEvents.nextActivationsTitle")} empty={nextActivationLabels.length === 0} meta={formatMoonCountMeta(project, nextActivationLabels.length)}>
            <div style={{ color: "var(--tgm-obr-text)" }}>
              {nextActivationLabels.length === 0 ? <div>{t(project.locale, "moonEvents.nextActivationUnknown")}</div> : <ul style={{ margin: 0, paddingLeft: 16 }}>{nextActivationLabels.map((label) => <li key={label}>{label}</li>)}</ul>}
            </div>
          </CollapsibleDetailSection>
        </div>

        {canSendToPlayers || isManualPublication ? (
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            {isManualPublication && onProjectUpdate ? <Badge tone={isPublished ? "success" : "warning"}>{t(project.locale, isPublished ? "eventPublication.published" : "eventPublication.notPublished")}</Badge> : null}
            {isManualPublication && onProjectUpdate ? <SecondaryButton type="button" onClick={() => setMoonEventPublicationFromUi(project, event, !isPublished, onProjectUpdate, contextDateLabel)}>{t(project.locale, isPublished ? "eventPublication.removeFromPlayers" : "eventPublication.sendToPlayers")}</SecondaryButton> : <SecondaryButton type="button" onClick={() => notifyMoonEventToPlayers(project, event, contextDateLabel)}>{t(project.locale, "moonEvents.sendToPlayers")}</SecondaryButton>}
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
};