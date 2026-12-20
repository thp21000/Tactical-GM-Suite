/// <reference types="vite/client" />
import {useState,type ReactNode} from "react";
import {Check} from "lucide-react";
import type {WeatherKind} from "./weatherSceneModel";
import {previewAssetKey,type PreviewCollection} from "./environmentPreviewCatalog";

// Vite discovers only checked-in local assets. No request is made for absent art,
// no external URL can enter the map, and emitted paths work under GitHub Pages.
const assets=import.meta.glob<string>("./previewAssets/*/*.webp",{eager:true,query:"?url",import:"default"});
type Props={collection:PreviewCollection;id:string;category?:string;fallbackWeather?:WeatherKind;selected:boolean;children:ReactNode};
export function EnvironmentPreviewArt({collection,id,category,fallbackWeather,selected,children}:Props){
 const assetKey=previewAssetKey(collection,id);
 const primary=assetKey?assets["./previewAssets/"+assetKey]:undefined;
 const fallbackKey=fallbackWeather?previewAssetKey("weather",fallbackWeather):null;
 const fallback=fallbackKey?assets["./previewAssets/"+fallbackKey]:undefined;
 const [loaded,setLoaded]=useState<string>(),[failed,setFailed]=useState<string[]>([]);
 const src=[primary,fallback].find((url):url is string=>!!url&&!failed.includes(url));
 const show=!!src&&loaded===src;
 const weather=collection==="weather"?id:fallbackWeather;
 const className="env-preview-art"+(weather?" env-weather-art":collection==="event"?" env-event-art":"");
 return <span className={className} data-category={category} data-weather={weather} data-event={collection==="event"?id:undefined} aria-hidden="true">
  {!show&&<span className="env-preview-art-icon">{children}</span>}
  {src&&<img key={src} className="env-preview-image" data-loaded={show} src={src} alt="" loading="lazy" decoding="async" width={480} height={360} draggable={false} onLoad={()=>setLoaded(src)} onError={()=>setFailed(old=>old.includes(src)?old:[...old,src])}/>}
  {selected&&<Check size={14} className="env-preview-check"/>}
 </span>;
}
