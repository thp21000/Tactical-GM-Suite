# Environnement — audit de parité Tempest! et recette réelle (0.6.38)

Audit du 18 décembre 2026, sur TGM 0.6.37 ([7391df4](https://github.com/thp21000/Tactical-GM-Suite/commit/7391df49074c6172123fa44450dd07a702983fa6)) et Tempest! 1.3.0, branche master [aea550f](https://github.com/misterjj/tempest-/tree/aea550f2d26a527f5f31c832c0c9a96f3d615fd0), commit du 15 décembre 2026, toujours tête de master lors de la lecture GitHub. Le guide web français n'a pas été accessible lors de cette consultation. Audit statique : « intégré » signifie présent dans le code, non validé en partie. Aucun pourcentage global de parité, faute de pondération pertinente.

| Domaine | TGM : implémentation constatée | Écart / priorité |
|---|---|---|
| Météo | 13 types sur 14 ; chaleur séparée en superposition ; trois globaux + trois groupes locaux, profils, styles, paramètres | Pas de vraie distorsion thermique ni de parité intégrale des options ; Tempest plafond 12 effets/zone. P2 : options manquantes, sans lever les quotas. |
| Zones | Rectangle, cercle, polygone, pinceau, gomme, sommets, plume, historique ; 8 zones, 24 opérations/zone, 240 segments scène | Tempest palettes flottantes, zones sur carte/forme ; TGM géométrie scène, pas d'ancrage équivalent. P1 : ergonomie et ancrage après validation. |
| Lumières | Fixe/token/forme, cercle/cône, flicker/pulse/breathe, masques, rayons mécaniques, murs ; 12 sources, 5 KB | Tempest 64 maximum, marqueurs/palettes propres ; pas d'équivalence de toutes les manipulations. P2 : confort d'édition, pas de hausse du plafond sans mesures. |
| Fluides | Eau, bassin, cascade, océan, lave, fumée, chaleur et magie ; chemins, bords, météo, 4 points (source/rocher/masque) par zone ; remous et courbure visuels | Tempest possède shore autonome, rochers polygonaux, coups de pinceau fluides dédiés, masque de masquage, sources dédiées. TGM approximations procédurales, pas de physique ni équivalence des outils. P1 : outils de placement/édition. |
| Filtres colorimétriques | Luminosité, contraste, saturation (incl. gris), teinte, grain, vignette, gamma, sépia, postérisation, local/global, aperçu et presets | Post-traitement désactivé sous protection fog ; pas de parité des traitements spatiaux. P0 : vérifier composition réelle. |
| Filtres spatiaux | Mirage/ondulation/interférence décoratifs utilisables ; vrai échantillonnage CPU/WebGL sur fixture uniquement, matrice 18 cas | Aucun flou, réfraction, glitch spatial ou aberration réelle sur scène ; contrat de visibilité source absent. Bloqué, pas de contournement. |
| Jour/nuit et lunes | Calendrier, biome, saisons, cycles, profils lunaires, mode manuel et auto | Tempest cadence d'heure autonome ; TGM privilégie une seule horloge, choix de conception. |
| Ambiances / événements | Bibliothèque, presets, import/export, séquences, déclencheurs horaires et contextuels | Pas de secousse réelle de carte ni flash rapide ; choix d'accessibilité/sécurité. P2 : enrichir effets non spatiaux. |
| Vision | PF2e/D&D, diagnostic des conditions, profils, murs/lumière, comparaison, aide Smoke manuelle, pilote natif GM local | Pas de masque imposé par joueur ni intégration Smoke automatique. P0/P1 : recette et contrat fournisseur avant écriture. |
| Performance | Qualité locale, pause, mouvement réduit, files coalescées, caches, quotas, compteurs, diagnostic, lab CPU/WebGL | Aucune mesure réelle multi-client confirmée par cet audit ; P0. Les quotas TGM ne sont pas un défaut de parité à supprimer arbitrairement. |

Sources amont : [README](https://github.com/misterjj/tempest-/blob/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/README.md), [state](https://github.com/misterjj/tempest-/blob/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/src/state.ts), [limits](https://github.com/misterjj/tempest-/blob/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/src/limits.ts), [fluids](https://github.com/misterjj/tempest-/blob/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/src/fluids.ts), [tools](https://github.com/misterjj/tempest-/tree/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/src/tool).
Sources TGM : [modèles, panneaux et services](https://github.com/thp21000/Tactical-GM-Suite/tree/7391df49074c6172123fa44450dd07a702983fa6/src/features/environment), historique [ENVIRONMENT.md](ENVIRONMENT.md).

## Intégrations TGM — audit des liaisons, pas une recette

| Intégration | Liaison vérifiée dans le code | Vérification encore nécessaire |
|---|---|---|
| Calendrier | environmentCalendarSync, environmentSolarBackground, calendarBridge, eventScheduleBackground : projection météo/heure et événements, propriétaire MJ et module actif | Changer date, heure, saison, météo, désactiver/réactiver Calendrier, changer de MJ ; tester contexte et horaire simultanés. |
| Stat Tracker | visionProfileService, visionConditionModel, visionConditionSyncModel : lecture fiche et permissions, cécité, éblouissement, sens temporaire ; diagnostic seulement | Deux joueurs et MJ, condition publique/privée, retrait et expiration, aucun changement non autorisé de visibilité. |
| Initiative / Boss | contextAmbienceBackground : observeBossScene, isCombatActive, introduction/victoire et fin combat, priorité contextuelle, événements sans remplacement | Démarrer/finir combat, vaincre boss, conflit événement manuel, rechargement, désactiver module. |
| Tavernes | contextAmbienceBackground : établissement actif local et configuration, module activé | Activer/quitter établissement, restauration d'ambiance et transition vers combat. |

## Plan restant (révisé 18A)

- **P0 / 18B :** recette réelle en salle isolée, MJ + deux joueurs + Cast si disponible ; valider météo, lumière, fluides, fog natif et Smoke, intégrations, cycles et diagnostics. Utiliser export manuel et campagne WebGL séparée. Corriger les échecs avant toute augmentation de limites. Aucun résultat de recette inventé.
- **P1 / 18C :** améliorer les outils directement utilisables : accès rapide aux fluides, placement/édition graphique des points et parcours, puis étude d'ancrage carte/forme et cycle de vie (déplacement, rotation, suppression). Ne pas élargir les quotas par défaut.
- **P1 / 18D :** poursuivre vision et Smoke uniquement sur interface supportée ; en son absence conserver diagnostic, aide manuelle et pilote GM isolé. Pas d'écritures de métadonnées étrangères ni de reveal global.
- **P2 / 18E :** compléter options météo/lumière et effets décoratifs manquants, ergonomie et bibliothèques, sans flash rapide ni échantillonnage de la carte. Pas de deuxième horloge autonome.
- **Bloqué :** filtres spatiaux en jeu tant qu'une texture/autorisation de visibilité par pixel et une recette multi-client ne sont pas établies. Laboratoire séparé dans Paramètres > Laboratoire à partir de 0.6.38.
- **P0 continu :** mesures comparables à qualité identique, budget SDK/métadonnées et tests réels. Pas de conclusion de parité totale.

## Protocole P0 — salle de test, MJ + deux joueurs + Cast si disponible
Toutes les lignes sont à exécuter. Ne pas utiliser la campagne principale. Noter version/SHA, navigateur, rôle, scène, qualité, scénario, résultat attendu/réel. Pour chaque changement, relever le diagnostic local GM avant/après, attendre la stabilisation visuelle puis actualiser manuellement. Les mesures d'un GM ne décrivent pas les clients joueurs.

| Cas | Attendu à vérifier en réel |
|---|---|
| Vide / qualité off / pause | Pas d'effets TGM résiduels après stabilisation ; réglages conservés ; pause n'arrête pas l'écoulement de la séquence. |
| Météo 1 puis 3 globales et 3 groupes locaux | Effets visibles dans les zones attendues, pas de duplication durable ; changement qualité par client indépendant. |
| Lumière + zone + FX | Couleurs, masques et opacité corrects ; pas de shader SkSL en erreur ; objets locaux cohérents. |
| Fog natif / Smoke & Spectre avec protection forcée | Ne pas révéler de token ou zone cachée ; vérifier séparément chaque joueur et Cast ; pas de mutation du fournisseur externe. |
| PF2e vision normale, nocturne, supérieure et conditions / D&D portée | Résultats diagnostic cohérents ; comparer au rendu externe configuré manuellement ; aucune prétention de vision imposée par TGM. |
| Déplacements, portes, masquage, révocation d'assignation | Données et diagnostics actualisés, aucun affichage d'un token caché non autorisé dans UI TGM. |
| Calendrier, combat/boss/taverne, simultanéité avec manuel | Une séquence au plus ; aucun rattrapage d'occurrence consommée ; contrôler retour des ambiances. |
| Rechargement, scène A/B, désactivation, perte de rôle | Pas d'objets résiduels, pas de replay, diagnostic réinitialisé ; vérification indépendante des clients. |
| Deux MJ, conflit et quota | Pas de remplacement automatique ; vérifier état final, noter toute divergence ; ne pas saturer artificiellement le serveur. |
| Session prolongée / qualité basse vs haute | Relever FPS et temps de frame via outils navigateur si disponibles, observer erreurs/latence ; relevés ponctuels JSON et objets locaux ne sont pas des mesures GPU ou réseau. |

## Suite recommandée historique (0.6.10, remplacée par le plan 18A ci-dessus)
P0 : exécuter cette recette et traiter les échecs de sécurité/composition avant les effets avancés. P1 : contrat d'intégration Smoke supporté ou solution native validée par client, avec séparation stricte de l'information privée. P2 : obstacles et sources fluides, interactions et géométrie bornées. P3 : filtres avancés seulement avec validation de composition, performance et accessibilité ; ne pas activer de flash rapide par défaut.

### Phase 12A — 0.6.15
Read-only Smoke handoff assistant is available in Vision. Validate in two player accounts; the reviewed flag means only manual confirmation, never provider acknowledgement. Smoke documentation describes linked vision, ownership, cone, greyscale, and local Spectres; do not treat these as a stable metadata contract. No automatic provider writes are enabled.

### Phase 12B — native SDK pilot (0.6.16)
In a disposable room, disable Smoke and every other vision provider, fill fog, use native walls if available, choose a visible unblinded character with circular field. Vision > Compatibility > Native Owlbear trial. Confirm test room, set 1–12 cells, start. Enable native fog preview on MJ and verify the bounded opening, wall behavior, movement and expiry/stop. Repeat with pause, external protection, hidden token, cone, foreign light and scene change; verify refusal/cleanup. Do not use a campaign or player view for this trial. No provider writes, no automatic player reveal and no claims of live test success.

### Phase 12C — 0.6.17
Verify GM monitor and saved profile while adding/removing blindness, dazzled (PF2e), and an exact-instance-linked temporary vision effect. On a player's assigned token test public/authorized private condition versus GM-only condition; only authorized linked sense is projected, never the instance ID. Remove/re-add condition and verify the Smoke manual confirmation must be redone. In isolated native pilot test, blindness during trial must remove the local light and require a new explicit trial; no external writes. Not a proof of actual player vision.

### Phase 12D — 0.6.18
In GM Vision > Perception, select a visible target and enable comparison. Compare normal/PF2e darkvision/D&D darkvision under bright, dim, dark, walls, zones, and blindness; unknown geometry or lighting should not be presented as clear. Enable map preview and vary radius; verify only local diagnostic geometry changes and saved profile remains unchanged. This is not a player fog mask. Native pilot live tests and supported Smoke provider contract remain pending.

### Phase 12E — 0.6.19
GM Settings > Diagnostics > Vision safety and validation: stop requests for both local preview and native pilot, independent inspect button for local tagged PATH/LIGHT counts. Zero is observed at read time only; if nonzero after stop or SDK failure, recheck or reload the isolated room. Eight manual checks for assignment, privacy, GM-local geometry, conditions, wall/light calculation, Smoke non-interference, stop and lifecycle. Use distinct player accounts (not merely GM preview), record actual pass/fail, leave untested if unavailable. No shared metadata or provider writes. Actual runtime test remains required before enabling player visibility enforcement.

### Phase 13A — 0.6.20
Test sources, rocks and masks in a liquid zone, including overlap, local weather response, material preset, reduced motion, low/high quality, save/reload and Smoke active. Rock/mask affect only liquid; source is a ripple effect, not new water volume. Validate shader visually in Owlbear; automated tests validate data and generated code, not GPU execution. Four points per zone, existing metadata budget unchanged.

### Phase 13B — 0.6.21
Verify the rock wake changes direction when reversing an authored path or global current, texture bending fades away from the rock, and both controls at zero restore the old look. Compare low/medium/high, motion reduced, source rate zero, overlapping rocks, save/reload and Smoke active. The path tangent is nearest-segment approximation, not fluid physics; no writes to fog or providers. Automated tests only check data and generated shader code.

### Phase 14A — 0.6.22
Validate global and local gamma, sepia and posterization at neutral and extremes; confirm zone order, feather, erased masks, transition, ambience capture, save/reload and existing quality controls. With native or external fog protection active, all post-process color grades must be absent; no hidden pixels sampled by the protected shader. Tests cover data and shader generation only, not GPU rendering. Blur/glitch and other spatial filters remain outside this increment.

### Phase 14B — 0.6.23
Open global and zone grade editors, compare fictional before/after samples, select each preset, reset individual controls and all, save/reload, and verify zone controls omit vignette/transition. Check that edits are drafts until applied, protection still suspends post-processing, and portable ambience never relocates liquid feature coordinates. Sample colors approximate the pointwise GPU math, not actual map rendering. Runtime validation pending.

### Phase 15B — 0.6.25
Check a long event with a fade, sequential event kinds and a zone mask; shader animation should continue during the constant-opacity interval, then fade/stop normally. Test stop, pause, quality, motion and scene changes during plateau. Change grid and weather while a transition is active; verify no stale geometry. Use browser performance tools to compare before/after in the same scene and quality; no benchmark was performed here. Verify context expiry without unrelated metadata rearming its timer. No changes to player vision or provider data.

### Phase 15D — 0.6.27
In Scene > Events, change a step, scope, personal preset name or schedule date; cancel then accept workspace navigation. Load a preset over edited steps, save a personal preset while retaining a changed zone, launch/schedule successfully and verify the corresponding draft status clears; stop/cancel must not clear unrelated drafts. Test event import and schedule write while attempting navigation. In Ambiences edit name/category, filter the library, select another preset, switch source, save/copy/rename and verify the guard. Repeat in FR/EN. No new fog writes or renderer changes; actual browser validation pending.

### Phase 16A — 0.6.28
Use Settings > Diagnostics > Live module validation in an isolated scene, enter pass/fail only after observing each scenario, leave untested otherwise. Export before switching scene or closing the panel; repeat for each relevant configuration. Confirm the report lists version, commit, date, all ten case IDs and manual results, with no scene/room/player identifiers or raw metadata. The separate vision checklist and multi-client protocol remain required. No real tests are claimed by this release.

### Phase 16B — 0.6.29
In Diagnostics refresh after weather changes, pause/off, full/reduced motion and scene changes; compare observed/expected weather counts, duplicate and residual flags. Repeat after stabilization and local render refresh when discrepancies persist. SDK read times are separate, parallel end-to-end panel observations; compare only under comparable conditions, never interpret as network ping or FPS. Verify unknown local read is not shown as zero. Check protected fog and distinct clients independently. No performance benchmark or live rendering proof obtained here.

### Phase 16C — 0.6.30
GM Diagnostics > Render engine activity: read counters, wait without changing scene, read again, then change weather, lighting, zones, pause/quality, and manually refresh render. Verify counter differences, not absolute values; transitions can cause multiple calls, skipped signatures do not guarantee zero prior reads. Check unavailable result if background process cannot respond, reload resets on actual background reload, scene changes do not reset cumulative counters. No external cleanup or Calendar sync included; verify actual rendering separately.

### Phase 16D — 0.6.31
In an isolated room compare render counters before/after unrelated preference updates, repeated unrelated scene metadata, weather changes, FX event fades, grid change and scene switch. Check recovery and local refresh reload both inputs; verify latest metadata wins over a pending read, and no stale geometry survives scene change. Quality/pause/reduced motion and protected fog must retain existing behavior. Counts of reconciler reads are not counts of all input SDK reads; use browser tools to measure actual input-read savings if needed. No live performance claim.

### Phase 16E — 0.6.32
During weather and solar fades, issue new weather/time, pause, quality, grid, fog or scene changes; verify latest work interrupts the pacing delay and no obsolete frame resumes. For FX combine rapid weather changes with fluid response, then stop/change an event, edit/remove a zone, change scenes and disable/re-enable; verify hard changes invalidate old work, timers do not accumulate, eventual latest state renders, and no residual local effect persists after stabilization. Compare counters at equal quality, with no expectation of a fixed speedup. Test native/external fog independently. No actual runtime or GPU benchmark performed.

### Phase 17A — 0.6.33
In Zones > atmospheric effects test thermal mirage, arcane ripples and soft interference independently and with fluid/filter. Check painted masks, holes, overlap priority, opacity, scale, speed, low/medium/high/off and reduced motion. Save/reload, capture/apply ambience, and test with native fog and Smoke & Spectre across updated GM/player clients. No map pixel displacement/refraction/blur is implemented; no scene sampling by the new effects. Verify visual quality and fog independently in Owlbear; source tests do not prove GPU rendering or real provider behavior. True spatial filters remain open.

### Phase 17B — 0.6.34
Open Diagnostics > Spatial filter lab; test all six modes, intensity zero/max, zone clip, reset and FR/EN. Verify before/after only changes the synthetic map and closing panel has no effect on the Owlbear scene. In Fog Compatibility, verify unknown/protected/unverified status; live sampling remains blocked in every case. The demonstration mask clips output only and does not authorize reading source pixels. No real shader, native/provider visibility or performance validation claimed.

### Phase 17C — 0.6.35
In spatial lab open simulated sampling. Test all six modes, quality, intensity and toggle synthetic fog; changing hidden content must not change output or counters when fog is enabled. Rejected taps substitute center, hidden destination is constant, no sample crosses into concealed data. Blur tap budget 3/5/9, chromatic 3, displacement 1. This is a CPU nearest-neighbor fixture test, not a proof of real Owlbear/GPU authorization; all live filters remain blocked.

### Phase 17D — 0.6.36
Open spatial lab > simulated sampling > WebGL 2 bench. Run all six modes at zero and maximum intensity, quality low/medium/high. Confirm hidden-content difference zero, inspect CPU/WebGL differing pixels and max delta; precision/rounding can differ, no exact CPU parity promise. Report times as wall-clock single runs, not GPU-only/FPS. Verify unavailable/error behavior without WebGL2, repeated runs and closing panel; no live scene changes. Synthetic result is not proof of Owlbear/Smoke visibility. Actual browser validation pending.

### Phase 17E — 0.6.37
Run the full matrix in supported browser, verify 18 cases, zero identity and hidden difference for each; inspect any CPU/WebGL delta separately. Stop mid-run and export partial JSON, restart and verify fresh results. Close panel during run and check resources are released; unavailable WebGL must report unavailable without fabricated timings. No live map changes or provider authorization proof. Export contains numeric summaries only.

### Phase 18A — 0.6.38
Settings > Laboratory is GM-only and separate from Diagnostics. On losing GM role, fall back to Display unless Compatibility was selected. Diagnostics keeps live validation and telemetry; the manual checklist now explicitly includes Stat Tracker, Initiative/Boss and Tavern (13 cases, all initially untested). Verify FR/EN and tab access from GM/player, draft navigation and laboratory unmount; no runtime validation performed.

### Phase 18C.1 — 0.6.39 (priorité MJ avant 18B)
Zone liquide enregistrée : ouvrir Placer sur la carte, sélectionner les trois modes dans l'outil Zones, glisser pour définir rayon. Vérifier aperçu, centre hors zone/gomme refusé, limite 4, annulation/rétablissement, conflit, changement de scène/rôle et contours locaux. Les cercles ne changent que le fluide, jamais la visibilité. Le placement est direct, pas un brouillon ; déplacer/redimensionner via outil carte et tracer un parcours dédié restent à faire. Recette réelle 18B reportée, non validée.

### Phase 18C.2 — 0.6.40
Sélectionner une zone liquide avec points existants, ouvrir Modifier sur la carte puis le mode dédié. Vérifier poignées sans contours globaux, déplacement centre, rayon, suppression sélectionnée, Échap, annuler/rétablir, quota plein, déplacement hors masque/gomme, changement cible/scène/rôle, concurrence et absence de poignées résiduelles. Vérifier aucune modification fog. Recette réelle non exécutée.

### Phase 18C.3 — 0.6.41
Sur zone liquide compatible, tracer 2 à 9 points dans l'ordre du courant, vérifier aperçu, annulation et retrait du dernier point, validation, refus hors zone et doublons, remplacement explicite Maj+Entrée, vitesse 100 %, conflit, undo/redo et changement de scène/rôle/cible. Les segments peuvent traverser des trous mais le liquide demeure masqué ; ce chemin n'ajoute pas de liquide. Aucun test Owlbear réel effectué.

### Phase 18C.4 — 0.6.42
Sur parcours enregistré, ouvrir mode Modifier le courant. Vérifier poignées et flèches même contours globaux off, déplacer sommet sans perdre vitesses, sélectionner carré/Entrée, +/- par 5, sélectionner rond/Suppr, R, Échap, undo/redo. Contrôler 2–9 points, limites 25–200, refus hors zone, conflits, changement de rôle/scène/cible et nettoyage. Fusion de segments par moyenne pondérée, pas de physique. Aucun test Owlbear réel effectué.

### Phase 18C.5A — 0.6.43
Recalage manuel : enregistrer la référence d'une carte visible, déplacer/rotater/redimensionner uniformément, appliquer, vérifier géométrie, trous, plume, fluides, courant et règles. Réappliquer depuis la référence initiale, revenir à la pose initiale ; tester suppression/masquage, conflit, quota, miroir et échelle non uniforme. Aucune écriture automatique ni synchronisation permanente ; une carte déplacée entre lecture et sauvegarde peut nécessiter un nouveau recalage. Lumières indépendantes et brouillard inchangés. Validation réelle non effectuée.

### Phase 18C.5B — 0.6.44
Associer zone correctement placée, déplacer/rotater/redimensionner uniformément, vérifier après stabilisation. Fermer/réouvrir panneau, pause/reprise, reprise MJ, recalage et détachement ; tester carte masquée/supprimée, transformation incompatible, conflit et quota. Dernière géométrie valide conservée ; ne pas utiliser l'ancrage comme contrôle de visibilité. Tester deux MJ, désactivation module/pause scène, rechargement, sauvegarde avec carte correspondante et absence de carte, clients à jour. Pas de validation réelle effectuée.

### Phase 18C.6 — 0.6.45
Tester palette centralisée FR/EN, 12 modes, cible nouvelle/existante/invalide, zone désactivée, quota plein, parcours absent/existant, activation directe, changement de mode via barre native, raccourcis, panneau étroit, choix de zone, changement de scène/rôle et brouillons. Aucun changement de métadonnées par la palette seule ; validations de dessin restent en place. 18C intégrée mais non recettée en jeu ; reprendre 18B.

### Correctif 0.6.46
Créer zone eau avec contours, fluide et parcours ; passer Vue jeu depuis palette ou mode neutre natif, ou choisir outil natif déplacement. Vérifier disparition des guides, conservation du rendu, aucune suppression de zone ou effet, annulation geste non validé, reprise édition, changement de mode, rechargement et rôle. Si eau reste plate ou absente sans guides, vérifier qualité, pause, intensité, vitesse et diagnostics FX séparément. Pas de recette réelle effectuée.

### Correctif 0.6.47
Tester zone eau simple puis avec preset, parcours, source et rocher, qualité basse/moyenne/haute, vue jeu et F5. Vérifier diagnostic FX attendu/observé, reconstruction explicite, disparition des repères mais maintien de l'eau. Si FX présent et invisible, examiner erreurs SkSL dans la console Owlbear ; aucun test réel effectué ici.

### Phase 19A — 0.6.48
Tempest! emploie une approximation analytique du courant, pas un solveur physique complet. TGM : continuité des coordonnées aux virages et potentiel autour de rochers en moyenne/haute, basse simplifiée, paramètres et géométrie conservés. Comparer un coude à 90°, deux segments de vitesses différentes, rocher central et masque, qualité basse/moyenne/haute, mouvement réduit, vue jeu et fog. Vérifier aucune disparition du rendu après 0.6.47. Tests CPU et génération de shader seulement ; validation SkSL/runtime et benchmark non effectués. Restent advection, matériaux/relief, confluences, obstacles polygonaux et optimisation (plan 19B–F dans ENVIRONMENT.md).

### Phase 19B — 0.6.49
Tester une zone d'eau existante avec trajet à vitesses 50/150, un bassin sans trajet, un rocher et une source. Comparer basse/moyenne/haute, vagues/écume à 0 puis 100, transparence et couleurs, vitesse nulle et mouvement réduit, zoom, vue jeu, fog. Les détails d'eau sont synthétiques (pas de lecture de carte), la basse est inchangée et lave/cascade/océan conservent leurs matériaux précédents. Advection longitudinale par temps de parcours, ralentissement latéral seulement visuel. Mesurer coût réel avant augmentation du budget ; aucun test SkSL dans Owlbear effectué.

### Phase 19C.1 — 0.6.51
Tester contour concave de rocher et masque sous pont, découpe exacte, écume seulement rocher, coins non remplis, édition centre/rayon, rotation ancrée, undo/redo, limite 4 et 12 sommets, refus croisement, vue jeu et fog. Déviation encore circulaire, pas de physique polygonale. Recette réelle non effectuée.

### Phase 19C.2 — 0.6.52
Comparer rochers circulaires, rectangles longs et contours concaves, courant horizontal/vertical/inversé, réglages déviation/sillage 0 et 100, source à fréquence 0/100/200, qualité basse/moyenne/haute, mouvement réduit, vue jeu et fog. Le sillage doit suivre le bord aval et la largeur projetée, sans modifier la découpe ni influencer un masque seul. Contrôler fluidité et erreurs SkSL sur une scène de test, notamment avec quatre éléments. Les tests Node vérifient le modèle et la génération du shader, pas l'exécution GPU. Pas de recette réelle effectuée.

### Phase 19D.1 — 0.6.53
Dans une zone eau avec trajet principal, tracer deux bras sur le diagramme (bifurcation et confluence), régler leurs vitesses, inverser, supprimer, annuler le brouillon, enregistrer/recharger. Vérifier qualité basse/moyenne/haute, jonction, masque, rocher sur un bras, mouvement réduit et fog. Tester quota, ancrage carte, presets, backup et FR/EN. En cas de déplacement du tronc, les bras ne sont pas automatiquement rattachés. Le diagramme ne constitue pas un outil natif de carte ; validation réelle non effectuée.

### Phase 19D.2A — 0.6.54
Sur une zone avec courant principal, activer Tracer un bras, créer bifurcation et confluence, contrôler aimantation, limite, refus hors masque, annuler/rétablir, Échap et changement de cible. Modifier les bras : poignées même contours off, glisser, insérer, vitesse, inversion, J sur extrémité, suppression sommet/bras, tronc inchangé. Vérifier conflit, changement de rôle/scène, vue jeu sans guides, F5, FR/EN et quota. Pas de recette réelle effectuée.

### Phase 19D.2B — 0.6.55
Créer un bras et déplacer/insérer/supprimer des sommets du tronc, inverser le tronc puis le bras, glisser la jonction, détacher U et rattacher J. Vérifier ancien bras indépendant, refus si jonction invalide, undo/redo, sauvegarde/F5, diagramme, transformation uniforme de carte et rendu de la confluence. Les liens suivent une fraction de longueur et non un ID de sommet. Pas de recette réelle effectuée.

### Phase 19D.3A — 0.6.56
Configurer un profil 50–100–200 % sur le tronc et des valeurs différentes sur un bras ; vérifier texture, transitions, qualité basse/moyenne/haute, inversion, insertion/suppression, +/- sommet et +/- segment, reset, F5, backup, ancrage, masque et fog inchangés. Aucun test visuel réel réalisé ; les valeurs ne délimitent pas le volume liquide.

### Phase 19D.3B — 0.6.57
En mode édition du courant et des bras, vérifier rubans, losanges, glissement des deux côtés, limites 25/300 %, zoom, virage serré, annulation et undo/redo, raccordement, sortie vue jeu et changement de scène/rôle/cible. Vérifier aperçu du panneau et absence de modification de la zone peinte. Les guides sont symboliques, une courbe très serrée peut se chevaucher ; aucun test SDK réel effectué.

### Phase 19E.1 — 0.6.58
Comparer un ruisseau et des rapides avec même tracé et des vitesses locales distinctes, puis un lac calme et un marais : vérifier filaments d’écume, ondulations croisées, vitesse nulle, vagues/écume à zéro, réponse météo, masques et obstacles, rendu moyen/haut, chemin bas inchangé et absence de nouveaux canaux. Contrôler F5 et plusieurs clients ; aucune recette visuelle réelle effectuée.

### Phase 19E.2 — 0.6.59
Comparer une cascade sans trajet (bord aval) puis avec trajet et branches (exutoires), inverser la direction/tracé, modifier largeur terminale, vitesse, écume et vagues, vérifier projections et remous dans le masque seulement, obstacles, qualité moyenne/haute, mouvement réduit, F5 et plusieurs clients. Pas de brume hors zone ni de simulation 3D ; recette réelle non effectuée.

### Phase 19E.3 — 0.6.60
Tester mer ouverte puis littoral peint avec berge activée : tourner la direction de 180°, ajuster largeur de berge/écume/vagues/vitesse, comparer côte exposée et abritée, vérifier ressac, météo via Calendrier, mouvement réduit, qualité basse/moyenne/haute, F5, plusieurs clients et confinement au masque. Pas de simulation physique ni marée. Recette réelle non effectuée.

### Correctif 0.6.61
Adapter le test historique du shader aux trois trains de houle en qualité moyenne, conserver le contrôle de l'ancien chemin en qualité basse. Échec CI 0.6.60 : 1 test sur 198, typecheck/build/deploy non exécutés. Aucun changement du rendu ; attendre la validation CI du correctif avant de passer à 19E.4.

### Phase 19E.4 — 0.6.62
Tester lave nue et preset molten, tracé avec ramifications/largeurs, vitesse et inversion, ouverture/lueur à zéro, refroidissement de berge, ralentissement, palette personnalisée, obstacles, qualité basse/moyenne/haute, mouvement réduit et F5. Vérifier l'absence de changement de masque et de lumière réelle ; recette GPU/SDK non effectuée.

### Phase 19E.5 — 0.6.63
Tester liquide magique sans source, puis sources multiples à différents rayons/intensités/cadences (dont zéro), couleurs arcane/toxique, tracé et branches, masque/rocher, agitation et lueur, qualité basse/moyenne/haute, mouvement réduit, F5 et plusieurs clients. Vortex visuels et bornés, pas de déplacement de tokens ni lumière réelle ; recette SDK/GPU non effectuée.

### Phase 19E.6 — 0.6.64
Comparer fumée basse/moyenne/haute, direction, vitesse, intensité, suivi du vent (zone héritée, abritée, météo locale), vitesse nulle et mouvement réduit, superposition filtre/atmosphère, masque, F5 et plusieurs clients. Vérifier visuellement que Smoke & Spectre et la vision restent indépendants. Aucun test GPU/SDK réel effectué. Suite 19F.
