# Sauvegarde et restauration JSON

Documentation de référence — version 0.4.72, 6 décembre 2026.

Les panneaux Importer / Exporter se trouvent dans Stats → Réglages et Paramètres → Général. Dans Distances et Initiative, le bouton icône de base de données en bas à droite ouvre un dialogue défilable. L'accès aux données d'une salle est réservé au MJ. Les fichiers contiennent des données privées : ne pas les distribuer aux joueurs.

| Portée | Contenu |
|---|---|
| Stats | Presets et état de salle, réglages d'affichage/son, profils intégrés et assignations de la scène, stockage local Stats |
| Distances | Bibliothèques de portée PF2e/D&D, réglages locaux, profils de déplacement et portée des tokens de la scène |
| Initiative | Rencontre, participants, groupes, état des tours, profils et visibilité de la scène |
| Global | Les trois précédents, paramètres et système, calendrier local de la salle, profil météo de scène lorsqu'identifiable, bibliothèques Loot PF2e/D&D, préférences UI locales prises en charge |

Export : télécharger un JSON versionné. Import : choisir un fichier du même type, lire le résumé, confirmer. Une copie de l'état courant est proposée au téléchargement avant restauration. Recharger l'extension après succès. La restauration remplace les valeurs incluses dans le fichier, sans supprimer les objets Owlbear ni les tokens ajoutés après l'export. Elle est bloquée pendant un combat actif. La salle doit correspondre ; les imports par module exigent le même système et les identifiants de la carte/tokens sauvegardés doivent toujours exister dans la scène ouverte. Le global peut restaurer le système sauvegardé.

Le SDK ne fournit pas un inventaire de toutes les scènes non chargées. Les sauvegardes ne sont pas des exports complets Owlbear : pas de cartes, images, fichiers, autres extensions, scènes non chargées ni données privées des navigateurs d'autres joueurs/MJ. Les instantanés publics du calendrier et overlays sont reconstruits par les services existants. Un export sans scène identifiable ne contient pas son profil météo. Le navigateur doit autoriser les téléchargements. Un échec intermédiaire SDK peut avoir appliqué une partie des modifications ; conserver les exports préalables et vérifier l'état avant de réessayer. Réaliser les imports sans autre MJ en train de modifier les données.

Une copie de récupération est enregistrée dans IndexedDB avant la restauration. Une erreur de stockage bloque la restauration. Paramètres → Maintenance → Performances et stockage permet de créer, télécharger et supprimer des copies. Conserver des exports externes. Le contrôle du quota de room précède les écritures, mais les mutations SDK ne sont pas transactionnelles.

## Historique local et récupération

Sauvegardes automatiques MJ au maximum toutes les 15 min sur changement utile, rétention 12 récentes / 7 jours / 4 semaines (chevauchements et budget 50 Mio), interrupteur par salle dans Maintenance. Copies pré-import protégées si restauration interrompue ; télécharger et réimporter après vérification, puis marquer résolue. Aucun rollback automatique. Vérifier les changements de scène, rôle, copies v1, quota, interruption de restauration et absence d’écriture room par les sauvegardes automatiques. Les sauvegardes ne couvrent que les scènes ouvertes au moment de la capture.

## Stockage pris en charge

| Données | Emplacement et restauration |
|---|---|
| Presets Stats, bibliothèque de portée | IndexedDB par salle, séparés par système ; migration héritée validée avant retrait de la copie de salle |
| Notes privées des tokens liés et note/source des conditions liées | IndexedDB par salle, références opaques sur le profil ; exports Stats et global incluent la bibliothèque privée |
| Loot | IndexedDB par système et navigateur ; révisions, validation, anciens exports JSON compatibles |
| Calendrier privé | localStorage par salle ; export spécifique et global ; pas de partage du projet privé |
| Préférences et UI | localStorage ; état léger et navigation |
| Initiative et réglages Stats | Métadonnées compactes, normalisées à la lecture et à la restauration |

La taille maximale d'un checkpoint est de 25 Mio, le budget global de l'archive de 50 Mio. La rétention conserve jusqu'à huit copies manuelles/pré-import ordinaires par salle, en plus de l'historique automatique ; les récupérations pending/failed sont protégées.

## En cas d'interruption

La collecte et la restauration vérifient la salle, la scène et le rôle ; une transition détectée annule les écritures suivantes. Une requête déjà envoyée peut avoir abouti. Le checkpoint pré-import reste protégé si une mutation a commencé. Dans Maintenance, télécharger la copie de récupération, vérifier salle et scène, revenir hors combat, réimporter puis marquer la récupération résolue. Pas de rollback automatique ni transaction distribuée. Voir [recette](../VALIDATION.md).

## Nettoyage des métadonnées tierces (0.5.33)
Dans Maintenance, ouvrir le détail des clés tierces. Sélection manuelle uniquement, désactiver les extensions concernées et vérifier les clés avant confirmation. Une copie locale et un téléchargement JSON précèdent toute tentative de suppression via le marqueur SDK undefined ; une relecture vérifie le résultat. La restauration JSON accepte uniquement la même salle et les clés absentes, sous le quota. Aucune suppression des clés Tactical GM Suite, des scènes ou des tokens. Ne pas diffuser les fichiers qui peuvent contenir des données privées. Les extensions tierces peuvent réécrire leurs données ; la suppression réelle doit être testée dans Owlbear.
