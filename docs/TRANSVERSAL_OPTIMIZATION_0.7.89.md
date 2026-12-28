# Cross-module optimization — 0.7.89

Baseline 0.7.88: Actions 52270800444 built and deployed successfully. Its initial static JS closures are 888,698 bytes for index.html (254,688 gzip) and 1,545,954 for background.html (468,721 gzip). Per-module renderedLength attribution identifies environment (1,477,979), calendar vendor (970,517), i18n (631,542), tavern (629,235), React DOM (458,707), SDK (74,778) and lucide-react (58,542). These are bundler metrics, not final minified bytes or memory usage. No package upgrades.

Changes:
- The automatic clock loads calendarTimeService only after the scene, GM identity, current run, clock ownership and active rate have passed the existing checks. It rechecks current after import; the existing transaction and lock remain intact.
- Scheduled effects load eventScheduleService only for an active GM and a nonempty schedule; startup checks actual scene metadata when no event snapshot exists. A stale asynchronous import cannot run the schedule.
- The detection marker cleanup is an independent background module, with its subscriptions, scope guards, and owned-local-item cleanup unchanged. Interactive marker generation loads transport validation only when used, and rechecks scope. The previous cleanup export is retained for compatibility.
- Source regression tests verify the deferred imports and cleanup boundary.

Shared dependencies may remain in other static paths. Compare the next actual build report before claiming download, heap or FPS improvements. Test automatic clock, scheduled events, detection markers and cleanup in Owlbear.
