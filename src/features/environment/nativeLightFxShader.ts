// Lightweight local emissive particles for native fog. Keep the existing
// light geometry/wall/zone mask; avoid the legacy nested trajectory loops,
// volumetric extinction and expensive multi-kernel shader.
export const NATIVE_LIGHT_FX_SHADER=`
float nativeFxHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 nativeFxFrame(vec2 p,vec2 axis){return vec2(dot(p,vec2(-axis.y,axis.x)),dot(p,axis));}
float nativeFxField(vec2 p,float kind,float clock,float density,float size,float seed,vec3 air){
 float d=clamp(density,0.0,1.0),s=clamp(size,0.0,1.0);
 float edge=1.0-smoothstep(0.72,1.0,length(p));
 if(d<=0.0||edge<=0.0)return 0.0;
 bool haze=kind==2.0||kind==3.0||kind==9.0||kind==12.0||kind==19.0;
 bool rays=kind==5.0||kind==8.0||kind==15.0||kind==16.0||kind==17.0||kind==18.0;
 float t=mod(clock,1000.0);
 vec2 drift=vec2(0.12*sin(t*0.8+seed),-t*0.25)+air.xy*t*0.14;
 vec2 q=(p+drift)*mix(haze?3.0:9.0,haze?7.0:26.0,d);
 vec2 cell=floor(q),uv=fract(q);
 float h=nativeFxHash(cell+vec2(seed,seed*0.31));
 vec2 center=vec2(0.18+0.64*h,0.18+0.64*nativeFxHash(cell+vec2(17.2,seed)));
 float live=step(h,d)*(0.35+0.65*sin(t*1.7+h*6.2831853+seed)*sin(t*1.7+h*6.2831853+seed));
 vec2 delta=uv-center;
 if(kind==1.0)delta.y*=0.42;
 float width=haze?mix(0.25,0.66,s):mix(0.045,0.19,s);
 float grain=1.0-smoothstep(width*0.23,width,length(delta));
 if(haze)grain*=0.32;
 if(rays){float ridge=1.0-smoothstep(0.04,0.25,abs(fract(q.x+0.18*sin(q.y*0.6+t))-0.5));grain=max(grain,ridge*0.22);}
 if(kind==6.0){float ring=1.0-smoothstep(0.025,0.09,abs(length(delta)-0.25));grain=max(grain,ring*0.65);}
 return clamp(grain*live*edge,0.0,1.0);
}
`;
