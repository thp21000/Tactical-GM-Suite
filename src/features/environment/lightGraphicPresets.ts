import {LIGHT_PRESETS,setLightProjection,type LightPreset,type LightSource,type LightProjection} from "./lightModel.ts";
import {localizedLightPreset} from "./lightRulePresets.ts";
import {recommendedLightFx} from "./lightFxModel.ts";
export const EXTRA_GRAPHIC_PRESETS={wallTorch:{base:"torch",projection:"wall"},lighthouse:{base:"spotlight",projection:"rotatingBeam"},searchlight:{base:"spotlight",projection:"searchBeam"},stainedGlass:{base:"window",projection:"windowBeam"},brazier:{base:"campfire",projection:"hearth"}} as const;
export type GraphicPreset=LightPreset|keyof typeof EXTRA_GRAPHIC_PRESETS;
export const GRAPHIC_PRESETS=[...Object.keys(LIGHT_PRESETS),...Object.keys(EXTRA_GRAPHIC_PRESETS)] as GraphicPreset[];
export function graphicBase(key:GraphicPreset):LightPreset{return Object.prototype.hasOwnProperty.call(EXTRA_GRAPHIC_PRESETS,key)?EXTRA_GRAPHIC_PRESETS[key as keyof typeof EXTRA_GRAPHIC_PRESETS].base:key as LightPreset;}
export function graphicProjection(key:GraphicPreset):LightProjection|undefined{
 if(Object.prototype.hasOwnProperty.call(EXTRA_GRAPHIC_PRESETS,key))return EXTRA_GRAPHIC_PRESETS[key as keyof typeof EXTRA_GRAPHIC_PRESETS].projection;
 return key==="campfire"?"hearth":key==="neon"?"line":key==="window"?"windowBeam":undefined;
}
export function applyGraphicPreset(source:LightSource,key:GraphicPreset,system:string,language:string):LightSource{
 const base=graphicBase(key),projection=graphicProjection(key);
 let next=localizedLightPreset(source,base,system,language);
 if(projection&&source.anchor.kind!=="shape"){
  next=setLightProjection(next,projection);
  if(projection==="wall")next={...next,length:Math.max(.1,Math.round(next.outer*.25*10)/10),decorative:true};
  if(key==="stainedGlass")next={...next,glass:"cathedral"};
 }
 return {...next,graphicPreset:key,fx:source.fx??recommendedLightFx(base)};
}
export type LightGlyph="bulb"|"flame"|"lantern"|"beam"|"line"|"wall"|"window"|"hearth"|"search"|"lighthouse"|"magic"|"energy";
export function lightGlyph(l:LightSource):LightGlyph{
 switch(l.projection){case "wall":return "wall";case "line":return "line";case "windowBeam":return "window";case "hearth":return "hearth";case "searchBeam":return "search";case "rotatingBeam":return "lighthouse";}
 switch(l.graphicPreset){case "torch":case "candle":case "embers":case "campfire":return "flame";case "lantern":case "hooded":case "streetLamp":return "lantern";case "magic":case "glow":return "magic";case "reactor":case "emergency":return "energy";}
 return l.shape==="cone"?"beam":l.animation==="flicker"?"flame":"bulb";
}
export const LIGHT_GLYPH_POINTS:Record<LightGlyph,readonly (readonly [number,number])[]>={
 bulb:[[-.4,-.08],[-.48,-.4],[-.22,-.65],[.22,-.65],[.48,-.4],[.4,-.08],[.17,.23],[.17,.46],[-.17,.46],[-.17,.23]],
 flame:[[0,-.7],[.18,-.22],[.42,-.35],[.52,.15],[.3,.57],[-.25,.57],[-.52,.15],[-.24,-.36],[-.12,.02]],
 lantern:[[-.27,-.55],[.27,-.55],[.45,-.26],[.34,.55],[-.34,.55],[-.45,-.26],[-.27,-.55],[0,-.75],[.27,-.55]],
 beam:[[0,0],[-.6,-.6],[.6,-.6],[0,0],[.22,.55],[-.22,.55]],
 line:[[-.65,-.19],[.65,-.19],[.65,.19],[-.65,.19]],
 wall:[[-.62,.45],[.62,.45],[.42,-.1],[0,-.53],[-.42,-.1]],
 window:[[-.5,-.55],[.5,-.55],[.5,.55],[-.5,.55],[-.5,-.55],[.5,.55],[.5,-.55],[-.5,.55]],
 hearth:[[-.58,.13],[.58,.13],[.35,.55],[-.35,.55],[-.58,.13],[0,-.65],[.25,.13]],
 search:[[0,.55],[-.14,.24],[0,0],[-.56,-.56],[.56,-.56],[0,0],[.14,.24]],
 lighthouse:[[-.36,.6],[.36,.6],[.24,-.36],[.52,-.65],[-.52,-.65],[-.24,-.36]],
 magic:[[0,-.68],[.18,-.18],[.68,0],[.18,.18],[0,.68],[-.18,.18],[-.68,0],[-.18,-.18]],
 energy:[[-.12,-.7],[.52,-.7],[.08,-.03],[.52,-.03],[-.33,.7],[-.05,.08],[-.52,.08]]
};
