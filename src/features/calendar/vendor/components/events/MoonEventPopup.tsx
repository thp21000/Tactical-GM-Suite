import {ModalDialog} from "../../../../../shared/components/ModalDialog";
import { useState } from "react";
import type { CalendarProject, MoonEvent } from "../../domain/types";
import { t } from "../../i18n/messages";
import { getNextMoonEventActivationDays } from "../../calendar/moonEventsLogic";
import { absoluteDayToCalendarDate } from "../../calendar/dateEngine";
import { MoonEventForm } from "./MoonEventForm";

export const MoonEventPopup = ({ project, event, mode, onClose, onSubmit }: { project: CalendarProject; event: MoonEvent; mode: "create" | "edit"; onClose: () => void; onSubmit: (event: MoonEvent) => void }) => {
  const [previewEvent, setPreviewEvent] = useState(event);
  const nextActivationDays = getNextMoonEventActivationDays(project, previewEvent, project.currentTime.absoluteDay, 3);
  const nextActivationLabels = nextActivationDays.map((absoluteDay) => {
    const date = absoluteDayToCalendarDate({ absoluteDay, hour: 0, minute: 0 }, project.calendarSystem);
    const month = project.calendarSystem.months.find((item) => item.id === date.monthId);
    return `${date.dayOfMonth} ${month?.name ?? date.monthId} ${date.year}`;
  });

  return (
    <ModalDialog label={t(project.locale,mode==="create"?"moonEvents.createTitle":"moonEvents.editTitle")} onClose={onClose} maxWidth={340} dismissOnBackdrop>
      <div className="tgm-dialog__body">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <strong>{mode === "create" ? t(project.locale, "moonEvents.createTitle") : t(project.locale, "moonEvents.editTitle")}</strong>
          <button type="button" onClick={onClose} title={t(project.locale, "common.close")} style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid var(--tgm-obr-border)", background: "var(--tgm-obr-overlay)", color: "var(--tgm-obr-text)", fontSize: 18, lineHeight: 1, cursor: "pointer" }}>×</button>
        </div>
        <MoonEventForm project={project} event={event} mode={mode} onSubmit={onSubmit} onCancel={onClose} onDraftChange={setPreviewEvent} nextActivationLabels={nextActivationLabels} />
      </div>
    </ModalDialog>
  );
};