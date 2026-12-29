import {useEffect,useMemo,useRef,useState} from "react";
import {applyGraphicPreset,graphicProjection,type GraphicPreset} from "./lightGraphicPresets";
import {newLight,type LightSource} from "./lightModel";
import {activeLightEffects} from "./lightFxModel";
import {catalogPreviewFrame,catalogPreviewField,catalogPreviewParticles,PREVIEW_WIDTH,PREVIEW_HEIGHT} from "./lightCatalogPreviewModel";
import {LOCAL_FX_REDUCE} from "./environmentFxModel";
import {reducedMotion} from "./environmentLocalSafety";
import {GLASS_COLORS} from "./lightAreaModel";
type Props={keys:GraphicPreset[];draft:LightSource;system:string;language:string;busy:boolean;tr:(key:string)=>string;onApply:(key:GraphicPreset)=>void};
function rgb(hex:string){const n=Number.parseInt(hex.slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255];}
export function drawLightCatalogPreview(ctx:CanvasRenderingContext2D,image:ImageData,l:LightSource,time:number,frozen:boolean){
 const f=catalogPreviewFrame(l,time,frozen),color=rgb(l.color),palette=l.glass?GLASS_COLORS[l.glass].map(rgb):null;
 for(let y=0;y<PREVIEW_HEIGHT;y++)for(let x=0;x<PREVIEW_WIDTH;x++){
  const i=(y*PREVIEW_WIDTH+x)*4,e=catalogPreviewField(l,f,{x,y}),tile=((Math.floor(x/16)+Math.floor(y/16))%2)*5+((x%16===0||y%16===0)?-6:0);
  const tint=palette?palette[Math.max(0,Math.min(2,Math.floor(((x-f.center.x)*f.side.x+(y-f.center.y)*f.side.y)/Math.max(1,f.half)+1.5)))]:color;
  for(let k=0;k<3;k++)image.data[i+k]=Math.min(255,17+tile+e*(56+tint[k]*.62)+e*e*e*f.halo*65);
  image.data[i+3]=255;
 }
 ctx.putImageData(image,0,0);
 for(const p of catalogPreviewParticles(l,f)){
  ctx.save();ctx.globalAlpha=p.alpha;ctx.fillStyle=p.color;ctx.strokeStyle=p.color;
  if(p.family===2||p.family===3){
   const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.size*2);g.addColorStop(0,p.color);g.addColorStop(1,"transparent");ctx.fillStyle=g;ctx.globalAlpha*=.45;ctx.fillRect(p.x-p.size*2,p.y-p.size*2,p.size*4,p.size*4);
  }else if(p.family===4||p.family===7){
   ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(f.center.x,f.center.y);ctx.lineTo((p.x+f.center.x)/2+Math.sin(p.phase*40)*3,(p.y+f.center.y)/2);ctx.lineTo(p.x,p.y);ctx.stroke();
  }else if(p.family===5||p.family===8||p.family===9){
   ctx.lineWidth=.65;ctx.strokeRect(p.x-p.size/2,p.y-p.size/2,p.size,p.size);
  }else{
   ctx.beginPath();ctx.arc(p.x,p.y,p.size*.55,0,2*Math.PI);ctx.fill();
  }
  ctx.restore();
 }
 ctx.fillStyle=l.color;ctx.globalAlpha=.85;
 if(l.projection==="line"||l.projection==="wall"||l.projection==="windowBeam"){ctx.strokeStyle=l.color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(f.center.x-f.side.x*f.half,f.center.y-f.side.y*f.half);ctx.lineTo(f.center.x+f.side.x*f.half,f.center.y+f.side.y*f.half);ctx.stroke();}
 else{ctx.beginPath();ctx.arc(f.center.x,f.center.y,l.projection==="hearth"?Math.max(2,f.half*.45):2,0,2*Math.PI);ctx.fill();}
 ctx.globalAlpha=1;
}
export function LightCatalogPreview({keys,draft,system,language,busy,tr,onApply}:Props){
 const [selected,setSelected]=useState<GraphicPreset>(()=>keys.find(k=>k===draft.graphicPreset)??keys[0]??"torch"),[playing,setPlaying]=useState(true);
 const key=keys.includes(selected)?selected:keys[0];
 const sample=useMemo(()=>key?applyGraphicPreset(newLight("catalog-preview","Preview",{kind:"fixed",x:0,y:0}),key,system,language):null,[key,system,language]);
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=canvas.current,ctx=el?.getContext("2d");if(!el||!ctx||!sample)return;
  const image=ctx.createImageData(PREVIEW_WIDTH,PREVIEW_HEIGHT);let frame=0,last=-Infinity,visible=true,start=performance.now();
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;};
  const tick=(now:number)=>{frame=0;if(!visible||document.hidden||!playing||reducedMotion())return;if(now-last>=66){drawLightCatalogPreview(ctx,image,sample,(now-start)/1000,false);last=now;}frame=requestAnimationFrame(tick);};
  const refresh=()=>{stop();drawLightCatalogPreview(ctx,image,sample,0,true);if(visible&&!document.hidden&&playing&&!reducedMotion())frame=requestAnimationFrame(tick);};
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key===LOCAL_FX_REDUCE)refresh();};
  const observer=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??false;refresh();}):null;
  observer?.observe(el);document.addEventListener("visibilitychange",refresh);motion.addEventListener("change",refresh);window.addEventListener("storage",storage);refresh();
  return ()=>{stop();observer?.disconnect();document.removeEventListener("visibilitychange",refresh);motion.removeEventListener("change",refresh);window.removeEventListener("storage",storage);};
 },[sample,playing]);
 if(!key||!sample)return null;
 return <div className="env-item env-light-preset-preview"><strong>{tr("catalogPreviewTitle")}</strong><label>{tr("catalogPreviewChoose")}<select value={key} onChange={e=>setSelected(e.target.value as GraphicPreset)}>{keys.map(k=><option key={k} value={k}>{tr(k)}</option>)}</select></label><canvas ref={canvas} width={PREVIEW_WIDTH} height={PREVIEW_HEIGHT} role="img" aria-label={tr("catalogPreviewTitle")+" — "+tr(key)}/><small>{tr(sample.projection??sample.shape)} · {tr(sample.animation)} · {activeLightEffects(sample).map(f=>tr("fx."+f.kind)).join(" · ")}</small><div className="core-ws-actions"><button type="button" onClick={()=>setPlaying(v=>!v)}>{tr(playing?"catalogPreviewPause":"catalogPreviewPlay")}</button><button type="button" className="env-primary" disabled={busy||draft.anchor.kind==="shape"&&!!graphicProjection(key)} onClick={()=>onApply(key)}>{tr("catalogPreviewApply")}</button></div><small>{tr("catalogPreviewHelp")}</small></div>;
}
