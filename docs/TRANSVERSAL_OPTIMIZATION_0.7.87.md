# Cross-module optimization — 0.7.87

The prior manifest 0.6.186 exceeded the project patch counter limit. Its normalized equivalent is 0.7.86; this revision increments it to 0.7.87. The last field is always two digits, with 99 followed by an increment of the middle field and 00.

The build-size fixture in the storage suite now includes the Vite manifest required by the 0.6.186 audit. This addresses the ENOENT reported by Actions run 52254023919.

Both source locale files remain unchanged. The production build compacts their common keys and identical values into a single synchronous catalogue. Development keeps ordinary JSON imports. Lookup retains French fallback, missing-key and empty-value handling, and interpolation stays unchanged. Source data contains 5,583 distinct keys, 229 identical values; compact JSON encoding reduces the combined minified catalogue from 781,747 to 605,630 UTF-8 bytes before JS wrapping or compression (22.5%). This is not a measured network, heap or FPS improvement. A regression test compares every source translation and verifies patch-counter format.

Next: validate CI and inspect the generated entry-closure report before additional vendor splitting or background scheduling changes. Verify language switching and player/GM views in Owlbear.
