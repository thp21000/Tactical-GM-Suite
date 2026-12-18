# Environnement — matrice de parité Tempest! et recette réelle
Révision de comparaison : Tactical GM Suite 0.6.10 et [Tempest! aea550f](https://github.com/misterjj/tempest-/tree/aea550f2d26a527f5f31c832c0c9a96f3d615fd0), révision épinglée lors de l'intégration. Audit statique, pas une comparaison visuelle exécutée ni une affirmation sur la dernière version de Tempest.

| Domaine | État dans TGM | Écart / priorité |
|---|---|---|
| Météo, styles, paramètres par effet | 13 types météo, 3 globaux + 3 groupes locaux, profils manuels et Calendrier | Tempest possède 14 types dont heat, limite dure 12 effets par zone ; chaleur TGM décorative seulement. Conserver les quotas tant que les coûts ne sont pas mesurés. |
| Zones peintes | Rectangle, cercle, polygone, pinceau, effacement, historique, sommets, plume | Tempest dispose aussi de palettes flottantes et de supports carte/forme ; TGM zone géométrique de scène, pas équivalence complète des supports. |
| Éclairage | Fixe, token, forme, cône, animations, masques, rayons de règles, murs natifs | Tempest limite dure 64 lampes contre 12 TGM ; marqueurs et édition de formes non équivalents. Ne pas augmenter sans mesures. |
| Fluides | Eau, bassin, cascade, océan, lave, fumée, magie, trajectoire, bords, météo | Tempest possède type shore, rochers, sources et masques fluides dédiés. TGM découpe par zones, pas déviation réelle autour d'obstacles ni sources dédiées. Priorité P2. |
| Filtres | Luminosité, contraste, saturation, teinte, grain, vignette, superpositions, atmosphère | Flou, glitch, vraie distorsion thermique et réfraction non implémentés ; pas de sampling voisin sous protection. Priorité P3 après validation fog/accessibilité. |
| Jour/nuit et lunes | Calendrier, saison, biome, courbes, profils lunaires et prévisualisation | Tempest avance l'heure par rythme propre ; TGM choisit Calendrier, pas un deuxième moteur. Calendrier 24 h. |
| Ambiances, événements | Bibliothèques, export, séquences, déclencheurs contextuels et horaires | Pas de flash rapide ni de remplacement automatique des événements ; choix conservateur accessibilité. |
| Vision réelle | Diagnostic PF2e/D&D, conditions, murs, lumière, aperçu local GM | Pas de masque de vision par joueur, ni de synchronisation automatique Smoke & Spectre. Priorité P1 ; contrat et recette avant écritures externes. |
| Qualité et performance | Qualité locale, pause, mouvement réduit, file de rendu coalescée, quotas | Mesures GPU/latence et validation réelle manquantes ; diagnostic 0.6.10 uniquement ponctuel. P0. |

Sources amont : [README](https://github.com/misterjj/tempest-/blob/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/README.md), [state.ts](https://github.com/misterjj/tempest-/blob/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/src/state.ts), [fluids.ts](https://github.com/misterjj/tempest-/blob/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/src/fluids.ts), [palette](https://github.com/misterjj/tempest-/tree/aea550f2d26a527f5f31c832c0c9a96f3d615fd0/src/tool). Sources TGM : modèles et services sous src/features/environment ; [historique](ENVIRONMENT.md).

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

## Suite recommandée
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
