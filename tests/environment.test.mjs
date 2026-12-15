import test from "node:test";
import assert from "node:assert/strict";
import {deriveEnvironment,evaluateVision} from "../src/features/environment/environmentModel.ts";
const climate={absoluteDay:1,hour:12,minute:0,biomeId:"temperate",weatherState:"storm"};
const base={system:"PF2E",sense:"normal",light:"dim",distance:30,range:60,blocked:false,blinded:false,magicalDarkness:false};
test("calendar phases, weather and underground suppression",()=>{
 assert.deepEqual(deriveEnvironment(climate),{phase:"day",light:"bright",effects:["rain","wind","lightning"]});
 assert.equal(deriveEnvironment({...climate,hour:5}).phase,"dawn");
 assert.equal(deriveEnvironment({...climate,hour:18}).phase,"dusk");
 assert.equal(deriveEnvironment({...climate,hour:22}).light,"dark");
 assert.deepEqual(deriveEnvironment({...climate,biomeId:"cave"}),{phase:"indoor",light:"dark",effects:[]});
 assert.deepEqual(deriveEnvironment({...climate,weatherState:"unknown"}).effects,[]);
});
test("PF2E senses, obstacles, blindness and magical darkness",()=>{
 assert.equal(evaluateVision(base).visibility,"concealed");
 assert.equal(evaluateVision({...base,sense:"lowLight"}).visibility,"clear");
 assert.equal(evaluateVision({...base,sense:"lowLight",light:"dark"}).visibility,"blocked");
 assert.deepEqual(evaluateVision({...base,sense:"darkvision",light:"dark",distance:500}),{visibility:"clear",render:"grey"});
 assert.equal(evaluateVision({...base,sense:"darkvision",blocked:true}).visibility,"blocked");
 assert.equal(evaluateVision({...base,sense:"greaterDarkvision",blinded:true}).visibility,"blocked");
 assert.equal(evaluateVision({...base,sense:"darkvision",magicalDarkness:true}).visibility,"blocked");
 assert.equal(evaluateVision({...base,sense:"greaterDarkvision",magicalDarkness:true}).visibility,"clear");
});
test("D&D 5e 2014 darkvision has a range and treats darkness as dim",()=>{
 const input={...base,system:"DND5E",sense:"darkvision",light:"dark"};
 assert.deepEqual(evaluateVision(input),{visibility:"obscured",render:"grey"});
 assert.equal(evaluateVision({...input,distance:61}).visibility,"blocked");
 assert.equal(evaluateVision({...input,light:"dim"}).visibility,"clear");
 assert.equal(evaluateVision({...input,light:"dim",distance:61}).visibility,"obscured");
 assert.equal(evaluateVision({...input,distance:NaN}).visibility,"blocked");
});

import {parseWeather,emptyWeather,calendarWeather,qualityOf} from "../src/features/environment/weatherSceneModel.ts";
test("weather projection is bounded, versioned and rejects untrusted input",()=>{
 assert.deepEqual(parseWeather({v:1,kinds:["rain","wind"],intensity:80}),{v:1,kinds:["rain","wind"],intensity:80});
 for(const value of [{v:2,kinds:["rain"],intensity:50},{v:1,kinds:["rain","rain"],intensity:50},{v:1,kinds:["heat"],intensity:50},{v:1,kinds:["rain"],intensity:101},{v:1,kinds:["rain","snow","wind","fog"],intensity:50}])assert.deepEqual(parseWeather(value),emptyWeather());
 assert.deepEqual(calendarWeather(["rain","wind","lightning","ash"]),["rain","wind","embers"]);
 assert.equal(qualityOf("bad"),"medium");
});

import {projectCalendarWeather} from "../src/features/environment/calendarWeatherProjection.ts";
import {weatherFrame,blendWeatherFrames} from "../src/features/environment/weatherRenderFrame.ts";
import {manualWeather} from "../src/features/environment/weatherSceneModel.ts";
test("automatic calendar projection is compact, deterministic and uses wind direction and precipitation",()=>{
 const wet={...climate,weatherState:"heavyRain",rain:20,windSpeed:73,windDirection:"W"};
 const state=projectCalendarWeather(wet,"gm1");
 assert.deepEqual(state,{v:1,kinds:["rain"],intensity:100,auto:{owner:"gm1"},levels:{rain:100},wind:75,direction:90});
 assert.equal(projectCalendarWeather({...wet,rain:1},"gm1").intensity,25);
 assert.equal(projectCalendarWeather({...wet,windSpeed:74},"gm1").wind,75);
 const cave=projectCalendarWeather({...wet,biomeId:"cave"},"gm1");
 assert.deepEqual(cave.kinds,[]);assert.equal(cave.intensity,0);
 assert.equal(manualWeather(state).auto,undefined);assert.equal(manualWeather(state).direction,90);
 assert.deepEqual(parseWeather({...state,auto:{owner:""}}),emptyWeather());
 assert.deepEqual(parseWeather({...state,wind:151}),emptyWeather());
 assert.deepEqual(parseWeather({...state,levels:{snow:50}}),emptyWeather());
});
test("local transitions fade while respecting the three-layer limit and keep motion finite",()=>{
 const from=weatherFrame({v:1,kinds:["rain","wind","fog"],intensity:50,wind:75,direction:90});
 const to=weatherFrame({v:1,kinds:["snow","wind","clouds"],intensity:90,wind:150,direction:270});
 assert.equal(from.find(x=>x.kind==="rain").angle,150);
 assert.equal(from.find(x=>x.kind==="wind").angle,90);
 assert.equal(to.find(x=>x.kind==="wind").speed, .5+150/65);
 for(let i=0;i<=12;i++){const frame=blendWeatherFrames(from,to,i/12);assert.ok(frame.length<=3);assert.ok(frame.every(x=>x.opacity>=0&&x.opacity<=1&&x.intensity>=0&&x.intensity<=100));}
 assert.deepEqual(blendWeatherFrames(from,to,0),from);assert.deepEqual(blendWeatherFrames(from,to,1),to);
 assert.equal(blendWeatherFrames(from,to,.5).length,1);
 assert.equal(blendWeatherFrames(from,to,.5)[0].intensity,70);
});

import {emptySolar,parseSolar,defaultSolarHours,solarHours,deriveSolar,updateSolarHours,blendSolar} from "../src/features/environment/solarModel.ts";
test("solar profiles use stable IDs and support bounded custom seasons",()=>{
 assert.deepEqual(defaultSolarHours("winter"),{sunrise:8,sunset:16});
 assert.deepEqual(defaultSolarHours("summer"),{sunrise:5,sunset:21});
 assert.deepEqual(defaultSolarHours("my-season"),{sunrise:6,sunset:18});
 const state=updateSolarHours(emptySolar(),"my-season",{sunrise:4,sunset:20});
 assert.equal(solarHours(state,"my-season").sunrise,4);
 assert.equal(updateSolarHours(state,"my-season",{sunrise:15,sunset:16}),null);
 assert.deepEqual(parseSolar({...state,mode:"auto",owner:""}),emptySolar());
 assert.deepEqual(parseSolar({...state,grade:{brightness:2}}),emptySolar());
 assert.deepEqual(parseSolar(state),state);
});
test("solar illumination follows time, season, weather, moons and underground",()=>{
 const state={...emptySolar(),mode:"auto",owner:"gm1"};
 const day={...climate,weatherState:"clear",seasonId:"summer",hour:7,moonIllumination:0};
 assert.equal(deriveSolar(state,day).phase,"day");
 assert.equal(deriveSolar(state,{...day,seasonId:"winter"}).phase,"dawn");
 const noon={...day,hour:12};
 assert.equal(deriveSolar(state,noon).brightness,1);
 assert.ok(deriveSolar(state,{...noon,weatherState:"storm"}).brightness<1);
 const night={...day,hour:23};
 assert.equal(deriveSolar(state,night).phase,"night");
 assert.ok(deriveSolar(state,{...night,moonIllumination:100}).brightness>deriveSolar(state,night).brightness);
 assert.equal(deriveSolar({...state,moons:false},{...night,moonIllumination:100}).brightness,deriveSolar(state,night).brightness);
 assert.equal(deriveSolar(state,{...noon,biomeId:"cave"}).phase,"indoor");
 assert.equal(deriveSolar({...state,indoor:true},noon).phase,"indoor");
 const a=deriveSolar(state,night),b=deriveSolar(state,noon);
 assert.ok(blendSolar(a,b,.5).brightness>a.brightness&&blendSolar(a,b,.5).brightness<b.brightness);
 assert.ok([a,b].every(g=>g.tint.every(x=>x>=0&&x<=1)));
});

test("solar mode and phase reject non-string coercions",()=>{assert.deepEqual(parseSolar({...emptySolar(),mode:["manual"]}),emptySolar());assert.deepEqual(parseSolar({...emptySolar(),grade:{brightness:1,tint:[1,1,1],saturation:1,phase:["day"],moon:0}}),emptySolar());});

import {emptyZones,parseZones,createZone,makeDragShape,makePolygon,moveZone,zoneAt,MAX_ZONES} from "../src/features/environment/zoneModel.ts";
import {weatherMask,lightMasks} from "../src/features/environment/zoneMasks.ts";
test("zones validate bounded geometry and reject invalid polygons",()=>{
 assert.deepEqual(makeDragShape("rect",{x:10,y:15},{x:0,y:0}),{k:"rect",x:0,y:0,w:10,h:15});
 assert.deepEqual(makeDragShape("circle",{x:0,y:0},{x:3,y:4}),{k:"circle",x:0,y:0,r:5});
 assert.equal(makePolygon([{x:0,y:0},{x:1,y:1},{x:2,y:2}]),null);
 assert.equal(makePolygon(Array.from({length:33},(_,i)=>({x:i,y:i*i}))),null);
 let state=emptyZones();
 for(let i=0;i<MAX_ZONES;i++)state=createZone(state,"id"+i,"Zone "+i,{k:"rect",x:0,y:0,w:10,h:10});
 assert.equal(createZone(state,"extra","Extra",{k:"circle",x:0,y:0,r:4}),null);
 assert.deepEqual(parseZones(state),state);
 assert.deepEqual(parseZones({...state,zones:[...state.zones,state.zones[0]]}),emptyZones());
});
test("last explicit zone wins per dimension; shader masks use validated shapes only",()=>{
 let state=createZone(emptyZones(),"a","A",{k:"rect",x:0,y:0,w:20,h:20});
 state=createZone(state,"b","B",{k:"circle",x:10,y:10,r:4});
 state.zones[0].light="dark";state.zones[1].weather="fog";
 assert.deepEqual(zoneAt(state,{x:10,y:10}),{weather:"fog",light:"dark"});
 assert.deepEqual(zoneAt(state,{x:1,y:1}),{weather:"none",light:"dark"});
 assert.deepEqual(zoneAt(state,{x:50,y:50}),{weather:"inherit",light:"inherit"});
 assert.equal(zoneAt(moveZone(state,"b",-1),{x:10,y:10}).weather,"none");
 assert.match(weatherMask(state),/1\.0 - z0\(p\)/);
 assert.match(weatherMask(state,"fog"),/z1\(p\)/);
 assert.equal(lightMasks(state).zones.length,1);
 state.zones[1].enabled=false;
 assert.equal(zoneAt(state,{x:10,y:10}).weather,"none");
 assert.match(weatherMask(state,"fog"),/return clamp\(0\.0/);
});
