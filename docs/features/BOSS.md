# Mode Boss

Documentation de référence — version 0.4.82.

## Préparer une rencontre

1. Activer Boss, Stat Tracker et Initiative dans Paramètres.
2. Clic droit sur un token de la scène → GM Tactical Tools → Ajouter en mode Boss, avant le début du combat.
3. Le token est masqué, suivi comme Ennemi et ajouté à l'Initiative désactivé et masqué. Un nouveau profil reçoit le preset Ennemi du système actif ; un profil déjà configuré conserve ses trackers.
4. Dans Boss, choisir le token, régler le nom d'affichage, le sous-titre, l'image (URL HTTPS ou image native), le style (sombre, épique, arcanique, SF, robot, pierre, plante, terre, dragon, démon, fantôme, horreur), la couleur d'accent, la durée de 10 à 15 secondes et le mode de vie (barre rouge, état qualitatif ou masqué), en haut ou en bas. Enregistrer et vérifier l'aperçu local. Un tracker PV unique avec max positif est nécessaire pour la barre.
5. Au lancement du combat, les boss inscrits et non vaincus de la scène active deviennent visibles et actifs. Les autres participants masqués restent inactifs. Chaque client équipé avec Boss actif ouvre une présentation non interactive : apparition limitée à la fenêtre temporelle du combat, sur un bandeau noir semi-transparent dégradé (bords transparents, centre assombri), comme l'annonce Initiative. La carte reste visible. Ensuite, seuls le nom et la barre de vie en haut/bas restent en surimpression : aucun fond plein écran ni panneau opaque. La carte et ses interactions restent accessibles. La barre est toujours rouge, indépendamment du style. En mode texte, le libellé et les seuils sont ceux de l'Initiative côté joueur ; aucun chiffre de PV n'est affiché. Les marges du HUD sont adaptées à la hauteur du viewport pour dégager les menus Owlbear. Si plusieurs boss sont présents, les cartes et barres sont affichées ensemble.
6. Une annonce de victoire de quatre secondes se déclenche sur la transition d'un boss visible et vivant vers un boss vaincu (règles d'Initiative et PV). Elle affiche « Vous avez vaincu », le nom et le sous-titre éventuel, sans image ni barre. Le prochain bandeau de tour et le recentrage de caméra attendent la fin de la victoire puis 2,5 secondes. Les autres boss restent suivis ; aucune modification du token. La barre disparaît si le boss est vaincu, masqué, désactivé, retiré de Stats/Initiative ou du mode Boss, ou si le combat se termine. La suppression du mode Boss ne retire pas les statistiques ou l'inscription Initiative. Le boss n'est pas automatiquement remasqué après le combat.

## Architecture et contraintes

La configuration version 1 est portée par la métadonnée objet `fr.quentin.tactical-gm-suite/boss-profile`, incluse dans les sauvegardes globales. Pas de nouveau payload de salle, ni duplication des PV, ni upload d'image, ni service externe. Les références HTTPS sont limitées et validées ; l'hôte de l'image doit autoriser son chargement par les clients. Les métadonnées d'objets ne sont pas un coffre secret. Les images ne sont affichées qu'après la visibilité et l'activation effectives.

Le service local utilise les événements de scène et d'Initiative mutualisés et une modale Owlbear transparente à pointeur désactivé. L'iframe de présentation n'applique pas le thème des panneaux ; les couches sont transparentes dès le chargement, et le document n'impose pas de color-scheme sombre (qui peut rendre le canvas de l'iframe opaque). Au démarrage, le service ferme une éventuelle ancienne modale avant de restaurer uniquement le HUD ou la cinématique encore valide. Les composants visuels mémorisés évitent de recalculer la cinématique lors d'une variation de PV ; la largeur de remplissage est animée sans rouvrir le HUD. L'introduction utilise l'heure de création de la rencontre ; un client en retard ne rejoue pas une introduction expirée. Les annonces de tour ordinaires sont suspendues pendant l'introduction. Les mutations d'inscription sont réservées au MJ, gardées par la salle et la scène ; les écritures objet et salle ne sont pas transactionnelles. En cas d'échec partiel, vérifier l'inscription et la réparer avant le combat.

Recette réelle nécessaire : apparition, HUD, interaction avec la carte et autres fenêtres, client distant/Cast, changements de scène, plusieurs boss, PV et conditions, désactivation locale, images indisponibles, sauvegarde globale.

## Son d'ouverture

Le service de fond joue une seule fois par rencontre et par client le fichier statique `public/boss-intro.mp3` pendant l'apparition, avec un garde de rejeu en sessionStorage et sans métadonnées supplémentaires. Le son est arrêté si l'introduction expire, si la scène change ou si le module est désactivé. L'autorisation autoplay de l'extension et du navigateur reste nécessaire. L'asset audio doit être présent au chemin indiqué ; une erreur de chargement ne bloque pas la présentation.

## Cinématique de victoire

Chaque client détecte localement les transitions réelles après hydratation. Une seconde modale transparente, indépendante du HUD, utilise un instantané public borné dans le fragment de son URL, sans écriture de salle. Les victoires simultanées sont mises en file (12 maximum). Aucun rejeu après F5, aucun déclenchement lors du masquage, de la suppression ou de la fin de combat seule. Le changement de scène annule la file. Le mouvement réduit du système est respecté. Aucun son de victoire ajouté.

La défaite réelle du dernier participant de type Ennemi clôt le combat dans la même mutation Initiative, sans annoncer un tour suivant. Les ennemis vivants cachés ou inactifs comptent comme renforts ; les combats sans ennemis et les simples retraits ne déclenchent pas cette clôture. Les participants vaincus sont retirés selon la logique existante de fin de combat. La victoire du boss reste affichable même si la clôture arrive avant la notification de PV.
