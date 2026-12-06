import {useI18n} from "../../../i18n";
import { Badge } from "../../../shared/components/Badge";
import { createTokenOverlayPlan } from "../services/statTokenOverlayPlan";
import { renderOverlayPlanToSvg } from "../services/statTokenOverlaySvg";
import { createTokenSyncPayloadForVisibility } from "../services/statTokenSync";
import type { StatTrackedToken } from "../statTypes";

type Props = {
  token: StatTrackedToken;
  isGm: boolean;
};

export function StatTokenOverlaySvgPreview({ token, isGm }: Props) {
  const {t}=useI18n();
  if (!isGm) return null;

  const payload = createTokenSyncPayloadForVisibility(token, "public");
  const plan = createTokenOverlayPlan(payload);

  if (!plan) {
    return (
      <div className="stat-token-overlay-svg-preview">
        <Badge tone="warning">{t("ui.rendu.impossible.non.lie.owlbear")}</Badge>
      </div>
    );
  }

  const result = renderOverlayPlanToSvg(plan);

  return (
    <div className="stat-token-overlay-svg-preview" aria-label={t("ui.rendu.svg.local")}>
      <div className="stat-token-overlay-svg-preview__header">
        <Badge>{t("ui.rendu.svg.local")}</Badge>
        <span>
          {result.width}×{result.height} · {result.itemCount} item
          {result.itemCount > 1 ? "s" : ""}
        </span>
      </div>

      <img
        alt={t("ui.svg.named",{name:token.name})}
        className="stat-token-overlay-svg-preview__image"
        src={result.dataUrl}
      />
    </div>
  );
}
