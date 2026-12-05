import type {RangePoint} from "./rangeTokenProfile";
export function arrowGeometry(a:RangePoint,b:RangePoint,size:number,both:boolean){
 const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
 const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
 if(!Number.isFinite(length)||length<1e-6)return {mid,segments:[] as [RangePoint,RangePoint][]};
 const u={x:dx/length,y:dy/length},v={x:-u.y,y:u.x};
 const head=Math.min(length/3,size);
 const segments:[RangePoint,RangePoint][]=[[a,b]];
 for(const sign of [-1,1]){
  const end={x:b.x-u.x*head+v.x*head*.55*sign,y:b.y-u.y*head+v.y*head*.55*sign};
  segments.push([b,end]);
  if(both)segments.push([a,{x:a.x+u.x*head+v.x*head*.55*sign,y:a.y+u.y*head+v.y*head*.55*sign}]);
 }
 return {mid,segments};
}
