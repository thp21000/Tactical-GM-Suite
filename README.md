# Tactical GM Suite

Tactical GM Suite est une extension modulaire pour MJ sur Owlbear Rodeo. Elle rassemble plusieurs outils tactiques dans une seule extension tout en gardant des frontières nettes entre les modules et en laissant le MJ maître de ses règles.

Stack : React, TypeScript, Vite, SDK Owlbear Rodeo, GitHub Pages.

## État actuel

> 5 décembre 2026 — état fonctionnel 0.3.93 ; remise à niveau documentaire 0.3.94.

Modules actifs :

- **Core / Dashboard** : shell, navigation, préférences globales, thème Owlbear, assignation token→joueur et synthèses.
- **Initiative Tracker** : participants, ordre, rounds, tours, états simples et import Owlbear.
- **Distance / Déplacement / Portée** : mesures, lecture de grille, presets et préférences.
- **Stat Tracker / Conditions** : profils token, trackers libres, presets, permissions, conditions, menus contextuels et overlays de scène.

Modules volontairement reportés : Calendar et Loot Table.

## Langue et système de jeu

Préférences globales :

```text
language   = fr | en
gameSystem = DND5E | PF2E | GENERIC
```

La langue possède un drapeau dans le sélecteur. Le système actif possède un état visuel explicite.

Toute nouvelle chaîne ou chaîne modifiée doit être fournie en FR et EN.

Conditions utilise déjà `gameSystem`. Le futur Loot Table devra réutiliser la même préférence.

Voir `docs/LOCALIZATION_AND_SYSTEMS.md`.

## Assignation token → joueur

L’assignation d’un token à un joueur est une donnée Core et ne dépend plus du Stat Tracker.

Un token peut donc être lié à un joueur sans être suivi par Stats.

Dans le clic droit, le sous-menu **Tactical GM Suite** propose actuellement :

```text
Ajouter au Stat Tracker / Retirer du Stat Tracker
Lié à personne / Lié à <nom du joueur>
```

Référence : `docs/TOKEN_PLAYER_ASSIGNMENT.md`.

## Stat Tracker

Stats suit des données libres attachées aux tokens, sans moteur de fiche de personnage.

La vue Stats est organisée en trois espaces MJ : Tokens, Presets, Réglages. Le joueur conserve la vue Tokens filtrée par permissions.

- Ajout de token uniquement via clic droit Owlbear ; pas d'ajout manuel ni compteur global.
- Recherche par nom, groupe ou assignation ; insensible aux accents. Résumé compact : type et joueur Core, ou MJ si non assigné (fallback profil ancien si métadonnée Core absente).
- En-tête repliable, bouton T pour le nom, + pour ajouter un tracker, indicateur de visibilité et menu d'actions. Diagnostics avancés uniquement à la demande ; anciennes prévisualisations non garanties fidèles au moteur actif.
- Les flèches haut/bas sont réservées au panneau MJ ; ordre persistant dans le profil, repris dans le menu rapide et par audience dans le dock.
- Grille : bar/counter/icon pleine largeur (3 cases), readonly/toggle une case. Conservation de la position de défilement lors des interactions.
- Presets : création, modification avec formulaire partagé, suppression rouge confirmée, réinitialisation confirmée. Ne pas écraser les trackers déjà instanciés.
- Maintenance et retrait du suivi confirmés. Retirer du suivi n'efface pas le profil ni les Conditions.

Les cinq types restent bar, counter, readonly, toggle et icon (1–6 unités). Calculs inline : +3, -2, *2, x2, ×2, /2, ÷2. Visibilité, permission, affichage, titre et son restent indépendants.

## Conditions

Conditions est un sous-système distinct des trackers.

Un token peut recevoir des Conditions sans être ajouté au Stat Tracker.

Catalogues :

```text
D&D 5e 2014        15 conditions
PF2e Remaster      42 conditions
Générique           0 actuellement
```

La liste est triée selon la langue active et supporte plusieurs conditions simultanées.

Au hover :

- Description ;
- Résumé règles du système actif.

Durées : Manuelle, Rounds, Rencontre, Repos.

Le MJ peut autoriser l’accès des joueurs au menu Conditions via un réglage de room ; ce réglage est désactivé par défaut.

## Conditions dérivées

Certaines relations explicites entre conditions peuvent être automatisées.

Deux modes :

```text
while-active
on-apply
```

Une condition `on-apply` peut ensuite être retirée indépendamment de sa condition maître.

Les relations circonstancielles restent manuelles.

Voir `docs/stats/CONDITION_DERIVATIONS.md`.

## Affichage Conditions sur token

Les Conditions conservent leur propre overlay de médaillons PNG, sans chiffre de niveau sur la scène. Leur moteur ne crée jamais le Stat Dock.

Depuis 0.3.87, `statConditionBadgeLayout.ts` calcule le placement ; `statDockOccupancy.ts` observe les objets Stats/nom réellement présents dans les scènes publique et locale. Le champ `dockSide` indique leur côté ; pour les éléments anciens, repli sur les réglages de salle.

| Occupation | Placement |
|---|---|
| Aucune | Couronne historique |
| Haut | Demi-cercle inférieur |
| Bas | Demi-cercle supérieur |
| Haut et bas | Colonnes latérales équilibrées |

Les couronnes/colonnes supplémentaires maintiennent les carrés d'icône séparés. Taille nominale : 0,2574 × diamètre du token / DPI ; exception pour un token très aplati avec deux côtés occupés, taille limitée à 80 % de sa hauteur physique. La couronne historique conserve ses 12 badges par anneau et offsets. L'auto-sync observe les changements de conditions, de géométrie et d'occupation, avec debounce de 120 ms et écritures sérialisées. Il ignore les modifications sans changement d'occupation.

Voir `docs/stats/CONDITIONS_RUNTIME_SYNC.md`.

## Stat Dock — affichage Stats sur token

- Valeurs fixes/modifiables : plaque dorée, icône et ligne native unique (Georgia 18, poids 700), titre facultatif, espace insécable avant valeur.
- Toggle : couleur d'accent actif, cadre neutre et PNG gris inactif ; titre masqué = carré icône seule.
- Barre : hauteur 50,4 unités (56 −10 %), jauge capsule, titre et valeur rapprochés de la jauge ; icône désaturée par paliers de 5 % selon current/max (21 variantes, 0 gris, 100 couleur). Titre facultatif, valeur et jauge conservées.
- Unités cumulatives : 1–6, écart logique 2 (anciennement 4), PNG gris inactifs ; aucun titre ou compteur dessiné.
- Espaces icône/contenu réduits de moitié ; ROW_GAP 1,25, AUDIENCE_GAP 0,5, correction des insets SVG ; marge cible 7,5 unités au bord visible, sécurité du trait intérieur et correction de surlargeur 73/270 au-delà de la référence CA 125 pour plaques simples. Ces dimensions sont des unités du moteur, pas des pixels écran fixes.
- Nom du token : bouton T, défaut masqué ; marge spécifique 1,125 × scale (−75 %), fond gris #40434a à 65 % facultatif. Sept polices classiques et huit thématiques : Almendra (Fantasy), Pirata One (Médiéval), Kaushan Script, Sacramento, Audiowide (SF), Creepster (Horreur), Black Ops One (Army), Rubik Dirt (Grunge). Tracés vectoriels latins, fallback Georgia si glyphe indisponible/complexité excessive/échec de chargement.

Entrée publique : `statTokenOverlayObrSync.ts` → `statDockSync.ts` (depuis 0.3.67). Les anciens renderers V12–V23 sont historiques, non actifs.

- `statDockLayout.ts` : géométrie pure, lignes et audiences, échelle proportionnelle, limite de six trackers par payload d'audience, overflow +N.
- `statDockRender.ts` : objets Image hébergés, Text natifs et PATH pour les noms thématiques.
- `statDockTextMeasure.ts` : mesure de texte Canvas et tentative de mesure native via objets locaux transparents temporaires, cache borné ; fallback en cas d'échec.
- `statDockReconcile.ts` : signatures, diff, diagnostic des erreurs SDK ; IDs physiques de 57 caractères sous la limite 128, identité logique en métadonnées.
- `statDockSync.ts` et `statDockAutoSync.ts` : création de plans finaux, validation avant écriture, réconciliation des éléments existants, surveillance permanente côté MJ. Web Locks si disponibles et file locale en secours.

Les éléments sont attachés et verrouillés. Ne pas revenir à Label (screen-space), aux SVG data URL dynamiques ou aux mutations post-création de Text qui avaient provoqué des disparitions. Les cadres et jauges sont des images statiques ; les états inactifs emploient des PNG réellement désaturés. Les textes des valeurs simples utilisent une ligne AUTO et une espace insécable. La marge de plaque est calibrée empiriquement sur les captures, pas une mesure garantie au pixel.

Le nom du profil (`showNameOnToken`, défaut false) peut être affiché indépendamment, via T dans l'en-tête. S'il est du même côté que le dock, il est placé au-delà de toutes ses lignes ; sinon au bord du token. Un nom de token masqué reste local MJ. Voir la spécification visuelle et la consolidation.

## Audio Stats

Audio livré depuis 0.3.89 ; diffusion de salle depuis 0.3.91, réglages par type depuis 0.3.93. 62 PNG effectifs, 63 WAV/MP3 originaux (deux variantes du cœur brisé, alternées). Le catalogue `statTrackerSoundCatalog.json` est exhaustif.

Préécoute du sélecteur d'icônes : locale, toujours disponible. Pour un changement effectif de valeur/état (bar, counter, readonly, toggle, icon), le son n'est joué que si `soundOnValueChange !== false` ET si `soundByTokenType[token.tokenType] === true`. La préférence individuelle est conservée dans les profils et presets. Les anciens trackers ont cette préférence active ; les catégories silencieuses restent silencieuses. Politique indisponible : silence dans les surfaces principales. Pas de lecture à l'hydratation, à la synchronisation ou lors d'un changement sans effet numérique.

Lecture locale immédiate puis `OBR.broadcast` destination REMOTE ; réception dans le background de chaque client, joueurs et Cast inclus, sans ouverture du panneau. Un ID d'événement + identifiant de connexion évitent les doublons ; aucun URL distant, nom ou valeur transmis. La variante est identique chez les destinataires. Le manifest demande autoplay. Les restrictions navigateur et Cast restent à tester en salle. Attention : une stat privée/MJ dont les deux autorisations sonores sont actives est audible dans toute la salle ; désactiver son option si elle doit rester secrète.

## Séparation Stats / Conditions

Invariant :

```text
Stats      -> token.trackers   -> Stat Dock
Conditions -> token.conditions -> badges Conditions
```

Les deux systèmes utilisent des services de synchronisation, métadonnées et triggers distincts.

Une modification Conditions ne doit pas réveiller Stats.

## Préchargement des assets

Le background permanent précharge les PNG dès que Owlbear est prêt :

1. Conditions ;
2. Trackers ;
3. concurrence limitée.

Le background peut ensuite resynchroniser les overlays à partir des profils embarqués.

## Installation Owlbear

Manifest :

```text
https://thp21000.github.io/Tactical-GM-Suite/manifest.json
```

Application :

```text
https://thp21000.github.io/Tactical-GM-Suite/
```

## Développement

Développement : Node 22, Python et fonttools 4.55.3 (installation préalable).

```bash
npm ci
python -m pip install fonttools==4.55.3
npm run test:stats
npm run typecheck
npm run build
# ou npm run dev
```

Les hooks predev/prebuild génèrent les PNG/SVG du dock (`dock-v1`), les contours de polices (`name-fonts-v1`, sources Google Fonts épinglées et licences OFL), et les copies audio ASCII (`sounds-v1`). Les fichiers d'origine restent intacts. Le workflow Pages teste, typecheck, compile, envoie puis publie. Le Dashboard affiche la version du manifest et le SHA réel de compilation.

## Documentation de référence

- `PROJECT_CONTEXT.md` — état opérationnel + journal de session.
- `docs/ARCHITECTURE.md` — frontières d’architecture.
- `docs/LOCALIZATION_AND_SYSTEMS.md` — langue/système/i18n.
- `docs/TOKEN_PLAYER_ASSIGNMENT.md` — assignation transverse token→joueur.
- `docs/features/STATS_V2_SPEC.md` — cahier des charges Stats.
- `docs/stats/README.md` — index technique Stats/Conditions.
- `docs/stats/STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md` — Stat Dock.
- `docs/stats/CONDITIONS_MASTER_CATALOG_V1.md` — catalogue canonique.
- `docs/stats/CONDITIONS_RUNTIME_SYNC.md` — overlay Conditions.
- `docs/stats/CONDITION_DERIVATIONS.md` — moteur de dérivation.
- `docs/stats/STAT_AUDIO_FEEDBACK_V1.md` — audio livré.
- `docs/stats/STAT_DOCK_CONSOLIDATION.md` — historique technique.
- `docs/journal/2026-12-05.md` — journal détaillé du jour.

## Principes du projet

- garder les modules séparés ;
- garder `App.tsx` léger ;
- ne pas créer de `utils` fourre-tout ;
- ne pas déduire le sens d’un tracker depuis son icône ;
- garder `canPlayerEdit`, `visibility` et `showOnToken` distincts ;
- toute nouvelle chaîne visible doit exister en FR et EN ;
- ne jamais mélanger Stat Dock et Conditions ;
- exécuter typecheck + build après toute modification de code.


## Dashboard et Paramètres — 0.3.95–0.3.96

Refonte du Dashboard en lanceur d’outils réellement navigables, état de session Owlbear (SDK lecture seule), système et version/commit. Suppression des métriques redondantes et de l’ancien aperçu Stats monté sur l’accueil, sans modifier le background permanent. Paramètres : Général (langue, système, thème automatique), Modules, Maintenance (version, liens, rapport technique copiable, reset local confirmé). Les interrupteurs agissent sur les routes et la navigation locale uniquement ; Core reste accessible, Calendar et Loot reportés ne peuvent plus être activés. Les anciens états incohérents sont normalisés. Les services permanents de salle, menus contextuels et données partagées restent actifs. Enregistrement des préférences surveillé, échec visible ; aucun reset des données de jeu. Nouvelles chaînes FR/EN. Tests de politique de navigation et parité des dictionnaires ; recette visuelle/interactions Owlbear restante.


## Mémoire de navigation — 0.3.98–0.3.99

La dernière route autorisée, les sous-onglets Stats/Paramètres, le scroll par page et sous-onglet, la recherche Stats, les groupes/fiches/actions intégrées/diagnostics Stats (clé par instance), le type de preset et les sections de réinitialisation/diagnostic, ainsi que l’ouverture du formulaire d’ajout Initiative sont mémorisés dans le navigateur. Les brouillons et confirmations ne sont pas restaurés. Les sélections Distances enregistrent uniquement les IDs de l’origine et des cibles, puis relisent les objets présents et leurs coordonnées dans la scène active ; les IDs absents sont ignorés. Le stockage UI est séparé des données de jeu, et ne restaure aucun droit ni action. Le scroll attend la hauteur du contenu dynamique, et les écritures sont vidées à la sortie/masquage. Une route désactivée revient au Dashboard. Le stockage bloqué utilise une mémoire de document. Pas de synchronisation entre appareils ; recette Owlbear nécessaire. Versions 0.3.98 (mémoire commune) et 0.3.99 (sélection Distances et stabilité des callbacks).


## Initiative — 0.3.100–0.3.101

Moteur de combat refactorisé (initiativeEncounter.ts), écritures explicites MJ, file locale et Web Locks inter-frames lorsque disponibles, lecture fraîche des métadonnées ; aucune écriture à l'hydratation. Tri avant premier changement de tour, puis conservation du participant actif par ID. Retrait et changement d'état conservent le tour si possible, saut des inactifs/vaincus, round uniquement modifié par avance/recul explicites ; aucun changement sans participant éligible. Retour borné au round 1. Ajout clic droit Initiative + depuis le background, filtre GM et tokens pris en charge, déduplication par source ; type/nom Stats repris si disponibles. Interface compacte : round et tour, commandes précédent/suivant, ajouter, trier, nouveau combat confirmé, recherche, cartes repliables avec actions et retrait confirmé, formulaires validés, état de chargement/erreur, traduction FR/EN. Vue joueur lecture seule, participants masqués et notes MJ non rendus ; les métadonnées de salle restent partagées (pas de garantie de confidentialité technique). Mémoire UI de recherche, formulaire d'ajout et cartes par ID ; pas de restauration de brouillons/confirmations. Conditions manuelles de la fiche Initiative distinctes du catalogue Stats ; le lien existant entre rounds/rencontre et durée des Conditions est conservé. Pas de modification du Stat Dock. Tests de transitions, déduplication, visibilité, parité linguistique ; recette Owlbear multi-client restante.


## Initiative — 0.3.102–0.3.104

Cycle combat ON/OFF. Fin confirmée vide la liste, expire les Conditions liées ; préparation par clic droit avant démarrage (nouvel ID, round 1). Joueurs hors combat : uniquement message. Ajout/retrait uniquement dans Tactical GM Suite, suppression du menu autonome, tri automatique à l’ajout et modification, conservation du tour après progression. Lecture directe des Conditions du profil Stats (permissions et assignation Core), plus d’édition manuelle. Vaincu dérivé d’une barre PV/HP/Points de vie/Hit Points unique, max positif, valeur <=0 ; pas de PVT ou bouclier. Réconciliation permanente et avant mutations, récupération automatique après soins. Interface compacte, navigation des tours empilée à droite, deux actions par ligne. Les anciennes Conditions manuelles Initiative ne sont plus affichées. Recette réelle restante.
