# Vision & Lighting integration audit — 0.6.177

## Scope and evidence
Baseline main: 59c3de0a1b11e4e37aa4b7efb0256b2b2c4c3254 (0.6.176).
GitHub Actions baseline: https://github.com/thp21000/Tactical-GM-Suite/actions/runs/51565716483 — success. Source review and new pure regression tests, not live-room testing.

| Priority | Finding | Resolution |
|---|---|---|
| P1 | Native emitter planning was limited to observer roster, omitting ordinary visible token carriers. | Independent carrier planning; invisible/stat-hidden excluded; no added direct vision authorization. |
| P1 | Native light readback omitted the FOG layer, and some property changes were not part of local event fingerprint. | Require correct layer and track full relevant properties; preserve fast paths for attached transforms and valid beam changes. |
| P1 | Missing or modified owned solar effect could remain uncorrected; count-only diagnostic could report a wrong effect. | Exact planned-effect verification after writes, semantic uniform comparison, local invalidation on external change, existing bounded fallback. |
| P3 | Zoom detail could increase zero density. | Preserve zero. |

## Existing design retained
One shared graphical lighting pass per client, protected fog mode without sampled scene pixels, separate native fog sources and regulatory ranges, manual/automatic local FX fallback, three FX per source, global FX budget, day/night scheduling, map switches and light groups. No new shared metadata. No changes to permissions or external provider ownership. Existing tests compile generated SkSL; successful compilation does not prove a specific GPU's rendering.

## Remaining priorities / limitations
- P1 release validation: run the existing native multiplayer checklist and the new lighting integration scenarios with independent GM and player sessions. Verify wall movement/collision, per-viewer authorization, fog, disconnect/role/scene changes and provider compatibility. Full per-viewer hiding of already-visible shared tokens is not implemented.
- P2 performance: measure actual GPU FPS and SDK latency on a representative scene. Current quality is bounded by count/zoom, not measured FPS or exact off-screen culling. Dense wall segments can cause a source to be skipped by design. Multi-effect shader runtime and visual quality remain unmeasured.
- P2 limits: 12 saved lights and 5000-byte light metadata cap; three effects per source, local quality budget, native source/patch limits, moving searchlight cap. Rule zones, magical darkness and unsupported provider conditions can block direct light vision. Extended/moving direct vision is experimental. Do not silently relax gates or increase storage limits.
- P2 UX: verify real in-room behavior of map switches, preview, transitions, status and zone/day scheduling. Diagnostics confirm SDK objects, not pixels.
- P3 realism: 2D artistic particle, smoke and halo models, conservative lit-side penumbra; no physical material reflections, volumetric simulation, or per-particle wall collision. Polygon emission uses its anchor. Current wind sampled at source. Improve only after performance and visual validation.

Release recommendation: continue with empirical acceptance testing before further shader complexity. New code changes in this audit require their own successful workflow.
