import {Eye,BrickWall,Lightbulb,Shield,Activity,AlertTriangle,Save,Settings,Map,Users} from "lucide-react";
import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {useRememberedChoice} from "../../shared/hooks/useRememberedUi";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {MODULE_IDS} from "../../core/constants/ids";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribePlayerChange,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {useI18n} from "../../i18n";
import {EnvironmentDraftContext,useEnvironmentDraftRegistry} from "../environment/EnvironmentDraftGuard";
import {EnvironmentVisionProfiles} from "../environment/EnvironmentVisionProfiles";
import {NativePlayerVisionPanel} from "../environment/NativePlayerVisionPanel";
import {ArchitectureRequestsPanel} from "../environment/ArchitectureRequestsPanel";
import {EnvironmentArchitecturePanel} from "../environment/EnvironmentArchitecturePanel";
import {EnvironmentLightsPanel} from "../environment/EnvironmentLightsPanel";
import {EnvironmentFogCompatibility} from "../environment/EnvironmentFogCompatibility";
import {EnvironmentVisionValidation} from "../environment/EnvironmentVisionValidation";
import {EnvironmentDisclosure} from "../environment/EnvironmentDisclosure";
import {deriveEnvironment,evaluateVision,type LightLevel,type VisionSense} from "../environment/environmentModel";
import {readCalendarClimate,type ClimatePreview} from "../environment/calendarBridge";
import {defaultSolarHours} from "../environment/solarModel";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import "../environment/environmentWorkspace.css";
import "../../shared/styles/coreWorkspace.css";
const VIEWS=["profiles","scene","architecture","lights","advanced"] as const;
type View=typeof VIEWS[number];
const icons={scene:Map,profiles:Users,architecture:BrickWall,lights:Lightbulb,advanced:Settings};
export default function VisionPage({obr}:{obr:ObrReadyState}){
 const {t,language}=useI18n(),tr=(key:string)=>t("vision.ui."+key);
 const {moduleStates,gameSystem}=useAppPreferences();
 const [chosen,setChosen]=useRememberedChoice<View>("vision/view-v3","profiles",VIEWS);
 const [gm,setGm]=useState(!obr.isAvailable),[roleKnown,setRoleKnown]=useState(!obr.isAvailable);
 const drafts=useEnvironmentDraftRegistry();
 const views:readonly View[]=gm?VIEWS:["profiles"];
 const view=views.includes(chosen)?chosen:"profiles";
 const [preview,setPreview]=useState<ClimatePreview|null>(null);
 const [sense,setSense]=useState<VisionSense>("normal");
 const [manualLight,setManualLight]=useState<LightLevel|"auto">("auto");
 const [distance,setDistance]=useState(30),[range,setRange]=useState(60);
 const [wall,setWall]=useState(false),[blind,setBlind]=useState(false),[magical,setMagical]=useState(false);
 const calendarEnabled=moduleStates[MODULE_IDS.CALENDAR]===true;
 useEffect(()=>{
  if(!obr.isAvailable){setGm(true);setRoleKnown(true);return;}
  setGm(false);setRoleKnown(false);if(!obr.isReady)return;
  let active=true,revision=0;
  const off=subscribePlayerChange(player=>{revision++;if(active){setGm(player.role==="GM");setRoleKnown(true);}});
  void OBR.player.getRole().then(role=>{if(active&&revision===0){setGm(role==="GM");setRoleKnown(true);}}).catch(()=>undefined);
  return()=>{active=false;off();};
 },[obr.isAvailable,obr.isReady]);
 useEffect(()=>{
  setPreview(null);if(!gm||!calendarEnabled||view!=="advanced")return;
  let active=true,revision=0,timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{const request=++revision;if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>{void readCalendarClimate(language).then(value=>{if(active&&request===revision)setPreview(value);}).catch(()=>{if(active&&request===revision)setPreview(null);});},120);};
  refresh();const off=subscribeCalendarProjectUpdates(message=>{if(!OBR.isAvailable||message.storageKey==="tgm-calendar.project."+OBR.room.id)refresh();});
  const offScene=obr.isAvailable&&obr.isReady?subscribeSceneReady(()=>{setPreview(null);refresh();}):()=>{};
  return()=>{active=false;off();offScene();if(timer!==undefined)clearTimeout(timer);};
 },[gm,calendarEnabled,language,view,obr.isAvailable,obr.isReady]);
 const derived=preview?deriveEnvironment(preview.climate,defaultSolarHours(preview.climate.seasonId)):null;
 const light=manualLight==="auto"?derived?.light??"dark":manualLight;
 const senses:VisionSense[]=gameSystem==="PF2E"?["normal","lowLight","darkvision","greaterDarkvision"]:gameSystem==="DND5E"?["normal","darkvision"]:["normal"];
 const activeSense=senses.includes(sense)?sense:"normal";
 const result=evaluateVision({system:gameSystem,sense:activeSense,light,distance,range,blocked:wall,blinded:blind,magicalDarkness:magical});
 const navigate=(id:View)=>{if(id===view)return;const decision=drafts.current();if(decision==="busy"||decision==="confirm"&&!window.confirm(t("environment.ui.discardNavigation")))return;setChosen(id);};
 return <EnvironmentDraftContext.Provider value={drafts.register}><div className="core-ws environment-ws" data-ui-scroll-view={view}>
  <header className="core-ws-heading"><div><h1>{t("dashboard.nav.vision")}</h1><p>{tr("subtitle")}</p></div><Eye size={22} aria-hidden="true"/></header>
  {!roleKnown?<p role="status">{t("environment.loading")}</p>:<>
   {gm&&<SectionTabs<View> className="env-tabs" label={tr("sections")} value={view} items={views.map(id=>{const Icon=icons[id];return {id,label:tr(id),icon:<Icon size={15}/>};})} onChange={navigate}/>}
   {gm&&drafts.decision!=="allow"&&<p className="env-draft-notice" role="status">{drafts.decision==="busy"?<Save size={15}/>:<AlertTriangle size={15}/>} {t(drafts.decision==="busy"?"environment.ui.savingNavigation":"environment.ui.unsavedNavigation")}</p>}
   {gm&&view==="scene"&&<><NativePlayerVisionPanel obr={obr} gm={true}/><div className="env-item"><strong>{tr("nextSteps")}</strong><div className="env-preset-grid">{(["architecture","profiles","lights"] as const).map(id=>{const Icon=icons[id];return <button key={id} type="button" onClick={()=>navigate(id)}><Icon size={20}/>{tr(id)}</button>;})}</div></div></>}
   {view==="profiles"&&<>{!gm&&<NativePlayerVisionPanel obr={obr} gm={false}/>}<EnvironmentVisionProfiles obr={obr} gm={gm} system={gameSystem} onOpenScene={gm?()=>navigate("scene"):undefined}/>{gm&&<NativePlayerVisionPanel obr={obr} gm={true} compact/>}</>}
    {gm&&view==="advanced"&&<section className="core-ws-surface core-ws-section"><EnvironmentDisclosure label={t("environment.ui.simulator")}>
   {gameSystem==="GENERIC"&&<p>{t("environment.generic")}</p>}
   <label>{t("environment.sense")} <select value={activeSense} onChange={event=>setSense(event.target.value as VisionSense)}>{senses.map(value=><option key={value} value={value}>{t("environment.sense."+value)}</option>)}</select></label>
   <label>{t("environment.targetLight")} <select value={manualLight} onChange={event=>setManualLight(event.target.value as LightLevel|"auto")}><option value="auto" disabled={!derived}>{t("environment.cycle.calendarLight")}</option>{(["bright","dim","dark"] as const).map(value=><option key={value} value={value}>{t("environment.light."+value)}</option>)}</select></label>
   {manualLight==="auto"&&!derived?<p role="status">{t("environment.noCalendar")}</p>:<>
   {gameSystem==="DND5E"&&activeSense==="darkvision"&&<><label>{t("environment.distance")} <input type="number" min={0} value={distance} onChange={event=>setDistance(event.target.valueAsNumber)}/></label><label>{t("environment.range")} <input type="number" min={0} value={range} onChange={event=>setRange(event.target.valueAsNumber)}/></label></>}
   <label><input type="checkbox" checked={wall} onChange={event=>setWall(event.target.checked)}/> {t("environment.wall")}</label>
   <label><input type="checkbox" checked={blind} onChange={event=>setBlind(event.target.checked)}/> {t("environment.blind")}</label>
   <label><input type="checkbox" checked={magical} onChange={event=>setMagical(event.target.checked)}/> {t("environment.magical")}</label>
   <p role="status"><strong>{t("environment.result")} : {t("environment.result."+result.visibility)}</strong> · {t("environment."+result.render)}</p></>}
   <p className="core-ws-muted">{t("environment.override")}</p>
  </EnvironmentDisclosure></section>}

   {gm&&view==="architecture"&&<EnvironmentArchitecturePanel obr={obr}/>}
   {gm&&<div hidden={view!=="scene"}><ArchitectureRequestsPanel obr={obr} gm={true}/></div>}
   {!gm&&view==="profiles"&&<ArchitectureRequestsPanel obr={obr} gm={false}/>}
   {gm&&view==="lights"&&<><p className="core-ws-muted">{tr("lightingHelp")}</p><EnvironmentLightsPanel obr={obr} system={gameSystem}/></>}
   {gm&&view==="advanced"&&<section className="core-ws-surface core-ws-section"><EnvironmentDisclosure label={tr("compatibility")}><p className="core-ws-muted">{tr("sharedCompatibility")}</p><EnvironmentFogCompatibility obr={obr} gm={gm}/></EnvironmentDisclosure><EnvironmentDisclosure label={tr("diagnostic")}><EnvironmentVisionValidation obr={obr}/></EnvironmentDisclosure></section>}
  </>}
 </div></EnvironmentDraftContext.Provider>;
}
