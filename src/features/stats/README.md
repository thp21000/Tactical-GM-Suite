# Stats module — carte du code et état d’implémentation

> Mise à jour : **5 décembre 2026**.

Le module Stats gère les trackers personnalisables et le sous-système Conditions attachés aux tokens Owlbear Rodeo.

Il ne doit pas être traité comme une fiche de personnage complète.

## Sources de vérité

Avant une modification importante, lire :

```text
PROJECT_CONTEXT.md
docs/ARCHITECTURE.md
docs/features/STATS_V2_SPEC.md
docs/stats/README.md
docs/stats/STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md
docs/stats/CONDITIONS_RUNTIME_SYNC.md
docs/stats/CONDITION_DERIVATIONS.md
docs/TOKEN_PLAYER_ASSIGNMENT.md
```

Catalogue canonique Conditions : `docs/stats/CONDITIONS_MASTER_CATALOG_V1.md`.

## Principes obligatoires

- le sens d’un tracker est défini par le MJ ;
- une icône ne définit jamais une stat ;
- `skinId` est legacy ;
- Conditions et Trackers restent fonctionnellement indépendants ;
- les profils durables sont embarqués dans les métadonnées Owlbear ;
- l’assignation token→joueur vient du Core ;
- les permissions d’édition sont séparées de la visibilité ;
- langue et système viennent des préférences globales ;
- toute nouvelle chaîne visible doit exister en FR et EN ;
- une action Conditions ne doit jamais réveiller le Stat Dock ;
- plusieurs conditions doivent pouvoir rester actives simultanément.

## Structure utile

```text
src/features/stats/
  StatTrackerPage.tsx
  statTypes.ts
  statConstants.ts

  assets/
    icons/
    condition/Icon/

  background/
    setupStatBackground.ts

  components/
  context/
  hooks/
  i18n/
  services/
```

Services particulièrement importants :

```text
statRoomSettings.ts
statAssetPreload.ts
statPermissions.ts
statTrackerIcons.ts
statTokenSceneLinks.ts
statEmbeddedProfileActions.ts
statConditionCatalog.ts
statConditionContextActions.ts
statConditionInitiativeSync.ts
statConditionOverlayAutoSync.ts
statConditionOverlayObrSync.ts
statTokenOverlayObrSync.ts
statDockLayout.ts
statDockRender.ts
statDockTextMeasure.ts
statDockReconcile.ts
statDockSync.ts
statDockAutoSync.ts
statConditionBadgeLayout.ts
statDockOccupancy.ts
statTokenNameSettings.ts
statTokenNameOutline.ts
statTrackerSounds.ts
statTrackerSoundPolicy.ts
statTrackerSoundBroadcast.ts
statTokenSoundSettings.ts
statTrackerSoundCatalog.json
```

## Surfaces runtime

### Page Stats principale

La vue Stats est organisée en trois espaces MJ : Tokens, Presets, Réglages. Le joueur conserve la vue Tokens filtrée par permissions.

- Ajout de token uniquement via clic droit Owlbear ; pas d'ajout manuel ni compteur global.
- Recherche par nom, groupe ou assignation ; insensible aux accents. Résumé compact : type et joueur Core, ou MJ si non assigné (fallback profil ancien si métadonnée Core absente).
- En-tête repliable, bouton T pour le nom, + pour ajouter un tracker, indicateur de visibilité et menu d'actions. Diagnostics avancés uniquement à la demande ; anciennes prévisualisations non garanties fidèles au moteur actif.
- Les flèches haut/bas sont réservées au panneau MJ ; ordre persistant dans le profil, repris dans le menu rapide et par audience dans le dock.
- Grille : bar/counter/icon pleine largeur (3 cases), readonly/toggle une case. Conservation de la position de défilement lors des interactions.
- Presets : création, modification avec formulaire partagé, suppression rouge confirmée, réinitialisation confirmée. Ne pas écraser les trackers déjà instanciés.
- Maintenance et retrait du suivi confirmés. Retirer du suivi n'efface pas le profil ni les Conditions.

### Sous-menu Conditions

`?view=stats-conditions`

Recherche, tri alphabétique, activation/désactivation, édition ciblée, durée, visibilité, Description + Résumé règles.

### Sous-menu Stats

`?view=stats-trackers`

Modification rapide uniquement. Les actions d’administration restent dans la page principale.

### Sous-menu Tactical GM Suite

L’assignation token→joueur est gérée par le Core et reste disponible indépendamment du suivi Stats.

## Background permanent

`background/setupStatBackground.ts` doit fonctionner sans ouverture du popover principal.

Il gère notamment :

- menus contextuels ;
- préchargement PNG ;
- récepteur broadcast audio sur chaque client (GM, PLAYER, Cast) ;
- auto-sync Conditions ;
- resync du Stat Dock ;
- synchronisation durées Conditions ↔ Initiative ;
- résumé des permissions Context Menu.

## Réglages de room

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

## Types visuels trackers

```text
bar
counter
readonly
toggle
icon
```

Ne pas ajouter de sixième type sans chantier explicite.

## Permissions

Pour un joueur :

```text
token assigné au viewer
ET
canPlayerEdit == true
```

Toujours distinguer :

```text
canPlayerEdit
visibility
showOnToken
```

## Assignation joueur

Source Core :

```text
src/core/tokens/tokenPlayerAssignment.ts
```

Le profil Stats garde un miroir temporaire, mais ce miroir n’est pas la source de vérité.

## Conditions

Catalogue :

```text
DND5E   -> 15
PF2E    -> 42
GENERIC -> 0
```

L’ancien `statConditions.ts` n’est plus utilisé.

Les conditions dérivées distinguent `while-active` et `on-apply`.

## Overlay Conditions

Les Conditions conservent leur propre overlay de médaillons PNG, sans chiffre de niveau sur la scène. Leur moteur ne crée jamais le Stat Dock.

Depuis 0.3.87, `statConditionBadgeLayout.ts` calcule le placement ; `statDockOccupancy.ts` observe les objets Stats/nom réellement présents dans les scènes publique et locale. Le champ `dockSide` indique leur côté ; pour les éléments anciens, repli sur les réglages de salle.

| Occupation | Placement |
|---|---|
| Aucune | Couronne historique |
| Haut | Demi-cercle inférieur |
| Bas | Demi-cercle supérieur |
| Haut et bas | Colonnes latérales équilibrées |

Les couronnes/colonnes supplémentaires maintiennent les carrés d'icône séparés. Taille nominale : 0,2574 × diamètre du token / DPI ; exception pour un token très aplati avec deux côtés occupés, taille limitée à 80 % de sa hauteur physique. La couronne historique conserve ses 12 badges par anneau et offsets. L'auto-sync observe les changements de conditions, de géométrie et d'occupation, avec debounce de 120 ms et écritures sérialisées. Il ignore les modifications sans changement d'occupation.

## Stat Dock

Entrée publique : `statTokenOverlayObrSync.ts` → `statDockSync.ts` (depuis 0.3.67). Les anciens renderers V12–V23 sont historiques, non actifs.

- `statDockLayout.ts` : géométrie pure, lignes et audiences, échelle proportionnelle, limite de six trackers par payload d'audience, overflow +N.
- `statDockRender.ts` : objets Image hébergés, Text natifs et PATH pour les noms thématiques.
- `statDockTextMeasure.ts` : mesure de texte Canvas et tentative de mesure native via objets locaux transparents temporaires, cache borné ; fallback en cas d'échec.
- `statDockReconcile.ts` : signatures, diff, diagnostic des erreurs SDK ; IDs physiques de 57 caractères sous la limite 128, identité logique en métadonnées.
- `statDockSync.ts` et `statDockAutoSync.ts` : création de plans finaux, validation avant écriture, réconciliation des éléments existants, surveillance permanente côté MJ. Web Locks si disponibles et file locale en secours.

Les éléments sont attachés et verrouillés. Ne pas revenir à Label (screen-space), aux SVG data URL dynamiques ou aux mutations post-création de Text qui avaient provoqué des disparitions. Les cadres et jauges sont des images statiques ; les états inactifs emploient des PNG réellement désaturés. Les textes des valeurs simples utilisent une ligne AUTO et une espace insécable. La marge de plaque est calibrée empiriquement sur les captures, pas une mesure garantie au pixel.

Le nom du profil (`showNameOnToken`, défaut false) peut être affiché indépendamment, via T dans l'en-tête. S'il est du même côté que le dock, il est placé au-delà de toutes ses lignes ; sinon au bord du token. Un nom de token masqué reste local MJ. Voir la spécification visuelle et la consolidation.

- Valeurs fixes/modifiables : plaque dorée, icône et ligne native unique (Georgia 18, poids 700), titre facultatif, espace insécable avant valeur.
- Toggle : couleur d'accent actif, cadre neutre et PNG gris inactif ; titre masqué = carré icône seule.
- Barre : hauteur 50,4 unités (56 −10 %), jauge capsule, titre et valeur rapprochés de la jauge ; icône désaturée par paliers de 5 % selon current/max (21 variantes, 0 gris, 100 couleur). Titre facultatif, valeur et jauge conservées.
- Unités cumulatives : 1–6, écart logique 2 (anciennement 4), PNG gris inactifs ; aucun titre ou compteur dessiné.
- Espaces icône/contenu réduits de moitié ; ROW_GAP 1,25, AUDIENCE_GAP 0,5, correction des insets SVG ; marge cible 7,5 unités au bord visible, sécurité du trait intérieur et correction de surlargeur 73/270 au-delà de la référence CA 125 pour plaques simples. Ces dimensions sont des unités du moteur, pas des pixels écran fixes.
- Nom du token : bouton T, défaut masqué ; marge spécifique 1,125 × scale (−75 %), fond gris #40434a à 65 % facultatif. Sept polices classiques et huit thématiques : Almendra (Fantasy), Pirata One (Médiéval), Kaushan Script, Sacramento, Audiowide (SF), Creepster (Horreur), Black Ops One (Army), Rubik Dirt (Grunge). Tracés vectoriels latins, fallback Georgia si glyphe indisponible/complexité excessive/échec de chargement.

## Validation après code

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

La CI de la version fonctionnelle 0.3.93 est verte (46 tests, typecheck, build, upload, déploiement ; [run 47548241982](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47548241982)). Le checkpoint documentaire 0.3.94 n'ajoute pas de fonctionnalité. Une CI verte ne constitue pas un test de salle.

À valider en conditions réelles : refresh/scène/copies/retrait, absence de scintillement, zoom et tailles 0,5/1/2/3 cases, longues valeurs/noms, audiences (privé propriétaire à confirmer), overflow, persistance de l'ordre et du scroll, polices thématiques/accents/fond/positions, redistribution Conditions pendant l'apparition/disparition du dock, diffusion des sons MJ/joueurs/Cast et autoplay, respect des deux niveaux de mute. Les captures et retours utilisateur ont validé plusieurs ajustements de densité et d'interface, pas une matrice exhaustive.

Dette : retirer les anciens renderers seulement après recette ; nettoyage dernière copie ; traduction FR/EN des nouveaux libellés actuellement codés en français ; ligatures complexes des noms thématiques non prises en charge ; marge des plaques calibrée empiriquement. Calendar et Loot Table restent reportés.

## Audio

Audio livré depuis 0.3.89 ; diffusion de salle depuis 0.3.91, réglages par type depuis 0.3.93. 62 PNG effectifs, 63 WAV/MP3 originaux (deux variantes du cœur brisé, alternées). Le catalogue `statTrackerSoundCatalog.json` est exhaustif.

Préécoute du sélecteur d'icônes : locale, toujours disponible. Pour un changement effectif de valeur/état (bar, counter, readonly, toggle, icon), le son n'est joué que si `soundOnValueChange !== false` ET si `soundByTokenType[token.tokenType] === true`. La préférence individuelle est conservée dans les profils et presets. Les anciens trackers ont cette préférence active ; les catégories silencieuses restent silencieuses. Politique indisponible : silence dans les surfaces principales. Pas de lecture à l'hydratation, à la synchronisation ou lors d'un changement sans effet numérique.

Lecture locale immédiate puis `OBR.broadcast` destination REMOTE ; réception dans le background de chaque client, joueurs et Cast inclus, sans ouverture du panneau. Un ID d'événement + identifiant de connexion évitent les doublons ; aucun URL distant, nom ou valeur transmis. La variante est identique chez les destinataires. Le manifest demande autoplay. Les restrictions navigateur et Cast restent à tester en salle. Attention : une stat privée/MJ dont les deux autorisations sonores sont actives est audible dans toute la salle ; désactiver son option si elle doit rester secrète.

Référence : `docs/stats/STAT_AUDIO_FEEDBACK_V1.md`, journal `docs/journal/2026-12-05.md`.
