# Cross-module optimization — 0.7.90

Baseline 0.7.89: Actions 52272089387 completed successfully. Initial background static JS closure decreased from 1,545,954 bytes (0.7.88) to 1,525,589 bytes (−20,365; −1.32%), gzip from 468,721 to 463,474 bytes (−5,247; −1.12%). Main interface static JS closure was 888,733 bytes vs 888,698. These are build outputs, not heap, timing or FPS measurements.

This revision routes 8 grid, 7 local-item and 3 fog background subscription sites through the existing shared SDK event hub. The migrated services now share at most one upstream listener per event type per iframe, when active. Each consumer still runs its existing invalidation callback, with no debounce, dropped event, cross-room cache or permission change. Other consumers not migrated may still install independent listeners. Range unsubscribes its own callback without disconnecting the remaining consumers. Grid and fog payloads are intentionally ignored by these consumers; local item arrays are forwarded unchanged.

The event schedule now skips parsing the schedule when its serialized metadata is unchanged. No security-sensitive SDK read, verification, scene write or identity check has been removed. Regression tests verify routing, independent event delivery and last-listener cleanup; existing SDK lifecycle tests remain.

Next: inspect CI and profile actual Owlbear event fan-out and memory before further changes to SDK reads. Check weather, fog/vision, movement, detection cleanup and range after toggling modules. No measured runtime gains claimed.
