# Tables de butin — Tactical GM Suite

Documentation de référence — version 0.4.72, 6 décembre 2026.

Port local de [Loot Tables for OBR](https://github.com/thp21000/loot-tables-for-OBR/tree/f49e4d03fd585ba9cea2eb77c722348317f17c1e), sans modification du dépôt source ni dépendance d’exécution envers celui-ci.

## Utilisation

- Module activé par défaut (y compris lors de la migration des anciennes préférences), désactivable dans Paramètres → Modules. Navigation dans la barre latérale et le tableau de bord.
- Système de jeu partagé de la salle : PF2e ou D&D 5e. Le mode générique affiche une indication et ne charge aucune bibliothèque. Aucun sélecteur de système ou de langue dans le module. Le changement de système recharge l’interface et la bibliothèque correspondante ; les formulaires non enregistrés et les tirages non validés sont abandonnés.
- Langue locale de la suite : français/anglais, dictionnaires communs sous le préfixe lootAddon. Les noms et les contenus personnalisés restent inchangés.
- Conserver les fonctions de création, édition, aperçu, tri, recherche, duplication, suppression, filtres de tirage, historique de session, relance, import/export CSV/JSON et validation des gains. Les contrôles de gestion et de tirage restent réservés au MJ.
- Les gains validés sont partagés sur un canal Broadcast propre à la suite. Le background reçoit les résultats même lorsque le panneau est fermé ; les clients dont le module est désactivé ignorent ces messages. La fenêtre de gain utilise l’URL interne de Tactical GM Suite. Les prix et monnaies restent chez le MJ émetteur et ne sont pas transmis. Les gains sont éphémères, pas une sauvegarde de la bibliothèque.

## Sauvegarde et migration

Les tables résident dans IndexedDB, indépendamment de l’addon autonome, et sont séparées par système. Les clés historiques tgm-loot-tables-pf2e et tgm-loot-tables-dnd5e restent compatibles pour la migration et l'export. Les préférences de liste sont également séparées. Pas de synchronisation cloud des bibliothèques ni de partage automatique des tables privées.

Dans l’addon autonome, exporter les tables du système courant en JSON. Dans Tactical GM Suite, choisir ce système dans Paramètres → Général, puis importer le fichier depuis Tables de butin. Répéter pour l’autre système si nécessaire. Les fichiers JSON déclarés pour un autre système sont refusés afin d’éviter la conversion silencieuse. Les CSV restent interprétés selon le système actif. Sauvegarder régulièrement les bibliothèques.

## Technique et limites

Sources copiées sous src/features/loot/vendor, chargement différé, thème global pour la palette principale, largeur Owlbear 1150 px sur la route Loot, retour à 560 px sur les autres routes ; hauteur dynamique plafonnée respectivement à 950 et 720 px, stockage et canal isolés. Les anciennes fenêtres de réglages et d’actualités de l’addon autonome ne sont pas reprises. Thème commun, cartes compactes, raccourcis supérieurs et modales harmonisés. L’aperçu conserve un défilement horizontal local si nécessaire (minima PF2e 690 px, D&D 660 px) ; tri, pagination et actions de table restent hors de cette grille. L’éditeur utilise une largeur minimale de 980 px et des actions par objet. La taille réelle dépend de l’espace disponible dans Owlbear. La recette multijoueur et l’ergonomie dans la taille réelle du popover restent à vérifier. Les tests de la suite ne remplacent pas cette recette.

## Stockage et migration

Bibliothèques PF2e/D&D par navigateur dans IndexedDB, validation avant migration, contrôle de révision et confirmation des écritures. Export global conserve les clés historiques ; import global restaure les documents locaux. Préférences UI légères restent en localStorage. Tester ancienne bibliothèque, quota, deux fenêtres, import/export, changement de rôle et de système, sauvegardes automatiques. Limite 25 Mio par document et 25 Mio par checkpoint global ; pas de synchronisation entre navigateurs. 

## Transport des gains

Broadcast v2 limité à 15 000 octets et 200 objets, vérification connexion/rôle du MJ, contrôle de forme, salle, fraîcheur et anti-rejeu. Les prix et monnaies ne sont plus transmis. Liens HTTP(S) seulement, neutralisation des formules CSV, erreur d'envoi visible. Recharger tous les clients ; tester deux comptes, Cast, reconnexion et gros tirage. 

## Pagination locale

12 tables par page, 40 objets par page en aperçu et en édition. Recherche et tri portent sur toutes les tables/objets avant pagination. Les tables repliées ne trient plus leurs objets. L'édition dispose d'une vue dédiée, conserve le brouillon complet entre pages et indique comment revenir au premier objet non validé. Ajout, duplication et collage rejoignent la page des nouveaux objets. Tirages, import/export et stockage IndexedDB continuent à utiliser les collections complètes ; aucune nouvelle métadonnée de salle. Les pages sont temporaires. Vérifier dans Owlbear la navigation, le filtre, les suppressions en dernière page et les modifications réparties sur plusieurs pages.
