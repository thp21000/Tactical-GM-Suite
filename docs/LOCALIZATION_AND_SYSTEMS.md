# Localisation et systèmes de jeu

Documentation 0.4.25 — code 0.4.25. Les préférences Core sont indépendantes : language = fr/en (défaut fr), gameSystem = DND5E/PF2E/GENERIC (défaut PF2E). La langue reste locale. En salle, gameSystem est partagé via CORE_STATE et contrôlé par le MJ hors combat. Hors salle, le choix local reste disponible. Sans valeur de salle, PF2E est utilisé.

## Contrat i18n

- src/core/config/appOptions.ts : IDs stables.
- src/core/storage/preferences.ts et core/preferences/AppPreferencesProvider.tsx : lecture, persistance, propagation.
- src/i18n/index.tsx : registre central ; dictionnaires proches des features.
- src/features/stats/i18n/conditions.fr.ts et conditions.en.ts : labels et résumés spécifiques au système.

Toute nouvelle chaîne visible ou chaîne modifiée doit être fournie en FR et EN. Les IDs, clés de métadonnées et noms de fichiers ne sont jamais traduits. Les textes saisis par les utilisateurs (noms, descriptions, catégories, notes) restent tels quels. L'interface historique de Stats contient encore des chaînes françaises codées directement ; ne pas présenter la traduction comme exhaustive. Les outils de carte et notifications utilisent la préférence lue par leur surface/background.

## Périmètre des systèmes

| Préférence | Catalogue Conditions |
|---|---|
| DND5E | 15 conditions, D&D 5e 2014/SRD 5.1 |
| PF2E | 42 conditions, PF2e Remaster/Player Core |
| GENERIC | Aucun catalogue actuellement |

Les 11 concepts communs partagent les mêmes IDs et PNG, mais les résumés et modèles de valeur restent propres au système. Le picker trie les libellés selon la langue ; la description et le résumé de règles au survol utilisent le système actif. Les IDs inconnus ne sont pas conservés par la normalisation actuelle. Ne pas réintroduire de vieux alias sans plan de migration explicite.

Les trackers restent libres ; les presets D&D sont distincts. Initiative, déplacements, distances et portées adaptent leurs règles au système partagé. Le mode générique conserve les règles tactiques historiques ; D&D 2024 reste hors périmètre. Voir [D&D 2014](features/DND5E_2014.md). Calendar et Loot Table ne sont pas implémentés.

Voir [guide principal](../README.md), [catalogue](stats/CONDITIONS_MASTER_CATALOG_V1.md) et [Initiative/Range](features/INITIATIVE_AND_RANGE.md).
