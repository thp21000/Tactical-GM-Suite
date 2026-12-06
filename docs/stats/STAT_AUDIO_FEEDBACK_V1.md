# Audio Stats — fonctionnement et maintenance

Documentation de référence — version 0.4.72, 6 décembre 2026.

Le son suit l'ID d'icône, jamais le nom, le rôle ou le preset du tracker. Les 62 icônes de trackers ont 63 fichiers audio originaux (deux variantes du cœur brisé). Le catalogue `statTrackerSoundCatalog.json` est l'inventaire runtime ; les fichiers originaux dans `src/features/stats/assets/Sound/` sont copiés sous noms ASCII dans `public/assets/stats/sounds-v1/` par `scripts/generate-stat-sounds.mjs` lors de predev/prebuild. Les originaux ne sont ni convertis ni supprimés. `scripts/stat-sound-revisions.mjs` génère une révision par contenu pour le cache.

## Lecture et diffusion

- Préécoute d'icône : locale uniquement. Changement effectif d'une valeur/état : émission si le tracker et la catégorie du token l'autorisent. Les barres et unités jouent à la validation du geste, pas à chaque mouvement. Les changements sans effet et l'hydratation restent silencieux.
- Défauts de catégorie : PJ, monture, familier actifs ; PNJ, ennemi, objet, piège, autre silencieux. Le réglage individuel soundOnValueChange est indépendant. Réglages indisponibles : silence dans les surfaces concernées.
- Lecture locale ; seuls les changements publics autorisés sur tokens non masqués peuvent être envoyés via Broadcast REMOTE. Les événements ne contiennent ni valeurs ni URLs externes. Le récepteur valide les identifiants/variantes et dédoublonne sans rebroadcast ; il est actif uniquement si le module Stats est activé localement.
- Une lecture active par document, Audio à la demande, preload none, nettoyage à la fin/erreur/remplacement. Pas de préchargement massif, pas de boucle ni de son générique en cas de fichier absent. L'interface reste utilisable sans son.

Services : `statTrackerSounds.ts`, `statTrackerSoundPolicy.ts`, `statTrackerSoundBroadcast.ts`, `statTokenSoundSettings.ts`, `statTrackerSoundAssets.ts`. Le manifest demande autoplay ; l'autoplay, le Cast et les clients réels restent à vérifier. Pas de mute/volume de réception individuel implémenté dans cette version. Voir [Stats](README.md) et [recette](../VALIDATION.md).
