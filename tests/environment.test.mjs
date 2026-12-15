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
