# Cross-module optimization — 0.7.91

Baseline 0.7.90: Actions run 52272848806 built and deployed successfully. Its static JS closure is 1,525,436 bytes (463,484 gzip) in the background and 888,892 (254,750 gzip) in the main entry. These are build measurements, not heap or FPS.

Accelerated calendar time previously retained complete advanced and processed project results for every intermediate step, even with no notifications. This revision preserves the same minute-by-minute simulation and single final save, but collects only compact notification payloads in chronological order. Payloads use the project and time of their own step, not the final time. No notifications are sent before the save and scope checks succeed. The helper is also used for manual single-step advances. Payload preparation is now before persistence; a preparation error aborts the transaction instead of happening after persistence.

Tavern cache retains its existing LRU limits of 16 keys and 4,194,304 raw UTF-16 code units per storage object. This is not a heap-byte limit. It maintains the size incrementally instead of allocating an array and summing all entries on each miss. Changed local writes and transaction writes/rollbacks immediately invalidate their entries. External writes still use raw string comparison. No-op writes retain cached entries. Callers still receive isolated clones.

Tests cover 1,440 intermediate steps, output order, manual/zero advance, LRU count and size eviction and local writes. Existing calendar and storage tests remain enabled. The actual heap usage and live Owlbear timing are not measured; verify clock notifications (GM/player), tavern transactions and accelerated time in a room.
