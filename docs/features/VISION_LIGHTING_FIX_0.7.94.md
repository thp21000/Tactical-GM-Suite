# Direct light / apparent inverted fog — 0.7.94

Reported screenshot: fixed searchlight (27/45 meters, direct vision all players), black cutout shapes against a dark gray background; tokens visible in the black area. The screenshot does not establish whether the cutout is the underlying canvas, a visual pass or incorrect native fog. No live room access. Do not invert the native mask or change native cone orientation without evidence.

Two verified issues in the visual code:
- Cone falloff used a fixed cosine-space .12 feather. For small cone angles it consumed essentially all of the cone, including the 80% conservative moving native shaft. Limit the feather to the outer 25% of the cosine interval (still capped at .12), identically in CPU preview and SkSL. Native range, orientation, wall clipping and permissions unchanged.
- Protected lighting added signed chromatic response directly to illumination. Even without absorptive FX this could subtract from the lit baseline. Clamp the negative contribution to the explicit particle extinction amount, retaining the existing ambient legibility floor. Keep the existing DRAWING/HARD_LIGHT pass and premultiplied output. No scene sampling or fog restoration.

Regression tests cover narrow through wide cones and protected response constraints; the existing SkSL compile suite checks generated shaders. Neither test proves correct host compositing.

Live reproduction: place a nonblack map with recognizable features underneath both lit and unlit regions, disable only graphical quality (Off) while keeping Vision enabled and compare the native fog opening, then restore the previous quality. Check actual player view independently of the GM preview. If the dark area contains the underlying map in native-only view, the issue is visual; if the opposite part of the map is revealed even without effects, capture source shape/direction, fog style and player view. Test stationary cone, lighthouse and searchlight with steady animation, daylight and night, walls and reduced motion. Do not change shared fog style or disable native fog as a workaround.

Previous 0.7.93 compilation and deployment succeeded (52277976282).