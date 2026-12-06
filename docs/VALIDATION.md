# Recette et validation

Documentation 0.4.25. Cette liste décrit les scénarios à vérifier, pas des résultats acquis. La CI de 0.4.23 (correctif trafic) est verte : [run 47585838861](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47585838861).

## Validation automatisée

Node 22, Python et fonttools 4.55.3. Exécuter npm ci, npm run test:stats, npm run typecheck, npm run build. Le workflow Pages réalise les tests, le typecheck, le build et le déploiement. Vérifier que le Dashboard expose version et SHA correspondant au déploiement. Ne pas confondre tests de modèle, rendu SDK réel et validation réseau.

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

La 0.4.23 supprime plusieurs écritures inutiles ; la cause exacte et la limite serveur du 4003 ne sont pas mesurées. Faire une session prolongée représentative avec déplacements, modifications rapides Stats/Conditions, groupes, changements de tour, overlays activés et panneau fermé/ouvert. Observer également une période sans action. Noter toute répétition de requêtes/écritures, erreurs console et déconnexion avec version, heure et action. Comparer, si nécessaire, une salle isolée avec extension désactivée. Ne pas attribuer automatiquement un incident serveur à l'extension. Ne pas générer une charge agressive pour provoquer artificiellement une limitation.

Les limites actuelles restent listées dans le [README](../README.md#dépannage-et-limites) et le [contexte](../PROJECT_CONTEXT.md).

### Recette supplémentaire D&D 2014

- Deux clients, changement du système par MJ hors combat ; vérifier synchronisation et refus en combat.
- Comparer PF2e et D&D sur le même token : profils et bibliothèques distincts ; presets non écrasés.
- PJ à 0 PV, ennemi maintenu à 0 PV, mort déclarée, soins ; égalité d'initiative et groupes.
- Grille carrée 5 ft : diagonale, token de grande taille, déplacement 30/60 ft et terrain difficile 15/30 ft ; comparer les affichages sur les clients.
- Arc long 150/600 ft : limites inclusives, désavantage, hors portée ; mêlée et sort à portée unique.
- Ajouter les emplacements de sorts facultatifs ; vérifier les sauvegardes contre la mort et absence de conversion destructive.

## Recette Calendrier 0.4.28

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

## Hauteur automatique et interface 0.4.33

- Ouvrir chaque module dans la fenêtre principale, vérifier la hauteur au chargement, après ajout/suppression, ouverture/fermeture de sections, changement de langue, navigation rapide et changement de largeur Loot ↔ autres. Vérifier que les listes longues défilent, le menu reste accessible et les boutons de sauvegarde restent en bas à droite dans Initiative/Distances (MJ seulement).
- Vérifier les contours gauches des cartes groupées et individuelles, avant et pendant le tour actif. Ouvrir les dialogues import/export sur une page courte et longue, importer un fichier valide et annuler une confirmation. Vérifier le retour du focus au bouton et les fenêtres indépendantes inchangées.

## Socle Local First 0.4.34

Voir les critères de recette dans [TECHNICAL_ROADMAP.md](TECHNICAL_ROADMAP.md). Tests unitaires de budget UTF-8 et diagnostic, test réel IndexedDB et SDK à effectuer dans Owlbear.

## 0.4.35 — Historique local et récupération

Sauvegardes automatiques MJ au maximum toutes les 15 min sur changement utile, rétention 12 récentes / 7 jours / 4 semaines (chevauchements et budget 50 Mio), interrupteur par salle dans Maintenance. Copies pré-import protégées si restauration interrompue ; télécharger et réimporter après vérification, puis marquer résolue. Aucun rollback automatique. Vérifier les changements de scène, rôle, copies v1, quota, interruption de restauration et absence d’écriture room par les sauvegardes automatiques. Les sauvegardes ne couvrent que les scènes ouvertes au moment de la capture.

## 0.4.36 — Synchronisation publique v2

Index de révision, date autorisée et empreinte dans la room. Ancien snapshot public remplacé par null lors de publication GM valide. Détails compressés à la demande, cache local par salle, fragments bornés, contrôle de la connexion GM, contrôle d’intégrité et révisions. Sans MJ ni cache courant, affichage limité et possibilité de réessayer. Tous les clients doivent recharger l’extension. Le calendrier privé et l’addon autonome restent inchangés. Tester les arrivées tardives, le MJ panneau fermé, les changements de date/visibilité, l’absence du MJ, le cache périmé, les descriptions longues, les erreurs réseau et le quota de room avant/après. Le changement d’onglet GM est local et ne sauvegarde plus le projet.

## 0.4.39 — Modèles Stats locaux

Bibliothèque IndexedDB par salle (PF2e et D&D), migration vérifiée depuis les anciennes métadonnées room et prise en compte dans sauvegardes Stats/globales. Tester conservation des modèles personnalisés, menu contextuel, changement de système, modification des PV, export/import ancien, sauvegarde automatique, stockage indisponible et changement de navigateur. Les profils des tokens ne sont pas modifiés. Les autres MJ doivent disposer d’un export de la bibliothèque.

## 0.4.40 — Contrôles Stats

Identité stable, validation des changements de joueurs au service, protection des conditions non visibles, notes masquées dans les vues joueur, sons privés locaux, vérification GM des assignations, patch de réglages sur lecture fraîche et indexation des items. Recette multijoueur : trackers éditables/non éditables, conditions globalement autorisées ou non, implications vers une condition secrète, token masqué, ancienne assignation par nom, sons publics et privés. Les données brutes des profils restent partagées ; pas de garantie de confidentialité complète ni de migration de ces profils.

## 0.4.41 — Notes privées locales

Notes des tokens liés migrées dans IndexedDB, référence opaque conservée sur le token, édition indépendante, conservation des copies lors de duplication, export/import Stats et global, contrôle des conflits. Les notes historiques des tokens non liés et conditions restent inchangées. Tester migration, modification, duplication, retrait/réajout, restauration, absence de stockage dans un autre navigateur et comportement joueur. Le stockage local est propre au navigateur ; conserver des exports externes. Pas de purge automatique des références historiques.

## 0.4.42 — Valeurs vitales et synchronisation

Service de calcul Stats pur, projection Initiative distincte, réutilisation d'un instantané de scène par mutation et durées de conditions mises à jour par lots de 40 maximum sur les drafts. Règles PF2e/D&D, profils et stockage inchangés. Tester les tours, groupe, fin de combat, retrait de suivi, 0 PV D&D, durées et implications, concurrence joueur/MJ, changement de scène et le quota de requêtes. Les métadonnées numériques ne sont pas encore privées.

## 0.4.43 — Textes privés des conditions

Migration des champs historiques note/source des conditions canoniques liées dans IndexedDB, référence opaque par condition et lecture MJ dans le menu contextuel. Les exports utilisent la bibliothèque privée existante et les imports valident les références. Valeurs, durées, identités des conditions et règles inchangées. Vérifier les anciennes conditions, la duplication, le changement de navigateur et les imports ; les valeurs numériques et conditions MJ complètes restent à migrer.

## 0.4.44 — Optimisation overlays

Regroupement des lectures SDK par collection physique et projection unique des trackers. Les durées sans effet visuel ne déclenchent plus de reconstruction des badges. Profils masqués : aucune nouvelle publication de graphismes publics ; retrait des anciens graphismes lors de la synchronisation. Tester le masquage/démasquage, token natif invisible, suppression de profil, changement de rôle/scène, passage public/privé, mouvement, durée et valeur des conditions. Les statistiques brutes restent dans leur stockage actuel, les anciennes données reçues ne sont pas effacées. Les chiffres de réduction des requêtes sont issus du code, pas de mesures en partie.

## 0.4.46 — Bibliothèques de portée locales

Catalogues PF2e/D&D dans IndexedDB par salle, migration GM après validation et copie locale, petit marqueur dans la room. Équipements déjà copiés sur les tokens inchangés. Les modifications du catalogue ne publient plus ses objets dans la room. Exports Distances/globaux et sauvegardes automatiques compatibles ; anciens fichiers convertis à l’import. Tester changement de navigateur, migration, conflit, équipement, quota et passage PF2e/D&D. Le catalogue est propre au navigateur ; conserver des exports externes et recharger les clients anciens.

## 0.4.47 — Cache géométrique

Cache de bounds en mémoire par contexte, invalidé sur changement de géométrie native, grille, scène ou rôle. Maximum 512 entrées et huit lectures simultanées par cache ; les résultats obsolètes et repli sans bounds ne sont pas mis en cache. Pas de nouvelle métadonnée ni changement de règles. Vérifier les flèches et cercles pendant déplacements rapides, rotation, redimensionnement, attache, changement de scène/grille/rôle, compte joueur et grande scène. Les gains réels restent à mesurer.

## 0.4.48 — Stockage Loot Tables

Bibliothèques PF2e/D&D par navigateur dans IndexedDB, validation avant migration, contrôle de révision et confirmation des écritures. Export global conserve les clés historiques ; import global restaure les documents locaux. Préférences UI légères restent en localStorage. Tester ancienne bibliothèque, quota, deux fenêtres, import/export, changement de rôle et de système, sauvegardes automatiques. Limite 25 Mio par document et 25 Mio par checkpoint global ; pas de synchronisation entre navigateurs. Broadcast et pagination non modifiés.

## 0.4.49 — Tirages et liens Loot

Broadcast v2 limité à 15 000 octets et 200 objets, vérification connexion/rôle du MJ, contrôle de forme, salle, fraîcheur et anti-rejeu. Les prix et monnaies ne sont plus transmis. Liens HTTP(S) seulement, neutralisation des formules CSV, erreur d'envoi visible. Recharger tous les clients ; tester deux comptes, Cast, reconnexion et gros tirage. La pagination n'est pas encore modifiée.
