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
// Each analytic particle has an independent birth, lifetime, velocity,
// drag, curvature, size and color. The previous position defines a real
// trailing segment, not a stretched ellipse centered on the current point.
vec2 fxTrajectory(vec2 birth,vec2 heading,float age,float reach,float drag,float bend,float seed){
 vec2 side=vec2(heading.y,-heading.x);
 float travel=reach*age*(1.0+drag*(1.0-age));
 float curl=bend*age*age*(sin(age*6.2831853+seed*6.2831853)-sin(seed*6.2831853)*0.45);
 return birth+heading*travel+side*curl;
}
float fxSegmentDistance(vec2 p,vec2 a,vec2 b){
 vec2 ab=b-a;float k=clamp(dot(p-a,ab)/max(dot(ab,ab),0.00000001),0.0,1.0);
 return length(p-a-ab*k);
}
vec3 fxOver(vec3 a,vec3 b){return vec3(1.0)-(vec3(1.0)-a)*(vec3(1.0)-clamp(b,0.0,1.0));}
vec3 fxCoolingColor(vec3 tint,float age){
 vec3 hot=mix(tint,vec3(1.0,0.96,0.84),0.83);
 vec3 cool=tint*vec3(0.72,0.38,0.19);
 return mix(mix(hot,tint,smoothstep(0.03,0.45,age)),cool,smoothstep(0.42,1.0,age));
}
vec4 fxParticles(vec2 p,float geometry,float extent,float halfAngle,float clock,float density,float size,float kind,float phase,vec3 tint){
 float count=ceil(density*24.0);
 vec3 emission=vec3(0.0);float opacity=0.0;
 for(int j=0;j<24;j++){
  float i=float(j);
  if(i>=count)break;
  float initial=lightFxHash(vec2(i+0.31,phase+2.17));
  float rate=0.24+0.62*lightFxHash(vec2(i+4.19,phase+7.13));
  if(kind==1.0)rate*=1.7;
  if(kind==10.0||kind==14.0)rate*=0.64;
  float cycle=clock*rate+initial;
  float age=fract(cycle);
  // New seeds only when a fully faded particle is reborn.
  float birthIndex=floor(cycle);
  float a=lightFxHash(vec2(i+birthIndex*0.73,phase+2.17));
  float b=lightFxHash(vec2(i+birthIndex*1.13,phase+7.13));
  float seed=lightFxHash(vec2(i+11.7+birthIndex*1.91,phase+3.89));
  vec2 start=fxSpawn(geometry,extent,a,b);
  vec2 heading=fxHeading(geometry,halfAngle,seed,b);
  bool spark=kind==1.0,ember=kind==0.0,thermal=spark||ember;
  bool organic=kind==10.0||kind==14.0;
  bool dust=kind==4.0||kind==11.0||kind==13.0;
  float reach=(0.24+0.68*b)*(spark?1.0:ember?0.76:organic?0.66:0.72);
  float drag=spark?0.90:ember?0.60:0.25;
  float bend=spark?0.025:ember?0.11:organic?0.24:0.16;
  vec2 center=fxTrajectory(start,heading,age,reach,drag,bend,seed);
  float width=(0.0016+0.013*size)*(0.55+1.15*a);
  width*=thermal?mix(1.0,0.38,age):organic?1.35:0.76;
  float tail=spark?0.12+0.12*b:ember?0.035:0.0;
  vec2 previous=fxTrajectory(start,heading,max(0.0,age-tail),reach,drag,bend,seed);
  float distanceToHead=length(p-center);
  if(distanceToHead>length(center-previous)+width*5.0)continue;
  float life=fxLife(age);
  float core=1.0-smoothstep(width*0.18,width,distanceToHead);
  float halo=exp(-2.2*distanceToHead*distanceToHead/max(width*width*8.0,0.00000001));
  float trail=tail>0.0?1.0-smoothstep(width*0.12,width*0.85,fxSegmentDistance(p,previous,center)):0.0;
  float taper=clamp(1.0-length(p-center)/max(length(center-previous),0.00001),0.0,1.0);
  float flicker=0.65+0.35*lightFxNoise(vec2(age*9.0,seed*43.0));
  float blink=organic?0.10+0.90*pow(0.5+0.5*sin(age*12.0+seed*6.2831853),3.0):flicker;
  vec3 color=thermal?fxCoolingColor(tint,age):mix(tint,vec3(1.0),0.12+0.30*core);
  float hot=thermal?1.0-smoothstep(0.20,1.0,age)*0.82:1.0;
  float brightness=life*blink*hot;
  float intensity=clamp(core*0.92+halo*0.22+trail*taper*(spark?0.78:0.35),0.0,1.0)*brightness;
  if(dust){
   // Non-incandescent dust is a small illuminated mote; ash also
   // absorbs a little light instead of shining like an ember.
   intensity*=kind==4.0?0.24:0.52;
   if(kind==4.0)opacity=1.0-(1.0-opacity)*(1.0-core*life*0.24);
  }
  emission=fxOver(emission,color*intensity);
 }
 return vec4(emission,opacity);
}
// Small overlapping expanding puffs, with turbulence and an optical
// depth approximation. No scene sampling or displaced fog pixels.
vec4 fxSmoke(vec2 p,float geometry,float extent,float halfAngle,float clock,float density,float size,float kind,float phase,vec3 tint){
 float depth=0.0,scatter=0.0;
 for(int j=0;j<6;j++){
  float i=float(j);
  if(i>=ceil(density*6.0))break;
  float seed=lightFxHash(vec2(i+2.3,phase+6.9));
  float cycle=clock*(0.14+seed*0.16)+seed;
  float age=fract(cycle),birth=floor(cycle);
  float a=lightFxHash(vec2(i+birth*0.83,phase+9.0));
  float b=lightFxHash(vec2(i+birth*1.27,phase+1.0));
  vec2 origin=fxSpawn(geometry,extent,a,b);
  vec2 heading=fxHeading(geometry,halfAngle,seed,b);
  vec2 center=fxTrajectory(origin,heading,age,0.32+0.40*b,0.18,0.19,seed);
  float width=(0.055+0.09*size)+(0.15+0.24*size)*age;
  vec2 v=(p-center)/max(width,0.00001);
  float d=length(v);
  if(d>1.45)continue;
  vec2 uv=v*(2.5+age*1.5)+vec2(seed*19.0,age*2.7);
  float coarse=lightFxNoise(uv);
  vec2 curl=vec2(coarse-0.5,lightFxNoise(uv+vec2(7.7,3.8))-0.5);
  float detail=lightFxNoise(uv*2.1+curl*1.3);
  float edge=d+(coarse-0.5)*0.46+(detail-0.5)*0.18;
  float puff=exp(-2.9*edge*edge)*(0.48+0.52*detail)*fxLife(age);
  float optical=puff*(1.0-age*0.68)*(kind==12.0?0.42:0.80);
  depth+=optical;scatter+=optical*(0.65+0.35*coarse);
 }
 float alpha=1.0-exp(-depth);
 vec3 color=kind==2.0?mix(vec3(0.28,0.30,0.32),tint,0.24):kind==12.0?mix(vec3(0.72,0.78,0.82),tint,0.32):mix(vec3(0.35),tint,0.65);
 return vec4(color*(1.0-exp(-scatter*0.72)),alpha*(kind==2.0?0.88:kind==12.0?0.28:0.48));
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
vec4 lightFxPattern(vec2 p,vec2 q,float geometry,float extent,float cutoff,float t,float kind,float density,float size,float flow,float phase,vec3 tint){
 float r=length(q);
 if(r>=1.0||density<=0.0)return vec4(0.0);
 float clock=t*abs(flow);
 float fade=1.0-smoothstep(0.72,1.0,r);
 float halfAngle=cutoff<=-1.5?3.14159265:acos(clamp(cutoff,-1.0,1.0));
 float glow=0.0;
 if(kind==0.0||kind==1.0||kind==4.0||kind==7.0||kind==10.0||kind==11.0||kind==13.0||kind==14.0){
  return fxParticles(p,geometry,extent,halfAngle,clock,density,size,kind,phase,tint)*fade;
 }else if(kind==2.0||kind==9.0||kind==12.0||kind==19.0){
  return fxSmoke(p,geometry,extent,halfAngle,clock,density,size,kind,phase,tint)*fade;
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
 float value=clamp(glow*fade,0.0,1.0);
 return vec4(mix(tint,vec3(1.0),0.25*value)*value,0.0);
}
`;
