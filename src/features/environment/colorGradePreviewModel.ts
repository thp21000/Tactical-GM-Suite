import {colorChannels,extraColorAt,defaultColorGrade,parseColorGrade,type ColorGrade} from "./colorGradeModel.ts";
export type PreviewRGB=[number,number,number];
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export const GRADE_CONTROLS=[
 {key:"brightness",min:0,max:150,step:5,neutral:100,group:"basic"},
 {key:"contrast",min:0,max:200,step:5,neutral:100,group:"basic"},
 {key:"saturation",min:0,max:200,step:5,neutral:100,group:"basic"},
 {key:"gamma",min:50,max:200,step:5,neutral:100,group:"basic"},
 {key:"strength",min:0,max:100,step:5,neutral:0,group:"color"},
 {key:"hue",min:-180,max:180,step:5,neutral:0,group:"color"},
 {key:"sepia",min:0,max:100,step:5,neutral:0,group:"color"},
 {key:"posterize",min:0,max:100,step:5,neutral:0,group:"detail"},
 {key:"grain",min:0,max:25,step:5,neutral:0,group:"detail"},
 {key:"vignette",min:0,max:60,step:5,neutral:0,group:"detail"},
 {key:"transitionMs",min:0,max:2000,step:200,neutral:1200,group:"detail"}
] as const;
export type GradeControl=typeof GRADE_CONTROLS[number];
export function gradeValue(g:ColorGrade,c:GradeControl){return g[c.key]??c.neutral;}
export function gradeForScope(g:ColorGrade,scope:"global"|"zone"):ColorGrade{
 const {vignette,transitionMs,...local}=g;
 return parseColorGrade(scope==="zone"?local:g)??defaultColorGrade();
}
// CPU reference of the pointwise shader on invented sample colors only.
// Grain is intentionally omitted: it depends on actual screen pixels.
export function previewGradeRGB(rgb:PreviewRGB,g:ColorGrade):PreviewRGB{
 const luminance=.299*rgb[0]+.587*rgb[1]+.114*rgb[2],sat=g.saturation/100;
 let c=rgb.map(v=>luminance+(v-luminance)*sat) as PreviewRGB;
 const angle=(g.hue??0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle),k=1/Math.sqrt(3),dot=k*(c[0]+c[1]+c[2]);
 const cross=[k*(c[2]-c[1]),k*(c[0]-c[2]),k*(c[1]-c[0])];
 c=c.map((v,i)=>v*cos+cross[i]*sin+k*dot*(1-cos)) as PreviewRGB;
 const tint=colorChannels(g.tint),channels=[tint.x,tint.y,tint.z];
 c=c.map((v,i)=>clamp(((v-.5)*g.contrast/100+.5)*g.brightness/100*(1+(channels[i]-1)*g.strength/100))) as PreviewRGB;
 return extraColorAt(c,g);
}
export function previewGradeHex(hex:string,g:ColorGrade){
 const c=colorChannels(hex);
 return "#"+previewGradeRGB([c.x,c.y,c.z],g).map(v=>Math.round(clamp(v)*255).toString(16).padStart(2,"0")).join("");
}
