import {ModalDialog} from "../../../../../shared/components/ModalDialog";
import type { CalendarDate, CalendarEvent, CalendarProject } from "../../domain/types";
import { t } from "../../i18n/messages";
import { EventForm } from "./EventForm";

export const EventCreatePopup = ({ project, date, onClose, onCreate }: { project: CalendarProject; date: CalendarDate; onClose: () => void; onCreate: (event: CalendarEvent) => void }) => (
  <ModalDialog label={t(project.locale,"events.createTitle")} onClose={onClose} maxWidth={340} dismissOnBackdrop>
    <div className="tgm-dialog__body">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <strong>{t(project.locale, "events.createTitle")}</strong>
        <button type="button" onClick={onClose} title={t(project.locale, "month.closeDayDetails")} style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid var(--tgm-obr-border)", background: "var(--tgm-obr-overlay)", color: "var(--tgm-obr-text)", fontSize: 18, lineHeight: 1, cursor: "pointer" }}>×</button>
      </div>
      <EventForm
        project={project}
        mode="create"
        initialDate={date}
        onSubmit={onCreate}
        onCancel={onClose}
        hideTitle
        frameless
        compactEventPopup
      />
    </div>
  </ModalDialog>
);
