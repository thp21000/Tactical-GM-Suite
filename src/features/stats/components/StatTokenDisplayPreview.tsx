import {useI18n} from "../../../i18n";
import { Badge } from "../../../shared/components/Badge";
import {
  getPublicTokenDisplayItems,
  getTokenDisplayItems,
  getTokenDisplayPreviewSummary,
} from "../services/statTokenDisplay";
import { getTrackerIcon } from "../services/statTrackerIcons";
import type { StatTrackedToken } from "../statTypes";

type Props = {
  token: StatTrackedToken;
  isGm: boolean;
  maxItems?: number;
};

export function StatTokenDisplayPreview({ token, isGm, maxItems = 6 }: Props) {
  const {t}=useI18n();
  // The player fallback is public-only; private items are never inferred as public.
  const items = isGm
    ? getTokenDisplayItems(token)
    : getPublicTokenDisplayItems(token);

  if (items.length === 0) {
    return isGm ? (
      <div className="stat-token-display-preview stat-token-display-preview--empty">
        <span>{t("ui.aucun.apercu.token.prepare")}</span>
      </div>
    ) : null;
  }

  const visibleItems = items.slice(0, maxItems);
  const overflowCount = Math.max(0, items.length - visibleItems.length);

  return (
    <div className="stat-token-display-preview" aria-label={t("ui.apercu.token.local")}>
      <div className="stat-token-display-preview__header">
        <span>{t("ui.apercu.token")}</span>
        <small>
          {isGm
            ? getTokenDisplayPreviewSummary(token)
            : t("ui.preview.publicCount",{count:items.length})}
        </small>
      </div>

      <div className="stat-token-display-preview__items">
        {visibleItems.map((item) => {
          const icon = getTrackerIcon(item.iconId);

          return (
            <span key={item.id} title={item.title}>
              <Badge>
                {icon.src ? (
                  <img
                    alt=""
                    aria-hidden="true"
                    className="stat-token-display-preview__icon"
                    draggable={false}
                    src={icon.src}
                  />
                ) : (
                  <span aria-hidden="true">{icon.symbol ?? "◆"}</span>
                )}{" "}
                {item.label}
              </Badge>
            </span>
          );
        })}

        {overflowCount > 0 ? <Badge>+{overflowCount}</Badge> : null}
      </div>
    </div>
  );
}
