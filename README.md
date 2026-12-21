# Tactical GM Suite

**Extension tactique modulaire pour Owlbear Rodeo.** La version courante est indiquée dans le [manifest](public/manifest.json).

Tactical GM Suite réunit le suivi des statistiques et conditions, l'initiative de combat et les outils de mesure sur une même carte. Le MJ prépare les tokens et leurs permissions ; les joueurs peuvent modifier les statistiques autorisées et utiliser les outils tactiques de leurs personnages. L'extension accompagne les règles de la table, sans prétendre remplacer une fiche de personnage ou un moteur de règles complet.

[Installer via le manifest](https://thp21000.github.io/Tactical-GM-Suite/manifest.json) · [Application](https://thp21000.github.io/Tactical-GM-Suite/) · [Dépôt GitHub](https://github.com/thp21000/Tactical-GM-Suite) · [Déploiements](https://github.com/thp21000/Tactical-GM-Suite/actions/workflows/deploy-pages.yml)

Ce guide présente les fonctionnalités principales ; les guides spécialisés précisent leurs évolutions. Les exemples sont des configurations illustratives, non des fiches officielles de personnages. La CI valide le code et la compilation ; elle ne remplace pas une recette dans une véritable salle multijoueur.

## Sommaire

- [Installation et première partie](#installation-et-première-partie)
- [Dashboard et paramètres](#dashboard-et-paramètres)
- [Menu contextuel Tactical GM Suite](#menu-contextuel-tactical-gm-suite)
- [Stats](#stats)
- [Conditions](#conditions)
- [Initiative](#initiative)
- [Distance](#distance)
- [Déplacement](#déplacement)
- [Portée](#portée)
- [Exemple de combat complet](#exemple-de-combat-complet)
- [Permissions et visibilité](#permissions-et-visibilité)
- [Sauvegarde et duplication](#sauvegarde-et-duplication)
- [Dépannage et limites](#dépannage-et-limites)
- [D&D 5e (2014)](#dd-5e-2014--configuration-et-exemples)
- [Calendrier vivant](#calendrier-vivant)
- [Tables de butin](#tables-de-butin)
- [Mode Boss](#mode-boss)
- [Tavernes et établissements](#tavernes-et-établissements)
- [Sauvegardes JSON](#sauvegardes-json)
- [Développement et documentation](#développement-et-documentation)

## Installation et première partie

1. Dans Owlbear Rodeo, ouvrir la gestion des extensions et ajouter une extension personnalisée via l'URL suivante :

   ```text
   https://thp21000.github.io/Tactical-GM-Suite/manifest.json
   ```

2. Activer Tactical GM Suite dans la salle, puis ouvrir une scène contenant des tokens.
3. Ouvrir le panneau de l'extension et vérifier sur le Dashboard le numéro de version, le rôle et la connexion à la scène.
4. Dans Paramètres, choisir la langue et le système de jeu. Français et Pathfinder 2e sont les valeurs par défaut. Le MJ choisit le système de la salle ; tous les clients le suivent. Les anciennes salles non configurées utilisent PF2e : sélectionner explicitement D&D 5e (2014) avant le combat.
5. Pour chaque personnage, faire clic droit sur son token → **Tactical GM Suite** → **Ajouter au Stat Tracker**. Pour un PJ, utiliser également **Lié à personne** pour choisir son joueur.
6. Dans Stats, vérifier le type, les valeurs, les rôles PV/CA/PVT et les permissions.
7. Pour préparer un combat, faire clic droit → Tactical GM Suite → **Ajouter à l'initiative** ou **Ajouter à l'initiative groupée**. Les trois onglets Distance / Déplacement / Portée sont alors alimentés automatiquement.

L'URL de l'application seule est utile pour le développement et l'aperçu ; elle ne fournit pas une connexion à une salle Owlbear. Les menus et synchronisations de scène nécessitent une extension active dans Owlbear.

## Dashboard et paramètres

| Espace | Usage |
|---|---|
| Dashboard | Connexion, rôle, système actif, version et commit compilé ; accès aux outils activés. |
| Paramètres → Général | Langue FR/EN, système PF2e Remaster, D&D 5e 2014 ou générique, apparence intégrée au thème Owlbear. |
| Paramètres → Modules | Afficher ou masquer l'accès aux modules disponibles. Ce réglage de navigation ne garantit pas l'arrêt de tous les services de fond. |
| Paramètres → Maintenance | Version, diagnostics de stockage, budget de salle, copies de récupération et réinitialisation des préférences locales. |
| Stats → Réglages | Paramètres partagés de salle : Stat Dock, nom du token, Conditions joueur, sons par type de token et maintenance Stats. |

La navigation, les onglets, les recherches, les cartes repliables et les positions de défilement sont mémorisés localement selon les surfaces. Un joueur peut donc avoir une interface différente du MJ sans modifier la salle.

**Exemple :** choisir PF2e dans Général pour obtenir les conditions de Pathfinder ; désactiver le module Distance dans Modules si la table ne l'utilise pas ; consulter Maintenance si une version publiée ne semble pas chargée. Le Calendrier et les Tables de butin sont disponibles. Les services partagés indispensables restent actifs ; les surfaces et écouteurs locaux inutiles sont suspendus lorsque leur module est désactivé.

## Menu contextuel Tactical GM Suite

Le clic droit sur un token compatible expose trois menus distincts. Les entrées dépendent du rôle, du suivi et de l'état courant.

| Menu | Fonction |
|---|---|
| Tactical GM Suite (MJ) | Ajouter/retirer du Stat Tracker ; ajouter/retirer de l'initiative solo ou groupée ; définir/retirer une origine ou une cible ; lier/délier un joueur. |
| Stats | Modifier rapidement les valeurs d'un token. Le joueur lié à un token suivi n'a accès qu'aux trackers dont l'édition lui est autorisée. |
| Conditions | Appliquer, modifier ou retirer des conditions. Accès joueur soumis à l'autorisation de salle et aux permissions natives Owlbear. |

L'assignation est indépendante du suivi Stats. Elle identifie le joueur par son ID, même si son nom change. Le MJ peut délier un token explicitement ou le réassigner. Cette liaison ne remplace pas les droits natifs Owlbear sur les objets.

**Exemple :** lier Archis à son joueur, ajouter Archis à Stats, puis à Initiative. Le joueur peut gérer ses PV si le tracker l'autorise et utiliser les outils Distance de ce token ; il ne devient pas administrateur de l'initiative.

## Stats

À la première inscription d'un token dans Stats, choisir son type pour créer les trackers du preset correspondant. Un token déjà configuré retrouve son profil au réajout. Dans Actions du token, **Supprimer tous les trackers** et **Appliquer le preset** demandent confirmation ; le preset remplace l'ensemble des trackers et leurs valeurs. Les conditions, l'identité, les notes et le suivi restent indépendants. Le Stat Dock se synchronise automatiquement. Les diagnostics avancés du token sont retirés.

### Onglet Tokens

Le MJ voit les tokens suivis, classés selon les groupes et types de Stats. Il peut rechercher par nom, groupe ou assignation, déplier une fiche, changer son type, ajouter un tracker, réordonner les trackers et remplacer tous les trackers par le preset du type de token après confirmation. Le bouton T contrôle l'affichage du nom sur la carte.

Un tracker possède un nom, une icône, un type visuel, des données numériques ou booléennes, une visibilité, une permission de modification joueur, une option d'affichage sur le token, une option de titre et une option sonore. Ces choix sont indépendants : une icône cœur n'est pas nécessairement une statistique de PV.

| Type | Exemple de valeur | Usage et interaction |
|---|---|---|
| Barre (`bar`) | PV 27/32 | Valeur courante et maximum ; saisie, déplacement de la jauge ou calcul, bornés entre 0 et max. |
| Compteur (`counter`) | Munitions 12 | Nombre modifiable avec boutons +/- et saisie ; peut être négatif. |
| Valeur fixe (`readonly`) | CA 18 | Affichage compact sans boutons +/- ; la valeur peut être éditée si autorisée. |
| Interrupteur (`toggle`) | Bouclier actif | Clic pour activer/désactiver, icône colorée ou grisée. |
| Icônes cumulatives (`icon`) | 2/3 charges | De 1 à 6 icônes ; cliquer sur une unité pour ajuster les unités actives. |

Les champs numériques compatibles acceptent une valeur absolue ou une opération courte : `+3`, `-2`, `*2`, `x2`, `/2`. Une division par zéro est refusée. Le rôle sémantique explicite, et non le nom ou l'icône, détermine quelles valeurs sont reprises dans Initiative : PV pour une barre ; CA ou PVT pour un compteur ou une valeur fixe. Il faut un seul tracker compatible pour chaque rôle ; un doublon est ambigu et n'est pas choisi arbitrairement.

### Exemple : configurer un PJ

| Nom | Type | Rôle | Valeur initiale | Modification joueur | Carte |
|---|---|---|---|---|---|
| PV | Barre | PV | 27/32 | Oui | Oui |
| CA | Valeur fixe | CA | 18 | Selon décision MJ | Oui |
| PVT | Compteur | PVT | 3 | Oui | Oui |
| Flèches | Compteur | Aucun | 12 | Oui | Au choix |
| Bouclier levé | Interrupteur | Aucun | Non | Oui | Au choix |
| Charges | Icônes cumulatives | Aucun | 2/3 | Oui | Au choix |

Pour simuler 5 dégâts, le joueur ouvre Stats ou le clic droit Stats de son token, saisit `-5` dans les PV et valide : 27 devient 22. Le profil embarqué est mis à jour ; le MJ, le Stat Dock et Initiative relisent cette valeur. Le joueur doit appliquer manuellement les règles d'absorption, les dégâts et les soins (aucun automatisme général ne consomme les PVT à sa place).

### Onglet Presets

Les modèles de trackers sont définis par type de token : PJ, monture, familier, PNJ, ennemi, objet, piège ou autre. Créer, modifier, retirer ou réinitialiser leurs trackers depuis Presets. Les nouveaux profils utilisent le preset de leur type ; le bouton d'application à un profil existant remplace intégralement les trackers et leurs valeurs après confirmation. Modifier un modèle seul n'affecte pas les profils existants.

**Exemple :** créer dans le preset Ennemi une barre PV, une CA et un compteur de munitions. Ajouter un bandit à Stats, en choisissant le type Ennemi. Modifier son maximum de PV à 24. Changer ensuite le modèle n'écrase pas ses 24 PV.

### Onglet Réglages et Stat Dock

Le Stat Dock est l'affichage graphique compact au-dessus ou au-dessous du token : plaques, icônes, valeurs, jauges et unités actives. Les trackers dont l'affichage est désactivé restent disponibles dans le panneau. Le titre peut être masqué sans retirer la valeur. Le nom est indépendant du dock ; le MJ peut choisir sa position, sa police, sa taille et son fond.

Les réglages partagés permettent aussi d'autoriser Conditions côté joueur et de choisir les catégories de tokens dont les sons sont actifs. Par défaut : PJ, monture, familier actifs ; autres types silencieux. Un son de modification effective est joué seulement si la catégorie et le tracker l'autorisent. Les 62 icônes PNG disponibles ont un son associé (63 fichiers WAV/MP3, dont deux variantes pour le cœur brisé). La préécoute est locale ; les événements sonores autorisés sont diffusés à la salle, y compris au Cast si pris en charge. Les changements privés/MJ et les tokens masqués ne déclenchent pas de diffusion publique.

Le rendu public est partagé ; les rendus privés/MJ du dock restent locaux au MJ dans l'implémentation actuelle. La visibilité des données dans les panneaux est distincte.

**Attention :** Réinitialiser Stats dans la maintenance Stats est une opération destructive pour les profils de la scène active et les données Stats de salle. Ce n'est pas équivalent à retirer un token du suivi ni à réinitialiser les préférences locales.

## Conditions

Conditions fonctionne séparément de Stats. Un token n'a pas besoin d'être suivi dans le Stat Tracker pour recevoir des conditions.

| Système | Catalogue |
|---|---|
| Pathfinder 2e Remaster | 42 conditions |
| D&D 5e 2014 | 15 conditions |
| Générique | Aucun catalogue actuellement |

Le catalogue contient 46 IDs canoniques, car 11 concepts sont communs. Les règles et valeurs de chaque système restent distinctes. Dans le menu clic droit Conditions, survoler une entrée pour consulter sa description et son résumé de règles ; activer une condition et préciser sa valeur si elle en possède une, sa durée et sa visibilité. Plusieurs conditions peuvent coexister.

| Durée | Comportement |
|---|---|
| Manuelle | Le MJ ou le joueur autorisé la retire. |
| Rounds | Décompte selon les rounds de l'initiative, lorsque la condition est rattachée à une rencontre. |
| Rencontre | Retrait en fin de rencontre pour les conditions rattachées à celle-ci. |
| Repos | Marqueur de durée à gérer manuellement ; aucun moteur de repos automatique documenté. |

Les dépendances directes sont prises en compte : une condition automatique peut dépendre de la présence d'une autre (`while-active`), ou être appliquée une seule fois (`on-apply`). Les médaillons PNG de scène sont distincts du Stat Dock, sans chiffre de niveau, et leur placement évite les côtés occupés par les plaques et le nom.

**Exemple PF2e :** donner Agrippé à un bandit ; les conditions Garde basse et Immobilisé sont dérivées. Si le bandit est également À terre, retirer Agrippé ne retire pas Garde basse tant qu'À terre la maintient. Les malus de CA et d'attaque ne sont pas calculés automatiquement. Pour une condition de deux rounds appliquée au round 3, l'expiration prévue est au round 5. Le choix de durée ne remplace pas les règles individuelles de chaque condition.

**Exemple joueur :** le MJ active l'autorisation Conditions dans Stats → Réglages ; le joueur ouvre le menu Conditions sur un token qu'Owlbear lui permet de modifier. Le profil embarqué est enregistré et le MJ réconcilie les badges. L'autorisation Conditions est un réglage de salle distinct du droit `canPlayerEdit` des trackers.

## Initiative

Le masquage natif (Hide) d'un token sur la carte désactive son participant dans l'Initiative, sans désactiver les autres membres du groupe. Pour le réactiver et le rendre visible, utiliser la commande d'activation de l'Initiative. Le retrait du participant conserve le comportement de restauration de la visibilité antérieure.

### Préparer la rencontre

1. Ajouter les tokens compatibles à Stats, renseigner leur type et éventuellement leurs rôles PV/CA/PVT.
2. Clic droit → Tactical GM Suite → Ajouter à l'initiative. Modifier le score directement dans la case d'initiative.
3. Pour un groupe, choisir Ajouter à l'initiative groupée, sélectionner un groupe existant ou en créer un avec son nom et son état initial désactivé/actif. Le groupe possède un score commun, mais ses membres jouent successivement.
4. Déplier les fiches pour accéder à la désactivation, au masquage de l'initiative et aux notes ; le crayon ouvre la modification. Les actions solo et groupe sont exclusives. Retirer un membre ne supprime pas les autres.
5. Cliquer sur Démarrer le combat.

### Pendant et après le combat

Le MJ avance ou recule dans les tours et rounds. Les participants désactivés et vaincus ne prennent pas de tour. Le changement de participant déclenche le recentrage de caméra avec zoom conservé et une annonce « À toi de jouer » d'environ trois secondes sur les clients disposant de l'extension. Un tour masqué affiche une annonce neutre aux joueurs, sans recentrage révélant son token.

Le résumé affiche CA, PV puis PVT, ainsi que les Conditions autorisées. Les joueurs voient les valeurs exactes des PJ et PNJ ; pour les autres types, Initiative présente un état de santé qualitatif plutôt que les chiffres. Ce choix n'est pas la politique de visibilité du Stat Dock.

| Ratio de PV (si maximum valide) | État qualitatif |
|---|---|
| ≥ 75 % | En bonne santé |
| ≥ 50 % et < 75 % | Légèrement blessé |
| ≥ 25 % et < 50 % | Blessé |
| > 0 % et < 25 % | Critique |
| 0 % | Vaincu |

La défaite est dérivée d'une barre PV unique, explicite et de maximum positif. Les soins peuvent restaurer l'éligibilité du participant. Les PVT ne déterminent pas la défaite.

Désactiver un participant masque son token sur la carte ; sa visibilité précédente est mémorisée pour le retrait du suivi Initiative. Hide natif désactive aussi le participant ; une réactivation explicite dans Initiative le rend visible, sans réactiver automatiquement les tokens masqués par Show natif. Le Stat Dock et les badges d'un token invisible doivent également être retirés. Masquer un participant de l'initiative est une autre commande : elle retire ses informations de la vue joueur sans être une garantie de masquage natif du token.

Fin du combat retire les participants marqués vaincus, conserve les survivants et revient au round 1. Retirer un token de Stats retire aussi sa participation à Initiative. Les profils sauvegardés sont conservés.

### Exemple : une rencontre avec des renforts

| Participant | Initiative | État initial |
|---|---:|---|
| Archis | 22 | Actif |
| Groupe Bandits (2 membres) | 18 | Actif |
| Erys | 15 | Actif |
| Groupe Renforts (2 membres) | 10 | Désactivé |

Archis joue, puis les deux bandits successivement, puis Erys. Les renforts sont ignorés jusqu'à leur réactivation. Si un bandit possède un tracker PV explicite à 0, il ne prend plus de tour ; à la fin du combat il est retiré de la liste, contrairement aux survivants.

### Raccourcis tactiques du tour

Sous l'encadré du tour, le MJ et le joueur lié au participant actif ont accès aux trois boutons :

| Bouton | Effet |
|---|---|
| Flèches | Bascule les mesures vers les autres participants actifs visibles. |
| Déplacement | Bascule les zones de mouvement du token actif (trois actions PF2e ou déplacement + Dash D&D). |
| Portée | Ouvre les objets équipés, Poing inclus. Sélectionner un objet affiche ses cercles et ses résultats ; recliquer pour changer d'objet ou masquer la portée. |

Les résultats de portée sont directement intégrés à la fiche du participant actif, même repliée. Les raccourcis et les onglets Distance partagent le même état effectif du tour. Les surcharges temporaires sont nettoyées au changement de tour ; les activations permanentes reprennent alors effet. Le ruban vers un point, ses paramètres et les vitesses restent des réglages de token, et ne sont pas automatiquement effacés à chaque tour.

## Distance

Les trois onglets de ce module ne listent pas tous les tokens Stats : ils listent les participants d'Initiative associés à un token présent dans la scène. Côté MJ, un participant désactivé reste consultable mais n'est pas mesuré. Les joueurs ne voient que les participants autorisés. Pendant le combat, le participant actif visible est placé en tête et déplié automatiquement ; il devient l'origine par défaut du ruban.

Chaque fiche Distance offre trois affichages indépendants :

| Bouton | Résultat |
|---|---|
| Ruban | Flèche dorée du token vers un point fixe de la carte, distance au milieu. |
| Distances visibles | Liste triée des autres participants actifs et visibles et de leurs distances. |
| Flèches sur la carte | Flèches bleues et distances centrales vers ces mêmes participants. |

Pour placer un ruban, cliquer sur Ruban ou Choisir le point de la fiche, puis sélectionner l'outil **Point de mesure Tactical GM** dans la barre Owlbear, mode Placer le point, et cliquer sur la carte. Le mode Choisir le token permet aussi de sélectionner une source contrôlable directement sur la carte. Revenir ensuite à l'outil normal. Le ruban suit le déplacement du token ; son extrémité reste fixe jusqu'à modification. Hors combat, le MJ peut définir une origine via le clic droit. Les anciennes marques origine/cible ne limitent pas les distances automatiques ni la portée par objet.

Dans les paramètres de la fiche, choisir centre à centre ou bord à bord, ainsi que cases, pieds, mètres ou pixels. Le mode bord à bord mesure les rectangles englobants ; en l'absence de bords, le centre sert d'estimation. Les flèches relient visuellement les centres même si le libellé utilise les bords. Deux flèches réciproques sont dédoublonnées ; en cas de paramètres différents, une source déterministe fournit la mesure.

**Exemple :** sur une grille de 150 pixels par case et 1,5 m par case, un écart de 450 pixels en ligne droite correspond à 3 cases ou 4,5 m. Activer Flèches depuis Initiative pour afficher cet écart sans ouvrir Distance. Un token décoratif ou un personnage seulement dans Stats n'est pas inclus.

## Déplacement

En PF2e, déplier un participant pour configurer sa vitesse par action, son unité et le terrain. Chaque profil est indépendant ; les nouveaux profils ont par défaut 6 cases/action, terrain normal. Le bouton Cercles de déplacement affiche trois rayons cumulés, qui suivent le token et restent actifs lorsque la fiche est repliée.

| Action | Couleur | Rayon (vitesse 7,5 m/action, terrain normal) | Terrain difficile |
|---|---|---:|---:|
| 1 | Vert | 7,5 m | 3,75 m |
| 2 | Orange | 15 m | 7,5 m |
| 3 | Rouge | 22,5 m | 11,25 m |

Formule : rayon = vitesse × nombre d'actions / multiplicateur du terrain (normal ×1, difficile ×2, très difficile ×3). Le terrain est supposé uniforme. Ce sont des cercles géométriques, pas un calcul de chemin réellement praticable.

**Exemple :** Archis se déplace de 7,5 m par action ; Erys de 9 m. Régler chacun séparément. Pendant le tour d'Archis, activer Déplacement dans Initiative : les trois contours de son budget s'affichent. Si une cible est derrière un mur ou si le trajet traverse plusieurs terrains, le MJ doit corriger l'estimation.

## Portée

### Créer la bibliothèque d'objets

Le MJ ouvre Portée → **Gérer les presets de portée**. Une fenêtre permet de créer, renommer et supprimer des catégories, puis de créer, modifier et supprimer leurs objets. En PF2e, chaque objet contient un nom, un facteur de portée positif en mètres ou Contact, et une description facultative. D&D utilise des champs distincts (voir ci-dessous).

**Exemple de bibliothèque personnalisée (non préinstallée) :**

| Catégorie | Nom | Portée | Description |
|---|---|---|---|
| Mêlée | Épée | Contact | Attaque de proximité |
| Armes à distance | Arc d'exemple | 18 m | Facteur de portée de l'exemple |
| Armes de jet | Javeline d'exemple | 9 m | Attaque de jet |

Dans la fiche du participant, cliquer sur Ajouter un objet et choisir dans la bibliothèque. Le Poing est toujours présent par défaut, Contact, description vide ; il n'est pas supprimable. Les autres objets peuvent être retirés du token. L'objet équipé est une copie de la configuration du preset : modifier ou supprimer celui-ci ne modifie pas les objets déjà équipés.

### Afficher et interpréter les facteurs

Activer Cercles de portée sur un objet, ou utiliser le raccourci Portée d'Initiative. Les cercles indiquent le nom de l'objet, leur limite et le malus. Sous l'objet et dans Initiative pendant le tour, les autres participants visibles sont classés par distance avec facteur et malus, ou Hors portée. Les couleurs correspondent aux zones.

En PF2e (et en mode générique historique), le calcul numérique suit le modèle des six facteurs. Exemple pour un facteur de 18 m :

| Facteur | Distance maximale | Malus d'attaque | Couleur |
|---|---:|---:|---|
| 1 | 18 m | 0 | Vert |
| 2 | 36 m | −2 | Vert clair |
| 3 | 54 m | −4 | Jaune |
| 4 | 72 m | −6 | Orange |
| 5 | 90 m | −8 | Rouge |
| 6 | 108 m | −10 | Violet |
| Hors portée | > 108 m | — | Indication hors portée |

Une cible exactement sur une limite appartient au facteur qui se termine à cette limite. Contact représente **une case** (convention de jeu : 1,5 m ou 5 ft), sans malus de portée et sans six cercles. Sur une grille de 5 ft, 1,5 m reste la convention de contact ; les autres portées numériques en mètres utilisent la conversion réelle (1 ft = 0,3048 m). Les valeurs affichées en mètres sont arrondies pour la lecture, mais le classement utilise les distances non arrondies.

**Exemple :** un arc d'exemple de 18 m vise Fumbus à 12 m (facteur 1, 0), Erys à 24 m (facteur 2, −2), Jamir à 45 m (facteur 3, −4) et un archer à 110 m (hors portée). Le malus est informatif : il n'est pas automatiquement soustrait d'un jet. Sélectionner Poing pour voir les cibles au contact. La mesure est centre à centre, sans calcul de ligne de vue, d'allonge selon la taille ou de couverture.

## Exemple de combat complet

Préparation : ajouter Archis et Erys (PJ liés à leurs joueurs), deux bandits (Ennemis) et un PNJ à Stats. Donner à chacun une barre PV explicite et les autres trackers souhaités. Équiper Archis d'un arc d'exemple de 18 m et régler sa vitesse à 7,5 m par action. Ajouter les PJ et le PNJ en solo, les bandits dans un groupe commun. Fixer les scores d'initiative et démarrer.

Pendant le tour d'Archis :

1. Tous les clients concernés reçoivent le focus de tour ; le module Distance sélectionne Archis.
2. Archis ou le MJ active Déplacement pour visualiser le budget, puis Flèches pour connaître les distances.
3. Sélectionner Portée → Arc d'exemple. Consulter sous Archis le facteur et le malus de chaque cible ; les joueurs voient aussi ses affichages tactiques autorisés.
4. Appliquer le jet et les dégâts selon les règles de la table. Le joueur d'Archis peut réduire son compteur de flèches depuis le clic droit Stats de son token.
5. Le MJ applique une condition si nécessaire et passe au participant suivant. Les affichages temporaires de ce tour disparaissent, sauf affichages permanents sous-jacents.

À la fin, les bandits vaincus sortent d'Initiative. Les survivants, leurs valeurs, leur équipement et leurs vitesses sont conservés.

## Permissions et visibilité

| Fonction | MJ | Joueur lié au token | Autres joueurs |
|---|---|---|---|
| Assigner un joueur, suivre un token, gérer les groupes et tours | Oui | Non | Non |
| Modifier une valeur Stats | Oui | Si `canPlayerEdit` | Non |
| Modifier les presets, configurations et réglages Stats | Oui | Non | Non |
| Conditions | Oui | Selon autorisation de salle et droits Owlbear | Selon autorisation de salle et droits Owlbear |
| Contrôler Distance, vitesse, terrain, cercles et ruban d'un participant visible actif | Oui | Oui, pour son token | Non |
| Raccourcis du tour | Oui | Pour son token actif | Non |
| Créer les presets de portée / équiper ou retirer des objets | Oui | Non | Non |
| Consulter les outils et résultats des PJ visibles | Oui | Oui | Oui |
| Consulter les outils et résultats non-PJ | Oui | Pour son token lié | Non |

Pour les trackers et conditions, Public, Privé et MJ sont des audiences d'affichage distinctes du droit d'édition. La vue de contrôle Stats du joueur ne montre que ses trackers modifiables ; un tracker autorisé peut y apparaître même s'il n'est pas public sur la carte.

Les outils tactiques de carte sont reconstruits localement pour chaque client. Les sources PJ visibles sont publiques ; les autres sources ne sont visibles que par le MJ et éventuellement le joueur lié. Les cibles joueur sont limitées aux participants actifs, explicitement visibles et non masqués dans Initiative. Le brouillard dynamique n'est pas analysé : ne pas se fier à ce filtre pour cacher une position connue uniquement du MJ. Les métadonnées Owlbear ne constituent pas un coffre confidentiel. Le contrôle natif des tokens et la visibilité propre à Owlbear restent applicables.

## Sauvegarde et duplication

| Données | Stockage |
|---|---|
| Assignation, Stats, Conditions, paramètres d'initiative, vitesse, ruban, objets équipés | Métadonnées de chaque token |
| Participants, groupes, round et tour courant | Métadonnées de salle Initiative |
| Bibliothèque de portées et presets Stats | IndexedDB local par salle et système |
| Réglages Stats | Métadonnées de salle compactes |
| Préférences personnelles, navigation, onglets, recherche et défilement | Stockage local du navigateur |
| Affichages temporaires du tour | Profil token, associé à l'ID du token et à la clé du tour ; ancien format de salle encore lu |

Retirer du suivi n'efface pas un profil : le token peut être ajouté de nouveau. La duplication native d'un token copie ses métadonnées si Owlbear les conserve ; les objets équipés et les réglages permanents sont ainsi repris. L'initiative d'une copie doit être ajoutée explicitement ; le choix solo/groupe reste une décision du MJ. Les surcharges de tour ne sont pas valides pour un autre ID de token. Le point fixe du ruban est une coordonnée absolue de la carte : une copie peut donc conserver la même destination.

Ne pas confondre duplication de token, suppression physique de l'objet, retrait du suivi et réinitialisation destructive. Tester les copies dans une salle de test, notamment le partage d'un identifiant de profil Stats historique, avant une duplication en masse. Les anciens presets numériques de portée ne sont pas automatiquement convertis en objets de la nouvelle bibliothèque.

## Dépannage et limites

| Symptôme | Vérification |
|---|---|
| Module vide | Vérifier le chargement de la scène ; Stats nécessite le suivi, Distance nécessite Initiative. Côté joueur vérifier le rôle, l'assignation, l'état actif et la visibilité. |
| Menu Stats absent chez un joueur | Vérifier token suivi et liaison Core à son ID ; vérifier ensuite les trackers autorisés et les permissions natives. |
| Ruban sans résultat | Choisir le token autorisé, sélectionner l'outil et le mode Placer le point, cliquer sur la carte ; lire la notification de succès/erreur. |
| Pas de CA/PV/PVT dans Initiative | Vérifier les rôles sémantiques uniques et les types visuels compatibles ; maximum PV positif. |
| Distance ou portée indéterminée | Vérifier le DPI et l'échelle de la scène (m ou ft). Le logiciel ne fabrique pas une conversion si l'échelle manque. |
| Son absent | Vérifier le réglage de catégorie, l'option du tracker et les permissions autoplay du navigateur. |
| Erreur 4003 Rate limited | Limitation de trafic temps réel Owlbear. Les observateurs mutualisés et les comparaisons de contenu réduisent les écritures en écho et les reconstructions redondantes. Sauvegarder si possible les modifications en cours, puis recharger après rétablissement de la connexion ; noter version, rôle, action et moment de l'incident. Si nécessaire isoler l'extension dans une salle de test. |
| Version ancienne | Consulter le Dashboard et le déploiement GitHub Pages ; après publication, recharger les clients. |

Les limites restantes comprennent la validation multiclient réelle des modifications joueur, du Cast, du masquage/restauration et du trafic prolongé ; l'absence de calcul de brouillard, d'obstacles, de chemins, de couverture, d'allonge ou des diagonales propres aux règles ; l'absence d'automatisation générale des dégâts, jets ou repos ; la traduction partielle de certaines interfaces historiques ; les rendus Stats privés/MJ locaux au MJ. La correction 4003 n'est pas une garantie de disparition de toute déconnexion serveur.

## D&D 5e (2014) : configuration et exemples

Le système de jeu est partagé par la salle et modifiable par le MJ hors combat. Les profils tactiques, bibliothèques de portée et presets Stats D&D sont distincts des données PF2e. Les trackers et conditions déjà appliqués aux tokens sont conservés : aucune conversion destructive lors d'un changement de système.

- **Stats** : presets PJ avec inspiration, concentration, dés de vie, pièces d'électrum et deux compteurs de trois cases de sauvegardes contre la mort. Les champs de bouclier PF2e et points d'héroïsme sont retirés des modèles D&D. Dans Presets, ajouter si nécessaire les emplacements de sorts niveaux 1 à 9 puis saisir les maximums réels selon la fiche. Les ressources et repos restent manuels.
- **Initiative** : saisir le résultat d20 + modificateur de Dextérité (et éventuels autres bonus). En cas d'égalité, régler le départage D&D : priorité numérique supérieure d'abord. Un PJ à 0 PV conserve ses tours ; le MJ peut aussi conserver un PNJ/ennemi à 0 PV ou déclarer un participant mort. Les jets de sauvegarde contre la mort restent manuels.
- **Distance** : grille carrée, mode cases D&D par défaut, diagonale comptée comme une case ; réglage conseillé 5 ft par case. Mesures géométriques disponibles. Sur grille non carrée, calcul géométrique.
- **Déplacement** : vitesse par tour, terrain normal ou difficile. Exemple 30 ft : 30 ft de déplacement ou 60 ft avec une action Foncer (Dash) ; en terrain difficile, 15/30 ft. Deux zones, pas trois actions PF2e. Le budget n'est pas consommé automatiquement.
- **Portée** : créer un objet de mêlée (5 ft ou allonge 10 ft), à distance (portée normale et longue), ou à portée unique (sort/effet). Exemple arc long 150/600 ft : normal jusqu'à 150 ft, désavantage au-delà jusqu'à 600 ft, hors portée ensuite. Aucun malus numérique PF2e. Le désavantage lié à un ennemi proche, la couverture et les exceptions restent à apprécier par le MJ.
- **Conditions** : catalogue D&D 2014 de 15 conditions, épuisement niveaux 1–6. Les rounds sont globaux ; utiliser la durée manuelle pour les effets qui expirent au début/à la fin d'un tour précis. La surprise n'est pas une condition officielle et se gère manuellement.

[Guide D&D 5e 2014 et références officielles](docs/features/DND5E_2014.md).

## Calendrier vivant

Le module Calendrier reprend le code de [Calendar-OBR](https://github.com/thp21000/Calendar-OBR/tree/2e2a0b21f68888d3d62400811b15389fca63e5b8) dans la suite. Ouvrir Calendrier depuis la barre latérale. Le MJ dispose des onglets Aujourd'hui, Mois, Événements, Paramètres et Joueur (aperçu). Les joueurs disposent des vues publiques en lecture seule.

**Exemple de campagne :** dans Paramètres du calendrier, définir les mois, jours et année de départ ou importer le pack fantasy. Dans Aujourd'hui, avancer le temps, choisir le biome et le contexte d'aventure, consulter météo, phases lunaires et événements. Dans Mois, sélectionner une date pour consulter notes et prévisions ; dans Événements, créer une fête annuelle ou un événement de campagne avec visibilité choisie. Dans Paramètres, régler les informations publiques et exporter le projet complet. Le MJ peut également ouvrir l'outil Météo de scène sur la carte.

**Migration :** depuis Calendar-OBR, exporter le projet complet en JSON, puis l'importer dans Calendrier → Paramètres → Données. Le format d'origine est conservé. Les deux extensions gardent des données indépendantes. Le projet privé est enregistré dans le navigateur du MJ par salle ; seuls les instantanés publics sont partagés via Owlbear. Conserver des sauvegardes JSON. Le calendrier fonctionne pour PF2e, D&D et le mode générique, sans progression automatique liée aux tours de combat.

Voir [le guide du Calendrier](docs/features/CALENDAR.md).

## Tables de butin

Le module reprend le code de [Loot Tables for OBR](https://github.com/thp21000/loot-tables-for-OBR/tree/f49e4d03fd585ba9cea2eb77c722348317f17c1e) dans la suite. Ouvrir Tables de butin depuis la barre latérale ou le tableau de bord : le popover passe automatiquement à 1150 px de large, avec une hauteur ajustée au contenu (950 px maximum), puis revient à 560 px de large et 720 px maximum ailleurs. Les tableaux larges défilent horizontalement dans leur propre zone ; le tri, la pagination et les commandes rapides restent en dehors de cette zone. L'éditeur conserve une largeur minimale de 980 px. Créer des tables, modifier les objets, importer/exporter JSON et CSV, lancer des tirages avec filtres, relancer et partager les résultats validés avec les joueurs. Le MJ contrôle les modifications et les tirages.

La langue et le système de jeu proviennent exclusivement de Paramètres → Général. Les bibliothèques PF2e et D&D 5e sont séparées ; le mode générique ne prend pas en charge les tables. Les bibliothèques résident dans IndexedDB, localement au navigateur, indépendamment de l’addon autonome. Les listes sont paginées (12 tables ou 40 objets par page) ; le tri, la recherche et les tirages utilisent la collection complète. Pour migrer, exporter le JSON depuis l’addon autonome, sélectionner le même système dans la suite et l’importer. Voir [le guide des Tables de butin](docs/features/LOOT_TABLES.md).


## Tavernes et établissements

Le MJ crée un établissement dans la bibliothèque, choisit son époque, son type, son standing et son thème, puis configure son identité, les PNJ, les intrigues et la carte. Les générateurs locaux FR/EN proposent des brouillons modifiables. Activer le lieu ouvre le tableau de bord et ses huit sections : vue d’ensemble, carte, PNJ, intrigues, commandes, séjours, activités et immersion.

**Exemple :** créer une auberge médiévale, ajouter un aubergiste et une chambre, associer ou placer le token du PNJ, puis activer le lieu. Le joueur utilise le clic droit « Discuter avec le PNJ » sur un token visible et présent ; il peut consulter les sujets autorisés et commander selon le métier du personnel. Le MJ accepte la commande, suit le service et enregistre le paiement manuellement. Les séjours utilisent le calendrier de campagne ; les stocks sont facultatifs. Les concours et événements sont déclenchés par le MJ. Les cinématiques et ambiances audio sont diffusées explicitement.

La bibliothèque, les secrets, les stocks exacts et les historiques sont locaux au navigateur du MJ. Les échanges publics utilisent des messages éphémères Owlbear, pas un canal privé chiffré. Seules les références de liaison des PNJ sont inscrites sur les tokens. Les modèles JSON individuels contiennent la configuration et les fiches privées (à ne pas distribuer aux joueurs), sans historique ni liaisons de scène. La sauvegarde globale inclut les registres locaux ; prévoir une copie hors navigateur. Aucun transfert automatique de monnaie ni réapprovisionnement après remboursement. Les essais réels multijoueurs restent nécessaires.

Voir [le guide Tavernes et établissements](docs/features/TAVERN.md).

## Développement et documentation

Stack : React, TypeScript, Vite, SDK Owlbear Rodeo, GitHub Pages. Node 22 et Python avec fonttools 4.55.3 (pipeline actuel).

```bash
npm ci
python -m pip install fonttools==4.55.3
npm run test:stats
npm run test:calendar
npm run test:loot
npm run test:backup
npm run test:storage
npm run test:checkpoint
npm run typecheck
npm run build
# Pour développement local :
npm run dev
```

Les hooks predev/prebuild génèrent les assets du dock, les contours des polices et les copies audio ASCII sans écraser les originaux. Chaque modification de main incrémente le manifest au format major.mineur.correctif, avec mineur et correctif de 00 à 99 (ex. 0.3.99 → 0.4.00). La version d'application est celle du manifest, pas celle de package.json. Le workflow Pages teste, vérifie TypeScript, compile puis déploie.

### Documentation de référence

| Document | Rôle |
|---|---|
| [Contexte projet](PROJECT_CONTEXT.md) | Règles de travail, décisions, dette, reprise du développement |
| [Architecture](docs/ARCHITECTURE.md) | Entrypoints, données, permissions, synchronisations et frontières |
| [Initiative et outils tactiques](docs/features/INITIATIVE_AND_RANGE.md) | Contrats métier, mesures, état du tour et persistance |
| [Stats et Conditions](docs/stats/README.md) | Référence technique et fonctionnelle consolidée |
| [Stat Dock visuel](docs/stats/STAT_TOKEN_OVERLAY_VISUAL_SPEC_V1.md) | Spécification du rendu |
| [Catalogue Conditions](docs/stats/CONDITIONS_MASTER_CATALOG_V1.md) | 46 IDs, systèmes et modèles de valeur |
| [Runtime Conditions](docs/stats/CONDITIONS_RUNTIME_SYNC.md) · [Dérivations](docs/stats/CONDITION_DERIVATIONS.md) | Synchronisation des badges et implications |
| [Audio Stats](docs/stats/STAT_AUDIO_FEEDBACK_V1.md) | Catalogue, règles de lecture et diffusion |
| [Localisation](docs/LOCALIZATION_AND_SYSTEMS.md) · [Assignation](docs/TOKEN_PLAYER_ASSIGNMENT.md) | Contrats transversaux |
| [Recette](docs/VALIDATION.md) | Scénarios de validation technique et multijoueur |
| [Bilan de consolidation](docs/TECHNICAL_ROADMAP.md) | Résultats mesurés et limites restantes |
| [Sauvegardes](docs/features/BACKUP.md) · [Calendrier](docs/features/CALENDAR.md) · [Butin](docs/features/LOOT_TABLES.md) · [Tavernes](docs/features/TAVERN.md) · [Boss](docs/features/BOSS.md) | Guides spécialisés |

Les anciennes spécifications fusionnées restent consultables dans l'historique Git. Le README est le guide utilisateur canonique ; les documents spécialisés évitent de recopier la totalité de ce guide.

### Traductions

Les fichiers `src/i18n/locales/fr.json` et `en.json` centralisent les chaînes de l'interface. Voir [ajouter une langue](docs/LOCALIZATION_AND_SYSTEMS.md#ajouter-une-langue). Les données saisies par le MJ restent inchangées.

## Sauvegardes JSON

Dans Statistiques → Réglages, ouvrir Importer / Exporter ; dans Distances et Initiative, utiliser l’icône de base de données en bas à droite pour sauvegarder ou restaurer le module. Dans Paramètres → Général, la même section sauvegarde l’ensemble des modules, y compris les bibliothèques de butin et le calendrier privé de la salle. Les sauvegardes incluent les métadonnées de la salle et des tokens de la scène ouverte ainsi que les préférences locales prises en charge. Restaurer dans la salle d’origine avec les tokens et la carte d’origine présents, hors combat actif. Le fichier ne contient ni cartes ni images Owlbear ni les autres scènes non chargées. Voir [Sauvegardes](docs/features/BACKUP.md).

La hauteur de la fenêtre principale s’ajuste au contenu de la page, aux sections dépliées et au menu disponible. Les pages longues restent défilables dans les limites de 720 px (950 px pour Loot Tables). Les fenêtres indépendantes de contexte et les dialogues de gains conservent leurs dimensions dédiées.

Les copies automatiques sont conservées dans IndexedDB, au maximum toutes les 15 minutes en cas de changement utile. Dans Maintenance, consulter le budget de métadonnées (cible interne 4 kB, quota partagé Owlbear inférieur à 16 kB) et les points de récupération. Exporter aussi les copies importantes hors du navigateur. Les profils Stats liés aux tokens, l'initiative partagée et les réglages compacts restent synchronisés ; les bibliothèques et préférences privées restent locales. Les détails et limites figurent dans [Architecture](docs/ARCHITECTURE.md) et [Sauvegardes](docs/features/BACKUP.md).

## Mode Boss

[Cliquez ici pour le guide du module Boss](docs/features/BOSS.md). Préparez un token masqué comme Ennemi et participant Initiative, personnalisez son apparition de 10 à 15 secondes et sa barre de vie synchronisée. Les réglages sont enregistrés sur le token et inclus dans la sauvegarde globale.

### Nom des tokens sur la carte (0.5.35)
Le MJ peut afficher ou masquer le nom depuis le clic droit Tactical GM Suite, même sans inscrire le token dans Stats ou Initiative. Le bouton T de Stats utilise le même état. Paramètres → Général → Nom sur le token reprend la police, la taille, la position, le fond et l’aperçu existants. Un profil dormant sans trackers conserve l’état sur le token ; il initialise toujours le preset normal lors de sa première inscription dans Stats. Le masquage natif reste prioritaire. Aucun nouveau champ de métadonnée de salle ; les réglages partagés existants sont réutilisés.

### Vision et éclairage / Vision & lighting
Module indépendant : profils de vision, architecture, sources lumineuses, compatibilité Smoke & Spectre et diagnostic. Le cycle solaire/lunaire et la météo restent dans Environnement. Les obstacles sont pour le moment en préparation, sans modifier le brouillard ni les collisions. Voir [le plan technique](docs/features/NATIVE_VISION_ENGINE.md).
