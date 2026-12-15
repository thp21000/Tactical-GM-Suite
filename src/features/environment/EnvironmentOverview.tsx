import {useEffect,useState} from "react";
import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {CloudSun,Sun,Eye,Layers,Lightbulb,Timer} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {useI18n} from "../../i18n";
import {effectiveEnvironment} from "./contextAmbienceModel";
import {createContextExpiry} from "./contextAmbienceService";
import {deriveSolar} from "./solarModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {LIGHT_SCENE_KEY,parseLights} from "./lightModel";
export function EnvironmentOverview({obr,gm}:{obr:ObrReadyState;gm:boolean}){
 const {t}=useI18n();
 const [meta,setMeta]=useState<Metadata|null>(null),[failed,setFailed]=useState(false),[now,setNow]=useState(Date.now);
 useEffect(()=>{
  setMeta(null);setFailed(false);
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0,ready=false,latest:Metadata|null=null;
  const expiry=createContextExpiry(()=>setNow(Date.now()));
  const publish=(value:Metadata)=>{latest=value;setMeta(value);setNow(Date.now());setFailed(false);expiry.update(value);};
  const load=async()=>{
   const request=++rev,room=OBR.room.id,current=()=>live&&request===rev&&room===OBR.room.id;
   try{const ok=await OBR.scene.isReady();if(!current())return;ready=ok;if(!ok){setMeta(null);return;}const value=await OBR.scene.getMetadata();if(current())publish(value);}
   catch{if(current()){setMeta(null);setFailed(true);}}
  };
  const offReady=subscribeSceneReady(()=>{rev++;ready=false;latest=null;expiry.clear();setMeta(null);void load();});
  const offMeta=subscribeSceneMetadata(value=>{if(live&&ready){rev++;publish(value);}});
  void load();return()=>{live=false;rev++;expiry.clear();offReady();offMeta();};
 },[obr.isAvailable,obr.isReady,gm]);
 if(!meta)return <section className="core-ws-surface"><p role="status">{t(failed?"environment.render.error":"environment.ui.sceneUnavailable")}</p></section>;
 const {weather,solar,ambient,context}=effectiveEnvironment(meta,now);
 const grade=solar.mode==="manual"?deriveSolar(solar):solar.mode==="auto"?solar.grade:null;
 const solarText=grade?t("environment.phase."+grade.phase)+" · "+Math.round(grade.brightness*100)+" %":t(solar.mode==="off"?"environment.solar.off":"environment.unknown");
 return <section className="core-ws-surface core-ws-section env-overview">
  <h2><CloudSun size={16} aria-hidden="true"/>{t("environment.ui.current")}</h2>
  {context&&<p className="env-status"><Timer size={14} aria-hidden="true"/>{t("environment.context.active")} : <strong>{t("environment.context."+context.slot)}</strong></p>}
  <div className="env-summary-grid">
   <div><span><CloudSun size={14} aria-hidden="true"/>{t("environment.weather")}</span><strong>{weather.kinds.filter(k=>(weather.levels?.[k]??weather.intensity)>0).map(k=>t("environment.render.kind."+k)).join(", ")||t("environment.none")}</strong><small>{t(weather.auto?"environment.ui.automatic":"environment.ui.manual")}</small></div>
   <div><span><Sun size={14} aria-hidden="true"/>{t("environment.solar.title")}</span><strong>{solarText}</strong><small>{t(solar.mode==="auto"?"environment.ui.automatic":solar.mode==="off"?"environment.solar.off":"environment.ui.manual")}</small></div>
   <div><span><Eye size={14} aria-hidden="true"/>{t("environment.profiles.ambient")}</span><strong>{ambient==="auto"?(grade?t("environment.light."+(grade.phase==="day"?"bright":grade.phase==="dawn"||grade.phase==="dusk"?"dim":"dark")):t("environment.unknown")):t("environment.light."+ambient)}</strong><small>{t("environment.ui.zoneOverrides")}</small></div>
   {gm&&<div><span><Layers size={14} aria-hidden="true"/>{t("environment.ui.map")}</span><strong>{parseZones(meta[ZONE_SCENE_KEY]).zones.filter(z=>z.enabled).length} {t("environment.ui.zoneCount")}</strong><small><Lightbulb size={12} aria-hidden="true"/>{parseLights(meta[LIGHT_SCENE_KEY]).lights.filter(l=>l.enabled).length} {t("environment.ui.lightCount")}</small></div>}
  </div>
  <p>{t("environment.ui.sceneSummaryHelp")}</p>
 </section>;
}
