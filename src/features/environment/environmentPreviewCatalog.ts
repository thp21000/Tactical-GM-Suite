// Stable artwork keys are separate from persisted scene and library data.
// English production briefs are deliberately not runtime UI labels.
export const PREVIEW_BRIEFS = {
  "weather": {
    "rain": "Heavy rain falling through cool blue-gray air, visible diagonal drops over a wet stone surface.",
    "snow": "Soft white snowflakes suspended in cold air above snow-covered pines.",
    "hail": "Small icy hailstones striking wet dark ground beneath dense clouds.",
    "fog": "Layers of pale mist drifting through a barely visible landscape.",
    "sand": "Golden dust and sand sweeping across low dunes in the wind.",
    "wind": "Bending grass and airborne debris caught in a strong sweeping gust.",
    "embers": "Floating orange sparks and embers rising against smoky charcoal air.",
    "leaves": "Autumn leaves swirling in a light woodland breeze.",
    "fireflies": "Tiny green-gold luminous insects floating among shaded woodland vegetation.",
    "clouds": "Layered banks of silver-gray clouds filling the sky.",
    "sunrays": "Golden shafts of sunlight piercing soft clouds and illuminating floating motes.",
    "stars": "A deep indigo star field with subtle luminous celestial dust.",
    "bubbles": "Translucent bubbles rising in clear turquoise water, soft caustic light."
  },
  "event": {
    "stormFront": "A dramatic advancing storm front with a single branching lightning bolt, wind and rolling mist.",
    "arcaneRitual": "Violet magical rings and swirling arcane energy rising from an ancient stone ritual circle.",
    "volcanicAsh": "A billowing ash cloud with glowing particles swept by a gust over dark volcanic rock.",
    "spectralArrival": "Pale spectral energy taking shape from curling teal mist among ancient stones.",
    "sandGust": "A sudden sweeping wall of ochre sand and dust moving across rocky ground.",
    "quietMist": "A soft low bank of silvery mist spreading slowly over the ground."
  },
  "ambience": {
    "builtin-forestNight": "Deep woodland, tiny fireflies among trees, a starry sky and low mist.",
    "builtin-forestDawn": "Forest clearing filled with soft mist and warm sunbeams through foliage.",
    "builtin-forestRain": "Rain-soaked green woodland, wet moss and leaves moving in wind.",
    "builtin-mountainSnow": "Snow-laden alpine ridge and pines with swirling snowfall.",
    "builtin-mountainClear": "Mountain peaks under soft clear light, wisps of cloud and sunbeams.",
    "builtin-seaStorm": "Wind-whipped dark ocean waves and rain under storm clouds.",
    "builtin-seaMist": "Quiet rocky coastline in layers of coastal fog.",
    "builtin-desertHeat": "Sun-baked dunes, blowing dust and subtle heat shimmer.",
    "builtin-desertNight": "Quiet sandy dunes beneath an indigo star-filled sky.",
    "builtin-dungeon": "Weathered stone dungeon corridor, dark recesses and subdued ambient light.",
    "builtin-volcano": "Volcanic cavern with glowing lava and drifting embers.",
    "builtin-caveWater": "Rocky underground cave with a still turquoise pool.",
    "builtin-cityRain": "Rainy medieval cobblestone street and wet rooftops.",
    "builtin-cityNight": "Misty medieval alley with dim lanterns and shadowed stone buildings.",
    "builtin-magicForest": "Enchanted woodland with luminous motes, leaves and ethereal stars.",
    "builtin-haunted": "Abandoned weathered ruins shrouded in ominous drifting fog.",
    "builtin-winterForest": "Snow-coated winter woodland, cold bluish palette and wind.",
    "builtin-riverRapids": "Fast foaming river winding through a rain-wet forest.",
    "builtin-marshMist": "Marsh pools, reeds, mist and tiny glowing insects.",
    "builtin-alpineFalls": "Mountain waterfall cascading between rocky cliffs and evergreens.",
    "builtin-frozenLake": "Frosted alpine lake surrounded by snowy peaks.",
    "builtin-oceanTempest": "Open ocean in a violent rainstorm with high breaking waves.",
    "builtin-desertOasis": "Clear spring in a sandy oasis surrounded by palms and warm air.",
    "builtin-volcanicForge": "Underground forge surrounded by molten rock and glowing embers.",
    "builtin-toxicCavern": "Cavern with eerie green pools and translucent toxic haze.",
    "builtin-cityFestival": "Festive medieval square with colorful banners and drifting confetti-like leaves.",
    "builtin-arcaneSanctuary": "Ancient magical sanctuary with a luminous violet pool and floating stars.",
    "builtin-spectralRuins": "Broken stone ruins in cold mist, pale spectral glow and windswept fragments."
  }
} as const;
export type PreviewCollection=keyof typeof PREVIEW_BRIEFS;
export const PREVIEW_STYLE="Semi-realistic painterly fantasy concept art, cinematic atmosphere, strong readable silhouette at small size, coherent muted palette, landscape 4:3, full bleed, no text, no frame, no UI, no logo. Decorative depiction only; never implies a change of in-game time.";
export function previewAssetKey(collection:PreviewCollection,id:string):string|null{
 if(!Object.prototype.hasOwnProperty.call(PREVIEW_BRIEFS,collection))return null;
 if(!Object.prototype.hasOwnProperty.call(PREVIEW_BRIEFS[collection],id))return null;
 return collection+"/"+id+".webp";
}
