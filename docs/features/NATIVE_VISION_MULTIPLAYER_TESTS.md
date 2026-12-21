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
