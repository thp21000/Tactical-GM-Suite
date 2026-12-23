// Bounded procedural motifs, in world coordinates relative to the source.
// They use the existing light/wall/zone field, never sample the map or fog.
export const LIGHT_FX_SHADER=`
float lightFxHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float lightFxNoise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.0-2.0*u);
 return mix(mix(lightFxHash(i),lightFxHash(i+vec2(1.0,0.0)),u.x),mix(lightFxHash(i+vec2(0.0,1.0)),lightFxHash(i+vec2(1.0)),u.x),u.y);
}
float lightFxPattern(vec2 p,float t,float family,float density,float size,float flow,float phase){
 float r=length(p); if(r>=1.0||density<=0.0)return 0.0;
 float fade=1.0-smoothstep(0.72,1.0,r);
 float cellCount=8.0+12.0*density;
 vec2 q=p*cellCount+vec2(phase*0.21,t*flow);
 vec2 id=floor(q);float seed=lightFxHash(id);
 vec2 v=fract(q)-vec2(0.2+0.6*seed,0.2+0.6*lightFxHash(id+vec2(17.0,8.0)));
 float live=step(1.0-density*0.8,seed);
 float grain=(1.0-smoothstep(0.045+size*0.10,0.10+size*0.18,length(v)))*live;
 float glow=0.0;
 if(family<0.5){glow=grain*(0.5+0.5*sin(t+seed*6.28));}
 else if(family<1.5){glow=(1.0-smoothstep(0.025,0.07+size*0.08,abs(v.x+v.y*0.25)))*(1.0-smoothstep(0.07,0.2+size*0.27,abs(v.y)))*live;}
 else if(family<2.5){vec2 cloud=p*(3.5+5.0*(1.0-size))+vec2(phase,t*flow*0.25);glow=smoothstep(0.38,0.83,0.65*lightFxNoise(cloud)+0.35*lightFxNoise(cloud*2.7))*density*0.7;}
 else if(family<3.5){float n=lightFxNoise(p*6.0+vec2(phase,t*flow));glow=(1.0-smoothstep(0.05,0.20+size*0.15,abs(sin(p.x*13.0+n*4.0+t*0.7))))*density*0.55;}
 else if(family<4.5){float a=atan(p.y,p.x+0.00001);float rays=pow(0.5+0.5*sin(a*(4.0+floor(density*8.0))+phase+t*flow*0.2),5.0+5.0*(1.0-size));glow=rays*smoothstep(0.05,0.22,r)*(0.55+0.45*sin(r*7.0-t*flow));}
 else if(family<5.5){vec2 orbit=vec2(atan(p.y,p.x+0.00001)/6.28318*12.0+t*flow*0.15,r*9.0);vec2 k=fract(orbit)-vec2(0.5);glow=(1.0-smoothstep(0.04,0.10+size*0.05,min(abs(k.x),abs(k.x+k.y*0.7))))*(1.0-smoothstep(0.17,0.38,length(k)))*smoothstep(0.25,0.45,r)*density;}
 else if(family<6.5){vec2 drift=vec2(sin(t*flow+seed*6.28),cos(t*flow*0.8+seed*6.28))*0.15;glow=(1.0-smoothstep(0.06,0.15+size*0.20,length(v+drift)))*live*(0.2+0.8*pow(0.5+0.5*sin(t*flow+seed*6.28),2.0));}
 else if(family<7.5){float n=lightFxNoise(vec2(p.y*8.0,phase+floor(t*flow*1.6)));glow=(1.0-smoothstep(0.015,0.045+size*0.045,abs(p.x-(n-0.5)*0.65)))*density*(0.4+0.6*lightFxNoise(vec2(t*flow,phase)));}
 else if(family<8.5){float scan=1.0-smoothstep(0.025,0.075+size*0.07,abs(fract(p.y*8.0-t*flow*0.2)-0.5));glow=scan*(0.25+0.75*lightFxNoise(vec2(floor(p.y*8.0),phase+floor(t*0.6))))*density;}
 else {float ring=1.0-smoothstep(0.025,0.08+size*0.08,abs(fract(r*4.0-t*flow*0.3)-0.5));glow=ring*density;}
 return clamp(glow*fade,0.0,1.0);
}
`;
