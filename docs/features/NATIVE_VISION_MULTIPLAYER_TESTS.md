# Native vision — multiplayer acceptance checklist

Status: not executed in a real Owlbear room. Use a disposable scene, no confidential assets, current deployment, one GM and two independently signed-in players (plus a second tab of player A). Record browser, version, room, expected/actual and screenshot for each case. Test initially with Smoke & Spectre disabled, then repeat applicable cases with it enabled.

| Case | Expected |
| --- | --- |
| A owns observer A; B owns observer B | Each sees only assigned profile; a forged request for another observer is rejected. |
| GM approves same masked target as observed for A and hidden for B | A receives name and position; B receives position only; shared token stays hidden. |
| No explicit masked-target approval | No masked target name or position disclosed. |
| Undetected / unnoticed rulings | Presence only / no information, neither produces a map item. |
| GM enables art for observed masked target | A may display its local image; B gets no URL or image; art option defaults off. |
| Second tab of A, separate connection | Only requesting tab decrypts; no duplicate or cross-tab response. |
| Cancel, decline, close disclosure, close popover, disable module | No new marker; existing local projection removed, including heartbeat fallback. |
| Wait for request expiration / stop heartbeat | Projection removed at expiry or next available sweep; record any timer/SDK delay. |
| Change scene, system, grid, party, role, assignment or token position | Pending brief invalidated; no stale map objects recreated. |
| Change masked candidate state, artwork or position before approval | Stale approval cancelled; re-request required. |
| Reload during creation / rapid toggle / browser tab background | No duplicate or orphaned projections when foreground resumes. |
| Shared metadata/item inspection from both clients | No confidential detection ledger, brief, artwork reference or local projection in shared writes. |
| Stat Tracker, Initiative, Range, token context menus | Original IDs and linked stats unchanged; local CONTROL image/path is not eligible as tactical token. |
| Smoke & Spectre on/off | No other extension items removed; normal fog and lighting remain operational; no claim of full parity. |
| Invalid/oversize payload or unsupported image | Fail safely, no partial projection; symbolic fallback available. |

Release gate: all cases pass on two independent clients; check real rendering and SDK sender identity, local scene privacy, cache behavior and cleanup after reload. Until then keep experimental opt-in/manual approval and use test-only assets. Full per-viewer hiding of already-visible shared tokens is not implemented. Do not equate encryption or successful CI with a multiplayer security guarantee.


## Native rendering, collisions and performance — additional release gates (0.6.147)

All rows below remain **NOT RUN** in a live room. Use the same GM + two player accounts, a disposable scene, and an independent tab. Record actual behavior rather than inferring it from a successful build.

| Scenario | Expected | Status |
| --- | --- | --- |
| First enabled token, no existing fog | Auto-start fills fog, local source created; GM Fog Preview shows visibility | Not run |
| Move and rotate observer in uniform light | Source follows during drag, no repeated recreation | Not run |
| GM and player cross closed wall/door | Native collision or centre-sweep correction; no lasting illegal position | Not run |
| Window, open door, passable wall, upper elevation | Window blocks movement only; open door passes; passable wall blocks sight only; elevation respected | Not run |
| Collision write fails while token moves again | Fresh retry preserves safe origin, does not overwrite newer valid position | Not run |
| Scene or role changes during in-flight render | Old local sources discarded, no stale render/correction applied | Not run |
| Assignment revoked while player moves | Old observer source removed, unauthorized observer never planned | Not run |
| 32 eligible observers in uniform light | Up to 32 sources, profile ranges and weather cap respected | Not run |
| 16 observers, complex lighting, both patch budgets full | Fair distribution, no unverified reveal, appearance shader compiles | Not run |
| Door changes while fixed patches exist | Old disks removed before incompatible walls replaced; no persistent light leak | Not run |
| Magical darkness, mixed zones, bright/dim boundaries | Ordinary vision does not cross blocker; conservative under-reveal noted | Not run |
| Same-scene GM relocation | Exact target grant only, relative formation retained, other collisions unchanged | Not run |
| Portals same-scene and cross-scene transfer | Record third-party behavior; no claimed automatic bypass | Not run |
| Smoke legacy metadata / actual foreign objects | Legacy keys alone allowed, real conflict stops native rendering, no foreign deletion | Not run |
| Pause, disable, F5, reconnect | Owned sources/effects cleaned or reconciled; no orphaned items | Not run |

For latency, record video at a known frame rate and count frames between observable token motion and corresponding fog update; report median and worst observed delay from at least 10 moves in each simple/complex scene. Record GPU/browser, number of walls, observers and emitters. Do not equate render queue delay with measured frame latency.

### Fixed extended sources (0.6.160)
With native lighting active, test a fixed neon, hearth and extended window in an open room; turn on direct vision for GM only, then all players. Verify no coverage exceeds the nominal capsule/disk/forward half-plane. Place walls beside and across the source, including a window wall behind the aperture: coverage may be reduced or absent but must not cross blockers. Open/close doors, turn off the group, change solar phase, change scene and reduce observer budget. Check that the ordinary decorative lighting does not grant sight without explicit authorization. Test with two independent player clients, including one without a token. Moving and carried extended sources must remain ineligible. Not executed in a live room.

### Moving source vision (0.6.161)
Test fixed lighthouse and searchlight in rotation, sweep and irregular modes with GM/all-player vision, including a player without an assigned token. Verify that only the current conservative cone is visible, the previous cone disappears, and the spot is revealed only when safe. Add walls and close doors; verify no spot sight around corners. Test group off, daylight standby, reduced motion, role change, scene change, module pause and budget exhaustion. Compare the observed native orientation with the local visual beam during motion and record latency and frame rate on two clients. No live execution yet.

## Lighting integration acceptance — 0.6.177
Status: NOT RUN. In a disposable room use a GM and two players, disable external vision providers first, and record actual visible pixels as well as native diagnostics.
| Scenario | Expected |
| --- | --- |
| Visible unregistered token carrying a mechanical lamp, nearby registered observers | Mechanical illumination participates without granting that carrier/player direct vision. |
| Hide carrier on map or via Stat Tracker | Native mechanical emitter removed; direct source remains denied for hidden carriers. Check visual-only carrier rendering separately. |
| Delete owned local solar effect in controlled debug session | Render invalidates and recreates the effect; foreign effects unchanged. |
| Change owned light layer, type or angle in a controlled debug session | Native verification rejects the mismatched light and repairs it. |
| Campfire with three FX, both day-enabled and daylight standby | Graphics follow schedule; vision respects scope; compare day/night and protected fog. |
| Rapid group toggle, move carrier, edit door during fade | No stale geometry; no extra native reveal while switching. |
| Low/high detail, zoom out/in, manual safe mode | FX density/softness respond locally; no changes to saved scene, other players' settings or native coverage. |
| Moving searchlight, wall collision, reduced motion | Native shaft and visual beam agree; no revealed area outside permitted range; test spots and doors. |
| Reconnect and change scene/role | No previous scene's owned light/effect remains or reappears. |
| Repeat with Smoke & Spectre | External items preserved, explicit conflict status where applicable. |
Collect FPS and frame timings with a baseline, 1/4/12 lights, mixed presets, dense walls, multiple zoom levels, browser/GPU details. No release sign-off until checked in an actual room.

## Final acceptance and comparative measurements — 0.6.183
Status: NOT RUN. Use a disposable test scene, updated clients, a GM and two independently signed-in players. In Vision & Lighting > Lights > Diagnostics, record manual results in the extended validation checklist. Download the manual report before closing or switching scenes.
For each load trial, use the same scene, camera zoom, selected quality and movement path. Start an interval in the render telemetry panel, perform a fixed sequence (e.g. 10 token moves, 10 light/group toggles, 2 door cycles), end the interval, export JSON. Repeat at 1, 4, 12 and up to 16 lights if storage permits, then repeat with low/high quality and recovery mode. Note browser/GPU separately; use browser/Owlbear performance tools or video recording for actual FPS and visible movement-to-fog delay. Counters measure local renderer operations attempted, not rendered frames or successful GPU work. Native telemetry excludes the separate wall renderer. Compare deltas only within equivalent trials, not cumulative process totals. Verify actual player-visible pixels and collision behavior before marking a scenario successful. A successful CI run is not evidence that these manual tests have passed.
