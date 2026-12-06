# Architecture — Tactical GM Suite

Documentation de référence — version 0.4.72, 6 décembre 2026. Pour l'utilisation : [README](../README.md). Pour les règles de travail : [PROJECT_CONTEXT](../PROJECT_CONTEXT.md).

## Frontières et runtime

React/TypeScript/Vite, SDK Owlbear, publication GitHub Pages. App.tsx résout la route, compose le shell et les pages ; il ne porte pas le métier. Les features possèdent leurs composants, services, hooks, types, traductions et assets. Core porte les préférences, l'identité, les modules, les clés de stockage, le thème et l'assignation ; Shared porte les éléments véritablement réutilisables.

| Entrée | Responsabilité |
|---|---|
| public/manifest.json | Identité produit, version, URL de l'action et du background, permission autoplay |
| src/main.tsx | App principale et vues embarquées via view=stats-trackers, stats-conditions, token-tools, reach-library |
| src/background.ts / background.html | Initialisation permanente : Stats, assignation/menu, réconciliation Initiative, annonce de tour, overlays tactiques, Calendrier, Loot et sauvegardes |
| public/initiative-turn.html | Annonce transitoire plein écran FR/EN, sans interaction |
| src/App.tsx | Dashboard, Stats, Initiative, Range, Calendrier, Loot, Paramètres, Modules, Debug ; résolution route selon préférences locales |

Le background fonctionne indépendamment du panneau ouvert. Ne pas enregistrer un second observateur automatique d'overlay depuis un composant React. La compatibilité ancienne de view=background ne doit pas être utilisée comme deuxième instance du background. Les modules désactivables pilotent la navigation et suspendent leurs surfaces/écouteurs locaux ; les services partagés indispensables restent actifs.

## Données et sources de vérité

Préfixe de toutes les clés ci-dessous : `fr.quentin.tactical-gm-suite/`.

| Portée | Clé / donnée | Autorité |
|---|---|---|
| Item | token-player-assignment | Core, ID du joueur ; version 1 |
| Item | stats-token-link | Profil embarqué, trackers, conditions, type, nom, suivi, permissions ; version 1 |
| Item | initiative-profile | Nom, score, notes, groupe, activation et masquage |
| Item | initiative-visibility | Visibilité d'origine lors d'une désactivation |
| Item | range-token-profile / range-token-profile-dnd5e | Vitesse, terrain, unités, ruban, flèches, objets équipés, turnControls |
| Salle | initiative-state | Rencontre, participants, round, tour, anciens turnRange |
| Salle | stat-tracker-state | Groupes, profils non embarqués ou copies de secours non vérifiées |
| Salle | stats-room-settings | Position dock, police/nom, Conditions joueur, politique audio ; version 2 |
| Salle | range-state | Marqueur de migration de bibliothèque ; anciennes données en attente de migration |
| Salle | calendar/* | Index public de révision et date autorisée |
| Navigateur / IndexedDB | Presets Stats, notes privées, bibliothèques Range/Loot, checkpoints | Documents locaux, isolés par salle ou système selon leur contrat |
| Navigateur / localStorage | tgm-calendar.project.<roomId> | Projet privé du calendrier par salle |
| Navigateur | preferences, module-states, mémoire UI | Langue, système hors salle, routes, onglets, états repliés et scroll |
| Navigateur | fallback Stats/Initiative et anciennes range-preferences | Compatibilité, hors Owlbear ; ne pas confondre avec l'autorité en salle |

Le profil Stats embarqué propre est prioritaire sur les instantanés de salle. Les profils dirty permettent les éditions MJ en cours ; le compactage retire les copies de secours seulement après équivalence du profil d'objet vérifiée. Les profils hors scène ou divergents sont conservés. Les réglages Stats et participants Initiative omettent les valeurs par défaut reconstituées à la lecture. Pour les éditions joueur, écrire sur le profil courant dans le callback SDK, après contrôle des droits ; ne pas republier le cache de salle joueur. Les copies natives peuvent reprendre des IDs canoniques de profil : l'identité physique sourceItemId distingue les instances et les overlays. Une assignation Core explicitement vide prime sur l'ancien miroir Stats.

Les profils Range et Initiative restent sur l'item après retrait du suivi. L'initiative active est néanmoins une propriété de rencontre : l'ajout explicite reste nécessaire. Les objets équipés sont des instantanés indépendants de la bibliothèque. Aucun changement de preset n'écrase rétroactivement les instances.

## Flux de synchronisation

```text
Joueur autorisé / MJ -> mutation intentionnelle -> métadonnée item ou salle
                     -> événements SDK -> lecture / projection UI
                     -> background -> diff overlays -> écritures nécessaires
```

- Stats : `useStatTrackerState` distingue les mutations utilisateur et l'hydratation ; `statStorage` compare le contenu canonique hors timestamp d'enveloppe, puis sérialise les publications MJ. `statTokenSceneLinks` et `statEmbeddedProfileActions` gèrent l'embarqué et les liens ; `statPlayerActions` filtre les champs des éditions rapides.
- Initiative : `mutateInitiativeState` lit l'état courant dans une file et un Web Lock si disponible, réconcilie types/PV, synchronise les items modifiés puis publie uniquement si le contenu change. La surveillance de scène utilise une signature ; le panneau n'est pas l'autorité des tours.
- Range : `rangeOverlayBackground` calcule le plan local par client à partir de la visibilité, des participants, des profils et de la grille. Les IDs/signatures logiques évitent de reconstruire les objets identiques. Les commandes de tour utilisent `turnControls` du token et ne donnent pas au joueur un droit d'écriture sur l'état Initiative.
- Conditions : `statConditionInitiativeSync` observe la rencontre, le round et la composition ; réconcilie les durées sur des données fraîches. Les changements de durée ne reconstruisent pas directement le dock.
- Audio : `OBR.broadcast` REMOTE avec événement/variante/connexion ; réception et dédoublonnage par le background, aucun rebroadcast. Pas de valeur de tracker dans l'événement.

Les écritures de salle sont distinctes des données locales et partagées de scène. Les clés d'identité ne doivent pas être réutilisées pour d'autres domaines. Éviter les appels SDK dans un calcul pur, les écritures depuis un abonnement sans vérification de contenu et les cycles causés par les overlays générés.

## Stat Dock et Conditions

Le renderer actif est `statTokenOverlayObrSync.ts` → `statDockSync.ts`. Layout pur, plans par audience, images hébergées, Text natifs et PATH pour les noms thématiques ; signatures et réconciliation dans `statDockReconcile.ts`. IDs physiques bornés, métadonnées d'identité logique. Pas de Label screen-space, de SVG data URL dynamique, ni de mutations Text post-création pour corriger l'empilement. Les anciens renderers V12–V23 ont été supprimés ; leurs traces sont dans Git.

Conditions possède un renderer séparé, `statConditionOverlayObrSync.ts`, et un layout `statConditionBadgeLayout.ts`. L'occupation des bandes haut/bas par dock et nom est calculée à partir des objets effectivement présents. Les changements de valeur d'un tracker ne modifient pas les conditions ; un changement d'occupation peut repositionner leurs badges.

Un token explicitement invisible ne doit pas conserver de dock/badges ; à son retour, le background les reconstruit. Les conditions restent stockées, même sans suivi Stats.

## Permissions, audiences et sécurité

Le rôle GM est requis pour l'administration, les tours, les presets et les mutations de salle. Les permissions Stats et Range contrôlent l'ID lié et les opérations autorisées. Les droits natifs Owlbear restent nécessaires. Le menu Conditions joueur est gouverné par allowPlayerConditions ; ne pas lui attribuer une garantie d'assignation stricte que le filtre SDK n'impose pas.

Public Stats/Conditions : objets partagés ; privé et GM : objets locaux au MJ. Les panneaux appliquent leur propre projection de permissions. Initiative expose les chiffres PJ/PNJ et les états qualitatifs des autres types côté joueur, indépendamment des audiences de dock. Range : objets locaux à chaque client, PJ visibles publics, autres sources MJ/joueur lié ; cibles filtrées par visibilité explicite et activation. Les métadonnées ne sont pas un stockage secret et aucun calcul de brouillard dynamique n'est disponible.

## Prévention des surcharges

Les optimisations réduisent des sources identifiées de trafic inutile : publications Stats seulement lors des éditions, comparaison canonique, file séquentielle, suppression du second auto-renderer de page et des reconstructions immédiates redondantes des menus rapides. Les badges sont ajoutés/modifiés/supprimés par lots. Les deux observateurs Stats et Conditions utilisent un debounce de 250 ms et attendent 200 ms entre sources en attente. Ce sont des délais de conception, pas les limites officielles de la plateforme. L'erreur 4003 doit encore être reproduite ou écartée en conditions réelles.

Les callbacks de réception doivent rester en lecture seule sauf réconciliation métier explicitement justifiée. Préférer un diff d'état et une file coalescente par source à une répétition d'écritures. Les Web Locks ne coordonnent pas des navigateurs distants ; ne pas promettre une transaction distribuée.

## Build, assets et validation

Node 22, Python/fonttools 4.55.3, `npm ci`, les six suites de tests, `npm run typecheck`, `npm run build`. Voir [validation](VALIDATION.md) pour les commandes. Le script de génération du dock produit dock-v1, celui des noms produit name-fonts-v1, celui des sons produit sounds-v1. Les originaux et leurs licences restent préservés. Le Dashboard affiche le manifest et le SHA réel de compilation. CI verte ≠ validation graphique, SDK réel ou réseau multijoueur.

Références : [Stats](stats/README.md), [Initiative et Range](features/INITIATIVE_AND_RANGE.md), [localisation](LOCALIZATION_AND_SYSTEMS.md), [assignation](TOKEN_PLAYER_ASSIGNMENT.md), [recette](VALIDATION.md).

## Séparation des systèmes

Le système en salle est stocké dans CORE_STATE et lu via roomGameSystem. Les règles d'initiative sont projetées à partir de ce choix ; dndTieOrder et dndZeroPolicy sont distincts des champs PF2e. Les presets Stats D&D et les catégories de portée D&D utilisent des champs dédiés ; range-token-profile-dnd5e isole les profils de déplacement/mesure/portée. Les trackers existants restent communs et ne sont pas convertis. Voir [D&D 2014](features/DND5E_2014.md).

## Calendrier intégré

Le port est épinglé à Calendar-OBR `2e2a0b21f68888d3d62400811b15389fca63e5b8`. `CalendarPage` monte la vue du module et les fenêtres `calendar-*`. `setupCalendarBackground` gère les outils, changements météo par scène et publication du snapshot filtré. Une publication regroupée, dédupliquée et temporisée remplace les écritures concurrentes des vues. Les espaces de noms `tgm-calendar.*` et `fr.quentin.tactical-gm-suite/calendar/*` séparent les deux extensions. Les formats d'échange JSON ne sont pas renommés. [Guide](features/CALENDAR.md).


## Stockage, cycle de vie et design

- roomGateway mutualise les lectures concurrentes dans un iframe et sérialise les écritures, contrôle le rôle, la portée et le budget. Les clés des autres extensions ne sont pas modifiées. Limite estimée 16 000 octets pour la salle entière, cible suite 4 000 octets. Pas de verrou distribué.
- sdkEvents mutualise room/player/scène ; les lectures de géométrie sont bornées et les signatures évitent les mises à jour sans effet. Les vues lourdes sont chargées à la demande. localModuleBackground sépare services locaux désactivables et autorité partagée.
- ThemeProvider centralise le thème par iframe ; SectionTabs, ModalDialog, coreWorkspace et les variables CSS partagent les surfaces, commandes et focus clavier. Le shell mesure le contenu, pied de page et modales ; largeur 560/1150 px, hauteur 180–720/950 px. Ne pas imposer ces dimensions aux fenêtres externes SDK ni aux skins spécifiques.
- Les miniatures UI 256 px et le cache audio par empreinte remplacent le préchargement massif ; les originaux de scène sont conservés. Les audits `audit:code` et `audit:css` identifient les sources/styles historiques ; une absence de référence littérale ne justifie pas à elle seule une suppression.
- Les sauvegardes et migrations locales sont décrites dans [Sauvegardes](features/BACKUP.md) ; les notifications et le partage public sont décrits dans [Calendrier](features/CALENDAR.md) et [Loot](features/LOOT_TABLES.md).
