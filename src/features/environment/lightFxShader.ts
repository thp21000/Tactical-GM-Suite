// Analytic source-bound particles and volumetric-style motifs, in a local
// emitter frame (x = across, y = forward). No scene sampling or fog writes.
// Geometry: 0 point/cone, 1 line along y, 2 disk, 3 aperture along x.
export const LIGHT_FX_SHADER=`
float lightFxHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float lightFxNoise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.0-2.0*u);
 return mix(mix(lightFxHash(i),lightFxHash(i+vec2(1.0,0.0)),u.x),mix(lightFxHash(i+vec2(0.0,1.0)),lightFxHash(i+vec2(1.0)),u.x),u.y);
}
vec2 fxFrame(vec2 p,vec2 axis){return vec2(dot(p,vec2(-axis.y,axis.x)),dot(p,axis));}
float fxLife(float age){return smoothstep(0.0,0.09,age)*(1.0-smoothstep(0.55,1.0,age));}
vec2 fxSpawn(float geometry,float extent,float a,float b){
 if(geometry<0.5)return vec2(0.0);
 if(geometry<1.5)return vec2(0.0,(a*2.0-1.0)*extent);
 if(geometry<2.5)return vec2(sin(a*6.2831853),cos(a*6.2831853))*sqrt(b)*extent;
 return vec2((a*2.0-1.0)*extent,0.0);
}
vec2 fxHeading(float geometry,float halfAngle,float a,float b){
 float angle=(a*2.0-1.0)*halfAngle;
 if(geometry>0.5&&geometry<1.5)angle=(b<0.5?-1.5707963:1.5707963)+(a*2.0-1.0)*0.45;
 if(geometry>1.5&&geometry<2.5)angle=(a*2.0-1.0)*3.14159265;
 if(geometry>2.5)angle=(a*2.0-1.0)*1.25;
 return vec2(sin(angle),cos(angle));
}
// Bounded, independently seeded trajectories. No translated cell lattice.
// An analytic lifecycle avoids CPU particle state and shared updates.
float fxParticles(vec2 p,float geometry,float extent,float halfAngle,float clock,float density,float size,float kind,float phase){
 float count=ceil(density*12.0),result=0.0;
 for(int j=0;j<12;j++){
  float i=float(j);
  if(i>=count)break;
  float a=lightFxHash(vec2(i+0.31,phase+2.17)),b=lightFxHash(vec2(i+4.19,phase+7.13));
  float seed=lightFxHash(vec2(i+11.7,phase+3.89));
  float age=fract(clock*(0.30+0.52*b)+seed);
  vec2 start=fxSpawn(geometry,extent,a,b);
  vec2 heading=fxHeading(geometry,halfAngle,seed,b);
  vec2 side=vec2(heading.y,-heading.x);
  float sparks=kind==1.0?1.0:0.0;
  float organic=(kind==10.0||kind==14.0)?1.0:0.0;
  float dust=(kind==4.0||kind==11.0||kind==13.0)?1.0:0.0;
  float travel=pow(age,0.85-0.30*sparks)*(0.44+0.49*b);
  float wobble=sin(age*8.0+seed*6.2831853)*age*(0.09+0.13*organic);
  // All particles begin at their source. Dust and ash meander; sparks
  // travel more directly, with an elongated trailing core.
  vec2 center=start+heading*travel+side*wobble*(1.0-sparks*0.8);
  vec2 d=p-center;
  float width=(0.007+0.027*size)*(0.65+0.65*a)*(1.0-0.42*age);
  if(kind==14.0)width*=1.35;
  float trail=1.0+sparks*3.4+(kind==0.0?0.65:0.0);
  float dist=length(vec2(dot(d,side),dot(d,heading)/trail));
  float core=1.0-smoothstep(width*0.22,width,dist);
  float halo=1.0-smoothstep(width*0.35,width*3.1,dist);
  float flicker=0.7+0.3*sin(age*12.0+seed*7.0);
  float glint=organic>0.5?pow(0.5+0.5*sin(age*8.0+seed*6.28),2.0):flicker;
  float value=(core*(1.0-dust*0.38)+halo*(0.30-dust*0.16))*fxLife(age)*glint;
  result=max(result,value);
 }
 return result;
}
// q is measured from the nearest point of the luminous geometry;
// p is measured from its center, so line/aperture details do not repeat
// identically along the entire emitter.
float fxRayField(vec2 p,vec2 q,float geometry,float extent,float r,float clock,float density,float size,float phase){
 float a=atan(q.x,q.y+0.00001);
 float lanes=3.0+floor(density*9.0);
 float across=geometry>2.5?p.x:geometry>0.5&&geometry<1.5?p.y:0.0;
 float angle=geometry>0.5&&geometry<1.5||geometry>2.5?across/max(extent,0.07)*3.14159265:a;
 float v=angle*lanes+phase*0.07+0.15*sin(clock*0.6+r*2.0);
 float filament=pow(max(0.0,0.5+0.5*cos(v)),7.0+12.0*(1.0-size));
 float envelope=(1.0-smoothstep(0.22,1.0,r))*smoothstep(0.0,0.04,r);
 float streak=0.62+0.38*sin(r*12.0-clock*2.4+sin(v)*0.6);
 return filament*envelope*streak;
}
float lightFxPattern(vec2 p,vec2 q,float geometry,float extent,float cutoff,float t,float kind,float density,float size,float flow,float phase){
 float r=length(q);
 if(r>=1.0||density<=0.0)return 0.0;
 float clock=t*abs(flow);
 float fade=1.0-smoothstep(0.72,1.0,r);
 float halfAngle=cutoff<=-1.5?3.14159265:acos(clamp(cutoff,-1.0,1.0));
 float glow=0.0;
 if(kind==0.0||kind==1.0||kind==4.0||kind==7.0||kind==10.0||kind==11.0||kind==13.0||kind==14.0){
  glow=fxParticles(p,geometry,extent,halfAngle,clock,density,size,kind,phase);
 }else if(kind==2.0||kind==9.0||kind==12.0||kind==19.0){
  // Expanding turbulent wisps, strongest near the source, without a
  // screen-aligned tiled overlay. Broad low-frequency density + fine detail.
  float a=atan(q.x,q.y+0.00001);
  vec2 adv=vec2(p.x*3.2+sin(a)*r*1.4,p.y*3.2+sin(a+r*2.0)*r*0.6);
  float travel=r*5.0-clock*0.65;
  float curl=lightFxNoise(adv+vec2(phase*0.07,travel));
  float cloud=0.7*curl+0.3*lightFxNoise(adv*2.4+vec2(travel,phase*0.03));
  float plume=smoothstep(0.35,0.79,cloud);
  glow=plume*density*(0.52+size*0.40)*(1.0-smoothstep(0.2,1.0,r));
  if(kind==19.0)glow*=0.45+0.55*pow(0.5+0.5*cos(a*3.0+r*9.0-clock),3.0);
 }else if(kind==3.0){
  // A light modulation suggesting heat shimmer (not screen refraction).
  float n=lightFxNoise(p*6.0+vec2(phase*0.03,r*5.0-clock));
  float ripple=pow(0.5+0.5*sin(r*24.0-clock*3.0+n*4.0),7.0);
  glow=ripple*density*(1.0-smoothstep(0.10,0.85,r))*0.36;
 }else if(kind==5.0||kind==8.0){
  glow=fxRayField(p,q,geometry,extent,r,clock,density,size,phase);
  if(kind==8.0)glow=pow(max(0.0,glow),0.72)*0.82;
 }else if(kind==6.0){
  // Small glyph-like strokes on rings that expand from the emitter.
  float a=atan(q.x,q.y+0.00001);
  vec2 uv=vec2(a*1.909859+phase*0.02,r*4.0-clock*0.35);
  vec2 k=fract(uv)-vec2(0.5);
  float glyph=1.0-smoothstep(0.035,0.09+size*0.05,min(abs(k.x),abs(k.x+k.y*0.8)));
  glow=glyph*(1.0-smoothstep(0.17,0.32,length(k)))*smoothstep(0.08,0.25,r)*density;
 }else if(kind==15.0){
  float a=atan(q.x,q.y+0.00001);
  float jag=lightFxNoise(vec2(r*19.0,floor(clock*2.0)+phase*0.03));
  float branch=pow(0.5+0.5*cos(a*(2.0+floor(density*4.0))+jag*3.0+phase),20.0);
  glow=branch*(1.0-smoothstep(0.3,1.0,r))*(0.55+0.45*lightFxNoise(vec2(clock,phase)))*density;
 }else if(kind==16.0||kind==17.0){
  float scan=1.0-smoothstep(0.018,0.045+size*0.045,abs(fract(r*5.0-clock*0.35)-0.5));
  float variation=lightFxNoise(vec2(p.x*9.0+p.y*5.0,phase+floor(clock*1.5)));
  glow=scan*(0.45+0.55*variation)*density*(1.0-smoothstep(0.45,1.0,r));
 }else{
  float ring=1.0-smoothstep(0.018,0.045+size*0.06,abs(fract(r*3.0-clock*0.24)-0.5));
  glow=ring*density*(1.0-smoothstep(0.4,1.0,r));
 }
 return clamp(glow*fade,0.0,1.0);
}
`;
