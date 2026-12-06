# PROJECT_CONTEXT

> Document de contexte opérationnel — Tactical GM Suite  
> Dernière remise à niveau : **5 décembre 2026**.  
> Version du manifest après cette remise à niveau : **0.3.94**.

Ce fichier décrit l’état réel du produit, les décisions stabilisées, les frontières d’architecture, les points ouverts et l’historique nécessaire pour reprendre le projet sans reconstruire le contexte depuis les conversations précédentes.

---

# Projet

**Nom :** Tactical GM Suite  
**Type :** extension modulaire Owlbear Rodeo  
**Dépôt :** `thp21000/Tactical-GM-Suite`

Objectif : regrouper plusieurs outils tactiques pour MJ dans une seule extension, sans transformer Owlbear Rodeo en système entièrement automatisé. Le MJ garde la maîtrise des règles, des données et de la manière de jouer.

Modules actifs :

1. Core / Dashboard
2. Initiative Tracker
3. Distance / Déplacement / Portée
4. Stat Tracker / Conditions

Modules reportés tant qu’aucun chantier explicite ne les ouvre :

5. Calendar
6. Loot Table

---

# URLs et stack

Dépôt :

```text
https://github.com/thp21000/Tactical-GM-Suite
```

GitHub Pages :

```text
https://thp21000.github.io/Tactical-GM-Suite/
```

Manifest Owlbear :

```text
https://thp21000.github.io/Tactical-GM-Suite/manifest.json
```

Stack : React, TypeScript, Vite, Owlbear Rodeo SDK, lucide-react, CSS local, GitHub Pages et GitHub Actions.

Validation attendue après toute modification de code :

```bash
npm run typecheck
npm run build
```

Le workflow `.github/workflows/deploy-pages.yml` exécute ces validations avant le déploiement Pages.

---

# Versioning

Le dépôt garde encore une divergence historique :

```text
package.json          0.1.0
public/manifest.json  0.3.94
```

Le manifest est actuellement la version opérationnelle utilisée pour les modifications du projet. Toute modification réalisée directement sur `main` doit incrémenter ce numéro d’une unité.

Convention de versionnement décidée le 5 décembre 2026 : `MAJEUR.MINEUR.PATCH`, avec les deux derniers composants limités à 99 ; PATCH est toujours écrit sur deux chiffres. Au-delà de 99, reporter une unité au composant précédent et remettre le composant inférieur à zéro. Exemples : `0.3.98` → `0.3.99` → `0.4.00` → `0.4.01`. La série historique `0.3.100` à `0.3.108` correspond numériquement à `0.4.00` à `0.4.08` ; le correctif suivant est `0.4.09`. Ne pas réécrire les commits historiques.

Ne jamais déduire une version publiée depuis le nom d’un commit seul. Depuis 0.3.71, Dashboard affiche version manifest et SHA réel du build ; le dernier état fonctionnel est 0.3.93, CI vérifiée.

---

# Principes d’architecture

Le projet reste structuré autour de :

```text
src/core/
src/features/
src/shared/
src/i18n/
```

Règles non négociables :

- ne pas déplacer la logique métier dans `App.tsx` ;
- ne pas créer de dossier `utils` fourre-tout ;
- garder Initiative, Range, Trackers et Conditions comme domaines distincts ;
- toute intégration inter-module doit être volontaire, petite et documentée ;
- le code courant est la référence finale lorsqu’une doc historique contredit le runtime ;
- Calendar et Loot Table restent hors scope sans demande explicite.

---

# Préférences globales — langue et système

Le Core fournit :

```text
language   = fr | en
gameSystem = DND5E | PF2E | GENERIC
```

Valeurs par défaut :

```text
language   = fr
gameSystem = PF2E
```

Décisions :

- sélecteur de langue avec drapeau ;
- système actif avec indication visuelle claire ;
- traduction historique progressive ;
- toute nouvelle chaîne ou chaîne modifiée doit être fournie en FR et EN ;
- un module ne consomme `gameSystem` que s’il en a besoin ;
- Conditions utilise déjà cette préférence ;
- le futur Loot Table devra la réutiliser au lieu de recréer un réglage global.

Référence : `docs/LOCALIZATION_AND_SYSTEMS.md`.

---

# Assignation token → joueur

L’assignation d’un token à un joueur n’appartient plus à Stats.

Source de vérité :

```text
src/core/tokens/tokenPlayerAssignment.ts
```

Un token peut donc être lié à un joueur même s’il n’est pas ajouté au Stat Tracker.

Le clic droit expose un sous-menu `Tactical GM Suite` qui contient actuellement les actions rapides :

```text
Ajouter au Stat Tracker / Retirer du Stat Tracker
Lié à personne / Lié à <nom du joueur>
```

Le sous-menu est un embed Owlbear et doit se comporter comme les autres sous-menus : ouverture au survol, pas de rafraîchissement visuel continu, pas de logique de module dupliquée.

Stats conserve encore un miroir d’assignation dans son profil pour compatibilité avec les permissions actuelles, mais ce miroir n’est plus la source de vérité.

Référence : `docs/TOKEN_PLAYER_ASSIGNMENT.md`.

---

# Stat Tracker — principes fonctionnels

Un tracker est une donnée libre : ne jamais déduire sa sémantique du nom ou de l'icône. Cinq types : bar, counter, readonly, toggle, icon. Calculs normalisés et math inline (+, -, *, x, ×, /, ÷ ; division par zéro refusée).

La vue Stats est organisée en trois espaces MJ : Tokens, Presets, Réglages. Le joueur conserve la vue Tokens filtrée par permissions.

- Ajout de token uniquement via clic droit Owlbear ; pas d'ajout manuel ni compteur global.
- Recherche par nom, groupe ou assignation ; insensible aux accents. Résumé compact : type et joueur Core, ou MJ si non assigné (fallback profil ancien si métadonnée Core absente).
- En-tête repliable, bouton T pour le nom, + pour ajouter un tracker, indicateur de visibilité et menu d'actions. Diagnostics avancés uniquement à la demande ; anciennes prévisualisations non garanties fidèles au moteur actif.
- Les flèches haut/bas sont réservées au panneau MJ ; ordre persistant dans le profil, repris dans le menu rapide et par audience dans le dock.
- Grille : bar/counter/icon pleine largeur (3 cases), readonly/toggle une case. Conservation de la position de défilement lors des interactions.
- Presets : création, modification avec formulaire partagé, suppression rouge confirmée, réinitialisation confirmée. Ne pas écraser les trackers déjà instanciés.
- Maintenance et retrait du suivi confirmés. Retirer du suivi n'efface pas le profil ni les Conditions.

Options nouvelles : `showTitleOnToken` (true), `soundOnValueChange` (true), `showNameOnToken` sur profil (false).

# Stats — persistance et copies

Les profils sont persistés dans les métadonnées des tokens Owlbear.

Un profil embarque notamment :

- trackers ;
- conditions ;
- assignation miroir ;
- type ;
- groupe ;
- notes ;
- timestamps ;
- état `isTracked`.

`Retirer du Stat Tracker` désactive le suivi sans supprimer la configuration. Réajouter le token doit restaurer le profil.

Le modèle distingue l’ID canonique du profil et `sourceItemId` pour rester scene-aware et supporter les copies.

Point ouvert : vérifier la stratégie globale de garbage collection lorsqu’une dernière copie est supprimée de toutes les scènes.

---

# Conditions — catalogue et menu

Catalogue runtime :

```text
src/features/stats/services/statConditionCatalog.ts
```

Contenu :

```text
DND5E   -> 15 conditions D&D 5e 2014
PF2E    -> 42 conditions PF2e Remaster
GENERIC -> 0 condition actuellement
```

Le catalogue maître contient 46 concepts canoniques. L’ancien catalogue historique et les aliases de migration ne font plus partie du runtime.

Un token peut avoir des Conditions sans être suivi par Stats ; un profil dormant peut exister avec :

```text
isTracked = false
trackers = []
```

Le menu Conditions :

- utilise le système global ;
- est traduit FR/EN pour les parties migrées ;
- trie la liste alphabétiquement selon le libellé traduit ;
- supporte plusieurs conditions actives simultanément ;
- permet de désactiver ou éditer une condition active sans toucher aux autres ;
- affiche au hover la **Description** et le **Résumé règles** du système actif ;
- ancre le hover à la ligne réellement survolée.

Le hover ne doit se déclencher que sur le contenu utile de la ligne — icône ou texte — et non sur toute la largeur vide du bouton.

Durées disponibles : Manuelle, Rounds, Rencontre, Repos. Les durées Rounds/Rencontre utilisent Initiative lorsqu’une rencontre exploitable existe.

---

# Conditions dérivées

Le moteur de dérivation automatise uniquement les relations explicites et sûres.

Deux comportements existent :

```text
while-active
on-apply
```

`while-active` maintient une condition secondaire tant qu’au moins une source maître la maintient.

`on-apply` ajoute la condition au moment de l’activation du maître, puis la condition secondaire devient indépendante et peut être retirée manuellement.

Les relations circonstancielles ou dépendantes d’autres créatures restent manuelles.

Le moteur suit plusieurs sources et distingue une condition ajoutée manuellement d’une condition maintenue automatiquement.

Les conditions automatiques peuvent être indiquées `AUTO` dans le menu, mais aucun marquage supplémentaire n’est ajouté sur les badges autour du token.

Référence : `docs/stats/CONDITION_DERIVATIONS.md`.

---

# Conditions — affichage sur token

Les Conditions conservent leur propre overlay de médaillons PNG, sans chiffre de niveau sur la scène. Leur moteur ne crée jamais le Stat Dock.

Depuis 0.3.87, `statConditionBadgeLayout.ts` calcule le placement ; `statDockOccupancy.ts` observe les objets Stats/nom réellement présents dans les scènes publique et locale. Le champ `dockSide` indique leur côté ; pour les éléments anciens, repli sur les réglages de salle.

| Occupation | Placement |
|---|---|
| Aucune | Couronne historique |
| Haut | Demi-cercle inférieur |
| Bas | Demi-cercle supérieur |
| Haut et bas | Colonnes latérales équilibrées |

Les couronnes/colonnes supplémentaires maintiennent les carrés d'icône séparés. Taille nominale : 0,2574 × diamètre du token / DPI ; exception pour un token très aplati avec deux côtés occupés, taille limitée à 80 % de sa hauteur physique. La couronne historique conserve ses 12 badges par anneau et offsets. L'auto-sync observe les changements de conditions, de géométrie et d'occupation, avec debounce de 120 ms et écritures sérialisées. Il ignore les modifications sans changement d'occupation.

# Préchargement des assets

Le background permanent précharge les PNG dès `OBR.onReady` :

1. Conditions ;
2. Trackers ;
3. concurrence limitée.

Le but est de chauffer le cache navigateur avant l’ouverture des menus et overlays.

Après le préchargement, le background peut reconstruire les Stat Docks depuis les profils embarqués afin d’éviter qu’un overlay ancien ou incomplet reste affiché.

---

# Réglages Stats de room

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

# Stat Dock — direction visuelle validée

Le Stat Dock est l’affichage des trackers Stats sur la scène.

Principes validés :

- tous les trackers Stats d’un token sont regroupés dans **une seule zone** ;
- la zone est au-dessus ou au-dessous du token selon `tokenStatsPosition` ;
- aucun tracker Stats n’est placé en cercle ;
- l’overlay est strictement informatif : aucun bouton, aucun drag, aucun contrôle de données ;
- les Conditions restent totalement séparées ;
- le dock suit la taille réelle du token ;
- le zoom ne doit jamais modifier les proportions internes du dock par rapport au token.

Mapping visuel :

```text
readonly + counter -> Valeur simple : icône + nom + valeur
toggle             -> icône + nom, couleur/désaturation
bar                -> icône + nom + current/max + barre
icon               -> répétition de 1 à 6 tuiles actives/inactives
```

Assets de cadre actuels :

```text
public/assets/stats/stat-plate.svg
public/assets/stats/stat-plate-muted.svg
public/assets/stats/stat-unit.svg
public/assets/stats/stat-unit-muted.svg
```

Référence détaillée : `docs/stats/STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md`.

---

# Stat Dock — architecture runtime au 5 décembre 2026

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

# Audio Stats

Audio livré depuis 0.3.89 ; diffusion de salle depuis 0.3.91, réglages par type depuis 0.3.93. 62 PNG effectifs, 63 WAV/MP3 originaux (deux variantes du cœur brisé, alternées). Le catalogue `statTrackerSoundCatalog.json` est exhaustif.

Préécoute du sélecteur d'icônes : locale, toujours disponible. Pour un changement effectif de valeur/état (bar, counter, readonly, toggle, icon), le son n'est joué que si `soundOnValueChange !== false` ET si `soundByTokenType[token.tokenType] === true`. La préférence individuelle est conservée dans les profils et presets. Les anciens trackers ont cette préférence active ; les catégories silencieuses restent silencieuses. Politique indisponible : silence dans les surfaces principales. Pas de lecture à l'hydratation, à la synchronisation ou lors d'un changement sans effet numérique.

Lecture locale immédiate puis `OBR.broadcast` destination REMOTE ; réception dans le background de chaque client, joueurs et Cast inclus, sans ouverture du panneau. Un ID d'événement + identifiant de connexion évitent les doublons ; aucun URL distant, nom ou valeur transmis. La variante est identique chez les destinataires. Le manifest demande autoplay. Les restrictions navigateur et Cast restent à tester en salle. Attention : une stat privée/MJ dont les deux autorisations sonores sont actives est audible dans toute la salle ; désactiver son option si elle doit rester secrète.

# Menus contextuels permanents

Le background Owlbear fonctionne sans ouverture du popover principal.

Tokens compatibles : images sur `CHARACTER`, `MOUNT`, `PROP`.

Sous-menus actuels :

- `Tactical GM Suite` : assignation joueur + ajout/retrait Stat Tracker ;
- `Stats` : changement rapide des trackers ;
- `Conditions` : gestion des conditions.

Le menu rapide Stats n’expose pas les actions d’administration Modifier/Supprimer/Afficher sur token.

Pour un joueur, Stats dépend de l’assignation Core et de `canPlayerEdit`.

---

# Permissions

Toujours distinguer :

```text
canPlayerEdit
visibility
showOnToken
```

`canPlayerEdit` = droit de modifier la donnée.  
`visibility` = audience de scène.  
`showOnToken` = intention d’affichage dans le Stat Dock.

Ces concepts ne doivent jamais être fusionnés.

---

# Documentation de référence

Ordre recommandé :

1. `PROJECT_CONTEXT.md`
2. `docs/ARCHITECTURE.md`
3. `docs/LOCALIZATION_AND_SYSTEMS.md`
4. `docs/TOKEN_PLAYER_ASSIGNMENT.md`
5. `docs/features/STATS_V2_SPEC.md`
6. `docs/stats/README.md`
7. `docs/stats/STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md`
8. `docs/stats/CONDITIONS_MASTER_CATALOG_V1.md`
9. `docs/stats/CONDITIONS_RUNTIME_SYNC.md`
10. `docs/stats/CONDITION_DERIVATIONS.md`
11. `src/features/stats/README.md`

Le code courant reste la référence finale pour le comportement réel.

---

# Points ouverts / dette connue

La CI de la version fonctionnelle 0.3.93 est verte (46 tests, typecheck, build, upload, déploiement ; [run 47548241982](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47548241982)). Le checkpoint documentaire 0.3.94 n'ajoute pas de fonctionnalité. Une CI verte ne constitue pas un test de salle.

À valider en conditions réelles : refresh/scène/copies/retrait, absence de scintillement, zoom et tailles 0,5/1/2/3 cases, longues valeurs/noms, audiences (privé propriétaire à confirmer), overflow, persistance de l'ordre et du scroll, polices thématiques/accents/fond/positions, redistribution Conditions pendant l'apparition/disparition du dock, diffusion des sons MJ/joueurs/Cast et autoplay, respect des deux niveaux de mute. Les captures et retours utilisateur ont validé plusieurs ajustements de densité et d'interface, pas une matrice exhaustive.

Dette : retirer les anciens renderers seulement après recette ; nettoyage dernière copie ; traduction FR/EN des nouveaux libellés actuellement codés en français ; ligatures complexes des noms thématiques non prises en charge ; marge des plaques calibrée empiriquement. Calendar et Loot Table restent reportés.

# Journal de session / historique détaillé

Cette section doit rester suffisamment précise pour qu’une prochaine session comprenne non seulement ce qui existe, mais aussi pourquoi certaines décisions techniques ont été prises.

## 22 juin 2026 — fondation de la suite

Mise en place du Core/Dashboard, de l’architecture modulaire et de l’ordre de développement. Initiative, Range puis Stats sont ouverts comme modules séparés. Calendar et Loot Table sont explicitement reportés.

## 2 septembre 2026 — refonte majeure Stats

- modernisation de la modale Ajouter/Modifier tracker ;
- bibliothèque PNG classée en quatre catégories ;
- suppression progressive du concept de skin actif ;
- stabilisation des cinq types techniques ;
- presets, profils embarqués, copies de token, permissions et menus rapides ;
- séparation entre page Stats opérationnelle et synthèse Dashboard.

## 3–4 septembre 2026 — langue, systèmes et Conditions canoniques

- fondation globale FR/EN ;
- préférence système D&D5e/PF2e/Générique ;
- drapeaux langue et indicateur visuel du système sélectionné ;
- catalogue canonique Conditions : 15 D&D5e, 42 PF2e, union de 46 concepts ;
- suppression des anciennes références de conditions et de la transition legacy ;
- branchement des 46 PNG canoniques ;
- hover Description + Résumé règles ;
- tri alphabétique ;
- plusieurs conditions actives simultanément ;
- couronne Conditions redimensionnée proportionnellement au token ;
- suppression du niveau sur les badges ;
- séparation stricte des overlays Stats et Conditions.

## 4 septembre 2026 — assignation joueur et menus contextuels

- déplacement du lien token→joueur hors de Stats vers le Core ;
- ajout du sous-menu `Tactical GM Suite` au clic droit ;
- action Ajouter/Retirer du Stat Tracker ;
- action `Lié à personne / Lié à <joueur>` ;
- comportement au survol harmonisé avec les autres sous-menus ;
- correction d’un rafraîchissement continu qui provoquait un clignotement du menu ;
- ajout du réglage MJ `allowPlayerConditions`, désactivé par défaut.

## 4–5 septembre 2026 — conditions dérivées

Un moteur de relations entre conditions est ajouté avec deux modes :

```text
while-active
on-apply
```

La règle essentielle est de ne pas rendre toute condition automatique « non désactivable ». Certaines conséquences sont seulement appliquées à l’activation, puis deviennent indépendantes. Les interactions circonstancielles restent manuelles.

## 5 septembre 2026 — conception du Stat Dock

La direction visuelle des indicateurs Stats sur token est redéfinie depuis zéro.

Décisions :

- tous les indicateurs Stats dans une seule zone ;
- position globale haut/bas ;
- aucun affichage en cercle ;
- aucun contrôle de données sur la scène ;
- quatre familles visuelles issues des cinq types techniques ;
- plaques dark-fantasy compactes avec icône forte et information courte ;
- `icon` = unités répétées actives/inactives, pas une Condition.

La spec `STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md` est créée puis implantée.

## 5 septembre 2026 — itérations techniques Stat Dock V12→V17.1

Le chantier a nécessité plusieurs itérations parce que les primitives Owlbear ne se comportent pas toutes de la même manière au zoom et lors d’une mutation après création.

### Première implantation

Le payload de l’overlay est enrichi pour conserver les vraies données des trackers au lieu de fabriquer un simple label texte. Le réglage `tokenStatsPosition` est ajouté aux paramètres de room.

### Problèmes identifiés

Les premiers rendus montrent successivement :

- plaques trop grandes et trop techniques ;
- textes microscopiques ;
- `Label` qui change de proportion avec le zoom ;
- contenu masqué par les plaques selon l’empilement ;
- `Text` qui disparaît lorsqu’il est déplacé de layer ou muté après création.

### Leçons stabilisées

- les Conditions n’ont pas ce problème car leur overlay est essentiellement image-based ;
- un `Label` n’est pas acceptable pour une donnée qui doit suivre l’échelle du token ;
- les vrais `Text` de scène sont nécessaires pour respecter le zoom ;
- la géométrie V12 est le point de départ le plus fiable ;
- ne pas modifier un objet `Text` après son ajout à la scène ;
- ordonner uniquement les objets graphiques derrière le texte.

### État V17.1

Le renderer public pointe sur `statTokenOverlayObrSyncV17`.

V17.1 :

- réutilise la création V12 ;
- laisse les `Text` natifs intacts ;
- garde tous les objets sur `ATTACHMENT` ;
- place uniquement plaques, shapes et icônes à des zIndex négatifs ;
- conserve la reconstruction du dock depuis le background après préchargement.

La géométrie graphique est nettement plus proche de la direction validée, mais le résultat texte + zoom + ordre d’affichage doit encore être confirmé en room avant de considérer ce chantier comme stabilisé.

## 5 septembre 2026 — checkpoint documentaire 0.3.47

Cette remise à niveau met en cohérence :

- `PROJECT_CONTEXT.md` ;
- `README.md` ;
- `docs/ARCHITECTURE.md` ;
- `docs/stats/README.md` ;
- `docs/stats/STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md`.

Le manifest est incrémenté de `0.3.46` à `0.3.47` dans le même commit documentaire.

## 5 décembre 2026 — refonte Stats, Stat Dock, Conditions, noms et audio (0.3.67–0.3.94)

28 commits fonctionnels/correctifs ou d'assets avant ce checkpoint. Le journal complet, avec chaque version, SHA, décision UX, incident de compilation et recette restante, est dans [`docs/journal/2026-12-05.md`](docs/journal/2026-12-05.md). Résumé : consolidation du renderer et IDs 57 caractères, normalisation numérique, ordre/scroll, compactage validé progressivement, titre facultatif, saturation de jauge, refonte Tokens/Presets/Réglages, assignation Core, édition presets, nom configurable et huit polices, placement adaptatif des Conditions, 62 icônes/63 sons, correction Vite, diffusion salle/Cast et politique par type de token. Dernière CI fonctionnelle 0.3.93 verte ; recette multi-client restante. Le commit documentaire incrémente le manifest à 0.3.94 sans changement runtime.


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


## Distance / Déplacement / Portée (0.4.14)

Les trois vues sont basées sur les instances suivies dans Stats de la scène courante. Configuration de mesure et de déplacement dans la métadonnée dédiée du token (range-token-profile), distincte des données Stats et Initiative ; retrait du suivi ne supprime pas le profil. Le background reconstruit uniquement les overlays locaux du MJ à partir des profils de tokens visibles et suivis. Ruban natif vers un point de carte fixe, trois contours de déplacement cumulés, aucune modification de position des tokens. Les origines/cibles sont sélectionnées depuis Tactical GM Suite ; les distances automatiques utilisent les tokens visibles, sans sélection manuelle. Portée simple en attendant un chantier dédié. Pas de pathfinding ni visibilité dynamique calculée. Ne pas replacer des menus contextuels autonomes ou des listes déroulantes de sélection.


### Correction de la source Range (0.4.15)

La référence précédente aux tokens suivis dans Stats est remplacée : les trois onglets Distance / Déplacement / Portée sont alimentés uniquement par les participants Initiative liés à un item dans la scène. Les overlays MJ ne concernent que les participants actifs dont l'item est visible. Les distances vers les autres tokens et les flèches utilisent le même filtre. Le profil de token reste indépendant et persistant. Le ruban utilise deux modes de placement et une flèche avec libellé central ; les flèches inter-participants ont leur propre activation enregistrée. Aucune nouvelle fonction avancée de portée.


### Portée par objets (0.4.17)

La vue Portée utilise désormais une bibliothèque de catégories/objets en métadonnées de salle (RANGE_STATE.reachCategories), modifiable par MJ dans une modale dédiée. Les objets équipés, leurs données et activations sont des instantanés persistants dans le profil du token, avec Poing/contact par défaut. Les six facteurs PF2e et le contact à une case sont calculés par reachModel ; couleurs identiques dans la liste des participants et sur les cercles locaux MJ. Les anciennes sélections origine/cibles sont maintenues dans les métadonnées mais ne filtrent plus la portée par objet. Le déplacement doit rester compact et entièrement repliable. Pas de calcul de trajectoire/ligne de vue.


### Outils tactiques du tour (0.4.18)

Pendant le combat, le participant actif est le focus par défaut des trois onglets Range et du ruban. Les trois raccourcis du MJ dans Initiative partagent des surcharges temporaires turnRange avec Range, liées au tour actuel. Les mutations Initiative invalident ces surcharges quand le tour change. Ne pas écrire les surcharges dans les métadonnées permanentes du token. Hors combat, le fonctionnement et la mémoire précédents restent disponibles.


### Visibilité des outils tactiques (0.4.20)

La restriction « overlays locaux MJ uniquement » est remplacée : chaque client reconstruit localement les overlays autorisés. Les sources PJ actives et visibles sont publiques pour tous les joueurs, sauf masquage Initiative ; les autres sources restent privées au MJ. Les cibles joueur sont les participants actifs visibles et non masqués. Résultats de portée PJ du tour dans Initiative et profils PJ dans Range consultables par les joueurs. Édition réservée au MJ. Ne pas traiter la visibilité explicite comme un calcul de ligne de vue dynamique.


### Synchronisation et permissions joueur (0.4.21)

Les modifications rapides Stats joueur doivent écrire le profil embarqué du token (pas le cache de salle), sur données fraîches, en contrôlant l'assignation Core et canPlayerEdit. Les profils embarqués propres priment sur les snapshots de salle. Seul le MJ écrit les données Stats de salle. Le background MJ réconcilie le Dock et les Conditions. Aucun overlay Stats/Conditions ne doit rester sur un item explicitement invisible : supprimer puis reconstruire à la réactivation sans supprimer les données. Le clic droit Stats est accessible aux joueurs liés aux tokens suivis, avec contrôle par tracker. Les contrôles Range du joueur sont limités à ses participants visibles actifs assignés par ID ; la bibliothèque et l'ajout/retrait d'objets restent MJ. Les raccourcis du tour utilisent des surcharges temporaires communes dans le profil token, ignorées si la clé/ID ne correspond pas et nettoyées par le MJ lors du changement de tour. Les anciens états de salle restent lisibles. Les overlays des PJ restent publics, ceux des non-PJ accessibles seulement au MJ et à leur joueur assigné. Les autorisations de l'extension ne remplacent pas les permissions natives Owlbear.


### Réduction du trafic temps réel (0.4.23)

Suite à des erreurs 4003 Rate limited signalées côté MJ : aucune publication Stats déclenchée par hydratation ou réception de métadonnées ; édition utilisateur seule, comparaison canonique du contenu room (hors updatedAt d'enveloppe), file d'écriture. Le background est l'unique renderer automatique du Stat Dock et des badges ; pas de reconstruction redondante depuis la page ou les menus rapides. Les badges sont mutés par lots et les reconstructions automatiques par source sont espacées. Les durées de conditions ne sont recalculées que si rencontre/round/composition change ; comparaison de contenu Initiative avant publication. Ne pas réintroduire un effet d'écriture sur simple lecture. Limite serveur exacte et cause en production non mesurées ; recette réelle prolongée nécessaire.
