import {useEffect,useMemo,useRef,useState} from "react";
import {GRAPHIC_FAMILIES,normalizeLightSearch} from "./lightCatalogModel";
import {applyGraphicPreset,graphicProjection,type GraphicPreset} from "./lightGraphicPresets";
import {newLight,type LightSource} from "./lightModel";
import {drawLightCatalogPreview} from "./LightCatalogPreview";
import {PREVIEW_WIDTH,PREVIEW_HEIGHT} from "./lightCatalogPreviewModel";
import "./lightCatalog.css";
type Props={system:string;language:string;tr:(key:string)=>string;onSelect:(key:GraphicPreset)=>void;selected?:GraphicPreset;busy?:boolean;shapeAnchor?:boolean};
const ESSENTIALS:GraphicPreset[]=["torch","lantern","campfire","wallTorch","spotlight","searchlight","magic","neon","stainedGlass"];
function Thumbnail({source}:{source:LightSource}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const ctx=ref.current?.getContext("2d");if(!ctx)return;
  drawLightCatalogPreview(ctx,ctx.createImageData(PREVIEW_WIDTH,PREVIEW_HEIGHT),source,0,true);
 },[source]);
 return <canvas ref={ref} width={PREVIEW_WIDTH} height={PREVIEW_HEIGHT} aria-hidden="true"/>;
}
export function LightPresetCatalog({system,language,tr,onSelect,selected,busy,shapeAnchor}:Props){
 const [family,setFamily]=useState("essentials"),[query,setQuery]=useState("");
 const samples=useMemo(()=>Object.entries(GRAPHIC_FAMILIES).flatMap(([family,keys])=>keys.map(key=>({family,key,source:applyGraphicPreset(newLight("catalog","Preview",{kind:"fixed",x:0,y:0}),key,system,language)}))),[system,language]);
 const search=normalizeLightSearch(query),visible=samples.filter(({family:f,key,source})=>(search||family==="all"||family==="essentials"&&ESSENTIALS.includes(key)||family===f)&&(!search||normalizeLightSearch(tr(key)+" "+tr(source.projection??source.shape)+" "+tr("family."+f)).includes(search)));
 return <div className="tgm-light-catalog">
  <div className="tgm-light-catalog-filters"><label>{tr("presetFamily")}<select value={family} onChange={e=>{setFamily(e.target.value);setQuery("");}}><option value="essentials">{tr("catalogEssentials")}</option><option value="all">{tr("filterAll")}</option>{Object.keys(GRAPHIC_FAMILIES).map(f=><option key={f} value={f}>{tr("family."+f)}</option>)}</select></label><label>{tr("searchPresets")}<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
  <div className="tgm-light-catalog-grid">{visible.map(({key,source})=><button type="button" key={key} disabled={busy||shapeAnchor&&!!graphicProjection(key)} aria-pressed={selected===key} onClick={()=>onSelect(key)}><Thumbnail source={source}/><strong>{tr(key)}</strong><small>{source.bright}/{source.outer} {tr(source.unit)} · {tr(source.projection??source.shape)}</small></button>)}</div>
  {!visible.length&&<small role="status">{tr("noMatches")}</small>}
  <small>{tr("catalogMiniatureHelp")}</small>
 </div>;
}
