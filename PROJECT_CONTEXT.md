# PROJECT_CONTEXT — contexte opérationnel

**Tactical GM Suite** · dépôt `thp21000/Tactical-GM-Suite` · branche main.
Documentation de référence — version 0.4.74, 6 décembre 2026.

Extension Owlbear Rodeo modulaire destinée au MJ et aux joueurs autorisés. React, TypeScript, Vite, SDK Owlbear, GitHub Pages. Le MJ conserve la maîtrise des règles.

- Manifest : https://thp21000.github.io/Tactical-GM-Suite/manifest.json
- Application : https://thp21000.github.io/Tactical-GM-Suite/
- Guide utilisateur : [README](README.md)
- Contrats techniques : [Architecture](docs/ARCHITECTURE.md), [Stats](docs/stats/README.md), [Initiative et Range](docs/features/INITIATIVE_AND_RANGE.md), [Calendrier](docs/features/CALENDAR.md), [Tables de butin](docs/features/LOOT_TABLES.md)
- Recette : [VALIDATION](docs/VALIDATION.md)
- Bilan : [consolidation](docs/TECHNICAL_ROADMAP.md). Historique : Git.

## Règles de travail

1. Modifier directement main selon les demandes du propriétaire ; vérifier HEAD avant mutation, ne pas forcer une réécriture.
2. Chaque modification main, même documentaire ou corrective, incrémente de 1 le dernier segment du manifest. Les segments mineur/correctif vont de 00 à 99 ; 0.3.99 → 0.4.00, 0.99.99 → 1.0.00 (conserver le format actuel). La source de version est public/manifest.json.
3. Garder App léger, logique métier par feature, Core transversal, Shared réellement générique. Préserver les IDs et formats de métadonnées ; normaliser et migrer sans destruction.
4. Toute nouvelle chaîne ou modification visible doit avoir une variante FR/EN ; langue locale et système de salle partagé sont indépendants.
5. Mettre à jour README et le document spécialisé si une fonctionnalité change. Conserver les décisions durables dans les références actives et les détails historiques dans les commits Git.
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
- Rendu : pas de Label global ni de SVG data URL dynamique ; conserver le renderer consolidé et la séparation dock/badges. Les anciens renderers V12–V23 et les préchargeurs obsolètes ont été retirés ; ne pas réintroduire de chaîne parallèle.
- Son : 62 PNG / 63 sons, lié à l'icône ; deux autorisations d'émission, lecture à la demande ; diffusion uniquement des changements publics autorisés, sans écho.
- Stabilité réseau : pas de publication Stats sur hydratation, pas de second auto-renderer Stats. Comparaison de contenu, opérations par lots, coalescence, files. Ne jamais réintroduire un effet d'écriture sur chaque notification SDK.

## Stockage et intégration actuels

- Local First : préférences et navigation légères dans localStorage ; presets Stats et portée, notes privées des tokens/conditions, bibliothèques Loot et checkpoints dans IndexedDB. Calendrier privé dans localStorage par salle ; index public compact et détails à la demande. Les profils partagés indispensables restent sur les objets/la salle. Ne jamais purger un profil de secours sans équivalence vérifiée.
- Budget interne : 4 kB ; limite de salle partagée estimée à 16 000 octets UTF-8. Passer par roomGateway ; conserver les clés des autres extensions. Compactage Stats et Initiative compatible avec les lecteurs existants. Les verrous sont locaux, pas distribués.
- Backup : format JSON versionné, scopes stats/range/initiative/all. Copie durable avant import ; vérifier salle/scène/rôle, hors combat. Ne pas promettre de rollback automatique. Exporter les données locales pour changer de navigateur.
- Interface : ThemeProvider, SectionTabs, ModalDialog, coreWorkspace et tokens CSS. Action 560 px / hauteur 180–720 px ; Loot 1150 px / hauteur 180–950 px. Hauteur mesurée au contenu et aux modales, défilement local. Préserver les skins et menus compacts.
- Calendrier/Loot : ports locaux lazy-loaded ; ne jamais modifier les dépôts autonomes. Langue globale FR/EN (un JSON par langue, français référence), système partagé ; Loot PF2e/D&D séparés. Broadcast validé, borné et éphémère, sans remplacement de la persistance.

## Points ouverts

La CI 0.4.71 est verte : [déploiement](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47689395018). La consolidation est livrée, le budget mesuré est inférieur à 4 kB. Poursuivre la recette réelle selon [VALIDATION](docs/VALIDATION.md) : multi-MJ/joueurs/Cast, trafic 4003, changements de scène, restauration interrompue, visibilité, petites fenêtres et traductions. Pas de certification de confidentialité des métadonnées ni de garantie de latence. Ne pas introduire de nouvelles fonctionnalités sans demande.

Les actions de remplacement par preset et de suppression intégrale des trackers sont confirmées et ciblent l'objet physique. Le choix du type est obligatoire à la première inscription Stats ; la reprise d'un profil dormant conserve ses valeurs. Hide natif désactive uniquement le participant correspondant. Réactivation explicite dans Initiative : visibilité rétablie ; le retrait conserve la visibilité initiale.

Module Boss : configuration compacte sur objet, préparation MJ hors combat, activation lors de la transition combat inactif → actif, HUD sans duplication des PV. Voir [Boss](docs/features/BOSS.md). Ne pas réintroduire de données d'image dans la room.
