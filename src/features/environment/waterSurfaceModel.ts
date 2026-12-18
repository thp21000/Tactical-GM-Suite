// Stateless procedural water surface, no scene sampling or height texture.
// Integer wave frequencies and a repeating lattice give a continuous
// spatial period. Wrap displacement, not the clock, to avoid time resets.
export const WATER_PERIOD=16;
const TAU=2*Math.PI;
const mod=(n:number,d:number)=>((n%d)+d)%d;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
type Point={x:number;y:number};
export function waterAdvectedPoint(p:Point,time:number,speed:number,motion:Point,scale:number):Point|null{
 if(![p.x,p.y,time,speed,motion.x,motion.y,scale].every(Number.isFinite)||scale<=0)return null;
 const travel=time*speed*.5/Math.max(.25,scale);
 if(!Number.isFinite(travel))return null;
 return {x:mod(p.x-mod(travel*motion.x,WATER_PERIOD),WATER_PERIOD),y:mod(p.y-mod(travel*motion.y,WATER_PERIOD),WATER_PERIOD)};
}
const waves=[
 {x:3,y:11,weight:.46,warp:.7,wx:2,wy:3},
 {x:7,y:-5,weight:.34,warp:.85,wx:3,wy:-2},
 {x:13,y:17,weight:.20,warp:.6,wx:5,wy:1}
] as const;
const selected=(high:boolean):readonly (typeof waves)[number][]=>high?waves:waves.slice(0,2);
function periodicNoise(p:Point){
 const x=p.x*2,y=p.y*2,ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
 const hash=(a:number,b:number)=>mod(Math.sin(mod(a,32)*12.9898+mod(b,32)*78.233)*43758.5453,1);
 const sx=u*u*(3-2*u),sy=v*v*(3-2*v);
 const a=hash(ix,iy)*(1-sx)+hash(ix+1,iy)*sx,b=hash(ix,iy+1)*(1-sx)+hash(ix+1,iy+1)*sx;
 return a*(1-sy)+b*sy;
}
export function waterSurfaceSample(p:Point,waveAmount:number,foamAmount:number,energy:number,high:boolean){
 if(![p.x,p.y,waveAmount,foamAmount,energy].every(Number.isFinite))return null;
 p={x:mod(p.x,WATER_PERIOD),y:mod(p.y,WATER_PERIOD)};
 const k=TAU/WATER_PERIOD,w=clamp(waveAmount),foam=clamp(foamAmount),e=clamp(energy);
 let height=0,dx=0,dy=0,total=0;
 const values:number[]=[];
 for(const a of selected(high)){
  const warp=k*(a.wx*p.x+a.wy*p.y),phase=k*(a.x*p.x+a.y*p.y)+a.warp*Math.sin(warp);
  const s=Math.sin(phase),c=Math.cos(phase)*a.weight*k;
  values.push(s);height+=s*a.weight;total+=a.weight;
  dx+=c*(a.x+a.warp*Math.cos(warp)*a.wx);dy+=c*(a.y+a.warp*Math.cos(warp)*a.wy);
 }
 height/=total;dx/=total;dy/=total;
 const nx=-dx*w*.16,ny=-dy*w*.16,normal=Math.hypot(nx,ny,1),light=Math.hypot(-.3,.4,1);
 const spec=Math.pow(Math.max(0,(nx*(-.3)+ny*.4+1)/(normal*light)),18)*w;
 const caustic=Math.pow(Math.max(0,1-Math.abs(values[0]-values[1])*1.8),6)*w;
 const n=periodicNoise(p),shade=clamp(.20+.48*n+.21*height*w+.14*caustic);
 const crest=smooth(.68,.94,.5+.36*height*w+.16*n)*foam*(.35+.65*e);
 return {shade,foam:crest,reflection:clamp(spec),noise:n};
}
const literal=(n:number)=>n.toFixed(7);
// Water uses a fixed synthetic highlight direction, not actual scene lights.
// Wave gradients are analytic; there are no extra height/scene texture taps.
export function waterSurfaceShader(high:boolean){
 const waveList=selected(high);
 const total=waveList.reduce<number>((sum,a)=>sum+a.weight,0);
 const terms=waveList.map((a,i)=>`float warp${i}=k*dot(p,vec2(${literal(a.wx)},${literal(a.wy)}));
 float phase${i}=k*dot(p,vec2(${literal(a.x)},${literal(a.y)}))+${literal(a.warp)}*sin(warp${i});
 float wave${i}=sin(phase${i});
 height+=wave${i}*${literal(a.weight)};
 slope+=cos(phase${i})*${literal(a.weight)}*k*(vec2(${literal(a.x)},${literal(a.y)})+${literal(a.warp)}*cos(warp${i})*vec2(${literal(a.wx)},${literal(a.wy)}));`).join("\n");
 return `float waterNoise(vec2 p){
 vec2 cell=p*2.0,i=floor(cell),v=fract(cell);v=v*v*(3.0-2.0*v);
 return mix(mix(hashFx(mod(i,32.0)),hashFx(mod(i+vec2(1.0,0.0),32.0)),v.x),mix(hashFx(mod(i+vec2(0.0,1.0),32.0)),hashFx(mod(i+vec2(1.0,1.0),32.0)),v.x),v.y);
}
vec4 waterSurface(vec2 p,float waves,float foamAmount,float energy){
 p=mod(p,16.0);
 const float k=0.3926990817;
 float height=0.0;vec2 slope=vec2(0.0);
 ${terms}
 height/=${literal(total)};slope/=${literal(total)};
 vec3 normal=normalize(vec3(-slope*waves*0.16,1.0));
 float spec=pow(max(0.0,dot(normal,normalize(vec3(-0.3,0.4,1.0)))),18.0)*waves;
 float caustic=pow(max(0.0,1.0-abs(wave0-wave1)*1.8),6.0)*waves;
 float n=waterNoise(p);
 float shade=clamp(0.20+0.48*n+0.21*height*waves+0.14*caustic,0.0,1.0);
 float crest=smoothstep(0.68,0.94,0.5+0.36*height*waves+0.16*n)*foamAmount*(0.35+0.65*clamp(energy,0.0,1.0));
 return vec4(shade,crest,clamp(spec,0.0,1.0),n);
}`;
}
