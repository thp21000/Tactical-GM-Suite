# Assignation Core token → joueur

Documentation de référence — version 0.4.72, 6 décembre 2026. L'assignation appartient au Core et existe indépendamment du suivi Stats. Service : src/core/tokens/tokenPlayerAssignment.ts ; clé fr.quentin.tactical-gm-suite/token-player-assignment.

```ts
{ version: 1, playerId?: string, playerName?: string, updatedAt: string }
```

Même « lié à personne » est persisté explicitement (version + date, pas d'ID). Un profil ancien ne doit pas annuler une suppression volontaire. ID prioritaire au nom ; l'ancien miroir Stats est un fallback seulement si la donnée Core manque. Migration Stats → Core sur chargement de scène, pas à chaque mouvement. Le libellé affiche le joueur connu ; s'il est hors ligne, l'assignation reste enregistrée.

## Surface MJ

Clic droit sur le token → Tactical GM Suite → Lié à personne / Lié à un joueur. Sélectionner un joueur de salle ou retirer l'association. Une copie native reprend l'assignation si ses métadonnées sont copiées ; vérifier l'association de chaque copie. La liaison ne confère pas d'elle-même les droits natifs Owlbear.

## Consommateurs

- Stats : la vue de contrôle et les mutations rapides exigent l'assignation et canPlayerEdit. Le menu rapide joueur filtre le token suivi et son ID Core, puis filtre les trackers autorisés.
- Conditions : le réglage de salle allowPlayerConditions est distinct ; il ne constitue pas un contrôle d'assignation strict. Les audiences de lecture public/private/gm sont appliquées selon les surfaces.
- Initiative : l'administration du combat est MJ ; le joueur lié au participant actif visible a accès aux commandes tactiques de son tour.
- Range : canControlRangePolicy exige l'ID Core correspondant, un participant actif visible non masqué pour le joueur ; la gestion de bibliothèque et l'équipement restent MJ. Les overlays des PJ visibles sont publics, les autres sources ne sont visibles qu'au MJ et au joueur assigné.
- Le nom de l'assignation est également utilisé dans la recherche Stats.

Les droits d'édition, la visibilité UI, la visibilité native Owlbear et la confidentialité des données sont quatre notions différentes. Les métadonnées de scène/salle ne sont pas un stockage secret. Vérifier les restrictions natives sur les tokens joueur et les écritures concurrentes en vraie salle.

Voir [permissions utilisateur](../README.md#permissions-et-visibilité) et [architecture](ARCHITECTURE.md).
