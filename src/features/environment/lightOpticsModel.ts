// Artistic optical response for flat battle maps. Defaults are derived,
// not persisted, so existing scenes do not consume additional metadata.
import type {LightSource} from "./lightModel.ts";
type OpticsInput=Pick<LightSource,"halo"|"textureRetention"|"graphicPreset"|"shape">;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const defaults:Record<string,readonly [number,number]>={
 torch:[42,75],candle:[30,80],campfire:[55,75],embers:[38,80],brazier:[55,75],
 lantern:[35,80],hooded:[25,85],wallTorch:[42,75],window:[20,90],stainedGlass:[25,85],streetLamp:[32,85],
 beam:[22,85],spotlight:[32,85],flashlight:[18,90],lighthouse:[38,85],searchlight:[35,85],
 magic:[55,60],glow:[50,65],arcaneCrystal:[65,60],sacredAltar:[65,70],necroticRune:[45,65],portal:[70,55],alienSpore:[50,70],
 neon:[48,75],emergency:[35,75],reactor:[65,65],holographicConsole:[42,75],holographicProjector:[40,75],energyBarrier:[60,65]
};
export function lightOptics(l:OpticsInput){
 const preset=l.graphicPreset&&Object.prototype.hasOwnProperty.call(defaults,l.graphicPreset)?defaults[l.graphicPreset]:undefined;
 const [halo,textureRetention]=preset??(l.shape==="cone"?[22,85]:[35,75]);
 return {halo:l.halo??halo,textureRetention:l.textureRetention??textureRetention};
}
export function opticalHalo(field:number,halo:number){
 const e=clamp(field);return e*e*e*clamp(halo/100);
}
export function opticalTextureWeight(albedo:number,retention:number,field:number){
 const amount=clamp(retention/100)*clamp(field);
 return 1-amount*(1-clamp(albedo*1.6));
}
