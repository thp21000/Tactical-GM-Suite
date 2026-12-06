import {useI18n} from "../../../i18n";
import { EmptyState } from "../../../shared/components/EmptyState";
export function StatTrackerEmptyState({isGm = true}: {isGm?: boolean}) {
  const {t}=useI18n();
  return <EmptyState title={isGm ? t("ui.aucun.token.suivi") : t("ui.aucun.tracker.disponible")}
    message={isGm ? t("ui.depuis.la.scene.owlbear.faites.un.clic.droit.sur.un.token.puis.ajouter.au.stat.tracker") : t("ui.les.trackers.que.le.mj.vous.autorise.a.modifier.apparaitront.ici")}/>;
}
