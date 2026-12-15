import OBR from "@owlbear-rodeo/sdk";
import {getStorageScope} from "../calendar/vendor/obr/roomScope";
import {sanitizeCalendarProject} from "../calendar/vendor/importExport/calendarImportExport";
import {getCurrentMoonPhases} from "../calendar/vendor/calendar/moonLogic";
import {getCurrentSeason} from "../calendar/vendor/calendar/seasonsLogic";
import {getCurrentWeather} from "../calendar/vendor/calendar/weatherLogic";
import {getWeatherStateLabel} from "../calendar/vendor/calendar/weatherAdvancedSettings";
import {getCurrentWeatherBiomeDefinition} from "../calendar/vendor/calendar/weather/biomes";
import {t} from "../calendar/vendor/i18n/messages";
import type {CalendarClimate} from "./environmentModel";
export type ClimatePreview={climate:CalendarClimate;season?:string;biome:string;weather?:string};
export async function readCalendarClimate(locale:"fr"|"en"):Promise<ClimatePreview|null>{
 if(OBR.isAvailable&&(!OBR.isReady||await OBR.player.getRole()!=="GM"))return null;
 const scope=await getStorageScope();
 if(OBR.isAvailable&&(OBR.room.id!==scope.id||await OBR.player.getRole()!=="GM"))return null;
 const raw=localStorage.getItem(scope.storageKey);
 if(!raw)return null;
 const valid=sanitizeCalendarProject(JSON.parse(raw));
 if(!valid.ok)return null;
 const project=valid.project;
 const season=getCurrentSeason(project),biome=getCurrentWeatherBiomeDefinition(project),weather=getCurrentWeather(project);
 return {climate:{...project.currentTime,biomeId:biome.id,seasonId:season?.id,weatherState:weather?.state,temperature:weather?.temperature,windSpeed:weather?.windSpeed,windDirection:weather?.windDirection,rain:weather?.rain,moonIllumination:Math.min(100,getCurrentMoonPhases(project).reduce((sum,{phase})=>sum+phase.illumination,0))},
 season:season?.name,biome:t(locale,biome.nameKey),weather:weather?.state?getWeatherStateLabel(project,weather.state,locale):undefined};
}
