export const MAX_FLOW_SEGMENTS=8;
export type FlowJunction={end:"start"|"end";at:number};
export type FlowPath={p:number[];speeds:number[];junction?:FlowJunction;widths?:number[]};
export const MIN_FLOW_WIDTH=25,MAX_FLOW_WIDTH=300;
type Point={x:number;y:number};
const coord=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=1000000;
const round=(v:number)=>Math.round(v*10)/10;
export function parseFlowPath(raw:unknown):FlowPath|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 if(!Array.isArray(x.p)||x.p.length<4||x.p.length>2*(MAX_FLOW_SEGMENTS+1)||x.p.length%2||!x.p.every(coord)||!Array.isArray(x.speeds)||x.speeds.length!==x.p.length/2-1||!x.speeds.every(s=>Number.isInteger(s)&&s>=25&&s<=200))return null;
 const p=x.p.map(round);
 for(let i=2;i<p.length;i+=2)if(Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1])<.1-1e-8)return null;
 let junction:FlowJunction|undefined;
 if(x.junction!==undefined){
  if(!x.junction||typeof x.junction!=="object"||Array.isArray(x.junction))return null;
  const j=x.junction as Record<string,unknown>;
  if((j.end!=="start"&&j.end!=="end")||typeof j.at!=="number"||!Number.isFinite(j.at)||j.at<0||j.at>1)return null;
  junction={end:j.end,at:Math.round(j.at*1e8)/1e8};
 }
 let widths:number[]|undefined;
 if(x.widths!==undefined){
  if(!Array.isArray(x.widths)||x.widths.length!==p.length/2||!x.widths.every(w=>typeof w==="number"&&Number.isInteger(w)&&w>=MIN_FLOW_WIDTH&&w<=MAX_FLOW_WIDTH))return null;
  if(x.widths.some(w=>w!==100))widths=[...x.widths];
 }
 return {p,speeds:[...x.speeds],...(junction?{junction}:{}),...(widths?{widths}:{})};
}
function projection(p:Point,a:Point,b:Point){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(len*len))):0;
 return {dx,dy,len,t,distance:Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t)};
}
// Preserve both endpoints and iteratively retain the most significant bend,
// bounded to nine vertices. This is a geometric approximation, not a spline.
export function flowFromBrush(raw:readonly number[]):FlowPath|null{
 if(raw.length<4||raw.length>66||raw.length%2||!raw.every(coord))return null;
 const points:Point[]=[];
 for(let i=0;i<raw.length;i+=2){
  const p={x:round(raw[i]),y:round(raw[i+1])},last=points[points.length-1];
  if(!last||p.x!==last.x||p.y!==last.y)points.push(p);
 }
 if(points.length<2)return null;
 const indices=[0,points.length-1];
 while(indices.length<Math.min(points.length,MAX_FLOW_SEGMENTS+1)){
  let best=-1,error=-1;
  for(let i=1;i<indices.length;i++)for(let j=indices[i-1]+1;j<indices[i];j++){
   const d=projection(points[j],points[indices[i-1]],points[indices[i]]).distance;
   if(d>error){error=d;best=j;}
  }
  if(best<0||error<.05)break;
  indices.push(best);indices.sort((a,b)=>a-b);
 }
 const p=indices.flatMap(i=>[points[i].x,points[i].y]);
 return parseFlowPath({p,speeds:Array(indices.length-1).fill(100)});
}
export function reverseFlow(path:FlowPath):FlowPath{
 const p:number[]=[];for(let i=path.p.length-2;i>=0;i-=2)p.push(path.p[i],path.p[i+1]);
 return {p,speeds:[...path.speeds].reverse(),...(path.junction?{junction:{...path.junction,end:path.junction.end==="start"?"end":"start"}}:{}),...(path.widths?{widths:[...path.widths].reverse()}:{})};
}
export function flowSegments(path:FlowPath){
 let start=0;
 return path.speeds.map((speed,i)=>{
  const a={x:path.p[i*2],y:path.p[i*2+1]},b={x:path.p[i*2+2],y:path.p[i*2+3]};
  const length=Math.hypot(b.x-a.x,b.y-a.y),segment={a,b,length,start,speed};
  start+=length;return segment;
 });
}
// CPU reference of the shader's nearest-segment mapping, first segment wins ties.
export function flowCoordinates(path:FlowPath,point:Point){
 let best:{distance:number;along:number;across:number;speed:number;index:number}|null=null;
 for(const [index,s] of flowSegments(path).entries()){
  if(s.length<=0)continue;
  const q=projection(point,s.a,s.b);
  if(!best||q.distance<best.distance)best={distance:q.distance,along:s.start+q.t*s.length,across:((point.y-s.a.y)*q.dx-(point.x-s.a.x)*q.dy)/s.length,speed:s.speed,index};
 }
 return best;
}

// Blend segment speed over the first/last quarter of each segment.
// Both sides of a shared vertex use the same mean; the interior retains
// the authored speed. The nearest-segment geometry itself is unchanged.
export function flowSpeedEnds(path:FlowPath,index:number){
 const speed=path.speeds[index];
 return {start:index>0?(path.speeds[index-1]+speed)/2:speed,end:index+1<path.speeds.length?(path.speeds[index+1]+speed)/2:speed};
}
export function smoothFlowSpeed(path:FlowPath,index:number,t:number){
 const {start,end}=flowSpeedEnds(path,index),speed=path.speeds[index];
 const smooth=(x:number)=>{const a=Math.max(0,Math.min(1,x));return a*a*(3-2*a);};
 const a=smooth(t*4),b=smooth((t-.75)*4);
 return start+(speed-start)*a+(end-speed)*b;
}

export function flowVertexWidths(path:FlowPath):number[]{return path.widths?[...path.widths]:Array(path.p.length/2).fill(100);}
export function flowWidthEnds(path:FlowPath,index:number){return {start:(path.widths?.[index]??100)/100,end:(path.widths?.[index+1]??100)/100};}
export function flowWidthAt(path:FlowPath,index:number,t:number){
 const {start,end}=flowWidthEnds(path,index),v=Math.max(0,Math.min(1,t));
 return start+(end-start)*v*v*(3-2*v);
}
export function setFlowVertexWidth(path:FlowPath,index:number,width:number):FlowPath|null{
 if(!Number.isInteger(index)||index<0||index>=path.p.length/2||!Number.isFinite(width))return null;
 const widths=flowVertexWidths(path);
 widths[index]=Math.max(MIN_FLOW_WIDTH,Math.min(MAX_FLOW_WIDTH,Math.round(width)));
 return parseFlowPath({...path,widths});
}
