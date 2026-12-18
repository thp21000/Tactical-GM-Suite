import {useState} from "react";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {widthGuide} from "./flowWidthEditorModel";
import {useI18n} from "../../i18n";
import {parseFlowPath,reverseFlow,setFlowVertexWidth,type FlowPath} from "./fluidFlowModel";
import {MAX_FLOW_BRANCHES,MAX_BRANCH_SEGMENTS,MAX_NETWORK_SEGMENTS,nearestFlowPoint,parseFlowBranches,connectBranch,detachBranch} from "./fluidNetworkModel";
import {containsZone,zoneOperations,type EnvironmentZone,type ZonePoint} from "./zoneModel";
function diagramBounds(zone:EnvironmentZone,paths:FlowPath[]){
 const xs:number[]=[],ys:number[]=[];
 const add=(x:number,y:number,r=0)=>{xs.push(x-r,x+r);ys.push(y-r,y+r);};
 for(const {shape:s} of zoneOperations(zone)){
  if(s.k==="rect"){add(s.x,s.y);add(s.x+s.w,s.y+s.h);}
  else if(s.k==="circle")add(s.x,s.y,s.r);
  else for(let i=0;i<s.p.length;i+=2)add(s.p[i],s.p[i+1],s.k==="brush"?s.r:0);
 }
 for(const p of paths)for(let i=0;i<p.p.length;i+=2)add(p.p[i],p.p[i+1]);
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(1,Math.max(...xs)-x),h=Math.max(1,Math.max(...ys)-y),side=Math.max(w,h)*1.12;
 return {x:x+(w-side)/2,y:y+(h-side)/2,side};
}
export function EnvironmentFlowBranches({zone,main,branches,disabled,onChange}:{zone:EnvironmentZone;main:FlowPath;branches:FlowPath[];disabled:boolean;onChange:(branches:FlowPath[]|undefined)=>void}){
 const {t}=useI18n(),tr=(k:string)=>t("environment.fx."+k);
 const [drawing,setDrawing]=useState(false),[points,setPoints]=useState<ZonePoint[]>([]),[error,setError]=useState(false);
 const {x,y,side}=diagramBounds(zone,[main,...branches]);
 const used=main.speeds.length+branches.reduce((n,b)=>n+b.speeds.length,0),remaining=Math.min(MAX_BRANCH_SEGMENTS,MAX_NETWORK_SEGMENTS-used);
 const canAdd=branches.length<MAX_FLOW_BRANCHES&&remaining>0;
 const update=(next:FlowPath[])=>{const parsed=parseFlowBranches(next,main);if(!parsed){setError(true);return false;}setError(false);onChange(parsed.length?parsed:undefined);return true;};
 const cancel=()=>{setDrawing(false);setPoints([]);setError(false);};
 const save=(incoming:boolean)=>{
  if(points.length<2||!canAdd||points.length-1>remaining)return;
  const start=nearestFlowPoint(main,points[0]);if(!start){setError(true);return;}
  const path=parseFlowPath({p:[start,...points.slice(1)].flatMap(p=>[p.x,p.y]),speeds:Array(points.length-1).fill(100)});
  if(!path||!Array.from({length:path.p.length/2},(_,i)=>containsZone(zone,{x:path.p[2*i],y:path.p[2*i+1]})).every(Boolean)){setError(true);return;}
  const linked=connectBranch(main,incoming?reverseFlow(path):path,incoming?"end":"start",start);
  if(!linked||!Array.from({length:linked.p.length/2},(_,i)=>containsZone(zone,{x:linked.p[2*i],y:linked.p[2*i+1]})).every(Boolean)){setError(true);return;}
  if(update([...branches,linked]))cancel();
 };
 const line=(path:FlowPath,color:string,key:string)=> <g key={key} pointerEvents="none">{key!=="draft"&&<polygon points={widthGuide(path,side*.055).outline.map(p=>p.x+","+p.y).join(" ")} fill={color} fillOpacity=".12" stroke={color} strokeOpacity=".6" strokeWidth={side*.004}/>}<polyline points={path.p.join(" ")} fill="none" stroke={color} strokeWidth={side*.009} strokeLinejoin="round"/>{Array.from({length:path.p.length/2},(_,i)=><circle key={i} cx={path.p[i*2]} cy={path.p[i*2+1]} r={side*(i===path.p.length/2-1?.015:.009)} fill={color}/>)}</g>;
 return <div className="env-item env-fluid-features">
  <p>{tr("branchesHelp")}</p><small>{branches.length}/{MAX_FLOW_BRANCHES} · {used}/{MAX_NETWORK_SEGMENTS} {tr("flowSegments")}</small>
  <svg viewBox={x+" "+y+" "+side+" "+side} className="env-fluid-diagram" role="img" aria-label={tr("branchesTitle")} onClick={e=>{
   if(disabled||!drawing||!canAdd||points.length>=remaining+1)return;
   const matrix=e.currentTarget.getScreenCTM();if(!matrix)return;
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()),q=points.length?p:nearestFlowPoint(main,p);
   if(!q||!containsZone(zone,q)){setError(true);return;}
   const point={x:Math.round(q.x*10)/10,y:Math.round(q.y*10)/10},last=points[points.length-1];
   if(last&&Math.hypot(point.x-last.x,point.y-last.y)<.1-1e-8){setError(true);return;}
   setPoints([...points,point]);setError(false);
  }}>
   {zoneOperations(zone).map(({shape:s,erase},i)=>{const color=erase?"#252b33":"#397c96";return s.k==="rect"?<rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill={color}/>:s.k==="circle"?<circle key={i} cx={s.x} cy={s.y} r={s.r} fill={color}/>:s.k==="poly"?<polygon key={i} points={s.p.join(" ")} fill={color}/>:s.p.length===2?<circle key={i} cx={s.p[0]} cy={s.p[1]} r={s.r} fill={color}/>:<polyline key={i} points={s.p.join(" ")} stroke={color} strokeWidth={2*s.r} fill="none" strokeLinejoin="round" strokeLinecap="round"/>;})}
   {line(main,"#b9ebff","main")}
   {branches.map((b,i)=>line(b,i===0?"#f8cb70":"#e6a5ff","branch"+i))}
   {points.length>0&&line({p:points.flatMap(p=>[p.x,p.y]),speeds:[]},"#fff","draft")}
  </svg>
  {!drawing?<button type="button" disabled={disabled||!canAdd} onClick={()=>{setDrawing(true);setError(false);}}>{tr("branchDraw")}</button>:<>
   <small>{points.length?tr("branchNext"):tr("branchStart")} · {points.length}/{remaining+1}</small>
   <div className="core-ws-actions"><button type="button" disabled={disabled||points.length<2||!canAdd} onClick={()=>save(false)}>{tr("branchSplit")}</button><button type="button" disabled={disabled||points.length<2||!canAdd} onClick={()=>save(true)}>{tr("branchMerge")}</button></div>
   <div className="core-ws-actions"><button type="button" disabled={disabled||!points.length} onClick={()=>setPoints(points.slice(0,-1))}>{tr("branchUndoPoint")}</button><button type="button" onClick={cancel}>{tr("branchCancel")}</button></div>
  </>}
  {branches.map((b,i)=><div className="env-item" key={i}>
   <strong>{tr("branchLabel")} {i+1}</strong><small>{b.junction?tr("branchLinked")+" · "+Math.round(b.junction.at*100)+"%":tr("branchIndependent")}</small>
   <div className="core-ws-actions">{b.junction?<button type="button" disabled={disabled||drawing} onClick={()=>update(branches.map((p,j)=>j===i?detachBranch(p):p))}>{tr("branchDetach")}</button>:<>{(["start","end"] as const).map(end=><button type="button" key={end} disabled={disabled||drawing} onClick={()=>{const linked=connectBranch(main,b,end);if(!linked||!Array.from({length:linked.p.length/2},(_,k)=>containsZone(zone,{x:linked.p[2*k],y:linked.p[2*k+1]})).every(Boolean)){setError(true);return;}update(branches.map((p,j)=>j===i?linked:p));}}>{tr(end==="start"?"branchLinkStart":"branchLinkEnd")}</button>)}</>}</div>
   <div className="core-ws-actions"><button type="button" disabled={disabled||drawing} onClick={()=>update(branches.map((p,j)=>j===i?reverseFlow(p):p))}>{tr("flowReverse")}</button><button type="button" disabled={disabled||drawing} onClick={()=>update(branches.filter((_,j)=>j!==i))}>{tr("flowRemove")}</button></div>
   {b.speeds.map((speed,j)=><label key={j}>{tr("flowSegment")} {j+1}<input type="range" min={25} max={200} step={5} value={speed} disabled={disabled||drawing} onChange={e=>update(branches.map((p,k)=>k===i?{...p,speeds:p.speeds.map((s,l)=>l===j?e.target.valueAsNumber:s)}:p))}/> {speed}%</label>)}
   <EnvironmentDisclosure label={tr("flowWidthTitle")}>
    <small>{tr("flowWidthHelp")}</small>
    {Array.from({length:b.p.length/2},(_,j)=><label key={j}>{tr("flowWidthVertex")} {j+1}<input type="range" min={25} max={300} step={5} disabled={disabled||drawing} value={b.widths?.[j]??100} onChange={e=>{const next=setFlowVertexWidth(b,j,e.target.valueAsNumber);if(next)update(branches.map((p,k)=>k===i?next:p));}}/> {b.widths?.[j]??100}%</label>)}
    <button type="button" disabled={disabled||drawing} onClick={()=>update(branches.map((p,k)=>k===i?{...p,widths:undefined}:p))}>{tr("flowWidthReset")}</button>
   </EnvironmentDisclosure>
  </div>)}
  {error&&<p role="alert">{tr("branchInvalid")}</p>}
 </div>;
}
