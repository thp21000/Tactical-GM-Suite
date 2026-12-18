// Normalized offsets relative to feature center and radius. Translation
// and uniform resizing need no duplicated world geometry.
export const MAX_FLUID_POLYGON_POINTS=12;
type Point={x:number;y:number};
const rounded=(n:number)=>Math.round(n*100000)/100000;
const points=(p:readonly number[])=>Array.from({length:p.length/2},(_,i)=>({x:p[i*2],y:p[i*2+1]}));
const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function intersects(a:Point,b:Point,c:Point,d:Point){
 const on=(p:Point,q:Point,r:Point)=>Math.abs(cross(p,q,r))<1e-10&&r.x>=Math.min(p.x,q.x)-1e-10&&r.x<=Math.max(p.x,q.x)+1e-10&&r.y>=Math.min(p.y,q.y)-1e-10&&r.y<=Math.max(p.y,q.y)+1e-10;
 const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
 return x*y<0&&z*w<0||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
export function parseFluidPolygon(raw:unknown,r:number):number[]|null{
 if(!Array.isArray(raw)||raw.length<6||raw.length>MAX_FLUID_POLYGON_POINTS*2||raw.length%2||!raw.every(v=>typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=1.00002))return null;
 const p=raw.map(rounded),v=points(p);let area=0;
 for(let i=0;i<v.length;i++){
  const a=v[i],b=v[(i+1)%v.length];
  if(Math.hypot(a.x,a.y)>1.00002||Math.hypot(b.x-a.x,b.y-a.y)*r<.2)return null;
  area+=a.x*b.y-b.x*a.y;
  for(let j=i+1;j<v.length;j++){
   if(j===i+1||i===0&&j===v.length-1)continue;
   if(intersects(a,b,v[j],v[(j+1)%v.length]))return null;
  }
 }
 if(Math.abs(area)*r*r/2<2)return null;
 return p;
}
export function makeFluidPolygon(vertices:readonly Point[]){
 if(vertices.length<3||vertices.length>MAX_FLUID_POLYGON_POINTS||!vertices.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=1000000&&Math.abs(p.y)<=1000000))return null;
 const xs=vertices.map(p=>p.x),ys=vertices.map(p=>p.y);
 const x=Math.round((Math.min(...xs)+Math.max(...xs))*5)/10,y=Math.round((Math.min(...ys)+Math.max(...ys))*5)/10;
 const r=Math.ceil(Math.max(1,...vertices.map(p=>Math.hypot(p.x-x,p.y-y)))*10)/10;
 if(r>10000||Math.abs(x)+r>1000000||Math.abs(y)+r>1000000)return null;
 const polygon=parseFluidPolygon(vertices.flatMap(p=>[(p.x-x)/r,(p.y-y)/r]),r);
 return polygon?{x,y,r,polygon}:null;
}
export function fluidPolygonOffsets(p:readonly number[],r:number){return points(p).map(v=>({x:v.x*r,y:v.y*r}));}
export function rotateFluidPolygon(p:readonly number[],degrees:number){
 const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return points(p).flatMap(v=>[rounded(v.x*c-v.y*s),rounded(v.x*s+v.y*c)]);
}
export function fluidPolygonDistance(p:readonly number[],x:number,y:number,r:number){
 const v=fluidPolygonOffsets(p,r);let distance=Infinity,inside=false;
 for(let i=0,j=v.length-1;i<v.length;j=i++){
  const a=v[j],b=v[i],dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/Math.max(1e-12,dx*dx+dy*dy)));
  distance=Math.min(distance,Math.hypot(x-a.x-t*dx,y-a.y-t*dy));
  if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside?-distance:distance;
}

// Equal-area radius and directional projected extents, evaluated from
// authored normalized vertices. No additional stored geometry.
export function polygonAreaRadius(p:readonly number[],r:number){
 let twiceArea=0;
 for(let i=0;i<p.length;i+=2){
  const j=(i+2)%p.length;
  twiceArea+=p[i]*p[j+1]-p[j]*p[i+1];
 }
 return Math.sqrt(Math.abs(twiceArea)/(2*Math.PI))*r;
}
export function polygonFlowExtents(p:readonly number[],r:number,dir:Point){
 const equivalent=polygonAreaRadius(p,r),floor=.15*equivalent;
 let alongRadius=floor,acrossRadius=floor,downstream=0;
 for(const v of fluidPolygonOffsets(p,r)){
  const a=v.x*dir.x+v.y*dir.y,b=-v.x*dir.y+v.y*dir.x;
  alongRadius=Math.max(alongRadius,Math.abs(a));
  acrossRadius=Math.max(acrossRadius,Math.abs(b));
  downstream=Math.max(downstream,a);
 }
 return {equivalent,alongRadius,acrossRadius,downstream};
}
