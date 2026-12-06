# Sauvegarde et restauration JSON

Les panneaux Importer / Exporter se trouvent dans Stats → Réglages et Paramètres → Général. Dans Distances et Initiative, le bouton icône de base de données en bas à droite ouvre un dialogue défilable. L'accès aux données d'une salle est réservé au MJ. Les fichiers contiennent des données privées : ne pas les distribuer aux joueurs.

| Portée | Contenu |
|---|---|
| Stats | Presets et état de salle, réglages d'affichage/son, profils intégrés et assignations de la scène, stockage local Stats |
| Distances | Bibliothèques de portée PF2e/D&D, réglages locaux, profils de déplacement et portée des tokens de la scène |
| Initiative | Rencontre, participants, groupes, état des tours, profils et visibilité de la scène |
| Global | Les trois précédents, paramètres et système, calendrier local de la salle, profil météo de scène lorsqu'identifiable, bibliothèques Loot PF2e/D&D, préférences UI locales prises en charge |

Export : télécharger un JSON versionné. Import : choisir un fichier du même type, lire le résumé, confirmer. Une copie de l'état courant est proposée au téléchargement avant restauration. Recharger l'extension après succès. La restauration remplace les valeurs incluses dans le fichier, sans supprimer les objets Owlbear ni les tokens ajoutés après l'export. Elle est bloquée pendant un combat actif. La salle doit correspondre ; les imports par module exigent le même système et les identifiants de la carte/tokens sauvegardés doivent toujours exister dans la scène ouverte. Le global peut restaurer le système sauvegardé.

Le SDK ne fournit pas un inventaire de toutes les scènes non chargées. Les sauvegardes ne sont pas des exports complets Owlbear : pas de cartes, images, fichiers, autres extensions, scènes non chargées ni données privées des navigateurs d'autres joueurs/MJ. Les instantanés publics du calendrier et overlays sont reconstruits par les services existants. Un export sans scène identifiable ne contient pas son profil météo. Le navigateur doit autoriser les téléchargements. Un échec intermédiaire SDK peut avoir appliqué une partie des modifications ; conserver les exports préalables et vérifier l'état avant de réessayer. Réaliser les imports sans autre MJ en train de modifier les données.

Depuis 0.4.34 une copie de récupération est enregistrée dans IndexedDB avant la restauration. Une erreur de stockage bloque la restauration. Paramètres → Maintenance → Performances et stockage permet de créer, télécharger et supprimer des copies. Conserver des exports externes. Le contrôle du quota de room précède les écritures, mais les mutations SDK ne sont pas transactionnelles.

## 0.4.35 — Historique local et récupération

Sauvegardes automatiques MJ au maximum toutes les 15 min sur changement utile, rétention 12 récentes / 7 jours / 4 semaines (chevauchements et budget 50 Mio), interrupteur par salle dans Maintenance. Copies pré-import protégées si restauration interrompue ; télécharger et réimporter après vérification, puis marquer résolue. Aucun rollback automatique. Vérifier les changements de scène, rôle, copies v1, quota, interruption de restauration et absence d’écriture room par les sauvegardes automatiques. Les sauvegardes ne couvrent que les scènes ouvertes au moment de la capture.

## 0.4.39 — Modèles Stats locaux

Bibliothèque IndexedDB par salle (PF2e et D&D), migration vérifiée depuis les anciennes métadonnées room et prise en compte dans sauvegardes Stats/globales. Tester conservation des modèles personnalisés, menu contextuel, changement de système, modification des PV, export/import ancien, sauvegarde automatique, stockage indisponible et changement de navigateur. Les profils des tokens ne sont pas modifiés. Les autres MJ doivent disposer d’un export de la bibliothèque.

## 0.4.41 — Notes privées locales

Notes des tokens liés migrées dans IndexedDB, référence opaque conservée sur le token, édition indépendante, conservation des copies lors de duplication, export/import Stats et global, contrôle des conflits. Les notes historiques des tokens non liés et conditions restent inchangées. Tester migration, modification, duplication, retrait/réajout, restauration, absence de stockage dans un autre navigateur et comportement joueur. Le stockage local est propre au navigateur ; conserver des exports externes. Pas de purge automatique des références historiques.

## 0.4.43 — Textes privés des conditions

Migration des champs historiques note/source des conditions canoniques liées dans IndexedDB, référence opaque par condition et lecture MJ dans le menu contextuel. Les exports utilisent la bibliothèque privée existante et les imports valident les références. Valeurs, durées, identités des conditions et règles inchangées. Vérifier les anciennes conditions, la duplication, le changement de navigateur et les imports ; les valeurs numériques et conditions MJ complètes restent à migrer.

## 0.4.46 — Bibliothèques de portée locales

Catalogues PF2e/D&D dans IndexedDB par salle, migration GM après validation et copie locale, petit marqueur dans la room. Équipements déjà copiés sur les tokens inchangés. Les modifications du catalogue ne publient plus ses objets dans la room. Exports Distances/globaux et sauvegardes automatiques compatibles ; anciens fichiers convertis à l’import. Tester changement de navigateur, migration, conflit, équipement, quota et passage PF2e/D&D. Le catalogue est propre au navigateur ; conserver des exports externes et recharger les clients anciens.

## 0.4.48 — Stockage Loot Tables

Bibliothèques PF2e/D&D par navigateur dans IndexedDB, validation avant migration, contrôle de révision et confirmation des écritures. Export global conserve les clés historiques ; import global restaure les documents locaux. Préférences UI légères restent en localStorage. Tester ancienne bibliothèque, quota, deux fenêtres, import/export, changement de rôle et de système, sauvegardes automatiques. Limite 25 Mio par document et 25 Mio par checkpoint global ; pas de synchronisation entre navigateurs. Broadcast et pagination non modifiés.
