# Tactical GM Suite — Architecture

> Point de documentation : **5 décembre 2026**.  
> Manifest après remise à niveau documentaire : **0.3.94**.

## 1. But du projet

Tactical GM Suite est une extension Owlbear Rodeo modulaire destinée aux MJ. Elle regroupe des outils tactiques qui doivent pouvoir coopérer sans mélanger leurs responsabilités.

Ordre de développement validé :

1. Core / Dashboard
2. Initiative Tracker
3. Distance / Déplacement / Portée
4. Stat Tracker / Conditions
5. Calendar — reporté
6. Loot Table — reporté

## 2. Principes d’architecture

### 2.1 Séparation par domaine

La logique métier reste dans son feature :

```text
src/features/dashboard/
src/features/initiative/
src/features/range/
src/features/stats/
src/features/settings/
```

Exemples d’intégrations autorisées :

- Conditions lit Initiative uniquement pour les durées `Rounds` / `Rencontre` ;
- Conditions lit les préférences Core pour langue et système ;
- Stats lit l’assignation joueur Core pour ses permissions ;
- Conditions et Trackers partagent le profil embarqué mais pas leur moteur d’overlay.

### 2.2 Core transversal

`src/core/` contient uniquement les fondations réellement communes :

- constantes ;
- registre de modules ;
- wrappers Owlbear ;
- thème ;
- préférences globales ;
- assignation token → joueur ;
- stockage transversal nécessaire.

L’assignation joueur est maintenant une donnée Core, pas une propriété métier du Stat Tracker.

Référence : `docs/TOKEN_PLAYER_ASSIGNMENT.md`.

### 2.3 Shared réellement générique

`src/shared/` contient seulement les composants et styles réutilisables par plusieurs modules.

Les composants propres à Stats/Conditions restent dans `src/features/stats/`.

### 2.4 Robustesse Owlbear

Toute intégration Owlbear doit :

- attendre la disponibilité du SDK ;
- supporter les changements de scène ;
- nettoyer abonnements et menus ;
- ne pas inventer d’API SDK ;
- limiter les écritures ;
- utiliser des métadonnées versionnées et lues prudemment ;
- séparer les cycles de synchronisation de domaines différents.

## 3. Stack et pipeline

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

## 4. Entrypoints runtime

### Popover principal

`src/main.tsx` charge `<App />` dans le cas normal.

Le popover mesure 560 × 720 px.

`App.tsx` reste un shell : navigation et routage léger, sans logique métier de module.

### Background permanent

Le manifest déclare `background.html` comme background.

Le background porte les fonctions qui doivent rester actives même si le popover principal n’est jamais ouvert :

- menus contextuels ;
- assignation joueur ;
- ajout/retrait Stat Tracker ;
- préchargement PNG ;
- synchronisation Conditions ;
- synchronisation des durées Conditions avec Initiative ;
- reconstruction/synchronisation des Stat Docks ;
- résumé de permissions nécessaire aux Context Menus.

Le préchargement des assets est lancé dès `OBR.onReady`, Conditions en priorité puis Trackers.

### Vues contextuelles embarquées

`src/main.tsx` route les vues embarquées utilisées par les sous-menus Owlbear, notamment :

```text
?view=stats-conditions
?view=stats-trackers
```

Le sous-menu `Tactical GM Suite` utilise lui aussi une vue/context embed pour avoir un comportement au survol cohérent avec Stats et Conditions.

## 5. Préférences globales

Fichiers clés :

```text
src/core/storage/preferences.ts
src/core/preferences/AppPreferencesProvider.tsx
src/i18n/index.tsx
```

Préférences :

```text
language   = fr | en
gameSystem = DND5E | PF2E | GENERIC
```

Toute nouvelle chaîne ou chaîne modifiée doit être fournie simultanément en FR et EN.

## 6. Arborescence utile

```text
src/
  App.tsx
  main.tsx
  background.ts

  core/
    constants/
    modules/
    obr/
    preferences/
    storage/
    theme/
    tokens/

  i18n/

  features/
    dashboard/
    initiative/
    range/
    stats/
    settings/
    debug/
    modules/

  shared/
    components/
    styles/

public/
  manifest.json
  assets/stats/

docs/
  ARCHITECTURE.md
  LOCALIZATION_AND_SYSTEMS.md
  TOKEN_PLAYER_ASSIGNMENT.md
  features/STATS_V2_SPEC.md
  stats/
```

## 7. Initiative Tracker

Responsabilités : participants, ordre, rounds, tours, actifs/inactifs, vaincus, import Owlbear et stockage adapté à la room.

Conditions peut uniquement consulter Initiative pour :

- disponibilité des durées `Rounds` / `Rencontre` ;
- progression des rounds ;
- fin de rencontre.

Cela ne transforme pas Initiative en moteur de règles D&D/PF2e.

## 8. Distance / Déplacement / Portée

Responsabilités : lecture des items Owlbear, origine/cibles, mesures tactiques, grille, presets et préférences.

Aucune dépendance Stats/Range automatique n’est active.

## 9. Stat Tracker — modèle et persistance

Structure conceptuelle :

```text
StatTrackerState
  ├─ tokens[]
  │   ├─ trackers[]
  │   └─ conditions[]
  ├─ groups[]
  └─ presets
```

Les trackers n’ont aucune sémantique obligatoire. Le sens utilisateur, le renderer, l’icône et la valeur sont indépendants.

Le profil durable est embarqué dans les métadonnées du token Owlbear.

Conséquences :

- retirer du Stat Tracker peut conserver le profil ;
- réajouter restaure la configuration ;
- copier un token peut transporter le profil ;
- plusieurs instances peuvent représenter un même profil canonique ;
- Conditions peut exister sur un profil dormant `isTracked = false`.

## 10. Assignation joueur

Source de vérité :

```text
src/core/tokens/tokenPlayerAssignment.ts
```

L’assignation n’exige pas que le token soit suivi par Stats.

Stats conserve encore un miroir d’assignation pour compatibilité avec ses permissions actuelles, mais ce miroir ne doit pas devenir une seconde source de vérité.

## 11. Menus contextuels

Tokens compatibles : `IMAGE` sur `CHARACTER`, `MOUNT`, `PROP`.

### Tactical GM Suite

Sous-menu rapide :

```text
Ajouter/Retirer du Stat Tracker
Lié à personne / Lié à <joueur>
```

Il doit s’ouvrir au survol et rester stable : aucun polling ou resync visuel continu ne doit provoquer de clignotement.

### Stats

Interface de changement rapide :

- MJ : trackers applicables ;
- joueur : uniquement token assigné + tracker `canPlayerEdit` ;
- aucune action d’administration Modifier/Supprimer/Afficher sur token.

### Conditions

L’accès joueur est contrôlé par le réglage room `allowPlayerConditions`, désactivé par défaut.

## 12. Réglages Stats de room

Le MJ seul modifie les réglages partagés (`statRoomSettings.ts`, schéma 2, normalisation rétrocompatible).

| Champ | Défaut |
|---|---|
| `allowPlayerConditions` | false |
| `tokenStatsPosition` | top |
| `tokenNameFont` | Georgia |
| `tokenNameSize` | 20 (10 à 48) |
| `tokenNamePosition` | top |
| `tokenNameBackground` | false |
| `soundByTokenType` | PJ, monture, familier : true ; PNJ, ennemi, objet, piège, autre : false |

Les noms et sons sont indépendants des permissions d'édition et de la visibilité des trackers. Les changements de paramètres audio sont fusionnés par catégorie et transmis aux interfaces ouvertes ; le dock ne nécessite pas de reconstruction lors d'un changement sonore.

## 13. Conditions — catalogue et dérivations

Catalogue runtime : `services/statConditionCatalog.ts`.

```text
DND5E   -> 15
PF2E    -> 42
GENERIC -> 0
```

Le runtime n’utilise plus l’ancien catalogue ni ses aliases de migration.

Le moteur de dérivation distingue :

```text
while-active
on-apply
```

Les relations circonstancielles restent manuelles.

Référence : `docs/stats/CONDITION_DERIVATIONS.md`.

## 14. Frontière stricte entre overlays

```text
Stats      -> token.trackers   -> Stat Dock
Conditions -> token.conditions -> badges Conditions
```

Ils ont :

- services de sync distincts ;
- métadonnées distinctes ;
- triggers distincts ;
- géométries distinctes.

Une modification Conditions ne doit jamais faire réapparaître le Stat Dock.

## 15. Overlay Conditions

Les Conditions conservent leur propre overlay de médaillons PNG, sans chiffre de niveau sur la scène. Leur moteur ne crée jamais le Stat Dock.

Depuis 0.3.87, `statConditionBadgeLayout.ts` calcule le placement ; `statDockOccupancy.ts` observe les objets Stats/nom réellement présents dans les scènes publique et locale. Le champ `dockSide` indique leur côté ; pour les éléments anciens, repli sur les réglages de salle.

| Occupation | Placement |
|---|---|
| Aucune | Couronne historique |
| Haut | Demi-cercle inférieur |
| Bas | Demi-cercle supérieur |
| Haut et bas | Colonnes latérales équilibrées |

Les couronnes/colonnes supplémentaires maintiennent les carrés d'icône séparés. Taille nominale : 0,2574 × diamètre du token / DPI ; exception pour un token très aplati avec deux côtés occupés, taille limitée à 80 % de sa hauteur physique. La couronne historique conserve ses 12 badges par anneau et offsets. L'auto-sync observe les changements de conditions, de géométrie et d'occupation, avec debounce de 120 ms et écritures sérialisées. Il ignore les modifications sans changement d'occupation.

## 16. Stat Dock — modèle visuel

- Valeurs fixes/modifiables : plaque dorée, icône et ligne native unique (Georgia 18, poids 700), titre facultatif, espace insécable avant valeur.
- Toggle : couleur d'accent actif, cadre neutre et PNG gris inactif ; titre masqué = carré icône seule.
- Barre : hauteur 50,4 unités (56 −10 %), jauge capsule, titre et valeur rapprochés de la jauge ; icône désaturée par paliers de 5 % selon current/max (21 variantes, 0 gris, 100 couleur). Titre facultatif, valeur et jauge conservées.
- Unités cumulatives : 1–6, écart logique 2 (anciennement 4), PNG gris inactifs ; aucun titre ou compteur dessiné.
- Espaces icône/contenu réduits de moitié ; ROW_GAP 1,25, AUDIENCE_GAP 0,5, correction des insets SVG ; marge cible 7,5 unités au bord visible, sécurité du trait intérieur et correction de surlargeur 73/270 au-delà de la référence CA 125 pour plaques simples. Ces dimensions sont des unités du moteur, pas des pixels écran fixes.
- Nom du token : bouton T, défaut masqué ; marge spécifique 1,125 × scale (−75 %), fond gris #40434a à 65 % facultatif. Sept polices classiques et huit thématiques : Almendra (Fantasy), Pirata One (Médiéval), Kaushan Script, Sacramento, Audiowide (SF), Creepster (Horreur), Black Ops One (Army), Rubik Dirt (Grunge). Tracés vectoriels latins, fallback Georgia si glyphe indisponible/complexité excessive/échec de chargement.

## 17. Stat Dock — pipeline runtime

Entrée publique : `statTokenOverlayObrSync.ts` → `statDockSync.ts` (depuis 0.3.67). Les anciens renderers V12–V23 sont historiques, non actifs.

- `statDockLayout.ts` : géométrie pure, lignes et audiences, échelle proportionnelle, limite de six trackers par payload d'audience, overflow +N.
- `statDockRender.ts` : objets Image hébergés, Text natifs et PATH pour les noms thématiques.
- `statDockTextMeasure.ts` : mesure de texte Canvas et tentative de mesure native via objets locaux transparents temporaires, cache borné ; fallback en cas d'échec.
- `statDockReconcile.ts` : signatures, diff, diagnostic des erreurs SDK ; IDs physiques de 57 caractères sous la limite 128, identité logique en métadonnées.
- `statDockSync.ts` et `statDockAutoSync.ts` : création de plans finaux, validation avant écriture, réconciliation des éléments existants, surveillance permanente côté MJ. Web Locks si disponibles et file locale en secours.

Les éléments sont attachés et verrouillés. Ne pas revenir à Label (screen-space), aux SVG data URL dynamiques ou aux mutations post-création de Text qui avaient provoqué des disparitions. Les cadres et jauges sont des images statiques ; les états inactifs emploient des PNG réellement désaturés. Les textes des valeurs simples utilisent une ligne AUTO et une espace insécable. La marge de plaque est calibrée empiriquement sur les captures, pas une mesure garantie au pixel.

Le nom du profil (`showNameOnToken`, défaut false) peut être affiché indépendamment, via T dans l'en-tête. S'il est du même côté que le dock, il est placé au-delà de toutes ses lignes ; sinon au bord du token. Un nom de token masqué reste local MJ. Voir la spécification visuelle et la consolidation.

## 18. Assets Stats overlay

Assets sources : public/assets/stats et src/features/stats/assets (icons, Sound). Assets générés : dock-v1 (cadres, jauges, PNG et saturation), name-fonts-v1 (contours et licences), sounds-v1 (copies audio). Ne pas importer les noms originaux contenant # dans Vite.

### Audio et interface Stats

Audio livré depuis 0.3.89 ; diffusion de salle depuis 0.3.91, réglages par type depuis 0.3.93. 62 PNG effectifs, 63 WAV/MP3 originaux (deux variantes du cœur brisé, alternées). Le catalogue `statTrackerSoundCatalog.json` est exhaustif.

Préécoute du sélecteur d'icônes : locale, toujours disponible. Pour un changement effectif de valeur/état (bar, counter, readonly, toggle, icon), le son n'est joué que si `soundOnValueChange !== false` ET si `soundByTokenType[token.tokenType] === true`. La préférence individuelle est conservée dans les profils et presets. Les anciens trackers ont cette préférence active ; les catégories silencieuses restent silencieuses. Politique indisponible : silence dans les surfaces principales. Pas de lecture à l'hydratation, à la synchronisation ou lors d'un changement sans effet numérique.

Lecture locale immédiate puis `OBR.broadcast` destination REMOTE ; réception dans le background de chaque client, joueurs et Cast inclus, sans ouverture du panneau. Un ID d'événement + identifiant de connexion évitent les doublons ; aucun URL distant, nom ou valeur transmis. La variante est identique chez les destinataires. Le manifest demande autoplay. Les restrictions navigateur et Cast restent à tester en salle. Attention : une stat privée/MJ dont les deux autorisations sonores sont actives est audible dans toute la salle ; désactiver son option si elle doit rester secrète.

La vue Stats est organisée en trois espaces MJ : Tokens, Presets, Réglages. Le joueur conserve la vue Tokens filtrée par permissions.

- Ajout de token uniquement via clic droit Owlbear ; pas d'ajout manuel ni compteur global.
- Recherche par nom, groupe ou assignation ; insensible aux accents. Résumé compact : type et joueur Core, ou MJ si non assigné (fallback profil ancien si métadonnée Core absente).
- En-tête repliable, bouton T pour le nom, + pour ajouter un tracker, indicateur de visibilité et menu d'actions. Diagnostics avancés uniquement à la demande ; anciennes prévisualisations non garanties fidèles au moteur actif.
- Les flèches haut/bas sont réservées au panneau MJ ; ordre persistant dans le profil, repris dans le menu rapide et par audience dans le dock.
- Grille : bar/counter/icon pleine largeur (3 cases), readonly/toggle une case. Conservation de la position de défilement lors des interactions.
- Presets : création, modification avec formulaire partagé, suppression rouge confirmée, réinitialisation confirmée. Ne pas écraser les trackers déjà instanciés.
- Maintenance et retrait du suivi confirmés. Retirer du suivi n'efface pas le profil ni les Conditions.

## 19. Audiences et permissions

Toujours distinguer :

```text
canPlayerEdit
visibility
showOnToken
```

`visibility` pilote l’audience de scène, `canPlayerEdit` l’édition, `showOnToken` l’intention d’affichage.

Les audiences `public/private/gm` restent gérées par les APIs Owlbear prévues (`scene.items` / `scene.local`).

## 20. Documentation de référence

- `PROJECT_CONTEXT.md`
- `docs/ARCHITECTURE.md`
- `docs/LOCALIZATION_AND_SYSTEMS.md`
- `docs/TOKEN_PLAYER_ASSIGNMENT.md`
- `docs/features/STATS_V2_SPEC.md`
- `docs/stats/README.md`
- `docs/stats/STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md`
- `docs/stats/CONDITIONS_MASTER_CATALOG_V1.md`
- `docs/stats/CONDITIONS_RUNTIME_SYNC.md`
- `docs/stats/CONDITION_DERIVATIONS.md`

Le code courant reste la référence finale pour l’implémentation réelle.

## 21. Recette et journal

La CI de la version fonctionnelle 0.3.93 est verte (46 tests, typecheck, build, upload, déploiement ; [run 47548241982](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47548241982)). Le checkpoint documentaire 0.3.94 n'ajoute pas de fonctionnalité. Une CI verte ne constitue pas un test de salle.

À valider en conditions réelles : refresh/scène/copies/retrait, absence de scintillement, zoom et tailles 0,5/1/2/3 cases, longues valeurs/noms, audiences (privé propriétaire à confirmer), overflow, persistance de l'ordre et du scroll, polices thématiques/accents/fond/positions, redistribution Conditions pendant l'apparition/disparition du dock, diffusion des sons MJ/joueurs/Cast et autoplay, respect des deux niveaux de mute. Les captures et retours utilisateur ont validé plusieurs ajustements de densité et d'interface, pas une matrice exhaustive.

Dette : retirer les anciens renderers seulement après recette ; nettoyage dernière copie ; traduction FR/EN des nouveaux libellés actuellement codés en français ; ligatures complexes des noms thématiques non prises en charge ; marge des plaques calibrée empiriquement. Calendar et Loot Table restent reportés.

Voir `docs/journal/2026-12-05.md`.


## Dashboard et Paramètres — 0.3.95–0.3.96

Refonte du Dashboard en lanceur d’outils réellement navigables, état de session Owlbear (SDK lecture seule), système et version/commit. Suppression des métriques redondantes et de l’ancien aperçu Stats monté sur l’accueil, sans modifier le background permanent. Paramètres : Général (langue, système, thème automatique), Modules, Maintenance (version, liens, rapport technique copiable, reset local confirmé). Les interrupteurs agissent sur les routes et la navigation locale uniquement ; Core reste accessible, Calendar et Loot reportés ne peuvent plus être activés. Les anciens états incohérents sont normalisés. Les services permanents de salle, menus contextuels et données partagées restent actifs. Enregistrement des préférences surveillé, échec visible ; aucun reset des données de jeu. Nouvelles chaînes FR/EN. Tests de politique de navigation et parité des dictionnaires ; recette visuelle/interactions Owlbear restante.


## Mémoire de navigation — 0.3.98–0.3.99

La dernière route autorisée, les sous-onglets Stats/Paramètres, le scroll par page et sous-onglet, la recherche Stats, les groupes/fiches/actions intégrées/diagnostics Stats (clé par instance), le type de preset et les sections de réinitialisation/diagnostic, ainsi que l’ouverture du formulaire d’ajout Initiative sont mémorisés dans le navigateur. Les brouillons et confirmations ne sont pas restaurés. Les sélections Distances enregistrent uniquement les IDs de l’origine et des cibles, puis relisent les objets présents et leurs coordonnées dans la scène active ; les IDs absents sont ignorés. Le stockage UI est séparé des données de jeu, et ne restaure aucun droit ni action. Le scroll attend la hauteur du contenu dynamique, et les écritures sont vidées à la sortie/masquage. Une route désactivée revient au Dashboard. Le stockage bloqué utilise une mémoire de document. Pas de synchronisation entre appareils ; recette Owlbear nécessaire. Versions 0.3.98 (mémoire commune) et 0.3.99 (sélection Distances et stabilité des callbacks).


## Initiative — 0.3.100–0.3.101

Moteur de combat refactorisé (initiativeEncounter.ts), écritures explicites MJ, file locale et Web Locks inter-frames lorsque disponibles, lecture fraîche des métadonnées ; aucune écriture à l'hydratation. Tri avant premier changement de tour, puis conservation du participant actif par ID. Retrait et changement d'état conservent le tour si possible, saut des inactifs/vaincus, round uniquement modifié par avance/recul explicites ; aucun changement sans participant éligible. Retour borné au round 1. Ajout clic droit Initiative + depuis le background, filtre GM et tokens pris en charge, déduplication par source ; type/nom Stats repris si disponibles. Interface compacte : round et tour, commandes précédent/suivant, ajouter, trier, nouveau combat confirmé, recherche, cartes repliables avec actions et retrait confirmé, formulaires validés, état de chargement/erreur, traduction FR/EN. Vue joueur lecture seule, participants masqués et notes MJ non rendus ; les métadonnées de salle restent partagées (pas de garantie de confidentialité technique). Mémoire UI de recherche, formulaire d'ajout et cartes par ID ; pas de restauration de brouillons/confirmations. Conditions manuelles de la fiche Initiative distinctes du catalogue Stats ; le lien existant entre rounds/rencontre et durée des Conditions est conservé. Pas de modification du Stat Dock. Tests de transitions, déduplication, visibilité, parité linguistique ; recette Owlbear multi-client restante.


## Initiative — 0.3.102–0.3.104

Cycle combat ON/OFF. Fin confirmée vide la liste, expire les Conditions liées ; préparation par clic droit avant démarrage (nouvel ID, round 1). Joueurs hors combat : uniquement message. Ajout/retrait uniquement dans Tactical GM Suite, suppression du menu autonome, tri automatique à l’ajout et modification, conservation du tour après progression. Lecture directe des Conditions du profil Stats (permissions et assignation Core), plus d’édition manuelle. Vaincu dérivé d’une barre PV/HP/Points de vie/Hit Points unique, max positif, valeur <=0 ; pas de PVT ou bouclier. Réconciliation permanente et avant mutations, récupération automatique après soins. Interface compacte, navigation des tours empilée à droite, deux actions par ligne. Les anciennes Conditions manuelles Initiative ne sont plus affichées. Recette réelle restante.


## 0.3.105–0.3.106 — Rôles explicites des trackers et résumé Initiative

Le champ semanticRole (none/hp/ac/tempHp) est indépendant du nom/icône : HP uniquement bar, AC/tempHp uniquement counter/readonly. Formulaire partagé token/preset, normalisation à la création, mise à jour et lecture room/item, conservation lors des modifications rapides. Les presets d’origine et l’import ancien structuré sont préconfigurés ; les anciennes fiches/presets personnalisés sans rôle nécessitent une affectation manuelle. Rôle absent/incompatible ou dupliqué : aucune valeur choisie. Initiative lit les profils embarqués de la scène en direct, utilise les rôles pour les PV/CA/PVT et la défaite, sans reconnaissance du nom. MJ : valeurs exactes quel que soit le type ; joueur : exactes uniquement PJ/PNJ (type réel du profil), sinon aucun AC/PVT ni nombre PV, seulement état qualitatif. Politique Initiative distincte de la visibilité Stat Dock. Seuils ratio non arrondi : >=75% vert, >=50% jaune-vert, >=25% orange, >0% rouge, 0% noir. Max invalide : pas de statut. Aucun changement de rendu du Stat Dock. Tests de rôles, seuils et projection par type ; recette Owlbear restante. Les métadonnées de salle/scene ne constituent pas un stockage confidentiel.
