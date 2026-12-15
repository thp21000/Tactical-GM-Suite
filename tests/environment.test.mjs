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
