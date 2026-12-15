# Environment / Environnement — phase 1
Version 0.5.46 (first increment 0.5.45; regression test updated). This first increment is a read-only GM preview and pure rule simulator, NOT a map rendering or fog integration. The original Tempest! repository remains unchanged.

## Architecture and invariants
- Read the existing room-scoped Calendar project only after checking GM role; do not create or publish a default calendar.
- React preview refreshes on calendar project sync. Season identity, biome, weather and current time come from the Calendar, without duplicate state or room metadata.
- Default daylight window: sunrise 06:00, sunset 18:00; dawn/dusk one hour. This is a placeholder for configurable season/biome-specific solar profiles, not an astronomical calculation. Cave/underground defaults suppress outdoor weather. Other indoor zones and overrides follow.
- The rule engine separates ambient light from sight, visual rendering from game consequences, and obstacles from darkness. PF2e concealment in dim light and D&D 5e 2014 darkvision range are distinct. Magical darkness test represents the case blocking ordinary darkvision; individual effects and senses are GM adjudicated. Do not equate no sight with a particular stealth condition or global token invisibility.
- No shared token visibility changes, no foreign metadata writes, no room metadata writes, no new dependencies. Preview inputs are ephemeral.
- Never reveal secret items or fog by globally toggling item visibility; render access must remain per viewer and respect ownership, walls, doors and Spectre restrictions. Client-side presentation is not an information-security boundary.

## Development sequence
1. Registered module, calendar projection and pure vision model (this commit).
2. Audit and pin Tempest upstream revision, retain MIT copyright and license before copying any code, isolate and adapt shaders, zones, fluid and light renderer to suite lifecycle. Test cleanup on scene transition, role and module changes.
3. Reconcile Calendar climate continuously in background, scene-specific indoor/outdoor and manual overrides, seasonal daylight profiles keyed by stable IDs (not translated names), weather intensity, wind and biome presets. Publish bounded scene projection only; use local rendering and local preset library.
4. Implement one authoritative fog provider per scene: native OBR Light/Wall with a validated local per-viewer implementation, or Smoke & Spectre integration using verified supported metadata/interface. Do not overwrite another provider's settings, reveal fog or modify Spectre private items. Verify version-specific contract and ownership semantics before enabling writes; fall back to visual-only with a visible status when unavailable.
5. Token sense profiles, light sources and occlusion, vision radius/cones, doors, darkness areas, PF2e/D&D rules, conditions from Stat Tracker. Support independent bright/dim radii; do not treat every visual weather as a mechanical penalty by default. Keep GM preview and player views separate.
6. All Tempest features: stacked weather, painted zones, day/night, fixed/attached animated lights, liquids, filters, transient effects, presets and import/export, quality and reduced-motion/flash toggles.
7. Test GM + two different players + Cast, multi-map scenes, door changes, token assignment, blindness, darkvision, different rulesets, hidden and Spectre-only tokens, lighting overlap, invalid data, disconnection, metadata budget, frame performance. Integrate with backup and documentation before declaring feature complete.

## References
- Tempest!: https://github.com/misterjj/tempest- (MIT; no upstream code copied in this increment)
- Smoke & Spectre!: https://extensions.owlbear.rodeo/smoke
- SDK fog: https://docs.owlbear.rodeo/extensions/reference/dynamic-fog/
- D&D 5e 2014: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/adventuring
- PF2e senses: https://pathdb.net/rules/senses

## Phase 3 — 0.5.47
Pinned Tempest! source: https://github.com/misterjj/tempest-/tree/aea550f2d26a527f5f31c832c0c9a96f3d615fd0. The original shader, mask, carrier geometry, state and compact helpers are isolated in `vendor/tempest`; MIT notice is distributed in `public/licenses/tempest-MIT.txt`. Only the weather shader path is activated. Scene metadata uses the suite namespace; maximum three effects, 0–100 intensity, per-client quality, no flashing lightning, no room metadata, no fog/visibility mutation. Calendar weather can populate the draft, with manual Apply. Continuous background Calendar automation, heat/post processing, zones and light/vision integration remain future phases. Native GPU rendering requires a real OBR room test.

Version 0.5.48: invalidate the renderer signature before mutations, so an interrupted reconciliation cannot skip subsequent repair; scene metadata refresh always rechecks readiness.

## Phase 4 — 0.5.49
Automatic weather is opt-in per scene; a GM explicitly takes ownership by stable player ID, and other GMs can take over. Legacy v1 manual projections remain readable. The background subscribes to Calendar project updates, scene readiness and metadata, local module preferences and role changes. It reads only the existing validated GM-local Calendar; missing/disabled calendars retain the last applied weather. A re-read and scope/role guard prevent most stale writes, but the SDK has no atomic compare-and-swap, so truly simultaneous GM changes remain a residual race. No room metadata or private calendar data is published. Only a compact weather projection (effect kinds, quantized intensity per kind, wind speed and direction, responsible GM ID) is shared in scene metadata. Wind compass direction is treated as the direction FROM which wind blows, with north at map top; these mappings and density scaling are visual design choices, not rules. Outdoor effects are suppressed in cave/underground biomes. Fade-out then fade-in locally (up to 1.2s, no more than 3 layers) and no network frame writes. Weather transitions never alter fog, tokens or vision. Lightning remains disabled; ash is provisionally embers. Solar/lunar lighting, explicit indoor zones and mechanical weather modifiers remain future work.

## Phase 5 — 0.5.50
Independent opt-in solar/lunar visual grading per scene, using Tempest's existing post-process shader with one whole-scene look, neutral contrast, no spatial offset, no light/glow or fog mutation. The shader only attenuates and tints existing pixels; never replaces hidden contents. Its ordering relative to external fog extensions still needs real room testing. Manual time and Calendar auto mode are independent of weather mode, with explicit controller ownership and last valid frame retention. Default artistic sunrise/sunset: spring 06–18, summer 05–21, autumn 07–18, winter 08–16; arbitrary season IDs default 06–18. Up to 12 explicit season-ID overrides plus a default override stored per scene, not inferred from translated names. The lunar value is a capped sum of Calendar phase illumination; it does not model moonrise, latitude or astronomy. Weather attenuation and underground ambience are configurable. Only compact scene configuration/grade is shared, no room metadata or private calendar documents. No mechanical moon/weather penalties or token visibility changes. UI simulation of vision remains independent and uses default solar profiles, not the actual per-scene grade. Local quality off suppresses both weather and solar visual effects. Bounded local fades, no network frames. Custom interior zones and real lighting/vision remain future phases.

Version 0.5.51: correct TypeScript narrowing for validated solar profile identifiers and reject non-string modes/phases explicitly.
