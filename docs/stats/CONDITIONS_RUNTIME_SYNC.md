# Conditions — runtime, cache et overlays

> Documentation de référence — version 0.4.72, 6 décembre 2026.

Ce document décrit le runtime actuel des Conditions après la migration vers le catalogue canonique, la séparation stricte avec l’overlay Stats et les dernières passes de géométrie sur token.

## 1. Assets et chargement

Les 46 PNG canoniques originaux restent sous `src/features/stats/assets/condition/Icon/`. Le build produit des miniatures UI de 256 px dans `public/assets/stats/dock-v1/conditions/`. `statConditionAssets.ts` distingue getConditionAssetUrl (interface) et getConditionSceneAssetUrl (original de scène). Aucun préchargement global au démarrage ; chargement à la demande, avec cache navigateur. Les chemins originaux de scène sont conservés pour compatibilité.

## 2. Catalogue runtime canonique

Le runtime n’utilise plus l’ancien `statConditions.ts`.

Le catalogue actif est :

```text
src/features/stats/services/statConditionCatalog.ts
```

Contenu actuel :

```text
DND5E   -> 15 conditions
PF2E    -> 42 conditions
GENERIC -> 0 condition
```

Les IDs sont canoniques et partagés entre systèmes lorsqu’un concept est commun. Les règles restent toutefois spécifiques au système.

Les anciennes conditions et aliases historiques ne sont plus migrés : une entrée inconnue du catalogue canonique n’est pas conservée par le runtime actuel.

## 3. Liste Conditions

La liste du sous-menu est triée par ordre alphabétique selon le libellé traduit dans la langue active.

Une condition active reste identifiable dans la liste et peut :

- être désactivée ;
- être modifiée via l’action d’édition ;
- conserver son niveau/sa valeur, sa durée et sa visibilité sans modifier les autres conditions actives.

Invariant : plusieurs conditions peuvent être actives simultanément sur le même token.

## 4. Hover Description / Résumé règles

Le sous-menu affiche une carte d’information au survol.

Cette carte :

- s’ancre directement à la ligne survolée ;
- se place au-dessus lorsque l’espace le permet ;
- peut basculer sous la ligne pour éviter d’être coupée dans les premières entrées ;
- affiche la **Description** ;
- affiche le **Résumé règles** du système actuellement sélectionné ;
- utilise la langue globale active.

Les textes localisés sont dans :

```text
src/features/stats/i18n/conditions.fr.ts
src/features/stats/i18n/conditions.en.ts
```

## 5. Séparation Stats / Conditions

L’overlay Stats et l’overlay Conditions sont deux systèmes indépendants.

Une modification de Condition ne doit jamais déclencher une création ou une mise à jour de l’overlay Stats.

`services/statDockAutoSync.ts` observe les trackers Stats, sans reconstruire le dock pour un changement qui concerne seulement les Conditions. Conditions possède sa propre chaîne :

```text
menu Conditions ou réconciliation Initiative
→ profil embarqué courant
→ statConditionOverlayAutoSync (background MJ)
→ statConditionOverlayObrSync
```

Le menu et le service de durée n'effectuent plus une seconde reconstruction immédiate. Les changements de rencontre, de round et de composition déclenchent la réconciliation des durées ; les conditions rattachées à la rencontre expirent selon le round ou la fin du combat. Repos est un marqueur à gérer manuellement.

## 6. Auto-sync géométrique Conditions

Les Conditions conservent leur propre overlay de médaillons PNG, sans chiffre de niveau sur la scène. Leur moteur ne crée jamais le Stat Dock.

`statConditionBadgeLayout.ts` calcule le placement ; `statDockOccupancy.ts` observe les objets Stats/nom réellement présents dans les scènes publique et locale. Le champ `dockSide` indique leur côté ; pour les éléments anciens, repli sur les réglages de salle.

| Occupation | Placement |
|---|---|
| Aucune | Couronne historique |
| Haut | Demi-cercle inférieur |
| Bas | Demi-cercle supérieur |
| Haut et bas | Colonnes latérales équilibrées |

Les couronnes/colonnes supplémentaires maintiennent les carrés d'icône séparés. Taille nominale : 0,2574 × diamètre du token / DPI ; exception pour un token très aplati avec deux côtés occupés, taille limitée à 80 % de sa hauteur physique. La couronne historique conserve ses 12 badges par anneau et offsets. L'auto-sync observe les changements de conditions, de géométrie et d'occupation, avec debounce de 250 ms, écritures groupées et sérialisées, espacement de 200 ms entre sources en attente. Il ignore les modifications sans changement d'occupation.

Services : `statConditionOverlayAutoSync.ts`, `statConditionOverlayObrSync.ts`. File par source, Web Locks si disponibles. Les badges identiques ne sont pas réécrits. Les opérations ajout, modification et suppression sont regroupées par audience. Un token invisible entraîne le retrait des badges sans effacer les conditions, puis reconstruction lors du retour de visibilité.

## 7. Géométrie actuelle

`statConditionBadgeLayout.ts` est la source de calcul. Couronne historique : BASE_BADGE_SCALE 0.2574, MAX_BADGES_PER_RING 12, BADGE_RING_GAP 1.08, FIRST_RING_RADIAL_OFFSET_BADGE_RATIO 0.22, offsets -0.03 et -0.025. Demi-cercles : espacement diamètre × √2 × 1.04 et dégagement 4 % ; colonnes latérales si deux côtés occupés. Le calcul empêche l'intersection des carrés de badges avec les bandes occupées, testé jusqu'à 40 Conditions. Cas aplati : réduction seulement si deux côtés occupés.

## 8. Niveau / valeur sur le token

Le niveau ou la valeur d’une condition n’est plus affiché sous forme de chiffre sur le token.

Le niveau reste dans les données et dans le menu Conditions, mais l’overlay de scène ne génère que le médaillon PNG.

Le lecteur de métadonnées tolère encore le rôle historique `level` uniquement afin qu’un sync puisse supprimer d’anciens labels déjà présents dans une room ; aucun nouveau label de niveau n’est créé.

## 9. Placement et ordre des badges

La disposition dépend des côtés occupés, pas de l'ordre alphabétique du menu. Tri stable des Conditions par création puis ID. À la suppression du dock/nom, la couronne reprend sa disposition normale. Un changement de visibilité ou de côté est observé sur les items publics et locaux.

## 10. Audience

Chaque condition garde sa visibilité :

```text
public
private
gm
```

Les badges `public` sont écrits dans les items de scène partagés. Les badges non publics passent par la surface locale appropriée au MJ.

Cette audience est indépendante des permissions d’édition des trackers Stats. Les badges privés et MJ restent locaux au MJ ; leur rendu propriétaire côté joueur n'est pas garanti. Le menu Conditions joueur est gouverné par allowPlayerConditions (false par défaut) et les permissions natives Owlbear, et non par une restriction générale canPlayerEdit.

## 11. Invariants

- plusieurs Conditions peuvent être actives simultanément ;
- ajouter une Condition ne désactive jamais les autres ;
- modifier une Condition ne modifie pas les autres ;
- retirer un token du Stat Tracker ne doit pas supprimer ses Conditions ;
- supprimer ou recréer le dock ne doit pas supprimer les Conditions ; il peut provoquer leur repositionnement indépendant ;
- modifier une Condition ne doit pas réveiller l’overlay Stats ;
- les Conditions restent utilisables sur un token non suivi par le Stat Tracker ;
- les badges suivent proportionnellement les changements de taille du token ;
- le niveau reste consultable dans le menu mais n’est pas imprimé sur le token.

## 12. Validation

Les tests de géométrie, dérivation et normalisation sont automatisés. La [recette commune](../VALIDATION.md) regroupe les scénarios réels : tailles, audiences, copies, changement de scène, durées, masquage, modifications joueur, coordination dock/nom et trafic. La CI seule ne démontre pas la stabilité en salle.

Les durées liées à l'Initiative se réconcilient sur le round, la composition de rencontre et au retour de scène/rôle MJ, par lots de 40 maximum. Les notes/source des conditions liées sont locales, référencées dans le profil ; les valeurs brutes restent partagées. Voir [Stats](README.md).
