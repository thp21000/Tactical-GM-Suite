// Shared room typography for scene token names. All inputs are normalized.
export const CLASSIC_NAME_FONTS = ["Georgia", "Arial", "Times New Roman", "Verdana", "Tahoma", "Trebuchet MS", "Courier New"] as const;
export const THEME_NAME_FONTS = [
  {
    "category": "Fantasy",
    "font": "Almendra",
    "slug": "almendra"
  },
  {
    "category": "Médiéval",
    "font": "Pirata One",
    "slug": "pirataone"
  },
  {
    "category": "Script",
    "font": "Kaushan Script",
    "slug": "kaushanscript"
  },
  {
    "category": "Cursive",
    "font": "Sacramento",
    "slug": "sacramento"
  },
  {
    "category": "Science-fiction",
    "font": "Audiowide",
    "slug": "audiowide"
  },
  {
    "category": "Horreur",
    "font": "Creepster",
    "slug": "creepster"
  },
  {
    "category": "Army",
    "font": "Black Ops One",
    "slug": "blackopsone"
  },
  {
    "category": "Grunge",
    "font": "Rubik Dirt",
    "slug": "rubikdirt"
  }
] as const;
export const TOKEN_NAME_FONTS = [...CLASSIC_NAME_FONTS, ...THEME_NAME_FONTS.map(entry => entry.font)] as const;
export type TokenNameFont = typeof TOKEN_NAME_FONTS[number];
export type TokenNameSettings = { tokenNameFont: TokenNameFont; tokenNameSize: number; tokenNamePosition: "top" | "bottom"; tokenNameBackground: boolean };
export const DEFAULT_TOKEN_NAME_SETTINGS: TokenNameSettings = {tokenNameFont:"Georgia", tokenNameSize:20, tokenNamePosition:"top", tokenNameBackground:false};
export function normalizeTokenNameSettings(value: Partial<Record<keyof TokenNameSettings, unknown>>): TokenNameSettings {
  const font = value.tokenNameFont;
  const size = value.tokenNameSize;
  return {
    tokenNameFont: TOKEN_NAME_FONTS.includes(font as TokenNameFont) ? font as TokenNameFont : DEFAULT_TOKEN_NAME_SETTINGS.tokenNameFont,
    tokenNameSize: typeof size === "number" && Number.isFinite(size) ? Math.min(48,Math.max(10,Math.round(size))) : DEFAULT_TOKEN_NAME_SETTINGS.tokenNameSize,
    tokenNamePosition: value.tokenNamePosition === "bottom" ? "bottom" : "top",
    tokenNameBackground: value.tokenNameBackground === true,
  };
}
export function tokenNameSettingsSignature(settings: TokenNameSettings & {tokenStatsPosition: string}): string {
  return JSON.stringify([settings.tokenStatsPosition, settings.tokenNameFont,settings.tokenNameSize,settings.tokenNamePosition,settings.tokenNameBackground]);
}
