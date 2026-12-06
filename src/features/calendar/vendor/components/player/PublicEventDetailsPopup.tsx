import {ModalDialog} from "../../../../../shared/components/ModalDialog";
import type { LocaleCode } from "../../domain/types";
import { t } from "../../i18n/messages";
import { EventIcon } from "../EventIcon";

export type PublicEventDetails = {
  id: string;
  name: string;
  icon?: string;
  subtitle?: string;
  summary?: string;
  playerDescription?: string;
  timeLabel?: string;
  details?: string;
  link?: string;
};

export const PublicEventDetailsPopup = ({ locale, event, onClose }: { locale: LocaleCode; event: PublicEventDetails; onClose: () => void }) => (
  <ModalDialog label={t(locale,"player.eventDetails")} onClose={onClose} maxWidth={360} dismissOnBackdrop>
    <div className="tgm-dialog__body">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <strong>{t(locale, "player.eventDetails")}</strong>
        <button type="button" onClick={onClose} style={{ fontSize: 11 }}>{t(locale, "month.closeDayDetails")}</button>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <EventIcon icon={event.icon} locale={locale} />
        <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
          <strong>{event.name}</strong>
          {event.subtitle ? <span style={{ fontSize: 12, color: "var(--tgm-obr-text-muted)" }}>{event.subtitle}</span> : null}
        </div>
        {event.timeLabel ? <span style={{ marginLeft: "auto", fontSize: 12, color: "#93c5fd" }}>{event.timeLabel}</span> : null}
      </div>
      {event.summary ? <div style={{ fontSize: 12, marginBottom: 6 }}><strong>{t(locale, "events.summary")}:</strong> {event.summary}</div> : null}
      {event.details ? <div style={{ fontSize: 12, marginBottom: 6 }}>{event.details}</div> : null}
      {event.playerDescription ? <div style={{ fontSize: 12, marginBottom: 6, whiteSpace: "pre-wrap" }}><strong>{t(locale, "events.playerDescription")}:</strong> {event.playerDescription}</div> : null}
      {event.link && /^https?:\/\//i.test(event.link.trim()) ? <a href={event.link.trim()} target="_blank" rel="noreferrer" style={{ color: "#93c5fd", fontSize: 12, overflowWrap: "anywhere" }}>{event.link}</a> : null}
    </div>
  </ModalDialog>
);