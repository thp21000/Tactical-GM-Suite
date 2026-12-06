# Calendrier vivant — Tactical GM Suite

Port de [Calendar-OBR](https://github.com/thp21000/Calendar-OBR/tree/2e2a0b21f68888d3d62400811b15389fca63e5b8) au commit indiqué. Les sources sont copiées localement dans `src/features/calendar/vendor/`, sans dépendance d'exécution vers l'addon autonome et sans modification de son dépôt.

## Utilisation

Le module est activé par défaut (y compris lors de la migration des anciennes préférences), désactivable dans Paramètres → Modules. Comme pour les autres modules, la désactivation masque sa route locale ; elle ne désactive pas le service permanent. Le calendrier n'est pas lié au système de jeu ni aux rounds d'initiative.

| Onglet MJ | Fonction |
|---|---|
| Aujourd'hui | Date et heure, raccourcis temporels, contexte, biome, météo et prévisions, lunes, événements, alertes |
| Mois | Grille du calendrier, navigation, détails et notes du jour, prévisions |
| Événements | Gestion des événements calendaires, météorologiques et lunaires |
| Paramètres | Structure du calendrier, mois/jours/années, unités, saisons, lunes, biomes, météo avancée et simulation, profils météo de scène, visibilité joueur, notifications, packs et import/export |
| Joueur | Aperçu des informations publiques, réglables par le MJ |

Exemple : créer un calendrier fantasy, choisir un biome forestier, avancer de quelques heures dans Aujourd'hui, puis créer une fête récurrente dans Événements. Vérifier la vue Joueur avant de publier des informations de campagne. Les notes et événements réservés au MJ ne font pas partie du snapshot public.

## Migration et sauvegardes

1. Dans l'addon autonome, ouvrir Paramètres → Données → Exporter, sélectionner le projet complet, conserver le JSON.
2. Dans Tactical GM Suite → Calendrier → Paramètres → Données, importer ce JSON, choisir remplacement complet ou sections voulues et confirmer.
3. Vérifier date, événements, biomes, saisons, lunes et notes. Exporter à nouveau une sauvegarde indépendante.

Le format de projet et les types `calendar-obr.configuration` et `calendar-obr.custom-export` restent compatibles. L'import n'est pas une synchronisation continue ; il ne remplace pas automatiquement les données de l'autre extension. Les associations météo enregistrées dans les métadonnées des scènes sont propres à chaque addon et doivent être configurées à nouveau. Le stockage privé est local au navigateur MJ, séparé par identifiant de salle, pas un stockage cloud intégral. Changer de navigateur nécessite un export/import. Ne pas partager les exports privés avec les joueurs.

## Intégration technique

- Entrée native lazy-loaded `CalendarPage.tsx` ; navigation, paramètres, thème commun, français et anglais. Les onglets d'origine sont conservés.
- Dictionnaires centraux `fr.json` et `en.json` : préfixe `calendarAddon.`. Les noms personnalisés et les données historiques ne sont pas retraduits. Les packs et contenus bilingues du moteur restent FR/EN.
- Projet privé `tgm-calendar.project.<roomId>`, canal local séparé. Métadonnées publiques `fr.quentin.tactical-gm-suite/calendar/*`, clé météo par scène distincte. Identifiants outils/fenêtres séparés.
- Service background unique : publication filtrée, regroupement index/snapshot dans une écriture, comparaison de contenu, temporisation 400 ms. Pas de polling périodique de la scène ; réconciliation sur événements de scène et changements de profil. Les notifications publiques passent par les métadonnées et sont écoutées même si le panneau est fermé.
- Les joueurs ne chargent pas le projet privé ; ils lisent les instantanés filtrés du MJ. Les fenêtres de météo sont réservées au MJ. Les notifications publiques excluent le champ gmDescription.

## Limites / recette

Le port conserve les calculs et interfaces de Calendar-OBR ; les détails graphiques hérités (dont certaines couleurs fixes) n'ont pas tous été redessinés. Les textes de contenu et certains messages techniques hérités ne sont pas garantis intégralement traduits. Le service reste soumis aux limites de métadonnées Owlbear ; un snapshot très volumineux peut échouer. Un seul navigateur MJ doit être la source de vérité d'une campagne. Les modifications simultanées depuis plusieurs MJ ne sont pas fusionnées automatiquement. Pas de lien automatique entre initiative et calendrier. Les tests de portage ciblent date, import/export, météo et filtrage public ; la recette multiclient réelle est indispensable.

Spécifications originales : [calendrier](https://github.com/thp21000/Calendar-OBR/blob/2e2a0b21f68888d3d62400811b15389fca63e5b8/docs/CALENDAR_SPEC.md), [météo](https://github.com/thp21000/Calendar-OBR/blob/2e2a0b21f68888d3d62400811b15389fca63e5b8/docs/WEATHER_DESIGN.md), [packs](https://github.com/thp21000/Calendar-OBR/blob/2e2a0b21f68888d3d62400811b15389fca63e5b8/docs/PACKS_DESIGN.md). [Recette](../VALIDATION.md).

## 0.4.36 — Synchronisation publique v2

Index de révision, date autorisée et empreinte dans la room. Ancien snapshot public remplacé par null lors de publication GM valide. Détails compressés à la demande, cache local par salle, fragments bornés, contrôle de la connexion GM, contrôle d’intégrité et révisions. Sans MJ ni cache courant, affichage limité et possibilité de réessayer. Tous les clients doivent recharger l’extension. Le calendrier privé et l’addon autonome restent inchangés. Tester les arrivées tardives, le MJ panneau fermé, les changements de date/visibilité, l’absence du MJ, le cache périmé, les descriptions longues, les erreurs réseau et le quota de room avant/après. Le changement d’onglet GM est local et ne sauvegarde plus le projet.
