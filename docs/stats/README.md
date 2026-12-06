# Stats et Conditions — référence consolidée

Code 0.4.23, documentation 0.4.25 (6 décembre 2026).
Pour les procédures utilisateur et exemples complets : [guide principal](../../README.md#stats).
Pour la persistance transversale et les flux SDK : [architecture](../ARCHITECTURE.md).

Ce document remplace le cahier des charges Stats V2 et la carte du code redondante de src/features/stats/README.md. Les anciennes versions restent dans Git.

## Modèle fonctionnel et contrats

Un tracker reste une donnée libre : nom, icône, rôle, type visuel, valeur et permissions sont distincts. Aucune sémantique n'est inférée de l'icône. Les cinq types techniques restent stables.

| Type | Champs principaux | Contraintes et interactions |
|---|---|---|
| bar | current/max | Valeur bornée 0..max si max défini ; drag horizontal, saisie/calcul, clavier |
| counter | value | Valeur finie, négatifs autorisés, -5/-1/+1/+5 et saisie |
| readonly | value | Valeur fixe visuellement, sans +/- ; édition autorisée selon permissions |
| toggle | enabled | Booléen, couleur active / désaturation inactive |
| icon | current/max | Max entier 1..6 ; unités actives entières bornées |

Le parseur inline accepte valeur absolue, addition, soustraction, multiplication (*, x, ×) et division (/, ÷) ; rejet du non-fini et division par zéro. Une barre ancienne sans max conserve sa valeur positive non bornée supérieurement. Les roles semanticRole sont none/hp/ac/tempHp : hp seulement sur bar, ac et tempHp seulement sur counter/readonly. Un rôle ambigu (plusieurs trackers compatibles) est ignoré dans Initiative. Voir statTrackerNumbers.ts et statTrackerRoles.ts.

La vue MJ Tokens/Presets/Réglages reste compacte ; recherche insensible aux accents, ordre persistant des trackers, titre/nom/son configurables. Les bar/counter/icon occupent la pleine largeur et readonly/toggle jusqu'à trois par ligne. Les boutons de réorganisation et les actions structurelles sont MJ. L'application d'un preset ajoute uniquement les éléments manquants.

## Persistance et édition

statTokenSceneLinks.ts normalise et lit stats-token-link ; statEmbeddedProfileActions.ts écrit le profil. Le type, les trackers, les conditions, le nom, les notes, le groupe, les timestamps, l'état de suivi et le miroir historique d'assignation y sont conservés. Le profil embarqué propre est prioritaire. L'assignation Core prime, même vide. Retirer du suivi n'efface pas les conditions ou la configuration. Les copies natives reprennent les métadonnées ; sourceItemId distingue les instances, y compris si un ID logique est partagé.

Le MJ peut modifier la structure des trackers et les presets. Le joueur lié contrôle uniquement les trackers canPlayerEdit, via Stats ou son clic droit. Le menu rapide ne propose ni suppression ni modification structurelle. statPlayerActions.ts limite les mises à jour rapides aux valeurs et états permis ; la modification est effectuée sur le profil courant dans le callback SDK. La vue de contrôle joueur ne dépend pas de visibility mais de canPlayerEdit et de l'assignation. Aucun joueur ne publie le cache de salle Stats.

Les menus d'édition Conditions sont indépendants du suivi et de canPlayerEdit : l'autorisation de salle allowPlayerConditions les rend accessibles aux joueurs, sous réserve des permissions natives Owlbear. Voir [assignation](../TOKEN_PLAYER_ASSIGNMENT.md) pour les limites.

## Réglages de salle

Clé stats-room-settings, schéma 2, normalisation rétrocompatible (statRoomSettings.ts).

| Champ | Défaut |
|---|---|
| allowPlayerConditions | false |
| tokenStatsPosition | top |
| tokenNameFont | Georgia |
| tokenNameSize | 20 (10 à 48) |
| tokenNamePosition | top |
| tokenNameBackground | false |
| soundByTokenType | PJ, monture, familier : true ; PNJ, ennemi, objet, piège, autre : false |

Position du dock et typographie du nom sont indépendantes ; showNameOnToken est individuel. Les changements de politique audio ne nécessitent pas de reconstruire les plaques. Les sons sont déclenchés selon les deux niveaux d'autorisation (catégorie et tracker), et non par les abonnements.

## Carte du code

Tous les chemins de ce tableau sont relatifs à src/features/stats/.

| Surface/service | Responsabilité |
|---|---|
| StatTrackerPage.tsx, components/StatTrackedTokenBlock.tsx, components/StatTrackerCard.tsx | Panneau de contrôle et composants de valeurs |
| hooks/useStatTrackerState.ts | État, hydratation, mutations utilisateur, publication distincte |
| hooks/useStatSceneTokenBindings.ts | Instances physiques de scène et synchronisation des liens |
| hooks/useStatPermissionViewer.ts, services/statPermissions.ts | Projection des droits par rôle et assignation |
| services/statStorage.ts, statSyncPolicy.ts | Normalisation, stockage salle, dédoublonnage des publications |
| services/statTokens.ts, statTrackers.ts, statPresets.ts, statTrackerOrder.ts | Modèle, éditions et presets |
| services/statTokenSceneLinks.ts, statEmbeddedProfileActions.ts, statPlayerActions.ts | Profil durable et mutations autorisées |
| context/StatTrackerContextMenuApp.tsx | Stats rapide |
| context/StatConditionContextAccessGate.tsx, StatConditionContextMenuApp.tsx | Autorisation de salle et édition Conditions |
| background/setupStatBackground.ts | Menus permanents, préchargement, audio, observateurs |
| services/statTokenOverlayObrSync.ts → statDockSync.ts | Entrée de rendu du dock |
| services/statDockLayout.ts, statDockRender.ts, statDockTextMeasure.ts, statDockReconcile.ts | Géométrie, rendu, cache de mesure, diff |
| services/statDockAutoSync.ts | Observateur permanent unique de reconstruction automatique Stats |
| services/statConditionCatalog.ts, statConditionStorage.ts, statConditionContextActions.ts, statConditionDerivations.ts | Catalogue, normalisation, interactions et dérivations |
| services/statConditionInitiativeSync.ts | Durées liées aux rencontres et rounds |
| services/statConditionBadgeLayout.ts, statDockOccupancy.ts, statConditionOverlayObrSync.ts, statConditionOverlayAutoSync.ts | Placement et rendu des badges, observateur indépendant |
| services/statTrackerIcons.ts, statAssetPreload.ts | Registre des icônes et cache des PNG |
| services/statTrackerSoundCatalog.json, statTrackerSounds.ts, statTrackerSoundPolicy.ts, statTrackerSoundBroadcast.ts | Registre et émission/réception audio |

Les anciens renderers statTokenOverlayObrSyncV12–V23 et le hook useStatTokenOverlayAutoSync sont conservés dans le code pour diagnostic, mais ne sont pas la chaîne automatique active. Le background est désormais le seul observateur automatique du dock. Les vues de modification écrivent le profil, sans relancer une deuxième reconstruction systématique.

## Contrats de rendu et synchronisation

Les objets du dock sont créés dans leur état final sur ATTACHMENT, sans Label global, SVG data URL dynamique ni mutation de couche après création du Text. Ils sont attachés et verrouillés. La géométrie est proportionnelle au token et au DPI, avec six trackers maximum par payload d'audience et overflow +N. Les IDs physiques de 57 caractères restent sous la limite SDK de 128 ; l'identité logique complète est en métadonnées. Le diff évite de réécrire les éléments inchangés. La mesure Canvas, le cache borné et le fallback natif sont décrits dans la spécification visuelle.

Public est partagé ; privé/MJ reste local au MJ pour les overlays Stats et Conditions. La visibilité des panneaux n'est pas identique à celle de la carte. Lorsqu'un token est invisible, la chaîne doit supprimer ses affichages et les reconstruire à la réactivation. Les conditions ne créent jamais un dock ; l'occupation du dock/nom peut uniquement déplacer leurs badges indépendants.

Depuis 0.4.23 : publication Stats limitée aux éditions utilisateur, comparaison canonique du payload de salle hors timestamp d'enveloppe, écriture séquentielle. Les observateurs de dock/badges utilisent debounce 250 ms, espacement 200 ms entre sources en attente et mutations badges par lots. Les signatures évitent les mises à jour sans effet. Ne pas restaurer l'ancien double auto-sync. Les délais ne constituent pas une limite réseau officielle.

## Ressources de production et documentation spécialisée

- [Spécification visuelle du Stat Dock](STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md) : dimensions, style, audiences, contraintes du renderer.
- [Catalogue maître Conditions](CONDITIONS_MASTER_CATALOG_V1.md) : 46 IDs, textes et production des médaillons.
- [Runtime Conditions](CONDITIONS_RUNTIME_SYNC.md) et [dérivations](CONDITION_DERIVATIONS.md) : comportement et limites.
- [Audio](STAT_AUDIO_FEEDBACK_V1.md) et [prompts d'icônes](Prompt/README.md) : ressources originales, registre et conventions de génération.

Les quatre familles d'icônes ont un rôle de classement uniquement. Le registre statTrackerIcons.ts déclare labels et accents ; il charge les PNG réellement livrés. Inventaire actuel : 62 PNG, 63 WAV/MP3, 63 prompts historiques (rubis non livré). Le background précharge les Conditions puis les Trackers avec concurrence limitée. Les scripts de build produisent les variantes couleur/gris/saturation, les cadres, jauges, tracés de polices et copies audio, sans remplacer les fichiers d'origine.

## Validation

Voir [recette commune](../VALIDATION.md). Les tests du dépôt couvrent les calculs, normalisations, permissions, signatures et réconciliations ; les tests réels de copies, masquage, modifications joueur, dock privé, audio et réseau restent distincts.

## Presets D&D 2014

Le champ dndPresets conserve une famille de modèles indépendante. Inspiration, concentration, dés de vie et réussites/échecs contre la mort sont des trackers manuels. Les emplacements de sorts sont facultatifs, avec maximums à renseigner. Aucun changement de système ne supprime les trackers existants. Voir [D&D](../features/DND5E_2014.md).

## 0.4.41 — Notes privées locales

Notes des tokens liés migrées dans IndexedDB, référence opaque conservée sur le token, édition indépendante, conservation des copies lors de duplication, export/import Stats et global, contrôle des conflits. Les notes historiques des tokens non liés et conditions restent inchangées. Tester migration, modification, duplication, retrait/réajout, restauration, absence de stockage dans un autre navigateur et comportement joueur. Le stockage local est propre au navigateur ; conserver des exports externes. Pas de purge automatique des références historiques.

## 0.4.42 — Valeurs vitales et synchronisation

Service de calcul Stats pur, projection Initiative distincte, réutilisation d'un instantané de scène par mutation et durées de conditions mises à jour par lots de 40 maximum sur les drafts. Règles PF2e/D&D, profils et stockage inchangés. Tester les tours, groupe, fin de combat, retrait de suivi, 0 PV D&D, durées et implications, concurrence joueur/MJ, changement de scène et le quota de requêtes. Les métadonnées numériques ne sont pas encore privées.

## 0.4.43 — Textes privés des conditions

Migration des champs historiques note/source des conditions canoniques liées dans IndexedDB, référence opaque par condition et lecture MJ dans le menu contextuel. Les exports utilisent la bibliothèque privée existante et les imports valident les références. Valeurs, durées, identités des conditions et règles inchangées. Vérifier les anciennes conditions, la duplication, le changement de navigateur et les imports ; les valeurs numériques et conditions MJ complètes restent à migrer.

## 0.4.44 — Optimisation overlays

Regroupement des lectures SDK par collection physique et projection unique des trackers. Les durées sans effet visuel ne déclenchent plus de reconstruction des badges. Profils masqués : aucune nouvelle publication de graphismes publics ; retrait des anciens graphismes lors de la synchronisation. Tester le masquage/démasquage, token natif invisible, suppression de profil, changement de rôle/scène, passage public/privé, mouvement, durée et valeur des conditions. Les statistiques brutes restent dans leur stockage actuel, les anciennes données reçues ne sont pas effacées. Les chiffres de réduction des requêtes sont issus du code, pas de mesures en partie.
