// Analytic source-bound particles and volumetric-style motifs, in a local
// emitter frame (x = across, y = forward). No scene sampling or fog writes.
// Geometry: 0 point/cone, 1 line along y, 2 disk, 3 aperture along x.
const lightFxHelpers=(particleLimit:number,smokeLimit:number)=>`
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
// Coherent gusts sampled at the birth time, plus local eddies. Analytic
// advection starts at zero displacement so particles never spawn away from
// their emitter; a trail uses the same gust and its own earlier age.
vec2 fxAirDrift(vec2 origin,float age,float born,float seed,vec3 air,float mobility){
 float gust=0.72+0.28*sin(born*0.71+origin.x*1.7+origin.y*2.1);
 vec2 eddy=vec2(sin(born*0.43+origin.y*3.1+age*3.0),cos(born*0.51-origin.x*2.9+age*2.6));
 return mobility*(air.xy*age*age*0.48*gust+eddy*air.z*age*age*0.10*(0.6+0.4*seed));
}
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
vec4 fxParticles(vec2 p,float geometry,float extent,float halfAngle,float clock,float density,float size,float kind,float phase,vec3 tint,vec3 air,float collisionSlot,vec2 worldOrigin,vec2 worldAxis,float worldRadius){
 float count=ceil(density*${particleLimit}.0);
 vec3 emission=vec3(0.0);float opacity=0.0;
 for(int j=0;j<${particleLimit};j++){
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
  float born=(birthIndex-initial)/rate;
  float mobility=spark?0.25:ember?0.70:organic?0.65:1.0;
  vec2 center=fxTrajectory(start,heading,age,reach,drag,bend*(0.45+air.z),seed)+fxAirDrift(start,age,born,seed,air,mobility);
  float depth=clamp(0.18+0.68*b+0.12*sin(age*4.0+seed*6.2831853),0.0,1.0);
  float focus=1.0-smoothstep(0.48,1.0,depth);
  float width=(0.0016+0.013*size)*(0.55+1.15*a)*mix(1.25,0.65,depth);
  width*=thermal?mix(1.0,0.38,age):organic?1.35:0.76;
  float tail=spark?0.12+0.12*b:ember?0.035:0.0;
  float previousAge=max(0.0,age-tail);
  vec2 previous=fxTrajectory(start,heading,previousAge,reach,drag,bend*(0.45+air.z),seed)+fxAirDrift(start,previousAge,born,seed,air,mobility);
  float distanceToHead=length(p-center);
  if(distanceToHead>length(center-previous)+width*5.0)continue;
  if(collisionSlot>=0.0){
   float midAge=age*0.5;
   vec2 mid=fxTrajectory(start,heading,midAge,reach,drag,bend*(0.45+air.z),seed)+fxAirDrift(start,midAge,born,seed,air,mobility);
   if(fxTrajectoryBlocked(collisionSlot,start,mid,center,p,worldOrigin,worldAxis,worldRadius))continue;
  }
  float life=fxLife(age);
  // Procedural microtexture in each particle’s own frame: irregular
  // ash flakes, ember crust and softly lit organic grains, not uniform dots.
  vec2 grain=(p-center)/max(width,0.00001);
  float spin=seed*6.2831853+age*(a-0.5)*5.0;
  vec2 tex=vec2(grain.x*cos(spin)-grain.y*sin(spin),grain.x*sin(spin)+grain.y*cos(spin));
  float coarse=0.5,detail=0.5;
  if(distanceToHead<width*1.7){coarse=lightFxNoise(tex*2.9+vec2(seed*31.0,a*17.0));detail=lightFxNoise(tex*7.2+vec2(b*21.0,seed*43.0));}
  float edge=distanceToHead*(1.0+(coarse-0.5)*(dust?0.68:0.22));
  float core=(1.0-smoothstep(width*0.18,width,edge))*(0.74+0.26*detail);
  float halo=exp(-2.2*distanceToHead*distanceToHead/max(width*width*mix(14.0,5.0,focus),0.00000001));
  float trail=tail>0.0?1.0-smoothstep(width*0.12,width*0.85,fxSegmentDistance(p,previous,center)):0.0;
  float taper=clamp(1.0-length(p-center)/max(length(center-previous),0.00001),0.0,1.0);
  float flicker=0.65+0.35*lightFxNoise(vec2(age*9.0,seed*43.0));
  float blink=organic?0.10+0.90*pow(0.5+0.5*sin(age*12.0+seed*6.2831853),3.0):flicker;
  float facet=clamp(0.64+0.28*coarse+0.22*detail,0.0,1.0);
  vec3 color=thermal?fxCoolingColor(tint,age)*facet:mix(tint,vec3(1.0),0.12+0.30*core)*facet;
  float hot=thermal?1.0-smoothstep(0.20,1.0,age)*0.82:1.0;
  float brightness=life*blink*hot*mix(0.46,1.0,focus);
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
vec4 fxSmoke(vec2 p,float geometry,float extent,float halfAngle,float clock,float density,float size,float kind,float phase,vec3 tint,vec3 air,float collisionSlot,vec2 worldOrigin,vec2 worldAxis,float worldRadius){
 float depth=0.0,scatter=0.0;
 for(int j=0;j<${smokeLimit};j++){
  float i=float(j);
  if(i>=ceil(density*${smokeLimit}.0))break;
  float seed=lightFxHash(vec2(i+2.3,phase+6.9));
  float cycle=clock*(0.14+seed*0.16)+seed;
  float age=fract(cycle),birth=floor(cycle);
  float a=lightFxHash(vec2(i+birth*0.83,phase+9.0));
  float b=lightFxHash(vec2(i+birth*1.27,phase+1.0));
  vec2 origin=fxSpawn(geometry,extent,a,b);
  vec2 heading=fxHeading(geometry,halfAngle,seed,b);
  float born=(birth-seed)/(0.14+seed*0.16);
  vec2 center=fxTrajectory(origin,heading,age,0.32+0.40*b,0.18,0.19*(0.45+air.z),seed)+fxAirDrift(origin,age,born,seed,air,1.20);
  float width=(0.055+0.09*size)+(0.15+0.24*size)*age;
  vec2 v=(p-center)/max(width,0.00001);
  // Puffs stretch with the current instead of translating a flat texture.
  float wind=length(air.xy);
  vec2 windAxis=air.xy/max(wind,0.00001);
  v-=windAxis*dot(v,windAxis)*min(0.48,wind*age*0.52);
  float d=length(v);
  if(d>1.45)continue;
  if(collisionSlot>=0.0){
   float midAge=age*0.5;
   vec2 mid=fxTrajectory(origin,heading,midAge,0.32+0.40*b,0.18,0.19*(0.45+air.z),seed)+fxAirDrift(origin,midAge,born,seed,air,1.20);
   if(fxTrajectoryBlocked(collisionSlot,origin,mid,center,p,worldOrigin,worldAxis,worldRadius))continue;
  }
  vec2 uv=v*(2.5+age*1.5)+vec2(seed*19.0,age*2.7);
  float coarse=lightFxNoise(uv);
  vec2 curl=vec2(coarse-0.5,lightFxNoise(uv+vec2(7.7,3.8))-0.5);
  float detail=lightFxNoise(uv*2.1+curl*(0.6+air.z*1.4));
  float fine=lightFxNoise(uv*4.3+curl*2.7+vec2(2.4,8.1));
  float edge=d+(coarse-0.5)*0.46+(detail-0.5)*0.18+(fine-0.5)*0.075;
  float puff=exp(-2.9*edge*edge)*(0.48+0.52*detail)*fxLife(age);
  float optical=puff*(1.0-age*0.68)*(kind==12.0?0.42:0.80);
  // Source-facing rims pick up more light; the far side is denser.
  float rim=clamp(0.70-0.30*dot(v,heading),0.22,1.0);
  depth+=optical;scatter+=optical*(0.48+0.32*coarse+0.20*fine)*rim;
 }
 float alpha=1.0-exp(-depth);
 vec3 color=kind==2.0?mix(vec3(0.28,0.30,0.32),tint,0.24):kind==12.0?mix(vec3(0.72,0.78,0.82),tint,0.32):mix(vec3(0.35),tint,0.65);
 return vec4(color*(1.0-exp(-scatter*0.72)),alpha*(kind==2.0?0.88:kind==12.0?0.28:0.48));
}
// q is measured from the nearest point of the luminous geometry;
// p is measured from its center, so line/aperture details do not repeat
// identically along the entire emitter.
// Irregular, independently seeded ray bundles. Each filament originates
// at the emitter (or a sample along its line), broadens with distance and
// scatters into a soft surrounding shaft. Three neighboring lanes only.
float fxRayField(vec2 p,vec2 q,float geometry,float extent,float r,float clock,float density,float size,float phase){
 bool aperture=geometry>2.5;
 bool linear=geometry>0.5&&geometry<1.5||aperture;
 float across=aperture?p.x:p.y;
 float lanes=5.0+floor(density*11.0);
 float angle=atan(q.x,q.y+0.00001);
 float coord=linear?(across/max(extent,0.00001)*0.5+0.5)*lanes:((angle+3.14159265)/6.2831853)*lanes;
 float index=floor(coord);
 float result=0.0;
 for(int j=0;j<3;j++){
  float cell=index+float(j)-1.0;
  if(linear&&(cell<0.0||cell>=lanes))continue;
  float wrapped=mod(cell+lanes,lanes);
  float seed=lightFxHash(vec2(wrapped+0.3,phase+2.7));
  float offset=0.16+0.68*seed;
  float d=abs(coord-cell-offset);
  float width=(0.045+size*0.14)*(0.65+seed*0.75)+r*(0.06+size*0.09);
  float core=exp(-2.8*d*d/max(width*width,0.00001));
  float surround=exp(-2.0*d*d/max(width*width*8.0,0.00001));
  float structure=lightFxNoise(vec2(wrapped*2.3+phase*0.17,r*7.5-clock*0.25));
  float fine=lightFxNoise(vec2(wrapped*5.7+phase*0.37,r*19.0-clock*0.52));
  float variation=0.54+0.33*structure+0.13*fine;
  float strength=0.34+0.66*lightFxHash(vec2(wrapped+6.1,phase+9.4));
  result+=(core*0.74+surround*0.26)*strength*variation;
 }
 float opticalPath=r*(0.70+size*0.9);
 float transmission=exp(-opticalPath*1.65);
 float nearSource=smoothstep(0.0,0.035,r);
 return clamp(result*transmission*nearSource*(1.0-smoothstep(0.55,1.0,r))*density,0.0,1.0);
}
// Jagged, tapered arcs with a bright conducting channel, a diffuse corona
// and secondary forks that emerge from the primary branch. The envelope
// grows outward from the nearest emitting point; no isolated radial rings.
float fxElectric(vec2 q,float r,float clock,float density,float size,float phase){
 float angle=atan(q.x,q.y+0.00001);
 float lanes=3.0+floor(density*6.0);
 float lane=(angle+3.14159265)/6.2831853*lanes;
 float index=floor(lane);
 float result=0.0;
 float cycle=clock*1.35+0.32+fract(phase*0.17)*0.12;
 float event=floor(cycle),age=fract(cycle);
 for(int j=0;j<3;j++){
  float cell=index+float(j)-1.0,wrapped=mod(cell+lanes,lanes);
  float seed=lightFxHash(vec2(wrapped+0.71,phase+event*0.41));
  float reach=0.34+0.61*seed;
  float front=reach*smoothstep(0.0,0.22,age);
  if(r>front)continue;
  float n=lightFxNoise(vec2(r*18.0,wrapped+phase+event*1.9))-0.5;
  float fine=lightFxNoise(vec2(r*41.0,seed*29.0+event*1.1))-0.5;
  float center=cell+0.5+(n*0.45+fine*0.15)*smoothstep(0.0,0.13,r);
  float width=(0.012+size*0.035)*(1.0-r*0.55);
  float d=abs(lane-center);
  float core=exp(-2.8*d*d/max(width*width,0.000001));
  float corona=exp(-1.6*d*d/max(width*width*14.0,0.000001));
  float branchStart=0.20+0.28*seed,branchAge=max(0.0,r-branchStart);
  float fork=center+(seed>0.5?1.0:-1.0)*branchAge*(0.6+seed*0.9);
  float bd=abs(lane-fork);
  float branch=exp(-4.2*bd*bd/max(width*width,0.000001))*smoothstep(0.0,0.08,branchAge)*(1.0-smoothstep(branchStart+0.10,branchStart+0.32,r));
  float envelope=smoothstep(0.0,0.12,age)*(1.0-smoothstep(0.48,1.0,age))*(1.0-smoothstep(front*0.75,front,r));
  result=max(result,(core*0.86+corona*0.22+branch*0.48)*envelope);
 }
 return clamp(result,0.0,1.0);
}
`;

// Specialize the dispatcher for the actual FX kind rather than compiling all
// eight paths into every invocation. Limit total expensive analytic loops.
const FX_GROUPS=[[0,1,4,7,10,11,13,14],[2,9,12,19],[3],[5,8],[6],[15],[16,17],[18]];
const FX_BODIES=[
`
  return fxParticles(p,geometry,extent,halfAngle,clock,density,size,kind,phase,tint,air,collisionSlot,worldOrigin,worldAxis,worldRadius)*fade;
}
`,
`  return fxSmoke(p,geometry,extent,halfAngle,clock,density,size,kind,phase,tint,air,collisionSlot,worldOrigin,worldAxis,worldRadius)*fade;
}
`,
`  // A light modulation suggesting heat shimmer (not screen refraction).
  float n=lightFxNoise(p*6.0+vec2(phase*0.03,r*5.0-clock));
  float fine=lightFxNoise(p*13.0+vec2(n*2.4,r*8.0-clock*1.7));
  float ripple=smoothstep(0.36,0.88,0.65*n+0.35*fine);
  glow=ripple*density*(1.0-smoothstep(0.10,0.85,r))*0.36; float value=clamp(glow*fade,0.0,1.0);
 return vec4(mix(tint,vec3(1.0),0.25*value)*value,0.0);
}
`,
`  glow=fxRayField(p,q,geometry,extent,r,clock,density,size,phase);
  if(kind==8.0)glow=pow(max(0.0,glow),0.72)*0.82; float value=clamp(glow*fade,0.0,1.0);
 return vec4(mix(tint,vec3(1.0),0.25*value)*value,0.0);
}
`,
`  // Small glyph-like strokes on rings that expand from the emitter.
  float a=atan(q.x,q.y+0.00001);
  vec2 uv=vec2(a*1.909859+phase*0.02,r*4.0-clock*0.35);
  vec2 k=fract(uv)-vec2(0.5);
  float seed=lightFxHash(floor(uv)+vec2(phase*0.03,4.7));
  float stem=abs(k.x+0.08*sin(seed*6.2831853));
  float fork=min(abs(k.x+k.y*(seed>0.5?0.8:-0.8)),abs(k.y+0.14));
  float glyph=1.0-smoothstep(0.025,0.065+size*0.04,min(stem,fork));
  float halo=1.0-smoothstep(0.07,0.20,min(stem,fork));
  float life=sin(clamp(r,0.0,1.0)*3.14159265);
  glow=(glyph*0.8+halo*0.2)*(1.0-smoothstep(0.17,0.32,length(k)))*life*density; float value=clamp(glow*fade,0.0,1.0);
 return vec4(mix(tint,vec3(1.0),0.25*value)*value,0.0);
}
`,
`  glow=fxElectric(q,r,clock,density,size,phase)*density;
  float v=clamp(glow*fade,0.0,1.0);
  return vec4(mix(tint,vec3(0.94,0.98,1.0),smoothstep(0.15,0.75,v))*v,0.0);
}
`,
`  float scan=1.0-smoothstep(0.018,0.045+size*0.045,abs(fract(r*5.0-clock*0.35)-0.5));
  float variation=lightFxNoise(vec2(p.x*9.0+p.y*5.0,phase+floor(clock*1.5)));
  glow=scan*(0.45+0.55*variation)*density*(1.0-smoothstep(0.45,1.0,r)); float value=clamp(glow*fade,0.0,1.0);
 return vec4(mix(tint,vec3(1.0),0.25*value)*value,0.0);
}
`,
`  float ring=1.0-smoothstep(0.018,0.045+size*0.06,abs(fract(r*3.0-clock*0.24)-0.5));
  glow=ring*density*(1.0-smoothstep(0.4,1.0,r)); float value=clamp(glow*fade,0.0,1.0);
 return vec4(mix(tint,vec3(1.0),0.25*value)*value,0.0);
}
`
];
const FX_HEADER=`vec4 lightFxPattern(vec2 p,vec2 q,float geometry,float extent,float cutoff,float t,float kind,float density,float size,float flow,float phase,vec3 tint,vec3 air,float collisionSlot,vec2 worldOrigin,vec2 worldAxis,float worldRadius){
 float r=length(q);
 if(r>=1.0||density<=0.0)return vec4(0.0);
 float clock=t*abs(flow);
 float fade=1.0-smoothstep(0.72,1.0,r);
 float halfAngle=cutoff<=-1.5?3.14159265:acos(clamp(cutoff,-1.0,1.0));
 float glow=0.0;
`;
export function lightFxKernelName(kinds:readonly number[],kind:number){
 return new Set(kinds).size===1?"lightFxPattern":"lightFxPattern"+kind;
}
export function lightFxShaderForKinds(kinds:readonly number[]){
 if(!kinds.length)return "";
 const particles=kinds.filter(k=>FX_GROUPS[0].includes(k)).length,smoke=kinds.filter(k=>FX_GROUPS[1].includes(k)).length;
 const particleLimit=kinds.length===1?24:Math.max(2,Math.min(12,Math.floor(24/Math.max(1,particles))));
 const smokeLimit=kinds.length===1?6:Math.max(1,Math.min(4,Math.floor(6/Math.max(1,smoke))));
 return lightFxHelpers(particleLimit,smokeLimit)+[...new Set(kinds)].map(kind=>{
  const group=FX_GROUPS.findIndex(g=>g.includes(kind));
  if(group<0)throw Error("Unknown light effect");
  return FX_HEADER.replace("lightFxPattern",lightFxKernelName(kinds,kind))+FX_BODIES[group];
 }).join("\n");
}
