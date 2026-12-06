# Bilan de la consolidation technique

Documentation de référence — version 0.4.72, 6 décembre 2026.

Lot réalisé entre les versions 0.4.34 et 0.4.71, à partir de l'audit 0.4.33. Le développement du lot est clôturé ; les vérifications en salle restent dans [VALIDATION](VALIDATION.md).

| Axe | Résultat livré |
|---|---|
| Infrastructure | Passerelle SDK, mesure UTF-8, quota et budget interne |
| Sauvegardes | Historique IndexedDB, pré-import protégé, garde de salle/scène/rôle |
| Calendrier | Index public compact, détails compressés à la demande, notifications validées |
| Stats | Presets et textes privés locaux, profils objets, compactage vérifié |
| Initiative | État partagé compact, instantané de scène par mutation, contrôles de concurrence |
| Distances | Bibliothèques locales, cache de géométrie, cycle de vie |
| Loot | Bibliothèques IndexedDB, transport v2, pagination et interface commune |
| SDK | Abonnements mutualisés, gardes asynchrones, activation locale |
| Ressources | Miniatures, chargement audio à la demande, audits code/CSS |
| Design | Thème, onglets, modales, dimensions et débordements |

## Résultat mesuré dans la salle utilisateur

| Métadonnées | Avant | Après 0.4.69 |
|---|---:|---:|
| Stats | 3,15 kB | 0,40 kB |
| Suite | 5,17 kB | 2,41 kB |

Réduction de 53,4 % pour la suite, marge 1,59 kB sous la cible de 4 kB. Mesure réelle fournie par le MJ ; le gain supplémentaire 0.4.70 n'est pas chiffré. Le quota total dépend des autres extensions. Aucun gain de latence ou de mémoire n'a été mesuré en partie.

## Limites à conserver dans les décisions

- Les métadonnées brutes ne constituent pas un coffre privé ; masquage UI et permissions natives sont distincts. Les textes privés déjà migrés restent locaux. Les notes d'Initiative demeurent partagées.
- Une sauvegarde couvre le navigateur, la salle et la scène ouverte, pas toutes les scènes ou images Owlbear. Les écritures SDK ne sont pas atomiques entre clients ; pas de rollback automatique. Les copies locales doivent être exportées pour survivre à l'effacement du navigateur.
- Le calendrier privé reste dans localStorage ; aucune migration IndexedDB imposée dans ce lot. Les ports autonomes ne sont pas modifiés.
- La CI vérifie les modèles, invariants et la compilation ; les scénarios réels et les limites réseau doivent être contrôlés en salle.

Documentation canonique : [architecture](ARCHITECTURE.md), [sauvegardes](features/BACKUP.md), [recette](VALIDATION.md). L'ancien journal complet de consolidation et les briefs de production sont conservés dans [l'état Git 0.4.71](https://github.com/thp21000/Tactical-GM-Suite/tree/4ee9ce3a5489cb7d23522fe3cbb80ccc3b6e521d/docs), pas dans la documentation courante.
