# Stats — consolidation 0.3.67–0.3.70

## Scope and audit

The live entry previously used V22 -> V20 -> earlier renderers. Geometry was created and then modified; V22 also used dynamic SVG data URLs. V23 created final objects directly, but its dynamic images failed in Owlbear; its subsequent native-shape experiment caused a runtime error. A successful TypeScript/build job does not validate Owlbear rendering.

The active renderer is now unnumbered: statDockLayout (pure geometry), statDockRender (hosted images and native Text), statDockReconcile (pure diff and diagnostics), statDockSync (SDK and audiences). The historical V12–V23 files are retained inactive for comparison until real-room acceptance. Existing profiles, metadata keys and Conditions services are unchanged. Public is shared; private and GM remain local to the GM in this iteration. Owner-side private scene rendering and cross-client update verification remain open.

Generated assets are produced by npm predev/prebuild, in public/assets/stats/dock-v1. Original PNGs are not changed; the generated PNG pairs are normalized with alpha preserved and actual grayscale RGB. The same shared palette drives SVG borders/fills and tracker UI. No dynamic data URLs, no native shapes and no post-creation Text mutations in the active renderer. Stable visual IDs avoid rebuilding unchanged elements; changed objects are added before replacing the previous matching visual. Unpublished public elements are removed first. Web Locks serialize same-origin sync requests when available; the fallback is per-document only.

## Acceptance

- CI: npm run test:stats, npm run typecheck, npm run build.
- In room: all four visual types; 0/partial/full bar and icon units; top/bottom; zoom and 0.5/1/2/3-square sizes; rapid edits; no old visual or red placeholders; hidden token and public/private/GM audiences; changes from player; reload/scene switch; no effect on Conditions.
- A build success does not prove runtime acceptance. Keep 0.3.66 as rollback reference; remove inactive renderers only after acceptance.

0.3.68: fixed readonly SDK Item IDs by constructing an immutable copy, introduced a permanent GM-side observer for embedded tracker changes, geometry and dock-position settings. Shared signatures exclude Conditions and permission-only changes. Owner-side private scene rendering remains a separate acceptance item. Browser sandbox Web Locks failures fall back only before writes start.

0.3.69: shared numeric normalization and inline math; finite values, integral cumulative units, bounded bars and normalized persisted values. No metadata schema change. Legacy bars without a maximum retain their nonnegative current value. UI parser duplicated in the bar and counter controls is now shared.

0.3.70: Owlbear runtime validation revealed the SDK item ID limit of 128 characters. Physical IDs now have a fixed 57-character length using separate logical and visual fingerprints; full logical IDs remain in metadata for legacy reconciliation. The entire plan is validated before scene mutations. Nested SDK validation messages expose their specific detail. Added regression tests for long IDs, migration and nested errors.

0.3.71: Dashboard displays the manifest version and actual build commit SHA (short, linked to GitHub). GM-only reorder arrows in the main Stats panel swap adjacent trackers in the canonical profile array. The existing embedded profile sync preserves order in the context menu and Stat Dock within each audience. No reordering controls in the context menu. Added boundary, preservation and timestamp tests.

0.3.72: restored original direct tracker-card grid children (full-row bar/counter/icon; compact readonly/toggle). Reorder buttons live in the card header space, GM-only. Scene bindings ignore changes to generated overlays and unrelated item geometry; profile refreshes preserve UI order. Room metadata subscriptions ignore identical payloads. Stats scroll container position is captured before React page updates and restored afterward. Browser/Owlbear validation remains required.

0.3.73: compact scene-only Stat Dock geometry. Bar height 56→50.4; text moved down, track and text share a left edge; empty icon-to-content spacing halved based on rendered icon box; icon-unit slot gap 4→2; fixed label/value gap 8→4 and counter gap 3; removed oversized numeric minimum. Toggle nominal end padding 9→2.7 with a frame-stroke safety floor. Shared geometry used by renderer and layout, regression tests added. Popover/context menu unchanged.

0.3.74: measure actual Georgia font widths in the browser, share measured geometry with the renderer, keep constant label-to-value gap and independent no-wrap numeric safety widths (including digits 10–20). Halve visible row/audience gaps accounting for SVG frame insets. Scene-only; added geometry regression tests. Actual Owlbear font rendering remains to be verified.

0.3.75: account for floating-point arithmetic precision (1e-8 tolerance) in the bar-width geometry assertion; no runtime rendering changes from 0.3.74.

0.3.76: fixed/counter labels and numeric values rendered as one native PLAIN Text line with a nonbreaking space and SDK AUTO width. This removes host/iframe font-width mismatch from the title/value gap, and avoids wrapping. Unified font size 18/weight 700 for numeric plates (formerly 17/20). Toggles also use AUTO width; all three plate types measure a complete line and halve their right padding (4.5 or 1.35), accounting for the frame's inner stroke. Bar, icons, vertical gaps and popover/context menu unchanged. Actual visual margin depends on host font metrics and is subject to room acceptance.

0.3.77: measure AUTO native text bounds using temporary transparent local Text objects, delete probes in finally, and cache successful widths for 60 seconds. Browser measurement remains the fallback. All rectangular tracker plates use one 7.5-unit right margin to the outer painted stroke; a 1.5-unit inner stroke clearance floor applies for exceptional lengths. Bar text also uses AUTO and no longer reserves a minimum content width, retaining label/value gap and vertical geometry. No generated image changes, no public probe objects. Host bounds behavior requires room acceptance.

0.3.78: calibrated the compact-plate width using two user screenshots of identical value 125, short title CA vs Bouclier CA. Approximate painted right margins were 52 and 125 pixels respectively, while plate width increased by 270 pixels. Preserve the measured width of CA 125 and shorter strings; apply a 73/270 reduction to the additional measured width only. This is an empirical host-rendering compensation, not a guarantee of exact glyph bounds. Native AUTO text, bars, assets and vertical geometry remain unchanged. Validate across other labels and zooms in Owlbear.

0.3.79: per-tracker showTitleOnToken preference, default true for legacy profiles and presets. Main creation/edit form stores it; profile serialization, preset normalization, room state, display payload and auto-sync signature preserve it. Titleless numeric plates retain values, bars retain value and gauge with no label gap, titleless toggles render a square accent/gray icon frame; cumulative icons already have no title. Names in the main panel and quick menu remain unchanged. Added geometry/default/sync tests.

0.3.80: bar tracker scene icons follow the current/max ratio, using 21 hosted PNG saturation levels at 5% intervals (0 = existing grayscale, 100 = existing full color). Intermediate RGB channels interpolate between normalized endpoint images, preserving alpha and dimensions. No new overlay objects, filters or layout changes. The same barRatio as the panel drives asset selection. Added tests for ratio, quantization, filenames and interpolation.

0.3.81: Stats panel workspace redesign, compact token header, independent collapse, search of authorized token names, Tokens/Presets/Settings navigation, per-token actions menu and lazy legacy diagnostics. Direct tracker grid children and all existing tracker controls retained. Manual Stats-only refresh/delete actions are available; legacy combined Stats/Conditions actions are accessible under advanced diagnostics. Destructive reset and token removal now require inline confirmation. Scene renderer/context menu untouched. No browser/Owlbear visual acceptance yet.

0.3.82: removed the global token counter and manual token creation UI from the Stats workspace; normal creation via existing scene context menu. Existing profiles are not removed. Token summaries show type and actual Core assignment (MJ if explicitly unassigned; legacy profile fallback if no Core metadata), in the existing single subtitle line. Search uses the same assignment label. The remove-from-tracker action is a sixth grid button with Trash icon and inline confirmation styled like its peers. No scene renderer or permission logic changes.

0.3.83: make the assignment-label map optional for the legacy StatBlockCard wrapper; use the existing profile fallback when not provided. No visual changes from 0.3.82.

0.3.84: existing preset tracker editing through the shared form; red delete actions and inline confirmation. Presets affect future applications, not already instantiated trackers.

0.3.85: optional profile name attached to source, GM header toggle, room typography/size/position settings, position beyond all dock groups when on same side, hidden source/profile name local GM only, persisted in both profile serializers. Existing dock renderer unchanged except added name text. Actual font rendering and placement require room validation.

0.3.86: name-only gap 4.5→1.125 (-75%), native name text box height 1.45→1.25× font size, optional hosted translucent gray background (65% opacity), room preference default off. Eight thematic OFL fonts generated into Latin vector outlines at build time from pinned google/fonts revision 4662aa00aa3cbe69de11428b65ead922c2ab9683, with licenses included. Scene text uses a single native PATH for themed names and falls back to Georgia if a glyph is missing or loading fails. Classic fonts retain native Text. Basic glyph advances and legacy kerning; full contextual script shaping is not implemented. Local build requires Python and fonttools==4.55.3; see generator. No Stat Dock tracker geometry changes. Validate scene paths and placement in Owlbear.

0.3.87: collision-aware condition layout preserves the original full ring without Stats/name overlays, uses opposite semicircle with one occupied side and balanced lateral columns with both sides occupied. Additional rings/columns keep badge image squares separated. Exceptionally flat tokens with both sides occupied reduce badge size only as needed. Actual public/local Stats overlays carry side metadata; legacy overlays infer side from settings. Background observes both scene/local items, ignores unchanged occupancy and condition writes; condition sync serialized and unchanged badges skipped. No tracker design or condition asset changes. Validate in room, including manual removal and top/bottom changes.

0.3.88: use numerical tolerance for the legacy badge scale assertion; no runtime changes from 0.3.87.
