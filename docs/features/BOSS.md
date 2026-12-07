# Mode Boss

Documentation de référence — version 0.4.77.

## Préparer une rencontre

1. Activer Boss, Stat Tracker et Initiative dans Paramètres.
2. Clic droit sur un token de la scène → GM Tactical Tools → Ajouter en mode Boss, avant le début du combat.
3. Le token est masqué, suivi comme Ennemi et ajouté à l'Initiative désactivé et masqué. Un nouveau profil reçoit le preset Ennemi du système actif ; un profil déjà configuré conserve ses trackers.
4. Dans Boss, choisir le token, régler le nom d'affichage, le sous-titre, l'image (URL HTTPS ou image native), le style sombre/épique/arcanique, la couleur d'accent, la durée de 10 à 15 secondes et la position de la barre. Enregistrer et vérifier l'aperçu local. Un tracker PV unique avec max positif est nécessaire pour la barre.
5. Au lancement du combat, les boss inscrits et non vaincus de la scène active deviennent visibles et actifs. Les autres participants masqués restent inactifs. Chaque client équipé avec Boss actif ouvre une présentation non interactive : apparition limitée à la fenêtre temporelle du combat, sur un bandeau noir semi-transparent dégradé (bords transparents, centre assombri), comme l'annonce Initiative. La carte reste visible. Ensuite, seuls le nom et la barre de vie en haut/bas restent en surimpression : aucun fond plein écran ni panneau opaque. La carte et ses interactions restent accessibles. Les PV exacts ne sont pas affichés, mais la proportion est visible. Si plusieurs boss sont présents, les cartes et barres sont affichées ensemble.
6. La barre disparaît si le boss est vaincu, masqué, désactivé, retiré de Stats/Initiative ou du mode Boss, ou si le combat se termine. La suppression du mode Boss ne retire pas les statistiques ou l'inscription Initiative. Le boss n'est pas automatiquement remasqué après le combat.

## Architecture et contraintes

La configuration version 1 est portée par la métadonnée objet `fr.quentin.tactical-gm-suite/boss-profile`, incluse dans les sauvegardes globales. Pas de nouveau payload de salle, ni duplication des PV, ni upload d'image, ni service externe. Les références HTTPS sont limitées et validées ; l'hôte de l'image doit autoriser son chargement par les clients. Les métadonnées d'objets ne sont pas un coffre secret. Les images ne sont affichées qu'après la visibilité et l'activation effectives.

Le service local utilise les événements de scène et d'Initiative mutualisés et une modale Owlbear transparente à pointeur désactivé. L'iframe de présentation n'applique pas le thème des panneaux ; les couches sont transparentes dès le chargement, et le document n'impose pas de color-scheme sombre (qui peut rendre le canvas de l'iframe opaque). Au démarrage, le service ferme une éventuelle ancienne modale avant de restaurer uniquement le HUD ou la cinématique encore valide. Les composants visuels mémorisés évitent de recalculer la cinématique lors d'une variation de PV ; la largeur de remplissage est animée sans rouvrir le HUD. L'introduction utilise l'heure de création de la rencontre ; un client en retard ne rejoue pas une introduction expirée. Les annonces de tour ordinaires sont suspendues pendant l'introduction. Les mutations d'inscription sont réservées au MJ, gardées par la salle et la scène ; les écritures objet et salle ne sont pas transactionnelles. En cas d'échec partiel, vérifier l'inscription et la réparer avant le combat.

Recette réelle nécessaire : apparition, HUD, interaction avec la carte et autres fenêtres, client distant/Cast, changements de scène, plusieurs boss, PV et conditions, désactivation locale, images indisponibles, sauvegarde globale.
