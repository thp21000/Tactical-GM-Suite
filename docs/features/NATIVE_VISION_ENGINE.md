# Native vision and lighting engine — phase 1

Reference inspection: ManuelLovell/smoke, main, public manifest 5.0.5, inspected 2026-12-20. No license found in repository metadata or file tree; no third-party implementation copied. Reference links: https://github.com/ManuelLovell/smoke and https://docs.owlbear.rodeo/extensions/reference/dynamic-fog/. Smoke uses local LIGHT/WALL items, PRIMARY/SECONDARY lights and POST_PROCESS for trailing fog. Spectre uses local image projections. Our implementation uses documented SDK interfaces independently.

## Phase 1 implemented
- Read-only GM diagnostics distinguish Smoke namespace configuration, Smoke-tagged lights/walls/effects, other native lights and Spectre signals. Namespace evidence is not installation detection. No third-party metadata writes.
- Native pilot blocks on observed Smoke configuration, not just existing foreign lights. Existing fog protection is retained.
- Pure native observer planning from saved TGM profiles, assignment, field limits, rotation, conditions and known uniform ambient lighting. The GM can inspect plans in Vision; the plans do not create items or alter fog. Mixed light, unknown light, unassigned/hidden/unconfigured or blinded tokens and invalid ranges fail closed. D&D darkvision is not a daylight sight cap.

## Subsequent gates
1. Author own shared wall/door geometry and project native local WALL items with strict ownership and cleanup; test transforms, doors, elevation and collisions.
2. Scene opt-in provider ownership with explicit migration, no concurrent fog writers, rollback and module/scene/role cleanup. No changes to Smoke objects.
3. Native per-player PRIMARY/SECONDARY rendering; validate assigned players separately in a real multiplayer scene, no fog leaks at reload, disconnect or ownership changes.
4. Mixed light, color/grey vision bands, magical darkness, zone and calendar integration; test PF2e/D&D5e separately. Never substitute graphical darkness for visibility rules.
5. Safe compositing and color/heat restoration; fog protection cannot be relaxed until isolation is proven.
6. UVTT migration, persistent exploration, doors/windows/elevations and optional selective visibility. Keep existing Smoke compatibility until parity and real multiplayer validation.

## Phase 2A — architecture authoring
Map > Architecture: straight walls, open polylines, closed enclosures, doors and windows. Two clicks or vertex clicks + Enter; Escape cancels and Backspace removes the last vertex. Guides are GM-local CONTROL curves, never native WALL objects. Saved scene geometry is bounded, validated and included in global backup. Door open/locked, one-sided and collision fields are authoring data only. Next phase projects native WALL items under explicit provider ownership; no fog is changed by this phase.

## Module separation (0.6.105)
Vision & Lighting is a standalone dashboard route with its own local module toggle. Profiles, architecture, artificial lights, compatibility and vision validation live there; solar/lunar cycles, weather, zones, ambience and events remain in Environment. The shared scene metadata keys are unchanged to preserve saved configurations and backups. The shared compositor independently gates environmental inputs and artificial lights; scene pause and local graphics quality are shared. Calendar and environmental data remain readable by the vision rules. Existing native pilot safeguards remain unchanged.

## Phase 2B — opt-in native walls (0.6.107)
The scene architecture record can contain native:true (absent by default). GM activation checks for Smoke configuration, external fog mode and foreign local/shared walls/lights; each client repeats the same guard before projecting native WALL items. Native projection uses own tagged local objects only; adds replacements before deleting obsolete ones; closed doors are walls, open doors are omitted. One-sided shadows and SDK blocking are supported; blocking applies to attached lights/tokens, not arbitrary tokens. Windows remain authoring-only because the SDK does not expose a transparent collision-only wall. No LIGHT items or fog settings are written by this service. The GM's status is local, not a room-wide proof. Scene/module changes reconcile own items; visual pause leaves geometry intact. Use dedicated test scenes without other vision providers until multiplayer verification. Door interaction currently uses GM controls, not player clicks.

## Phase 2C — map editing (0.6.108)
GM map tools: drag individual wall vertices, cut two interior points of the same straight segment to insert a closed door (preserving the remaining path), click doors to toggle open/closed unless locked, reverse the one-sided direction from the panel, and draw a quadratic curve with three clicks. Curves are bounded polylines, not native curved walls. Edits use optimistic path checks and existing GM scene-write guards. Player door interaction, transparent window collision and elevation remain future work.

## Phase 2D — elevation foundation (0.6.109)
Walls, doors, windows and observer vision profiles support integer levels 0–20. Existing records default to ground level 0 and keep the old canonical encoding. The GM edits one floor at a time; the filter is local to the room and does not disable native walls on other levels. New paths inherit the chosen editing floor; door cutouts retain the original wall level. Native WALL projection uses the SDK zIndex; the GM-only timed test LIGHT and the planned observer sources use the profile level. Diagnostics and occlusion outlines exclude lower known wall levels, while unknown/foreign heights remain conservative. This is a relative height threshold, not independent floor maps or physical 3D geometry. Negative zIndex has different static fog semantics and is not exposed. Artificial graphical lights, zones, and target floors still use a 2D model. No permanent player lights, player door requests, or window collision have been enabled. SDK: https://docs.owlbear.rodeo/extensions/reference/dynamic-fog/ .
