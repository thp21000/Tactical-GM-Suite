# Consolidation technique — plan validé le 6 décembre 2026

Référence de l’audit : 0.4.33, commit 39e1319b25c039468ba28ef40663e4bbe3202503.

| Étape | Objectif | État |
|---|---|---|
| 1 | Infrastructure Local First, quotas et diagnostic | 0.4.34 : premier socle livré ; migrations de données par module à venir |
| 2 | Sauvegardes automatiques, restauration et reprise après erreur | 0.4.35 : historique automatique et journal de récupération ; restauration transactionnelle, migrations et recette à poursuivre |
| 3 | Calendrier : index public compact, échanges à la demande | 0.4.36 : transport v2 intégré ; validation réelle et migration IndexedDB du projet à poursuivre |
| 4 | Stats : séparation public/privé, presets, overlays | 0.4.41 : modèles, permissions et notes privées locales ; valeurs, conditions et overlays à traiter |
| 5 | Initiative : état compact, lectures et écritures minimales | À faire |
| 6 | Distances : bibliothèques locales et cache géométrique | À faire |
| 7 | Loot Tables : IndexedDB, sécurité Broadcast, pagination | À faire |
| 8 | Cycle de vie des modules et passerelle SDK | Passerelle room amorcée en 0.4.34 |
| 9 | Ressources graphiques et sonores, nettoyage du code | À faire |
| 10 | Design system, responsive et accessibilité | À faire |

## Principes non négociables

- Local First : localStorage pour les petites préférences, IndexedDB pour les données volumineuses et les copies de sécurité. Aucun service externe.
- Ne pas supprimer une ancienne donnée avant migration validée et sauvegarde récupérable. Pas de modification des dépôts autonomes.
- Room : quota officiel partagé inférieur à 16 kB ([documentation Owlbear](https://docs.owlbear.rodeo/extensions/apis/room/)). Budget cible interne 4 kB, pas une limite bloquante. Comptage UTF-8 du JSON complet, autres extensions incluses. Le SDK reste l'autorité finale.
- Les données privées ne doivent pas être envoyées à un client non autorisé. Masquage graphique ≠ confidentialité. Une migration de confidentialité doit tenir compte des joueurs autorisés à modifier les données.
- Les données partagées indispensables restent synchronisées, notamment en l’absence du MJ. Broadcast est éphémère, non une sauvegarde.
- Tester les migrations, le changement de salle/scène, le multijoueur, les erreurs, le retour arrière et les quotas avant suppression d’un ancien stockage.

## 0.4.34 — Premier socle

La passerelle roomGateway regroupe les lectures concurrentes dans un iframe et sérialise les écritures de sept chemins actifs de la suite. Elle vérifie le rôle MJ, conserve les clés des autres extensions, ignore les valeurs identiques et bloque une écriture dont le JSON résultant estimé atteint 16 000 octets. Les suppressions via undefined sont comptées de façon conservatrice jusqu’à relecture. Le verrou Web Locks ne coordonne que les contextes locaux compatibles, pas les autres clients ou extensions. Ce n’est pas une transaction distribuée.

La page Paramètres → Maintenance → Performances et stockage mesure à la demande les octets JSON de la room, ventilés par module, et les données locales de la suite. L’estimation de quota navigateur est celle de l’origine Web, pas uniquement de Tactical GM Suite. Aucun compteur de requêtes SDK n’est encore présenté.

IndexedDB v1 : checkpoints au format des exports existants, 8 copies maximum par salle, 25 Mio maximum par copie et 50 Mio pour l’archive totale. L'insertion et la purge des plus anciennes copies de la salle sont transactionnelles. Si le quota global est dépassé, l'opération échoue sans effacer les autres salles. Le MJ peut créer, télécharger et supprimer des copies dans Maintenance. Un import doit avoir une copie préalable confirmée en IndexedDB avant toute écriture ; sinon il est refusé. Ce n’est pas encore un rollback automatique ni une sauvegarde périodique. Les données existantes restent dans leurs stockages actuels, aucun déplacement destructif. Les copies locales disparaissent si les données du navigateur sont effacées.

## Critères de recette

- Vérifier le quota réel de la salle et comparer avant/après les futures migrations.
- Importer un fichier valide et vérifier la présence du checkpoint ; simuler un IndexedDB bloqué ou plein : aucune mutation ne doit commencer.
- Vérifier les copies dans deux salles distinctes, la purge transactionnelle, l'export et la suppression confirmée.
- Vérifier les caractères multioctets, les écritures identiques, les clés d’autres extensions et le dépassement du budget. Vérifier le comportement réel du SDK pour les suppressions.
- Recette multijoueur et tests navigateur encore nécessaires.

## 0.4.35 — Historique automatique et reprise contrôlée

Le background MJ marque les données modifiées via événements SDK/stockage. Toutes les 15 minutes au plus, si la scène est prête, collecte et empreinte SHA-256 du contenu utile (hors navigation/scroll/horodatage). Copie IndexedDB seulement si différente de la précédente. La rétention combine 12 récentes, 7 jours UTC distincts, 4 semaines UTC distinctes (avec chevauchements) et jusqu’à 8 manuelles/pré-import ordinaires par salle. Sous pression, les automatiques de la salle sont purgées d’abord ; les récupérations non résolues et autres salles ne sont pas purgées. Budget global 50 Mio et copie 25 Mio. Les anciennes copies v1 restent lisibles. Un verrou local coordonne sauvegardes et imports lorsque disponible. Les exports de la room utilisent les valeurs persistées, sans initialisation du calendrier ou des bibliothèques. Le checkpoint pré-import est marqué pending avant les mutations, complete après succès ou failed après erreur ; pending/failed sont protégés jusqu’à résolution explicite. Une restauration interrompue reste manuelle (télécharger puis réimporter après vérification) : aucun rollback automatique ni suspension globale des services, pas de transaction distribuée. Les lectures ne sont pas atomiques entre room, scène et navigateur. Les sauvegardes ne tournent que lorsque le background Owlbear est actif. Tester en navigateur réel avant migration destructive.

## 0.4.36 — Calendrier public compact

Le projet privé ne change pas de stockage. Le background MJ calcule la projection publique filtrée, son empreinte SHA-256 et la révision. La room ne conserve plus que l’index v2 (date formatée si autorisée, révision, empreinte, disponibilité), et l’ancienne clé de snapshot est remplacée par null lors de la première publication réussie. Pas de suppression du projet privé, pas d’écriture si l’empreinte reste identique. Le MJ répond aux demandes même panneau fermé, après vérification du rôle et de la connexion ; les joueurs acceptent uniquement les fragments de connexions GM correspondant à l’index courant. Gzip si disponible, sinon texte UTF-8 ; fragments de 9000 octets avant Base64, maximum 16 fragments, 256 Kio décompressés, trois demandes espacées de 5 s et réponse GM temporisée. Pas de diffusion privée ; la visibilité des sections du jour désactivées et du mois désactivé filtre davantage la projection, sans prétendre rendre toutes les préférences graphiques confidentielles. Les liens publics sont limités à HTTP(S) dans la fenêtre de détail. Cache local par salle et empreinte ; pas d'affichage d'un cache périmé après changement de révision. Nouveau joueur sans MJ : date si autorisée, détails en attente. Ancienne version : recharger tous les clients ; lecture de l'ancien snapshot tant qu'il n'a pas été migré. Si la projection est trop volumineuse, l'index indique indisponibilité, sans tronquer silencieusement les événements. L'onglet GM est mémorisé séparément et n'appelle plus updateProject. La recette multijoueur, les mesures réelles de quota et la migration IndexedDB du projet restent à faire.

### 0.4.37 — Correctif CI

Remplacement du nombre figé de clés de traduction Calendrier par une vérification de parité FR/EN, du minimum historique et des valeurs non vides. Protocole public v2 inchangé.

## 0.4.39 — Modèles Stats locaux

IndexedDB v2 ajoute documents sans supprimer checkpoints. Bibliothèque PF2e/D&D isolée par salle, accès logiciel GM. Migration à l’ouverture Stats ou lors de l’utilisation du menu de création de profil : valider l’ancienne bibliothèque, écrire dans IndexedDB, retirer les modèles de l’état room seulement si la signature héritée est inchangée dans une lecture fraîche. Conflit ou échec de stockage : conserver l’état partagé et signaler l’erreur. Modifications des modèles indépendantes des modifications des tokens ; un changement de PV ne réécrit pas la bibliothèque, et une modification de modèle seule n’écrit pas l’état de combat partagé (hors migration). Exports Stats/globaux comprennent le document local, imports anciens avec modèles dans la room migrés au format local, sauvegardes automatiques déclenchées par signal local. Les modèles sont spécifiques au navigateur, pas synchronisés entre MJ ; exporter avant changement de navigateur/MJ. Les profils sur tokens, groupes et paramètres partagés ne sont pas migrés, et restent lisibles aux clients concernés. La confidentialité des trackers/notes et la génération locale des overlays restent à traiter. Recette : sauvegarde avant migration, comparaison des modèles des deux systèmes, changement de navigateur, échec IndexedDB, conflit de migration, menu contextuel, import ancien et automatique, quota avant/après. Pas de transaction distribuée ni de coordination entre MJ distants.

## 0.4.40 — Durcissement des permissions Stats

Vérifier le rôle SDK au service de mutation ; les joueurs peuvent modifier les seules valeurs autorisées du tracker assigné par identifiant stable (pas le nom), sans changer la configuration ni les autres champs. Le menu Conditions utilise la politique de salle, masque les conditions non visibles et refuse les changements directs ou indirects de celles-ci. Les notes du profil ne sont plus affichées aux joueurs. Les sons des trackers non publics restent locaux, et les sons des tokens masqués par le profil ne sont pas diffusés. L'assignation Core et la création/suppression de suivi sont réservées au GM. Patch des réglages de salle sur état frais dans la passerelle ; index d'items pour l'hydratation des instances. Aucune migration destructive des profils : les valeurs privées restent dans les métadonnées Owlbear et ne sont donc pas confidentielles face à un client inspectant ces données. La séparation complète doit traiter l'initiative qualitative, les duplications natives, la restauration, les conditions, les changements de rôle, les menus et le rendu des overlays. Réassigner les anciens profils liés uniquement au nom si nécessaire. Tester les modifications des joueurs, changement de rôle, conditions privées et implications, Cast et sons, UI notes, sauvegardes. Aucun gain de quota room important attendu de cette étape.

## 0.4.41 — Notes privées des tokens liés

Les notes textuelles des profils de tokens liés sont migrées dans IndexedDB par salle (documents v2 existants). Le background GM inspecte les scènes chargées, sans polling, traite les notes anciennes en lots de 40, écrit les textes localement avant de modifier uniquement les champs concernés sur les drafts SDK, avec vérification de l'identité, de la référence et de la note d'origine. Le token conserve une référence UUID opaque distincte du profil, jamais le texte après migration. Une note modifiée reçoit une nouvelle référence immuable ; les copies natives peuvent donc conserver la note précédente et diverger. Les notes anciennes restent dans la bibliothèque pour préserver les références de scènes non ouvertes et les copies ; pas de purge automatique, plafond du document 25 Mio, erreurs visibles. La fiche GM contient un éditeur distinct, chargé à partir d'une lecture commune du document, non depuis le profil. Le verrou de sauvegarde local coordonne migrations, édition et imports lorsque disponible. Import/exports Stats/globaux comprennent le document par salle et les références sur la scène ; restauration fusionne les références immuables et vérifie leur présence avant mutation. Anciens exports sans référence gardent les notes héritées et sont migrés après restauration. Les notes des anciens snapshots room non liés et celles des conditions ne sont pas migrées ; le code ne prétend pas garantir la confidentialité de ces données ni celle des trackers. Les notes déjà transmises ne peuvent être retirées des anciens caches clients. Un autre navigateur/MJ doit importer les données ; note manquante ou conflit bloque l'édition. Recharger tous les clients. Recette : notes existantes, doublon natif, changement de PV, retrait/réajout, changement de scène, export/import, refus de quota et rôle joueur. La réduction concerne surtout les métadonnées des items et non la room.
