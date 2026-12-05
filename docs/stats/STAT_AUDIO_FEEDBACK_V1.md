# STAT_AUDIO_FEEDBACK_V1

## Statut

Implémenté, état 0.3.93 au 5 décembre 2026 ; CI verte, validation réelle multi-client/Cast à terminer.

62 icônes PNG livrées, 63 fichiers WAV/MP3. Les 63 sujets historiques de prompts ne sont pas un inventaire des PNG. Les deux variantes du cœur brisé alternent. Le brief sonore historique ci-dessous reste une direction de production, pas une description des durées réellement mesurées.

## 1. Objectif

Chaque icône Stats peut posséder un son signature court.

Le son suit **l’icône choisie**, jamais la signification supposée de la stat.

Exemples :

- `body_heart` → battement doux ;
- `body_shield` → impact métallique mat ;
- `arcane_rune` → chime magique cristallin ;
- `arcane_sword` → résonance courte de lame ;
- `resource_vial` → verre + liquide discret ;
- `resource_coin` → tintement de pièce ;
- `object_gear` → clic mécanique ;
- `object_hourglass` → verre/sable discret.

Si le cœur représente des munitions, il conserve tout de même son son de cœur.

## 2. Décision de production

Règle :

> **1 son signature par icône.**

Ne pas créer un fichier différent pour chaque interaction.

Le même asset peut être utilisé pour :

- clic ;
- augmentation ;
- diminution ;
- toggle ON ;
- toggle OFF.

Une légère variation runtime peut différencier les interactions.

Avec la bibliothèque actuelle, le plafond documentaire devient potentiellement :

```text
62 icônes livrées
63 fichiers audio livrés
```

Seuls les sons réellement produits/intégrés doivent être chargés.

## 3. Variations runtime

Un son signature par icône, sauf cœur brisé (2 variantes alternées). Les événements click/increase/decrease/toggle utilisent la même signature ; pas de variation de pitch ou volume implémentée. La préécoute est locale, les changements effectifs diffusés selon la politique. Le drag est joué à la validation du geste, pas à chaque mouvement.

## 4. Brief sonore

Chaque son doit être :

- original ;
- court ;
- propre ;
- fantasy/tactique ;
- évocateur de l’objet visuel ;
- adapté aux répétitions ;
- sans voix ;
- sans musique ;
- sans ambiance longue ;
- sans sample protégé ;
- non agressif.

Durée cible :

```text
80 à 450 ms
```

Exception acceptable : jusqu’à environ 600 ms pour un matériau qui en a besoin.

## 5. Direction générale

Ambiance :

- interface RPG fantasy ;
- tactile ;
- premium mais sobre ;
- non cartoon ;
- non arcade ;
- non « reward spam » mobile.

Le son accompagne l’action sans dominer la table.

## 6. Registre actif

`statTrackerSoundCatalog.json` mappe chaque ID d'icône aux fichiers originaux. `statTrackerSoundAssets.ts` définit le nom public ASCII `<iconId>-<n>.<wav|mp3>`. Le test compare les ensembles réels d'icônes et de sons.

## 7. Arborescence active

`src/features/stats/assets/Sound/` : originaux organisés par catégorie et icône. `scripts/generate-stat-sounds.mjs` copie sans conversion dans `public/assets/stats/sounds-v1/` au predev/prebuild. Les caractères # des originaux causaient 63 UNRESOLVED_IMPORT Vite en 0.3.89 ; contournement livré 0.3.90. Le cache est versionné avec le SHA de compilation.

## 8. Service runtime actif

Audio livré depuis 0.3.89 ; diffusion de salle depuis 0.3.91, réglages par type depuis 0.3.93. 62 PNG effectifs, 63 WAV/MP3 originaux (deux variantes du cœur brisé, alternées). Le catalogue `statTrackerSoundCatalog.json` est exhaustif.

Préécoute du sélecteur d'icônes : locale, toujours disponible. Pour un changement effectif de valeur/état (bar, counter, readonly, toggle, icon), le son n'est joué que si `soundOnValueChange !== false` ET si `soundByTokenType[token.tokenType] === true`. La préférence individuelle est conservée dans les profils et presets. Les anciens trackers ont cette préférence active ; les catégories silencieuses restent silencieuses. Politique indisponible : silence dans les surfaces principales. Pas de lecture à l'hydratation, à la synchronisation ou lors d'un changement sans effet numérique.

Lecture locale immédiate puis `OBR.broadcast` destination REMOTE ; réception dans le background de chaque client, joueurs et Cast inclus, sans ouverture du panneau. Un ID d'événement + identifiant de connexion évitent les doublons ; aucun URL distant, nom ou valeur transmis. La variante est identique chez les destinataires. Le manifest demande autoplay. Les restrictions navigateur et Cast restent à tester en salle. Attention : une stat privée/MJ dont les deux autorisations sonores sont actives est audible dans toute la salle ; désactiver son option si elle doit rester secrète.

Services : `statTrackerSounds.ts`, `statTrackerSoundPolicy.ts`, `statTrackerSoundBroadcast.ts`, `statTokenSoundSettings.ts`. Le récepteur valide les IDs de catalogue et variantes, cache de 512 événements par récepteur, sans replay ni rebroadcast.

## 9. Événements logiques

Préécoute locale au clic sur icône, changements effectifs des valeurs/max des barres et unités, valeur des compteurs/fixes, état du toggle. Pas de son sur édition sans changement de valeur, type modifié, hydratation ou synchronisation. Les deux surfaces utilisent StatTrackerCard.

## 10. Réglages actifs et futurs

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

Le volume par utilisateur et un mute global d'écoute ne sont pas encore implémentés. Le paramètre de catégorie est un verrou global sur l'émission, pas une préférence de réception individuelle.

## 11. Fallback

Si le son manque :

```text
silence
```

Pas de son générique sans rapport.

L’interaction visuelle continue de fonctionner.

## 12. Accessibilité

L’audio n’est jamais la seule confirmation.

Interdits :

- boucle ;
- battement permanent ;
- hum magique permanent ;
- ambiance continue ;
- gros impact ;
- aigu agressif ;
- volume surprenant.

## 13. Performance

Chargement des sons à la demande via Audio, une lecture active par document ; nouvelle lecture interrompt la précédente. Pas de préchargement massif, pas de streaming continu. Fichiers originaux conservés sans compression supplémentaire. Le build 0.3.90 a réussi, publication Pages HTTP 500 ensuite relancée ; ne pas assimiler cette erreur de service à une erreur de code.

## 14. Directions des huit références initiales

| Icône | ID | Direction |
|---|---|---|
| Cœur | `body_heart` | battement court, doux, grave |
| Bouclier | `body_shield` | tap métallique mat |
| Rune | `arcane_rune` | chime magique cristallin |
| Épée | `arcane_sword` | résonance de lame courte |
| Fiole | `resource_vial` | verre + léger liquide |
| Pièce | `resource_coin` | tintement bref |
| Engrenage | `object_gear` | clic mécanique compact |
| Sablier | `object_hourglass` | petit tick + sable très court |

## 15. Template de brief

```text
Créer un son UI original, court, fantasy RPG, pour l’icône Tactical GM Suite Stats : [NOM].

Le son doit évoquer : [CONCEPT].

Style :
feedback d’interface fantasy discret, tactile, propre, sobre et adapté à des utilisations répétées.

Durée :
environ [DURÉE].

Caractère :
[MATIÈRE / SENSATION].

À éviter :
voix, musique, ambiance, impact cinématographique, basses excessives, transitoire agressive, son arcade, son cartoon, longue réverbération, sample protégé.
```

## 16. Non-objectifs

Ne pas créer :

- plusieurs sons obligatoires par icône ;
- musique ;
- soundscape ;
- son basé sur le nom du tracker ;
- son basé sur le preset ;
- son persistant.

## 17. Documents liés

Documentation courante :

- `docs/stats/README.md`
- `docs/features/STATS_V2_SPEC.md`
- `docs/stats/Prompt/INDEX_48_PROMPTS_ICONES.md`
- `docs/stats/Prompt/INDEX_EXTRA_PROMPTS_ICONES_V2.md`

Les anciennes références à `ICON_MASTER_PROMPT_V2.md` ou `ICON_RENDERING_IMPLEMENTATION_V1.md` ne correspondent plus à des fichiers présents dans le `main` courant ; ne pas les utiliser comme dépendances documentaires tant qu’ils ne sont pas recréés explicitement.

## 18. Validation

La CI de la version fonctionnelle 0.3.93 est verte (46 tests, typecheck, build, upload, déploiement ; [run 47548241982](https://github.com/thp21000/Tactical-GM-Suite/actions/runs/47548241982)). Le checkpoint documentaire 0.3.94 n'ajoute pas de fonctionnalité. Une CI verte ne constitue pas un test de salle.

À valider en conditions réelles : refresh/scène/copies/retrait, absence de scintillement, zoom et tailles 0,5/1/2/3 cases, longues valeurs/noms, audiences (privé propriétaire à confirmer), overflow, persistance de l'ordre et du scroll, polices thématiques/accents/fond/positions, redistribution Conditions pendant l'apparition/disparition du dock, diffusion des sons MJ/joueurs/Cast et autoplay, respect des deux niveaux de mute. Les captures et retours utilisateur ont validé plusieurs ajustements de densité et d'interface, pas une matrice exhaustive.

Dette : retirer les anciens renderers seulement après recette ; nettoyage dernière copie ; traduction FR/EN des nouveaux libellés actuellement codés en français ; ligatures complexes des noms thématiques non prises en charge ; marge des plaques calibrée empiriquement. Calendar et Loot Table restent reportés.
