# Environment artwork

Place generated illustrations here as WebP files in `weather/`, `event/`, or `ambience/`.

The exact IDs and English art briefs live in [environmentPreviewCatalog.ts](../environmentPreviewCatalog.ts). Use `previewPrompt(collection, id)` to combine the common `PREVIEW_STYLE`, the family-specific `PREVIEW_FAMILY_STYLE`, and the individual brief. The shared direction is genre-neutral semi-realistic atmospheric illustration, equally usable for fantasy, modern, science-fiction, horror and post-apocalyptic settings. Weather depicts the phenomenon, events depict temporary effects (abstract energy rather than narrative iconography), and ambiences depict environments without identifiable eras. No people, franchise-specific objects, readable text, technology, vehicles or culturally specific architecture. Use individual 4:3 landscape images (480 × 360 recommended; 640 × 480 maximum for normal previews). Aim for 25–70 KB per file; avoid text, borders, animation, and embedded metadata. No copyrighted third-party assets without an appropriate license.

Examples:
- `weather/rain.webp`
- `event/stormFront.webp`
- `ambience/builtin-forestRain.webp`

Vite automatically discovers checked-in matching files on rebuild. There is no need to change scene models or manually register asset URLs. An absent or failed image leaves the existing CSS art and icon visible. Personal ambiences do not resolve arbitrary asset IDs. Art is descriptive and never modifies scene time or effects.

The 47 production briefs are ready. No final generated WebP files are included yet. Before integrating any image, check its thumbnail legibility, genre neutrality, subject fidelity and 4:3 crop.
