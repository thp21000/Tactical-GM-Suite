import { THEME_NAME_FONTS, type TokenNameFont } from "./statTokenNameSettings.ts";

export type OutlineCommand = ["M" | "L" | "Q" | "C" | "Z", ...number[]];
export type NameGlyph = { advance: number; bounds: [number,number,number,number] | null; commands: OutlineCommand[] };
export type NameFont = { unitsPerEm: number; glyphs: Record<string,NameGlyph>; kern: Record<string,number> };
export type NameOutline = { width: number; height: number; commands: OutlineCommand[] };
export const NAME_BACKGROUND_COLOR = "#40434a";
export const NAME_BACKGROUND_OPACITY = 0.65;

// Single-line Latin lettering. Preserve accents using NFC, don't truncate names.
// Missing glyphs return null so the native renderer can display the whole name.
export function makeNameOutline(text: string, font: NameFont, size: number): NameOutline | null {
  if (!(font.unitsPerEm > 0) || !(size > 0)) return null;
  let cursor=0, previous="";
  let left=Infinity, right=-Infinity, bottom=Infinity, top=-Infinity;
  const parts: {glyph:NameGlyph; x:number}[]=[];
  for(const char of Array.from(text.normalize("NFC"))) {
    const key=String(char.codePointAt(0));
    const glyph=font.glyphs[key];
    if(!glyph) return null;
    cursor += font.kern[previous+":"+key] ?? 0;
    if(glyph.bounds) {
      const [x0,y0,x1,y1]=glyph.bounds;
      left=Math.min(left,cursor+x0); right=Math.max(right,cursor+x1);
      bottom=Math.min(bottom,y0); top=Math.max(top,y1);
      parts.push({glyph,x:cursor});
    }
    cursor+=glyph.advance;
    previous=key;
  }
  if(!parts.length || !(right>left) || !(top>bottom)) return null;
  const scale=size/font.unitsPerEm;
  const commands:OutlineCommand[]=parts.flatMap(({glyph,x})=>glyph.commands.map(([op,...coords])=>{
    const values=coords.map((v,i)=>i%2===0 ? (v+x-left)*scale : (top-v)*scale);
    return [op,...values] as OutlineCommand;
  }));
  return {width:(right-left)*scale,height:(top-bottom)*scale,commands};
}

export function nameBoxDimensions(width:number,height:number,size:number,background:boolean) {
  const padX=background?size*.22:0, padY=background?size*.10:0;
  return {width:width+2*padX,height:height+2*padY,padX,padY};
}

const cache = new Map<string,Promise<NameFont>>();
export async function loadThemeNameFont(font: TokenNameFont): Promise<NameFont | null> {
  const theme=THEME_NAME_FONTS.find(entry=>entry.font===font);
  if(!theme) return null;
  let pending=cache.get(theme.slug);
  if(!pending){
    const url=new URL(import.meta.env.BASE_URL+"assets/stats/name-fonts-v1/"+theme.slug+".json",window.location.origin);
    pending=fetch(url).then(response=>{
      if(!response.ok) throw new Error("Font asset "+response.status);
      return response.json() as Promise<NameFont>;
    });
    cache.set(theme.slug,pending);
  }
  try {return await pending;}
  catch(error){cache.delete(theme.slug); console.warn("[Tactical GM Suite / token name font]",theme.font,error); return null;}
}

export function outlineSvgPath(outline:NameOutline):string {
  return outline.commands.map(([op,...values])=>op+" "+values.join(" ")).join(" ");
}
