# Localisation et systèmes de jeu

Documentation de référence — version 0.4.72, 6 décembre 2026. Les préférences Core sont indépendantes : language = fr/en (défaut fr), gameSystem = DND5E/PF2E/GENERIC (défaut PF2E). La langue reste locale. En salle, gameSystem est partagé via CORE_STATE et contrôlé par le MJ hors combat. Hors salle, le choix local reste disponible. Sans valeur de salle, PF2E est utilisé.

## Contrat i18n

Les fichiers `src/i18n/locales/fr.json` (référence) et `src/i18n/locales/en.json` rassemblent les traductions par clés : Core, Dashboard, Stats, Conditions, Initiative, Range, menus et notifications. Chaque langue possède un seul dictionnaire. `src/i18n/translate.ts` charge ces fichiers automatiquement ; `useI18n().t(key, params)` est utilisé dans React et `translate(language, key, params)` dans les services. Le français est le repli pour une clé manquante. Les clés et paramètres doivent correspondre entre toutes les langues ; la CI vérifie leur parité.

### Ajouter une langue

1. Copier `src/i18n/locales/fr.json` vers un fichier portant le code de langue BCP 47, par exemple `es.json`.
2. Traduire les valeurs uniquement ; conserver les clés et variables `{name}`, `{count}`, etc.
3. Ajouter le code à `SUPPORTED_LANGUAGES` dans `src/core/config/appOptions.ts`. La sélection de langue est générée depuis cette liste ; aucun nouveau composant à créer.
4. Lancer `npm run test:stats` et `npm run build`, puis contrôler les différents écrans dans Owlbear.

Les noms, notes, descriptions, catégories et IDs saisis par les utilisateurs ne sont pas traduits. Les nouveaux trackers provenant des presets intégrés utilisent un champ optionnel nameKey ; le nom canonique est conservé dans les données. Un changement de nom personnalisé retire le lien de traduction. Les anciens trackers enregistrés sans nameKey restent inchangés ; les presets historiques correspondant exactement au modèle intégré peuvent récupérer leur clé. Les textes partagés sur la carte sont générés avec la langue du MJ ; les panneaux locaux utilisent la langue du client. Certains outils natifs enregistrés au démarrage nécessitent de recharger Owlbear pour rafraîchir leur libellé. Les erreurs techniques brutes et données personnalisées ne sont pas assimilées à des chaînes d'interface.

## Périmètre des systèmes

| Préférence | Catalogue Conditions |
|---|---|
| DND5E | 15 conditions, D&D 5e 2014/SRD 5.1 |
| PF2E | 42 conditions, PF2e Remaster/Player Core |
| GENERIC | Aucun catalogue actuellement |

Les 11 concepts communs partagent les mêmes IDs et PNG, mais les résumés et modèles de valeur restent propres au système. Le picker trie les libellés selon la langue ; la description et le résumé de règles au survol utilisent le système actif. Les IDs inconnus ne sont pas conservés par la normalisation actuelle. Ne pas réintroduire de vieux alias sans plan de migration explicite.

Les trackers restent libres ; les presets D&D sont distincts. Initiative, déplacements, distances et portées adaptent leurs règles au système partagé. Le mode générique conserve les règles tactiques historiques ; D&D 2024 reste hors périmètre. Voir [D&D 2014](features/DND5E_2014.md). Calendrier disponible indépendamment du système ; Tables de butin disponibles en PF2e et D&D 2014, pas en mode générique.

Voir [guide principal](../README.md), [catalogue](stats/CONDITIONS_MASTER_CATALOG_V1.md) et [Initiative/Range](features/INITIATIVE_AND_RANGE.md).

Les titres des outils sont communs au tableau de bord, à la barre latérale et aux cartes des modules. Certains termes corrects sont identiques en français et en anglais (Initiative, Modules, Maintenance). Les titres futurs et onglets des statistiques sont également issus du dictionnaire.

Le Calendrier réutilise le dictionnaire commun via le préfixe `calendarAddon.`. Le contenu de campagne et les libellés de données déjà générés ne sont pas traduits automatiquement. Le moteur de packs et les données bilingues de Calendar-OBR restent FR/EN.

Loot Tables réutilise le préfixe `lootAddon.`. Les bibliothèques et noms personnalisés ne sont pas automatiquement traduits.
