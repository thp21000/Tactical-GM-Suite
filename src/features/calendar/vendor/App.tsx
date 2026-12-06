import { useEffect, useMemo, useRef, useState } from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useRememberedChoice} from "../../../shared/hooks/useRememberedUi";
import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {createDefaultCalendarProject} from "./storage/calendarStorage";
import type { CalendarDate, CalendarProject, LocaleCode } from "./domain/types";
import type { CalendarNotification } from "./calendar/notifications";
import { processAutomaticEventNotifications, type AutomaticEventNotificationEffect } from "./calendar/automaticEventNotifications";
import { absoluteDayToCalendarDate } from "./calendar/dateEngine";
import { t } from "./i18n/messages";
import { EventsView } from "./components/EventsView";
import { MonthView } from "./components/MonthView";
import { SettingsView } from "./components/SettingsView";
import { TodayView } from "./components/TodayView";
import { PlayerView } from "./components/PlayerView";
import { EmptyState, SectionCard } from "./components/ui";
import { appShellStyle, tabButtonStyle, tabsGridStyle } from "./components/ui/styles";
import { getStorageScope, type StorageScope } from "./obr/roomScope";
import { getViewerRole, type ViewerRole } from "./obr/playerRole";
import { loadCalendarProject, resetCalendarProject, saveCalendarProject } from "./storage/calendarStorage";
import { subscribeCalendarProjectUpdates } from "./storage/projectSync";
import {subscribePublicCalendar,type PublicCalendarState} from "./obr/publicSync";
import { SceneWeatherModalView } from "./components/SceneWeatherManagementPopup";
import { NotificationModalView } from "./components/notifications/NotificationModalView";
import { openLocalPopupNotification, sendPopupNotificationToPlayers } from "./obr/popupNotifications";

export const App = ({modalView=null}:{modalView?:string|null}) => {
  const {language}=useAppPreferences();
  const locale:LocaleCode=language==='en'?'en':'fr';
  const [loadError,setLoadError]=useState(false);
  const [retry,setRetry]=useState(0);
  const roleRef=useRef<ViewerRole|null>(null);
  const [scope, setScope] = useState<StorageScope | null>(null);
  const [project, setProject] = useState<CalendarProject | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [viewerRole, setViewerRole] = useState<ViewerRole | null>(null);
  const [publicState,setPublicState]=useState<PublicCalendarState>({snapshot:null,index:null,waiting:false});
  const [pendingCreateEventDate, setPendingCreateEventDate] = useState<CalendarDate | null>(null);
  const [pendingMonthSelectedDate, setPendingMonthSelectedDate] = useState<CalendarDate | null>(null);
  const [pendingEditEventId, setPendingEditEventId] = useState<string | null>(null);
  const projectRef = useRef<CalendarProject | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const isModalView = modalView === "scene-weather" || modalView === "scene-weather-confirm" || modalView === "notification";

  const getProjectDateLabel = (sourceProject: CalendarProject): string => {
    const date = absoluteDayToCalendarDate(sourceProject.currentTime, sourceProject.calendarSystem);
    return `${date.weekdayName ?? ""} ${date.dayOfMonth} ${date.monthName} ${date.year}`.trim();
  };

  const sendAutomaticEventNotification = (sourceProject: CalendarProject, effect: AutomaticEventNotificationEffect): void => {
    const event = effect.event;
    const isWeather = effect.type === "weather";
    const date = getProjectDateLabel(sourceProject);
    if (effect.channel === "gm") {
      void openLocalPopupNotification({
        type: effect.type,
        audience: "gm",
        title: t(sourceProject.locale, isWeather ? "automaticNotifications.weatherGmTitle" : "automaticNotifications.moonGmTitle").replace("{name}", event.name),
        body: event.gmDescription?.trim() || event.summary || event.name,
        date,
        icon: event.icon,
        summary: event.summary,
        gmDescription: event.gmDescription
      }).catch(error=>console.warn("[TGM Calendar notification]",error));
      return;
    }

    void sendPopupNotificationToPlayers({
      type: effect.type,
      audience: "players",
      title: event.name,
      body: event.playerDescription?.trim() || event.summary || event.name,
      date,
      icon: event.icon,
      summary: event.summary,
      playerDescription: event.playerDescription
    }).catch(error=>console.warn("[TGM Calendar notification]",error));
  };

  useEffect(() => {
    let active=true, generation=0, stopUpdates:(()=>void)|undefined, stopSnapshot:(()=>void)|undefined, stopRole:(()=>void)|undefined;
    const init=async(role:ViewerRole)=>{
      const run=++generation;
      roleRef.current=role;
      stopUpdates?.();stopSnapshot?.();setScope(null);setProject(null);setViewerRole(null);setPublicState({snapshot:null,index:null,waiting:false});setLoadError(false);
      try{
        const resolved=await getStorageScope();
        if(!active||run!==generation)return;
        // Never read a GM's private calendar in a player surface, even on a shared browser.
        const loaded=role==="gm"?loadCalendarProject(resolved.storageKey):createDefaultCalendarProject();
        if(role==="gm"&&!isModalView&&localStorage.getItem(resolved.storageKey)===null){
          const result=saveCalendarProject({...loaded,locale},resolved.storageKey);
          if(!result.ok)throw Error(result.error);
        }
        projectRef.current=loaded;setProject(loaded);setScope(resolved);setViewerRole(role);
        if(role==="gm"){
          stopUpdates=subscribeCalendarProjectUpdates(message=>{
            if(!active||run!==generation||message.storageKey!==resolved.storageKey)return;
            const next=loadCalendarProject(resolved.storageKey);
            projectRef.current=next;setProject(next);
          });
        }else if(!isModalView){
          stopSnapshot=subscribePublicCalendar(resolved.id,state=>{if(active&&run===generation)setPublicState(state);});
        }
      }catch(error){if(active&&run===generation){console.warn("[TGM Calendar load]",error);setLoadError(true);}}
    };
    void getViewerRole().then(role=>{
      if(!active)return;
      if(OBR.isAvailable)stopRole=OBR.player.onChange(player=>{const next=player.role==="GM"?"gm":"player";if(next!==roleRef.current)void init(next);});
      void init(role);
    }).catch(()=>{if(active)setLoadError(true);});
    return()=>{active=false;generation++;roleRef.current=null;stopUpdates?.();stopSnapshot?.();stopRole?.();};
  },[retry,isModalView]);

  const [activeTab,setActiveTab]=useRememberedChoice("calendar/activeTab/"+(scope?.id??"loading"),project?.uiSettings.activeTab??"today",["today","month","events","settings","player"] as const);
  const displayProject=useMemo(()=>project?{...project,locale,uiSettings:{...project.uiSettings,activeTab}}:null,[project,locale,activeTab]);
  const localizedSnapshot=useMemo(()=>publicState.snapshot?{...publicState.snapshot,locale}:null,[publicState.snapshot,locale]);
  if(loadError)return <div role="alert" style={appShellStyle}>{t(locale,"integration.error")} <button type="button" onClick={()=>setRetry(n=>n+1)}>{t(locale,"integration.retry")}</button></div>;
  if(!scope||!project||!displayProject||!viewerRole)return <div ref={contentRef} style={appShellStyle}>{t(locale,"integration.loading")}</div>;
  // Interface language follows the Suite; stored campaign names and notes stay unchanged.
  const storedProject=project;
  const updateProject=(nextProject:CalendarProject)=>{
    if(roleRef.current!=="gm")return;
    const previousProject=projectRef.current??storedProject;
    const processed=processAutomaticEventNotifications(previousProject,{...nextProject,locale,uiSettings:{...nextProject.uiSettings,activeTab:previousProject.uiSettings.activeTab}});
    const result=saveCalendarProject(processed.project,scope.storageKey);
    if(!result.ok){setSaveError(result.error);return;}
    projectRef.current=processed.project;setProject(processed.project);setSaveError(null);
    processed.effects.forEach(effect=>sendAutomaticEventNotification(processed.project,effect));
  };

  if (isModalView) {
    if (modalView === "notification") return <NotificationModalView project={displayProject} viewerRole={viewerRole}/>;
    if (viewerRole !== "gm") return <div style={appShellStyle}><SectionCard><EmptyState text={t(locale,"sceneWeather.gmOnly")}/></SectionCard></div>;
    return <SceneWeatherModalView project={displayProject} onProjectUpdate={updateProject} mode={modalView === "scene-weather-confirm" ? "confirm" : "menu"} />;
  }


  const handleOpenNotification = (notification: CalendarNotification) => {
    if (notification.type === "event" || notification.type === "eventReminder") {
      setPendingEditEventId(notification.sourceId);
      setActiveTab("events");
      return;
    }
    if (notification.type === "moon") {
      setActiveTab("settings");
      return;
    }
    if (notification.type === "weather") {
      setActiveTab("today");
    }
  };

  const handleReset=()=>{
    if(roleRef.current!=="gm")return;
    try{const reset=resetCalendarProject(scope.storageKey);projectRef.current=reset;setProject(reset);setSaveError(null);}
    catch(error){setSaveError(String(error));}
  };

  return <div className="tgm-calendar-module">
    <div ref={contentRef} style={appShellStyle}>
      {saveError?<p role="alert">{t(locale,"integration.saveError")}: {saveError}</p>:null}
      {viewerRole === "gm" ? <>
      <div style={tabsGridStyle}>
        <button type="button" onClick={() => setActiveTab("today")} style={tabButtonStyle(displayProject.uiSettings.activeTab === "today")}>{t(locale, "nav.today")}</button>
        <button type="button" onClick={() => setActiveTab("month")} style={tabButtonStyle(displayProject.uiSettings.activeTab === "month")}>{t(locale, "nav.month")}</button>
        <button type="button" onClick={() => setActiveTab("events")} style={tabButtonStyle(displayProject.uiSettings.activeTab === "events")}>{t(locale, "nav.events")}</button>
        <button type="button" onClick={() => setActiveTab("settings")} style={tabButtonStyle(displayProject.uiSettings.activeTab === "settings")}>{t(locale, "nav.settings")}</button>
        <button type="button" onClick={() => setActiveTab("player")} style={tabButtonStyle(displayProject.uiSettings.activeTab === "player")}>{t(locale, "nav.player")}</button>
      </div>
      {displayProject.uiSettings.activeTab === "month" ? <MonthView project={displayProject} onProjectUpdate={updateProject} initialSelectedDate={pendingMonthSelectedDate} /> : displayProject.uiSettings.activeTab === "events" ? <EventsView project={displayProject} onProjectUpdate={updateProject} initialCreateDate={pendingCreateEventDate} initialEditEventId={pendingEditEventId} onInitialCreateDateConsumed={() => setPendingCreateEventDate(null)} onInitialEditEventIdConsumed={() => setPendingEditEventId(null)} /> : displayProject.uiSettings.activeTab === "settings" ? <SettingsView project={displayProject} onProjectUpdate={updateProject} saveError={saveError} scope={scope} onReset={handleReset} /> : displayProject.uiSettings.activeTab === "player" ? <PlayerView project={displayProject} /> : <TodayView project={displayProject} onProjectUpdate={updateProject} onReset={handleReset} onOpenNotification={handleOpenNotification} />}
    </> : localizedSnapshot ? <PlayerView project={displayProject} snapshot={localizedSnapshot} /> : <SectionCard>{publicState.index?.dateLabel?<p>{publicState.index.dateLabel}</p>:null}<EmptyState text={t(locale,publicState.index?(publicState.waiting?"integration.syncWaiting":publicState.index.available?"integration.syncUnavailable":"integration.syncTooLarge"):"player.waitingForGmData")}/><button type="button" onClick={()=>setRetry(n=>n+1)}>{t(locale,"integration.retry")}</button></SectionCard>}
    </div>
  </div>;
};