# Cross-module optimization — 0.7.88

Baseline: 0.7.87 (Actions run 52269810854; successful build and deployment).
The Vite static dependency closure reported 888,411 JS bytes (254,601 gzip) for index.html, and 1,545,667 (468,619 gzip) for background.html. The shared preload-helper chunk was 682,456 bytes (189,485 gzip). These figures are build measurements, not browser timings. The package lock resolves SDK 3.1.0, React/React DOM 19.2.7, lucide-react 1.21.0, clsx 2.1.1 and Vite 8.0.16. SDK transitives include events, immer, js-base64 and uuid; React DOM depends on scheduler.

This revision emits a build-only module attribution report grouped by installed package, application feature, locale catalogue and calendar vendor source. The artifact includes per-chunk grouping, global totals, and explicit missing renderedLength counts. Bundler renderedLength is not final minified or gzip size and cannot be added to actual emitted chunk totals as if equivalent. No package upgrades or arbitrary manual chunk boundaries.

Local preferences now reuse the normalized representation when the raw storage string is unchanged, with a single bounded snapshot per iframe. Every read still checks the current storage value, and returns a fresh object and module-state map, so writes, imports, reset and caller mutation cannot leave stale preferences. Malformed/non-object values fall back safely. Tests cover these cases, legacy migration and attribution.

Next: inspect attribution in the successful build, then target verified heavyweight dependencies and background event processing. Real Owlbear memory, latency and FPS have not been measured.
