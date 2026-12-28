# Cross-module optimization — 0.6.186

Continuation of [0.6.185](TRANSVERSAL_OPTIMIZATION_0.6.185.md).

- Settings and Modules are lazy routes, like the major feature pages. Dependencies used only by these routes need not be imported eagerly by App. Shared dependencies may still be required elsewhere. The existing localized Suspense boundary remains in place; no module permissions, storage formats or background registrations were changed.
- Vite emits a separate .vite/manifest.json (not the Owlbear public/manifest.json). The build size artifact now includes the deduplicated transitive static JS/CSS closure for each HTML entry and each dynamic JS entry, direct dynamic imports discovered within each closure, and common initial files. The totals exclude assets, subsequent dynamic imports and runtime SDK traffic. Gzip sizes are sums of individually compressed files; this is not a browser transfer or memory measurement.
- Synthetic tests cover shared dependencies, duplicate CSS, cycles, nested lazy routes and incomplete graphs. Existing CI continues to typecheck and build.

Next: inspect the CI report for action/background and lazy App/Settings closures; attribute heavy chunks to locale/vendor code before changing synchronous translation behavior. Confirm real Owlbear startup, remembered Settings and Modules routes and FR/EN navigation. No measured latency, memory or FPS gain claimed.
