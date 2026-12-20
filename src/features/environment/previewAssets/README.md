# Environment artwork

Place generated illustrations here as WebP files in `weather/`, `event/`, or `ambience/`.

The exact IDs and English art briefs live in [environmentPreviewCatalog.ts](../environmentPreviewCatalog.ts). Use `previewPrompt(collection, id)` to combine the common `PREVIEW_STYLE`, the family-specific `PREVIEW_FAMILY_STYLE`, and the individual brief. The shared direction is genre-neutral semi-realistic atmospheric illustration, equally usable for fantasy, modern, science-fiction, horror and post-apocalyptic settings. Weather depicts the phenomenon, events depict temporary effects (abstract energy rather than narrative iconography), and ambiences depict environments without identifiable eras. No people, franchise-specific objects, readable text, technology, vehicles or culturally specific architecture. Use individual 4:3 landscape images (480 × 360 recommended; 640 × 480 maximum for normal previews). Aim for 25–70 KB per file; avoid text, borders, animation, and embedded metadata. No copyrighted third-party assets without an appropriate license.

Examples:
- `weather/rain.webp`
- `event/stormFront.webp`
- `ambience/builtin-forestRain.webp`

Vite automatically discovers checked-in matching files on rebuild. There is no need to change scene models or manually register asset URLs. An absent or failed image leaves the existing CSS art and icon visible. Personal ambiences do not resolve arbitrary asset IDs. Art is descriptive and never modifies scene time or effects.

The 47 production briefs are ready. The 13 weather illustrations are included in version 0.6.82: original generated atmospheric art, cropped from a coherent 4 × 4 contact sheet, resized to 480 × 360 and encoded as WebP (247,340 bytes total). The six event illustrations are included in version 0.6.83, cropped from a coherent 3 × 2 generated sheet, resized to 480 × 360 and encoded as WebP (108,752 bytes total). Version 0.6.84 includes the first 16 ambience illustrations, cropped from a 4 × 4 generated sheet and encoded as 480 × 360 WebP (358,266 bytes total). Version 0.6.85 completes the 12 remaining ambience illustrations (416,224 bytes, 480 × 360 WebP). All 47 built-in previews are now present: 13 weather, 6 event and 28 ambience, totaling 1,130,582 bytes. The CSS fallback remains for personal presets and unavailable images. The final set includes abstract supernatural energy and anonymous decorated urban spaces. The urban illustrations contain generic street lighting, with no people or vehicles. Before integrating any image, check its thumbnail legibility, genre neutrality, subject fidelity and 4:3 crop.

Version 0.6.88 adds 20 dedicated weather-preset illustrations under `weatherPreset/`, distinct from the 13 base weather effects. The generated 4 × 5 sheet was cropped and resized to 480 × 360 WebP (480,186 bytes). Missing or failed preset art falls back to its primary weather illustration, then the CSS icon. All 67 built-in previews total 1,610,768 bytes. Use `previewPrompt("weatherPreset", id)` for future variants.

Version 0.6.89 adds `weather/heat.webp`, `weather/lightning.webp` and `weatherPreset/dryStorm.webp` (69,970 bytes, 480 × 360 WebP). All 70 previews now total 1,680,738 bytes.

Version 0.6.91 adds nine event previews (234,998 bytes, 480 × 360 WebP). All 79 previews total 1,915,736 bytes.

Version 0.6.92 adds nine ambience previews (299,934 bytes, 480 × 360 WebP). All 88 previews total 2,215,670 bytes. The industrial illustration intentionally represents an industrial setting; the remaining scenes retain the generalist atmospheric direction.
