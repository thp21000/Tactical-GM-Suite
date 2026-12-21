import {CloudSun,Map,Library,Settings2,CalendarDays,ArrowRight,CloudRain,Sun,Sparkles,Layers,Workflow,Monitor,Shield,Activity,FlaskConical,LayoutDashboard,Clock,Wind,Thermometer,type LucideIcon} from "lucide-react";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {useRememberedChoice} from "../../shared/hooks/useRememberedUi";
import {AlertTriangle,Save} from "lucide-react";
import {EnvironmentDraftContext,useEnvironmentDraftRegistry} from "./EnvironmentDraftGuard";
import {EnvironmentOverview} from "./EnvironmentOverview";
import {EnvironmentDiagnostics} from "./EnvironmentDiagnostics";
import {EnvironmentSpatialPreview} from "./EnvironmentSpatialPreview";
import {EnvironmentLocalSettings} from "./EnvironmentLocalSettings";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import "./environmentWorkspace.css";
import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS} from "../../core/constants/ids";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribePlayerChange,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {useI18n} from "../../i18n";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {readCalendarClimate,type ClimatePreview} from "./calendarBridge";
import {deriveEnvironment} from "./environmentModel";
import "../../shared/styles/coreWorkspace.css";
import {EnvironmentContextPanel} from "./EnvironmentContextPanel";
import {EnvironmentAmbiencePanel} from "./EnvironmentAmbiencePanel";
import {EnvironmentFxPanel} from "./EnvironmentFxPanel";
import {EnvironmentFogCompatibility} from "./EnvironmentFogCompatibility";
import {EnvironmentZonesPanel} from "./EnvironmentZonesPanel";
import {EnvironmentSolarPanel} from "./EnvironmentSolarPanel";
import {defaultSolarHours} from "./solarModel";
import {EnvironmentWeatherPanel} from "./EnvironmentWeatherPanel";

const VIEWS=["scene","map","ambiences","settings"] as const;
type View=typeof VIEWS[number];
const TAB_ICONS={scene:CloudSun,map:Map,ambiences:Library,settings:Settings2};
const SCENE_VIEWS=["overview","weather","solar","events"] as const;
const AMBIENCE_VIEWS=["presets","automation"] as const;
const SETTINGS_VIEWS=["display","compatibility","diagnostic","laboratory"] as const;
const SUB_ICONS={overview:LayoutDashboard,weather:CloudRain,solar:Sun,events:Sparkles,zones:Layers,presets:Library,automation:Workflow,display:Monitor,compatibility:Shield,diagnostic:Activity,laboratory:FlaskConical};
export default function EnvironmentPage({obr}:{obr:ObrReadyState}){
 const {t,language}=useI18n();
 const {moduleStates}=useAppPreferences();
 const enabled=moduleStates[MODULE_IDS.CALENDAR]===true;
 const [gm,setGm]=useState(!obr.isAvailable),[roleKnown,setRoleKnown]=useState(!obr.isAvailable);
 const [savedView,rememberView]=useRememberedChoice<View>("environment/view","scene",VIEWS);
 const [chosenView,setChosenView]=useState(savedView);
 const setView=(next:View)=>{setChosenView(next);rememberView(next);};
 const drafts=useEnvironmentDraftRegistry();
 const views:readonly View[]=gm?VIEWS:VIEWS.filter(v=>v==="scene"||v==="settings");
 const view=views.includes(chosenView)?chosenView:"scene";
 const [sceneView,setSceneView]=useState<typeof SCENE_VIEWS[number]>("overview");
 const [ambienceView,setAmbienceView]=useState<typeof AMBIENCE_VIEWS[number]>("presets");
 const [settingsView,setSettingsView]=useState<typeof SETTINGS_VIEWS[number]>("display");
 const activeSceneView=gm?sceneView:"overview",activeSettingsView=gm?settingsView:settingsView==="compatibility"?"compatibility":"display";
 const subView=view==="scene"?activeSceneView:view==="map"?"zones":view==="ambiences"?ambienceView:view==="settings"?activeSettingsView:"profiles";
 const tr=(key:string)=>t("environment.ui."+key);
 const navigate=(same:boolean,change:()=>void)=>{if(same)return;const decision=drafts.current();if(decision==="busy")return;if(decision==="confirm"&&!window.confirm(tr("discardNavigation")))return;change();};
 const subItems=<T extends keyof typeof SUB_ICONS,>(items:readonly T[])=>items.map(id=>{const Icon:LucideIcon=SUB_ICONS[id];return {id,label:tr("nav."+id),icon:<Icon size={16}/>};});
 const [preview,setPreview]=useState<ClimatePreview|null>(null);
 const [status,setStatus]=useState("loading");
 useEffect(()=>{
  if(!obr.isAvailable){setGm(true);setRoleKnown(true);return;}
  setGm(false);setRoleKnown(false);if(!obr.isReady)return;
  let active=true,revision=0;
  const off=subscribePlayerChange(player=>{revision++;if(active){setGm(player.role==="GM");setRoleKnown(true);}});
  void OBR.player.getRole().then(role=>{if(active&&revision===0){setGm(role==="GM");setRoleKnown(true);}}).catch(()=>undefined);
  return()=>{active=false;off();};
 },[obr.isAvailable,obr.isReady]);
 useEffect(()=>{
  setPreview(null);
  if(!gm||!enabled||view!=="scene")return;
  let active=true,revision=0,timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{
   const request=++revision;if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{void readCalendarClimate(language).then(value=>{if(active&&request===revision){setPreview(value);setStatus(value?"ready":"noCalendar");}}).catch(()=>{if(active&&request===revision){setPreview(null);setStatus("error");}});},120);
  };
  setStatus("loading");refresh();
  const off=subscribeCalendarProjectUpdates(message=>{if(!OBR.isAvailable||message.storageKey==="tgm-calendar.project."+OBR.room.id)refresh();});
  const offScene=obr.isAvailable&&obr.isReady?subscribeSceneReady(()=>{setPreview(null);refresh();}):()=>{};
  return()=>{active=false;off();offScene();if(timer!==undefined)clearTimeout(timer);};
 },[gm,enabled,language,view,obr.isAvailable,obr.isReady]);
 const derived=preview?deriveEnvironment(preview.climate,defaultSolarHours(preview.climate.seasonId)):null;
 const clock=preview?String(preview.climate.hour).padStart(2,"0")+":"+String(preview.climate.minute).padStart(2,"0"):"";
 const unknown=t("environment.unknown");
 return <EnvironmentDraftContext.Provider value={drafts.register}><div className="core-ws environment-ws" data-ui-scroll-view={view+"-"+subView}>
  <header className="core-ws-heading"><div><h1>{t("dashboard.nav.environment")}</h1><p>{t("environment.ui.subtitle")}</p></div><CloudSun size={22} aria-hidden="true"/></header>
  {!roleKnown?<p role="status">{t("environment.loading")}</p>:<>
   <SectionTabs<View> className="env-tabs" label={t("environment.ui.sections")} value={view} items={views.map(id=>{const Icon=TAB_ICONS[id];return {id,label:t("environment.ui."+id),icon:<Icon size={15}/>};})} onChange={id=>navigate(id===view,()=>setView(id))}/>
   {gm&&drafts.decision!=="allow"&&<p className="env-draft-notice" role="status">{drafts.decision==="busy"?<Save size={15} aria-hidden="true"/>:<AlertTriangle size={15} aria-hidden="true"/>}{tr(drafts.decision==="busy"?"savingNavigation":"unsavedNavigation")}</p>}
   {view==="scene"&&<>
    {gm&&<SectionTabs className="env-subtabs" label={tr("scene")} value={activeSceneView} items={subItems(SCENE_VIEWS)} onChange={id=>navigate(id===activeSceneView,()=>setSceneView(id))}/>}
    {activeSceneView==="overview"&&<>
     <EnvironmentOverview obr={obr} gm={gm}/>
     {gm&&<>
      <section className="env-shortcuts" aria-label={tr("quickActions")}>
       {([["weather",CloudRain],["solar",Sun],["events",Sparkles],["presets",Library]] as const).map(([id,Icon])=><button type="button" className="core-ws-tool" key={id} onClick={()=>navigate(false,()=>{if(id==="presets"){setAmbienceView("presets");setView("ambiences");}else setSceneView(id);})}><span className="core-ws-tool-icon"><Icon size={20}/></span><span className="core-ws-tool-copy"><strong>{tr("nav."+id)}</strong><small>{tr("quick."+id)}</small></span><ArrowRight size={14} className="core-ws-arrow"/></button>)}
      </section>
      <EnvironmentDisclosure label={tr("quickMore")}><section className="env-shortcuts" aria-label={tr("quickMore")}>{([["zones",Layers],["diagnostic",Activity]] as const).map(([id,Icon])=><button type="button" className="core-ws-tool" key={id} onClick={()=>navigate(false,()=>{if(id==="zones"){setView("map");}else{setSettingsView("diagnostic");setView("settings");}})}><span className="core-ws-tool-icon"><Icon size={20}/></span><span className="core-ws-tool-copy"><strong>{tr("nav."+id)}</strong><small>{tr("quick."+id)}</small></span></button>)}</section></EnvironmentDisclosure>
      <section className="core-ws-surface core-ws-section env-calendar-card">
       <h2><CalendarDays size={16}/>{t("environment.calendar")}</h2>
       {!enabled?<p>{t("environment.disabled")}</p>:!preview||!derived?<p role="status">{t("environment."+status)}</p>:<>
        <div className="env-calendar-hero"><Clock size={23} aria-hidden="true"/><strong>{clock}</strong><span>{t("environment.phase."+derived.phase)} · {preview.season??unknown}</span></div>
        <div className="env-summary-grid">
         <div><span><CloudSun size={15}/>{t("environment.weather")}</span><strong>{preview.weather??unknown}</strong><small>{preview.biome}</small></div>
         <div><span><Thermometer size={15}/>{t("environment.temperature")}</span><strong>{preview.climate.temperature===undefined?unknown:preview.climate.temperature+" °C"}</strong><small><Wind size={12}/>{preview.climate.windSpeed===undefined?unknown:preview.climate.windSpeed+" km/h "+(preview.climate.windDirection??"")}</small></div>
        </div>
        <EnvironmentDisclosure label={tr("calendarDetails")}><dl><dt>{t("environment.cycle.calendarLight")}</dt><dd>{t("environment.light."+derived.light)}</dd><dt>{t("environment.effects")}</dt><dd>{derived.effects.map(effect=>t("environment.effect."+effect)).join(", ")||t("environment.none")}</dd></dl></EnvironmentDisclosure>
       </>}
      </section>
     </>}
    </>}
    {gm&&activeSceneView==="weather"&&<EnvironmentWeatherPanel obr={obr} gm={gm} suggested={derived?.effects??[]} calendarEnabled={enabled}/>}
    {gm&&activeSceneView==="solar"&&<EnvironmentSolarPanel obr={obr} gm={gm} calendarEnabled={enabled} preview={preview}/>}
    {gm&&activeSceneView==="events"&&<EnvironmentFxPanel obr={obr} gm={gm} calendarEnabled={enabled} preview={preview}/>}
   </>}
   {view==="map"&&gm&&<>
    <EnvironmentZonesPanel obr={obr}/>
   </>}
   {view==="ambiences"&&gm&&<>
    <SectionTabs className="env-subtabs" label={tr("ambiences")} value={ambienceView} items={subItems(AMBIENCE_VIEWS)} onChange={id=>navigate(id===ambienceView,()=>setAmbienceView(id))}/>
    {ambienceView==="presets"?<EnvironmentAmbiencePanel obr={obr} calendarEnabled={enabled}/>:<EnvironmentContextPanel obr={obr} gm={gm}/>}
   </>}
   {view==="settings"&&<>
    <SectionTabs className="env-subtabs" label={tr("settings")} value={activeSettingsView} items={subItems(gm?SETTINGS_VIEWS:SETTINGS_VIEWS.filter(id=>id==="display"||id==="compatibility"))} onChange={id=>navigate(id===activeSettingsView,()=>setSettingsView(id))}/>
    {activeSettingsView==="display"&&<EnvironmentLocalSettings/>}
    {activeSettingsView==="compatibility"&&<EnvironmentFogCompatibility obr={obr} gm={gm}/>}
    {gm&&activeSettingsView==="diagnostic"&&<EnvironmentDiagnostics obr={obr}/>}
    {gm&&activeSettingsView==="laboratory"&&<section className="core-ws-surface core-ws-section"><h2><FlaskConical size={16} aria-hidden="true"/>{tr("nav.laboratory")}</h2><p>{tr("laboratoryHelp")}</p><EnvironmentSpatialPreview/></section>}
   </>}
   {gm&&<p className="env-footer-note">{tr("draftScope")}</p>}
  </>}
 </div></EnvironmentDraftContext.Provider>;
}
