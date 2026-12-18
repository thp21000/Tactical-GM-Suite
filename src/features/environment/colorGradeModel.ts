export type ColorGrade={brightness:number;contrast:number;saturation:number;tint:string;strength:number;vignette?:number;transitionMs?:number;hue?:number;grain?:number;gamma?:number;sepia?:number;posterize?:number};
export const defaultColorGrade=():ColorGrade=>({brightness:100,contrast:100,saturation:100,tint:"#ffffff",strength:0});
const int=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isInteger(x)&&x>=min&&x<=max;
export const validHex=(x:unknown):x is string=>typeof x==="string"&&/^#[0-9a-f]{6}$/.test(x);
export function parseColorGrade(raw:unknown):ColorGrade|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 if(!int(x.brightness,0,150)||!int(x.contrast,0,200)||!int(x.saturation,0,200)||!validHex(x.tint)||!int(x.strength,0,100))return null;
 if(x.hue!==undefined&&!int(x.hue,-180,180)||x.grain!==undefined&&!int(x.grain,0,25))return null;
 if(x.gamma!==undefined&&!int(x.gamma,50,200)||x.sepia!==undefined&&!int(x.sepia,0,100)||x.posterize!==undefined&&!int(x.posterize,0,100))return null;
 if(x.vignette!==undefined&&!int(x.vignette,0,60)||x.transitionMs!==undefined&&!int(x.transitionMs,0,2000))return null;
 return {brightness:x.brightness,contrast:x.contrast,saturation:x.saturation,tint:x.tint,strength:x.strength,...(typeof x.vignette==="number"?{vignette:x.vignette}:{}),...(typeof x.transitionMs==="number"?{transitionMs:x.transitionMs}:{}),...(typeof x.hue==="number"?{hue:x.hue}:{}),...(typeof x.grain==="number"?{grain:x.grain}:{}),...(typeof x.gamma==="number"&&x.gamma!==100?{gamma:x.gamma}:{}),...(typeof x.sepia==="number"&&x.sepia>0?{sepia:x.sepia}:{}),...(typeof x.posterize==="number"&&x.posterize>0?{posterize:x.posterize}:{})};
}
export function activeColorGrade(grade:ColorGrade|undefined,protectedMode:boolean):ColorGrade|null{
 return !protectedMode&&grade&&(grade.brightness!==100||grade.contrast!==100||grade.saturation!==100||grade.strength>0&&grade.tint!=="#ffffff"||(grade.vignette??0)>0||(grade.hue??0)!==0||(grade.grain??0)>0||(grade.gamma??100)!==100||(grade.sepia??0)>0||(grade.posterize??0)>0)?grade:null;
}
export function colorChannels(hex:string){return {x:parseInt(hex.slice(1,3),16)/255,y:parseInt(hex.slice(3,5),16)/255,z:parseInt(hex.slice(5,7),16)/255};}
export function colorExtraUniform(g:ColorGrade){return {x:100/(g.gamma??100),y:(g.sepia??0)/100,z:(g.posterize??0)/100};}
export function colorGradeUniforms(g:ColorGrade){
 return [{name:"colorControls",value:{x:g.brightness/100,y:g.contrast/100,z:g.saturation/100,w:g.strength/100}},{name:"colorTint",value:colorChannels(g.tint)},{name:"colorVignette",value:(g.vignette??0)/100},{name:"colorDetail",value:{x:(g.hue??0)*Math.PI/180,y:(g.grain??0)/100}},{name:"colorExtra",value:colorExtraUniform(g)}];
}
export const COLOR_GRADE_PRESETS:readonly {id:string;grade:ColorGrade}[]=[
 {id:"neutral",grade:defaultColorGrade()},
 {id:"cinematic",grade:{brightness:90,contrast:120,saturation:80,tint:"#d6e5ff",strength:20}},
 {id:"warm",grade:{brightness:100,contrast:105,saturation:115,tint:"#ffd2a0",strength:35}},
 {id:"cold",grade:{brightness:90,contrast:110,saturation:70,tint:"#a8c9ff",strength:45}},
 {id:"monochrome",grade:{brightness:100,contrast:120,saturation:0,tint:"#ffffff",strength:0}},
 {id:"dream",grade:{brightness:110,contrast:75,saturation:85,tint:"#ead0ff",strength:35}},
 {id:"antique",grade:{...defaultColorGrade(),sepia:85,contrast:105,grain:10}},
 {id:"ink",grade:{...defaultColorGrade(),saturation:0,contrast:135,posterize:80}},
 {id:"moonlit",grade:{...defaultColorGrade(),gamma:75,saturation:65,tint:"#bacbff",strength:30}}
];
export function colorTransitionMs(from:ColorGrade|null,to:ColorGrade|null){return to?.transitionMs??from?.transitionMs??1200;}
// Intermediate frames are local uniforms only. Blend effective tint (the
// actual multiplicative RGB) to avoid a double fade of tint and strength.
export function blendColorGrade(from:ColorGrade|null,to:ColorGrade|null,t:number):ColorGrade|null{
 if(t<=0)return from;if(t>=1)return to;
 const a=from??defaultColorGrade(),b=to??defaultColorGrade(),p=t*t*(3-2*t);
 const mix=(x:number,y:number)=>x+(y-x)*p;
 const effective=(g:ColorGrade)=>{const c=colorChannels(g.tint);return [c.x,c.y,c.z].map(x=>1+(x-1)*g.strength/100);};
 const ac=effective(a),bc=effective(b);
 const tint="#"+ac.map((x,i)=>Math.round(mix(x,bc[i])*255).toString(16).padStart(2,"0")).join("");
 return {brightness:mix(a.brightness,b.brightness),contrast:mix(a.contrast,b.contrast),saturation:mix(a.saturation,b.saturation),tint,strength:100,vignette:mix(a.vignette??0,b.vignette??0),transitionMs:colorTransitionMs(from,to),hue:mix(a.hue??0,b.hue??0),grain:mix(a.grain??0,b.grain??0),gamma:mix(a.gamma??100,b.gamma??100),sepia:mix(a.sepia??0,b.sepia??0),posterize:mix(a.posterize??0,b.posterize??0)};
}
export type ZoneColorGrade=Omit<ColorGrade,"vignette"|"transitionMs">;
export function parseZoneColorGrade(raw:unknown):ZoneColorGrade|null{
 const g=parseColorGrade(raw);if(!g||g.vignette!==undefined||g.transitionMs!==undefined)return null;return g;
}
export const COLOR_GRADE_HELPER=`vec3 applyColorGrade(vec3 rgb,vec4 controls,vec3 tint,vec2 detail,vec3 extra,vec2 screen){
 vec3 c=mix(vec3(dot(rgb,vec3(0.299,0.587,0.114))),rgb,controls.z);
 if(abs(detail.x)>0.00001){
  vec3 axis=vec3(0.577350269);
  c=c*cos(detail.x)+cross(axis,c)*sin(detail.x)+axis*dot(axis,c)*(1.0-cos(detail.x));
 }
 c=(c-vec3(0.5))*controls.y+vec3(0.5);
 c=c*controls.x*mix(vec3(1.0),tint,controls.w);
 // Apply bounded pointwise filters; no additional scene samples.
 c=clamp(c,0.0,1.0);
 if(abs(extra.x-1.0)>0.00001)c=pow(c,vec3(extra.x));
 if(extra.y>0.0){vec3 s=vec3(dot(c,vec3(0.393,0.769,0.189)),dot(c,vec3(0.349,0.686,0.168)),dot(c,vec3(0.272,0.534,0.131)));c=mix(c,clamp(s,0.0,1.0),extra.y);}
 if(extra.z>0.0)c=mix(c,floor(c*5.0+0.5)/5.0,extra.z);
 // Static screen-space grain, independent of clock and motion settings.
 if(detail.y>0.0)c+=(fract(sin(dot(mod(floor(screen),1024.0),vec2(12.9898,78.233)))*43758.5453)-0.5)*detail.y*0.25;
 return clamp(c,0.0,1.0);
}`;
export const COLOR_GRADE_SHADER=`vec3 finalColorGrade(vec3 rgb,vec2 screen){
 return applyColorGrade(rgb,colorControls,colorTint,colorDetail,colorExtra,screen);
}`;

// CPU reference for the three new pointwise filters, before static grain.
export function extraColorAt(rgb:readonly [number,number,number],g:ColorGrade):[number,number,number]{
 const extra=colorExtraUniform(g),clamp=(n:number)=>Math.max(0,Math.min(1,n));
 const c=rgb.map(n=>Math.pow(clamp(n),extra.x));
 const sepia=[.393*c[0]+.769*c[1]+.189*c[2],.349*c[0]+.686*c[1]+.168*c[2],.272*c[0]+.534*c[1]+.131*c[2]];
 return c.map((n,i)=>{const s=n+(clamp(sepia[i])-n)*extra.y;return clamp(s+(Math.floor(s*5+.5)/5-s)*extra.z);}) as [number,number,number];
}
