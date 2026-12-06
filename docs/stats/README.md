# Stats et Conditions — référence consolidée

Documentation de référence — version 0.4.73, 6 décembre 2026.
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

La vue MJ Tokens/Presets/Réglages reste compacte ; recherche insensible aux accents, ordre persistant des trackers, titre/nom/son configurables. Les bar/counter/icon occupent la pleine largeur et readonly/toggle jusqu'à trois par ligne. Les boutons de réorganisation et les actions structurelles sont MJ. L'application d'un preset remplace tous les trackers et réinitialise leurs valeurs après confirmation.

## Persistance et édition

statTokenSceneLinks.ts normalise et lit stats-token-link ; statEmbeddedProfileActions.ts écrit le profil. Le type, les trackers, les conditions, le nom, les références aux notes privées, le groupe, les timestamps, l'état de suivi et le miroir historique d'assignation y sont conservés. Le profil embarqué propre est prioritaire. L'assignation Core prime, même vide. Retirer du suivi n'efface pas les conditions ou la configuration. Les copies natives reprennent les métadonnées ; sourceItemId distingue les instances, y compris si un ID logique est partagé.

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
| background/setupStatBackground.ts | Menus permanents, audio, observateurs |
| services/statTokenOverlayObrSync.ts → statDockSync.ts | Entrée de rendu du dock |
| services/statDockLayout.ts, statDockRender.ts, statDockTextMeasure.ts, statDockReconcile.ts | Géométrie, rendu, cache de mesure, diff |
| services/statDockAutoSync.ts | Observateur permanent unique de reconstruction automatique Stats |
| services/statConditionCatalog.ts, statConditionStorage.ts, statConditionContextActions.ts, statConditionDerivations.ts | Catalogue, normalisation, interactions et dérivations |
| services/statConditionInitiativeSync.ts | Durées liées aux rencontres et rounds |
| services/statConditionBadgeLayout.ts, statDockOccupancy.ts, statConditionOverlayObrSync.ts, statConditionOverlayAutoSync.ts | Placement et rendu des badges, observateur indépendant |
| services/statTrackerIcons.ts, statConditionAssets.ts | Registre des icônes et miniatures UI |
| services/statTrackerSoundCatalog.json, statTrackerSounds.ts, statTrackerSoundPolicy.ts, statTrackerSoundBroadcast.ts | Registre et émission/réception audio |

Les anciens renderers statTokenOverlayObrSyncV12–V23 et le hook useStatTokenOverlayAutoSync ont été retirés ; Git conserve leur historique. Le background est désormais le seul observateur automatique du dock. Les vues de modification écrivent le profil, sans relancer une deuxième reconstruction systématique.

## Contrats de rendu et synchronisation

Les objets du dock sont créés dans leur état final sur ATTACHMENT, sans Label global, SVG data URL dynamique ni mutation de couche après création du Text. Ils sont attachés et verrouillés. La géométrie est proportionnelle au token et au DPI, avec six trackers maximum par payload d'audience et overflow +N. Les IDs physiques de 57 caractères restent sous la limite SDK de 128 ; l'identité logique complète est en métadonnées. Le diff évite de réécrire les éléments inchangés. La mesure Canvas, le cache borné et le fallback natif sont décrits dans la spécification visuelle.

Public est partagé ; privé/MJ reste local au MJ pour les overlays Stats et Conditions. La visibilité des panneaux n'est pas identique à celle de la carte. Lorsqu'un token est invisible, la chaîne doit supprimer ses affichages et les reconstruire à la réactivation. Les conditions ne créent jamais un dock ; l'occupation du dock/nom peut uniquement déplacer leurs badges indépendants.

Publication Stats limitée aux éditions utilisateur, comparaison canonique du payload de salle hors timestamp d'enveloppe, écriture séquentielle. Les observateurs de dock/badges utilisent debounce 250 ms, espacement 200 ms entre sources en attente et mutations badges par lots. Les signatures évitent les mises à jour sans effet. Ne pas restaurer l'ancien double auto-sync. Les délais ne constituent pas une limite réseau officielle.

## Ressources et documentation spécialisée

- [Spécification visuelle du Stat Dock](STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md) : dimensions, style, audiences, contraintes du renderer.
- [Catalogue maître Conditions](CONDITIONS_MASTER_CATALOG_V1.md) : 46 IDs et modèles de valeur.
- [Runtime Conditions](CONDITIONS_RUNTIME_SYNC.md) et [dérivations](CONDITION_DERIVATIONS.md) : comportement et limites.
- [Audio](STAT_AUDIO_FEEDBACK_V1.md) : ressources originales, registre et règles runtime.

Les quatre familles d'icônes ont un rôle de classement uniquement. Le registre statTrackerIcons.ts déclare labels et accents ; il charge les PNG réellement livrés. Inventaire actuel : 62 PNG de trackers, 46 PNG de conditions, 63 fichiers WAV/MP3. Les miniatures UI de 256 px sont chargées à la demande ; pas de préchargement massif. Les scripts de build produisent les variantes couleur/gris/saturation, les cadres, jauges, tracés de polices et copies audio, sans remplacer les fichiers d'origine.

## Validation

Voir [recette commune](../VALIDATION.md). Les tests du dépôt couvrent les calculs, normalisations, permissions, signatures et réconciliations ; les tests réels de copies, masquage, modifications joueur, dock privé, audio et réseau restent distincts.

## Presets D&D 2014

Le champ dndPresets conserve une famille de modèles indépendante. Inspiration, concentration, dés de vie et réussites/échecs contre la mort sont des trackers manuels. Les emplacements de sorts sont facultatifs, avec maximums à renseigner. Aucun changement de système ne supprime les trackers existants. Voir [D&D](../features/DND5E_2014.md).

## Stockage local et compactage

Les presets PF2e/D&D sont stockés dans IndexedDB par salle ; la migration des anciens presets partagés ne retire la copie de salle qu'après écriture locale vérifiée. Les notes des tokens liés et les textes note/source des conditions liées sont dans IndexedDB, avec référence opaque et export/import de la bibliothèque privée. Les autres données des profils ne deviennent pas secrètes par masquage.

Les profils synchronisés sur les objets sont l'autorité. statRoomCompaction et son service background ne retirent une copie de salle que si le profil embarqué du même objet et ID est au moins aussi récent et de contenu équivalent. Les groupes, profils manuels, copies divergentes ou hors scène sont conservés. Les réglages partagés omettent les valeurs par défaut ; le lecteur les reconstitue. Le service utilise les événements mutualisés et des gardes de portée avant publication. Voir [sauvegardes](../features/BACKUP.md).

## Synchronisation des valeurs et conditions

Les PV/CA/PVT utilisent les rôles explicites et le modèle statVitals. Les durées de conditions liées à l'initiative sont modifiées par lots de 40 maximum sur les drafts courants, sans réécriture des autres valeurs ; resynchronisation au retour de scène et au passage au rôle MJ. Les badges et docks mutualisent les lectures par collection, utilisent des signatures visuelles, ignorent les changements sans effet de rendu et limitent les graphismes publics sur tokens masqués. Les valeurs numériques brutes restent partagées.

## Gestion des trackers par token

Lors de la première création de Stats (y compris depuis un hôte de conditions), Token Tools demande le type avant d'appliquer le preset du système actif. Réajout d'un profil existant : restauration sans réinitialisation. Suppression de tous les trackers ou remplacement complet par le preset après confirmation. Les mutations liées ciblent le profil de l'objet physique, à partir du draft courant, sans modifier conditions, groupe, notes, nom ni suivi ; le background reconstruit le dock. Les anciennes vues de diagnostic avancé sont supprimées. Les réglages de maintenance restent disponibles.
