# PROJECT_CONTEXT — contexte opérationnel

**Tactical GM Suite** · dépôt `thp21000/Tactical-GM-Suite` · branche main.
État fonctionnel 0.4.49 ; documentation 0.4.49 — 6 décembre 2026.

Extension Owlbear Rodeo modulaire destinée au MJ et aux joueurs autorisés. React, TypeScript, Vite, SDK Owlbear, GitHub Pages. Le MJ conserve la maîtrise des règles.

- Manifest : https://thp21000.github.io/Tactical-GM-Suite/manifest.json
- Application : https://thp21000.github.io/Tactical-GM-Suite/
- Guide utilisateur : [README](README.md)
- Contrats techniques : [Architecture](docs/ARCHITECTURE.md), [Stats](docs/stats/README.md), [Initiative et Range](docs/features/INITIATIVE_AND_RANGE.md), [Calendrier](docs/features/CALENDAR.md), [Tables de butin](docs/features/LOOT_TABLES.md)
- Recette : [VALIDATION](docs/VALIDATION.md)
- Historique : [5 décembre](docs/journal/2026-12-05.md), [6 décembre](docs/journal/2026-12-06.md), historique Git.

## Règles de travail

1. Modifier directement main selon les demandes du propriétaire ; vérifier HEAD avant mutation, ne pas forcer une réécriture.
2. Chaque modification main, même documentaire ou corrective, incrémente de 1 le dernier segment du manifest. Les segments mineur/correctif vont de 00 à 99 ; 0.3.99 → 0.4.00, 0.99.99 → 1.0.00 (conserver le format actuel). La source de version est public/manifest.json.
3. Garder App léger, logique métier par feature, Core transversal, Shared réellement générique. Préserver les IDs et formats de métadonnées ; normaliser et migrer sans destruction.
4. Toute nouvelle chaîne ou modification visible doit avoir une variante FR/EN ; langue locale et système de salle partagé sont indépendants.
5. Mettre à jour README et le document spécialisé si une fonctionnalité change. Journaliser les décisions et les correctifs, sans empiler des sections historiques dans le guide courant.
6. Vérifier tests, TypeScript, build et déploiement ; distinguer CI et recette réelle. Signaler les limites et choix non explicitement demandés.

## Décisions stables

- Modules actifs : Dashboard/Paramètres, Stats/Conditions, Initiative, Distance/Déplacement/Portée. Calendrier et Tables de butin actifs (ports des addons autonomes).
- Assignation joueur Core par ID sur le token, indépendante du suivi. Permissions par tracker, audiences et affichage sur token distincts.
- Stats : cinq types visuels libres. L'icône et le nom ne déterminent jamais le rôle métier. Les rôles PV/CA/PVT sont explicites, uniques et compatibles avec le type. Presets sans écrasement rétroactif.
- Profils embarqués persistants au retrait/réajout et à la copie native des métadonnées. Distinguer identité logique et sourceItemId. Le profil propre de l'item prime sur les instantanés de salle.
- Conditions : 46 IDs canoniques (15 D&D 2014, 42 PF2e Remaster, 11 communs), dépendances directes seulement, overlay séparé. Aucun moteur de repos ni d'automatisation générale des malus.
- Initiative : score individuel ou commun au groupe ; types lus de Stats ; participants à zéro PV explicite marqués vaincus en PF2e ; en D&D un PJ conserve ses tours et le MJ dispose d'une politique de défaite ; fin du combat conserve les survivants. Désactivation masque le token et ses overlays, restaure sa visibilité préalable. Présentation du tour sur les clients sans révéler un token explicitement caché.
- Range : Initiative est l'unique source de participants. Focus du tour dans les trois onglets. Ruban fixe, distances/flèches vers participants visibles, mouvement à trois rayons et six facteurs en PF2e ; en D&D deux zones de déplacement, portée normale/longue et diagonales de grille carrée. Profils et bibliothèques distincts. Pas de calcul de chemin, d'obstacle ni de brouillard dynamique. Les états de tour sont temporaires et associés au token ; les valeurs permanentes restent intactes.
- Joueur lié : modifications Stats permises par canPlayerEdit, commandes Range et raccourcis de son participant ; bibliothèque/équipement et administration MJ. Affichages Range des PJ visibles publics, sources non-PJ MJ/joueur assigné. Dock et Conditions privés/MJ encore locaux au MJ.
- Visibilité UI et données sensibles ne sont pas synonymes : les métadonnées ne sont pas confidentielles. Les permissions Owlbear natives restent applicables.
- Rendu : pas de Label global ni de SVG data URL dynamique ; conserver le renderer consolidé et la séparation dock/badges. Les anciens renderers ne sont pas à supprimer sans recette.
- Son : 62 PNG / 63 sons, lié à l'icône ; deux autorisations d'émission, lecture locale puis broadcast sans écho.
- Stabilité réseau : pas de publication Stats sur hydratation, pas de second auto-renderer Stats. Comparaison de contenu, opérations par lots, coalescence, files. Ne jamais réintroduire un effet d'écriture sur chaque notification SDK.

## Points ouverts prioritaires

La CI du correctif 0.4.23 est verte ([run](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47585838861)). Elle ne confirme pas la résolution définitive du 4003 côté MJ. Priorité : recette multijoueur prolongée, modifications simultanées, permissions natives, overlays résiduels au masquage/réactivation, rubans/cercles, annonces de tour, partage joueur et Cast. Vérifier le comportement des copies et le nettoyage de la dernière instance, les rendus privés propriétaire, les polices et les traductions historiques. Ne pas ajouter de nouvelles automatisations de règles sans demande.

Les anciennes spécifications fusionnées au checkpoint documentaire restent dans le [commit source 0.4.23](https://github.com/thp21000/Tactical-GM-Suite/tree/fb624d73cb46c169735778c4abb8957bac81dc57). Ce document remplace l'accumulation historique dans le contexte ; le journal et Git conservent les étapes.

- i18n : un JSON par langue dans `src/i18n/locales/`, français référence ; vérifier les clés et paramètres avec la CI. Ne pas ajouter de libellés d'interface en dur.

- Calendrier : moteur et interfaces sous `src/features/calendar/vendor/`, intégration native lazy-loaded, préférences de langue globales, stockage privé local par salle et snapshot public via le seul background. Voir `docs/features/CALENDAR.md`.

- Tables de butin : port local sous `src/features/loot/vendor/`, langue et système uniquement via les préférences globales, bibliothèques et état UI séparés par système, import JSON compatible sans conversion inter-systèmes, partage éphémère via background et fenêtre de gain interne. Mode générique non pris en charge. Voir `docs/features/LOOT_TABLES.md`.

- Dimensions de l’action : 560 px de large par défaut (720 px de hauteur maximum) ; route Loot 1150 px de large (950 px de hauteur maximum). `core/obr/popoverSize.ts` centralise les tailles et sérialise les demandes SDK. La hauteur de l’action suit la mesure intrinsèque du contenu, de la barre latérale et du pied de page avec ResizeObserver. Les redimensionnements sont temporisés et les dimensions inchangées ne sont pas renvoyées au SDK. Les grilles Loot larges restent défilables.

- Sauvegardes : format JSON versionné `tactical-gm-suite.backup`, scopes stats/range/initiative/all. Données locales, salle et scène active uniquement ; import MJ avec confirmation, contrôle salle/système/identifiants de scène, hors combat, téléchargement de la sauvegarde préalable. Voir `docs/features/BACKUP.md`.

- Initiative et Distances : import/export dans le pied de page, bouton icône accessible au MJ, dialogue natif défilable. Les cartes d’initiative utilisent un contour continu sur les quatre côtés (accent de tour actif intérieur).

## Consolidation technique

Voir [le plan de développement validé](docs/TECHNICAL_ROADMAP.md). La version 0.4.49 introduit le premier socle de quota, diagnostic et copies locales IndexedDB. Aucun déplacement destructif des données existantes.

Sauvegardes automatiques locales : intervalle minimal 15 minutes, uniquement si les données ont changé, copies pré-import protégées en cas d'interruption. Voir [Sauvegardes](docs/features/BACKUP.md).

Calendrier public v2 : index compact dans la room et instantané détaillé en cache local, transmis à la demande via Broadcast compressé. Voir [Calendrier](docs/features/CALENDAR.md).

Modèles Stats : bibliothèque PF2e/D&D locale IndexedDB par salle, migration de l’ancien état partagé après écriture locale validée, export/import Stats et global compatibles. Les profils de tokens et conditions restent inchangés.

Stats : contrôle des mutations au service, identité SDK stable, filtrage des conditions et notes dans les vues joueur, sons non publics locaux. Les métadonnées des profils restent partagées : ce durcissement applicatif ne constitue pas encore une confidentialité des données brutes.

Notes des tokens liés : stockage privé IndexedDB par salle, référence opaque sur le token, migration des notes héritées dans les scènes ouvertes. Les exports Stats et globaux transportent les notes locales. Les autres données des profils restent partagées.

Stats/Initiative : calcul centralisé des valeurs vitales, instantané de scène unique par mutation Initiative et réconciliation des durées de conditions par lots. Format des profils et règles de combat inchangés.

Les champs historiques note/source des conditions liées sont migrés dans la bibliothèque de notes privées IndexedDB. Une référence opaque est conservée sur la condition. Les valeurs, durées et identités des conditions restent partagées.

Rendu Stats/Conditions : lectures mutualisées par collection physique, calcul des audiences en une passe, changements de durée sans effet visuel ignorés, profils masqués rendus uniquement localement au MJ. Aucun changement de format de stockage.

Portée : catalogues PF2e et D&D locaux dans IndexedDB, isolés par salle, avec migration sauvegardée et exports Distances/globaux. Les équipements déjà associés aux tokens restent partagés et utilisables par les joueurs.

Distances : cache géométrique par token en mémoire, invalidation scène/grille/rôle, requêtes de bounds par lots de huit maximum ; pas de stockage supplémentaire. Les calculs inutilisés des cartes de portée et de distance sont évités.

Loot Tables : bibliothèques IndexedDB par système, migration des clés localStorage de la suite, écritures transactionnelles et contrôle de révision. Préférences UI légères inchangées. Exports JSON existants et globaux compatibles.

Loot Tables : protocole Broadcast v2, prix conservés uniquement chez le MJ émetteur, contrôle de connexion/rôle, schéma et taille, anti-rejeu et limitation des ouvertures de modales, liens HTTP(S) et protection des exports CSV.
