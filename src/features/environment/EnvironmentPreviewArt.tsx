/// <reference types="vite/client" />
import {useState,type ReactNode} from "react";
import {Check} from "lucide-react";
import {previewAssetKey,type PreviewCollection} from "./environmentPreviewCatalog";

// Vite discovers only checked-in local assets. No request is made for absent art,
// no external URL can enter the map, and emitted paths work under GitHub Pages.
const assets=import.meta.glob<string>("./previewAssets/*/*.webp",{eager:true,query:"?url",import:"default"});
type Props={collection:PreviewCollection;id:string;category?:string;selected:boolean;children:ReactNode};
export function EnvironmentPreviewArt({collection,id,category,selected,children}:Props){
 const assetKey=previewAssetKey(collection,id);
 const src=assetKey?assets["./previewAssets/"+assetKey]:undefined;
 const [loaded,setLoaded]=useState<string>(),[failed,setFailed]=useState<string>();
 const show=!!src&&loaded===src&&failed!==src;
 const className="env-preview-art"+(collection==="weather"?" env-weather-art":collection==="event"?" env-event-art":"");
 return <span className={className} data-category={category} data-weather={collection==="weather"?id:undefined} data-event={collection==="event"?id:undefined} aria-hidden="true">
  {!show&&<span className="env-preview-art-icon">{children}</span>}
  {src&&failed!==src&&<img className="env-preview-image" data-loaded={show} src={src} alt="" loading="lazy" decoding="async" width={480} height={360} draggable={false} onLoad={()=>setLoaded(src)} onError={()=>setFailed(src)}/>}
  {selected&&<Check size={14} className="env-preview-check"/>}
 </span>;
}
