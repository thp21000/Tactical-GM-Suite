# Calendrier vivant — Tactical GM Suite

Documentation de référence — version 0.4.72, 6 décembre 2026.

Port de [Calendar-OBR](https://github.com/thp21000/Calendar-OBR/tree/2e2a0b21f68888d3d62400811b15389fca63e5b8) au commit indiqué. Les sources sont copiées localement dans `src/features/calendar/vendor/`, sans dépendance d'exécution vers l'addon autonome et sans modification de son dépôt.

## Utilisation

Le module est activé par défaut (y compris lors de la migration des anciennes préférences), désactivable dans Paramètres → Modules. La désactivation masque sa route et suspend les notifications/outils locaux ; la publication et la synchronisation météo partagées indispensables restent actives. Le calendrier n'est pas lié au système de jeu ni aux rounds d'initiative.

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
- Service background unique : publication filtrée, comparaison de contenu, temporisation 400 ms. Index public v2 compact dans la salle, détails compressés transmis à la demande via Broadcast ; cache local, validation de la connexion GM, intégrité, révision et fragments bornés. Pas de polling périodique de la scène. Les notifications passent par Broadcast v2 validé (salle, émetteur GM, âge, taille, type, anti-rejeu) ; pas de métadonnée de notification persistante. Elles sont écoutées panneau fermé si le module est actif.
- Les joueurs ne chargent pas le projet privé ; ils lisent les instantanés filtrés du MJ. Les fenêtres de météo sont réservées au MJ. Les notifications publiques excluent le champ gmDescription.

## Limites / recette

Le port conserve les calculs et interfaces de Calendar-OBR ; les détails graphiques hérités (dont certaines couleurs fixes) n'ont pas tous été redessinés. Les textes de contenu et certains messages techniques hérités ne sont pas garantis intégralement traduits. Le service reste soumis aux limites de métadonnées Owlbear ; les détails volumineux restent soumis aux limites du transport. Sans MJ ni cache courant, la vue publique est limitée. Un seul navigateur MJ doit être la source de vérité d'une campagne. Les modifications simultanées depuis plusieurs MJ ne sont pas fusionnées automatiquement. Pas de lien automatique entre initiative et calendrier. Les tests de portage ciblent date, import/export, météo et filtrage public ; la recette multiclient réelle est indispensable.

Spécifications originales : [calendrier](https://github.com/thp21000/Calendar-OBR/blob/2e2a0b21f68888d3d62400811b15389fca63e5b8/docs/CALENDAR_SPEC.md), [météo](https://github.com/thp21000/Calendar-OBR/blob/2e2a0b21f68888d3d62400811b15389fca63e5b8/docs/WEATHER_DESIGN.md), [packs](https://github.com/thp21000/Calendar-OBR/blob/2e2a0b21f68888d3d62400811b15389fca63e5b8/docs/PACKS_DESIGN.md). [Recette](../VALIDATION.md).

## Synchronisation publique et notifications

Index de révision, date autorisée et empreinte dans la room. Ancien snapshot public remplacé par null lors de publication GM valide. Détails compressés à la demande, cache local par salle, fragments bornés, contrôle de la connexion GM, contrôle d’intégrité et révisions. Sans MJ ni cache courant, affichage limité et possibilité de réessayer. Recharger tous les clients après une mise à jour. Le calendrier privé et l’addon autonome restent inchangés. Les notifications sont éphémères, non rejouées à l'arrivée tardive ; leur texte GM est exclu des destinataires publics. Les liens sont limités à HTTP(S). Le changement d’onglet GM est local et ne sauvegarde plus le projet.
