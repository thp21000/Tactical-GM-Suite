# Cross-module optimization — final static audit (0.7.93)

## Verified builds

All six revisions 0.7.87–0.7.92 built and deployed successfully. Baseline 0.6.185 also succeeded; 0.6.186 failed the build audit fixture and was repaired in 0.7.87. Latest completed run: 52275765214 (0.7.92), 620 passing Node tests across nine invocations, zero failures or skips, including SkSL compilation; TypeScript, Vite build and deployment succeeded.

| Actual emitted bytes | 0.6.185 | 0.7.87 | 0.7.92 |
|---|---:|---:|---:|
| All JavaScript | 3378624 | 3203245 | 3207106 |
| JavaScript gzip | 971121 | 943390 | 946688 |
| All CSS | 227904 | 227904 | 227904 |
| CSS gzip | 46164 | 46164 | 46164 |
| Largest JS chunk | 858482 | 682456 | 682896 |
| Largest JS chunk gzip | 217843 | 189485 | 189609 |
| Initial main JS closure | unavailable | 888411 | 888892 |
| Initial main JS gzip | unavailable | 254601 | 254762 |
| Initial background JS closure | unavailable | 1545667 | 1525925 |
| Initial background JS gzip | unavailable | 468619 | 463655 |

Source: Actions 52253628535, 52269810854, 52275765214. Individual-file gzip sums are not network transfers; static entry closures exclude dynamic imports and may overlap. The full JS payload decreased by 171518 bytes (5.08%) versus 0.6.185. Largest chunk decreased by 175586 bytes (20.45%). Background initial closure decreased by 19742 bytes (1.28%) versus 0.7.87. Main closure grew slightly by 481 bytes. No comparable entry-closure measurement exists for 0.6.185.

Source audit: 722 code files; 717 reachable in the literal import graph (includes type-only and deferred imports); 3 tooling-only; 2 candidates (calendar global search component and model); no unresolved relative imports and no nonliteral import/require detected. CSS audit: 30 stylesheets, 1908 rules, 721 class names, 103 lexical candidates, no retired selectors/references. Neither candidate inventory proves dead code. Retain the candidates until actual feature/UI coverage is available; removing them is not required for initial runtime payload savings.

## Regression gate

Freeze the verified 0.7.92 measurements in performance-baseline.json. Warn for any increase; fail deployment if any tracked metric grows beyond 5% (rounded upward to whole bytes). This is an engineering choice to allow small legitimate changes, not a measured latency threshold. Check total JS/CSS, gzip sums, initial main/background JS and gzip, largest JS chunk. Do not silently roll forward the baseline; intentional growth should be reviewed and documented. Upload the comparison even if the gate fails, when reports exist. No new runtime dependency.

## Live validation still required

The static audit is complete, not a certification of live performance. Test using the same browser, hardware, scene, tokens, quality, GM/player role, weather, vision and zoom before/after. Record version and commit; reload, then measure an idle minute and an identical minute of moving tokens and lights with Environment render telemetry. Export the JSON delta for each. Compare SDK read/write counts, render runs and errors per second. Repeat at least three times; record median and range, noting cache warmup. Separately use browser performance tools for CPU/frame times and heap after scene changes; GPU memory requires supported browser/driver tooling. Check day/night, fog, wall collision, reduced motion, scene changes, auto-clock notifications, scheduled FX, tavern transactions, tracker and range. Do not infer frame rate or heap reduction from bundle sizes or subscription counts.

This revision changes only build auditing, tests, documentation and the manifest. No functional module or graphics setting changes.
