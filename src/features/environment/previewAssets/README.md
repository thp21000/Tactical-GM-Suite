# Environment artwork

Place generated illustrations here as WebP files in `weather/`, `event/`, or `ambience/`.

The exact IDs and English art briefs live in [environmentPreviewCatalog.ts](../environmentPreviewCatalog.ts). Each brief uses the common PREVIEW_STYLE. Use individual 4:3 landscape images (480 × 360 recommended; 640 × 480 maximum for normal previews). Aim for 25–70 KB per file; avoid text, borders, animation, and embedded metadata. No copyrighted third-party assets without an appropriate license.

Examples:
- `weather/rain.webp`
- `event/stormFront.webp`
- `ambience/builtin-forestRain.webp`

Vite automatically discovers checked-in matching files on rebuild. There is no need to change scene models or manually register asset URLs. An absent or failed image leaves the existing CSS art and icon visible. Personal ambiences do not resolve arbitrary asset IDs. Art is descriptive and never modifies scene time or effects.

This first infrastructure release contains no final generated WebP files.
