import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS} from "../../core/constants/ids";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribePlayerChange} from "../../core/obr/sdkEvents";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {useI18n} from "../../i18n";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {readCalendarClimate,type ClimatePreview} from "./calendarBridge";
import {deriveEnvironment,evaluateVision,type LightLevel,type VisionSense} from "./environmentModel";
import "../../shared/styles/coreWorkspace.css";
import {EnvironmentContextPanel} from "./EnvironmentContextPanel";
import {EnvironmentAmbiencePanel} from "./EnvironmentAmbiencePanel";
import {EnvironmentFxPanel} from "./EnvironmentFxPanel";
import {EnvironmentFogCompatibility} from "./EnvironmentFogCompatibility";
import {EnvironmentVisionProfiles} from "./EnvironmentVisionProfiles";
import {EnvironmentLightsPanel} from "./EnvironmentLightsPanel";
import {EnvironmentZonesPanel} from "./EnvironmentZonesPanel";
import {EnvironmentSolarPanel} from "./EnvironmentSolarPanel";
import {defaultSolarHours} from "./solarModel";
import {EnvironmentWeatherPanel} from "./EnvironmentWeatherPanel";

export default function EnvironmentPage({obr}:{obr:ObrReadyState}){
 const {t,language}=useI18n();
 const {moduleStates,gameSystem}=useAppPreferences();
 const enabled=moduleStates[MODULE_IDS.CALENDAR]===true;
 const [gm,setGm]=useState(!obr.isAvailable);
 const [preview,setPreview]=useState<ClimatePreview|null>(null);
 const [status,setStatus]=useState("loading");
 const [sense,setSense]=useState<VisionSense>("normal");
 const [manualLight,setManualLight]=useState<LightLevel|"auto">("auto");
 const [distance,setDistance]=useState(30),[range,setRange]=useState(60);
 const [wall,setWall]=useState(false),[blind,setBlind]=useState(false),[magical,setMagical]=useState(false);
 useEffect(()=>{
  if(!obr.isAvailable){setGm(true);return;}
  setGm(false);if(!obr.isReady)return;
  let active=true,revision=0;
  const off=subscribePlayerChange(player=>{revision++;if(active)setGm(player.role==="GM");});
  void OBR.player.getRole().then(role=>{if(active&&revision===0)setGm(role==="GM");}).catch(()=>undefined);
  return()=>{active=false;off();};
 },[obr.isAvailable,obr.isReady]);
 useEffect(()=>{
  setPreview(null);
  if(!gm||!enabled)return;
  let active=true,revision=0,timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{
   const request=++revision;if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{void readCalendarClimate(language).then(value=>{if(active&&request===revision){setPreview(value);setStatus(value?"ready":"noCalendar");}}).catch(()=>{if(active&&request===revision){setPreview(null);setStatus("error");}});},120);
  };
  setStatus("loading");refresh();
  const off=subscribeCalendarProjectUpdates(refresh);
  return()=>{active=false;off();if(timer!==undefined)clearTimeout(timer);};
 },[gm,enabled,language]);
 const derived=preview?deriveEnvironment(preview.climate,defaultSolarHours(preview.climate.seasonId)):null;
 const light=manualLight==="auto"?derived?.light??"dark":manualLight;
 const senses:VisionSense[]=gameSystem==="PF2E"?["normal","lowLight","darkvision","greaterDarkvision"]:gameSystem==="DND5E"?["normal","darkvision"]:["normal"];
 const activeSense=senses.includes(sense)?sense:"normal";
 const result=evaluateVision({system:gameSystem,sense:activeSense,light,distance,range,blocked:wall,blinded:blind,magicalDarkness:magical});
 const clock=preview?String(preview.climate.hour).padStart(2,"0")+":"+String(preview.climate.minute).padStart(2,"0"):"";
 const unknown=t("environment.unknown");
 return <div className="core-ws">
  <header className="core-ws-heading"><div><h1>{t("dashboard.nav.environment")}</h1><p>{t("environment.preview")}</p></div></header>
  {gm&&<EnvironmentAmbiencePanel obr={obr} calendarEnabled={enabled}/>}
  <EnvironmentContextPanel obr={obr} gm={gm}/>
  <EnvironmentFogCompatibility obr={obr} gm={gm}/>
  <EnvironmentWeatherPanel obr={obr} gm={gm} suggested={derived?.effects??[]} calendarEnabled={enabled}/>
  <EnvironmentSolarPanel obr={obr} gm={gm} calendarEnabled={enabled} preview={preview}/>
  {gm&&<EnvironmentZonesPanel obr={obr}/>}
  <EnvironmentFxPanel obr={obr} gm={gm}/>
  {gm&&<EnvironmentLightsPanel obr={obr}/> }
  <EnvironmentVisionProfiles obr={obr} gm={gm} system={gameSystem}/>
  {!gm?<p role="status">{t("environment.gmOnly")}</p>:<>
  <section className="core-ws-surface core-ws-section"><h2>{t("environment.calendar")}</h2>
   {!enabled?<p>{t("environment.disabled")}</p>:!preview||!derived?<p role="status">{t("environment."+status)}</p>:<dl>
    <dt>{t("environment.time")}</dt><dd>{clock}</dd>
    <dt>{t("environment.season")}</dt><dd>{preview.season??unknown}</dd>
    <dt>{t("environment.biome")}</dt><dd>{preview.biome}</dd>
    <dt>{t("environment.weather")}</dt><dd>{preview.weather??unknown}</dd>
    <dt>{t("environment.temperature")}</dt><dd>{preview.climate.temperature===undefined?unknown:preview.climate.temperature+" °C"}</dd>
    <dt>{t("environment.wind")}</dt><dd>{preview.climate.windSpeed===undefined?unknown:preview.climate.windSpeed+" km/h "+(preview.climate.windDirection??"")}</dd>
    <dt>{t("environment.phase")}</dt><dd>{t("environment.phase."+derived.phase)}</dd>
    <dt>{t("environment.light")}</dt><dd>{t("environment.light."+derived.light)}</dd>
    <dt>{t("environment.effects")}</dt><dd>{derived.effects.map(effect=>t("environment.effect."+effect)).join(", ")||t("environment.none")}</dd>
   </dl>}
  </section>
  <section className="core-ws-surface core-ws-section"><h2>{t("environment.vision")}</h2>
   {gameSystem==="GENERIC"&&<p>{t("environment.generic")}</p>}
   <label>{t("environment.sense")} <select value={activeSense} onChange={event=>setSense(event.target.value as VisionSense)}>{senses.map(value=><option key={value} value={value}>{t("environment.sense."+value)}</option>)}</select></label>
   <label>{t("environment.targetLight")} <select value={manualLight} onChange={event=>setManualLight(event.target.value as LightLevel|"auto")}><option value="auto" disabled={!derived}>{t("environment.calendar")}</option>{(["bright","dim","dark"] as const).map(value=><option key={value} value={value}>{t("environment.light."+value)}</option>)}</select></label>
   {manualLight==="auto"&&!derived?<p role="status">{t("environment.noCalendar")}</p>:<>
   {gameSystem==="DND5E"&&activeSense==="darkvision"&&<><label>{t("environment.distance")} <input type="number" min={0} value={distance} onChange={event=>setDistance(event.target.valueAsNumber)}/></label><label>{t("environment.range")} <input type="number" min={0} value={range} onChange={event=>setRange(event.target.valueAsNumber)}/></label></>}
   <label><input type="checkbox" checked={wall} onChange={event=>setWall(event.target.checked)}/> {t("environment.wall")}</label>
   <label><input type="checkbox" checked={blind} onChange={event=>setBlind(event.target.checked)}/> {t("environment.blind")}</label>
   <label><input type="checkbox" checked={magical} onChange={event=>setMagical(event.target.checked)}/> {t("environment.magical")}</label>
   <p role="status"><strong>{t("environment.result")} : {t("environment.result."+result.visibility)}</strong> · {t("environment."+result.render)}</p></>}
   <p className="core-ws-muted">{t("environment.override")}</p>
  </section>
  <p className="core-ws-muted">{t("environment.smoke")}</p>
  </>}
 </div>;
}
