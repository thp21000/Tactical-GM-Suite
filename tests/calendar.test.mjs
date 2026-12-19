import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
let server;
const base="/src/features/calendar/vendor/";
const load=p=>server.ssrLoadModule(base+p);
before(async()=>{server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,ws:false},appType:"custom"});});
after(async()=>{await server?.close();});
test("custom calendar crosses midnight, month and year boundaries",async()=>{
 const {addMinutes,absoluteDayToCalendarDate,calendarDateToAbsoluteDay}=await load("calendar/dateEngine.ts");
 const {createDefaultCalendarProject}=await load("storage/calendarStorage.ts");
 const p=createDefaultCalendarProject(),s=p.calendarSystem;
 const end=calendarDateToAbsoluteDay({year:s.startYear,monthId:s.months.at(-1).id,dayOfMonth:s.months.at(-1).days,hour:23,minute:59},s);
 const next=absoluteDayToCalendarDate(addMinutes(end,1),s);
 assert.equal(next.year,s.startYear+1);assert.equal(next.monthId,s.months[0].id);assert.equal(next.dayOfMonth,1);
});
test("calendar storage roundtrip and original JSON schema",async()=>{
 const {createDefaultCalendarProject}=await load("storage/calendarStorage.ts");
 const {sanitizeCalendarProject,importCalendarProject}=await load("importExport/calendarImportExport.ts");
 const p=createDefaultCalendarProject();p.name="Kingmaker";
 assert.equal(sanitizeCalendarProject(JSON.parse(JSON.stringify(p))).ok,true);
 assert.equal(importCalendarProject('{"id":"invalid"}',p).ok,false);
 const {CALENDAR_CONFIGURATION_KIND,CALENDAR_CUSTOM_EXPORT_KIND}=await load("calendar/calendarConfigurationFile.ts");
 assert.equal(CALENDAR_CONFIGURATION_KIND,"calendar-obr.configuration");assert.equal(CALENDAR_CUSTOM_EXPORT_KIND,"calendar-obr.custom-export");
});
test("public snapshot excludes GM-only lunar events and descriptions",async()=>{
 const {createDefaultCalendarProject}=await load("storage/calendarStorage.ts");
 const {createPublicCalendarTodaySnapshot}=await load("obr/publicSnapshot.ts");
 const p=createDefaultCalendarProject(),moon=p.moons[0];p.currentTime.hour=20;
 p.moonEvents=[{id:"private",name:"GM_SECRET_NAME",summary:"GM_SECRET_SUMMARY",moonId:moon.id,phaseId:"new",visibility:"gm",enabled:true,notifyOnTrigger:true,status:"active",gmDescription:"GM_SECRET_DESCRIPTION"},{id:"public",name:"Public",summary:"Visible",moonId:moon.id,phaseId:"new",visibility:"players",enabled:true,notifyOnTrigger:true,status:"active",gmDescription:"GM_SECRET_DESCRIPTION",playerDescription:"Public description"}];
 const snapshot=createPublicCalendarTodaySnapshot(p,1);
 assert.ok(!JSON.stringify(snapshot).includes("GM_SECRET"));
 assert.ok(snapshot.moonEventsToday.some(e=>e.id==="public"));
});
test("weather simulation preserves the source and computes hourly rows",async()=>{
 const {createDefaultCalendarProject}=await load("storage/calendarStorage.ts");
 const {runWeatherSimulation}=await load("calendar/weatherSimulation.ts");
 const p=createDefaultCalendarProject(),before=JSON.stringify(p);
 const result=runWeatherSimulation(p,{startAbsoluteDay:0,durationDays:2,biomeId:"coast",seed:"test-seed"});
 assert.equal(result.rows.length,48);assert.equal(JSON.stringify(p),before);
});

test("public projection omits disabled today and month sections",async()=>{
 const {createDefaultCalendarProject}=await load("storage/calendarStorage.ts");
 const {createPublicCalendarTodaySnapshot}=await load("obr/publicSnapshot.ts");
 const {normalizePlayerViewSettings}=await load("calendar/playerViewSettings.ts");
 const p=createDefaultCalendarProject();p.uiSettings.playerView=normalizePlayerViewSettings({enabledTabs:{today:true,month:false},today:{showMoons:false,showWeather:false,showBiome:false,showSeason:false,showEvents:false,showDayNotes:false,showHourlyForecast:false}});
 const s=createPublicCalendarTodaySnapshot(p,1);assert.equal(s.month,undefined);assert.equal(s.weather,undefined);assert.equal(s.season,undefined);assert.deepEqual(s.moons,[]);assert.deepEqual(s.dayNotesToday,[]);assert.deepEqual(s.eventsToday,[]);assert.equal(s.weatherBiome.name,"");
});

test("automatic calendar minute progresses the actual project across midnight without mutating input",async()=>{
 const {createDefaultCalendarProject}=await load("storage/calendarStorage.ts");
 const {advanceCalendarMinute}=await load("calendar/advanceCalendarMinute.ts");
 const p=createDefaultCalendarProject();p.currentTime={absoluteDay:0,hour:23,minute:59};
 const before=JSON.stringify(p),result=advanceCalendarMinute(p);
 assert.deepEqual(result.project.currentTime,{absoluteDay:1,hour:0,minute:0});
 assert.equal(JSON.stringify(p),before);assert.ok(Array.isArray(result.notifications));
});

test("calendar phase jump advances actual time across midnight using calendar lifecycle",async()=>{
 const {createDefaultCalendarProject}=await load("storage/calendarStorage.ts");
 const {advanceCalendarTime}=await load("calendar/advanceCalendarMinute.ts");
 const p=createDefaultCalendarProject();p.currentTime={absoluteDay:0,hour:23,minute:50};
 const before=JSON.stringify(p),result=advanceCalendarTime(p,340);
 assert.deepEqual(result.project.currentTime,{absoluteDay:1,hour:5,minute:30});
 assert.equal(JSON.stringify(p),before);assert.equal(advanceCalendarTime(p,0).project,p);
 assert.throws(()=>advanceCalendarTime(p,-1));
});
