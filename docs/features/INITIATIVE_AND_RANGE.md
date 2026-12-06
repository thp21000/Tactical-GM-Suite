# Initiative et outils tactiques — référence technique

Documentation de référence — version 0.4.73, 6 décembre 2026. Guide d'utilisation : [README](../../README.md). Architecture générale : [ARCHITECTURE](../ARCHITECTURE.md).

## Initiative

Le contexte de rencontre est stocké dans initiative-state (salle). Le profil initiative-profile sur item conserve nom, initiative, notes, groupId/groupName, isActive et isHiddenFromPlayers. Le type vient du profil Stats ; isDefeated vient des PV, pas du profil d'initiative permanent. Les Conditions sont lues depuis Stats. Les joueurs ne gèrent ni les scores, ni les tours, ni l'appartenance.

| Service | Rôle |
|---|---|
| initiativeEncounter.ts | Tri, blocs de groupe, navigation, début/fin, éligibilité |
| initiativeStorage.ts | Normalisation, abonnement dédoublonné, mutation sur état frais et file/verrou |
| initiativeSceneState.ts | Réconciliation des types/PV, retrait des tokens non suivis, synchronisation des profils/visibilité |
| initiativeTokenProfile.ts | Persistance, sauvegarde/restauration de visibilité d'origine |
| initiativeHealth.ts | Lecture des rôles et projection exacte/qualitative |
| initiativeTurnPresentationModel.ts / initiativeTurnPresentation.ts | Clé de tour, filtrage, translation viewport, annonce |
| InitiativePage.tsx / InitiativeParticipantCard.tsx | Présentation du tour, score inline, conditions et résultats de portée |
| TokenToolsPopoverApp.tsx | Menu d'ajout/retrait, groupes et assignation |

Les membres d'un groupe partagent un score et jouent successivement. Un ajout solo choisit explicitement l'absence de groupe même si un ancien profil en possédait un. Désactivation utilise initiative-visibility pour restaurer l'état natif préalable ; masquage Initiative n'est pas équivalent à visibilité native. La défaite provient d'une barre au rôle hp unique et max > 0 ; PVT ne compte pas. Fin du combat élimine les vaincus et conserve les autres, round 1. Le retrait du suivi Stats est réconcilié dans Initiative.

La clé de tour combine rencontre, round et participant. L'hydratation initialise une référence sans rejouer l'annonce. Au changement : translation vers le centre des bounds, zoom conservé, annonce ~3 s ; joueur ne reçoit pas le nom ou la position d'un participant explicitement masqué. La recette de l'animation multi-client et Cast reste ouverte.

## Source et profil Range

RangePage et rangeOverlayBackground utilisent rangeParticipantMap et les filtres rangeParticipantVisible/rangeParticipantListed. Seuls les participants Initiative liés à un item compatible entrent dans les trois listes. Le MJ peut consulter des inactifs, mais seuls les actifs visibles participent aux mesures. Le joueur ne voit pas un participant masqué dans Initiative. Un participant vaincu mais encore actif et visible peut rester une cible mesurable ; le moteur de mesure ne filtre pas isDefeated.

range-token-profile sur l'item :

| Champs | Signification |
|---|---|
| speed, movementUnit, terrain | Budget par action (défaut 6 cases, terrain 1) |
| circles | Activation permanente des contours (trois PF2e, deux D&D) |
| ribbon, ribbonPoint | Activation et point absolu de carte |
| distances, arrows, distanceUnit, mode | Liste, flèches, unité et centre/bord |
| originAt, target | Anciennes sélections contextuelles conservées ; origine de secours hors combat |
| reachObjects | Instantanés équipés et activation show |
| reachValue, reachUnit | Anciens seuils conservés pour compatibilité, plus utilisés comme équipement |
| turnControls | Surcharge temporaire du tour, liée à key et sourceItemId |

La bibliothèque de portée est locale dans IndexedDB par salle et système, normalisée par reachModel et modifiée par reachLibraryStorage. range-state conserve le marqueur de migration et les données héritées non encore migrées. Catégories et objets sont identifiés par ID. Un objet a id, name, meters (nombre positif ou contact), description ; équipé, il possède show. Le Poing builtin-fist est normalisé en première position, non supprimable. Les modifications bibliothèque ne remplacent pas les instantanés équipés. Les anciens presets locaux n'ont pas de migration automatique vers la bibliothèque.

## Mesures

rangeUnits lit le DPI et l'échelle (mètres/pieds) ; conversion 1 ft = 0,3048 m. Pour grille valide : cases = pixels / DPI. Échelle non reconnue : mètres/pieds indisponibles, jamais assimilés aux pixels. rangeGeometry mesure centre à centre (hypot) ou l'écart minimum entre rectangles englobants. Si un rectangle manque, centre indicatif, statut de comparaison de bord indéterminé. rangeItemSelection obtient les bounds des items. Les résultats utilisent les valeurs non arrondies.

Ruban : outil Point de mesure Tactical GM, deux modes (source, point), métadonnées outil liées au tour. Un choix explicite valide prévaut, puis le token actif pendant combat ; hors combat sélection native, origine manuelle ou seul token autorisé. Le point fixe est enregistré dans le profil. rangeArrowGeometry calcule les segments et la position centrale du texte. Deux sources actives pour la même paire sont dédoublonnées par ID lexical ; si les unités diffèrent, celle de la source choisie prévaut. La ligne relie les centres même si la mesure utilise les bords.

Mouvement : movementRadii = unitToPixels(speed/terrain) × 1/2/3, vert/orange/rouge. Aucun chemin, terrain mixte, déplacement automatisé ou règle diagonale.

Portée : reachModel définit un facteur contact = DPI, sinon conversion du facteur métrique en pixels. Six facteurs numériques, pénalité -2 × (facteur - 1), limite inclusive, couleur fixe par facteur. Contact : une seule case, 0 de malus. reachTargetMeasurements / ReachTargetResults partagent la projection UI entre Initiative et Portée ; mesures centre à centre, pas de ligne de vue ni couverture. Cette logique est celle de PF2e et du mode générique historique. D&D emploie les seuils normal/long, voir ci-dessous. Pas de calcul d'allonge selon taille ou d'application des malus au jet.

## Tour et permissions

rangeTurnModel superpose les surcharges temporaires au profil permanent. Les commandes MJ et joueur lié écrivent turnControls via rangeTokenActions, sans publier un état Initiative côté joueur. Vérifier clé de tour, sourceItemId, participant et droits sur item. L'ancien turnRange de rencontre reste lisible pour compatibilité. Les surcharges sont nettoyées lors d'un changement de tour ; les données permanentes reprennent effet. Ne pas remettre les activations temporaires dans les presets. Le ruban reste persistant, mais son origine par défaut suit le tour.

rangeControlPolicy / rangeControlPermissions : MJ ou joueur d'ID Core correspondant, participant actif visible et non masqué pour le joueur. Bibliothèque, ajout/retrait d'objets, origine/cible contextuelles et administration Initiative restent MJ. Les mutations joueur sont limitées aux champs autorisés ; contrôle natif SDK requis.

rangeOverlayBackground reconstruit des objets locaux non interactifs (paths et textes) pour chaque client. Les sources PJ visibles sont publiques, les autres sources ne sont affichées qu'au MJ et au joueur assigné. Le filtrage de cibles joueur exclut masquage explicite et inactivité, pas le brouillard dynamique. Le dédoublonnage ne doit pas laisser une source non autorisée supprimer une flèche publique.

## Validation

Tests de normalisation, géométrie, conversions, facteurs, groupes, visibilité, changement de tour, profils et permissions dans tests/stat-dock.test.mjs. Voir [recette](../VALIDATION.md) pour les cas Owlbear réels. Ne pas assimiler un test de modèle à une preuve d'affichage sur tous les clients.

## Variante D&D 2014

Les profils Range D&D sont stockés sur le token sous une clé distincte ; la bibliothèque D&D est séparée. Le système partagé est utilisé par le panneau, le background et les contrôles d'initiative. Mesures en pieds par défaut, grille carrée avec diagonale = une case, géométrie disponible. Mouvement normal/Dash, terrain ×1/2. Les portées D&D ont un type mêlée, distance ou unique ; seuls les objets à distance possèdent une portée longue avec désavantage. Le départage numérique D&D est manuel ; les PJ à 0 PV restent dans les tours sauf défaite déclarée. Voir [guide et limites](DND5E_2014.md).

### Interface et sauvegardes

Les cartes de participants possèdent un contour intégral et un accent intérieur pour le tour actif. Les modules Initiative et Distances utilisent une icône Importer / Exporter en bas à droite, accessible au MJ, qui ouvre un dialogue. La hauteur du panneau principal suit le contenu et conserve un défilement pour les listes longues.

## Valeurs vitales et synchronisation

Service de calcul Stats pur, projection Initiative distincte, réutilisation d'un instantané de scène par mutation et durées de conditions mises à jour par lots de 40 maximum sur les drafts. Les durées sont réconciliées au retour sur scène et au changement de rôle MJ. Tester les tours, groupe, fin de combat, retrait de suivi, 0 PV D&D, durées et implications, concurrence joueur/MJ, changement de scène et le quota de requêtes. Les métadonnées numériques ne sont pas encore privées.

## Bibliothèques de portée locales

Catalogues PF2e/D&D dans IndexedDB par salle, migration GM après validation et copie locale, petit marqueur dans la room. Équipements déjà copiés sur les tokens inchangés. Les modifications du catalogue ne publient plus ses objets dans la room. Exports Distances/globaux et sauvegardes automatiques compatibles ; anciens fichiers convertis à l’import. Tester changement de navigateur, migration, conflit, équipement, quota et passage PF2e/D&D. Le catalogue est propre au navigateur ; conserver des exports externes et recharger les clients anciens.

## Cache géométrique

Cache de bounds en mémoire par contexte, invalidé sur changement de géométrie native, grille, scène ou rôle. Maximum 512 entrées et huit lectures simultanées par cache ; les résultats obsolètes et repli sans bounds ne sont pas mis en cache. Pas de nouvelle métadonnée ni changement de règles. Vérifier les flèches et cercles pendant déplacements rapides, rotation, redimensionnement, attache, changement de scène/grille/rôle, compte joueur et grande scène. Les gains réels restent à mesurer.

## État de rencontre compact

initiativeRoomCompaction omet les flags actifs/vaincus/masqués à leur défaut et les conditions vides ; normalizeEncounter restaure ces valeurs. Scores, ordre, groupes, notes et dates sont conservés. Les écritures et imports utilisent le format compact. Une mutation compare l'état source et le système avant la publication sous verrou local ; un conflit ou changement de scène détecté interrompt l'écriture. Les profils permanents d'objets restent inchangés.

## Masquage natif

Un token lié déjà masqué ou masqué par Hide est automatiquement désactivé dans l'Initiative ; le membre seul est concerné, pas son groupe entier. Le tour actif est réconcilié. Le marqueur de visibilité Initiative distingue le masquage natif du masquage causé par la désactivation. Réactivation explicite : rend le token visible ; retrait : restaure la visibilité antérieure. Pas de réactivation automatique par Show natif. Aucun nouveau champ de salle.
