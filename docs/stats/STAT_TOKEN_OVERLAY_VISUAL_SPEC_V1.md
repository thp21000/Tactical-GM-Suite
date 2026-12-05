# STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1

> Statut : **direction visuelle validée / implémentation active, stabilisation technique en cours**  
> Date de remise à niveau : **5 décembre 2026**  
> Portée : affichage des **trackers Stats sur les tokens Owlbear Rodeo uniquement**.  
> Hors périmètre : Conditions, édition directe depuis le token, automatisation de règles.

---

# 1. Objectif

Le Stat Dock remplace l’ancien affichage Stats basé sur un label texte unique par un rendu graphique compact et lisible.

Principes validés :

- tous les trackers visibles d’un token appartiennent à **une seule zone Stats** ;
- cette zone est centrée **au-dessus ou au-dessous du token** ;
- aucun tracker Stats n’est placé en cercle ;
- l’affichage est strictement informatif ;
- aucun bouton `+/-`, drag ou contrôle interactif sur la scène ;
- Conditions reste un overlay totalement séparé ;
- le rendu doit être compact sur une battlemap chargée ;
- les icônes PNG actuelles sont réutilisées ;
- l’accent vient de `statTrackerIcons.ts`, jamais d’une analyse automatique du PNG.

Le modèle conserve ses cinq types et ajoute `showTitleOnToken` et `soundOnValueChange`.

---

# 2. Mapping des types techniques

```ts
"bar" | "counter" | "readonly" | "toggle" | "icon"
```

Ils produisent quatre familles visuelles :

| Type technique | Rendu token |
|---|---|
| `readonly` | Valeur simple |
| `counter` | Valeur simple |
| `toggle` | Toggle visuel |
| `bar` | Barre à valeur max |
| `icon` | Répétition d’icônes |

`readonly` et `counter` restent fonctionnellement différents dans l’interface Stats ; ils partagent seulement le même rendu sur token.

---

# 3. Données utilisées

Le dock dérive directement des champs existants :

```ts
name
visualType
iconId
current
max
value
enabled
visibility
canPlayerEdit
showOnToken
showTitleOnToken
```

Règles :

- `showOnToken === false` exclut le tracker ;
- `visibility` pilote l’audience ;
- `canPlayerEdit` n’a aucun effet visuel sur la scène ;
- aucune valeur métier n’est dupliquée dans l’overlay ;
- l’ordre visuel suit `token.trackers`.

---

# 4. Zone unique — Stat Dock

Le Stat Dock :

- est centré sur `bounds.center.x` ;
- est ancré en `top` ou `bottom` ;
- reste attaché au token Owlbear ;
- est verrouillé et non interactif ;
- grandit par lignes ;
- ne crée jamais de couronne autour du token.

Réglage room :

```ts
tokenStatsPosition: "top" | "bottom"
```

Valeur par défaut : `top`.

Le réglage vit dans `statRoomSettings.ts`, version 2.

---

# 5. Échelle et zoom

Formule de base :

```ts
tokenScale = tokenDiameter / sceneDpi
```

avec :

```ts
tokenDiameter = max(bounds.width, bounds.height)
```

Les dimensions logiques du dock utilisent `tokenScale` :

- largeur/hauteur des badges ;
- icônes ;
- barres ;
- gaps ;
- distance au token ;
- tailles des primitives de scène utilisées pour le texte.

Invariants :

1. changer la taille réelle du token doit changer le dock dans la même proportion ;
2. zoomer/dézoomer la caméra ne doit jamais changer la proportion du texte par rapport aux plaques et au token.

Tests obligatoires : token 0,5 / 1 / 2 / 3 cases.

---

# 6. Direction artistique

Style : **dark fantasy compact**.

Le dock doit évoquer la planche de concept validée sans reproduire sa décoration lourde.

Éléments communs :

- plaque sombre ;
- double bordure bronze discrète ;
- petite tuile d’icône intégrée à gauche ;
- très peu d’espace vide ;
- texte compact et lisible ; les valeurs simples utilisent une ligne unifiée ;
- relief et ombre légers ;
- lisibilité prioritaire sur la décoration.

Assets actuels :

```text
public/assets/stats/stat-plate.svg
public/assets/stats/stat-plate-muted.svg
public/assets/stats/stat-unit.svg
public/assets/stats/stat-unit-muted.svg
```

---

# 7. Renderer A — Valeur simple

- Valeurs fixes/modifiables : plaque dorée, icône et ligne native unique (Georgia 18, poids 700), titre facultatif, espace insécable avant valeur.

La ligne native AUTO réunit le titre et la valeur, sans largeur séparée réservée aux chiffres. Les labels sont abrégés à 11 caractères (ellipsis) ; valeur intégrale. Le titre peut être masqué.

# 8. Renderer B — Toggle visuel

- Toggle : couleur d'accent actif, cadre neutre et PNG gris inactif ; titre masqué = carré icône seule.

Titre limité à 16 caractères. Aucun ON/OFF imprimé.

# 9. Renderer C — Barre à valeur max

- Barre : hauteur 50,4 unités (56 −10 %), jauge capsule, titre et valeur rapprochés de la jauge ; icône désaturée par paliers de 5 % selon current/max (21 variantes, 0 gris, 100 couleur). Titre facultatif, valeur et jauge conservées.

Ratio borné entre 0 et 1, max invalide traité par la normalisation. Accent défini par icône, non déduit de l'image.

# 10. Renderer D — Répétition d’icônes

- Unités cumulatives : 1–6, écart logique 2 (anciennement 4), PNG gris inactifs ; aucun titre ou compteur dessiné.

Ce type n'est pas une Condition.

# 11. Layout du dock

L’ordre respecte `token.trackers`.

Placement :

- Valeur simple : partage une ligne ;
- Toggle : partage une ligne ;
- Barre : ligne dédiée ;
- Icône cumulative : largeur naturelle, ligne dédiée si nécessaire.

Le renderer actuel groupe jusqu’à trois petits éléments sur une ligne.

Gaps : courts et réguliers. La zone doit rester dense.

Les lignes supplémentaires se développent à l’opposé du token :

- position `top` : elles montent ;
- position `bottom` : elles descendent.

---

# 12. Overflow

Limite actuelle :

```text
6 trackers visibles
```

Au-delà :

```text
+N
```

Le `+N` compte les trackers masqués par overflow, pas les unités internes d’un tracker `icon`.

---

# 13. Visibilité et audiences

Audiences :

```text
public
private
gm
```

Les règles existantes restent valides.

`showOnToken` est indépendant de `visibility` et de `canPlayerEdit`.

Le dock doit rester visuellement une seule zone même si les items réels sont répartis entre `OBR.scene.items` et `OBR.scene.local`.

---

# 14. Architecture d’implémentation

Entrée publique : `statTokenOverlayObrSync.ts` → `statDockSync.ts` (depuis 0.3.67). Les anciens renderers V12–V23 sont historiques, non actifs.

- `statDockLayout.ts` : géométrie pure, lignes et audiences, échelle proportionnelle, limite de six trackers par payload d'audience, overflow +N.
- `statDockRender.ts` : objets Image hébergés, Text natifs et PATH pour les noms thématiques.
- `statDockTextMeasure.ts` : mesure de texte Canvas et tentative de mesure native via objets locaux transparents temporaires, cache borné ; fallback en cas d'échec.
- `statDockReconcile.ts` : signatures, diff, diagnostic des erreurs SDK ; IDs physiques de 57 caractères sous la limite 128, identité logique en métadonnées.
- `statDockSync.ts` et `statDockAutoSync.ts` : création de plans finaux, validation avant écriture, réconciliation des éléments existants, surveillance permanente côté MJ. Web Locks si disponibles et file locale en secours.

Les éléments sont attachés et verrouillés. Ne pas revenir à Label (screen-space), aux SVG data URL dynamiques ou aux mutations post-création de Text qui avaient provoqué des disparitions. Les cadres et jauges sont des images statiques ; les états inactifs emploient des PNG réellement désaturés. Les textes des valeurs simples utilisent une ligne AUTO et une espace insécable. La marge de plaque est calibrée empiriquement sur les captures, pas une mesure garantie au pixel.

Le nom du profil (`showNameOnToken`, défaut false) peut être affiché indépendamment, via T dans l'en-tête. S'il est du même côté que le dock, il est placé au-delà de toutes ses lignes ; sinon au bord du token. Un nom de token masqué reste local MJ. Voir la spécification visuelle et la consolidation.

# 15. Décision technique sur le texte Owlbear

Label est historiquement screen-space et inadapté au zoom du dock. Text natif est utilisé sans mutation de layer/zIndex post-création ; lignes AUTO et mesure locale temporaire avec fallback. Les polices thématiques du nom utilisent PATH, pas un Label.

# 16. Empilement actuel

Les objets sont créés dans leur état final sur ATTACHMENT. Plaques à zIndex négatif, icônes et jauges devant les plaques, textes natifs non mutés. Les anciennes règles V17.1 sont historiques. Voir `statDockRender.ts` pour l'ordre exact.

# 17. Historique des itérations utiles

Les numéros V12→V17 servent de traces de diagnostic, pas de versions produit publiques.

Principaux apprentissages :

- V12 : base géométrique et `Text` de scène utile ;
- essais suivants : amélioration des plaques, mais apparition de problèmes d’empilement ;
- Label : texte visible mais zoom incorrect ;
- changement de layer du `Text` : texte disparu ;
- mutation zIndex du `Text` après création : comportement non fiable ;
- V17.1 : conserver le `Text` intact et reculer uniquement les éléments graphiques.

Ne pas réintroduire un renderer `Label` global pour résoudre un problème d’empilement : cela réintroduirait le bug de zoom déjà confirmé en vidéo.

---

# 18. État de validation

La CI de la version fonctionnelle 0.3.93 est verte (46 tests, typecheck, build, upload, déploiement ; [run 47548241982](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47548241982)). Le checkpoint documentaire 0.3.94 n'ajoute pas de fonctionnalité. Une CI verte ne constitue pas un test de salle.

À valider en conditions réelles : refresh/scène/copies/retrait, absence de scintillement, zoom et tailles 0,5/1/2/3 cases, longues valeurs/noms, audiences (privé propriétaire à confirmer), overflow, persistance de l'ordre et du scroll, polices thématiques/accents/fond/positions, redistribution Conditions pendant l'apparition/disparition du dock, diffusion des sons MJ/joueurs/Cast et autoplay, respect des deux niveaux de mute. Les captures et retours utilisateur ont validé plusieurs ajustements de densité et d'interface, pas une matrice exhaustive.

Dette : retirer les anciens renderers seulement après recette ; nettoyage dernière copie ; traduction FR/EN des nouveaux libellés actuellement codés en français ; ligatures complexes des noms thématiques non prises en charge ; marge des plaques calibrée empiriquement. Calendar et Loot Table restent reportés.

# 19. Séparation avec Conditions

Les Conditions conservent leur propre overlay de médaillons PNG, sans chiffre de niveau sur la scène. Leur moteur ne crée jamais le Stat Dock.

Depuis 0.3.87, `statConditionBadgeLayout.ts` calcule le placement ; `statDockOccupancy.ts` observe les objets Stats/nom réellement présents dans les scènes publique et locale. Le champ `dockSide` indique leur côté ; pour les éléments anciens, repli sur les réglages de salle.

| Occupation | Placement |
|---|---|
| Aucune | Couronne historique |
| Haut | Demi-cercle inférieur |
| Bas | Demi-cercle supérieur |
| Haut et bas | Colonnes latérales équilibrées |

Les couronnes/colonnes supplémentaires maintiennent les carrés d'icône séparés. Taille nominale : 0,2574 × diamètre du token / DPI ; exception pour un token très aplati avec deux côtés occupés, taille limitée à 80 % de sa hauteur physique. La couronne historique conserve ses 12 badges par anneau et offsets. L'auto-sync observe les changements de conditions, de géométrie et d'occupation, avec debounce de 120 ms et écritures sérialisées. Il ignore les modifications sans changement d'occupation.

# 20. Références

- `PROJECT_CONTEXT.md`
- `docs/ARCHITECTURE.md`
- `docs/stats/README.md`
- `docs/features/STATS_V2_SPEC.md`
- `src/features/stats/services/statTokenOverlayObrSync.ts`
- `src/features/stats/services/statTokenOverlayObrSyncV12.ts`
- `src/features/stats/services/statTokenOverlayObrSyncV17.ts`
- `src/features/stats/services/statRoomSettings.ts`

# 21. Géométrie compacte et nom du token

- Espaces icône/contenu réduits de moitié ; ROW_GAP 1,25, AUDIENCE_GAP 0,5, correction des insets SVG ; marge cible 7,5 unités au bord visible, sécurité du trait intérieur et correction de surlargeur 73/270 au-delà de la référence CA 125 pour plaques simples. Ces dimensions sont des unités du moteur, pas des pixels écran fixes.
- Nom du token : bouton T, défaut masqué ; marge spécifique 1,125 × scale (−75 %), fond gris #40434a à 65 % facultatif. Sept polices classiques et huit thématiques : Almendra (Fantasy), Pirata One (Médiéval), Kaushan Script, Sacramento, Audiowide (SF), Creepster (Horreur), Black Ops One (Army), Rubik Dirt (Grunge). Tracés vectoriels latins, fallback Georgia si glyphe indisponible/complexité excessive/échec de chargement.
