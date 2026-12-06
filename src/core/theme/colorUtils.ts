export type RgbColor = {
  r: number;
  g: number;
  b: number;
};

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function hexToRgb(hex: string): RgbColor | null {
  const normalized = hex.trim().replace(/^#/, "");
  const value = normalized.length === 3
    ? normalized.split("").map((part) => part + part).join("")
    : normalized;

  if (!/^[0-9a-fA-F]{6}$/.test(value)) {
    return null;
  }

  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }: RgbColor): string {
  return `#${[r, g, b].map((channel) => clampChannel(channel).toString(16).padStart(2, "0")).join("")}`;
}

export function mix(colorA: string, colorB: string, amount: number): string {
  const rgbA = hexToRgb(colorA);
  const rgbB = hexToRgb(colorB);

  if (!rgbA || !rgbB) {
    return colorA;
  }

  const ratio = Math.max(0, Math.min(1, amount));

  return rgbToHex({
    r: rgbA.r + (rgbB.r - rgbA.r) * ratio,
    g: rgbA.g + (rgbB.g - rgbA.g) * ratio,
    b: rgbA.b + (rgbB.b - rgbA.b) * ratio,
  });
}

export function lighten(color: string, amount: number): string {
  return mix(color, "#ffffff", amount);
}

export function darken(color: string, amount: number): string {
  return mix(color, "#000000", amount);
}

export function withAlpha(color: string, alpha: number): string {
  const rgb = hexToRgb(color);

  if (!rgb) {
    return color;
  }

  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function deriveGlassSurface(color: string, alpha = 0.76): string {
  return withAlpha(color, alpha);
}

export function deriveBorder(mode: "DARK" | "LIGHT" | undefined, strong = false): string {
  if (mode === "LIGHT") {
    return strong ? "rgba(15, 23, 42, 0.18)" : "rgba(15, 23, 42, 0.10)";
  }

  return strong ? "rgba(255, 255, 255, 0.18)" : "rgba(255, 255, 255, 0.10)";
}

export function deriveMutedText(textColor: string, fallback: string): string {
  return textColor || fallback;
}

// WCAG relative luminance for opaque hexadecimal sRGB colors.
export function contrastRatio(a:string,b:string):number|undefined{
 const x=hexToRgb(a),y=hexToRgb(b);if(!x||!y)return undefined;
 const luminance=({r,g,b}:RgbColor)=>{
  const linear=(v:number)=>{const n=v/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;};
  return .2126*linear(r)+.7152*linear(g)+.0722*linear(b);
 };
 const l=luminance(x),m=luminance(y);
 return (Math.max(l,m)+.05)/(Math.min(l,m)+.05);
}
export function contrastForeground(background:string,fallback="#ffffff"):string{
 const white=contrastRatio(background,"#ffffff"),black=contrastRatio(background,"#000000");
 return white===undefined||black===undefined?fallback:white>=black?"#ffffff":"#000000";
}
export function readableColor(preferred:string,surface:string,minimum=4.5):string{
 const contrast=contrastRatio(preferred,surface);
 if(contrast===undefined||contrast>=minimum)return preferred;
 const target=contrastForeground(surface);
 // Retain the semantic hue as much as possible, then fall back to a
 // known contrasting foreground if the preferred color is very light/dark.
 for(let step=1;step<=20;step++){
  const candidate=mix(preferred,target,step/20);
  if((contrastRatio(candidate,surface)??0)>=minimum)return candidate;
 }
 return target;
}
