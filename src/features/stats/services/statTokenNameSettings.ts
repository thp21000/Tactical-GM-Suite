// Shared room typography for scene token names. All inputs are normalized.
export const TOKEN_NAME_FONTS = ["Georgia", "Arial", "Times New Roman", "Verdana", "Tahoma", "Trebuchet MS", "Courier New"] as const;
export type TokenNameFont = typeof TOKEN_NAME_FONTS[number];
export type TokenNameSettings = { tokenNameFont: TokenNameFont; tokenNameSize: number; tokenNamePosition: "top" | "bottom" };
export const DEFAULT_TOKEN_NAME_SETTINGS: TokenNameSettings = {tokenNameFont:"Georgia", tokenNameSize:20, tokenNamePosition:"top"};
export function normalizeTokenNameSettings(value: Partial<Record<keyof TokenNameSettings, unknown>>): TokenNameSettings {
  const font = value.tokenNameFont;
  const size = value.tokenNameSize;
  return {
    tokenNameFont: TOKEN_NAME_FONTS.includes(font as TokenNameFont) ? font as TokenNameFont : DEFAULT_TOKEN_NAME_SETTINGS.tokenNameFont,
    tokenNameSize: typeof size === "number" && Number.isFinite(size) ? Math.min(48,Math.max(10,Math.round(size))) : DEFAULT_TOKEN_NAME_SETTINGS.tokenNameSize,
    tokenNamePosition: value.tokenNamePosition === "bottom" ? "bottom" : "top",
  };
}
export function tokenNameSettingsSignature(settings: TokenNameSettings & {tokenStatsPosition: string}): string {
  return JSON.stringify([settings.tokenStatsPosition, settings.tokenNameFont,settings.tokenNameSize,settings.tokenNamePosition]);
}
