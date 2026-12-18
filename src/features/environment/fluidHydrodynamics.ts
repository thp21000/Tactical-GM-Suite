import {flowSegments,flowSpeedEnds,smoothFlowSpeed,type FlowPath} from "./fluidFlowModel.ts";
type Point={x:number;y:number};
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
// Visual flow-coordinate reference. No simulated depth, pressure, or scene
// pixels. Equal-distance candidates blend continuously instead of jumping to
// a different tangent. A bounded support limits influence of remote arms.
export function continuousFlowCoordinates(path:FlowPath,point:Point,unit:number){
 if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||!Number.isFinite(unit)||unit<=0)return null;
 const width=Math.max(1,unit*.5);
 const samples=flowSegments(path).flatMap((s,i)=>{
  if(s.length<=0)return [];
  const ux=(s.b.x-s.a.x)/s.length,uy=(s.b.y-s.a.y)/s.length,dx=point.x-s.a.x,dy=point.y-s.a.y;
  const raw=dx*ux+dy*uy,t=clamp(raw,0,s.length);
  return [{distance:Math.hypot(dx-ux*t,dy-uy*t),along:s.start+clamp(raw,-width,s.length+width),across:dy*ux-dx*uy,speed:smoothFlowSpeed(path,i,t/s.length)/100}];
 });
 if(!samples.length)return null;
 const best=Math.min(...samples.map(s=>s.distance));
 let total=0,along=0,across=0,speed=0;
 for(const s of samples){
  const w=1-smooth(0,width,s.distance-best);
  total+=w;along+=w*s.along;across+=w*s.across;speed+=w*s.speed;
 }
 return {along:along/total,across:across/total,speed:speed/total};
}
// Inverse texture mapping inspired by potential flow around a circular
// cylinder: longitudinal potential and transverse stream function.
// Bounded support and a softened factor avoid collapsing the texture at
// the obstacle edge. The authored mask is evaluated at the ORIGINAL pixel.
export function cylinderTextureOffset(along:number,across:number,radius:number,bend:number){
 if(![along,across,radius,bend].every(Number.isFinite)||radius<=0)return {along:0,across:0};
 const d2=along*along+across*across,d=Math.sqrt(d2);
 const factor=.6*clamp(bend,0,1)*(1-smooth(1.4,3.5,d))*smooth(.92,1,d)/Math.max(1,d2);
 return {along:radius*along*factor,across:-radius*across*factor};
}

export type TravelSegment={start:number;length:number;inverseStart:number;inverseMiddle:number;inverseEnd:number};
// Integrate a smoothed reciprocal speed. This gives a monotonic travel
// coordinate and avoids the growing shear of s - time * localSpeed.
// Units are scene pixels at nominal speed, not physical seconds.
export function segmentTravel(s:TravelSegment,fraction:number){
 const t=clamp(fraction,0,1),u=clamp(t*4,0,1),v=clamp((t-.75)*4,0,1);
 const a=u-u*u*u+.5*u*u*u*u,b=v*v*v-.5*v*v*v*v;
 return s.start+s.length*(t*s.inverseMiddle+.25*(s.inverseStart-s.inverseMiddle)*a+.25*(s.inverseEnd-s.inverseMiddle)*b
  +Math.min(0,fraction)*s.inverseStart+Math.max(0,fraction-1)*s.inverseEnd);
}
export function flowTravelSegments(path:FlowPath):TravelSegment[]{
 let start=0;
 return flowSegments(path).map((s,i)=>{
  const ends=flowSpeedEnds(path,i);
  const segment={start,length:s.length,inverseStart:100/ends.start,inverseMiddle:100/s.speed,inverseEnd:100/ends.end};
  start=segmentTravel(segment,1);
  return segment;
 });
}
