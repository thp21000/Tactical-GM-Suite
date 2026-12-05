// Stable ASCII-only public filenames. The original source path remains
// in the catalog; Vite never imports filenames containing URL delimiters.
export const TRACKER_SOUND_PUBLIC_DIR = "assets/stats/sounds-v1";

export function trackerSoundFilename(iconId:string, sourcePath:string, variantIndex:number):string {
  const extension=sourcePath.match(/\.(wav|mp3)$/i)?.[1]?.toLowerCase();
  if(!/^[a-z0-9_]+$/.test(iconId)||!extension||!Number.isInteger(variantIndex)||variantIndex<0) {
    throw new Error("Invalid tracker sound entry: "+iconId);
  }
  return iconId+"-"+(variantIndex+1)+"."+extension;
}
