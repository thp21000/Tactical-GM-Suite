# Recette et validation

Documentation de référence — version 0.4.73, 6 décembre 2026. Cette liste décrit les scénarios à vérifier, pas des résultats acquis. La CI 0.4.71 est verte : [run 47689395018](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47689395018).

## Validation automatisée

Node 22, Python et fonttools 4.55.3. Exécuter `npm ci`, `npm run test:stats`, `npm run test:calendar`, `npm run test:loot`, `npm run test:backup`, `npm run test:storage` (inclut audit:code et audit:css), `npm run test:checkpoint`, `npm run typecheck`, `npm run build`. Le workflow Pages réalise les tests, le typecheck, le build et le déploiement. Vérifier que le Dashboard expose version et SHA correspondant au déploiement. Ne pas confondre tests de modèle, rendu SDK réel et validation réseau.

## Recette réelle

Utiliser une salle de test, une scène métrique et une en pieds, un MJ et au moins deux clients joueurs distincts ; Cast si disponible. Préparer un PJ lié à chaque joueur, un PNJ, un ennemi et un groupe désactivé. Noter version, navigateur, rôle, scène, scénario, résultat attendu/réel. Aucun test destructif sur la salle de campagne principale.

| Domaine | Scénario | Résultat attendu à vérifier |
|---|---|---|
| Dashboard | Changer langue/système, route, onglet, recherche, scroll ; recharger | Langue et UI locales restaurées, système de salle partagé conservé |
| Core | Lier/délier, joueur hors ligne, homonymes, copie | ID prioritaire ; assignation vide persistante ; permissions correctes |
| Stats | Cinq types, valeurs négatives, max, drag/calcul, ordre, titre | Rendu et normalisation corrects, ordre repris dans menu/dock |
| Presets | Ajouter/modifier/réinitialiser modèle puis appliquer sur token | Aucun écrasement rétroactif des valeurs existantes |
| Stats joueur | Modifier PV/PVT/compteur/toggle depuis panneau et clic droit | Valeurs répercutées MJ, token et Initiative ; trackers interdits non modifiables |
| Concurrence | Deux clients modifient rapidement le même token | Pas d'écrasement silencieux ni retour à une ancienne valeur ; consigner les écarts |
| Dock | Zoom, 0,5/1/2/3 cases, token aplati, noms longs, accents et polices | Alignement, lisibilité, absence de scintillement et objets résiduels |
| Dock | Plus de six trackers par audience, nom haut/bas, fond et titre | Overflow et occupation corrects ; aucun texte disparu |
| Audiences | Public/private/gm, permission d'édition distincte | Projection UI cohérente ; distinguer privé local MJ et rendu propriétaire non acquis |
| Conditions | Token suivi/non suivi, plusieurs badges et valeurs, dérivations | Indépendance des trackers ; badge sans niveau imprimé ; sources multiples correctes |
| Conditions | Rounds, Rencontre, Repos ; changement de tour/round, fin | Expiration attendue ; repos manuel |
| Conditions | Activer autorisation joueur, modifier depuis client joueur | Profil et badges synchronisés ; respecter les droits natifs |
| Conditions | 1/2/4/8/12/>12 badges, haut/bas et nom/dock opposés | Placement sans chevauchement excessif ; aucune création de dock par Conditions |
| Initiative | Score inline, groupes, ajout/retrait, désactivation et réactivation | Ordre cohérent ; un score par groupe ; état et visibilité d'origine restaurés |
| Initiative | PV explicites à 0, soins, fin de combat, rôle ambigu | Vaincu ignoré, soins restaurent ; fin retire les vaincus seuls ; ambiguïté non inférée |
| Initiative | Changement de tour, retour, round, membre de groupe, refresh | Annonce et caméra sur tous les clients autorisés ; zoom conservé ; pas de replay au refresh |
| Masquage | Désactiver solo/groupe avec dock et badges | Plus aucun affichage résiduel ; restauration correcte, y compris token auparavant masqué |
| Distance | Stats seul puis Initiative ; participants masqués ; ruban via ses deux modes | Seuls participants concernés, ruban mesuré et actualisé, point fixe conservé |
| Distance | Flèches simultanées, mouvements, unités et grille inconnue | Dédoublonnage, unités cohérentes, aucun affichage joueur d'un participant masqué |
| Déplacement | 7,5 m/action, terrain ×1/2/3, différents tokens | Trois rayons corrects ; indépendance des profils et suivi du token |
| Portée | CRUD catégorie/objet ; équiper, modifier preset, retirer | Instantanés équipés préservés ; Poing permanent |
| Portée | Contact et limites des six facteurs, au-delà, échelle absente | 0/-2/-4/-6/-8/-10, hors portée ou indéterminé selon cas |
| Tour tactique | Raccourcis MJ/joueur lié, changer objet, changer tour | Focus, résultats sous participant, surcharges temporaires nettoyées |
| Partage | PJ/ennemi/PNJ liés/non liés, deux clients et Cast | Overlays PJ visibles aux joueurs ; non-PJ limités ; pas de fuite par masquage explicite |
| Persistance | Retrait/réajout Stats et Initiative, copie, changement de scène | Données permanentes préservées, états temporaires non transférés, absence d'orphelins |
| Audio | Préécoute, modification, mute catégorie/individuel, refresh, Cast | Son autorisé une fois, même variante, aucun son de sync, autoplay à vérifier |
| Maintenance | Réinitialiser préférences locales, puis Stats dans salle jetable | Effets distincts et confirmations, aucun reset accidentel |

## Stabilité temps réel — priorité 4003

La consolidation supprime plusieurs écritures inutiles ; la cause exacte et la limite serveur du 4003 ne sont pas mesurées. Faire une session prolongée représentative avec déplacements, modifications rapides Stats/Conditions, groupes, changements de tour, overlays activés et panneau fermé/ouvert. Observer également une période sans action. Noter toute répétition de requêtes/écritures, erreurs console et déconnexion avec version, heure et action. Comparer, si nécessaire, une salle isolée avec extension désactivée. Ne pas attribuer automatiquement un incident serveur à l'extension. Ne pas générer une charge agressive pour provoquer artificiellement une limitation.

Les limites actuelles restent listées dans le [README](../README.md#dépannage-et-limites) et le [contexte](../PROJECT_CONTEXT.md).

### Recette supplémentaire D&D 2014

- Deux clients, changement du système par MJ hors combat ; vérifier synchronisation et refus en combat.
- Comparer PF2e et D&D sur le même token : profils et bibliothèques distincts ; presets non écrasés.
- PJ à 0 PV, ennemi maintenu à 0 PV, mort déclarée, soins ; égalité d'initiative et groupes.
- Grille carrée 5 ft : diagonale, token de grande taille, déplacement 30/60 ft et terrain difficile 15/30 ft ; comparer les affichages sur les clients.
- Arc long 150/600 ft : limites inclusives, désavantage, hors portée ; mêlée et sort à portée unique.
- Ajouter les emplacements de sorts facultatifs ; vérifier les sauvegardes contre la mort et absence de conversion destructive.

## Recette Calendrier

- Activer/désactiver Calendrier dans Modules, rouvrir la suite, vérifier route et préférence.
- Importer un export complet Calendar-OBR, comparer date, événements, notes, biomes, saisons, lunes et profils de météo ; réexporter et tester dans une sauvegarde indépendante.
- Vérifier les vues Aujourd'hui/Mois/Événements/Paramètres/Joueur, FR/EN, panneau étroit, thèmes et fenêtres.
- Deux clients MJ/joueur : avancer le temps, vérifier publication et exclusions des événements/notes privés, réception des notifications avec panneau fermé, réouverture et changement de rôle.
- Tester changement de scène, profils actifs et inactifs, retour automatique, démarrage sans calendrier et coexistence avec Calendar-OBR. Surveiller les écritures réseau.
- Tests automatisés : `npm run test:calendar` (date, JSON, snapshot public et simulation météo) et `npm run test:stats` (navigation et parité des dictionnaires). La recette réelle Owlbear reste nécessaire.

## Tables de butin

- Vérifier navigation et activation, migration des préférences, PF2e et D&D 5e, retour vers la bibliothèque précédente sans perte, mode générique, FR/EN, import/export JSON et CSV, refus des JSON d’un autre système, création/édition et filtres de tirage.
- Valider un gain dans une salle MJ + joueur, panneau fermé, vérifier une seule fenêtre par client, les valeurs visibles uniquement côté MJ dans l’interface, module désactivé et coexistence avec l’addon autonome. Vérifier le passage automatique à 1150 × 950 px sur Loot, le retour à 560 × 720 px ailleurs, les changements rapides de route, la barre latérale et les colonnes de droite accessibles par défilement horizontal même sur un petit écran. Tester les changements de langue et de système depuis les réglages globaux.

## Sauvegardes JSON

- Vérifier export de chaque module et global, FR/EN, accès MJ uniquement, confirmation/annulation, contrôle d’un JSON malformé, mauvais module, salle/système/scène incorrects et combat actif. Vérifier la sauvegarde préalable et le rechargement ; comparer profils, conditions, affectations, initiative, portée, préférences, calendrier et bibliothèques de butin avant/après. Vérifier que les métadonnées des autres extensions restent inchangées. Tester la navigation française et anglaise, le repli calendrier après réouverture et les cartes Initiative groupées à faible largeur.

## Hauteur automatique et interface

- Ouvrir chaque module dans la fenêtre principale, vérifier la hauteur au chargement, après ajout/suppression, ouverture/fermeture de sections, changement de langue, navigation rapide et changement de largeur Loot ↔ autres. Vérifier que les listes longues défilent, le menu reste accessible et les boutons de sauvegarde restent en bas à droite dans Initiative/Distances (MJ seulement).
- Vérifier les contours gauches des cartes groupées et individuelles, avant et pendant le tour actif. Ouvrir les dialogues import/export sur une page courte et longue, importer un fichier valide et annuler une confirmation. Vérifier le retour du focus au bouton et les fenêtres indépendantes inchangées.

## Stockage, migrations et récupération

- Mesurer la room dans Maintenance, vérifier UTF-8, autres extensions, cible 4 kB et limite partagée. Comparer les profils Stats avant/après compactage ; les profils non vérifiés, groupes, notes, conditions et valeurs restent intacts. Comparer les participants Initiative, visibilité, scores, groupes, tour et contrôles temporaires avant/après.
- Vérifier IndexedDB indisponible/plein, migration héritée, écritures concurrentes, changement de navigateur, conservation des copies locales et export/import. Tester les presets Stats/portée par système et salle, notes privées et textes de conditions avec références absentes, bibliothèque Loot complète et rollback manuel. Ne pas tester sur la campagne principale.
- Historique : intervalle minimal 15 minutes si données utiles modifiées, rétention, checkpoints manuels et protection pending/failed. Tester changement de scène/rôle pendant la collecte et restauration, copie préalable intacte, aucun nouveau write dans la mauvaise salle. Les appels déjà envoyés ne sont pas annulables ; vérifier l'état et restaurer manuellement.
- Calendrier : index compact, demande de snapshot au MJ panneau fermé, arrivée tardive, cache expiré, absence du MJ, fragments invalides, confidentialité du projet, notification hors salle ou trop ancienne, anti-rejeu, lien sûr. Aucun replay durable de notifications.
- Loot : pagination (12/40), recherche/tri sur totalité, brouillon multipages, dernier item supprimé, ajout/duplication/collage, import CSV/JSON, gains sans prix, connexion et rôle GM, limite du message, erreurs visibles. Tester les commandes hors grille et l'accès à la dernière colonne.
- Cycle de vie : désactiver/réactiver les modules sans duplication des abonnements ni perte des synchronisations partagées ; vérifier les menus et le nettoyage des overlays locaux. Audio : sons publics uniquement diffusés, préécoute locale, arrêt des réceptions quand Stats est désactivé, aucune répétition à l'hydratation.
- Design : thème clair/sombre, focus clavier, textes FR/EN longs, onglets et modales imbriquées, Échap, annulation non destructive, hauteurs 180–720/950 px, réduction automatique après fermeture, scroll indépendant et pied de page accessible. Aucun rendu visuel n'est prouvé par les tests de source.

Tester le choix de type initial, l'annulation, le réajout d'un profil conservé, le remplacement et la suppression de tous les trackers (annulation/confirmation, conditions conservées, dock et Initiative actualisés, deux copies du token). Masquer un participant actif sur la carte, vérifier le tour suivant et les autres membres du groupe ; réactiver explicitement et vérifier la visibilité. Tester aussi le retrait d'un participant masqué, les profils non liés et PF2e/D&D.

## Mode Boss

Voir [guide et recette Boss](features/BOSS.md). Tester l'inscription initiale et existante, révélation au lancement du combat, conservation des participants masqués ordinaires, expiration 10–15 secondes, barre persistante et retrait à la fin, changement de PV, image inaccessible, réouverture client et changement de scène, interactions avec annonces de tour, modales et Cast.

## Recette Environnement — 0.6.10
Voir [la matrice Tempest et le protocole de recette multiclient](features/ENVIRONMENT_PARITY.md). Exécuter également `npm run test:environment`. Le diagnostic dans Environnement > Paramètres est un relevé ponctuel local et non un benchmark GPU ou réseau. Les cases de recette restent non exécutées tant que les résultats réels ne sont pas consignés.
