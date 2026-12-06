import {SectionTabs} from "../../../../../shared/components/SectionTabs";
import {t} from "../../i18n/messages";
import type {CalendarProject} from "../../domain/types";
export type EventTabKind="calendar"|"weather"|"moon";
export const EventTypeTabs=({project,activeTab,onChange}:{project:CalendarProject;activeTab:EventTabKind;onChange:(tab:EventTabKind)=>void})=>(
 <SectionTabs label={t(project.locale,"nav.events")} value={activeTab} onChange={onChange} items={[
  {id:"calendar",label:t(project.locale,"events.tabCalendar")+" ("+project.events.length+")"},
  {id:"weather",label:t(project.locale,"events.tabWeather")+" ("+project.weatherEvents.length+")"},
  {id:"moon",label:t(project.locale,"events.tabMoon")+" ("+(project.moonEvents?.length??0)+")"}
 ]}/>
);
