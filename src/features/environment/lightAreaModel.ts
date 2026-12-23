export const GLASS_PALETTES=["clear","cathedral","arcane","sunset","ice"] as const;
export type GlassPalette=typeof GLASS_PALETTES[number];
export const GLASS_COLORS:Record<GlassPalette,readonly [string,string,string]>={
 clear:["#ffffff","#ffffff","#ffffff"],cathedral:["#c75aff","#ffe099","#4e9dff"],arcane:["#a26bff","#64e6ff","#ef8dff"],sunset:["#ff6655","#ffda78","#ff9f4e"],ice:["#79b9ff","#e1fbff","#69e6dd"]
};
export function areaProjection(v:unknown):v is "hearth"|"windowBeam"{return v==="hearth"||v==="windowBeam";}
export function validGlass(v:unknown):v is GlassPalette{return GLASS_PALETTES.includes(v as GlassPalette);}
export function diskLightOrigin(center:{x:number;y:number},radius:number,p:{x:number;y:number}){
 const dx=p.x-center.x,dy=p.y-center.y,d=Math.hypot(dx,dy),k=d>0?Math.min(1,radius/d):0;
 return {x:center.x+dx*k,y:center.y+dy*k};
}
export const AREA_LIGHT_SHADER=`
vec2 diskLightOrigin(vec2 center,float radius,vec2 p){vec2 d=p-center;return center+d*min(1.0,radius/max(length(d),0.00001));}
vec3 glassColor(float across,vec3 left,vec3 middle,vec3 right){
 float u=clamp(across,-1.0,1.0);
 return mix(mix(left,middle,smoothstep(-0.45,-0.20,u)),right,smoothstep(0.20,0.45,u));
}
`;
