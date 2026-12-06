import {ModalDialog} from "../../../../../shared/components/ModalDialog";
import type { CalendarProject, WeatherEvent } from "../../domain/types";
import { t } from "../../i18n/messages";
import { WeatherEventForm } from "./WeatherEventForm";

export const WeatherEventPopup = ({ project, event, mode, onClose, onSubmit }: { project: CalendarProject; event: WeatherEvent; mode: "create" | "edit"; onClose: () => void; onSubmit: (event: WeatherEvent) => void; }) => (
  <ModalDialog label={t(project.locale,mode==="create"?"weatherEvents.createTitle":"weatherEvents.editTitle")} onClose={onClose} maxWidth={380} dismissOnBackdrop>
    <div className="tgm-dialog__body">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <strong>{mode === "create" ? t(project.locale, "weatherEvents.createTitle") : t(project.locale, "weatherEvents.editTitle")}</strong>
        <button type="button" onClick={onClose} title={t(project.locale, "common.close")} style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid var(--tgm-obr-border)", background: "var(--tgm-obr-overlay)", color: "var(--tgm-obr-text)", fontSize: 18, lineHeight: 1, cursor: "pointer" }}>×</button>
      </div>
      <WeatherEventForm project={project} event={event} mode={mode} onSubmit={onSubmit} onCancel={onClose} />
    </div>
  </ModalDialog>
);
