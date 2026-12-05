import { EmptyState } from "../../../shared/components/EmptyState";
export function StatTrackerEmptyState({isGm = true}: {isGm?: boolean}) {
  return <EmptyState title={isGm ? "Aucun token suivi" : "Aucun tracker disponible"}
    message={isGm ? 'Depuis la scène Owlbear, faites un clic droit sur un token puis « Ajouter au Stat Tracker ».' : "Les trackers que le MJ vous autorise à modifier apparaîtront ici."}/>;
}
