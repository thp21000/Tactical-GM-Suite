# Stats — Documentation technique et visuelle

> Mise à jour : **5 décembre 2026**.  
> Manifest cible de cette remise à niveau : **0.3.94**.

Ce dossier regroupe les documents de référence du module Stats et du sous-système Conditions.

Documents principaux :

```text
docs/stats/
  README.md
  STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md
  CONDITIONS_MASTER_CATALOG_V1.md
  CONDITIONS_RUNTIME_SYNC.md
  CONDITION_DERIVATIONS.md
  STAT_AUDIO_FEEDBACK_V1.md
  Prompt/
```

Le cahier des charges fonctionnel général reste `docs/features/STATS_V2_SPEC.md`.

---

## 1. Principes du module Stats

Un tracker est une donnée libre. Toujours séparer :

```text
sens utilisateur
type visuel
icône
valeur
permissions
visibilité
affichage sur token
```

L’icône ne définit jamais la sémantique du tracker.

Exemple valide :

```text
Nom       = Munitions
Type      = Barre
Icône     = body_heart
Current   = 12
Max       = 20
```

Le système doit l’accepter même si l’association paraît atypique.

## 2. Types techniques

```text
bar
counter
readonly
toggle
icon
```

Dans l’interface Stats principale :

- `bar` : current/max, valeur modifiable, drag, calcul inline ;
- `counter` : valeur modifiable, contrôles `-5/-1/+1/+5` ;
- `readonly` : indicateur fixe sans contrôles rapides, valeur toujours éditable ;
- `toggle` : actif en couleur, inactif désaturé ;
- `icon` : 1 à 6 unités cumulatives.

Les `readonly` et `toggle` peuvent être regroupés jusqu’à trois par ligne dans l’interface normale.

Calcul inline :

```text
12
+3
-2
*2
x2
×2
/2
÷2
```

## 3. Bibliothèque d’icônes Trackers

Runtime :

```text
src/features/stats/assets/icons/
  Corps & Protection/
  Arcane & Combat/
  Ressources & Richesses/
  Objets & Marques/
```

Les catégories servent uniquement au classement.

La couleur d’accent est déclarée dans `services/statTrackerIcons.ts`. Elle ne doit pas être déduite automatiquement du PNG.

## 4. Persistance

Le profil Stats durable est embarqué dans les métadonnées du token Owlbear.

Il contient notamment :

- trackers ;
- conditions ;
- assignation miroir ;
- type ;
- groupe ;
- notes ;
- timestamps ;
- état `isTracked`.

Retirer un token du Stat Tracker conserve son profil. Réajouter doit restaurer la configuration.

## 5. Assignation joueur

La source de vérité n’est plus dans Stats.

Service Core :

```text
src/core/tokens/tokenPlayerAssignment.ts
```

Un token peut être lié à un joueur sans être ajouté au Stat Tracker.

Le sous-menu `Tactical GM Suite` permet :

```text
Ajouter/Retirer du Stat Tracker
Lié à personne / Lié à <joueur>
```

Stats utilise cette assignation pour ses permissions et garde un miroir temporaire dans le profil.

Voir `docs/TOKEN_PLAYER_ASSIGNMENT.md`.

## 6. Réglages de room Stats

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

## 7. Menu Stats rapide

Le Context Menu Stats est une interface de changement rapide.

Il ne contient pas :

- Modifier ;
- Supprimer ;
- Afficher/Masquer sur token.

Pour un joueur :

- le token doit lui être assigné ;
- seuls les trackers `canPlayerEdit = true` sont présentés.

Toujours distinguer :

```text
canPlayerEdit
visibility
showOnToken
```

## 8. Conditions — catalogue canonique

Assets :

```text
src/features/stats/assets/condition/Icon/
```

Catalogue :

```text
src/features/stats/services/statConditionCatalog.ts
```

Contenu :

```text
DND5E   -> 15
PF2E    -> 42
GENERIC -> 0 actuellement
```

Le runtime n’utilise plus l’ancien catalogue ni les aliases de transition.

## 9. Conditions — interaction

Flux :

```text
clic droit token
→ Conditions
→ recherche / liste
→ activation, désactivation ou édition
```

Comportements :

- liste triée alphabétiquement selon la langue active ;
- plusieurs conditions simultanées ;
- modification d’une condition active sans toucher aux autres ;
- hover sur icône/texte utile, pas sur toute la largeur vide ;
- hover avec Description + Résumé règles du système actif ;
- durées Manuelle/Rounds/Rencontre/Repos.

L’accès joueur au menu Conditions est contrôlé par `allowPlayerConditions` et reste désactivé par défaut.

## 10. Conditions dérivées

Voir `CONDITION_DERIVATIONS.md`.

Deux modes :

```text
while-active
on-apply
```

`while-active` maintient la condition secondaire tant que la source existe.

`on-apply` ajoute la condition au moment de l’activation puis la laisse devenir indépendante.

Les cas circonstanciels restent manuels.

## 11. Overlay Conditions

Les Conditions conservent leur propre overlay de médaillons PNG, sans chiffre de niveau sur la scène. Leur moteur ne crée jamais le Stat Dock.

Depuis 0.3.87, `statConditionBadgeLayout.ts` calcule le placement ; `statDockOccupancy.ts` observe les objets Stats/nom réellement présents dans les scènes publique et locale. Le champ `dockSide` indique leur côté ; pour les éléments anciens, repli sur les réglages de salle.

| Occupation | Placement |
|---|---|
| Aucune | Couronne historique |
| Haut | Demi-cercle inférieur |
| Bas | Demi-cercle supérieur |
| Haut et bas | Colonnes latérales équilibrées |

Les couronnes/colonnes supplémentaires maintiennent les carrés d'icône séparés. Taille nominale : 0,2574 × diamètre du token / DPI ; exception pour un token très aplati avec deux côtés occupés, taille limitée à 80 % de sa hauteur physique. La couronne historique conserve ses 12 badges par anneau et offsets. L'auto-sync observe les changements de conditions, de géométrie et d'occupation, avec debounce de 120 ms et écritures sérialisées. Il ignore les modifications sans changement d'occupation.

## 12. Préchargement

Le background précharge les PNG dès que Owlbear est prêt :

1. Conditions ;
2. Trackers ;
3. concurrence limitée.

Le Stat Dock peut ensuite être reconstruit depuis les profils embarqués pour éviter qu’un overlay incomplet reste affiché.

---

# 13. Stat Dock — direction visuelle

- Valeurs fixes/modifiables : plaque dorée, icône et ligne native unique (Georgia 18, poids 700), titre facultatif, espace insécable avant valeur.
- Toggle : couleur d'accent actif, cadre neutre et PNG gris inactif ; titre masqué = carré icône seule.
- Barre : hauteur 50,4 unités (56 −10 %), jauge capsule, titre et valeur rapprochés de la jauge ; icône désaturée par paliers de 5 % selon current/max (21 variantes, 0 gris, 100 couleur). Titre facultatif, valeur et jauge conservées.
- Unités cumulatives : 1–6, écart logique 2 (anciennement 4), PNG gris inactifs ; aucun titre ou compteur dessiné.
- Espaces icône/contenu réduits de moitié ; ROW_GAP 1,25, AUDIENCE_GAP 0,5, correction des insets SVG ; marge cible 7,5 unités au bord visible, sécurité du trait intérieur et correction de surlargeur 73/270 au-delà de la référence CA 125 pour plaques simples. Ces dimensions sont des unités du moteur, pas des pixels écran fixes.
- Nom du token : bouton T, défaut masqué ; marge spécifique 1,125 × scale (−75 %), fond gris #40434a à 65 % facultatif. Sept polices classiques et huit thématiques : Almendra (Fantasy), Pirata One (Médiéval), Kaushan Script, Sacramento, Audiowide (SF), Creepster (Horreur), Black Ops One (Army), Rubik Dirt (Grunge). Tracés vectoriels latins, fallback Georgia si glyphe indisponible/complexité excessive/échec de chargement.

Voir `STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md`.

## 14. Assets du Stat Dock

`public/assets/stats/` et `dock-v1/` généré ; PNG couleur/gris/saturation, cadres, jauges, contours de polices et fond de nom. Voir consolidation.

## 15. Renderer actif

Entrée publique : `statTokenOverlayObrSync.ts` → `statDockSync.ts` (depuis 0.3.67). Les anciens renderers V12–V23 sont historiques, non actifs.

- `statDockLayout.ts` : géométrie pure, lignes et audiences, échelle proportionnelle, limite de six trackers par payload d'audience, overflow +N.
- `statDockRender.ts` : objets Image hébergés, Text natifs et PATH pour les noms thématiques.
- `statDockTextMeasure.ts` : mesure de texte Canvas et tentative de mesure native via objets locaux transparents temporaires, cache borné ; fallback en cas d'échec.
- `statDockReconcile.ts` : signatures, diff, diagnostic des erreurs SDK ; IDs physiques de 57 caractères sous la limite 128, identité logique en métadonnées.
- `statDockSync.ts` et `statDockAutoSync.ts` : création de plans finaux, validation avant écriture, réconciliation des éléments existants, surveillance permanente côté MJ. Web Locks si disponibles et file locale en secours.

Les éléments sont attachés et verrouillés. Ne pas revenir à Label (screen-space), aux SVG data URL dynamiques ou aux mutations post-création de Text qui avaient provoqué des disparitions. Les cadres et jauges sont des images statiques ; les états inactifs emploient des PNG réellement désaturés. Les textes des valeurs simples utilisent une ligne AUTO et une espace insécable. La marge de plaque est calibrée empiriquement sur les captures, pas une mesure garantie au pixel.

Le nom du profil (`showNameOnToken`, défaut false) peut être affiché indépendamment, via T dans l'en-tête. S'il est du même côté que le dock, il est placé au-delà de toutes ses lignes ; sinon au bord du token. Un nom de token masqué reste local MJ. Voir la spécification visuelle et la consolidation.

## 16. Historique

V12–V23 sont des traces de diagnostic. Le moteur consolidé depuis 0.3.67 les remplace. Voir `STAT_DOCK_CONSOLIDATION.md`.

## 17. Validation

La CI de la version fonctionnelle 0.3.93 est verte (46 tests, typecheck, build, upload, déploiement ; [run 47548241982](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47548241982)). Le checkpoint documentaire 0.3.94 n'ajoute pas de fonctionnalité. Une CI verte ne constitue pas un test de salle.

À valider en conditions réelles : refresh/scène/copies/retrait, absence de scintillement, zoom et tailles 0,5/1/2/3 cases, longues valeurs/noms, audiences (privé propriétaire à confirmer), overflow, persistance de l'ordre et du scroll, polices thématiques/accents/fond/positions, redistribution Conditions pendant l'apparition/disparition du dock, diffusion des sons MJ/joueurs/Cast et autoplay, respect des deux niveaux de mute. Les captures et retours utilisateur ont validé plusieurs ajustements de densité et d'interface, pas une matrice exhaustive.

Dette : retirer les anciens renderers seulement après recette ; nettoyage dernière copie ; traduction FR/EN des nouveaux libellés actuellement codés en français ; ligatures complexes des noms thématiques non prises en charge ; marge des plaques calibrée empiriquement. Calendar et Loot Table restent reportés.

## 18. Accessibilité

Le son et la couleur ne sont jamais les seuls retours ; conserver valeur et contrôles accessibles, état et niveau Conditions lisibles dans les menus.

## 19. Références

- `../features/STATS_V2_SPEC.md`
- `STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md`
- `STAT_DOCK_CONSOLIDATION.md`
- `STAT_AUDIO_FEEDBACK_V1.md`
- `CONDITIONS_MASTER_CATALOG_V1.md`
- `CONDITIONS_RUNTIME_SYNC.md`
- `CONDITION_DERIVATIONS.md`
- `../journal/2026-12-05.md`
- `../../src/features/stats/README.md`

## 20. Interface et audio

La vue Stats est organisée en trois espaces MJ : Tokens, Presets, Réglages. Le joueur conserve la vue Tokens filtrée par permissions.

- Ajout de token uniquement via clic droit Owlbear ; pas d'ajout manuel ni compteur global.
- Recherche par nom, groupe ou assignation ; insensible aux accents. Résumé compact : type et joueur Core, ou MJ si non assigné (fallback profil ancien si métadonnée Core absente).
- En-tête repliable, bouton T pour le nom, + pour ajouter un tracker, indicateur de visibilité et menu d'actions. Diagnostics avancés uniquement à la demande ; anciennes prévisualisations non garanties fidèles au moteur actif.
- Les flèches haut/bas sont réservées au panneau MJ ; ordre persistant dans le profil, repris dans le menu rapide et par audience dans le dock.
- Grille : bar/counter/icon pleine largeur (3 cases), readonly/toggle une case. Conservation de la position de défilement lors des interactions.
- Presets : création, modification avec formulaire partagé, suppression rouge confirmée, réinitialisation confirmée. Ne pas écraser les trackers déjà instanciés.
- Maintenance et retrait du suivi confirmés. Retirer du suivi n'efface pas le profil ni les Conditions.

Audio livré depuis 0.3.89 ; diffusion de salle depuis 0.3.91, réglages par type depuis 0.3.93. 62 PNG effectifs, 63 WAV/MP3 originaux (deux variantes du cœur brisé, alternées). Le catalogue `statTrackerSoundCatalog.json` est exhaustif.

Préécoute du sélecteur d'icônes : locale, toujours disponible. Pour un changement effectif de valeur/état (bar, counter, readonly, toggle, icon), le son n'est joué que si `soundOnValueChange !== false` ET si `soundByTokenType[token.tokenType] === true`. La préférence individuelle est conservée dans les profils et presets. Les anciens trackers ont cette préférence active ; les catégories silencieuses restent silencieuses. Politique indisponible : silence dans les surfaces principales. Pas de lecture à l'hydratation, à la synchronisation ou lors d'un changement sans effet numérique.

Lecture locale immédiate puis `OBR.broadcast` destination REMOTE ; réception dans le background de chaque client, joueurs et Cast inclus, sans ouverture du panneau. Un ID d'événement + identifiant de connexion évitent les doublons ; aucun URL distant, nom ou valeur transmis. La variante est identique chez les destinataires. Le manifest demande autoplay. Les restrictions navigateur et Cast restent à tester en salle. Attention : une stat privée/MJ dont les deux autorisations sonores sont actives est audible dans toute la salle ; désactiver son option si elle doit rester secrète.
