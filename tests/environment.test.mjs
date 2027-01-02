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
 for(const kind of ["heat","lightning"]){
  const valid={v:1,kinds:[kind],intensity:50};
  assert.deepEqual(parseWeather(valid),valid);
 }
 for(const value of [{v:2,kinds:["rain"],intensity:50},{v:1,kinds:["rain","rain"],intensity:50},{v:1,kinds:["unknownWeather"],intensity:50},{v:1,kinds:["rain"],intensity:101},{v:1,kinds:["rain","snow","wind","fog","sand","clouds","heat"],intensity:50}])assert.deepEqual(parseWeather(value),emptyWeather());
 assert.deepEqual(calendarWeather(["rain","wind","lightning","ash"]),["rain","wind","lightning","embers"]);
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

import {LIGHT_SCENE_KEY,orphanLightIds,emptyLights,parseLights,parseLight,newLight,appendLight,resolveLights,artificialLightAt,combineLight,sharedWallSegments,rayBlocked,MAX_LIGHTS,MAX_NEAR_WALLS} from "../src/features/environment/lightModel.ts";
import {lightShader,lightUniformValues} from "../src/features/environment/lightShader.ts";
test("light sources validate radii and units; physical units require a known scale",()=>{
 const torch={...newLight("a","Torch",{kind:"fixed",x:0,y:0}),unit:"feet",bright:20,outer:40,walls:false};
 const state=appendLight(emptyLights(),torch);
 assert.deepEqual(parseLights(state),state);
 assert.equal(appendLight(state,{...torch,id:"b",bright:41}),null);
 assert.equal(resolveLights(state,[],{dpi:100,rawScale:"unknown"},[]).skipped,1);
 const sources=resolveLights(state,[],{dpi:100,rawScale:"5 ft"},[]).sources;
 assert.equal(sources[0].bright,400);assert.equal(sources[0].outer,800);
 assert.equal(artificialLightAt(sources,{x:400,y:0}),"bright");
 assert.equal(artificialLightAt(sources,{x:600,y:0}),"dim");
 assert.equal(artificialLightAt(sources,{x:801,y:0}),"dark");
 assert.equal(combineLight("dim","bright"),"bright");
 assert.equal(combineLight("bright","dark"),"bright");
 let many=emptyLights();for(let i=0;i<MAX_LIGHTS;i++)many=appendLight(many,{...torch,id:"id"+i});
 assert.equal(appendLight(many,torch),null);
});
test("attached cone follows visible token rotation and ignores hidden or missing carriers",()=>{
 const state=appendLight(emptyLights(),{...newLight("a","Beam",{kind:"token",itemId:"token"}),shape:"cone",direction:0,coneAngle:60,walls:false});
 const carrier={id:"token",position:{x:100,y:100},rotation:90,visible:true};
 const grid={dpi:100,rawScale:"5 ft"};
 const frame=resolveLights(state,[carrier],grid,[]);
 assert.equal(artificialLightAt(frame.sources,{x:200,y:100}),"bright");
 assert.equal(artificialLightAt(frame.sources,{x:100,y:0}),"dark");
 assert.equal(resolveLights(state,[{...carrier,visible:false}],grid,[]).sources.length,0);
 assert.equal(resolveLights(state,[],grid,[]).sources.length,0);
 assert.deepEqual(lightUniformValues(frame.sources).map(u=>u.name),["lp0","lr0","lc0","li0","la0","lt0","lm0","lv0","lo0"]);
 assert.deepEqual(lightUniformValues(frame.sources).find(u=>u.name==="lm0").value,{x:.85,y:1.15});
 assert.match(lightShader(frame.sources).functions,/float light0/);
});
test("native wall geometry stops rays, respects direction and fails closed at budget",()=>{
 const walls=sharedWallSegments([{points:[{x:0,y:-100},{x:0,y:100}],position:{x:50,y:0},scale:{x:1,y:1},rotation:0,visible:true,doubleSided:true}]);
 assert.equal(rayBlocked({x:0,y:0},{x:100,y:0},walls[0]),true);
 assert.equal(rayBlocked({x:0,y:0},{x:40,y:0},walls[0]),false);
 assert.equal(rayBlocked({x:0,y:0},{x:100,y:0},{...walls[0],oneSided:true}),true);
 assert.equal(rayBlocked({x:100,y:0},{x:0,y:0},{...walls[0],oneSided:true}),false);
 const state=appendLight(emptyLights(),newLight("a","Torch",{kind:"fixed",x:0,y:0}));
 const grid={dpi:100,rawScale:"5 ft"};
 const frame=resolveLights(state,[],grid,walls);
 assert.equal(artificialLightAt(frame.sources,{x:100,y:0}),"dark");
 assert.equal(artificialLightAt(frame.sources,{x:0,y:100}),"bright");
 assert.match(lightShader(frame.sources).functions,/rayWall\(origin, p/);
 assert.equal(resolveLights(state,[],grid,Array.from({length:MAX_NEAR_WALLS+1},()=>walls[0])).skipped,1);
 assert.equal(resolveLights(state,[],grid,null).sources.length,0);
});

import {parseVision,defaultVision,readVision,visionProfileKey,rulesAmbientAt,diagnoseVision} from "../src/features/environment/visionProfileModel.ts";
test("vision profiles are system scoped and validate inputs",()=>{
 const dark={...defaultVision(),sense:"darkvision",range:60};
 assert.deepEqual(parseVision(dark,"DND5E"),dark);
 assert.equal(parseVision({...dark,sense:"greaterDarkvision"},"DND5E"),null);
 assert.equal(parseVision({...dark,range:Infinity},"PF2E"),null);
 assert.equal(parseVision({...dark,blinded:"true"},"PF2E"),null);
 const meta={[visionProfileKey("PF2E")]:{...dark,sense:"greaterDarkvision"}};
 assert.equal(readVision(meta,"PF2E").sense,"greaterDarkvision");
 assert.equal(readVision(meta,"DND5E").sense,"normal");
});
test("rules light is independent of visual grades; explicit zone override wins",()=>{
 const day={...emptySolar(),mode:"manual",minute:720};
 const zones=createZone(emptyZones(),"z","room",{k:"rect",x:0,y:0,w:100,h:100});
 zones.zones[0].light="dark";
 const point={x:50,y:50};
 assert.equal(rulesAmbientAt("auto",day,zones,point),"bright");
 zones.zones[0].ruleLight="dim";
 assert.equal(rulesAmbientAt("bright",day,zones,point),"dim");
 assert.equal(parseZones(zones).zones[0].ruleLight,"dim");
 assert.equal(rulesAmbientAt("auto",emptySolar(),emptyZones(),point),null);
});
test("real target diagnosis combines light and senses, refuses unknown inputs",()=>{
 const base={system:"PF2E",profile:defaultVision(),observer:{x:0,y:0},target:{x:100,y:0},grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:emptyZones(),ambient:"dim",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 assert.equal(diagnoseVision(base).result.visibility,"concealed");
 assert.equal(diagnoseVision({...base,profile:{...base.profile,sense:"lowLight"}}).result.visibility,"clear");
 assert.equal(diagnoseVision({...base,ambient:"dark",profile:{...base.profile,sense:"darkvision"}}).result.render,"grey");
 assert.equal(diagnoseVision({...base,ambient:"auto"}).result,null);
 assert.equal(diagnoseVision({...base,walls:null}).result,null);
 assert.equal(diagnoseVision({...base,lights:{sources:[],skipped:1}}).result,null);
 const walls=[{a:{x:50,y:-50},b:{x:50,y:50},oneSided:false}];
 assert.equal(diagnoseVision({...base,walls}).result.visibility,"blocked");
 const lamp=resolveLights(appendLight(emptyLights(),newLight("a","Torch",{kind:"fixed",x:0,y:0})),[],base.grid,[]);
 assert.equal(diagnoseVision({...base,ambient:"auto",lights:lamp}).result.visibility,"clear");
 const dnd={...base,system:"DND5E",ambient:"dark",profile:{...base.profile,sense:"darkvision",range:5}};
 assert.equal(diagnoseVision(dnd).result.visibility,"obscured");
 assert.equal(diagnoseVision({...dnd,target:{x:101,y:0}}).result.visibility,"blocked");
 assert.equal(diagnoseVision({...dnd,grid:{dpi:100,rawScale:"unknown"}}).result,null);
 assert.equal(diagnoseVision({...base,profile:{...base.profile,blinded:true},walls:null}).result.visibility,"blocked");
});

test("invalid observer or target coordinates do not produce a visibility decision",()=>{
 const input={system:"PF2E",profile:defaultVision(),observer:{x:0,y:0},target:{x:NaN,y:1},grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:emptyZones(),ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 const d=diagnoseVision(input);assert.equal(d.result,null);assert.equal(d.effective,null);assert.ok(Number.isNaN(d.distance));
});

import {parseFogCompatibility,protectFog,unknownFog,mergeById} from "../src/features/environment/fogCompatibilityModel.ts";
test("fog protection is conservative and never requires a provider-specific write",()=>{
 const clear={known:true,walls:0,lights:0,fog:false};
 assert.equal(parseFogCompatibility(undefined),"auto");
 assert.equal(protectFog("auto",clear),false);
 assert.equal(protectFog("external",clear),true);
 assert.equal(protectFog("auto",unknownFog()),true);
 for(const signal of [{walls:1},{lights:1},{fog:true}])assert.equal(protectFog("auto",{...clear,...signal}),true);
});
test("local wall records take precedence without importing unrelated items",()=>{
 const shared=[{id:"w1",visible:true},{id:"w2",visible:true}];
 const local=[{id:"w1",visible:false},{id:"w3",visible:true}];
 assert.deepEqual(mergeById(shared,local),[{id:"w1",visible:false},{id:"w2",visible:true},{id:"w3",visible:true}]);
 assert.equal(shared[0].visible,true);
});

import {protectedLightingShader} from "../src/features/environment/protectedLightingShader.ts";
test("protected lighting draws a bounded colored overlay, never samples scene pixels",()=>{
 const zones=createZone(emptyZones(),"z","Room",{k:"rect",x:0,y:0,w:100,h:100});zones.zones[0].light="dark";
 const lights=resolveLights(appendLight(emptyLights(),newLight("a","Torch",{kind:"fixed",x:0,y:0})),[],{dpi:100,rawScale:"5 ft"},[]).sources;
 const shader=protectedLightingShader(zones,lights);
 assert.doesNotMatch(shader,/uniform shader|scene\.eval/);
 assert.match(shader,/return half4\(half3\(glow\),half\(alpha\)\)/);
 assert.match(shader,/peak=max\(peak,e0\)/);
 assert.match(shader,/brightness \+= 0\.32/);
});

import {visualConditions,effectiveVisionProfile,applyVisualConditions} from "../src/features/environment/visionConditionModel.ts";
test("visual conditions derive from canonical IDs and do not overwrite base sense",()=>{
 const profile={...defaultVision(),sense:"darkvision"};
 const blinded=[{id:"b1",conditionId:"blinded"}];
 assert.equal(effectiveVisionProfile(profile,blinded,"PF2E").effective.blinded,true);
 assert.equal(effectiveVisionProfile(profile,[],"PF2E").effective.blinded,false);
 assert.equal(profile.blinded,false);
 assert.equal(effectiveVisionProfile(profile,[{id:"u1",conditionId:"unconscious"}],"DND5E").effective.blinded,true);
 assert.equal(visualConditions("DND5E",[{id:"d",conditionId:"dazzled"}]).dazzled,false);
 assert.equal(visualConditions("PF2E",[{id:"f",conditionId:"frightened"}]).blinded,false);
});
test("visual condition modifiers are observer-specific and preserve blocked visibility",()=>{
 const clear={visibility:"clear",render:"color"},blocked={visibility:"blocked",render:"uncolored"};
 const none=visualConditions("PF2E",[]);
 const dazzled=visualConditions("PF2E",[{id:"d",conditionId:"dazzled"}]);
 const concealed=visualConditions("PF2E",[{id:"c",conditionId:"concealed"}]);
 const invisible=visualConditions("PF2E",[{id:"i",conditionId:"invisible"}]);
 assert.equal(applyVisualConditions(clear,"PF2E",dazzled,none).visibility,"concealed");
 assert.deepEqual(applyVisualConditions(blocked,"PF2E",dazzled,none),blocked);
 assert.deepEqual(applyVisualConditions(clear,"PF2E",none,concealed),clear);
 assert.equal(applyVisualConditions(clear,"PF2E",none,concealed,{applyConcealment:true}).visibility,"concealed");
 assert.deepEqual(applyVisualConditions(clear,"PF2E",none,invisible),blocked);
 assert.deepEqual(applyVisualConditions(clear,"PF2E",none,invisible,{seeInvisible:true}),clear);
 assert.deepEqual(applyVisualConditions(null,"PF2E",none,invisible),blocked);
});
test("temporary sense replacement expires with the exact condition instance",()=>{
 const profile={...defaultVision(),temporary:{sense:"darkvision",range:90,unit:"feet",conditionInstanceId:"effect-1"}};
 assert.deepEqual(parseVision(profile,"DND5E"),profile);
 assert.equal(parseVision({...profile,temporary:{...profile.temporary,range:-1}},"DND5E"),null);
 assert.equal(effectiveVisionProfile(profile,[{id:"effect-1",conditionId:"frightened"}],"DND5E").effective.sense,"darkvision");
 assert.equal(effectiveVisionProfile(profile,[{id:"effect-2",conditionId:"frightened"}],"DND5E").effective.sense,"normal");
 assert.equal(effectiveVisionProfile(profile,[],"DND5E").temporaryActive,false);
 assert.equal(effectiveVisionProfile({...profile,temporary:{sense:"darkvision",range:90,unit:"feet"}},[],"DND5E").temporaryActive,true);
 assert.equal(profile.sense,"normal");
});
test("real diagnosis applies current stats conditions and recovers after removal",()=>{
 const base={system:"PF2E",profile:defaultVision(),observer:{x:0,y:0},target:{x:100,y:0},grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:emptyZones(),ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 assert.equal(diagnoseVision({...base,observerConditions:[{id:"b",conditionId:"blinded"}]}).result.visibility,"blocked");
 assert.equal(diagnoseVision({...base,observerConditions:[{id:"d",conditionId:"dazzled"}]}).result.visibility,"concealed");
 assert.equal(diagnoseVision({...base,targetConditions:[{id:"i",conditionId:"invisible"}]}).result.visibility,"blocked");
 assert.equal(diagnoseVision({...base,targetConditions:[{id:"i",conditionId:"invisible"}],seeInvisible:true}).result.visibility,"clear");
 assert.equal(diagnoseVision(base).result.visibility,"clear");
});

import {defaultZoneFx,parseZoneFx,parseEvent,eventTime,futureEventDelay} from "../src/features/environment/environmentFxModel.ts";
import {fxPlan} from "../src/features/environment/environmentFxShader.ts";
test("environment effects validate and survive legacy zone roundtrip",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:100,h:200});
 assert.equal(parseZones(zones).zones[0].fx,undefined);
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",filter:"frost"};
 assert.deepEqual(parseZones(zones),zones);
 assert.equal(parseZoneFx({...defaultZoneFx(),direction:360}),null);
 assert.equal(parseZoneFx({...defaultZoneFx(),speed:201}),null);
 assert.equal(parseZoneFx({...defaultZoneFx(),fluid:"bad"}),null);
});
test("environment events fade locally and expire, malformed records rejected",()=>{
 const event={v:1,id:"e",kind:"lightning",start:100000,duration:6,intensity:80};
 assert.deepEqual(parseEvent(event),event);
 assert.equal(parseEvent({...event,duration:61}),null);
 assert.equal(parseEvent({...event,zoneId:""}),null);
 assert.equal(eventTime(event,100000).alpha,0);
 assert.equal(eventTime(event,103000).alpha,.8);
 assert.equal(eventTime(event,105250).alpha,.4);
 assert.equal(eventTime(event,106000).active,false);
 assert.equal(eventTime(event,99000).active,false);
 assert.equal(futureEventDelay(event,99000),1000);
 assert.equal(futureEventDelay(event,90000),0);
});
test("FX shader never samples map or fog and respects quality and reduced motion",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:100,h:200});
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",filter:"frost"};
 const event={v:1,id:"e",kind:"lightning",start:100000,duration:6,intensity:80,zoneId:"z"};
 const plan=fxPlan(zones,event,"medium",false);
 assert.doesNotMatch(plan.shader,/uniform shader|scene\.eval/);
 assert.match(plan.shader,/eventMask\(coord\)/);
 assert.match(plan.shader,/eventAlpha\*0\.18/);
 assert.equal(plan.hasEvent,true);
 assert.equal(fxPlan(zones,event,"off",false),null);
 const reduced=fxPlan(zones,event,"medium",true);
 assert.equal(reduced.hasEvent,false);
 assert.equal(reduced.uniforms[0].value.y,0);
 assert.equal(fxPlan(zones,{...event,zoneId:"absent"},"medium",false).hasEvent,false);
 zones.zones[0].enabled=false;
 assert.equal(fxPlan(zones,event,"medium",false),null);
});

import {BUILTIN_AMBIENCES,emptyAmbiences,parseAmbienceLibrary,captureAmbience,applyAmbience,mergeAmbiences} from "../src/features/environment/ambienceModel.ts";
import {validateEnvironmentScene,validateEnvironmentToken} from "../src/features/environment/environmentBackup.ts";
test("all built-in ambiences validate and preserve map geometry",()=>{
 assert.equal(BUILTIN_AMBIENCES.length,37);
 assert.equal(parseAmbienceLibrary({...emptyAmbiences(),presets:BUILTIN_AMBIENCES}).presets.length,37);
 const zones=createZone(emptyZones(),"z","river",{k:"rect",x:0,y:0,w:100,h:200});
 const p=BUILTIN_AMBIENCES.find(p=>p.name==="seaStorm");
 const next=applyAmbience(p,"gm",false,zones,"z");
 assert.deepEqual(next.zones.zones[0].shape,zones.zones[0].shape);
 assert.equal(next.zones.zones[0].fx.fluid,"water");
 assert.equal(zones.zones[0].fx,undefined);
 assert.equal(applyAmbience(p,"gm",false,zones,"missing"),null);
});
test("portable capture strips foreign owner and calendar-specific profiles",()=>{
 const weather={...emptyWeather(),auto:{owner:"old-gm"}},solar={...emptySolar(),mode:"auto",owner:"old-gm",profiles:[{id:"summer",sunrise:5,sunset:20},{id:"*",sunrise:6,sunset:18}]};
 const p=captureAmbience("custom","Test","custom",weather,solar,"auto");
 assert.equal(p.followWeather,true);assert.equal(p.followSolar,true);
 assert.equal(p.weather.auto,undefined);assert.equal(p.solar.owner,undefined);assert.equal(p.solar.profiles.length,1);
 const next=applyAmbience(p,"new-gm",true,emptyZones());
 assert.equal(next.weather.auto.owner,"new-gm");assert.deepEqual(next.solar,emptySolar());
 assert.equal(applyAmbience(p,"new-gm",false,emptyZones()).solar.mode,"off");
 const library={...emptyAmbiences(),presets:[p]};
 assert.throws(()=>parseAmbienceLibrary({...library,presets:[{...p,weather:{bad:true}}]}),/invalid/);
 assert.equal(mergeAmbiences(library,library,()=>"unused").presets.length,1);
 assert.equal(mergeAmbiences(library,{...library,presets:[{...p,name:"Changed"}]},()=>"new-id").presets.length,2);
});
test("environment backup rejects malformed data and missing attached carriers",()=>{
 const prefix="fr.quentin.tactical-gm-suite/environment/";
 assert.throws(()=>validateEnvironmentScene({[prefix+"weather"]:{bad:true}},[]),/invalid/);
 const lights=appendLight(emptyLights(),newLight("x","Torch",{kind:"token",itemId:"token"}));
 assert.throws(()=>validateEnvironmentScene({[prefix+"lights"]:lights},[]),/sceneMismatch/);
 assert.doesNotThrow(()=>validateEnvironmentScene({[prefix+"lights"]:lights},["token"]));
 assert.throws(()=>validateEnvironmentToken({[prefix+"vision/PF2E"]:{v:1,sense:"invalid"}}),/invalid/);
});

import {CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY,parseContextConfig,chooseContext,contextTimeline,effectiveEnvironment,CONTEXT_LEASE} from "../src/features/environment/contextAmbienceModel.ts";
test("context priorities fall through missing presets and never mutate base",()=>{
 const config={v:1,owner:"gm",revision:"r",slots:{bossVictory:"builtin-forestDawn",bossIntro:"missing",bossCombat:"builtin-volcano",combat:"builtin-forestRain",tavern:"builtin-dungeon"},tavernId:"inn"};
 const signals={combat:true,boss:true,introUntil:2000,victoryUntil:0,combatEndUntil:0,tavern:true};
 const selected=chooseContext(config,signals,BUILTIN_AMBIENCES,1000);
 assert.equal(selected.slot,"bossCombat");
 assert.equal(chooseContext(config,{...signals,victoryUntil:1500},BUILTIN_AMBIENCES,1000).slot,"bossVictory");
 assert.equal(chooseContext(config,{...signals,boss:false},BUILTIN_AMBIENCES,1000).slot,"combat");
 assert.equal(chooseContext(config,{...signals,combat:false,boss:false},BUILTIN_AMBIENCES,1000).slot,"tavern");
 const meta={[CONTEXT_CONFIG_KEY]:config,[CONTEXT_ACTIVE_KEY]:{v:1,owner:"gm",revision:"r",slot:selected.slot,expiresAt:1000+CONTEXT_LEASE,...selected.visual}};
 assert.deepEqual(effectiveEnvironment(meta,1000).solar,{...emptySolar(),colorGrade:BUILTIN_AMBIENCES.find(p=>p.name==="volcano").solar.colorGrade});
 assert.equal(effectiveEnvironment(meta,1000+CONTEXT_LEASE).context,null);
 assert.equal(effectiveEnvironment({...meta,[CONTEXT_CONFIG_KEY]:{...config,revision:"new"}},1000).context,null);
 assert.equal(effectiveEnvironment(meta,1000+CONTEXT_LEASE).solar.mode,"off");
 assert.equal(parseContextConfig({...config,tavernId:undefined}),null);
});
test("context timeline does not replay ended encounters on first load",()=>{
 const idle=contextTimeline(null,"a",false,false,1000,4000);
 assert.equal(idle.combatEndUntil,0);
 const start=contextTimeline(idle,"a",true,false,2000,4000);
 const end=contextTimeline(start,"a",false,true,3000,4000);
 assert.equal(end.combatEndUntil,7000);assert.equal(end.victoryUntil,7000);
 assert.deepEqual(contextTimeline(end,"a",false,false,3500,4000),end);
 assert.equal(contextTimeline(end,"b",false,false,3500,4000).victoryUntil,0);
});

import {createRenderQueue,boundedMemo} from "../src/features/environment/environmentRenderQueue.ts";
import {renderEnvironment,weatherZoneKey,solarZoneKey,fxZoneKey,lightGeometryKey} from "../src/features/environment/environmentRenderInputs.ts";
test("render inputs ignore names and irrelevant styles, but track geometry and effective projection",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:100,h:200});
 zones.zones[0].light="dark";zones.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 const changed={...zones,zones:zones.zones.map(z=>({...z,name:"Renamed",ruleLight:"bright"}))};
 assert.equal(weatherZoneKey(zones),weatherZoneKey(changed));assert.equal(solarZoneKey(zones),solarZoneKey(changed));assert.equal(fxZoneKey(zones),fxZoneKey(changed));
 const moved={...zones,zones:zones.zones.map(z=>({...z,shape:{...z.shape,x:10}}))};
 assert.notEqual(solarZoneKey(zones),solarZoneKey(moved));assert.notEqual(fxZoneKey(zones),fxZoneKey(moved));
 const config={v:1,owner:"gm",revision:"r",slots:{combat:"builtin-forestRain"}};
 const visual=chooseContext(config,{combat:true,boss:false,introUntil:0,victoryUntil:0,combatEndUntil:0,tavern:false},BUILTIN_AMBIENCES,1000).visual;
 const active={v:1,owner:"gm",revision:"r",slot:"combat",expiresAt:30000,...visual};
 const meta={[CONTEXT_CONFIG_KEY]:config,[CONTEXT_ACTIVE_KEY]:active};
 assert.equal(renderEnvironment(meta,1000).weatherKey,renderEnvironment({...meta,[CONTEXT_ACTIVE_KEY]:{...active,expiresAt:40000}},1000).weatherKey);
 assert.notEqual(renderEnvironment(meta,1000).weatherKey,renderEnvironment(meta,30000).weatherKey);
});
test("bounded shader memo keeps recent entries only",()=>{
 let count=0;const memo=boundedMemo(2),build=()=>++count;
 assert.equal(memo("a",build),1);assert.equal(memo("b",build),2);assert.equal(memo("a",build),1);assert.equal(memo("c",build),3);assert.equal(memo("b",build),4);
 assert.equal(lightGeometryKey([]),"[]");
});
test("render queue coalesces updates without canceling movement, hard invalidation cancels stale work",async()=>{
 const jobs=[];let finish;
 const queue=createRenderQueue(async(current,pending)=>{jobs.push({current,pending});await new Promise(resolve=>{finish=resolve;});},error=>{throw error;},0);
 const wait=()=>new Promise(resolve=>setTimeout(resolve,15));
 queue.schedule();queue.schedule();await wait();assert.equal(jobs.length,1);
 queue.schedule();queue.schedule();assert.equal(jobs[0].current(),true);assert.equal(jobs[0].pending(),true);
 finish();await wait();assert.equal(jobs.length,2);
 queue.schedule(true);assert.equal(jobs[1].current(),false);finish();await wait();assert.equal(jobs.length,3);
 queue.invalidate();assert.equal(jobs[2].current(),false);finish();await wait();assert.equal(jobs.length,3);
});
test("oversized raw wall geometry fails closed before segment expansion",()=>{
 const wall={points:Array.from({length:8193},()=>({x:0,y:0})),position:{x:0,y:0},scale:{x:1,y:1},rotation:0,visible:true,doubleSided:true};
 assert.equal(sharedWallSegments([wall]),null);
 assert.deepEqual(sharedWallSegments([{...wall,visible:false}]),[]);
});

import {PAUSE_KEY,parsePause,isPaused,renderPolicy,serialExecutor} from "../src/features/environment/environmentSafetyModel.ts";
test("scene pause preserves underlying environment and rules while stopping all rendering",()=>{
 const meta={[PAUSE_KEY]:{v:1,paused:true}};
 assert.equal(isPaused(meta),true);
 assert.equal(parsePause({v:1,paused:"true"}),null);
 assert.equal(isPaused({}),false);
 assert.deepEqual(renderPolicy("high",true,false),{weather:"off",solar:false,fx:"off",animate:false});
 assert.deepEqual(renderPolicy("medium",false,true),{weather:"off",solar:true,fx:"medium",animate:false});
 assert.deepEqual(renderPolicy("medium",false,false),{weather:"medium",solar:true,fx:"medium",animate:true});
 assert.equal(effectiveEnvironment(meta).solar.mode,"off");
 assert.doesNotThrow(()=>validateEnvironmentScene(meta,[]));
 assert.throws(()=>validateEnvironmentScene({[PAUSE_KEY]:{v:1,paused:1}},[]),/invalid/);
});
test("scene write executor serializes tasks and recovers after rejection",async()=>{
 const run=serialExecutor(),order=[];let release;
 const first=run(async()=>{order.push("start");await new Promise(r=>release=r);order.push("end");throw Error("failed");});
 const second=run(async()=>{order.push("next");return 2;});
 await Promise.resolve();assert.deepEqual(order,["start"]);release();await assert.rejects(first,/failed/);assert.equal(await second,2);assert.deepEqual(order,["start","end","next"]);
});

import {appendZoneOperation,replaceZoneOperation,containsZone,makeBrush,zoneStrokes,MAX_ZONE_OPERATIONS} from "../src/features/environment/zoneModel.ts";
test("composite zones preserve ordered paint, erase and repaint for rule light and shaders",()=>{
 let s=createZone(emptyZones(),"z","Courtyard",{k:"rect",x:0,y:0,w:100,h:100});
 s.zones[0].ruleLight="dark";s.zones[0].light="dark";
 const initial=structuredClone(s);
 s=appendZoneOperation(s,"z",{shape:{k:"circle",x:50,y:50,r:20},erase:true});
 assert.equal(containsZone(s.zones[0],{x:50,y:50}),false);
 assert.equal(rulesAmbientAt("bright",emptySolar(),s,{x:50,y:50}),"bright");
 assert.equal(rulesAmbientAt("bright",emptySolar(),s,{x:10,y:10}),"dark");
 assert.match(lightMasks(s).code,/m = min\(m, 1\.0 -/);
 s=appendZoneOperation(s,"z",{shape:{k:"circle",x:50,y:50,r:5},feather:0});
 assert.equal(containsZone(s.zones[0],{x:50,y:50}),true);
 assert.equal(containsZone(s.zones[0],{x:65,y:50}),false);
 assert.deepEqual(parseZones(s),s);assert.equal(initial.zones[0].operations,undefined);
 assert.notEqual(solarZoneKey(initial),solarZoneKey(s));
});
test("brush segments have capsule containment and bounded geometry",()=>{
 const brush=makeBrush([{x:0,y:0},{x:50,y:0},{x:100,y:0}],5);
 assert.equal(brush.p.length,4);
 let s=createZone(emptyZones(),"z","Path",{k:"rect",x:0,y:0,w:2,h:2});
 s=appendZoneOperation(s,"z",{shape:brush});
 assert.equal(containsZone(s.zones[0],{x:50,y:4}),true);
 assert.equal(containsZone(s.zones[0],{x:50,y:6}),false);
 assert.equal(zoneStrokes(s.zones[0])[1].k,"line");
 assert.equal(makeBrush(Array.from({length:513},()=>({x:0,y:0})),5),null);
 assert.equal(appendZoneOperation(s,"z",{shape:{k:"brush",p:[0,0],r:-1}}),null);
 for(let i=1;i<MAX_ZONE_OPERATIONS;i++)s=appendZoneOperation(s,"z",{shape:{k:"circle",x:i,y:0,r:2}});
 assert.equal(appendZoneOperation(s,"z",{shape:{k:"circle",x:0,y:0,r:2}}),null);
 const edited=replaceZoneOperation(s,"z",0,{k:"rect",x:200,y:200,w:20,h:20});
 assert.equal(edited.zones[0].shape.x,200);
 assert.equal(replaceZoneOperation(s,"z",999,s.zones[0].shape),null);
});

import {createZoneHistory} from "../src/features/environment/zoneHistory.ts";
import {parseZoneTool} from "../src/features/environment/zoneToolSettings.ts";
test("zone history only restores an exact drawing snapshot and supports redo",()=>{
 const h=createZoneHistory(),a=emptyZones(),b=createZone(a,"z","Z",{k:"rect",x:0,y:0,w:10,h:10});
 h.record(a,b);assert.equal(h.prepare("undo",{...b,zones:[{...b.zones[0],name:"Changed"}]}),null);
 const undo=h.prepare("undo",b);assert.deepEqual(undo.value,a);assert.equal(h.accept("undo",undo.entry),true);
 const redo=h.prepare("redo",a);assert.deepEqual(redo.value,b);assert.equal(h.accept("redo",redo.entry),true);h.clear();assert.equal(h.prepare("undo",b),null);
 assert.deepEqual(parseZoneTool({target:"z",erase:true,radius:999}),{target:"z",erase:true,radius:4});
});

import {editablePolygons,hitPolygon,midpoints,insertZoneVertex,moveZoneVertex,removeZoneVertex,validatePolygon} from "../src/features/environment/zoneVertexModel.ts";
test("vertex mode prioritizes existing vertices, inserts edges and preserves operation flags",()=>{
 let s=createZone(emptyZones(),"z","Courtyard",{k:"poly",p:[0,0,100,0,100,100,0,100]});
 s=appendZoneOperation(s,"z",{shape:{k:"poly",p:[20,20,40,20,40,40,20,40]},erase:true,feather:5});
 const polys=editablePolygons(s.zones[0]);assert.equal(polys.length,2);
 assert.equal(hitPolygon(polys,{x:1,y:1},5).kind,"vertex");
 const hit=hitPolygon(polys,{x:50,y:1},5);assert.equal(hit.kind,"edge");assert.equal(hit.index,0);
 assert.deepEqual(midpoints(polys[0].points)[0],{x:50,y:0});
 const points=insertZoneVertex(hit.polygon.points,hit.index,hit.point);
 assert.equal(points.length,10);
 const moved=moveZoneVertex(points,1,{x:50,y:-10});assert.deepEqual(moved.slice(2,4),[50,-10]);
 assert.deepEqual(removeZoneVertex(moved,1),polys[0].points);
 assert.equal(removeZoneVertex([0,0,10,0,0,10],0),null);
 assert.equal(validatePolygon([0,0,0,0,1,1]),null);
 const edit=replaceZoneOperation(s,"z",1,validatePolygon([20,20,50,20,40,40,20,40]));
 assert.equal(edit.zones[0].operations[0].erase,true);assert.equal(edit.zones[0].operations[0].feather,5);
 assert.equal(hitPolygon(polys,{x:200,y:200},5),null);
});

import {parseEffectSettings,keepOverrides,tintOf} from "../src/features/environment/weatherEffectSettings.ts";
test("weather overrides validate per-kind controls and preserve legacy defaults",()=>{
 const old={v:1,kinds:["rain","leaves"],intensity:50};
 assert.deepEqual(parseWeather(old),old);
 const state=parseWeather({...old,style:"cartoon",effects:{rain:{intensity:80,opacity:35,direction:90,speed:150,options:{splashes:50}},leaves:{shape:"maple",enabled:false}}});
 assert.equal(state.style,"cartoon");assert.equal(weatherFrame(state).length,1);
 assert.equal(weatherFrame(state)[0].intensity,80);assert.equal(weatherFrame(state)[0].angle,90);assert.equal(weatherFrame(state)[0].speed,1.5);
 assert.equal(weatherFrame({...state,auto:{owner:"gm"}})[0].intensity,50);
 assert.deepEqual(parseEffectSettings("rain",{options:{lightning:100}}),{options:{lightning:100}});
 assert.deepEqual(parseEffectSettings("hail",{options:{lightning:35}}),{options:{lightning:35}});
 assert.equal(parseEffectSettings("snow",{options:{lightning:100}}),null);
 assert.equal(parseEffectSettings("snow",{shape:"leaf"}),null);
 assert.equal(parseEffectSettings("rain",{speed:301}),null);
 assert.equal(parseEffectSettings("rain",{color:"url(x)"}),null);
 assert.deepEqual(keepOverrides(state.effects,["leaves"]),{leaves:{shape:"maple",enabled:false}});
 assert.deepEqual(tintOf("#ff8000"),{x:1,y:128/255,z:0});
 assert.deepEqual(parseWeather(state),state);
});

import {localWeatherGroups,parseZoneWeatherProfile} from "../src/features/environment/zoneWeatherModel.ts";
import {localWeatherMask} from "../src/features/environment/zoneMasks.ts";
test("custom local weather groups share equal effects, preserve priority and reject excess budget",()=>{
 let s=createZone(emptyZones(),"a","A",{k:"rect",x:0,y:0,w:100,h:100});
 s=createZone(s,"b","B",{k:"circle",x:25,y:25,r:10});
 s.zones[0].weather="custom";s.zones[0].weatherProfile={v:1,kinds:["rain","stars"],intensity:55};
 s.zones[1].weather="rain";
 assert.deepEqual(parseZones(s),s);
 const groups=localWeatherGroups(s.zones);assert.equal(groups.length,2);
 assert.deepEqual(groups.find(g=>g.layer.kind==="rain").indices,[0,1]);
 assert.match(localWeatherMask(s,[0]),/z0\(p\) \* \(1\.0 - z1\(p\)\)/);
 assert.match(weatherMask(s),/1\.0 - z1\(p\)/);
 s.zones[1].weather="custom";s.zones[1].weatherProfile={v:1,kinds:["fog","snow"],intensity:40};
 assert.equal(localWeatherGroups(s.zones).length,4);assert.deepEqual(parseZones(s),s);
 s.zones[1].weatherProfile={v:1,kinds:["fog","snow","sand","wind","clouds","heat"],intensity:40};
 assert.equal(localWeatherGroups(s.zones).length,8);assert.deepEqual(parseZones(s),s);
 s.zones[0].weatherProfile.kinds.push("embers");assert.equal(localWeatherGroups(s.zones).length,9);assert.deepEqual(parseZones(s),emptyZones());
 assert.equal(parseZoneWeatherProfile({v:1,kinds:["rain"],intensity:50,auto:{owner:"gm"}}),null);
 assert.equal(parseZoneWeatherProfile({v:1,kinds:["rain"],intensity:101}),null);
});
test("custom zone weather remains in captured ambiance without geometry replacement",()=>{
 const z=createZone(emptyZones(),"z","Z",{k:"rect",x:0,y:0,w:100,h:100});
 z.zones[0].weather="custom";z.zones[0].weatherProfile={v:1,kinds:["stars"],intensity:70,style:"cartoon"};
 const p=captureAmbience("custom","Custom","custom",emptyWeather(),emptySolar(),"auto",z.zones[0]);
 assert.ok(p);assert.deepEqual(p.zoneStyle.weatherProfile,z.zones[0].weatherProfile);
 const target=createZone(emptyZones(),"t","T",{k:"circle",x:0,y:0,r:10});
 const applied=applyAmbience(p,"gm",false,target,"t");
 assert.deepEqual(applied.zones.zones[0].weatherProfile,z.zones[0].weatherProfile);
 assert.deepEqual(applied.zones.zones[0].shape,target.zones[0].shape);
});

test("zone-clipped lights preserve mechanical range regardless of animation and fail closed",()=>{
 const z=createZone(emptyZones(),"z","Room",{k:"rect",x:0,y:0,w:100,h:100});
 const source={...newLight("l","L",{kind:"fixed",x:50,y:50}),zoneId:"z",animation:"breathe",animationStrength:75,animationSpeed:1.5};
 const state={v:1,lights:[source]};assert.deepEqual(parseLights(state),state);
 const grid={dpi:100,rawScale:"5 ft"};
 const frame=resolveLights(state,[],grid,[],z);
 assert.equal(artificialLightAt(frame.sources,{x:60,y:50}),"bright");
 assert.equal(artificialLightAt(frame.sources,{x:150,y:50}),"dark");
 assert.equal(resolveLights(state,[],grid,[],emptyZones()).skipped,1);
 const shader=protectedLightingShader(z,frame.sources);assert.match(shader,/lightClip0\(p\)/);assert.doesNotMatch(shader,/scene\.eval/);
 assert.equal(parseLight({...source,animationStrength:101}),null);
 assert.equal(parseLight({...source,animationSpeed:0}),null);
 assert.equal(parseLight({...source,zoneId:""}),null);
});

import {lightHandles,editLightHandle} from "../src/features/environment/lightHandleModel.ts";
test("light handles edit physical units, preserve attached anchors and cone relative angle",()=>{
 const source={...newLight("l","L",{kind:"fixed",x:0,y:0}),unit:"feet",bright:20,outer:40,shape:"cone"};
 const s={source,position:{x:0,y:0},rotation:0,grid:{dpi:100,rawScale:"5 ft"}};
 assert.equal(lightHandles(s).length,5);
 assert.equal(editLightHandle(s,"bright",{x:1000,y:0}).bright,40);
 assert.equal(editLightHandle(s,"outer",{x:5,y:0}).outer,20);
 assert.deepEqual(editLightHandle(s,"move",{x:12,y:14}).anchor,{kind:"fixed",x:12,y:14});
 const attached={...s,source:{...source,anchor:{kind:"token",itemId:"t"}},rotation:90};
 assert.equal(lightHandles(attached).length,5);assert.deepEqual(editLightHandle(attached,"move",{x:2,y:4}).anchor,{kind:"token",itemId:"t",dx:2,dy:4});
 assert.equal(editLightHandle(attached,"direction",{x:0,y:100}).direction,90);
 assert.equal(editLightHandle({...s,grid:{dpi:100,rawScale:"unknown"}},"outer",{x:10,y:0}),null);
});

import {shapeEmitter,emitterDistance} from "../src/features/environment/lightCarrierGeometry.ts";
test("shape lights measure distance from rotated outline and retain conservative walls",()=>{
 const emitter=shapeEmitter({type:"SHAPE",shapeType:"RECTANGLE",width:200,height:100,scale:{x:1,y:1}});
 assert.ok(emitter);assert.equal(emitterDistance(emitter,{x:110,y:0},0),10);
 assert.equal(emitterDistance(emitter,{x:0,y:110},90),10);
 assert.equal(emitterDistance(emitter,{x:10,y:10},0),0);
 assert.equal(shapeEmitter({type:"SHAPE",shapeType:"RECTANGLE",width:200,height:100,scale:{x:-1,y:1}}),null);
 const source={...newLight("s","Window",{kind:"shape",itemId:"shape"}),bright:.2,outer:.4,day:true};
 const state={v:1,lights:[source]};assert.deepEqual(parseLights(state),state);
 const carrier={id:"shape",position:{x:0,y:0},rotation:0,visible:true,emitter};
 const grid={dpi:100,rawScale:"5 ft"};
 const frame=resolveLights(state,[carrier],grid,[]);
 assert.equal(artificialLightAt(frame.sources,{x:110,y:0}),"bright");
 assert.equal(artificialLightAt(frame.sources,{x:130,y:0}),"dim");
 assert.equal(artificialLightAt(frame.sources,{x:150,y:0}),"dark");
 assert.equal(resolveLights(state,[{...carrier,emitter:undefined}],grid,[]).skipped,1);
 const walls=[{a:{x:120,y:-100},b:{x:120,y:100},oneSided:false}];
 assert.equal(artificialLightAt(resolveLights(state,[carrier],grid,walls).sources,{x:130,y:0}),"dark");
 assert.match(lightShader(frame.sources).functions,/emitter0_poly0/);
 assert.equal(lightUniformValues(frame.sources).find(u=>u.name==="lm0").value.z,undefined);
 assert.match(lightShader(frame.sources).apply,/energy/);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),frame.sources),/dayGlow|scene\.eval/);
 assert.doesNotThrow(()=>validateEnvironmentScene({[LIGHT_SCENE_KEY]:state},[],["shape"]));
 assert.throws(()=>validateEnvironmentScene({[LIGHT_SCENE_KEY]:state},[]),/sceneMismatch/);
});

import {ruleLightPresets,applyRuleLightPreset} from "../src/features/environment/lightRulePresets.ts";
test("system rules light presets use feet and total radius, orphan cleanup only targets missing carriers",()=>{
 const l=newLight("t","Torch",{kind:"token",itemId:"token"});
 assert.equal(applyRuleLightPreset(l,"PF2E","ruleTorch").unit,"feet");
 assert.equal(applyRuleLightPreset(l,"PF2E","ruleTorch").outer,40);
 assert.equal(applyRuleLightPreset(l,"DND5E","ruleLamp").outer,45);
 assert.equal(applyRuleLightPreset(l,"DND5E","ruleHoodedClosed").bright,0);
 assert.equal(applyRuleLightPreset(l,"PF2E","ruleLamp"),null);
 assert.deepEqual(ruleLightPresets("GENERIC"),{});
 const state={v:1,lights:[l,{...l,id:"s",anchor:{kind:"shape",itemId:"shape"}},{...l,id:"f",anchor:{kind:"fixed",x:0,y:0}}]};
 assert.deepEqual(orphanLightIds(state,new Set(["token"])),["s"]);
 assert.deepEqual(orphanLightIds(state,new Set(["token","shape"])),[]);
});

import {diagnoseVisionOverview,VISION_OVERVIEW_LIMIT} from "../src/features/environment/visionProfileModel.ts";
test("GM perception overview bounds visible targets, excludes self and sorts nearest first",()=>{
 const input={system:"PF2E",profile:defaultVision(),observer:{x:0,y:0},grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:{v:1,zones:[]},ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 const targets=[...Array.from({length:30},(_,i)=>({id:String(i),position:{x:30-i,y:0},visible:true})),{id:"self",position:{x:0,y:0},visible:true},{id:"hidden",position:{x:0,y:0},visible:false},{id:"invalid",position:{x:NaN,y:0},visible:true}];
 const overview=diagnoseVisionOverview(input,"self",targets);
 assert.equal(overview.total,30);assert.equal(overview.rows.length,VISION_OVERVIEW_LIMIT);assert.equal(overview.rows[0].id,"29");assert.equal(overview.rows[0].diagnosis.result.visibility,"clear");
 assert.ok(overview.rows.every(row=>!["self","hidden","invalid"].includes(row.id)));
 const unknown=diagnoseVisionOverview({...input,walls:null},"self",targets);assert.equal(unknown.rows[0].diagnosis.result,null);
});

import {nativeLightSignal,smokeVisionAdvice} from "../src/features/environment/visionConditionModel.ts";
test("native light observation is limited to direct visible attachments",()=>{
 const items=[{type:"LIGHT",visible:true,attachedTo:"other"},{type:"LIGHT",visible:false,attachedTo:"own"},{type:"IMAGE",visible:true,attachedTo:"own"}];
 assert.equal(nativeLightSignal("own",items),"notDetected");
 assert.equal(nativeLightSignal("own",null),"unknown");
 assert.equal(nativeLightSignal("own",[...items,{type:"LIGHT",visible:true,attachedTo:"own"}]),"detected");
});
test("Smoke setup advice uses saved effective rules but never invents a radius",()=>{
 const p={...defaultVision(),sense:"darkvision",range:60,unit:"feet"};
 assert.deepEqual(smokeVisionAdvice(p,[],"DND5E").range,{value:60,unit:"feet"});
 assert.equal(smokeVisionAdvice(p,[],"PF2E").range,null);
 assert.equal(smokeVisionAdvice(p,[{id:"b",conditionId:"blinded"}],"PF2E").mode,"disable");
 assert.equal(smokeVisionAdvice({...p,sense:"lowLight"},[],"PF2E").mode,"lowLight");
 assert.equal(smokeVisionAdvice(p,[{id:"d",conditionId:"dazzled"}],"PF2E").dazzled,true);
});

import {magicalDarknessAt} from "../src/features/environment/zoneModel.ts";
test("magical darkness zones preserve old saves, explicit priority, disabled areas and cutouts",()=>{
 const z=createZone(emptyZones(),"z","Dark",{k:"rect",x:0,y:0,w:100,h:100});
 assert.equal(magicalDarknessAt(z,{x:50,y:50}),false);
 z.zones[0].darkness="block";
 z.zones[0].operations=[{shape:{k:"circle",x:50,y:50,r:10},erase:true}];
 assert.equal(parseZones(z).zones[0].darkness,"block");
 assert.equal(magicalDarknessAt(z,{x:20,y:20}),true);
 assert.equal(magicalDarknessAt(z,{x:50,y:50}),false);
 const top=createZone(z,"clear","Clear",{k:"rect",x:0,y:0,w:40,h:40});
 top.zones[1].darkness="clear";
 assert.equal(magicalDarknessAt(top,{x:20,y:20}),false);
 top.zones[1].enabled=false;
 assert.equal(magicalDarknessAt(top,{x:20,y:20}),true);
 assert.equal(parseZones({...z,zones:[{...z.zones[0],darkness:"bad"}]}).zones.length,0);
});
test("zone darkness suppresses ordinary light in diagnosis, without changing visual light or fog",()=>{
 const zones=createZone(emptyZones(),"z","Dark",{k:"rect",x:50,y:-50,w:100,h:100});
 zones.zones[0].darkness="block";
 const grid={dpi:100,rawScale:"5 ft"};
 const lights=resolveLights(appendLight(emptyLights(),newLight("lamp","Torch",{kind:"fixed",x:100,y:0})),[],grid,[]);
 const base={system:"PF2E",profile:{...defaultVision(),sense:"darkvision"},observer:{x:0,y:0},target:{x:100,y:0},grid,solar:emptySolar(),zones,ambient:"bright",lights,walls:[],magicalDarkness:false};
 const result=diagnoseVision(base);
 assert.equal(result.darkness,"zone");assert.equal(result.artificial,"bright");assert.equal(result.effective,"dark");assert.equal(result.result.visibility,"blocked");
 assert.equal(diagnoseVision({...base,profile:{...base.profile,sense:"greaterDarkvision"}}).result.visibility,"clear");
 assert.equal(diagnoseVision({...base,system:"DND5E",grid:{dpi:100,rawScale:"unknown"}}).result.visibility,"blocked");
 assert.equal(diagnoseVision({...base,walls:null}).result,null);
 assert.equal(diagnoseVision({...base,target:{x:200,y:0}}).darkness,"path");
 assert.equal(diagnoseVision({...base,target:{x:200,y:0},magicalDarkness:true}).darkness,"manual");
 assert.equal(diagnoseVisionOverview(base,"self",[{id:"target",position:base.target,visible:true}]).rows[0].diagnosis.darkness,"zone");
 assert.equal(zones.zones[0].light,"inherit");
});

import {magicalDarknessAlong} from "../src/features/environment/zoneModel.ts";
test("darkness rays detect narrow zones, priority, cutouts, polygons and brush capsules",()=>{
 const a={x:0,y:0},b={x:1000,y:0};
 const z=createZone(emptyZones(),"z","Dark",{k:"rect",x:501,y:-1,w:2,h:2});z.zones[0].darkness="block";
 assert.equal(magicalDarknessAlong(z,a,b),true);
 z.zones[0].operations=[{shape:{k:"rect",x:500,y:-2,w:4,h:4},erase:true}];
 assert.equal(magicalDarknessAlong(z,a,b),false);
 z.zones[0].operations=[{shape:{k:"brush",p:[400,-20,400,20],r:2}}];
 assert.equal(magicalDarknessAlong(z,a,b),true);
 const top=createZone(z,"clear","Clear",{k:"rect",x:390,y:-30,w:130,h:60});top.zones[1].darkness="clear";
 assert.equal(magicalDarknessAlong(top,a,b),false);
 const p=createZone(emptyZones(),"p","Polygon",{k:"poly",p:[90,-10,110,-10,100,10]});p.zones[0].darkness="block";
 assert.equal(magicalDarknessAlong(p,a,b),true);
 const c=createZone(emptyZones(),"c","Circle",{k:"circle",x:100,y:1,r:1});c.zones[0].darkness="block";
 assert.equal(magicalDarknessAlong(c,a,b),false);
});
test("crossed darkness blocks sight independently of target illumination; manual exception preserves walls",()=>{
 const zones=createZone(emptyZones(),"z","Dark",{k:"rect",x:40,y:-10,w:20,h:20});zones.zones[0].darkness="block";
 const base={system:"PF2E",profile:{...defaultVision(),sense:"darkvision"},observer:{x:0,y:0},target:{x:100,y:0},grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones,ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 const d=diagnoseVision(base);assert.equal(d.darkness,"path");assert.equal(d.effective,"bright");assert.equal(d.result.visibility,"blocked");
 assert.deepEqual(diagnoseVision({...base,profile:{...base.profile,sense:"greaterDarkvision"}}).result,{visibility:"clear",render:"color"});
 assert.equal(diagnoseVision({...base,ignoreZoneDarkness:true}).darkness,"exception");
 assert.equal(diagnoseVision({...base,ignoreZoneDarkness:true}).result.visibility,"clear");
 assert.equal(diagnoseVision({...base,ignoreZoneDarkness:true,walls:[{a:{x:50,y:-10},b:{x:50,y:10},oneSided:false}]}).result.visibility,"blocked");
 assert.equal(diagnoseVision({...base,ignoreZoneDarkness:true,magicalDarkness:true}).darkness,"manual");
});
test("legacy decorative lights illuminate rules and unresolved emitters are diagnosed",()=>{
 const grid={dpi:100,rawScale:"5 ft"},point={x:0,y:0};
 const l={...newLight("d","Decor",{kind:"fixed",...point}),decorative:true};
 assert.equal(parseLight(l).decorative,true);assert.equal(parseLight({...l,decorative:"yes"}),null);
 const state=appendLight(emptyLights(),l),frame=resolveLights(state,[],grid,[]);
 assert.equal(frame.sources.length,1);assert.equal(artificialLightAt(frame.sources,point),"bright");
 const missing=resolveLights({...state,lights:[{...l,anchor:{kind:"token",itemId:"missing"}}]},[],grid,[]);
 assert.equal(missing.skipped,1);assert.equal(missing.skippedRules??missing.skipped,1);
 const d=diagnoseVision({system:"PF2E",profile:defaultVision(),observer:{x:-10,y:0},target:point,grid,solar:emptySolar(),zones:emptyZones(),ambient:"dark",lights:missing,walls:[],magicalDarkness:false});
 assert.equal(d.effective,null);assert.equal(d.skipped,1);
 assert.equal(applyRuleLightPreset(l,"PF2E","ruleTorch").decorative,undefined);
});

import {visionFieldAt} from "../src/features/environment/visionProfileModel.ts";
test("custom field validates and preserves legacy profiles",()=>{
 const base=defaultVision(),field={angle:90,offset:360,limit:{value:30,unit:"feet"}};
 assert.deepEqual(parseVision(base,"PF2E"),base);
 assert.deepEqual(parseVision({...base,field},"PF2E").field,{...field,offset:0});
 for(const bad of [{...field,angle:0},{...field,offset:NaN},{...field,limit:{value:-1,unit:"grid"}},{...field,limit:{value:10,unit:"pixels"}}])assert.equal(parseVision({...base,field:bad},"PF2E"),null);
});
test("field geometry follows token rotation, offset, boundary and unknown scale",()=>{
 const a={x:0,y:0},grid={dpi:100,rawScale:"5 ft"},f={angle:90,offset:0,limit:{value:5,unit:"feet"}};
 assert.equal(visionFieldAt(f,a,{x:0,y:-100},0,grid),"open");
 assert.equal(visionFieldAt(f,a,{x:0,y:-101},0,grid),"outsideRange");
 assert.equal(visionFieldAt(f,a,{x:100,y:0},0,grid),"outsideAngle");
 assert.equal(visionFieldAt(f,a,{x:100,y:0},90,grid),"open");
 assert.equal(visionFieldAt({...f,offset:90},a,{x:100,y:0},0,grid),"open");
 assert.equal(visionFieldAt(f,a,{x:50,y:-50},0,grid),"open");
 assert.equal(visionFieldAt(f,a,{x:0,y:-50},undefined,grid),"unknown");
 assert.equal(visionFieldAt(f,a,{x:0,y:-50},0,{...grid,rawScale:"unknown"}),"unknown");
 assert.equal(visionFieldAt(f,a,{x:0,y:50},0,{...grid,rawScale:"unknown"}),"outsideAngle");
 assert.equal(visionFieldAt(undefined,a,{x:0,y:500},undefined,grid),"open");
});
test("custom field gates ordinary and greater senses without replacing darkvision range",()=>{
 const base={system:"DND5E",profile:{...defaultVision(),sense:"darkvision",range:5,field:{angle:90,offset:0,limit:{value:3,unit:"grid"}}},observer:{x:0,y:0},observerRotation:0,target:{x:0,y:-200},grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:emptyZones(),ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 assert.equal(diagnoseVision(base).result.visibility,"clear");
 assert.equal(diagnoseVision({...base,ambient:"dark"}).result.visibility,"blocked");
 assert.equal(diagnoseVision({...base,target:{x:0,y:-301}}).field,"outsideRange");
 assert.equal(diagnoseVision({...base,target:{x:0,y:100}}).result.visibility,"blocked");
 assert.equal(diagnoseVision({...base,observerRotation:undefined}).result,null);
 assert.equal(diagnoseVision({...base,observerRotation:undefined,profile:{...base.profile,blinded:true}}).result.visibility,"blocked");
 assert.equal(diagnoseVision({...base,system:"PF2E",profile:{...base.profile,sense:"greaterDarkvision"},target:{x:0,y:100}}).field,"outsideAngle");
 assert.equal(diagnoseVisionOverview(base,"self",[{id:"t",position:{x:0,y:100},visible:true}]).rows[0].diagnosis.field,"outsideAngle");
});

import {fieldOutline,buildVisionPreview,parseVisionPreview} from "../src/features/environment/visionPreviewModel.ts";
test("local vision preview validates requests and bounds outlines",()=>{
 assert.equal(parseVisionPreview("bad"),null);
 assert.deepEqual(parseVisionPreview('{"room":"r","token":"t"}'),{room:"r",token:"t"});
 const origin={x:0,y:0},grid={dpi:100,rawScale:"5 ft"},base=defaultVision();
 const ring=fieldOutline(base,origin,0,grid);
 assert.equal(ring.points.length,61);assert.ok(Math.abs(Math.hypot(ring.points[0].x,ring.points[0].y)-1200)<1e-6);
 const cone=fieldOutline({...base,field:{angle:90,offset:0,limit:{value:500,unit:"grid"}}},origin,90,grid);
 assert.deepEqual(cone.points[0],origin);
 assert.ok(Math.abs(Math.hypot(cone.points[1].x,cone.points[1].y)-3000)<1e-6);
 assert.ok(cone.points[1].x>0);
 assert.equal(fieldOutline({...base,blinded:true},origin,0,grid),null);
 assert.equal(fieldOutline({...base,field:{angle:90,offset:0,limit:{value:10,unit:"feet"}}},origin,0,{...grid,rawScale:"unknown"}),null);
});
test("local vision preview draws only bounded visible targets with diagnostic colors",()=>{
 const base={system:"PF2E",profile:{...defaultVision(),field:{angle:90,offset:0}},observer:{x:0,y:0},observerRotation:0,grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:emptyZones(),ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 const targets=[{id:"front",position:{x:0,y:-100},visible:true},{id:"back",position:{x:0,y:100},visible:true},{id:"hidden",position:{x:0,y:-10},visible:false},{id:"far",position:{x:0,y:-3100},visible:true}];
 const lines=buildVisionPreview(base,"self",targets);
 assert.deepEqual(lines.map(l=>l.color).sort(),["blocked","clear","field"]);
 assert.equal(buildVisionPreview({...base,walls:null},"self",targets).filter(l=>l.color==="unknown").length,1);
 assert.equal(buildVisionPreview({...base,profile:{...base.profile,blinded:true}},"self",targets).every(l=>l.color==="blocked"),true);
});

import {buildVisionSurface,SURFACE_SIDE} from "../src/features/environment/visionPreviewModel.ts";
test("estimated vision surface obeys walls, field and sample budget",()=>{
 const base={system:"PF2E",profile:{...defaultVision(),field:{angle:360,offset:0,limit:{value:8,unit:"grid"}}},observer:{x:0,y:0},observerRotation:0,grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:emptyZones(),ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 const open=buildVisionSurface(base);
 assert.ok(open.samples.length>0&&open.samples.length<=SURFACE_MAX_PROBES);
 assert.ok(open.samples.every(s=>s.color==="bright"&&Math.hypot(s.point.x,s.point.y)<=800));
 const wall={a:{x:0,y:-1000},b:{x:0,y:1000},oneSided:false};
 // Use a wall away from the observer, because the rules ignore self intersections.
 wall.a.x=100;wall.b.x=100;
 const blocked=buildVisionSurface({...base,walls:[wall]});
 assert.ok(blocked.samples.length<open.samples.length);
 assert.ok(blocked.samples.every(s=>s.point.x<100));
 const cone=buildVisionSurface({...base,profile:{...base.profile,field:{angle:90,offset:0,limit:{value:8,unit:"grid"}}}});
 assert.ok(cone.samples.length>0&&cone.samples.every(s=>s.point.y<0&&Math.abs(s.point.x)<=-s.point.y+1e-8));
 assert.equal(buildVisionSurface({...base,profile:{...base.profile,blinded:true}}).samples.length,0);
 assert.ok(buildVisionSurface({...base,walls:null}).samples.every(s=>s.color==="unknown"));
});
test("surface samples separate light and visual sense, including darkness zones",()=>{
 const zones=createZone(emptyZones(),"z","Dark",{k:"rect",x:100,y:-1000,w:800,h:2000});zones.zones[0].darkness="block";
 const base={system:"PF2E",profile:{...defaultVision(),field:{angle:360,offset:0,limit:{value:8,unit:"grid"}}},observer:{x:0,y:0},observerRotation:0,grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones,ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 assert.ok(buildVisionSurface(base).samples.every(s=>s.point.x<100));
 const greater=buildVisionSurface({...base,profile:{...base.profile,sense:"greaterDarkvision"}});
 assert.ok(greater.samples.some(s=>s.point.x>100&&s.color==="grey"));
 assert.ok(greater.samples.some(s=>s.point.x<0&&s.color==="bright"));
 assert.ok(buildVisionSurface({...base,zones:emptyZones(),ambient:"dim"}).samples.every(s=>s.color==="impaired"));
 assert.equal(buildVisionSurface({...base,zones:emptyZones(),ambient:"dark"}).samples.length,0);
 assert.deepEqual(parseVisionPreview('{"room":"r","token":"t","surface":true}'),{room:"r",token:"t",surface:true});
 assert.equal(parseVisionPreview('{"room":"r","token":"t","surface":"true"}'),null);
});

import {firstMagicalDarknessDistance} from "../src/features/environment/zoneModel.ts";
import {rayWallFraction} from "../src/features/environment/lightModel.ts";
import {buildOcclusionOutline,SURFACE_MAX_PROBES,OCCLUSION_MAX_RAYS} from "../src/features/environment/visionPreviewModel.ts";
test("first wall and darkness intersections retain directional and composite semantics",()=>{
 const a={x:0,y:0},b={x:100,y:0},w={a:{x:40,y:-20},b:{x:40,y:20},oneSided:false};
 assert.equal(rayWallFraction(a,b,w),.4);
 assert.equal(rayWallFraction(a,b,{...w,oneSided:true,a:w.b,b:w.a}),null);
 const zones=createZone(emptyZones(),"z","Dark",{k:"rect",x:20,y:-10,w:40,h:20});
 zones.zones[0].darkness="block";zones.zones[0].operations=[{shape:{k:"rect",x:19,y:-11,w:11,h:22},erase:true}];
 assert.equal(firstMagicalDarknessDistance(zones,a,b),30);
 assert.equal(firstMagicalDarknessDistance(zones,a,{x:10,y:0}),null);
});
test("occlusion outline clips sampled rays at walls and darkness and handles unknown walls",()=>{
 const base={system:"PF2E",profile:{...defaultVision(),field:{angle:90,offset:90,limit:{value:8,unit:"grid"}}},observer:{x:0,y:0},observerRotation:0,grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:emptyZones(),ambient:"bright",lights:{sources:[],skipped:0},walls:[{a:{x:200,y:-1000},b:{x:200,y:1000},oneSided:false}],magicalDarkness:false};
 const outline=buildOcclusionOutline(base);
 assert.ok(outline.points.length<=OCCLUSION_MAX_RAYS+2);
 assert.ok(outline.points.slice(1,-1).every(p=>Math.abs(p.x-200)<1e-6));
 const zones=createZone(emptyZones(),"z","Dark",{k:"rect",x:100,y:-1000,w:50,h:2000});zones.zones[0].darkness="block";
 assert.ok(buildOcclusionOutline({...base,zones}).points.slice(1,-1).every(p=>Math.abs(p.x-100)<1e-6));
 assert.ok(buildOcclusionOutline({...base,zones,profile:{...base.profile,sense:"greaterDarkvision"}}).points.slice(1,-1).every(p=>Math.abs(p.x-200)<1e-6));
 assert.equal(buildOcclusionOutline({...base,walls:null}),null);
});
test("adaptive perception samples refine detected lighting transitions and stay bounded",()=>{
 const zones=createZone(emptyZones(),"z","Dim",{k:"rect",x:0,y:-1000,w:1000,h:2000});zones.zones[0].ruleLight="dim";
 const base={system:"PF2E",profile:{...defaultVision(),sense:"lowLight",field:{angle:360,offset:0,limit:{value:8,unit:"grid"}}},observer:{x:0,y:0},observerRotation:0,grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones,ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 const surface=buildVisionSurface(base);
 assert.ok(surface.samples.length<=SURFACE_MAX_PROBES);
 assert.ok(surface.samples.some(s=>s.size!==undefined&&s.size<surface.size&&s.color==="dim"));
 assert.ok(surface.samples.some(s=>s.color==="bright"));
 assert.ok(surface.samples.every(s=>s.color===(s.point.x>=0?"dim":"bright")));
});

import {playerVisionCard,playerVisionFocus,playerVisionMapFocus,summarizePlayerVision} from "../src/features/environment/playerVisionModel.ts";
test("player vision projection uses an allowlist and never returns private temporary links or geometry",()=>{
 const profile={...defaultVision(),sense:"darkvision",field:{angle:90,offset:0,limit:{value:20,unit:"feet"}},temporary:{sense:"greaterDarkvision",range:60,unit:"feet",conditionInstanceId:"private-link"},extra:"secret"};
 const card=playerVisionCard("own","Own",profile,[{id:"private-instance",conditionId:"dazzled"},{id:"other",conditionId:"unrelated"}],"PF2E");
 assert.deepEqual(Object.keys(card).sort(),["conditions","id","name","profile"]);
 assert.equal(card.profile.temporary,undefined);
 assert.equal(card.profile.extra,undefined);
 assert.equal(card.profile.sense,"darkvision");
 assert.deepEqual(card.conditions,[{id:"dazzled",conditionId:"dazzled"}]);
 assert.ok(!JSON.stringify(card).includes("private"));
 assert.deepEqual(card.profile.field,profile.field);
});
test("player focus never selects unassigned characters and supports multiple characters",()=>{
 const cards=[{id:"a"},{id:"b"}];
 assert.equal(playerVisionFocus(cards,""),"");
 assert.equal(playerVisionFocus(cards,"b"),"b");
 assert.equal(playerVisionFocus(cards,"enemy"),"");
 assert.equal(playerVisionFocus([{id:"a"}],"b"),"a");
 assert.equal(playerVisionFocus([],"a"),"");
 assert.equal(playerVisionMapFocus(cards,["enemy"]),"");
 assert.equal(playerVisionMapFocus(cards,["a","b"]),"");
 assert.equal(playerVisionMapFocus(cards,["a"]),"a");
});
test("player overview distinguishes known penalties and local native light signals",()=>{
 const a=playerVisionCard("a","A",defaultVision(),[],"PF2E");
 const b=playerVisionCard("b","B",defaultVision(),[{id:"x",conditionId:"dazzled"}],"PF2E");
 const c=playerVisionCard("c","C",{...defaultVision(),blinded:true},[],"PF2E");
 assert.deepEqual(summarizePlayerVision([{...a,nativeSignal:"detected"},{...b,nativeSignal:"unknown"},{...c,nativeSignal:"notDetected"}],"PF2E"),{total:3,blind:1,dazzled:1,noKnownPenalty:1,localLightDetected:1,localLightUnknown:1});
});

import {nearbyVisionWalls,reconcileVisionPreview} from "../src/features/environment/visionPreviewModel.ts";
import {visionCompatibilityStatus} from "../src/features/environment/fogCompatibilityModel.ts";
test("vision wall culling preserves crossing segments and unknown state",()=>{
 const crossing={a:{x:-1000,y:20},b:{x:1000,y:20},oneSided:false};
 const distant={a:{x:200,y:-500},b:{x:200,y:500},oneSided:true};
 const boundary={a:{x:100,y:-100},b:{x:100,y:100},oneSided:false};
 assert.deepEqual(nearbyVisionWalls([crossing,distant,boundary],{x:0,y:0},100),[crossing,boundary]);
 assert.equal(nearbyVisionWalls(null,{x:0,y:0},100),null);
});
test("vision preview reconciliation retains unchanged paths and removes duplicates",()=>{
 const existing=[{id:"a",key:"surface/bright",signature:"1"},{id:"dup",key:"surface/bright",signature:"1"},{id:"b",key:"ray/0",signature:"old"},{id:"legacy",key:"",signature:""}];
 assert.deepEqual(reconcileVisionPreview(existing,[{key:"surface/bright",signature:"1"},{key:"ray/0",signature:"new"},{key:"field",signature:"2"}]),{remove:["dup","b","legacy"],add:["ray/0","field"]});
 assert.deepEqual(reconcileVisionPreview([],[]),{remove:[],add:[]});
});
test("compatibility status is conservative about unknown native data",()=>{
 const unknown={known:false,walls:0,lights:0,fog:false};
 const clear={known:true,walls:0,lights:0,fog:false};
 assert.deepEqual(visionCompatibilityStatus("auto",unknown,false),{mode:"auto",signalsKnown:false,wallsKnown:false,protected:true,walls:null,lights:null,fog:null});
 assert.equal(visionCompatibilityStatus("auto",clear,true).protected,false);
 assert.equal(visionCompatibilityStatus("external",clear,true).protected,true);
 assert.equal(visionCompatibilityStatus("auto",{...clear,lights:1},true).protected,true);
});

import {surfaceDefaults,isLiquid} from "../src/features/environment/environmentFxModel.ts";
test("fluid surface settings preserve old records and validate bounds",()=>{
 const old={...defaultZoneFx(),fluid:"water"};
 assert.deepEqual(parseZoneFx(old),old);
 const ocean={...old,fluid:"ocean",surface:surfaceDefaults("ocean")};
 assert.deepEqual(parseZoneFx(ocean),ocean);
 assert.equal(parseZoneFx({...ocean,surface:{scale:0,waves:50,foam:50}}),null);
 assert.equal(parseZoneFx({...ocean,surface:{scale:100,waves:101,foam:50}}),null);
 assert.equal(parseZoneFx({...ocean,surface:{scale:100,waves:0,foam:NaN}}),null);
 assert.equal(parseZoneFx({...ocean,fluid:"smoke"}),null);
 assert.equal(isLiquid("magicFluid"),true);
 const zones=createZone(emptyZones(),"z","Ocean",{k:"rect",x:0,y:0,w:100,h:200});
 zones.zones[0].fx=ocean;
 assert.deepEqual(parseZones(zones),zones);
});
test("enhanced fluid shader has stable uniforms and respects reduced motion",()=>{
 const zones=createZone(emptyZones(),"z","Ocean",{k:"rect",x:0,y:0,w:100,h:200});
 zones.zones[0].fx={...defaultZoneFx(),fluid:"ocean"};
 const first=fxPlan(zones,null,"medium",false);
 assert.match(first.shader,/uniform vec4 surface0/);
 assert.match(first.shader,/vec4 oceanMaterial\(/);
 assert.match(first.shader,/float primary=sin\(/);
 assert.match(first.shader,/float secondary=sin\(/);
 assert.match(first.shader,/float chop=sin\(/);
 assert.match(first.shader,/vec4 seaLook=oceanMaterial\(p,seaTime,/);
 assert.match(first.shader,/float foam=seaLook.y;/);
 const low=fxPlan(zones,null,"low",false);
 assert.match(low.shader,/float wave=/);
 assert.doesNotMatch(low.shader,/vec4 oceanMaterial/);
 assert.doesNotMatch(first.shader,/uniform shader|scene\.eval/);
 assert.deepEqual(first.uniforms[1].value,{x:1.8,y:.8,z:.55,w:0});
 zones.zones[0].fx.surface={scale:50,waves:0,foam:100};
 const second=fxPlan(zones,null,"medium",false);
 assert.equal(first.shader,second.shader);
 assert.deepEqual(second.uniforms[1].value,{x:.5,y:0,z:1,w:0});
 assert.equal(fxPlan(zones,null,"medium",true).uniforms[0].value.y,0);
 assert.equal(fxPlan(zones,null,"off",false),null);
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 assert.match(fxPlan(zones,null,"medium",false).shader,/uniform vec4 surface0/);
 assert.doesNotMatch(fxPlan(zones,null,"low",false).shader,/uniform vec4 surface0/);
 zones.zones[0].fx={...defaultZoneFx(),fluid:"magicFluid"};
 assert.match(fxPlan(zones,null,"medium",false).shader,/vec3\(0.78,0.65,1.0\)/);
});

import {fluidWeatherSignals,weatherDrivenFluid,weatherDrivenZones} from "../src/features/environment/fluidWeatherModel.ts";
test("weather-responsive fluids preserve saved settings and bound artistic modulation",()=>{
 const base={...defaultZoneFx(),fluid:"ocean",direction:350,speed:150,weatherResponse:100,surface:{scale:125,waves:40,foam:30}};
 const storm={v:1,kinds:["rain","wind"],intensity:100,wind:150,direction:10};
 const changed=weatherDrivenFluid(base,storm);
 assert.equal(changed.direction,10);
 assert.equal(changed.speed,200);
 assert.deepEqual(changed.surface,{scale:125,waves:100,foam:85});
 assert.equal(base.direction,350);assert.equal(base.speed,150);assert.equal(base.surface.waves,40);
 assert.equal(weatherDrivenFluid(base,emptyWeather()),base);
 assert.equal(weatherDrivenFluid({...base,fluid:"waterfall"},storm).direction,350);
 assert.equal(weatherDrivenFluid({...base,weatherResponse:undefined},storm).direction,350);
 assert.equal(parseZoneFx({...base,weatherResponse:101}),null);
 assert.equal(parseZoneFx({...base,fluid:"lava"}),null);
 assert.equal(parseZoneFx(base).weatherResponse,100);
});
test("fluid weather respects local zone override and actual enabled weather layers",()=>{
 const base={...defaultZoneFx(),fluid:"water",weatherResponse:100};
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:100,h:200});
 zones.zones[0].fx=base;
 const storm={v:1,kinds:["rain","wind"],intensity:100,wind:150,direction:0};
 assert.equal(zones.zones[0].weather,"none");
 assert.deepEqual(weatherDrivenZones(zones,storm),zones);
 zones.zones[0].weather="inherit";
 assert.ok(weatherDrivenZones(zones,storm).zones[0].fx.surface.waves>55);
 const sheltered={...zones,zones:[{...zones.zones[0],weather:"none"}]};
 assert.deepEqual(weatherDrivenZones(sheltered,storm),sheltered);
 const rain={...sheltered,zones:[{...sheltered.zones[0],weather:"rain"}]};
 assert.ok(weatherDrivenZones(rain,emptyWeather()).zones[0].fx.surface.foam>25);
 assert.equal(zones.zones[0].fx.surface,undefined);
 assert.equal(fluidWeatherSignals({v:1,kinds:["rain"],intensity:100,effects:{rain:{enabled:false}}}).precipitation,0);
 assert.equal(fluidWeatherSignals({v:1,kinds:["wind"],intensity:50}).wind,.5);
});
test("weather-derived fluid uses existing shader and motion reduction",()=>{
 const zones=createZone(emptyZones(),"z","Ocean",{k:"rect",x:0,y:0,w:100,h:200});
 zones.zones[0].fx={...defaultZoneFx(),fluid:"ocean",weatherResponse:100};
 zones.zones[0].weather="inherit";
 const storm={v:1,kinds:["rain"],intensity:100,wind:150,direction:180};
 const a=fxPlan(zones,null,"medium",false),changed=weatherDrivenZones(zones,storm),b=fxPlan(changed,null,"medium",false);
 assert.equal(a.shader,b.shader);
 assert.notDeepEqual(a.uniforms,b.uniforms);
 assert.equal(fxPlan(changed,null,"medium",true).uniforms[0].value.y,0);
 assert.deepEqual(parseZones(zones),zones);
});

import {parseFlowPath,flowFromBrush,reverseFlow,flowCoordinates,MAX_FLOW_SEGMENTS} from "../src/features/environment/fluidFlowModel.ts";
test("fluid path validates bounded geometry and preserves significant turns",()=>{
 assert.equal(parseFlowPath({p:[0,0,0,0],speeds:[100]}),null);
 assert.equal(parseFlowPath({p:[0,0,100,0],speeds:[201]}),null);
 assert.equal(parseFlowPath({p:[0,0,Infinity,0],speeds:[100]}),null);
 const path=flowFromBrush([0,0,50,0,100,0,100,50,100,100]);
 assert.deepEqual(path,{p:[0,0,100,0,100,100],speeds:[100,100]});
 const long=flowFromBrush(Array.from({length:33},(_,i)=>[i*10,i%2*20]).flat());
 assert.ok(long.speeds.length<=MAX_FLOW_SEGMENTS);
 assert.deepEqual(long.p.slice(-2),[320,0]);
 const custom={...path,speeds:[50,150]};
 assert.deepEqual(reverseFlow(custom),{p:[100,100,100,0,0,0],speeds:[150,50]});
 assert.deepEqual(reverseFlow(reverseFlow(custom)),custom);
 assert.equal(parseZoneFx({...defaultZoneFx(),fluid:"pool",flow:path}),null);
 assert.deepEqual(parseZoneFx({...defaultZoneFx(),fluid:"water",flow:path}).flow,path);
});
test("current path uses cumulative length and local segment speed",()=>{
 const path={p:[0,0,100,0,100,100],speeds:[50,150]};
 const a=flowCoordinates(path,{x:40,y:10}),b=flowCoordinates(path,{x:90,y:60});
 assert.deepEqual(a,{distance:10,along:40,across:10,speed:50,index:0});
 assert.deepEqual(b,{distance:10,along:160,across:10,speed:150,index:1});
});
test("flow shader respects masks and reduced motion; portable style omits map coordinates",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 const flow={p:[10,10,100,10,100,100],speeds:[50,150]};
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",flow};
 const plan=fxPlan(zones,null,"medium",false);
 assert.match(plan.shader,/vec3 flowCoords0/);
 assert.match(plan.shader,/float localSpeed=min\(2.0,fx0.y\*path.z\)/);
 assert.match(plan.shader,/fxmask0\(coord\)/);
 assert.doesNotMatch(plan.shader,/uniform shader|scene\.eval/);
 assert.equal(fxPlan(zones,null,"medium",true).uniforms[0].value.y,0);
 assert.deepEqual(parseZones(zones),zones);
 const preset=captureAmbience("flow","Flow","custom",emptyWeather(),emptySolar(),"auto",zones.zones[0]);
 assert.equal(preset.zoneStyle.fx.flow,undefined);
});

import {defaultFluidShore} from "../src/features/environment/environmentFxModel.ts";
import {smoothFlowSpeed,flowSpeedEnds} from "../src/features/environment/fluidFlowModel.ts";
test("fluid edge settings are optional, bounded and restricted to liquids",()=>{
 const base={...defaultZoneFx(),fluid:"water"};
 assert.deepEqual(parseZoneFx(base),base);
 const shore=defaultFluidShore();
 assert.deepEqual(parseZoneFx({...base,shore}).shore,shore);
 assert.equal(parseZoneFx({...base,shore:{...shore,width:0}}),null);
 assert.equal(parseZoneFx({...base,shore:{...shore,slow:101}}),null);
 assert.equal(parseZoneFx({...base,fluid:"smoke",shore}),null);
 const zones=createZone(emptyZones(),"shore","Shore",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].fx={...base,shore};
 assert.deepEqual(parseZones(zones),zones);
});
test("flow speed blends continuously at adjacent segment ends",()=>{
 const path={p:[0,0,100,0,100,100],speeds:[50,150]};
 assert.deepEqual(flowSpeedEnds(path,0),{start:50,end:100});
 assert.equal(smoothFlowSpeed(path,0,1),100);
 assert.equal(smoothFlowSpeed(path,1,0),100);
 assert.equal(smoothFlowSpeed(path,0,.5),50);
 assert.equal(smoothFlowSpeed(path,1,.5),150);
 assert.equal(smoothFlowSpeed(path,0,.875),75);
 assert.equal(smoothFlowSpeed(path,1,.125),125);
});
test("shore shader uses painted mask including erasures and bounded quality variants",()=>{
 const zones=createZone(emptyZones(),"shore","Shore",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].operations=[{shape:{k:"circle",x:100,y:100,r:20},erase:true}];
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",shore:defaultFluidShore(),flow:{p:[10,10,100,10,100,100],speeds:[50,150]}};
 const plan=fxPlan(zones,null,"medium",false);
 assert.match(plan.shader,/uniform vec4 shore0/);
 assert.match(plan.shader,/m = min\(m, 1.0 -/);
 assert.match(plan.shader,/fxmask0\(coord\+vec2\(reach,0.0\)\)/);
 assert.match(plan.shader,/localSpeed\*=1.0-edge\*shore0.z/);
 assert.match(plan.shader,/smoothstep\(0.75,1.0,fraction\)/);
 assert.doesNotMatch(plan.shader,/uniform shader|scene\.eval/);
 assert.deepEqual(plan.uniforms.find(u=>u.name==="shore0").value,{x:.25,y:.6,z:.35,w:0});
 assert.doesNotMatch(fxPlan(zones,null,"low",false).shader,/coord\+vec2\(reach/);
 assert.equal(fxPlan(zones,null,"medium",true).uniforms[0].value.y,0);
 zones.zones[0].fx.shore.width=50;
 assert.equal(fxPlan(zones,null,"medium",false).shader,plan.shader);
 assert.equal(fxPlan(zones,null,"off",false),null);
});

import {FLUID_PRESETS,applyFluidPreset,defaultFluidAppearance} from "../src/features/environment/fluidPresets.ts";
test("fluid appearance and presets are validated and retain compatible authored settings",()=>{
 const base={...defaultZoneFx(),fluid:"water",filter:"frost",intensity:45,direction:120,weatherResponse:50,flow:{p:[0,0,100,0],speeds:[90]}};
 const appearance=defaultFluidAppearance("water");
 assert.deepEqual(parseZoneFx({...base,appearance}).appearance,appearance);
 assert.equal(parseZoneFx({...base,appearance:{...appearance,base:"#bad"}}),null);
 assert.equal(parseZoneFx({...base,appearance:{...appearance,depth:101}}),null);
 assert.equal(parseZoneFx({...defaultZoneFx(),fluid:"smoke",appearance}),null);
 assert.equal(FLUID_PRESETS.length,9);
 for(const p of FLUID_PRESETS){const fx=applyFluidPreset(base,p.id);assert.ok(fx);assert.deepEqual(parseZoneFx(fx),fx);assert.equal(fx.filter,"frost");assert.equal(fx.intensity,45);assert.equal(fx.direction,120);}
 assert.deepEqual(applyFluidPreset(base,"rapids").flow,base.flow);
 assert.equal(applyFluidPreset(base,"stillLake").flow,undefined);
 assert.equal(applyFluidPreset(base,"molten").weatherResponse,undefined);
 assert.equal(applyFluidPreset(base,"unknown"),null);
});
test("fluid color and depth uniforms change without shader recompilation",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].fx=applyFluidPreset(undefined,"clearStream");
 const first=fxPlan(zones,null,"medium",false);
 assert.match(first.shader,/uniform vec4 baseColor0/);
 assert.match(first.shader,/shade=mix\(q,q\*q,baseColor0.w\)/);
 assert.match(first.shader,/highlightColor0.w/);
 assert.doesNotMatch(first.shader,/uniform shader|scene\.eval/);
 zones.zones[0].fx.appearance={base:"#ff0000",highlight:"#00ff00",crest:"#0000ff",depth:75,opacity:0};
 const second=fxPlan(zones,null,"medium",false);
 assert.equal(first.shader,second.shader);
 assert.deepEqual(second.uniforms.find(u=>u.name==="baseColor0").value,{x:1,y:0,z:0,w:.75});
 assert.deepEqual(second.uniforms.find(u=>u.name==="highlightColor0").value,{x:0,y:1,z:0,w:0});
 assert.deepEqual(second.uniforms.find(u=>u.name==="crestColor0").value,{x:0,y:0,z:1,w:0});
 assert.equal(fxPlan(zones,null,"medium",true).uniforms[0].value.y,0);
});
test("fluid appearance survives scene backup and portable ambience capture",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].fx=applyFluidPreset(undefined,"rapids");
 assert.deepEqual(parseZones(zones),zones);
 assert.doesNotThrow(()=>validateEnvironmentScene({["fr.quentin.tactical-gm-suite/environment/zones"]:zones},[]));
 const captured=captureAmbience("fluid","Fluid","custom",emptyWeather(),emptySolar(),"auto",zones.zones[0]);
 assert.deepEqual(captured.zoneStyle.fx.appearance,zones.zones[0].fx.appearance);
 assert.equal(captured.zoneStyle.fx.flow,undefined);
});

import {defaultColorGrade,parseColorGrade,activeColorGrade,COLOR_GRADE_PRESETS,colorGradeUniforms} from "../src/features/environment/colorGradeModel.ts";
test("global color grade is optional, bounded and disabled in protected mode",()=>{
 const neutral=defaultColorGrade();assert.equal(activeColorGrade(neutral,false),null);
 for(const p of COLOR_GRADE_PRESETS)assert.deepEqual(parseColorGrade(p.grade),p.grade);
 const colorGrade={...neutral,contrast:150,saturation:0,tint:"#ff0000",strength:50};
 assert.equal(parseColorGrade({...colorGrade,brightness:151}),null);
 assert.equal(parseColorGrade({...colorGrade,tint:"#abc"}),null);
 assert.equal(activeColorGrade(colorGrade,true),null);
 assert.deepEqual(activeColorGrade(colorGrade,false),colorGrade);
 const solar={...emptySolar(),colorGrade};assert.deepEqual(parseSolar(solar),solar);
 assert.deepEqual(colorGradeUniforms(colorGrade)[0].value,{x:1,y:1.5,z:0,w:.5});
 assert.deepEqual(deriveSolar(solar),deriveSolar(emptySolar()));
 assert.doesNotThrow(()=>validateEnvironmentScene({["fr.quentin.tactical-gm-suite/environment/solar"]:solar},[]));
 assert.doesNotMatch(protectedLightingShader(emptyZones(),[]),/colorControls|scene\.eval/);
});
test("color grade remains independent of solar mode and survives ambience capture",()=>{
 const solar={...emptySolar(),colorGrade:{...defaultColorGrade(),saturation:0}};
 const meta={["fr.quentin.tactical-gm-suite/environment/solar"]:solar};
 const result=renderEnvironment(meta);
 assert.equal(result.grade,null);
 assert.deepEqual(result.colorGrade,solar.colorGrade);
 assert.notEqual(result.solarKey,renderEnvironment({}).solarKey);
 const preset=captureAmbience("grade","Grade","custom",emptyWeather(),solar,"auto");
 assert.deepEqual(preset.solar.colorGrade,solar.colorGrade);
});
test("custom zone overlay has validated color and independent opacity uniforms",()=>{
 const fx={...defaultZoneFx(),filter:"custom",filterStyle:{color:"#123456",opacity:80}};
 assert.deepEqual(parseZoneFx(fx),fx);
 assert.equal(parseZoneFx({...fx,filterStyle:undefined}),null);
 assert.equal(parseZoneFx({...fx,filterStyle:{color:"#bad",opacity:80}}),null);
 assert.equal(parseZoneFx({...fx,filterStyle:{color:"#123456",opacity:101}}),null);
 const zones=createZone(emptyZones(),"z","Tint",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].fx=fx;
 const a=fxPlan(zones,null,"medium",false);
 assert.match(a.shader,/uniform vec4 overlay0/);
 assert.match(a.shader,/overlay0.w/);
 assert.doesNotMatch(a.shader,/uniform shader|scene\.eval/);
 assert.deepEqual(parseZones(zones),zones);
 zones.zones[0].fx={...fx,filterStyle:{color:"#ffffff",opacity:20}};
 const b=fxPlan(zones,null,"medium",false);
 assert.equal(a.shader,b.shader);
 assert.deepEqual(b.uniforms.find(u=>u.name==="overlay0").value,{x:1,y:1,z:1,w:.2});
});

import {blendColorGrade,colorTransitionMs} from "../src/features/environment/colorGradeModel.ts";
import {defaultAtmosphere,parseAtmosphere} from "../src/features/environment/atmosphereModel.ts";
test("grade transitions have neutral endpoints and bounded vignette",()=>{
 const target={...defaultColorGrade(),brightness:80,tint:"#000000",strength:100,vignette:40,transitionMs:800};
 assert.deepEqual(parseColorGrade(target),target);
 assert.equal(parseColorGrade({...target,vignette:61}),null);
 assert.equal(parseColorGrade({...target,transitionMs:2001}),null);
 assert.equal(blendColorGrade(null,target,0),null);
 assert.deepEqual(blendColorGrade(null,target,1),target);
 const mid=blendColorGrade(null,target,.5);
 assert.equal(mid.brightness,90);assert.equal(mid.vignette,20);assert.equal(mid.tint,"#808080");
 assert.equal(colorTransitionMs(target,null),800);
 assert.equal(colorTransitionMs(target,{...target,transitionMs:0}),0);
 assert.equal(activeColorGrade(mid,true),null);
 assert.equal(blendColorGrade(target,null,1),null);
 assert.equal(colorGradeUniforms(target).find(u=>u.name==="colorVignette").value,.4);
 assert.ok(activeColorGrade({...defaultColorGrade(),vignette:20},false));
});
test("independent atmosphere is validated and can render without fluid or filter",()=>{
 const atmosphere=defaultAtmosphere("arcaneMist"),fx={...defaultZoneFx(),atmosphere};
 assert.deepEqual(parseAtmosphere(atmosphere),atmosphere);
 assert.equal(parseAtmosphere({...atmosphere,opacity:61}),null);
 assert.equal(parseAtmosphere({...atmosphere,kind:"unknown"}),null);
 assert.deepEqual(parseZoneFx(fx),fx);
 const zones=createZone(emptyZones(),"z","Mist",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].fx=fx;
 const plan=fxPlan(zones,null,"medium",false);
 assert.match(plan.shader,/uniform vec4 atmosphereColor0/);
 assert.match(plan.shader,/weight=m0\*fx0.x\*atmosphereColor0.w/);
 assert.doesNotMatch(plan.shader,/uniform shader|scene\.eval/);
 assert.deepEqual(parseZones(zones),zones);
 assert.equal(fxPlan(zones,null,"medium",true).uniforms.find(u=>u.name==="atmosphereMotion0").value.x,0);
 assert.equal(fxPlan(zones,null,"off",false),null);
 const captured=captureAmbience("mist","Mist","magic",emptyWeather(),emptySolar(),"auto",zones.zones[0]);
 assert.deepEqual(captured.zoneStyle.fx.atmosphere,atmosphere);
});
test("atmosphere can coexist with liquid and overlay and settings use uniforms",()=>{
 const zones=createZone(emptyZones(),"z","Mist",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",filter:"frost",atmosphere:defaultAtmosphere("heatHaze")};
 const a=fxPlan(zones,null,"medium",false);
 assert.match(a.shader,/atmosphereColor0/);
 assert.match(a.shader,/vec3\(0.5,0.78,1.0\)/);
 zones.zones[0].fx.atmosphere.opacity=50;
 const b=fxPlan(zones,null,"medium",false);
 assert.equal(a.shader,b.shader);
 assert.equal(b.uniforms.find(u=>u.name==="atmosphereColor0").value.w,.5);
});

import {parseZoneColorGrade,COLOR_GRADE_HELPER} from "../src/features/environment/colorGradeModel.ts";
import {zoneColorPlan,zoneColorGeometryKey,zoneColorKey} from "../src/features/environment/zoneColorGrade.ts";
import {ATMOSPHERE_PRESETS} from "../src/features/environment/atmosphereModel.ts";
test("hue and static grain are bounded and transition locally",()=>{
 const g={...defaultColorGrade(),hue:90,grain:20};
 assert.deepEqual(parseColorGrade(g),g);
 assert.equal(parseColorGrade({...g,hue:181}),null);
 assert.equal(parseColorGrade({...g,grain:26}),null);
 assert.ok(activeColorGrade(g,false));
 assert.equal(activeColorGrade(g,true),null);
 assert.equal(blendColorGrade(null,g,.5).hue,45);
 assert.equal(blendColorGrade(null,g,.5).grain,10);
 assert.deepEqual(colorGradeUniforms(g).find(u=>u.name==="colorDetail").value,{x:Math.PI/2,y:.2});
 assert.doesNotMatch(COLOR_GRADE_HELPER,/scene\.eval|clock\(|uniform float time/);
});
test("local color grades use composite masks, stable geometry and protected bypass",()=>{
 const zones=createZone(emptyZones(),"a","A",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].colorGrade={...defaultColorGrade(),saturation:0};
 zones.zones[0].operations=[{shape:{k:"circle",x:50,y:50,r:10},erase:true}];
 const second=createZone(zones,"b","B",{k:"rect",x:100,y:0,w:200,h:200});
 second.zones[1].colorGrade=defaultColorGrade();
 const a=zoneColorPlan(second);
 assert.match(a.masks,/zoneColorMask0/);
 assert.match(a.masks,/m = min\(m, 1.0 -/);
 assert.ok(a.apply.indexOf("zoneColorMask0")<a.apply.indexOf("zoneColorMask1"));
 assert.match(a.apply,/applyColorGrade\(localBase/);
 assert.equal(zoneColorPlan(second,true).active,false);
 assert.equal(zoneColorPlan(second,true).uniforms.length,0);
 assert.equal(parseZoneColorGrade({...defaultColorGrade(),vignette:20}),null);
 const changed=structuredClone(second);changed.zones[0].colorGrade.saturation=80;
 assert.equal(zoneColorGeometryKey(second),zoneColorGeometryKey(changed));
 assert.notEqual(zoneColorKey(second),zoneColorKey(changed));
 assert.deepEqual(parseZones(second),second);
 assert.doesNotMatch(protectedLightingShader(second,[]),/zoneGrade|scene\.eval/);
});
test("zone color grade and atmospheric presets are portable",()=>{
 const zones=createZone(emptyZones(),"a","A",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].colorGrade={...defaultColorGrade(),hue:-40,grain:5};
 assert.equal(ATMOSPHERE_PRESETS.length,9);
 for(const p of ATMOSPHERE_PRESETS)assert.deepEqual(parseAtmosphere(p.atmosphere),p.atmosphere);
 zones.zones[0].fx={...defaultZoneFx(),atmosphere:ATMOSPHERE_PRESETS[0].atmosphere};
 assert.doesNotThrow(()=>validateEnvironmentScene({["fr.quentin.tactical-gm-suite/environment/zones"]:zones},[]));
 const captured=captureAmbience("local","Local","magic",emptyWeather(),emptySolar(),"auto",zones.zones[0]);
 assert.deepEqual(captured.zoneStyle.colorGrade,zones.zones[0].colorGrade);
 assert.deepEqual(captured.zoneStyle.fx.atmosphere,zones.zones[0].fx.atmosphere);
});

import {defaultSolarCycle,parseSolarCycle,parseSolarCycles,selectSolarCycle,updateSolarCycles,advancedSolarGrade} from "../src/features/environment/solarCycleModel.ts";
test("advanced solar cycles validate timing and stable scope priority",()=>{
 const base=defaultSolarCycle(),season={...base,sunrise:7},biome={...base,sunrise:8},both={...base,sunrise:9};
 const cycles=[{cycle:base},{seasonId:"s",cycle:season},{biomeId:"b",cycle:biome},{seasonId:"s",biomeId:"b",cycle:both}];
 assert.deepEqual(parseSolarCycles(cycles),cycles);
 assert.equal(selectSolarCycle(cycles,"s","b").sunrise,9);
 assert.equal(selectSolarCycle(cycles,"other","b").sunrise,8);
 assert.equal(selectSolarCycle(cycles,"s","other").sunrise,7);
 assert.equal(selectSolarCycle(cycles).sunrise,6);
 assert.equal(parseSolarCycles([...cycles,cycles[0]]),null);
 assert.equal(parseSolarCycle({...base,sunrise:1,dawnMinutes:180}),null);
 assert.equal(parseSolarCycle({...base,sunrise:11,sunset:13,dawnMinutes:180,duskMinutes:180}),null);
 assert.equal(parseSolarCycle({...base,looks:{...base.looks,day:{brightness:101,tint:"#ffffff",saturation:100}}}),null);
 assert.equal(updateSolarCycles(cycles,{seasonId:"s",biomeId:"b"},null).length,3);
});
test("advanced solar transitions remain continuous and preserve explicit rules phases",()=>{
 const cycle={...defaultSolarCycle(),dawnMinutes:120,duskMinutes:90};
 const at=h=>advancedSolarGrade(cycle,h,false,0,1);
 assert.equal(at(3.99).phase,"night");
 assert.equal(at(4).phase,"dawn");
 assert.equal(at(6).phase,"day");
 assert.equal(at(18).phase,"dusk");
 assert.equal(at(19.5).phase,"night");
 for(const h of [4,6,8,16.5,18,19.5])assert.ok(Math.abs(at(h-.00001).brightness-at(h+.00001).brightness)<=.01);
 assert.equal(advancedSolarGrade(cycle,12,true,100,.5).brightness,.36);
 assert.ok(advancedSolarGrade(cycle,0,false,100,1).brightness>at(0).brightness);
 assert.ok(advancedSolarGrade(cycle,12,false,0,.5).brightness<at(12).brightness);
 const state={...emptySolar(),mode:"manual",minute:270,cycles:[{cycle}]};
 assert.equal(deriveSolar(state).phase,"dawn");
 assert.equal(deriveSolar({...state,cycles:undefined}).phase,"night");
});
test("advanced cycles survive scene backup and strip calendar scopes from portable ambience",()=>{
 const cycle=defaultSolarCycle(),state={...emptySolar(),mode:"auto",owner:"gm",cycles:[{cycle},{seasonId:"s",biomeId:"b",cycle:{...cycle,sunrise:8}}]};
 assert.deepEqual(parseSolar(state),state);
 assert.equal(deriveSolar(state,{absoluteDay:1,hour:7,minute:0,seasonId:"s",biomeId:"b"}).phase,"dawn");
 assert.doesNotThrow(()=>validateEnvironmentScene({["fr.quentin.tactical-gm-suite/environment/solar"]:state},[]));
 const captured=captureAmbience("cycle","Cycle","custom",emptyWeather(),state,"auto");
 assert.deepEqual(captured.solar.cycles,[{cycle}]);
});

import {defaultMoonProfile,parseMoonProfiles,moonWindowFactor,combineMoonLight,updateMoonProfiles} from "../src/features/environment/moonLightModel.ts";
test("individual moon profiles validate daily windows including midnight",()=>{
 const profile={...defaultMoonProfile("a"),window:{rise:1080,set:360}};
 assert.deepEqual(parseMoonProfiles([profile]),[profile]);
 assert.equal(parseMoonProfiles([profile,profile]),null);
 assert.equal(parseMoonProfiles([{...profile,intensity:101}]),null);
 assert.equal(parseMoonProfiles([{...profile,window:{rise:360,set:360}}]),null);
 assert.equal(moonWindowFactor(profile.window,0),1);
 assert.equal(moonWindowFactor(profile.window,720),0);
 assert.equal(moonWindowFactor(profile.window,1080),0);
 assert.equal(moonWindowFactor(profile.window,1095),.5);
 assert.equal(moonWindowFactor(profile.window,345),.5);
 assert.deepEqual(updateMoonProfiles([profile],"a",null),[]);
});
test("multiple moons combine weighted color, capped illumination and weather",()=>{
 const signals=[{id:"a",illumination:100},{id:"b",illumination:100}];
 const profiles=[{...defaultMoonProfile("a"),color:"#ff0000",intensity:50},{...defaultMoonProfile("b"),color:"#0000ff",intensity:50}];
 assert.deepEqual(combineMoonLight(signals,profiles,0),{illumination:100,tint:[.5,0,.5]});
 assert.equal(combineMoonLight(signals,profiles,0,.5).illumination,50);
 assert.equal(combineMoonLight(signals,[{...profiles[0],enabled:false},profiles[1]],0).illumination,50);
 assert.equal(combineMoonLight(signals,[],0).illumination,100);
 assert.equal(combineMoonLight(undefined,profiles,0).illumination,0);
 assert.equal(combineMoonLight([{id:"a",illumination:25},{id:"a",illumination:25}],[],0).illumination,25);
});
test("lunar visual contribution follows Calendar without changing rules phase or portable scope",()=>{
 const state={...emptySolar(),mode:"auto",owner:"gm",moonProfiles:[{...defaultMoonProfile("a"),color:"#ff0000"}]};
 const climate={absoluteDay:1,hour:0,minute:0,biomeId:"forest",moonIllumination:100,moonSignals:[{id:"a",illumination:100}]};
 const night=deriveSolar(state,climate),none=deriveSolar({...state,moons:false},climate);
 assert.equal(night.phase,none.phase);assert.equal(night.phase,"night");
 assert.ok(night.brightness>none.brightness);assert.ok(night.tint[0]>none.tint[0]);
 assert.ok(deriveSolar(state,{...climate,weatherState:"storm"}).brightness<night.brightness);
 assert.equal(deriveSolar(state,{...climate,biomeId:"cave"}).moon,0);
 assert.deepEqual(deriveSolar({...state,mode:"manual",minute:0},climate),deriveSolar({...state,mode:"manual",minute:0,moonProfiles:undefined},climate));
 assert.deepEqual(parseSolar(state),state);
 assert.doesNotThrow(()=>validateEnvironmentScene({["fr.quentin.tactical-gm-suite/environment/solar"]:state},[]));
 const captured=captureAmbience("moon","Moon","magic",emptyWeather(),state,"auto");
 assert.equal(captured.solar.moonProfiles,undefined);
});

import {solarDailyPreview,solarPreviewBands} from "../src/features/environment/solarPreviewModel.ts";
import {SOLAR_CYCLE_PRESETS,MOON_LIGHT_PRESETS,solarPreset,moonPreset} from "../src/features/environment/solarPresets.ts";
import {solarSyncKey} from "../src/features/environment/solarModel.ts";
import {phaseLight} from "../src/features/environment/environmentModel.ts";
test("daily preview derives real solar curve and rules phase, not a forecast",()=>{
 const cycle=defaultSolarCycle(),state={...emptySolar(),mode:"auto",owner:"gm",cycles:[{cycle}],moonProfiles:[{...defaultMoonProfile("a"),window:{rise:1080,set:360}}]};
 const climate={absoluteDay:42,hour:0,minute:0,biomeId:"forest",moonSignals:[{id:"a",illumination:100}],moonIllumination:100};
 assert.equal(solarDailyPreview(emptySolar()),null);
 assert.equal(solarDailyPreview(state),null);
 const points=solarDailyPreview(state,climate);
 assert.equal(points.length,97);assert.equal(points[96].minute,1440);
 assert.equal(points[0].brightness,deriveSolar(state,climate).brightness);
 assert.ok(points[0].brightness>points[0].withoutMoons);
 assert.equal(points[48].brightness,points[48].withoutMoons);
 assert.equal(points[24].light,"bright");
 assert.equal(points[20].light,"dim");
 assert.equal(points[0].light,"dark");
 assert.deepEqual(solarPreviewBands(points).map(p=>p.phase),["night","dawn","day","dusk","night"]);
 assert.equal(solarDailyPreview({...state,mode:"manual",minute:0})[0].brightness,cycle.looks.night.brightness/100);
});
test("solar and lunar presets validate and do not overwrite moon identity or schedule",()=>{
 assert.equal(SOLAR_CYCLE_PRESETS.length,6);assert.equal(MOON_LIGHT_PRESETS.length,6);
 for(const p of SOLAR_CYCLE_PRESETS)assert.deepEqual(solarPreset(p.id),p.cycle);
 const profile={...defaultMoonProfile("custom"),enabled:false,window:{rise:1080,set:360}};
 for(const p of MOON_LIGHT_PRESETS){const next=moonPreset(p.id,profile);assert.deepEqual(parseMoonProfiles([next]),[next]);assert.equal(next.id,profile.id);assert.equal(next.enabled,false);assert.deepEqual(next.window,profile.window);}
 assert.equal(solarPreset("missing"),null);assert.equal(moonPreset("missing",profile),null);
});
test("solar sync ignores projected grade and visual post-process but observes cycle changes",()=>{
 const state={...emptySolar(),mode:"auto",owner:"gm"};
 assert.equal(solarSyncKey(state),solarSyncKey({...state,grade:deriveSolar(state),colorGrade:defaultColorGrade()}));
 assert.notEqual(solarSyncKey(state),solarSyncKey({...state,moonProfiles:[]}));
 assert.notEqual(solarSyncKey(state),solarSyncKey({...state,cycles:[{cycle:defaultSolarCycle()}]}));
 assert.equal(phaseLight("indoor"),"dark");assert.equal(phaseLight("dusk"),"dim");assert.equal(phaseLight("day"),"bright");
});

import {defaultAmbienceParts,selectedAmbienceParts} from "../src/features/environment/ambienceModel.ts";
test("modular rich ambiences retain legacy IDs and validated reusable styles",()=>{
 const legacy=["forestNight","forestDawn","forestRain","mountainSnow","mountainClear","seaStorm","seaMist","desertHeat","desertNight","dungeon","volcano","caveWater","cityRain","cityNight","magicForest","haunted"];
 assert.deepEqual(BUILTIN_AMBIENCES.slice(0,16).map(p=>p.id),legacy.map(id=>"builtin-"+id));
 const rich=BUILTIN_AMBIENCES.slice(16);assert.equal(rich.length,21);
 for(const p of rich){assert.equal(p.solar.cycles.length,1);assert.ok(parseAmbienceLibrary({...emptyAmbiences(),presets:[p]}));}
 const river=rich.find(p=>p.name==="riverRapids");
 assert.equal(river.zoneStyle.fx.fluid,"water");assert.equal(river.zoneStyle.fx.weatherResponse,80);
 assert.ok(river.zoneStyle.fx.appearance);assert.ok(river.zoneStyle.fx.shore);
 const cavern=rich.find(p=>p.name==="toxicCavern");assert.equal(cavern.zoneStyle.fx.atmosphere.kind,"arcaneMist");
 assert.equal(cavern.zoneStyle.fx.fluid,"magicFluid");
});
test("selective ambience application leaves unselected zone untouched and rejects empty selection",()=>{
 const p=BUILTIN_AMBIENCES.find(p=>p.name==="riverRapids");
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 const parts={weather:true,solar:false,ambient:false,zone:false};
 const result=applyAmbience(p,"gm",false,zones,"z",parts);
 assert.deepEqual(result.selected,parts);assert.equal(result.zones,undefined);
 const onlyZone={weather:false,solar:false,ambient:false,zone:true};
 const zoneResult=applyAmbience(p,"gm",false,zones,"z",onlyZone);
 assert.deepEqual(zoneResult.selected,onlyZone);
 assert.deepEqual(zoneResult.zones.zones[0].shape,zones.zones[0].shape);
 assert.equal(zoneResult.zones.zones[0].fx.weatherResponse,80);
 assert.equal(applyAmbience(p,"gm",false,zones,undefined,onlyZone),null);
 assert.deepEqual(selectedAmbienceParts(defaultAmbienceParts(),false),{weather:true,solar:true,ambient:true,zone:false});
});

import {eventPlayback,eventDuration,parseEventStep,MAX_EVENT_SECONDS} from "../src/features/environment/environmentFxModel.ts";
import {EVENT_PRESETS,eventPreset,validateEventSteps} from "../src/features/environment/eventPresets.ts";
test("event sequences validate bounded steps and preserve legacy format",()=>{
 const base={v:1,id:"e",kind:"mist",start:100000,duration:6,intensity:80};
 assert.deepEqual(parseEvent(base),base);
 const event={...base,fadeMs:2000,zoneId:"z",steps:[{kind:"magic",duration:10,intensity:50,fadeMs:3000}]};
 assert.deepEqual(parseEvent(event),event);
 assert.equal(eventDuration(event),16);
 assert.equal(parseEvent({...event,fadeMs:3001}),null);
 assert.equal(parseEvent({...event,steps:[]}),null);
 assert.equal(parseEvent({...event,duration:60,steps:Array.from({length:3},()=>({kind:"mist",duration:60,intensity:50}))}),null);
 assert.equal(parseEventStep({kind:"mist",duration:5,intensity:50,fadeMs:499}),null);
 assert.equal(MAX_EVENT_SECONDS,180);
});
test("event playback reconstructs current step after late join and stops at expiry",()=>{
 const event={v:1,id:"e",kind:"mist",start:100000,duration:6,intensity:80,fadeMs:2000,zoneId:"z",steps:[{kind:"magic",duration:10,intensity:50,fadeMs:3000}]};
 assert.equal(eventPlayback(event,99000).active,false);
 assert.equal(eventPlayback(event,101000).alpha,.4);
 assert.equal(eventPlayback(event,105000).alpha,.4);
 const next=eventPlayback(event,106000);
 assert.equal(next.index,1);assert.equal(next.event.kind,"magic");assert.equal(next.event.zoneId,"z");assert.equal(next.alpha,0);
 assert.equal(eventPlayback(event,109000).alpha,.5);
 assert.equal(eventPlayback(event,115000).remaining,1);
 assert.equal(eventPlayback(event,116000).active,false);
 const zones=createZone(emptyZones(),"z","Zone",{k:"rect",x:0,y:0,w:100,h:200});
 const plan=fxPlan(zones,next.event,"medium",false);
 assert.equal(plan.hasEvent,true);assert.doesNotMatch(plan.shader,/scene\.eval|uniform shader/);
 assert.equal(fxPlan(zones,next.event,"medium",true),null);
});
test("event catalogue returns validated independent editable drafts",()=>{
 assert.equal(EVENT_PRESETS.length,15);
 for(const p of EVENT_PRESETS)assert.deepEqual(eventPreset(p.id),p.steps);
 const draft=eventPreset("stormFront");draft[0].intensity=0;
 assert.notEqual(eventPreset("stormFront")[0].intensity,0);
 assert.equal(eventPreset("unknown"),null);
 assert.equal(validateEventSteps([]),null);
 assert.equal(validateEventSteps(Array.from({length:5},()=>({kind:"mist",duration:3,intensity:50}))),null);
});

import {emptyEventLibrary,parseEventLibrary,mergeEventLibraries,MAX_PERSONAL_EVENTS} from "../src/features/environment/eventLibraryModel.ts";
import {calendarEventMinute,parseEventSchedule,planScheduledEvents,scheduledPlayback,scheduleClock,MAX_EVENT_SCHEDULES} from "../src/features/environment/eventScheduleModel.ts";
test("personal event library validates portable sequences and resolves ID conflicts",()=>{
 const p={id:"p",name:"Mist",steps:[{kind:"mist",duration:15,intensity:60}]};
 const library=parseEventLibrary({...emptyEventLibrary(),presets:[p]});
 assert.deepEqual(library.presets,[p]);
 assert.equal(mergeEventLibraries(library,library,()=>"unused").presets.length,1);
 const merged=mergeEventLibraries(library,{...library,presets:[{...p,name:"Other"}]},()=>"new");
 assert.equal(merged.presets[1].id,"new");
 assert.throws(()=>parseEventLibrary({...library,presets:[p,p]}),/invalid/);
 assert.throws(()=>parseEventLibrary({...library,presets:[{...p,steps:[]}]}),/invalid/);
 assert.throws(()=>parseEventLibrary({...library,presets:Array.from({length:MAX_PERSONAL_EVENTS+1},(_,i)=>({...p,id:String(i)}))}),/invalid/);
});
test("Calendar schedules validate time and consume one-off and daily events without replay after rewind",()=>{
 const steps=[{kind:"mist",duration:15,intensity:60}],now=calendarEventMinute({absoluteDay:10,hour:18,minute:0});
 assert.deepEqual(scheduleClock(now),{day:10,hour:18,minute:0});
 assert.equal(calendarEventMinute({absoluteDay:10,hour:24,minute:0}),null);
 assert.deepEqual(scheduleClock(-1),{day:-1,hour:23,minute:59});
 const config={v:1,owner:"gm",entries:[{id:"once",nextMinute:now,repeat:"once",steps},{id:"daily",nextMinute:now,repeat:"daily",steps}]};
 assert.deepEqual(parseEventSchedule(config),config);
 assert.equal(parseEventSchedule({...config,entries:[...config.entries,config.entries[0]]}),null);
 assert.equal(parseEventSchedule({...config,entries:Array.from({length:MAX_EVENT_SCHEDULES+1},(_,i)=>({...config.entries[0],id:String(i)}))}),null);
 assert.equal(planScheduledEvents(config,now-1,false,()=>true),null);
 const plan=planScheduledEvents(config,now,false,()=>true);
 assert.equal(plan.launch.entry.id,"once");
 assert.deepEqual(plan.config.entries,[{...config.entries[1],nextMinute:now+1440}]);
 assert.equal(planScheduledEvents(plan.config,now,false,()=>true),null);
 assert.equal(planScheduledEvents(plan.config,now-60,false,()=>true),null);
 const next=planScheduledEvents(plan.config,now+1440,false,()=>true);
 assert.equal(next.launch.entry.id,"daily");
 assert.equal(next.config.entries[0].nextMinute,now+2880);
});
test("scheduled events skip blocked, stale and missing zone occurrences and never queue duplicates",()=>{
 const steps=[{kind:"gust",duration:6,intensity:40},{kind:"mist",duration:10,intensity:50}],entry={id:"e",nextMinute:100,repeat:"daily",zoneId:"z",steps},config={v:1,owner:"gm",entries:[entry]};
 assert.equal(planScheduledEvents(config,100,true,()=>true).launch,null);
 assert.equal(planScheduledEvents(config,100,false,()=>false).launch,null);
 assert.equal(planScheduledEvents(config,116,false,()=>true).launch,null);
 const late=planScheduledEvents(config,100+1440*3+5,false,()=>true);
 assert.equal(late.launch.due,4420);
 assert.equal(late.config.entries[0].nextMinute,5860);
 const event=scheduledPlayback(late.launch.entry,late.launch.due,123456);
 assert.equal(event.id,"s-e-4420");assert.equal(event.zoneId,"z");assert.deepEqual(event.steps,steps.slice(1));
 assert.equal(eventDuration(event),16);
 assert.equal(planScheduledEvents(late.config,4425,false,()=>true),null);
});

import {planContextEvent,contextEventPlayback} from "../src/features/environment/contextAmbienceModel.ts";
test("context event configuration validates independent copied sequences and tavern link",()=>{
 const steps=[{kind:"mist",duration:15,intensity:60}],base={v:1,owner:"gm",revision:"r",slots:{}};
 const config=parseContextConfig({...base,events:{bossIntro:steps}});
 assert.deepEqual(config.events.bossIntro,steps);
 assert.notEqual(config.events.bossIntro,steps);
 assert.equal(parseContextConfig({...base,events:{unknown:steps}}),null);
 assert.equal(parseContextConfig({...base,events:{combat:[]}}),null);
 assert.equal(parseContextConfig({...base,events:{tavern:steps}}),null);
 assert.ok(parseContextConfig({...base,tavernId:"t",events:{tavern:steps}}));
 assert.deepEqual(parseContextConfig({...base,events:{}}),base);
 assert.equal(contextEventPlayback(steps,"id",1000).duration,15);
});
test("context events consume simultaneous edges and do not replay on hydration or config edits",()=>{
 const steps=[{kind:"mist",duration:15,intensity:60}],config={v:1,owner:"gm",revision:"r",slots:{},events:{bossIntro:steps,bossCombat:steps,combat:steps,bossVictory:steps,combatEnd:steps}};
 const idle={combat:false,boss:false,introUntil:0,victoryUntil:0,combatEndUntil:0,tavern:false};
 const fight={...idle,combat:true,boss:true,introUntil:2000};
 const initial=planContextEvent(null,config,idle,1000);
 assert.equal(initial.slot,undefined);
 const start=planContextEvent(initial.state,config,fight,1100);
 assert.equal(start.slot,"bossIntro");
 assert.equal(planContextEvent(start.state,config,fight,1200).slot,undefined);
 assert.equal(planContextEvent(start.state,config,fight,2100).slot,undefined);
 assert.equal(planContextEvent(null,config,fight,1200).slot,undefined);
 assert.equal(planContextEvent(start.state,{...config,revision:"new"},fight,1200).slot,undefined);
 const end=planContextEvent(start.state,config,{...idle,victoryUntil:5000,combatEndUntil:5000},3000);
 assert.equal(end.slot,"bossVictory");
 assert.equal(planContextEvent(end.state,config,{...idle,victoryUntil:5000,combatEndUntil:5000},3500).slot,undefined);
});

import {eventReserved} from "../src/features/environment/environmentFxModel.ts";
test("event source is optional, validated and preserved across sequence playback",()=>{
 const steps=[{kind:"mist",duration:5,intensity:50},{kind:"gust",duration:6,intensity:60}];
 const legacy={v:1,id:"e",start:10000,...steps[0]};
 assert.deepEqual(parseEvent(legacy),legacy);
 for(const origin of ["manual","calendar","context"]){
  const event=parseEvent({...legacy,origin,steps:steps.slice(1)});
  assert.equal(event.origin,origin);
  assert.equal(eventPlayback(event,16000).event.origin,origin);
 }
 assert.equal(parseEvent({...legacy,origin:"other"}),null);
 assert.equal(contextEventPlayback(steps,"e",10000).origin,"context");
 assert.equal(scheduledPlayback({id:"e",nextMinute:10,repeat:"once",steps},10,10000).origin,"calendar");
});
test("event reservations match the bounded renderer start window and expire at sequence end",()=>{
 const event={v:1,id:"e",start:10000,kind:"mist",duration:5,intensity:50,steps:[{kind:"gust",duration:6,intensity:60}]};
 assert.equal(eventReserved(null,10000),false);
 assert.equal(eventReserved(event,4999),false);
 assert.equal(eventReserved(event,5000),true);
 assert.equal(eventReserved(event,9999),true);
 assert.equal(eventReserved(event,20999),true);
 assert.equal(eventReserved(event,21000),false);
 assert.equal(eventReserved(event,NaN),false);
});

import {environmentDiagnostics,localRenderCounts,ENVIRONMENT_PREFIX} from "../src/features/environment/environmentDiagnosticsModel.ts";
test("environment diagnostics measure UTF-8 scene data without exposing values or other extension IDs",()=>{
 const key=ENVIRONMENT_PREFIX+"custom",meta={[key]:{name:"éclair"},"other/private":"secret"};
 const snapshot=environmentDiagnostics(meta,[], "medium",false,true,1000);
 assert.equal(snapshot.total,new TextEncoder().encode(JSON.stringify(meta)).length);
 assert.equal(snapshot.environment,new TextEncoder().encode(JSON.stringify({[key]:meta[key]})).length);
 assert.equal(snapshot.nearLimit,false);
 assert.equal(snapshot.local.localWeather,0);
 assert.equal(JSON.stringify(snapshot).includes("secret"),false);
 assert.equal(environmentDiagnostics({"other":"x".repeat(13000)},null,"off",false,true,1000).nearLimit,true);
 assert.equal(environmentDiagnostics({},null,"off",false,true,1000).environment,0);
});
test("diagnostics separate unavailable local reads from zero and report effective local render policy",()=>{
 assert.equal(localRenderCounts(null),null);
 assert.deepEqual(localRenderCounts([{type:"EFFECT",metadata:{[ENVIRONMENT_PREFIX+"localWeather"]:"rain"}},{type:"EFFECT",metadata:{[ENVIRONMENT_PREFIX+"localSolar"]:true}},{type:"EFFECT",metadata:{other:true}}]),{localWeather:1,localSolar:1,localFx:0});
 const paused=environmentDiagnostics({[ENVIRONMENT_PREFIX+"pause"]:{v:1,paused:true}},null,"high",false,true,1000);
 assert.equal(paused.paused,true);assert.equal(paused.policy.weather,"off");assert.equal(paused.policy.solar,false);assert.equal(paused.local,null);
 const reduced=environmentDiagnostics({},[],"medium",true,true,1000);
 assert.equal(reduced.policy.animate,false);assert.equal(reduced.policy.weather,"off");
 assert.equal(environmentDiagnostics({},[],"high",false,false,1000).policy.solar,false);
});

import {createRenderRecovery} from "../src/features/environment/environmentRenderQueue.ts";
test("render recovery is bounded and can be reset on scene or explicit request",()=>{
 let runs=0;const pending=new Set(),delays=[];
 const schedule=(work,delay)=>{pending.add(work);delays.push(delay);return ()=>pending.delete(work);};
 const tick=()=>{const work=[...pending][0];if(work){pending.delete(work);work();}};
 const recovery=createRenderRecovery(()=>{runs++;recovery.fail();},[500,1500],schedule);
 recovery.fail();recovery.fail();assert.equal(pending.size,1);tick();tick();assert.equal(runs,2);
 assert.deepEqual(delays,[500,1500]);recovery.fail();assert.equal(pending.size,0);
 recovery.reset();recovery.fail();recovery.reset();tick();assert.equal(runs,2);assert.equal(pending.size,0);
});
test("diagnostics identify missing configured weather only when local rendering is requested and readable",()=>{
 const meta={[ENVIRONMENT_PREFIX+"weather"]:{v:1,kinds:["rain"],intensity:70}};
 assert.deepEqual(environmentDiagnostics(meta,[],"high",false,true,1000).missing,["localWeather"]);
 assert.deepEqual(environmentDiagnostics(meta,[],"off",false,true,1000).missing,[]);
 assert.deepEqual(environmentDiagnostics(meta,[],"high",true,true,1000).missing,[]);
 assert.deepEqual(environmentDiagnostics(meta,null,"high",false,true,1000).missing,[]);
 assert.deepEqual(environmentDiagnostics(meta,[{type:"EFFECT",metadata:{[ENVIRONMENT_PREFIX+"localWeather"]:"rain"}}],"high",false,true,1000).missing,[]);
});

import {motionModeOf,effectiveReducedMotion} from "../src/features/environment/environmentSafetyModel.ts";
test("motion mode supports system, explicit full and explicit reduced, including legacy preferences",()=>{
 for(const raw of [null,undefined,"system","unexpected"])assert.equal(motionModeOf(raw),"system");
 for(const raw of ["0","full"])assert.equal(motionModeOf(raw),"full");
 for(const raw of ["1","reduced"])assert.equal(motionModeOf(raw),"reduced");
 for(const system of [true,false]){
  assert.equal(effectiveReducedMotion("full",system),false);
  assert.equal(effectiveReducedMotion("reduced",system),true);
  assert.equal(effectiveReducedMotion("system",system),system);
 }
 assert.equal(renderPolicy("high",false,effectiveReducedMotion("full",true)).weather,"high");
 assert.equal(renderPolicy("high",true,effectiveReducedMotion("full",true)).weather,"off");
 assert.equal(renderPolicy("off",false,effectiveReducedMotion("full",true)).weather,"off");
});

import {smokeHandoff,smokeReviewTokens} from "../src/features/environment/smokeHandoffModel.ts";
test("Smoke handoff separates darkvision from overall field and never invents PF2e range",()=>{
 const token={id:"a",name:"A",visible:true,configured:true,profile:{...defaultVision(),sense:"darkvision",range:60,unit:"feet",field:{angle:90,offset:20,limit:{value:10,unit:"grid"}}},conditions:[],assignment:{playerId:"p",playerName:"P"}};
 const grid={dpi:100,rawScale:"5 ft"};
 const d=smokeHandoff(token,"DND5E",grid);
 assert.equal(d.darkvision.cells,12);assert.equal(d.cap.cells,10);assert.equal(d.angle,90);assert.equal(d.offset,20);
 assert.equal(smokeHandoff(token,"PF2E",grid).darkvision,null);
 assert.equal(smokeHandoff(token,"DND5E",{dpi:100,rawScale:"?"}).darkvision.cells,null);
 assert.ok(d.warnings.includes("offset"));
});
test("Smoke review is scoped to visible configured or assigned tokens and invalidates on meaningful changes",()=>{
 const token={id:"a",name:"A",visible:true,configured:true,profile:defaultVision(),conditions:[],assignment:{playerId:"p"}};
 const grid={dpi:100,rawScale:"5 ft"};
 const a=smokeHandoff(token,"PF2E",grid);
 const b=smokeHandoff({...token,conditions:[{id:"b",conditionId:"blinded"}]},"PF2E",grid);
 assert.equal(b.blind,true);assert.notEqual(a.key,b.key);
 assert.notEqual(a.key,smokeHandoff({...token,assignment:{playerId:"q"}},"PF2E",grid).key);
 assert.deepEqual(smokeReviewTokens([token,{...token,id:"hidden",visible:false},{...token,id:"default",configured:false,assignment:undefined},{...token,id:"assigned",configured:false}]).map(t=>t.id),["a","assigned"]);
});

import {parseNativePilot,nativePilotPlan,nativePilotOwned,NATIVE_PILOT_OWNER,NATIVE_PILOT_MS} from "../src/features/environment/nativeVisionPilotModel.ts";
test("native vision pilot rejects expired, future or excessive local requests",()=>{
 const now=1000,req={room:"r",token:"t",nonce:"n",issued:now,expires:now+NATIVE_PILOT_MS,cells:6};
 assert.deepEqual(parseNativePilot(JSON.stringify(req),now),req);
 assert.equal(parseNativePilot(JSON.stringify(req),req.expires),null);
 assert.equal(parseNativePilot(JSON.stringify({...req,cells:13}),now),null);
 assert.equal(parseNativePilot(JSON.stringify({...req,expires:req.expires+1}),now),null);
 assert.equal(parseNativePilot(JSON.stringify(req),now-1),null);
});
test("native pilot is fail-closed and bounded; no radius invented from unlimited vision",()=>{
 const input={gm:true,enabled:true,paused:false,external:false,filled:true,foreignLights:0,token:{visible:true,profile:defaultVision(),conditions:[]},system:"PF2E",grid:{dpi:100,rawScale:"5 ft"},cells:6};
 assert.deepEqual(nativePilotPlan(input),{ok:true,radius:600});
 for(const [patch,reason] of [[{gm:false},"inactive"],[{enabled:false},"inactive"],[{paused:true},"inactive"],[{external:true},"external"],[{filled:null},"fog"],[{foreignLights:1},"foreign"],[{foreignLights:null},"foreign"],[{token:null},"token"],[{cells:13},"range"]])assert.deepEqual(nativePilotPlan({...input,...patch}),{ok:false,reason});
 assert.deepEqual(nativePilotPlan({...input,token:{...input.token,conditions:[{id:"b",conditionId:"blinded"}]}}),{ok:false,reason:"blind"});
 assert.deepEqual(nativePilotPlan({...input,token:{...input.token,profile:{...defaultVision(),field:{angle:90,offset:0}}}}),{ok:false,reason:"cone"});
 assert.deepEqual(nativePilotPlan({...input,token:{...input.token,profile:{...defaultVision(),field:{angle:360,offset:0,limit:{value:10,unit:"feet"}}}}}),{ok:true,radius:200});
 assert.equal(nativePilotOwned({type:"LIGHT",metadata:{[NATIVE_PILOT_OWNER]:"test"}}),true);
 assert.equal(nativePilotOwned({type:"LIGHT",metadata:{other:true}}),false);
 assert.equal(nativePilotOwned({type:"IMAGE",metadata:{[NATIVE_PILOT_OWNER]:"test"}}),false);
});

import {conditionVisionRows,retainVisionChecks} from "../src/features/environment/visionConditionSyncModel.ts";
test("authorized temporary player vision resolves and restores without exposing link or private condition",()=>{
 const profile={...defaultVision(),temporary:{sense:"darkvision",range:90,unit:"feet",conditionInstanceId:"private-link"}};
 const active=playerVisionCard("a","A",profile,[{id:"private-link",conditionId:"frightened"}],"DND5E");
 assert.equal(active.profile.sense,"darkvision");assert.equal(active.profile.range,90);
 assert.ok(!JSON.stringify(active).includes("private-link"));assert.equal(active.profile.temporary,undefined);
 assert.equal(playerVisionCard("a","A",profile,[],"DND5E").profile.sense,"normal");
 assert.equal(playerVisionCard("a","A",profile,[{id:"different",conditionId:"frightened"}],"DND5E").profile.sense,"normal");
 assert.equal(playerVisionCard("a","A",{...profile,temporary:{sense:"darkvision",range:90,unit:"feet"}},[],"DND5E").profile.sense,"normal");
});
test("condition monitor reflects blindness and temporary restoration without mutating profiles",()=>{
 const profile={...defaultVision(),temporary:{sense:"darkvision",range:90,unit:"feet",conditionInstanceId:"effect"}};
 const token={id:"a",name:"A",visible:true,configured:true,profile,conditions:[{id:"effect",conditionId:"frightened"},{id:"b",conditionId:"blinded"}]};
 const [active]=conditionVisionRows([token],"PF2E");assert.equal(active.status,"blind");assert.equal(active.temporaryActive,true);assert.equal(active.sense,"darkvision");
 const [restored]=conditionVisionRows([{...token,conditions:[]}],"PF2E");assert.equal(restored.status,"clear");assert.equal(restored.temporaryActive,false);assert.equal(restored.sense,"normal");assert.equal(profile.sense,"normal");
 assert.deepEqual(conditionVisionRows([{...token,configured:false,conditions:[]}],"PF2E"),[]);
});
test("Smoke check confirmations cannot revive after an observed profile change",()=>{
 const original={a:{key:"A",checks:["owner"]},b:{key:"B",checks:["fog"]}};
 const changed=retainVisionChecks(original,new Map([["a","C"],["b","B"]]));
 assert.deepEqual(changed,{b:original.b});
 assert.deepEqual(retainVisionChecks(changed,new Map([["a","A"],["b","B"]])),changed);
 assert.deepEqual(retainVisionChecks(changed,new Map()),{});
});

import {compareTargetVision,COMPARISON_LIMIT} from "../src/features/environment/visionComparisonModel.ts";
import {previewRadius} from "../src/features/environment/visionPreviewModel.ts";
test("compare one target from distinct observer senses and conditions, with bounded eligible rows",()=>{
 const scene={grid:{dpi:100,rawScale:"5 ft"},solar:emptySolar(),zones:emptyZones(),ambient:"dark",lights:{sources:[],skipped:0},walls:[]};
 const token={id:"a",name:"A",visible:true,configured:true,profile:defaultVision(),conditions:[],position:{x:0,y:0},rotation:0};
 const target={id:"t",position:{x:100,y:0},visible:true,conditions:[]};
 const result=compareTargetVision("PF2E",scene,target,[token,{...token,id:"b",profile:{...defaultVision(),sense:"darkvision"}},{...token,id:"c",conditions:[{id:"b",conditionId:"blinded"}]},{...token,id:"hidden",visible:false},{...token,id:"unset",configured:false},{...token,id:"t"}]);
 assert.equal(result.total,3);assert.equal(result.rows.find(r=>r.id==="a").diagnosis.result.visibility,"blocked");
 assert.equal(result.rows.find(r=>r.id==="b").diagnosis.result.render,"grey");
 assert.equal(result.rows.find(r=>r.id==="c").reason,"blind");
 assert.equal(compareTargetVision("PF2E",{...scene,walls:null},target,[token]).rows[0].reason,"unknownWalls");
 assert.equal(compareTargetVision("PF2E",scene,{...target,visible:false},[token]).total,0);
 assert.equal(compareTargetVision("PF2E",scene,target,Array.from({length:40},(_,i)=>({...token,id:String(i)}))).rows.length,COMPARISON_LIMIT);
});
test("local preview radius bounds the outline, surface and rays without modifying the saved field",()=>{
 const grid={dpi:100,rawScale:"5 ft"},profile={...defaultVision(),field:{angle:360,offset:0,limit:{value:8,unit:"grid"}}};
 const input={system:"PF2E",profile,observer:{x:0,y:0},observerRotation:0,grid,solar:emptySolar(),zones:emptyZones(),ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false};
 assert.equal(previewRadius(profile,grid,3),300);assert.equal(previewRadius(profile,grid,12),800);assert.equal(previewRadius(profile,grid,31),null);
 assert.ok(buildVisionSurface(input,3).samples.every(s=>Math.hypot(s.point.x,s.point.y)<=300));
 assert.ok(buildOcclusionOutline(input,3).points.every(p=>Math.hypot(p.x,p.y)<=300+1e-6));
 const lines=buildVisionPreview(input,"self",[{id:"near",position:{x:100,y:0},visible:true},{id:"far",position:{x:400,y:0},visible:true}],3);
 assert.deepEqual(lines.map(l=>l.color).sort(),["clear","field"]);
 assert.equal(profile.field.limit.value,8);
 assert.deepEqual(parseVisionPreview('{"room":"r","token":"t","cells":6}'),{room:"r",token:"t",cells:6});
 assert.equal(parseVisionPreview('{"room":"r","token":"t","cells":31}'),null);
});

import {visionLocalOwned,visionLocalCounts,localVisionRequestMatches,validationTotals,VISION_VALIDATION_CASES} from "../src/features/environment/visionSafetyModel.ts";
test("vision cleanup allowlist leaves foreign and nonmatching item types untouched",()=>{
 const items=[{id:"p",type:"PATH",metadata:{[VISION_PREVIEW_OWNER]:{key:"field",signature:"s"}}},{id:"n",type:"LIGHT",metadata:{[NATIVE_PILOT_OWNER]:"test"}},{id:"s",type:"LIGHT",metadata:{"smoke/vision":true}},{id:"x",type:"IMAGE",metadata:{[VISION_PREVIEW_OWNER]:true}},{id:"y",type:"PATH",metadata:{[NATIVE_PILOT_OWNER]:"test"}}];
 assert.deepEqual(items.filter(visionLocalOwned).map(x=>x.id),["p","n"]);
 assert.deepEqual(visionLocalCounts(items),{preview:1,pilot:1});assert.equal(visionLocalCounts(null),null);
});
test("local stop is room scoped, optionally nonce scoped even for an expired request",()=>{
 const raw=JSON.stringify({room:"a",nonce:"old",expires:0});
 assert.equal(localVisionRequestMatches(raw,"a","old"),true);
 assert.equal(localVisionRequestMatches(raw,"a","new"),false);
 assert.equal(localVisionRequestMatches(raw,"b"),false);
 assert.equal(localVisionRequestMatches("bad","a"),false);
});
test("manual validation never counts untested or failed cases as passing",()=>{
 assert.deepEqual(validationTotals({assignment:"pass",privacy:"fail"}),{pass:1,fail:1,untested:6,complete:false});
 assert.equal(validationTotals(Object.fromEntries(VISION_VALIDATION_CASES.map(k=>[k,"pass"]))).complete,true);
});

import {VISION_PREVIEW_OWNER} from "../src/features/environment/visionPreviewModel.ts";

import {parseFluidFeatures,fluidFeatureAt,MAX_FLUID_FEATURES} from "../src/features/environment/fluidFeatureModel.ts";
test("fluid feature validation is bounded and legacy effects remain unchanged",()=>{
 const rock={kind:"rock",x:100,y:100,r:20,strength:80};
 assert.deepEqual(parseFluidFeatures([rock]),[rock]);
 assert.equal(parseFluidFeatures(Array(MAX_FLUID_FEATURES+1).fill(rock)),null);
 assert.equal(parseFluidFeatures([{...rock,r:0}]),null);
 assert.equal(parseFluidFeatures([{...rock,x:Infinity}]),null);
 assert.equal(parseFluidFeatures([{...rock,strength:101}]),null);
 assert.deepEqual(parseZoneFx(defaultZoneFx()),defaultZoneFx());
 assert.equal(parseZoneFx({...defaultZoneFx(),fluid:"smoke",features:[rock]}),null);
 assert.deepEqual(parseZoneFx({...defaultZoneFx(),fluid:"water",features:[rock]}).features,[rock]);
});
test("fluid features mask liquid only and generate bounded shader functions",()=>{
 const rock={kind:"rock",x:100,y:100,r:20,strength:80},source={kind:"source",x:200,y:100,r:40,strength:70},mask={kind:"mask",x:300,y:100,r:20,strength:0};
 assert.equal(fluidFeatureAt([rock],100,100).mask,0);
 assert.ok(fluidFeatureAt([rock],120,100).foam>.7);
 assert.equal(fluidFeatureAt([mask],300,100).mask,0);
 assert.equal(fluidFeatureAt([mask],320,100).foam,0);
 assert.equal(fluidFeatureAt([source],200,100).ripple,.7);
 assert.equal(fluidFeatureAt([source],200,100).mask,1);
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:400,h:300});
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",filter:"frost",features:[rock,source,mask]};
 assert.equal(parseZones(zones).zones.length,1);
 for(const quality of ["low","medium","high"]){
  const plan=fxPlan(zones,null,quality,true);
  assert.ok(plan.shader.includes("fluidFeatures0"));assert.ok(plan.shader.includes("w*=features.x"));
  assert.ok(plan.shader.includes("foam=max(foam,features.y)"));
  assert.ok(plan.shader.includes("float a=m0*fx0.x"));
  assert.equal(plan.uniforms.find(u=>u.name==="fx0").value.y,0);
 }
 assert.equal(fxPlan(zones,null,"off",false),null);
 assert.ok(!fxPlan({...zones,zones:zones.zones.map(z=>({...z,fx:{...z.fx,features:undefined}}))},null,"high",false).shader.includes("fluidFeatures0"));
});

import {rockInteraction,rockTangent} from "../src/features/environment/fluidFeatureModel.ts";
test("advanced fluid features validate optional controls and preserve legacy defaults",()=>{
 const rock={kind:"rock",x:100,y:100,r:20,strength:80};
 assert.deepEqual(parseFluidFeatures([rock]),[rock]);
 assert.deepEqual(parseFluidFeatures([{...rock,bend:0,wake:0}]),[rock]);
 assert.equal(parseFluidFeatures([{...rock,bend:101}]),null);
 assert.equal(parseFluidFeatures([{...rock,rate:50}]),null);
 assert.equal(parseFluidFeatures([{...rock,kind:"source",wake:60}]),null);
 assert.equal(parseFluidFeatures([{...rock,kind:"source",rate:0}])[0].rate,0);
 assert.equal(parseFluidFeatures([{...rock,kind:"source",rate:201}]),null);
 const advanced={...rock,bend:50,wake:60};
 const dir={x:1,y:0};
 assert.ok(rockInteraction(advanced,{x:130,y:110},dir).foam>0);
 assert.equal(rockInteraction(advanced,{x:70,y:110},dir).foam,0);
 assert.equal(rockInteraction(advanced,{x:300,y:100},dir).foam,0);
 assert.ok(rockInteraction(advanced,{x:100,y:125},dir).y<0);
 assert.ok(rockInteraction(advanced,{x:100,y:75},dir).y>0);
 assert.deepEqual(rockInteraction(rock,{x:130,y:110},dir),{x:0,y:0,foam:0,speed:1});
 assert.deepEqual(rockTangent(rock,{p:[0,0,100,0,100,200],speeds:[100,100]}),{x:0,y:1});
});
test("rock distortion is opt-in, follows flow and is omitted at low quality",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:400,h:300});
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",flow:{p:[0,0,100,0,100,200],speeds:[100,100]},features:[{kind:"rock",x:100,y:100,r:20,strength:80,bend:50,wake:60},{kind:"source",x:200,y:100,r:40,strength:70,rate:0}]};
 const high=fxPlan(zones,null,"high",true);
 assert.ok(high.shader.includes("rockFlow0"));
 assert.ok(high.shader.includes("vec2 u=vec2(0.00000,1.00000)"));
 assert.ok(high.shader.includes("flowCoords0(sampleCoord)"));
 assert.ok(high.shader.includes("time*speed*3.0*0.00000"));
 assert.equal(high.uniforms.find(u=>u.name==="fx0").value.y,0);
 const low=fxPlan(zones,null,"low",false);
 assert.ok(!low.shader.includes("rockFlow0"));assert.ok(low.shader.includes("fluidFeatures0"));
});

import {extraColorAt,colorExtraUniform} from "../src/features/environment/colorGradeModel.ts";
test("advanced color filters preserve neutral saves and validate safe ranges",()=>{
 const neutral=defaultColorGrade(),g={...neutral,gamma:150,sepia:80,posterize:60};
 assert.deepEqual(parseColorGrade(g),g);
 assert.deepEqual(parseColorGrade({...neutral,gamma:100,sepia:0,posterize:0}),neutral);
 for(const patch of [{gamma:0},{gamma:201},{sepia:-1},{posterize:101},{gamma:NaN}])assert.equal(parseColorGrade({...neutral,...patch}),null);
 assert.deepEqual(colorExtraUniform(neutral),{x:1,y:0,z:0});
 assert.deepEqual(colorGradeUniforms(g).find(u=>u.name==="colorExtra").value,{x:100/150,y:.8,z:.6});
 assert.equal(activeColorGrade(g,true),null);
 assert.ok(activeColorGrade({...neutral,gamma:150},false));
 assert.ok(activeColorGrade({...neutral,sepia:1},false));
 assert.ok(activeColorGrade({...neutral,posterize:1},false));
 assert.equal(blendColorGrade(null,g,.5).gamma,125);
 assert.equal(blendColorGrade(null,g,.5).sepia,40);
 assert.equal(blendColorGrade(null,g,.5).posterize,30);
 assert.deepEqual(parseSolar({...emptySolar(),colorGrade:g}).colorGrade,g);
});
test("pointwise filters stay bounded and use matching local uniforms without extra sampling",()=>{
 const neutral=defaultColorGrade(),rgb=[.2,.4,.6];
 assert.deepEqual(extraColorAt(rgb,neutral),rgb);
 assert.ok(extraColorAt(rgb,{...neutral,gamma:200})[1]>.4);
 assert.ok(extraColorAt(rgb,{...neutral,gamma:50})[1]<.4);
 assert.deepEqual(extraColorAt([.11,.41,.91],{...neutral,posterize:100}),[.2,.4,1]);
 assert.ok(extraColorAt([1,1,1],{...neutral,sepia:100}).every(v=>v>=0&&v<=1));
 const zones=createZone(emptyZones(),"z","Grade",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].colorGrade={...neutral,gamma:80,sepia:50,posterize:25};
 const plan=zoneColorPlan(zones);
 assert.match(plan.declarations,/uniform vec3 zoneExtra0/);
 assert.match(plan.apply,/zoneDetail0,zoneExtra0,screen/);
 assert.deepEqual(plan.uniforms.find(u=>u.name==="zoneExtra0").value,{x:1.25,y:.5,z:.25});
 assert.equal(zoneColorPlan(zones,true).uniforms.length,0);
 assert.doesNotMatch(COLOR_GRADE_HELPER,/scene\.eval|uniform shader|uniform float time/);
 assert.doesNotMatch(protectedLightingShader(zones,[]),/zoneExtra|colorExtra|scene\.eval/);
 assert.deepEqual(parseZones(zones),zones);
});

import {previewGradeRGB,previewGradeHex,gradeForScope,gradeValue,GRADE_CONTROLS} from "../src/features/environment/colorGradePreviewModel.ts";
test("grade preview uses neutral defaults and bounded color math",()=>{
 const neutral=defaultColorGrade();
 assert.equal(previewGradeHex("#337799",neutral),"#337799");
 assert.equal(previewGradeHex("#337799",{...neutral,brightness:0}),"#000000");
 const grey=previewGradeRGB([.2,.4,.6],{...neutral,saturation:0});
 assert.ok(grey.every(x=>Math.abs(x-grey[0])<1e-10));
 assert.ok(previewGradeRGB([.2,.4,.6],{...neutral,gamma:200})[1]>.4);
 for(const p of COLOR_GRADE_PRESETS)for(const color of [[0,0,0],[1,1,1],[.2,.4,.6]])assert.ok(previewGradeRGB(color,p.grade).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 assert.equal(gradeValue(neutral,GRADE_CONTROLS.find(c=>c.key==="gamma")),100);
 assert.equal(gradeValue(neutral,GRADE_CONTROLS.find(c=>c.key==="transitionMs")),1200);
 assert.deepEqual(gradeForScope({...neutral,vignette:40,transitionMs:800,sepia:50},"zone"),{...neutral,sepia:50});
 assert.deepEqual(gradeForScope({...neutral,vignette:40,transitionMs:800},"global"),{...neutral,vignette:40,transitionMs:800});
});
test("portable ambience omits map-specific liquid features while scene saves retain them",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 const features=[{kind:"rock",x:100,y:100,r:20,strength:80,bend:50}];
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",features};
 assert.deepEqual(parseZones(zones).zones[0].fx.features,features);
 const preset=captureAmbience("river","River","custom",emptyWeather(),emptySolar(),"auto",zones.zones[0]);
 assert.ok(preset);assert.equal(preset.zoneStyle.fx.features,undefined);
 const legacy={...preset,zoneStyle:{...preset.zoneStyle,fx:{...preset.zoneStyle.fx,features}}};
 const parsed=parseAmbience(legacy);assert.ok(parsed);assert.equal(parsed.zoneStyle.fx.features,undefined);
});

import {parseAmbience} from "../src/features/environment/ambienceModel.ts";

import {readableEnvironmentRecord,unreadableEnvironmentRecords} from "../src/features/environment/environmentSceneIntegrity.ts";
import {ownsRenderItem} from "../src/features/environment/environmentRenderOwnership.ts";
test("ordinary scene edits reject unreadable fallback configurations",()=>{
 const p=ENVIRONMENT_PREFIX;
 for(const [key,neutral,bad] of [[p+"weather",emptyWeather(),{v:1,kinds:["unknown"],intensity:50}],[p+"solar",emptySolar(),{...emptySolar(),minute:-1}],[p+"zones",emptyZones(),{v:1,zones:[{}]}],[p+"lights",emptyLights(),{v:1,lights:[{}]}]]){
  assert.equal(readableEnvironmentRecord(key,undefined),true);
  assert.equal(readableEnvironmentRecord(key,neutral),true);
  assert.equal(readableEnvironmentRecord(key,bad),false);
  assert.deepEqual(unreadableEnvironmentRecords({[key]:bad}),[key]);
 }
 const zones=createZone(emptyZones(),"z","Zone",{k:"rect",x:0,y:0,w:200,h:200});
 assert.equal(readableEnvironmentRecord(p+"zones",zones),true);
 assert.equal(parseFogCompatibility("unexpected"),"external");
 assert.equal(protectFog(parseFogCompatibility("unexpected"),{known:true,walls:0,lights:0,fog:false}),true);
 assert.deepEqual(environmentDiagnostics({[p+"zones"]:{broken:true}},null,"off",false,true,0).invalid,["zones"]);
});
test("render cleanup and diagnostics require expected effect type and tag values",()=>{
 const p=ENVIRONMENT_PREFIX,items=[{type:"EFFECT",metadata:{[p+"localWeather"]:"rain"}},{type:"EFFECT",metadata:{[p+"localSolar"]:true}},{type:"LIGHT",metadata:{[p+"localSolar"]:true}},{type:"EFFECT",metadata:{[p+"localFx"]:false}},{type:"EFFECT",metadata:{[p+"localWeather"]:true}},{type:"EFFECT",metadata:{"smoke/other":true}}];
 assert.equal(ownsRenderItem(items[2],"localSolar"),false);
 assert.equal(ownsRenderItem(items[3],"localFx"),false);
 assert.equal(ownsRenderItem(items[4],"localWeather"),false);
 assert.deepEqual(localRenderCounts(items),{localWeather:1,localSolar:1,localFx:0});
});
test("persistent event schedules are validated separately from transient playback",()=>{
 const key=ENVIRONMENT_PREFIX+"eventSchedule",schedule={v:1,owner:"gm",entries:[{id:"s",nextMinute:100,repeat:"daily",steps:[{kind:"mist",duration:5,intensity:50}]}]};
 assert.doesNotThrow(()=>validateEnvironmentScene({[key]:schedule},[]));
 assert.throws(()=>validateEnvironmentScene({[key]:{...schedule,entries:[{...schedule.entries[0],nextMinute:NaN}]}},[]),/invalid/);
 assert.deepEqual(unreadableEnvironmentRecords({[key]:{v:1}}),[key]);
});


import {createFxPlanCache} from "../src/features/environment/environmentFxShader.ts";
import {nextFxEventDelay} from "../src/features/environment/environmentFxModel.ts";
import {createRenderDeadline} from "../src/features/environment/environmentRenderQueue.ts";
test("FX plans reuse static uniforms and shader across event identity and envelope changes",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 const event={v:1,id:"e",kind:"mist",start:10000,duration:30,intensity:50,zoneId:"z"};
 const cached=createFxPlanCache(2),first=cached(zones,event,"high",false);
 assert.ok(first);assert.deepEqual(first,fxPlan(zones,event,"high",false));
 assert.equal(cached(zones,{...event,id:"new",intensity:70,start:50000},"high",false),first);
 assert.equal(cached({...zones,zones:zones.zones.map(z=>({...z,name:"Renamed"}))},event,"high",false),first);
 const moved={...zones,zones:zones.zones.map(z=>({...z,shape:{...z.shape,x:10}}))};
 assert.notEqual(cached(moved,event,"high",false),first);
 assert.notEqual(cached(zones,{...event,kind:"gust"},"high",false),first);
 assert.notEqual(cached(zones,event,"high",false),first); // LRU eviction
 assert.equal(cached(zones,event,"off",false),null);
 assert.equal(cached(zones,event,"high",true).hasEvent,false);
 assert.equal(cached(zones,{...event,zoneId:"missing"},"high",false).hasEvent,false);
});
test("event timer skips constant opacity and wakes at fade and step boundaries",()=>{
 const step={v:1,id:"e",kind:"mist",start:10000,duration:30,intensity:80,fadeMs:1000};
 assert.equal(nextFxEventDelay(step,10000),80);
 assert.equal(nextFxEventDelay(step,10990),10);
 assert.equal(nextFxEventDelay(step,11000),28000);
 assert.equal(nextFxEventDelay(step,39000),80);
 assert.equal(nextFxEventDelay(step,39990),10);
 assert.equal(nextFxEventDelay(step,40000),1);
 assert.equal(eventTime(step,11000).alpha,eventTime(step,38999).alpha);
 assert.equal(nextFxEventDelay({...step,duration:3,fadeMs:1500},11500),80);
});
test("context deadline does not rearm on unrelated updates and cancels superseded leases",()=>{
 let now=1000,runs=0;const pending=new Map(),delays=[];
 const timer=createRenderDeadline(()=>runs++,()=>now,(work,delay)=>{pending.set(work,delay);delays.push(delay);return ()=>pending.delete(work);});
 timer.update(2000);timer.update(2000);assert.deepEqual(delays,[1000]);
 now=1100;timer.update(3000);assert.deepEqual(delays,[1000,1900]);assert.equal(pending.size,1);
 timer.clear();assert.equal(pending.size,0);assert.equal(runs,0);
 timer.update(3000);const work=[...pending.keys()][0];pending.delete(work);work();assert.equal(runs,1);
 timer.update(null);assert.equal(pending.size,0);
});

import {draftNavigationDecision} from "../src/features/environment/environmentDraftModel.ts";
test("environment navigation distinguishes clean drafts, unsaved changes and active writes",()=>{
 assert.equal(draftNavigationDecision([]),"allow");
 assert.equal(draftNavigationDecision([{dirty:false,busy:false}]),"allow");
 assert.equal(draftNavigationDecision([{dirty:true,busy:false},{dirty:false,busy:false}]),"confirm");
 assert.equal(draftNavigationDecision([{dirty:true,busy:false},{dirty:false,busy:true}]),"busy");
 assert.equal(draftNavigationDecision([{dirty:true,busy:true}],true),"allow");
});

import {ENVIRONMENT_VALIDATION_CASES,environmentValidationSummary,environmentValidationReport} from "../src/features/environment/environmentValidationModel.ts";
test("manual environment validation never infers success or exports arbitrary fields",()=>{
 const initial=environmentValidationSummary({});
 assert.equal(initial.untested,ENVIRONMENT_VALIDATION_CASES.length);
 assert.equal(initial.complete,false);
 const report=environmentValidationReport({weather:"pass",fog:"fail",drafts:"invalid",room:"private",unknown:"pass"},"0.6.28","abc",0);
 assert.equal(report.pass,1);assert.equal(report.fail,1);assert.equal(report.untested,ENVIRONMENT_VALIDATION_CASES.length-2);
 assert.equal(report.exportedAt,"1970-01-01T00:00:00.000Z");
 assert.equal(report.source,"manual-gm");assert.equal(report.complete,false);
 assert.equal(JSON.stringify(report).includes("private"),false);
 assert.equal(report.checks.find(c=>c.id==="drafts").result,"untested");
 const all=Object.fromEntries(ENVIRONMENT_VALIDATION_CASES.map(id=>[id,"pass"]));
 assert.equal(environmentValidationSummary(all).complete,true);
});

import {renderAnomalies} from "../src/features/environment/environmentDiagnosticsModel.ts";
test("render health distinguishes missing reads, duplicate signatures, disabled channels and distinct weather",()=>{
 const p=ENVIRONMENT_PREFIX,weather=key=>({type:"EFFECT",metadata:{[p+"localWeather"]:key}}),solar={type:"EFFECT",metadata:{[p+"localSolar"]:true}},fx={type:"EFFECT",metadata:{[p+"localFx"]:true}};
 const active={weather:"high",solar:true,fx:"high",animate:true},off={weather:"off",solar:false,fx:"off",animate:false};
 assert.equal(renderAnomalies(null,active,2),null);
 assert.deepEqual(renderAnomalies([weather("a"),weather("b"),solar,fx],active,2),{duplicates:[],residual:[],weatherExpected:2,weatherObserved:2,weatherMismatch:false});
 const duplicate=renderAnomalies([weather("a"),weather("a"),solar,solar,fx,fx],active,2);
 assert.deepEqual(duplicate.duplicates,["localWeather","localSolar","localFx"]);
 assert.equal(duplicate.weatherMismatch,false);
 const stopped=renderAnomalies([weather("a"),solar,fx],off,3);
 assert.deepEqual(stopped.residual,["localWeather","localSolar","localFx"]);
 assert.equal(stopped.weatherExpected,0);assert.equal(stopped.weatherMismatch,true);
 assert.equal(renderAnomalies([weather("a")],active,2).weatherMismatch,true);
 assert.equal(renderAnomalies([{type:"LIGHT",metadata:{[p+"localSolar"]:true}}],off,0).residual.length,0);
});

import {createRenderTelemetry,parseRenderTelemetry,RENDER_COUNTERS} from "../src/features/environment/renderTelemetryModel.ts";
test("render telemetry is isolated by channel and snapshots are detached and validated",()=>{
 const telemetry=createRenderTelemetry();
 telemetry.increment("weather","runs");telemetry.increment("weather","skipped");telemetry.increment("solar","reads");
 const first=telemetry.snapshot();assert.equal(first.weather.runs,1);assert.equal(first.fx.runs,0);
 first.weather.runs=999;assert.equal(telemetry.snapshot().weather.runs,1);
 const good=telemetry.snapshot();assert.deepEqual(parseRenderTelemetry(good),good);
 assert.equal(Object.keys(good.fx).length,RENDER_COUNTERS.length);
 assert.equal(parseRenderTelemetry({...good,fx:{...good.fx,errors:-1}}),null);
 assert.equal(parseRenderTelemetry({...good,weather:{...good.weather,reads:NaN}}),null);
 assert.equal(parseRenderTelemetry({weather:good.weather}),null);
 const sanitized=parseRenderTelemetry({...good,room:"private",fx:{...good.fx,raw:"private"}});
 assert.equal(JSON.stringify(sanitized).includes("private"),false);
});

import {createRenderInputCache} from "../src/features/environment/environmentRenderQueue.ts";
test("render input caches reuse independent reads and never overwrite newer events",async()=>{
 const metadata=createRenderInputCache(),grid=createRenderInputCache();let reads=0;
 const readGrid=()=>{reads++;return Promise.resolve(150);};
 assert.equal(await grid.read(readGrid,()=>true),150);
 metadata.replace({weather:"rain"});assert.deepEqual(await metadata.read(()=>{throw Error("unnecessary read");},()=>true),{weather:"rain"});
 metadata.replace({weather:"snow"});assert.equal(await grid.read(readGrid,()=>true),150);assert.equal(reads,1);
 grid.clear();assert.equal(await grid.read(readGrid,()=>true),150);assert.equal(reads,2);
 metadata.clear();let finish;const pending=metadata.read(()=>new Promise(r=>{finish=r;}),()=>true);
 metadata.replace({weather:"new"});finish({weather:"old"});assert.deepEqual(await pending,{weather:"new"});
 metadata.clear();const stale=metadata.read(()=>new Promise(r=>{finish=r;}),()=>true);
 metadata.clear();finish({weather:"stale"});assert.equal(await stale,undefined);assert.equal(metadata.peek(),undefined);
 let current=true;const cancelled=metadata.read(()=>new Promise(r=>{finish=r;}),()=>current);
 current=false;finish({weather:"wrong scene"});assert.equal(await cancelled,undefined);assert.equal(metadata.peek(),undefined);
});

import {createInterruptibleRenderWait} from "../src/features/environment/environmentRenderQueue.ts";
test("render transition wait releases immediately on invalidation and never retains multiple timers",async()=>{
 const jobs=new Set();let cancelled=0;
 const schedule=(fn,ms)=>{const job={fn,ms};jobs.add(job);return ()=>{if(jobs.delete(job))cancelled++;};};
 const gate=createInterruptibleRenderWait(schedule);
 let completed=false;const first=gate.wait(200).then(()=>{completed=true;});
 assert.equal(jobs.size,1);assert.equal(completed,false);
 gate.interrupt();await first;assert.equal(completed,true);assert.equal(jobs.size,0);assert.equal(cancelled,1);
 const second=gate.wait(200),third=gate.wait(400);await second;assert.equal(jobs.size,1);
 const job=[...jobs][0];assert.equal(job.ms,400);jobs.delete(job);job.fn();await third;
 gate.interrupt();assert.equal(jobs.size,0);assert.equal(cancelled,2);
});

test("advanced procedural atmospheres are masked, portable and never sample scene pixels",()=>{
 const shaders=new Set();
 for(const kind of ["thermalMirage","arcaneWarp","interference"]){
  const atmosphere=defaultAtmosphere(kind),zones=createZone(emptyZones(),"z","Advanced",{k:"rect",x:0,y:0,w:200,h:200});
  zones.zones[0].fx={...defaultZoneFx(),atmosphere};
  assert.deepEqual(parseZones(zones),zones);
  assert.deepEqual(parseAtmosphere(atmosphere),atmosphere);
  assert.equal(parseAtmosphere({...atmosphere,opacity:61}),null);
  for(const quality of ["low","medium","high"]){
   const plan=fxPlan(zones,null,quality,false);
   assert.match(plan.shader,/weight=m0\*fx0.x\*atmosphereColor0.w/);
   assert.match(plan.shader,/sin\(clock\*0.0062831853\)/);
   assert.doesNotMatch(plan.shader,/uniform shader|\.eval\(/);
   const still=fxPlan(zones,null,quality,true);
   assert.equal(still.uniforms.find(u=>u.name==="atmosphereMotion0").value.x,0);
   assert.equal(still.shader,plan.shader);
  }
  shaders.add(fxPlan(zones,null,"high",false).shader);
  assert.equal(fxPlan(zones,null,"off",false),null);
  const preset=captureAmbience("advanced","Advanced","magic",emptyWeather(),emptySolar(),"auto",zones.zones[0]);
  assert.deepEqual(preset.zoneStyle.fx.atmosphere,atmosphere);
 }
 assert.equal(shaders.size,3);
});

import {SPATIAL_PREVIEW_KINDS,spatialPreviewParameters,spatialSceneStatus} from "../src/features/environment/spatialFilterPreviewModel.ts";
test("spatial filters are preview only; fog indicators never establish pixel visibility",()=>{
 const clear={known:true,fog:false,walls:0,lights:0};
 assert.equal(spatialSceneStatus("auto",clear),"unverified");
 assert.equal(spatialSceneStatus("external",clear),"protected");
 assert.equal(spatialSceneStatus("auto",{...clear,known:false}),"unknown");
 for(const changes of [{fog:true},{walls:1},{lights:1}])assert.equal(spatialSceneStatus("auto",{...clear,...changes}),"protected");
 for(const kind of SPATIAL_PREVIEW_KINDS){
  const zero=spatialPreviewParameters(kind,0),max=spatialPreviewParameters(kind,100);
  assert.equal(zero.displacement+zero.blur+zero.chromatic,0);
  assert.deepEqual(spatialPreviewParameters(kind,1000),max);
  assert.deepEqual(spatialPreviewParameters(kind,NaN),zero);
  assert.ok(max.displacement+max.blur+max.chromatic>0);
  assert.ok(max.displacement<=16&&max.blur<=3&&max.chromatic<=3);
 }
});

import {sampleSpatialFixture,spatialFixture,SPATIAL_QUALITIES,spatialTapBudget} from "../src/features/environment/spatialSamplingModel.ts";
test("synthetic spatial sampler cannot expose different hidden source pixels",()=>{
 const a=spatialFixture(false,true),b=spatialFixture(true,true);
 assert.notDeepEqual(a.source,b.source);assert.deepEqual(a.mask,b.mask);
 const visible=a.mask.reduce((n,x)=>n+x,0);
 for(const kind of SPATIAL_PREVIEW_KINDS)for(const quality of SPATIAL_QUALITIES){
  const first=sampleSpatialFixture(a.source,a.mask,a.width,a.height,kind,100,quality);
  const second=sampleSpatialFixture(b.source,b.mask,b.width,b.height,kind,100,quality);
  assert.deepEqual(first,second);
  assert.ok(first.accepted+first.rejected<=visible*spatialTapBudget(kind,quality));
  assert.ok(first.rejected>0);
  const zero=sampleSpatialFixture(a.source,a.mask,a.width,a.height,kind,0,quality);
  assert.equal(zero.accepted+zero.rejected,0);
  for(let i=0;i<a.mask.length;i++)if(a.mask[i]===1)assert.deepEqual(zero.output.slice(i*4,i*4+4),a.source.slice(i*4,i*4+4));
 }
 assert.equal(sampleSpatialFixture(a.source,new Uint8Array(1),a.width,a.height,"blur",100,"high"),null);
 assert.equal(sampleSpatialFixture(a.source,a.mask,321,104,"blur",100,"high"),null);
 const none=new Uint8Array(a.mask.length);
 const blocked=sampleSpatialFixture(a.source,none,a.width,a.height,"blur",100,"high");
 assert.equal(blocked.accepted+blocked.rejected,0);
 assert.deepEqual(blocked.output.slice(0,4),new Uint8ClampedArray([24,28,37,255]));
});

import {compareSpatialPixels,spatialGpuParameters,SPATIAL_GPU_FRAGMENT} from "../src/features/environment/spatialGpuModel.ts";
test("spatial GPU lab parameters mirror CPU budgets and compare every channel",()=>{
 for(const [index,kind] of SPATIAL_PREVIEW_KINDS.entries())for(const quality of SPATIAL_QUALITIES){
  const p=spatialGpuParameters(kind,100,quality);
  assert.equal(p.mode,index);assert.equal(p.budget,spatialTapBudget(kind,quality));
  assert.equal(spatialGpuParameters(kind,0,quality).strength,0);
 }
 const a=new Uint8ClampedArray([10,20,30,255,1,2,3,255]),b=new Uint8ClampedArray([10,20,35,255,1,2,3,254]);
 assert.deepEqual(compareSpatialPixels(a,b),{different:2,maxDelta:5,pixels:2});
 assert.deepEqual(compareSpatialPixels(a,a),{different:0,maxDelta:0,pixels:2});
 assert.equal(compareSpatialPixels(a,b.slice(0,4)),null);
 assert.match(SPATIAL_GPU_FRAGMENT,/if\(!allowed\(p\)\)return fallback;\s*return texelFetch\(sourceTex,p,0\)/);
 assert.match(SPATIAL_GPU_FRAGMENT,/if\(!allowed\(p\)\)\{color=.*return;\}\s*vec4 center=texelFetch/);
 assert.doesNotMatch(SPATIAL_GPU_FRAGMENT,/\btexture\(/);
});

import {SPATIAL_GPU_CASES,spatialMatrixSummary,spatialMatrixReport} from "../src/features/environment/spatialGpuMatrixModel.ts";
test("spatial matrix covers 18 unique cases and reports failure separately from precision differences",()=>{
 assert.equal(SPATIAL_GPU_CASES.length,18);
 assert.equal(new Set(SPATIAL_GPU_CASES.map(c=>c.kind+":"+c.quality)).size,18);
 const m={cpuMs:1,gpuMs:2,different:0,maxDelta:0,hiddenDifferent:0,zeroDifferent:0};
 const rows=[
  {...SPATIAL_GPU_CASES[0],status:"ok",metrics:m},
  {...SPATIAL_GPU_CASES[1],status:"ok",metrics:{...m,different:1,maxDelta:1}},
  {...SPATIAL_GPU_CASES[2],status:"ok",metrics:{...m,hiddenDifferent:1}},
  {...SPATIAL_GPU_CASES[3],status:"ok",metrics:{...m,zeroDifferent:1}},
  {...SPATIAL_GPU_CASES[4],status:"error"},
  {...SPATIAL_GPU_CASES[5],status:"unavailable"}
 ];
 assert.deepEqual(spatialMatrixSummary(rows),{exact:1,review:1,failed:3,unavailable:1,completed:6,total:18});
 const report=spatialMatrixReport([{...rows[0],room:"private",output:[1,2],metrics:{...m,private:"secret"}},...rows.slice(1)],"0.6.37","test",3,0);
 assert.deepEqual(report.summary,spatialMatrixSummary(rows));
 assert.equal(report.cases.length,6);assert.equal(report.scope,"synthetic-only");
 assert.doesNotMatch(JSON.stringify(report),/private|secret|output/);
});

test("live validation explicitly covers suite integrations without inferring results",()=>{
 for(const id of ["calendar","statTracker","initiativeBoss","tavern"]){
  assert.ok(ENVIRONMENT_VALIDATION_CASES.includes(id));
  assert.equal(environmentValidationSummary({}).checks.find(c=>c.id===id).result,"untested");
 }
 const report=environmentValidationReport({calendar:"pass",statTracker:"fail",initiativeBoss:"pass",tavern:"untested"},"0.6.38","test",0);
 assert.equal(report.pass,2);assert.equal(report.fail,1);assert.equal(report.complete,false);
});

import {appendMapFluidFeature,fluidFeatureFromDrag,canPlaceFluidFeature,FLUID_MAP_KINDS} from "../src/features/environment/fluidMapToolModel.ts";
test("map fluid placement checks painted center, bounds, quota and edit snapshot",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 state.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 const zone=state.zones[0],center={x:50,y:50},edge={x:70,y:50};
 for(const kind of FLUID_MAP_KINDS){
  const next=appendMapFluidFeature(state,zone,kind,center,edge);
  assert.equal(next.zones[0].fx.features[0].kind,kind);
  assert.equal(next.zones[0].fx.features[0].r,20);
  assert.equal(state.zones[0].fx.features,undefined);
 }
 assert.equal(fluidFeatureFromDrag(zone,"rock",{x:201,y:50},edge),null);
 assert.equal(fluidFeatureFromDrag(zone,"rock",center,center),null);
 assert.equal(fluidFeatureFromDrag(zone,"rock",center,{x:20000,y:50}),null);
 const hole={...zone,operations:[{shape:{k:"circle",x:50,y:50,r:10},erase:true}]};
 assert.equal(fluidFeatureFromDrag(hole,"source",center,edge),null);
 assert.equal(appendMapFluidFeature(state,{...zone,name:"old"},"source",center,edge),null);
 assert.equal(canPlaceFluidFeature({...zone,enabled:false}),false);
 let full=state;
 for(let i=0;i<4;i++)full=appendMapFluidFeature(full,full.zones[0],"mask",center,edge);
 assert.equal(canPlaceFluidFeature(full.zones[0]),false);
 assert.equal(appendMapFluidFeature(full,full.zones[0],"source",center,edge),null);
});

import {editableFluidFeatures,fluidHandles,hitFluidHandle,dragFluidFeature,editMapFluidFeature} from "../src/features/environment/fluidMapToolModel.ts";
test("fluid handles move, resize and remove existing features even at quota",()=>{
 let state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 state.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 for(let i=0;i<4;i++)state=appendMapFluidFeature(state,state.zones[0],"rock",{x:30+i*40,y:50},{x:40+i*40,y:50});
 const z=state.zones[0],base=editableFluidFeatures(z)[0];
 assert.equal(fluidHandles(z).length,8);
 assert.deepEqual(hitFluidHandle(z,{x:30,y:50},5),{index:0,kind:"move",point:{x:30,y:50}});
 assert.equal(hitFluidHandle(z,{x:40,y:50},5).kind,"resize");
 assert.equal(hitFluidHandle(z,{x:0,y:0},5),null);
 const moved=dragFluidFeature(z,0,"move",{x:31,y:50},{x:51,y:60});
 assert.deepEqual(moved,{...base,x:50,y:60});
 assert.equal(dragFluidFeature(z,0,"move",{x:30,y:50},{x:-1,y:50}),null);
 const resized=dragFluidFeature(z,0,"resize",{x:40,y:50},{x:55,y:50});
 assert.deepEqual(resized,{...base,r:25});
 assert.equal(dragFluidFeature(z,0,"resize",{x:40,y:50},{x:30,y:50}),null);
 const next=editMapFluidFeature(state,z,0,moved);
 assert.equal(next.zones[0].fx.features.length,4);
 assert.deepEqual(next.zones[0].fx.features[0],moved);
 assert.equal(editMapFluidFeature(next,z,0,null),null);
 const removed=editMapFluidFeature(next,next.zones[0],0,null);
 assert.equal(removed.zones[0].fx.features.length,3);
 assert.deepEqual(state.zones[0].fx.features[0],base);
 assert.equal(editMapFluidFeature(state,z,10,null),null);
 assert.equal(editMapFluidFeature(state,z,0,{...base,kind:"source"}),null);
 assert.equal(editableFluidFeatures({...z,enabled:false}).length,0);
});

import {appendFlowPoint,canDrawFlow,mapFlowPath,writeMapFlow} from "../src/features/environment/flowMapToolModel.ts";
test("direct map flow respects point limits, painted zone and explicit replacement",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 state.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 const z=state.zones[0],points=[{x:10,y:20},{x:50,y:80},{x:150,y:100}];
 assert.equal(canDrawFlow(z),true);
 assert.equal(canDrawFlow({...z,enabled:false}),false);
 assert.equal(canDrawFlow({...z,fx:{...z.fx,fluid:"pool"}}),false);
 assert.deepEqual(mapFlowPath(z,points),{p:[10,20,50,80,150,100],speeds:[100,100]});
 assert.equal(mapFlowPath(z,[points[0]]),null);
 assert.equal(mapFlowPath(z,[points[0],{x:201,y:10}]),null);
 assert.equal(mapFlowPath({...z,operations:[{shape:{k:"circle",x:50,y:80,r:10},erase:true}]},points),null);
 assert.equal(appendFlowPoint(points,points[2]),null);
 assert.equal(appendFlowPoint(points,{x:Infinity,y:0}),null);
 let bounded=[];for(let i=0;i<9;i++)bounded=appendFlowPoint(bounded,{x:i,y:0});
 assert.equal(bounded.length,9);assert.equal(appendFlowPoint(bounded,{x:10,y:0}),null);
 const next=writeMapFlow(state,z,points,false);
 assert.deepEqual(next.zones[0].fx.flow,mapFlowPath(z,points));
 assert.equal(state.zones[0].fx.flow,undefined);
 assert.equal(writeMapFlow(next,z,points,true),null);
 assert.equal(writeMapFlow(next,next.zones[0],points,false),null);
 const reverse=writeMapFlow(next,next.zones[0],[...points].reverse(),true);
 assert.deepEqual(reverse.zones[0].fx.flow.p,[150,100,50,80,10,20]);
});

import {editableFlow,flowHandles,hitFlowHandle,moveFlowVertex,insertFlowVertex,removeFlowVertex,adjustFlowSpeed,editMapFlow} from "../src/features/environment/flowMapToolModel.ts";
test("flow editing keeps segment speeds and validates geometry and snapshot",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 const path={p:[10,20,50,20,130,20],speeds:[50,150]};
 state.zones[0].fx={...defaultZoneFx(),fluid:"water",flow:path};
 const z=state.zones[0];
 assert.equal(flowHandles(path).length,5);
 assert.equal(hitFlowHandle(path,{x:30,y:20},5).kind,"segment");
 assert.equal(hitFlowHandle(path,{x:50,y:20},5).kind,"vertex");
 assert.equal(hitFlowHandle(path,{x:0,y:0},5),null);
 assert.deepEqual(moveFlowVertex(z,path,1,{x:50,y:40}),{p:[10,20,50,40,130,20],speeds:[50,150]});
 assert.equal(moveFlowVertex(z,path,1,{x:10,y:20}),null);
 assert.equal(moveFlowVertex(z,path,1,{x:201,y:20}),null);
 assert.deepEqual(insertFlowVertex(z,path,1,{x:90,y:20}),{p:[10,20,50,20,90,20,130,20],speeds:[50,150,150]});
 assert.deepEqual(removeFlowVertex(z,path,1),{p:[10,20,130,20],speeds:[117]});
 assert.deepEqual(removeFlowVertex(z,path,0),{p:[50,20,130,20],speeds:[150]});
 assert.equal(removeFlowVertex(z,{p:[10,20,50,20],speeds:[50]},0),null);
 assert.deepEqual(adjustFlowSpeed(z,path,1,100).speeds,[50,200]);
 assert.deepEqual(adjustFlowSpeed(z,path,0,-100).speeds,[25,150]);
 assert.equal(insertFlowVertex(z,{p:Array.from({length:9},(_,i)=>[i*10,20]).flat(),speeds:Array(8).fill(100)},0,{x:5,y:20}),null);
 const next=editMapFlow(state,z,reverseFlow(path));
 assert.deepEqual(next.zones[0].fx.flow,{p:[130,20,50,20,10,20],speeds:[150,50]});
 assert.equal(editMapFlow(next,z,path),null);
 assert.deepEqual(state.zones[0].fx.flow,path);
 assert.equal(editableFlow({...z,enabled:false}),undefined);
});

import {mapPose,mapRelativeTransform,alignZoneToMap,alignMapZone} from "../src/features/environment/zoneMapAlignmentModel.ts";
test("manual map alignment transforms all zone geometry from original reference",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:100,h:50});
 const z=state.zones[0];z.operations=[{shape:{k:"circle",x:20,y:10,r:5},erase:true,feather:2},{shape:{k:"brush",p:[10,10,20,20],r:3}}];
 z.fx={...defaultZoneFx(),fluid:"water",flow:{p:[10,10,30,10],speeds:[125]},features:[{kind:"rock",x:10,y:15,r:3,strength:65,bend:50}]};
 const from=mapPose({id:"map",type:"IMAGE",layer:"MAP",visible:true,position:{x:0,y:0},rotation:0,scale:{x:1,y:1}});
 const to={...from,position:{x:100,y:200},rotation:90,scale:{x:2,y:2}};
 const aligned=alignZoneToMap(z,from,to);
 assert.deepEqual(aligned.shape,{k:"rect",x:0,y:200,w:100,h:200});
 assert.deepEqual(aligned.operations[0],{shape:{k:"circle",x:80,y:240,r:10},erase:true,feather:4});
 assert.deepEqual(aligned.operations[1].shape,{k:"brush",p:[80,220,60,240],r:6});
 assert.deepEqual(aligned.fx.flow,{p:[80,220,80,260],speeds:[125]});
 assert.deepEqual(aligned.fx.features[0],{kind:"rock",x:70,y:220,r:6,strength:65,bend:50});
 assert.equal(aligned.fx.direction,180);assert.equal(aligned.feather,16);
 assert.equal(alignZoneToMap(z,from,{...to,rotation:45}).shape.k,"poly");
 assert.equal(mapRelativeTransform(from,{...to,scale:{x:2,y:3}}),null);
 assert.equal(mapRelativeTransform(from,{...to,id:"other"}),null);
 assert.equal(mapPose({id:"map",type:"IMAGE",layer:"MAP",visible:false,position:{x:0,y:0},rotation:0,scale:{x:1,y:1}}),null);
 assert.equal(alignZoneToMap(z,from,{...to,scale:{x:30,y:30}}),null);
 const next=alignMapZone(state,z,z,from,to);
 assert.deepEqual(next.zones[0],aligned);
 assert.equal(alignMapZone(next,z,z,from,to),null);
 assert.deepEqual(alignMapZone(next,z,aligned,from,from).zones[0],parseZones(state).zones[0]);
 assert.deepEqual(z.shape,{k:"rect",x:0,y:0,w:100,h:50});
});

import {parseZoneMapAnchor} from "../src/features/environment/zoneMapAnchorModel.ts";
import {setMapAnchor,anchoredZoneResult,syncAnchoredZone,planAnchorSync,anchorPoseSignature} from "../src/features/environment/zoneMapAlignmentModel.ts";
test("persistent map anchors follow only valid poses of the controlling GM",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:100,h:50});
 const z=state.zones[0],pose={id:"map",position:{x:0,y:0},rotation:0,scale:{x:1,y:1}},anchor={pose,owner:"gm",auto:true};
 assert.equal(parseZoneMapAnchor({...anchor,pose:{...pose,scale:{x:-1,y:1}}}),null);
 const bound=setMapAnchor(state,z,anchor);
 assert.deepEqual(parseZones(JSON.parse(JSON.stringify(bound))),bound);
 assert.equal(anchoredZoneResult(bound.zones[0],null).status,"missing");
 assert.equal(anchoredZoneResult(bound.zones[0],{...pose,scale:{x:2,y:1}}).status,"unsupported");
 const moved={...pose,position:{x:100,y:50},rotation:90};
 const poses=new Map([["map",moved]]);
 assert.deepEqual(planAnchorSync(bound,"other",poses),bound);
 const next=planAnchorSync(bound,"gm",poses);
 assert.deepEqual(next.zones[0].shape,{k:"rect",x:50,y:50,w:50,h:100});
 assert.deepEqual(next.zones[0].mapAnchor.pose,moved);
 assert.deepEqual(planAnchorSync(next,"gm",poses),next);
 assert.deepEqual(planAnchorSync(next,"gm",new Map()),next);
 assert.equal(syncAnchoredZone(next,bound.zones[0],pose),null);
 const paused=setMapAnchor(next,next.zones[0],{...next.zones[0].mapAnchor,auto:false});
 assert.deepEqual(planAnchorSync(paused,"gm",new Map([["map",pose]])),paused);
 assert.equal(setMapAnchor(paused,paused.zones[0],null).zones[0].mapAnchor,undefined);
 assert.equal(anchorPoseSignature(new Set(["map"]),[moved,{...pose,id:"other"}]),anchorPoseSignature(new Set(["map"]),[moved]));
});

import {ZONE_PALETTE,zoneModeId,paletteModeOf,paletteModeAvailable} from "../src/features/environment/zonePaletteModel.ts";
test("graphic palette has unique mode ids and only enables compatible saved targets",()=>{
 const modes=ZONE_PALETTE.flatMap(g=>g.modes);
 assert.equal(modes.length,16);assert.equal(new Set(modes).size,16);
 for(const mode of modes)assert.equal(paletteModeOf(zoneModeId(mode)),mode);
 assert.equal(paletteModeOf("foreign"),undefined);
 assert.equal(paletteModeAvailable("rect","",undefined),true);
 assert.equal(paletteModeAvailable("erase","",undefined),false);
 assert.equal(paletteModeAvailable("rect","missing",undefined),false);
 const z=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200}).zones[0];
 z.fx={...defaultZoneFx(),fluid:"water"};
 assert.equal(paletteModeAvailable("fluid-source","z",z),true);
 assert.equal(paletteModeAvailable("fluid-edit","z",z),false);
 assert.equal(paletteModeAvailable("flow-draw","z",z),true);
 assert.equal(paletteModeAvailable("flow-edit","z",z),false);
 assert.equal(paletteModeAvailable("vertices","z",z),false);
 z.fx.flow={p:[10,20,50,20],speeds:[100]};
 z.fx.features=[{kind:"source",x:20,y:20,r:10,strength:65}];
 assert.equal(paletteModeAvailable("flow-edit","z",z),true);
 assert.equal(paletteModeAvailable("fluid-edit","z",z),true);
 assert.equal(paletteModeAvailable("flow-draw","z",{...z,enabled:false}),false);
 assert.equal(paletteModeAvailable("fluid-source","z",{...z,enabled:false}),false);
});

import {ZONE_TOOL_ID,ZONE_PLAY_MODE,ZONE_GUIDE_KEYS,isZoneEditing,showZoneOutlines,isZoneEditorGuide} from "../src/features/environment/zonePaletteModel.ts";
test("play view suppresses all editing outlines and identifies only owned local guides",()=>{
 assert.equal(isZoneEditing(ZONE_TOOL_ID,zoneModeId("fluid-edit")),true);
 assert.equal(isZoneEditing(ZONE_TOOL_ID,ZONE_PLAY_MODE),false);
 assert.equal(isZoneEditing("other",zoneModeId("flow-edit")),false);
 assert.equal(isZoneEditing(ZONE_TOOL_ID,undefined),false);
 assert.equal(showZoneOutlines(true,true,true,ZONE_TOOL_ID,ZONE_PLAY_MODE),false);
 assert.equal(showZoneOutlines(true,true,true,ZONE_TOOL_ID,zoneModeId("rect")),true);
 assert.equal(showZoneOutlines(true,false,true,ZONE_TOOL_ID,zoneModeId("rect")),false);
 assert.equal(showZoneOutlines(true,true,false,ZONE_TOOL_ID,zoneModeId("rect")),false);
 for(const key of ZONE_GUIDE_KEYS){
  const metadata={[key]:true};
  assert.equal(isZoneEditorGuide({type:"SHAPE",layer:"CONTROL",metadata}),true);
  assert.equal(isZoneEditorGuide({type:"CURVE",layer:"CONTROL",metadata}),true);
  assert.equal(isZoneEditorGuide({type:"EFFECT",layer:"DRAWING",metadata}),false);
  assert.equal(isZoneEditorGuide({type:"SHAPE",layer:"MAP",metadata}),false);
 }
 assert.equal(isZoneEditorGuide({type:"CURVE",layer:"CONTROL",metadata:{"other/outline":true}}),false);
});

import {fxSdkUniforms} from "../src/features/environment/fxSdkUniforms.ts";
test("FX transport splits vec4 uniforms into SDK-supported vec3 and float without changing shader math",()=>{
 const scene=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 scene.zones[0].fx={...defaultZoneFx(),fluid:"water",flow:{p:[10,20,50,80],speeds:[100]},features:[{kind:"source",x:20,y:20,r:10,strength:65}],surface:{scale:100,waves:70,foam:40},appearance:{base:"#225e6c",highlight:"#91d7ce",crest:"#e6faff",depth:10,opacity:65},shore:{width:20,foam:35,slow:25}};
 for(const quality of ["low","medium","high"])for(const reduced of [false,true]){
  const raw=fxPlan(scene,null,quality,reduced),packed=fxSdkUniforms(raw.shader,raw.uniforms);
  assert.doesNotMatch(packed.shader,/uniform\s+vec4\s/);
  assert.ok(packed.uniforms.every(u=>typeof u.value==="number"||!("w" in u.value)));
  for(const u of raw.uniforms){
   if(typeof u.value!=="number"&&"w" in u.value){
    assert.deepEqual(packed.uniforms.find(v=>v.name===u.name+"_rgb").value,{x:u.value.x,y:u.value.y,z:u.value.z});
    assert.equal(packed.uniforms.find(v=>v.name===u.name+"_alpha").value,u.value.w);
    assert.ok(packed.shader.includes("vec4 "+u.name+" = vec4("+u.name+"_rgb, "+u.name+"_alpha);"));
   }
  }
  assert.match(packed.shader,/flowCoords0\(sampleCoord\)/);
  assert.doesNotMatch(packed.shader,/scene\.eval/);
 }
 assert.throws(()=>fxSdkUniforms("uniform vec4 unexpected;",[]),/unsupported/);
});

import {continuousFlowCoordinates,cylinderTextureOffset} from "../src/features/environment/fluidHydrodynamics.ts";
test("continuous analytical flow coordinates remove nearest-segment discontinuity at a bend",()=>{
 const path={p:[0,0,100,0,100,100],speeds:[50,150]};
 const before=continuousFlowCoordinates(path,{x:90,y:10-.001},100);
 const after=continuousFlowCoordinates(path,{x:90,y:10+.001},100);
 for(const key of ["along","across","speed"])assert.ok(Math.abs(before[key]-after[key])<.01,key);
 const straight=continuousFlowCoordinates({p:[0,0,100,0],speeds:[100]},{x:40,y:12},100);
 assert.deepEqual(straight,{along:40,across:12,speed:1});
 assert.equal(continuousFlowCoordinates(path,{x:Infinity,y:0},100),null);
 const far=continuousFlowCoordinates(path,{x:-100,y:0},100);
 assert.equal(far.along,-50);
 for(let i=0;i<200;i++){
  const p=continuousFlowCoordinates(path,{x:i-50,y:i%50},100);
  assert.ok(Object.values(p).every(Number.isFinite));
  assert.ok(p.speed>=.5-1e-8&&p.speed<=1.5+1e-8);
 }
});
test("cylinder potential offset is symmetric, finite, bounded and disabled outside its support",()=>{
 const a=cylinderTextureOffset(1.5,.5,20,1),b=cylinderTextureOffset(-1.5,-.5,20,1);
 assert.ok(a.along>0&&a.across<0);
 assert.ok(Math.abs(a.along+b.along)<1e-8&&Math.abs(a.across+b.across)<1e-8);
 assert.equal(Math.hypot(...Object.values(cylinderTextureOffset(0,0,20,1))),0);
 assert.equal(Math.hypot(...Object.values(cylinderTextureOffset(4,0,20,1))),0);
 assert.equal(Math.hypot(...Object.values(cylinderTextureOffset(1.5,.5,20,0))),0);
 for(let x=-4;x<=4;x+=.25)for(let y=-4;y<=4;y+=.25){
  const v=cylinderTextureOffset(x,y,20,1);
  assert.ok(Math.hypot(v.along,v.across)<=12+1e-8);
 }
});
test("analytical flow is quality bounded and keeps original masks and supported SDK uniforms",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",flow:{p:[10,10,100,10,100,100],speeds:[50,150]},features:[{kind:"rock",x:100,y:50,r:10,strength:80,bend:50,wake:60}]};
 for(const quality of ["low","medium","high"]){
  const plan=fxPlan(zones,null,quality,false);
  const packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/uniform vec4|scene\.eval/);
  if(quality==="low"){assert.doesNotMatch(packed.shader,/distance0-best|float potential/);}
  else{assert.match(packed.shader,/distance0-best/);assert.match(packed.shader,/shift\+=\(u\*along-n\*across\)\*potential/);}
  assert.equal(fxPlan(zones,null,quality,true).uniforms[0].value.y,0);
 }
});

import {flowTravelSegments,segmentTravel} from "../src/features/environment/fluidHydrodynamics.ts";
import {WATER_PERIOD,waterAdvectedPoint,waterSurfaceSample} from "../src/features/environment/waterSurfaceModel.ts";
test("travel mapping is cumulative, monotonic and continuous at speed transitions",()=>{
 const path={p:[0,0,100,0,200,0],speeds:[50,150]},segments=flowTravelSegments(path);
 const [a,b]=segments;
 assert.equal(segmentTravel(a,0),0);
 assert.equal(segmentTravel(a,1),segmentTravel(b,0));
 const step=.00001;
 const left=(segmentTravel(a,1)-segmentTravel(a,1-step))/(a.length*step);
 const right=(segmentTravel(b,step)-segmentTravel(b,0))/(b.length*step);
 assert.ok(Math.abs(left-right)<1e-6);
 assert.ok(segmentTravel(a,.75)-segmentTravel(a,.25)>segmentTravel(b,.75)-segmentTravel(b,.25));
 for(const s of segments)for(let i=-20;i<120;i++)assert.ok(segmentTravel(s,(i+1)/100)>segmentTravel(s,i/100));
 const straight=flowTravelSegments({p:[0,0,100,0],speeds:[100]})[0];
 assert.equal(segmentTravel(straight,.5),50);
});
test("water field is periodic, bounded, and frozen at zero speed",()=>{
 const p={x:1.75,y:2.4},motion={x:1,y:0};
 for(const high of [false,true]){
  const a=waterSurfaceSample(p,.8,.6,.7,high),b=waterSurfaceSample({x:p.x+WATER_PERIOD,y:p.y-WATER_PERIOD},.8,.6,.7,high);
  for(const key of Object.keys(a))assert.ok(Math.abs(a[key]-b[key])<1e-7,key);
  const start=waterAdvectedPoint(p,0,1,motion,1),end=waterAdvectedPoint(p,32,1,motion,1);
  assert.deepEqual(start,end);
  assert.deepEqual(waterAdvectedPoint(p,0,0,motion,1),waterAdvectedPoint(p,123456,0,motion,1));
  assert.equal(waterSurfaceSample(p,0,0,0,high).reflection,0);
  assert.equal(waterSurfaceSample(p,1,0,1,high).foam,0);
  const left=waterSurfaceSample(waterAdvectedPoint(p,31.99999,1,motion,1),.8,.6,.7,high);
  const right=waterSurfaceSample(waterAdvectedPoint(p,32.00001,1,motion,1),.8,.6,.7,high);
  for(const key of Object.keys(left))assert.ok(Math.abs(left[key]-right[key])<.001,key);
  for(let i=0;i<200;i++){
   const s=waterSurfaceSample({x:i*.19,y:i*.27},(i%11)/10,(i%7)/6,(i%5)/4,high);
   assert.ok(Object.values(s).every(n=>Number.isFinite(n)&&n>=0&&n<=1));
  }
 }
 assert.equal(waterAdvectedPoint(p,Infinity,1,motion,1),null);
});
test("realistic water only adds procedural detail in medium and high, keeps SDK uniform contract",()=>{
 const scene=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 scene.zones[0].fx={...defaultZoneFx(),fluid:"water",flow:{p:[10,20,50,80,150,80],speeds:[50,150]},shore:defaultFluidShore()};
 for(const quality of ["low","medium","high"]){
  const plan=fxPlan(scene,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.doesNotMatch(packed.shader,/uniform vec4|scene\.eval|uniform shader/);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  if(quality==="low")assert.doesNotMatch(packed.shader,/waterSurface|travelCoord/);
  else{
   assert.match(packed.shader,/vec4 waterSurface/);
   assert.match(packed.shader,/float travelCoord=/);
   assert.match(packed.shader,/time\*fx0.y\*0.5/);
   assert.match(packed.shader,/float caustic=/);
   assert.match(packed.shader,/float spec=/);
   assert.equal(packed.shader.includes("float wave2=sin"),quality==="high");
  }
  assert.equal(fxPlan(scene,null,quality,true).uniforms[0].value.y,0);
 }
 scene.zones[0].fx={...defaultZoneFx(),fluid:"pool"};
 assert.match(fxPlan(scene,null,"medium",false).shader,/waterSurface\(p,/);
 scene.zones[0].fx={...defaultZoneFx(),fluid:"lava"};
 assert.doesNotMatch(fxPlan(scene,null,"high",false).shader,/vec4 waterSurface/);
});

import {makeFluidPolygon,fluidPolygonDistance,rotateFluidPolygon,MAX_FLUID_POLYGON_POINTS} from "../src/features/environment/fluidPolygonModel.ts";
import {appendPolygonFluidFeature} from "../src/features/environment/fluidMapToolModel.ts";
test("polygon obstacles cut actual concave contour, reject crossing and preserve feature quota",()=>{
 const pts=[{x:20,y:20},{x:80,y:20},{x:80,y:40},{x:40,y:40},{x:40,y:80},{x:20,y:80}];
 const poly=makeFluidPolygon(pts);
 assert.ok(poly);
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:200,h:200});
 state.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 const next=appendPolygonFluidFeature(state,state.zones[0],"rock",pts);
 assert.ok(next);
 const rock=next.zones[0].fx.features[0];
 assert.equal(fluidFeatureAt([rock],30,60).mask,0);
 assert.equal(fluidFeatureAt([rock],65,65).mask,1);
 assert.ok(fluidPolygonDistance(rock.polygon,30-rock.x,60-rock.y,rock.r)<0);
 assert.equal(makeFluidPolygon([{x:0,y:0},{x:10,y:10},{x:0,y:10},{x:10,y:0}]),null);
 assert.equal(makeFluidPolygon(Array.from({length:MAX_FLUID_POLYGON_POINTS+1},(_,i)=>({x:100*Math.cos(i),y:100*Math.sin(i)}))),null);
 assert.equal(parseFluidFeatures([{...rock,kind:"source"}]),null);
 assert.deepEqual(parseZones(JSON.parse(JSON.stringify(next))),next);
 const moved=dragFluidFeature(next.zones[0],0,"move",{x:rock.x,y:rock.y},{x:rock.x+10,y:rock.y});
 assert.deepEqual(moved.polygon,rock.polygon);
 const resized=dragFluidFeature(next.zones[0],0,"resize",{x:rock.x+rock.r,y:rock.y},{x:rock.x+rock.r*2,y:rock.y});
 assert.deepEqual(resized.polygon,rock.polygon);
 const rotated=rotateFluidPolygon(rock.polygon,90);
 assert.ok(parseFluidFeatures([{...rock,polygon:rotated}]));
 for(const quality of ["low","medium","high"]){
  const plan=fxPlan(next,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/fluidShape0_poly0\(coord-/);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/scene\.eval|uniform shader|uniform vec4/);
 }
 assert.equal(paletteModeAvailable("fluid-rock-poly","z",next.zones[0]),true);
});

import {polygonAreaRadius,polygonFlowExtents} from "../src/features/environment/fluidPolygonModel.ts";
import {sourceRippleAt} from "../src/features/environment/fluidFeatureModel.ts";
test("polygon flow uses actual area and projected directional obstacle dimensions",()=>{
 const geometry=makeFluidPolygon([{x:50,y:90},{x:150,y:90},{x:150,y:110},{x:50,y:110}]);
 assert.ok(geometry);
 const rock={kind:"rock",...geometry,strength:80,bend:100,wake:100};
 const horizontal={x:1,y:0},vertical={x:0,y:1};
 const a=polygonFlowExtents(rock.polygon,rock.r,horizontal),b=polygonFlowExtents(rock.polygon,rock.r,vertical);
 assert.ok(Math.abs(polygonAreaRadius(rock.polygon,rock.r)-Math.sqrt(2000/Math.PI))<.01);
 assert.ok(a.alongRadius>4*a.acrossRadius);
 assert.ok(Math.abs(a.alongRadius-b.acrossRadius)<1e-8);
 assert.ok(Math.abs(a.acrossRadius-b.alongRadius)<1e-8);
 const still={x:0,y:0,foam:0,speed:1};
 assert.deepEqual(rockInteraction(rock,{x:100,y:100},horizontal),still);
 assert.deepEqual(rockInteraction(rock,{x:1000,y:100},horizontal),still);
 const wake=rockInteraction(rock,{x:170,y:100},horizontal);
 assert.ok(wake.foam>0&&wake.speed<1);
 assert.equal(rockInteraction(rock,{x:170,y:100},{x:-1,y:0}).foam,0);
 assert.ok(rockInteraction(rock,{x:100,y:130},vertical).foam>0);
 assert.deepEqual(rockInteraction({...rock,bend:0,wake:0},{x:170,y:100},horizontal),still);
 for(let x=0;x<=300;x+=5)for(let y=0;y<=200;y+=5){
  const v=rockInteraction(rock,{x,y},horizontal);
  assert.ok(Object.values(v).every(Number.isFinite));
  assert.ok(Math.hypot(v.x,v.y)<=.6*a.equivalent+1e-8);
  assert.ok(v.foam>=0&&v.foam<=.8&&v.speed>=.55-1e-8&&v.speed<=1);
 }
});
test("enhanced radial source rings are periodic, bounded and stationary at zero rate or speed",()=>{
 const source={kind:"source",x:100,y:100,r:40,strength:70,rate:125},point={x:110,y:100},speed=.8;
 const period=2*Math.PI/(3*speed*1.25);
 assert.ok(Math.abs(sourceRippleAt(source,point,13,speed)-sourceRippleAt(source,point,13+period,speed))<1e-10);
 assert.equal(sourceRippleAt(source,{x:140,y:100},10,speed),0);
 assert.equal(sourceRippleAt(source,point,0,0),sourceRippleAt(source,point,123456,0));
 assert.equal(sourceRippleAt({...source,rate:0},point,0,speed),sourceRippleAt({...source,rate:0},point,123456,speed));
 for(let i=0;i<100;i++){
  const v=sourceRippleAt(source,{x:100+i%40,y:100},i,speed);
  assert.ok(Number.isFinite(v)&&v>=0&&v<=.7);
 }
});
test("polygon wakes preserve original shape indices, masks, quality and uniform transport",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:400,h:300});
 const polygon=makeFluidPolygon([{x:50,y:90},{x:150,y:90},{x:150,y:110},{x:50,y:110}]);
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",features:[{kind:"source",x:200,y:100,r:30,strength:70},{kind:"rock",...polygon,strength:80,bend:70,wake:80}]};
 for(const quality of ["low","medium","high"]){
  const plan=fxPlan(zones,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/fluidShape0_poly1\(coord-/);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/scene\.eval|uniform shader|uniform vec4/);
  if(quality==="low")assert.doesNotMatch(packed.shader,/downstreamEdge|sourcePhase|rockFlow0/);
  else{
   assert.match(packed.shader,/fluidShape0_poly1\(offset\)/);
   assert.match(packed.shader,/downstreamEdge/);
   assert.match(packed.shader,/sourcePhase=mod\(time\*speed/);
   assert.match(packed.shader,/ring\*ring/);
  }
  assert.equal(fxPlan(zones,null,quality,true).uniforms[0].value.y,0);
 }
});

import {parseFlowBranches,nearestFlowPoint,nearestNetworkPath,branchPhaseOffset,networkCoordinates,MAX_NETWORK_SEGMENTS} from "../src/features/environment/fluidNetworkModel.ts";
import {zoneStyleOf} from "../src/features/environment/ambienceModel.ts";
test("bounded current branches support legacy paths, split and confluence phase anchors",()=>{
 const main={p:[0,0,100,0,200,0],speeds:[100,100]},split={p:[100,0,100,100],speeds:[50]},merge={p:[100,-100,100,0],speeds:[50]};
 assert.deepEqual(parseFlowBranches([split,merge],main),[split,merge]);
 assert.equal(parseFlowBranches([split],undefined),null);
 assert.equal(parseFlowBranches([split,merge,split],main),null);
 assert.equal(parseFlowBranches([main],main),null);
 assert.equal(parseFlowBranches([{p:[0,0,10,0,20,0,30,0,40,0,50,0],speeds:[100,100,100,100,100]}],main),null);
 const long={p:Array.from({length:9},(_,i)=>[i*10,0]).flat(),speeds:Array(8).fill(100)};
 const four={p:[0,0,0,10,0,20,0,30,0,40],speeds:Array(4).fill(100)};
 assert.equal(long.speeds.length+four.speeds.length,MAX_NETWORK_SEGMENTS);
 assert.ok(parseFlowBranches([four],long));
 assert.equal(parseFlowBranches([four,merge],long),null);
 assert.deepEqual(nearestFlowPoint(main,{x:75,y:20}),{x:75,y:0,distance:20});
 assert.equal(branchPhaseOffset(main,split,false),100);
 assert.equal(branchPhaseOffset(main,merge,false),0);
 assert.equal(branchPhaseOffset(main,split,true),100);
 assert.equal(branchPhaseOffset(main,merge,true),-100);
 assert.equal(nearestNetworkPath(main,[split],{x:105,y:80}),split);
 const lower=networkCoordinates(main,[split],{x:100,y:80},100,true);
 assert.equal(lower.speed,.5);
 const a=networkCoordinates(main,[split],{x:100,y:0},100,true),b=networkCoordinates(main,[split],{x:100,y:.00001},100,true);
 assert.ok(Math.abs(a.along-b.along)<.001);
 assert.ok(Math.abs(a.speed-b.speed)<.001);
 for(let i=0;i<100;i++){const v=networkCoordinates(main,[split,merge],{x:i*3,y:i-50},100,true);assert.ok(Object.values(v).every(Number.isFinite));}
});
test("network saves, map transforms, portable styles and material changes retain correct geometry",()=>{
 const zones=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:300,h:300});
 const main={p:[20,100,200,100],speeds:[100]},branches=[{p:[100,100,100,200],speeds:[50]}];
 const fx={...defaultZoneFx(),fluid:"water",flow:main,branches};zones.zones[0].fx=fx;
 assert.deepEqual(parseZones(JSON.parse(JSON.stringify(zones))),zones);
 assert.equal(parseZoneFx({...fx,flow:undefined}),null);
 assert.equal(parseZoneFx({...fx,fluid:"pool"}),null);
 assert.deepEqual(applyFluidPreset(fx,"rapids").branches,branches);
 assert.equal(applyFluidPreset(fx,"stillLake").branches,undefined);
 assert.equal(zoneStyleOf(zones.zones[0]).fx.branches,undefined);
 const pose={id:"map",position:{x:0,y:0},rotation:0,scale:{x:1,y:1}},to={...pose,position:{x:10,y:20}};
 const moved=alignZoneToMap(zones.zones[0],pose,to);
 assert.deepEqual(moved.fx.branches,[{p:[110,120,110,220],speeds:[50]}]);
 for(const quality of ["low","medium","high"]){
  const plan=fxPlan(zones,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/vec2 a=vec2\(100\.00000,100\.00000\),b=vec2\(100\.00000,200\.00000\)/);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/scene\.eval|uniform shader|uniform vec4/);
  if(quality!=="low")assert.match(packed.shader,/distance1-best/);
  assert.equal(fxPlan(zones,null,quality,true).uniforms[0].value.y,0);
 }
});

import {editableBranches,branchPointLimit,snapBranchPoint,mapBranchPath,appendMapBranch,editMapBranch,reconnectBranchEndpoint,hitNetworkHandle} from "../src/features/environment/flowMapToolModel.ts";
test("native branch drawing snaps to trunk, validates painted zone and respects total limits",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:300,h:300}),z=state.zones[0];
 z.fx={...defaultZoneFx(),fluid:"water",flow:{p:[20,100,200,100],speeds:[100]}};
 assert.equal(branchPointLimit(z),5);
 assert.equal(paletteModeAvailable("branch-draw","z",z),true);
 assert.equal(paletteModeAvailable("branch-edit","z",z),false);
 assert.deepEqual(snapBranchPoint(z,{x:100,y:120}),{x:100,y:100});
 const points=[{x:100,y:120},{x:120,y:180},{x:150,y:240}];
 assert.deepEqual(mapBranchPath(z,points,false),{p:[100,100,120,180,150,240],speeds:[100,100],junction:{end:"start",at:.44444444}});
 assert.deepEqual(mapBranchPath(z,points,true),{p:[150,240,120,180,100,100],speeds:[100,100],junction:{end:"end",at:.44444444}});
 assert.equal(mapBranchPath(z,[{x:100,y:120},{x:400,y:400}],false),null);
 assert.equal(mapBranchPath(z,[{x:100,y:120},{x:100,y:100}],false),null);
 const first=appendMapBranch(state,z,points,false);assert.ok(first);
 assert.equal(appendMapBranch(first,z,points,false),null);
 const next=appendMapBranch(first,first.zones[0],[{x:140,y:110},{x:240,y:20}],true);assert.ok(next);
 assert.equal(branchPointLimit(next.zones[0]),0);
 assert.equal(paletteModeAvailable("branch-draw","z",next.zones[0]),false);
 assert.equal(paletteModeAvailable("branch-edit","z",next.zones[0]),true);
 assert.equal(branchPointLimit({...z,enabled:false}),0);
});
test("branch handles edit the selected arm, reconnect endpoints and reject stale edits",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:300,h:300}),z=state.zones[0];
 z.fx={...defaultZoneFx(),fluid:"water",flow:{p:[20,100,200,100],speeds:[100]},branches:[{p:[100,130,100,220],speeds:[50]},{p:[160,100,160,20],speeds:[150]}]};
 const paths=editableBranches(z);
 assert.equal(hitNetworkHandle(paths,{x:160,y:20},5).pathIndex,1);
 assert.equal(hitNetworkHandle(paths,{x:290,y:290},5),null);
 const reconnected=reconnectBranchEndpoint(z,paths[0],0);
 assert.deepEqual(reconnected,{p:[100,100,100,220],speeds:[50],junction:{end:"start",at:.44444444}});
 const next=editMapBranch(state,z,0,reconnected);assert.ok(next);
 assert.deepEqual(next.zones[0].fx.branches[1],paths[1]);
 assert.equal(editMapBranch(next,z,1,null),null);
 const removed=editMapBranch(next,next.zones[0],1,null);assert.ok(removed);
 assert.equal(removed.zones[0].fx.branches.length,1);
 const empty=editMapBranch(removed,removed.zones[0],0,null);assert.ok(empty);
 assert.equal(empty.zones[0].fx.branches,undefined);
 assert.deepEqual(empty.zones[0].fx.flow,z.fx.flow);
 assert.equal(isZoneEditing(ZONE_TOOL_ID,zoneModeId("branch-edit")),true);
 assert.equal(isZoneEditorGuide({type:"CURVE",layer:"CONTROL",metadata:{[ZONE_TOOL_ID+"/branch-edit/handle"]:true}}),true);
});

import {trunkLocation,connectBranch,detachBranch,rebaseBranches,projectJunction} from "../src/features/environment/fluidNetworkModel.ts";
import {changeMainFlow,moveBranchVertex,disconnectBranchEndpoint} from "../src/features/environment/flowMapToolModel.ts";
test("persistent junctions resolve relative trunk length, reverse and phase without switching endpoint",()=>{
 const main={p:[0,0,100,0,200,0],speeds:[100,100]};
 const branch=connectBranch(main,{p:[50,20,50,100],speeds:[50]},"start");
 assert.deepEqual(branch,{p:[50,0,50,100],speeds:[50],junction:{end:"start",at:.25}});
 assert.equal(branchPhaseOffset(main,branch,true),50);
 assert.deepEqual(trunkLocation(main,.25),{x:50,y:0,index:0,t:.5,along:50});
 assert.deepEqual(projectJunction(main,{x:150,y:20},"end"),{end:"end",at:.75});
 const reversed=reverseFlow(main),rebased=rebaseBranches(reversed,[branch],true)[0];
 assert.deepEqual(rebased.p,branch.p);
 assert.equal(rebased.junction.at,.75);
 assert.equal(branchPhaseOffset(reversed,rebased,true),150);
 const reverseArm=reverseFlow(branch);assert.equal(reverseArm.junction.end,"end");
 assert.equal(reverseArm.junction.at,.25);
 assert.equal(branchPhaseOffset(main,reverseArm,true),-150);
 const independent=detachBranch(branch);assert.equal(independent.junction,undefined);
 assert.deepEqual(rebaseBranches({p:[0,20,200,20],speeds:[100]},[independent]),[independent]);
 assert.equal(parseFlowPath({...branch,junction:{end:"start",at:1.1}}),null);
 assert.equal(parseZoneFx({...defaultZoneFx(),fluid:"water",flow:branch}),null);
});
test("trunk edits update linked arms atomically, legacy arms stay put, and bad changes fail",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:300,h:300}),z=state.zones[0];
 const main={p:[20,100,220,100],speeds:[100]},linked=connectBranch(main,{p:[120,100,120,200],speeds:[50]},"start"),legacy={p:[60,100,60,220],speeds:[75]};
 z.fx={...defaultZoneFx(),fluid:"water",flow:main,branches:[linked,legacy]};
 const moved=editMapFlow(state,z,{p:[20,120,220,120],speeds:[100]});assert.ok(moved);
 assert.deepEqual(moved.zones[0].fx.branches[0].p,[120,120,120,200]);
 assert.deepEqual(moved.zones[0].fx.branches[1],legacy);
 assert.equal(editMapFlow(state,z,{p:[20,200,220,200],speeds:[100]}),null);
 assert.equal(editMapFlow(state,z,{p:[20,400,220,400],speeds:[100]}),null);
 const inserted=insertFlowVertex(z,main,0,{x:120,y:100});
 assert.deepEqual(changeMainFlow(z,inserted).branches[0].p,linked.p);
 const reversed=editMapFlow(state,z,reverseFlow(main),true);assert.ok(reversed);
 assert.deepEqual(reversed.zones[0].fx.branches[0].p,linked.p);
 assert.equal(editMapFlow(moved,z,main),null);
 const slid=moveBranchVertex(z,linked,0,{x:170,y:140});assert.deepEqual(slid.p,[170,100,120,200]);assert.equal(slid.junction.at,.75);
 const detached=disconnectBranchEndpoint(slid,0);assert.equal(detached.junction,undefined);
 assert.equal(disconnectBranchEndpoint(slid,1),null);
 assert.equal(removeFlowVertex(z,{...linked,p:[120,100,120,150,120,200],speeds:[50,50]},0),null);
 assert.deepEqual(parseZones(JSON.parse(JSON.stringify(moved))),moved);
 const pose={id:"map",position:{x:0,y:0},rotation:0,scale:{x:1,y:1}},to={...pose,position:{x:10,y:20}};
 const aligned=alignZoneToMap(z,pose,to);assert.ok(aligned);
 assert.deepEqual(aligned.fx.branches[0].p,[130,120,130,220]);assert.equal(aligned.fx.branches[0].junction.at,.5);
});

import {flowWidthAt,flowVertexWidths,setFlowVertexWidth} from "../src/features/environment/fluidFlowModel.ts";
import {adjustFlowWidth} from "../src/features/environment/flowMapToolModel.ts";
test("width profiles are optional, bounded and interpolate continuously between vertices",()=>{
 const main={p:[0,0,100,0,200,0],speeds:[100,100]};
 assert.deepEqual(parseFlowPath({...main,widths:[100,100,100]}),main);
 assert.equal(parseFlowPath({...main,widths:[25,100]}),null);
 assert.equal(parseFlowPath({...main,widths:[24,100,300]}),null);
 assert.equal(parseFlowPath({...main,widths:[25,100,301]}),null);
 assert.equal(parseFlowPath({...main,widths:[25,NaN,300]}),null);
 const profile={...main,widths:[50,100,200]};
 assert.deepEqual(parseFlowPath(profile),profile);
 assert.deepEqual(flowVertexWidths(main),[100,100,100]);
 assert.equal(flowWidthAt(profile,0,.5),.75);
 assert.equal(flowWidthAt(profile,0,1),flowWidthAt(profile,1,0));
 assert.equal(flowWidthAt(profile,1,.5),1.5);
 assert.deepEqual(reverseFlow(profile).widths,[200,100,50]);
 assert.deepEqual(setFlowVertexWidth(main,1,500).widths,[100,300,100]);
 assert.equal(setFlowVertexWidth(main,3,200),null);
 const narrow={...main,widths:[50,50,50]},wide={...main,widths:[200,200,200]};
 for(const low of [false,true]){
  const n=networkCoordinates(narrow,[],{x:50,y:20},100,false,low),w=networkCoordinates(wide,[],{x:50,y:20},100,false,low);
  assert.ok(Math.abs(n.across-40)<1e-8);assert.ok(Math.abs(w.across-10)<1e-8);assert.equal(n.speed,w.speed);
 }
 const arm={p:[100,0,100,200],speeds:[75],widths:[300,300]};
 const point={x:170,y:40};
 const baseline=networkCoordinates(main,[{...arm,widths:undefined}],point,100,false,true);
 const weighted=networkCoordinates(main,[arm],point,100,false,true);
 assert.equal(baseline.speed,1);assert.equal(weighted.speed,.75);
});
test("width editing preserves junctions, reversals, insertion, deletion and map alignment",()=>{
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:300,h:300}),z=state.zones[0];
 const main={p:[20,100,220,100],speeds:[100],widths:[50,200]};
 const arm=connectBranch(main,{p:[120,100,120,240],speeds:[75],widths:[200,50]},"start");
 z.fx={...defaultZoneFx(),fluid:"water",flow:main,branches:[arm]};
 const inserted=insertFlowVertex(z,main,0,{x:120,y:100});
 assert.deepEqual(inserted.widths,[50,125,200]);
 assert.deepEqual(removeFlowVertex(z,inserted,1),main);
 assert.deepEqual(moveFlowVertex(z,main,0,{x:30,y:100}).widths,main.widths);
 assert.deepEqual(adjustFlowWidth(z,main,0,5).widths,[55,200]);
 const reversed=editMapFlow(state,z,reverseFlow(main),true);
 assert.deepEqual(reversed.zones[0].fx.flow.widths,[200,50]);
 assert.deepEqual(reversed.zones[0].fx.branches[0].widths,arm.widths);
 assert.equal(reversed.zones[0].fx.branches[0].junction.at,.5);
 assert.deepEqual(parseZones(JSON.parse(JSON.stringify(state))),state);
 const pose={id:"map",position:{x:0,y:0},rotation:0,scale:{x:1,y:1}},to={...pose,scale:{x:2,y:2}};
 const aligned=alignZoneToMap(z,pose,to);
 assert.deepEqual(aligned.fx.flow.widths,main.widths);
 assert.deepEqual(aligned.fx.branches[0].widths,arm.widths);
 for(const quality of ["low","medium","high"]){
  const plan=fxPlan(state,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/localWidth=mix\(0\.50000,2\.00000,smoothstep/);
  assert.match(packed.shader,/localWidth=mix\(2\.00000,0\.50000,smoothstep/);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/scene\.eval|uniform shader|uniform vec4/);
 }
});

import {widthGuideBase,widthGuide,widthHandles,hitWidthEditorHandle,dragFlowWidth} from "../src/features/environment/flowWidthEditorModel.ts";
test("width guides use smooth bounded profiles, preserve vertex positions and follow the zoom",()=>{
 const path={p:[0,0,100,0,200,0],speeds:[100,100],widths:[50,100,200]};
 const base=widthGuideBase(1);assert.equal(base,56);assert.equal(widthGuideBase(2),28);
 const handles=widthHandles(path,base);
 assert.equal(handles.length,6);
 assert.deepEqual(handles[0].point,{x:0,y:28});
 assert.deepEqual(handles[1].point,{x:0,y:-28});
 const guide=widthGuide(path,base);
 assert.equal(guide.left.length,17);assert.equal(guide.outline.length,34);
 assert.deepEqual(guide.left[0],handles[0].point);
 assert.deepEqual(guide.left[8],handles[2].point);
 assert.deepEqual(guide.left[16],handles[4].point);
 assert.equal(guide.left[4].y,42);
 assert.equal(widthGuide(path,0).outline.length,0);
 assert.equal(widthHandles(path,NaN).length,0);
 const bend={p:[0,0,100,0,0,0],speeds:[100,100],widths:[25,300,50]};
 assert.ok(widthGuide(bend,base).outline.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
 assert.deepEqual(path.p,[0,0,100,0,200,0]);
});
test("side handle selection and drags preserve links, clamp width and avoid a grab jump",()=>{
 const main={p:[20,100,220,100],speeds:[100]},arm=connectBranch(main,{p:[120,100,120,240],speeds:[75]},"start");
 const base=56,h=widthHandles(main,base)[0],negative=widthHandles(main,base)[1];
 assert.equal(hitWidthEditorHandle([main],h.point,10,base).kind,"width");
 assert.equal(hitWidthEditorHandle([main],{x:20,y:100},10,base).kind,"vertex");
 assert.equal(hitWidthEditorHandle([main],{x:120,y:100},10,base).kind,"segment");
 assert.equal(hitWidthEditorHandle([main],{x:999,y:999},10,base),null);
 const grab={x:h.point.x+2,y:h.point.y+3};
 assert.deepEqual(dragFlowWidth(main,h,base,grab,grab),main);
 const wider=dragFlowWidth(main,h,base,grab,{x:grab.x+100,y:grab.y+28});
 assert.deepEqual(wider.widths,[150,100]);assert.deepEqual(wider.p,main.p);
 assert.deepEqual(dragFlowWidth(main,negative,base,negative.point,{x:negative.point.x,y:negative.point.y-28}).widths,[150,100]);
 assert.deepEqual(dragFlowWidth(main,h,base,grab,{x:grab.x,y:grab.y-1000}).widths,[25,100]);
 assert.deepEqual(dragFlowWidth(main,h,base,grab,{x:grab.x,y:grab.y+1000}).widths,[300,100]);
 const a=widthHandles(arm,base)[0],changed=dragFlowWidth(arm,a,base,a.point,{x:a.point.x+a.normal.x*28,y:a.point.y+a.normal.y*28});
 assert.deepEqual(changed.junction,arm.junction);assert.deepEqual(changed.p,arm.p);
 assert.deepEqual(changed.widths,[150,100]);assert.deepEqual(changed.speeds,arm.speeds);
 const state=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:300,h:300}),z=state.zones[0];
 z.fx={...defaultZoneFx(),fluid:"water",flow:main,branches:[arm]};
 const next=editMapBranch(state,z,0,changed);
 assert.ok(next);assert.deepEqual(next.zones[0].fx.branches[0],changed);
 assert.deepEqual(next.zones[0].shape,z.shape);
});

import {riverMaterialSample,poolMaterialSample,aquaticMaterialShader} from "../src/features/environment/aquaticMaterialModel.ts";
test("river streaks and basin interference are distinct periodic bounded surface refinements",()=>{
 let changed=0,distinct=0,animated=0;
 for(let i=0;i<80;i++){
  const p={x:i*.193,y:i*.347},base=waterSurfaceSample(p,.8,.8,.9,true);
  const river=riverMaterialSample(p,.8,.8,.9,base),pool=poolMaterialSample(p,1.25,.8,.8,.9,base);
  const quiet=riverMaterialSample(p,.8,.8,0,base);
  assert.deepEqual(quiet,base);
  const shifted={x:p.x+16,y:p.y-16};
  const r2=riverMaterialSample(shifted,.8,.8,.9,base),p2=poolMaterialSample(shifted,17.25,.8,.8,.9,base);
  for(const key of ["shade","foam","reflection","noise"]){
   assert.ok(Number.isFinite(river[key])&&river[key]>=0&&river[key]<=1);
   assert.ok(Number.isFinite(pool[key])&&pool[key]>=0&&pool[key]<=1);
   assert.ok(Math.abs(river[key]-r2[key])<1e-10);
   assert.ok(Math.abs(pool[key]-p2[key])<1e-10);
  }
  assert.ok(river.foam>=base.foam);
  assert.equal(riverMaterialSample(p,.8,0,.9,{...base,foam:0}).foam,0);
  assert.equal(poolMaterialSample(p,1,.8,0,.9,{...base,foam:0}).foam,0);
  if(river.foam>base.foam+1e-8)changed++;
  if(Math.abs(river.shade-pool.shade)>1e-5)distinct++;
  if(Math.abs(pool.shade-poolMaterialSample(p,2.25,.8,.8,.9,base).shade)>1e-5)animated++;
 }
 assert.ok(changed>0&&distinct>0&&animated>0);
 assert.equal(riverMaterialSample({x:NaN,y:0},1,1,1,{shade:.2,foam:.1,reflection:.1,noise:.5}),null);
 assert.equal(aquaticMaterialShader(false,false),"");
});
test("specialized aquatic shader helpers are scene-specific, preserve mask and reduced motion",()=>{
 const scene=createZone(emptyZones(),"z","River",{k:"rect",x:0,y:0,w:300,h:300});
 scene.zones[0].fx={...defaultZoneFx(),fluid:"water",flow:{p:[20,100,200,100],speeds:[150]}};
 for(const quality of ["medium","high"]){
  const plan=fxPlan(scene,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/vec4 riverMaterial/);assert.match(packed.shader,/waterLook=riverMaterial\(p,/);
  assert.doesNotMatch(packed.shader,/vec4 poolMaterial/);
  assert.match(packed.shader,/float travelCoord=/);assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/scene\.eval|uniform shader|uniform vec4/);
 }
 assert.equal(fxPlan(scene,null,"high",true).uniforms[0].value.y,0);
 assert.doesNotMatch(fxPlan(scene,null,"low",false).shader,/riverMaterial|poolMaterial/);
 scene.zones[0].fx={...defaultZoneFx(),fluid:"pool"};
 const pool=fxPlan(scene,null,"medium",false);
 assert.match(pool.shader,/vec4 poolMaterial/);assert.match(pool.shader,/waterLook=poolMaterial\(basinPoint,basinTime,/);
 assert.doesNotMatch(pool.shader,/vec4 riverMaterial/);
 assert.equal(fxPlan(scene,null,"medium",true).uniforms[0].value.y,0);
 scene.zones[0].fx={...defaultZoneFx(),fluid:"lava"};
 assert.doesNotMatch(fxPlan(scene,null,"high",false).shader,/riverMaterial|poolMaterial/);
});

import {waterfallOutlets,waterfallImpact,waterfallMaterialSample,waterfallMaterialShader} from "../src/features/environment/waterfallMaterialModel.ts";
test("waterfall outlets follow the network, skip incoming junctions and bound impact downstream",()=>{
 const main={p:[0,0,100,0,100,100],speeds:[100,100],widths:[100,100,200]};
 const out=connectBranch(main,{p:[50,0,50,100],speeds:[100]},"start");
 const incoming=connectBranch(main,{p:[10,100,10,0],speeds:[100]},"end");
 assert.deepEqual(waterfallOutlets(main,[out,incoming]),[{point:{x:100,y:100},dir:{x:0,y:1},width:2},{point:{x:50,y:100},dir:{x:0,y:1},width:1}]);
 assert.deepEqual(waterfallOutlets(undefined),[]);
 const dir={x:1,y:0};
 assert.equal(waterfallImpact({x:-2,y:0},dir,1,1).envelope,0);
 assert.equal(waterfallImpact({x:3,y:0},dir,1,1).envelope,0);
 assert.equal(waterfallImpact({x:0,y:2},dir,1,1).envelope,0);
 assert.equal(waterfallImpact({x:0,y:0},dir,1,1).envelope,1);
 assert.ok(waterfallImpact({x:0,y:1},dir,2,1).envelope>waterfallImpact({x:0,y:1},dir,1,1).envelope);
 assert.equal(waterfallImpact({x:NaN,y:0},dir,1,1),null);
});
test("waterfall procedural material is periodic, bounded, and foam is controllable",()=>{
 let changed=0,animated=0;
 for(let i=0;i<80;i++){
  const p={x:i*.17,y:i*.29},impact=waterfallImpact({x:.25,y:.1},{x:1,y:0},1,2.25),dry={envelope:0,rings:0};
  const a=waterfallMaterialSample(p,2.25,.8,.8,.9,impact),b=waterfallMaterialSample({x:p.x+16,y:p.y-16},18.25,.8,.8,.9,impact);
  for(const key of ["shade","foam","reflection","noise"]){assert.ok(a[key]>=0&&a[key]<=1);assert.ok(Math.abs(a[key]-b[key])<1e-10);}
  assert.equal(waterfallMaterialSample(p,2.25,1,0,1,impact).foam,0);
  if(a.foam>waterfallMaterialSample(p,2.25,.8,.8,.9,dry).foam+1e-8)changed++;
  if(Math.abs(a.shade-waterfallMaterialSample(p,3.25,.8,.8,.9,impact).shade)>1e-5)animated++;
 }
 assert.ok(changed>0&&animated>0);
 assert.doesNotMatch(waterfallMaterialShader(false),/vec2 fallImpact/);
});
test("waterfall uses explicit outlets or a bounded downstream mask probe, without new uniforms",()=>{
 const scene=createZone(emptyZones(),"z","Falls",{k:"rect",x:0,y:0,w:300,h:300});
 scene.zones[0].fx={...defaultZoneFx(),fluid:"waterfall"};
 for(const quality of ["medium","high"]){
  const plan=fxPlan(scene,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/vec4 waterfallMaterial/);
  assert.match(packed.shader,/downstream=fxmask0\(coord\+dir/);
  assert.doesNotMatch(packed.shader,/vec2 fallOutlets|vec2 fallImpact|scene\.eval|uniform shader|uniform vec4/);
  assert.equal(plan.uniforms.length,2);
 }
 const main={p:[20,100,200,100],speeds:[150]};
 scene.zones[0].fx={...scene.zones[0].fx,flow:main};
 const plan=fxPlan(scene,null,"high",false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
 assert.match(packed.shader,/vec2 fallOutlets0/);
 assert.match(packed.shader,/vec2\(200\.00000,100\.00000\)/);
 assert.match(packed.shader,/float travelCoord=/);
 assert.match(packed.shader,/impact=fallOutlets0\(coord,fallTime\)/);
 assert.doesNotMatch(packed.shader,/downstream=fxmask0|scene\.eval|uniform shader|uniform vec4/);
 assert.equal(fxPlan(scene,null,"high",true).uniforms[0].value.y,0);
 assert.doesNotMatch(fxPlan(scene,null,"low",false).shader,/waterfallMaterial|fallOutlets|travelCoord/);
});

import {oceanCoastExposure,oceanMaterialSample,oceanMaterialShader} from "../src/features/environment/oceanMaterialModel.ts";
test("ocean coast exposure is directional, bounded and based on the painted mask",()=>{
 assert.equal(oceanCoastExposure(1,1,1,1),0);
 assert.equal(oceanCoastExposure(1,0,0,0),1);
 assert.equal(oceanCoastExposure(0,0,0,0),0);
 assert.ok(oceanCoastExposure(1,0,0,0)>oceanCoastExposure(1,1,0,0));
 assert.ok(oceanCoastExposure(1,1,0,0)>oceanCoastExposure(1,1,1,0));
 assert.equal(oceanCoastExposure(1,NaN,0,0),0);
 const coast=x=>x<100?1:0;
 const exposure=(x,dir)=>oceanCoastExposure(coast(x),coast(x+dir*10),coast(x+dir*20),coast(x+dir*30));
 assert.equal(exposure(95,1),1);assert.equal(exposure(95,-1),0);assert.equal(exposure(30,1),0);
});
test("ocean swell, breakers and backwash are periodic and independently controllable",()=>{
 let coastal=0,animated=0;
 for(let i=0;i<100;i++){
  const p={x:i*.137,y:i*.29},a=oceanMaterialSample(p,2.25,.8,.55,.9,1,.8);
  const b=oceanMaterialSample({x:p.x+16,y:p.y-16},18.25,.8,.55,.9,1,.8);
  const offshore=oceanMaterialSample(p,2.25,.8,.55,.9,0,.8);
  for(const key of ["shade","foam","reflection","noise","breaker","backwash"]){
   assert.ok(Number.isFinite(a[key])&&a[key]>=0&&a[key]<=1);assert.ok(Math.abs(a[key]-b[key])<1e-10);
  }
  assert.ok(a.foam>=offshore.foam);
  assert.equal(oceanMaterialSample(p,2.25,.8,0,.9,1,0).foam,0);
  assert.equal(oceanMaterialSample(p,2.25,0,1,.9,1,1).foam,0);
  assert.equal(oceanMaterialSample(p,2.25,0,1,.9,1,1).reflection,0);
  if(a.foam>offshore.foam+1e-8)coastal++;
  if(Math.abs(a.shade-oceanMaterialSample(p,3.25,.8,.55,.9,1,.8).shade)>1e-5)animated++;
 }
 assert.ok(coastal>0&&animated>0);
 assert.equal(oceanMaterialSample({x:NaN,y:0},0,1,1,1,1,1),null);
 assert.match(oceanMaterialShader(),/float backwash=/);
});
test("specialized ocean uses three coast probes only with shore enabled and preserves weather uniforms",()=>{
 const scene=createZone(emptyZones(),"z","Sea",{k:"rect",x:0,y:0,w:300,h:300});
 scene.zones[0].fx={...defaultZoneFx(),fluid:"ocean"};
 const open=fxPlan(scene,null,"high",false);
 assert.match(open.shader,/vec4 oceanMaterial/);
 assert.match(open.shader,/seaLook=oceanMaterial\(p,seaTime,surface0.y,surface0.z,localSpeed\*0.5,0.0,0.0\)/);
 assert.doesNotMatch(open.shader,/fxmask0\(coord\+dir/);
 assert.equal(open.uniforms.length,2);
 scene.zones[0].fx={...scene.zones[0].fx,shore:{width:40,foam:75,slow:20},weatherResponse:100};
 for(const quality of ["medium","high"]){
  const plan=fxPlan(scene,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/edge=oceanCoastExposure/);
  assert.equal((packed.shader.match(/fxmask0\(coord\+dir\*reach/g)||[]).length,3);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/scene\.eval|uniform shader|uniform vec4/);
  assert.equal(plan.uniforms.length,3);
  assert.equal(fxPlan(scene,null,quality,true).uniforms[0].value.y,0);
 }
 assert.doesNotMatch(fxPlan(scene,null,"low",false).shader,/oceanMaterial|oceanCoastExposure/);
 const wind={...emptyWeather(),kind:"storm"};
 // Existing weather derivation remains the source of direction/surface values.
 const driven=weatherDrivenFluid(scene.zones[0].fx,wind);
 assert.equal(driven.fluid,"ocean");
 assert.deepEqual(driven.shore,scene.zones[0].fx.shore);
 scene.zones[0].fx={...defaultZoneFx(),fluid:"lava"};
 assert.doesNotMatch(fxPlan(scene,null,"high",false).shader,/oceanMaterial|oceanCoastExposure/);
});

import {lavaMaterialSample,lavaMaterialShader} from "../src/features/environment/lavaMaterialModel.ts";
test("lava crust, cracks, glow and cooling are bounded, periodic and independently adjustable",()=>{
 let cooled=0,animated=0,hot=0;
 for(let i=0;i<120;i++){
  const p={x:i*.137,y:i*.29},a=lavaMaterialSample(p,2.25,.8,.7,.9,0,1);
  const b=lavaMaterialSample({x:p.x+16,y:p.y-16},18.25,.8,.7,.9,0,1);
  const cold=lavaMaterialSample(p,2.25,.8,.7,.9,1,1);
  for(const key of ["shade","glow","emission","noise","crack","cooling"]){
   assert.ok(Number.isFinite(a[key])&&a[key]>=0&&a[key]<=1);assert.ok(Math.abs(a[key]-b[key])<1e-10);
  }
  assert.ok(cold.shade<=a.shade+1e-10);assert.ok(cold.glow<=a.glow+1e-10);
  assert.equal(lavaMaterialSample(p,2.25,.8,0,.9,1,1).glow,0);
  assert.equal(lavaMaterialSample(p,2.25,.8,0,.9,1,1).emission,0);
  assert.deepEqual(lavaMaterialSample(p,2.25,.8,.7,.9,1,0),a);
  if(cold.glow<a.glow-1e-8)cooled++;
  if(a.glow>.1)hot++;
  if(Math.abs(a.shade-lavaMaterialSample(p,3.25,.8,.7,.9,0,1).shade)>1e-5)animated++;
 }
 assert.ok(cooled>0&&hot>0&&animated>0);
 assert.equal(lavaMaterialSample({x:NaN,y:0},0,1,1,1,1,1),null);
 assert.match(lavaMaterialShader(),/float crack=/);
});
test("lava specialization is quality gated and uses existing controls, mask and travel coordinates",()=>{
 const scene=createZone(emptyZones(),"z","Lava",{k:"rect",x:0,y:0,w:300,h:300});
 scene.zones[0].fx={...defaultZoneFx(),fluid:"lava"};
 const bare=fxPlan(scene,null,"medium",false);
 assert.match(bare.shader,/vec4 lavaMaterial\(/);
 assert.match(bare.shader,/lavaLook=lavaMaterial\(p,lavaTime,surface0.y,surface0.z,localSpeed\*0.5,0.0,0.0\)/);
 assert.match(bare.shader,/float foam=lavaLook.y;/);
 assert.equal(bare.uniforms.length,2);
 const low=fxPlan(scene,null,"low",false);
 assert.doesNotMatch(low.shader,/lavaMaterial|uniform vec4 surface0/);
 scene.zones[0].fx={...scene.zones[0].fx,flow:{p:[20,100,200,100],speeds:[150],widths:[50,150]},shore:{width:25,foam:60,slow:35}};
 for(const quality of ["medium","high"]){
  const plan=fxPlan(scene,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/float travelCoord=/);
  assert.match(packed.shader,/lavaLook=lavaMaterial\(p,lavaTime,/);
  assert.match(packed.shader,/localSpeed\*=1.0-edge\*/);
  assert.match(plan.shader,/edge,shore0.y\)/);
  assert.doesNotMatch(packed.shader,/foam=max\(foam,edge|scene\.eval|uniform shader|uniform vec4/);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.equal(plan.uniforms.length,3);
  assert.equal(fxPlan(scene,null,quality,true).uniforms[0].value.y,0);
 }
 const first=fxPlan(scene,null,"high",false);
 scene.zones[0].fx.surface={scale:50,waves:0,foam:100};
 const second=fxPlan(scene,null,"high",false);
 assert.equal(first.shader,second.shader);
 assert.deepEqual(second.uniforms.find(u=>u.name==="surface0").value,{x:.5,y:0,z:1,w:0});
 assert.doesNotMatch(fxPlan(scene,null,"low",false).shader,/lavaMaterial|travelCoord/);
 scene.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 assert.doesNotMatch(fxPlan(scene,null,"high",false).shader,/lavaMaterial/);
});

import {magicVortexSample,magicSourceSample,magicMaterialSample,magicMaterialShader,magicSourcesShader} from "../src/features/environment/magicMaterialModel.ts";
test("magic vortices are bounded, continuous at center and edge, and honor source rate",()=>{
 assert.equal(magicVortexSample({x:0,y:0},1),0);
 assert.equal(magicVortexSample({x:1,y:0},1),0);
 assert.equal(magicVortexSample({x:2,y:0},1),0);
 assert.equal(magicVortexSample({x:.4,y:.3},1,0),0);
 assert.ok(magicVortexSample({x:.000001,y:0},0)<1e-8);
 assert.ok(magicVortexSample({x:.999999,y:0},0)<1e-8);
 const f={kind:"source",x:100,y:100,r:40,strength:80,rate:75};
 const p={x:115,y:107};
 assert.equal(magicSourceSample([f],{x:200,y:100},1),0);
 assert.equal(magicSourceSample([{...f,kind:"rock"}],p,1),0);
 assert.ok(Math.abs(magicSourceSample([f],p,15.9)-magicVortexSample({x:15/40,y:7/40},15.9*.75,.8))<1e-12);
 assert.equal(magicSourceSample([{...f,rate:0}],p,1),magicSourceSample([{...f,rate:0}],p,1000));
 assert.equal(magicSourcesShader([{...f,strength:0}],0),"");
 assert.match(magicSourcesShader([f],0),/phaseTime\*0.75000/);
});
test("magic filaments and ambient swirls are periodic and the energy glow is independently adjustable",()=>{
 let lit=0,animated=0,sourceEffect=0;
 for(let i=0;i<120;i++){
  const p={x:i*.137,y:i*.29},a=magicMaterialSample(p,2.25,.8,.7,.9,0);
  const b=magicMaterialSample({x:p.x+16,y:p.y-16},18.25,.8,.7,.9,0);
  for(const key of ["shade","glow","emission","noise","vortex"]){
   assert.ok(Number.isFinite(a[key])&&a[key]>=0&&a[key]<=1);assert.ok(Math.abs(a[key]-b[key])<1e-10);
  }
  assert.equal(magicMaterialSample(p,2.25,.8,0,.9,1).glow,0);
  assert.equal(magicMaterialSample(p,2.25,.8,0,.9,1).emission,0);
  if(a.glow>.1)lit++;
  if(Math.abs(a.shade-magicMaterialSample(p,3.25,.8,.7,.9,0).shade)>1e-5)animated++;
  if(magicMaterialSample(p,2.25,.8,.7,.9,1).shade>a.shade)sourceEffect++;
 }
 assert.ok(lit>0&&animated>0&&sourceEffect>0);
 assert.equal(magicMaterialSample({x:NaN,y:0},0,1,1,1,1),null);
 assert.match(magicMaterialShader(),/float filament=/);
});
test("magic shader preserves masks, travel coordinates, source controls and reduced motion",()=>{
 const scene=createZone(emptyZones(),"z","Arcane",{k:"rect",x:0,y:0,w:300,h:300});
 scene.zones[0].fx={...defaultZoneFx(),fluid:"magicFluid"};
 const bare=fxPlan(scene,null,"medium",false);
 assert.match(bare.shader,/vec4 magicMaterial\(/);
 assert.match(bare.shader,/float vortexSource=0.0;/);
 assert.doesNotMatch(bare.shader,/float magicSources0/);
 assert.equal(bare.uniforms.length,2);
 const low=fxPlan(scene,null,"low",false);
 assert.doesNotMatch(low.shader,/magicMaterial|magicVortex/);
 assert.match(low.shader,/float wave=/);
 scene.zones[0].fx={...scene.zones[0].fx,flow:{p:[20,100,200,100],speeds:[150],widths:[50,150]},features:[{kind:"source",x:100,y:100,r:40,strength:80,rate:75},{kind:"mask",x:180,y:100,r:10,strength:0}]};
 for(const quality of ["medium","high"]){
  const plan=fxPlan(scene,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/float travelCoord=/);
  assert.match(packed.shader,/vortexSource=magicSources0\(coord,magicTime\)/);
  assert.match(packed.shader,/phaseTime\*0.75000/);
  assert.match(packed.shader,/float foam=magicLook.y;/);
  assert.match(packed.shader,/w\*=features.x/);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/scene\.eval|uniform shader|uniform vec4/);
  assert.equal(plan.uniforms.length,2);
  assert.equal(fxPlan(scene,null,quality,true).uniforms[0].value.y,0);
 }
 const first=fxPlan(scene,null,"high",false);
 scene.zones[0].fx.surface={scale:50,waves:0,foam:100};
 const second=fxPlan(scene,null,"high",false);
 assert.equal(first.shader,second.shader);
 assert.deepEqual(second.uniforms.find(u=>u.name==="surface0").value,{x:.5,y:0,z:1,w:0});
 assert.doesNotMatch(fxPlan(scene,null,"low",false).shader,/magicMaterial|magicSources|travelCoord/);
 scene.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 assert.doesNotMatch(fxPlan(scene,null,"high",false).shader,/magicMaterial|magicVortex/);
});

import {smokeMaterialSample,smokeMaterialShader} from "../src/features/environment/smokeMaterialModel.ts";
import {supportsWeatherResponse} from "../src/features/environment/environmentFxModel.ts";
test("smoke density is bounded and periodic across coordinates and time, with quality tiers",()=>{
 let animated=0,distinct=0;
 for(let i=0;i<100;i++){
  const p={x:i*.137,y:i*.29};
  for(const high of [false,true]){
   const a=smokeMaterialSample(p,2.25,.7,high),b=smokeMaterialSample({x:p.x+16,y:p.y-16},18.25,.7,high);
   for(const key of ["density","shade"]){
    assert.ok(Number.isFinite(a[key])&&a[key]>=0&&a[key]<=1);assert.ok(Math.abs(a[key]-b[key])<1e-8);
   }
   assert.ok(smokeMaterialSample(p,2.25,1,high).density<=.6+1e-10);
   if(Math.abs(a.density-smokeMaterialSample(p,3.25,.7,high).density)>1e-5)animated++;
  }
  if(Math.abs(smokeMaterialSample(p,2.25,.7,true).density-smokeMaterialSample(p,2.25,.7,false).density)>1e-5)distinct++;
 }
 assert.ok(animated>0&&distinct>0);
 assert.equal(smokeMaterialSample({x:NaN,y:0},0,1,true),null);
 assert.doesNotMatch(smokeMaterialShader(false),/q\*4.0/);
 assert.match(smokeMaterialShader(true),/q\*4.0/);
});
test("smoke wind response reuses the saved weather option, respects local shelter and does not change intensity",()=>{
 const base={...defaultZoneFx(),fluid:"smoke",direction:350,speed:50,weatherResponse:100};
 assert.equal(supportsWeatherResponse("smoke"),true);
 assert.equal(supportsWeatherResponse("lava"),false);
 assert.deepEqual(parseZoneFx(base),base);
 assert.equal(parseZoneFx({...base,weatherResponse:101}),null);
 assert.equal(parseZoneFx({...base,surface:surfaceDefaults("water")}),null);
 const storm={v:1,kinds:["wind"],intensity:100,wind:150,direction:10};
 const changed=weatherDrivenFluid(base,storm);
 assert.equal(changed.direction,10);assert.equal(changed.speed,130);assert.equal(changed.intensity,base.intensity);
 assert.equal(changed.surface,undefined);assert.equal(base.speed,50);
 assert.equal(weatherDrivenFluid(base,{v:1,kinds:["rain"],intensity:100}),base);
 const scene=createZone(emptyZones(),"z","Smoke",{k:"rect",x:0,y:0,w:300,h:300});
 scene.zones[0].fx=base;
 assert.deepEqual(weatherDrivenZones(scene,storm),scene);
 scene.zones[0].weather="inherit";
 assert.deepEqual(weatherDrivenZones(scene,storm).zones[0].fx,changed);
 assert.deepEqual(parseZones(scene),scene);
});
test("smoke shader has dedicated density without liquid uniforms, preserves mask and low quality",()=>{
 const scene=createZone(emptyZones(),"z","Smoke",{k:"rect",x:0,y:0,w:300,h:300});
 scene.zones[0].fx={...defaultZoneFx(),fluid:"smoke",weatherResponse:100};
 for(const quality of ["medium","high"]){
  const plan=fxPlan(scene,null,quality,false),packed=fxSdkUniforms(plan.shader,plan.uniforms);
  assert.match(packed.shader,/vec2 smokeMaterial\(/);
  assert.match(packed.shader,/float a=w\*0.42\*smokeLook.x/);
  assert.match(packed.shader,/fxmask0\(coord\)/);
  assert.doesNotMatch(packed.shader,/surface0|scene\.eval|uniform shader|uniform vec4/);
  assert.equal(plan.uniforms.length,1);
  assert.equal(fxPlan(scene,null,quality,true).uniforms[0].value.y,0);
  const weather={v:1,kinds:["wind"],intensity:100,wind:150,direction:180};
  scene.zones[0].weather="inherit";
  const driven=fxPlan(weatherDrivenZones(scene,weather),null,quality,false);
  assert.equal(plan.shader,driven.shader);
  assert.notDeepEqual(plan.uniforms,driven.uniforms);
 }
 const low=fxPlan(scene,null,"low",false);
 assert.doesNotMatch(low.shader,/smokeMaterial|smokeNoise/);
 assert.match(low.shader,/float q=smoothstep\(0.18,0.85,n\)/);
 scene.zones[0].fx={...defaultZoneFx(),fluid:"water"};
 assert.doesNotMatch(fxPlan(scene,null,"high",false).shader,/smokeMaterial|smokeNoise/);
});

import {scopeWeather,scopeWeatherSignature,toggleWeatherEffect,patchWeatherEffect,setScopedZoneWeather} from "../src/features/environment/weatherScopeModel.ts";
test("weather scope edits preserve other effects and independent zone profiles",()=>{
 const global={...emptyWeather(),kinds:["rain","snow"],levels:{rain:70,snow:20},effects:{rain:{speed:150},snow:{scale:125}}};
 const zones=createZone(createZone(emptyZones(),"a","A",{k:"rect",x:0,y:0,w:100,h:100}),"b","B",{k:"rect",x:120,y:0,w:100,h:100});
 const a=scopeWeather(global,zones,"a"),expected=scopeWeatherSignature(global,zones,"a");
 const draft=patchWeatherEffect(toggleWeatherEffect(a,"rain"),"rain",{intensity:30,options:{splashes:50}});
 const next=setScopedZoneWeather(zones,"a",expected,draft);
 assert.equal(next.zones[0].weather,"custom");assert.deepEqual(next.zones[1],zones.zones[1]);
 assert.equal(scopeWeather(global,next,"a").effects.rain.intensity,30);
 assert.equal(scopeWeather(global,next,"").effects.rain.speed,150);
 assert.equal(setScopedZoneWeather(next,"a",expected,draft),null);
 assert.equal(setScopedZoneWeather(next,"a",scopeWeatherSignature(global,next,"a"),null).zones[0].weather,"inherit");
 assert.deepEqual(toggleWeatherEffect(global,"rain").levels,{snow:20});
 assert.equal(toggleWeatherEffect(global,"rain").effects.rain,undefined);
 assert.equal(patchWeatherEffect(global,"rain",{intensity:5}).effects.snow.scale,125);
});

import {CLOCK_RATES,MAX_CLOCK_RATE,clockStep,clockMultiplier,readClockRate,isClockRate} from "../src/features/calendar/vendor/calendar/autoClockModel.ts";
test("calendar clock rates accumulate fractional minutes and reject sleeping catch-up",()=>{
 const expected=[0,1,2,4,6,12,24,48,96,144,288];
 assert.equal(MAX_CLOCK_RATE,288);
 assert.deepEqual(CLOCK_RATES.map(clockMultiplier),expected);
 for(const rate of [...CLOCK_RATES,100,101,287.99,1.25,1.9,7.53]){
  let carry=0,minutes=0;
  for(let i=0;i<3600;i++){const next=clockStep(carry,1000,rate);carry=next.carry;minutes+=next.minutes;}
  assert.equal(minutes,Math.floor(60*rate+1e-8));
  assert.ok(carry>=0&&carry<60000);
 }
 assert.deepEqual(clockStep(0,2500,24),{minutes:1,carry:0});
 assert.deepEqual(clockStep(0,1250,48),{minutes:1,carry:0});
 assert.deepEqual(clockStep(0,120000,100),{minutes:200,carry:0});
 assert.deepEqual(clockStep(0,15000,96),{minutes:24,carry:0});
 assert.deepEqual(clockStep(0,10000,144),{minutes:24,carry:0});
 assert.deepEqual(clockStep(0,5000,288),{minutes:24,carry:0});
 assert.deepEqual(clockStep(59999,120000,MAX_CLOCK_RATE),{minutes:576,carry:59999});
 assert.ok(clockStep(59999,120000,MAX_CLOCK_RATE).minutes<=1440);
 for(const [rate,seconds] of [[96,900],[144,600],[288,300]]){
  let carry=0,minutes=0;
  for(let i=0;i<seconds;i++){const step=clockStep(carry,1000,rate);minutes+=step.minutes;carry=step.carry;}
  assert.equal(minutes,1440);assert.equal(carry,0);
 }
 assert.deepEqual(clockStep(59000,1000,0),{minutes:0,carry:0});
 assert.deepEqual(clockStep(59000,180000,MAX_CLOCK_RATE),{minutes:0,carry:0});
 assert.deepEqual(clockStep(59000,1000,1),{minutes:1,carry:0});
 assert.deepEqual([.75,.5,.25,.1].map(readClockRate),[1.25,1.5,1.75,1.9]);
 for(const bad of [.2,-1,288.01,289,NaN,Infinity,1.234,"24"]){assert.equal(isClockRate(bad),false);assert.equal(readClockRate(bad),null);}
 const auto={...emptySolar(),mode:"auto",owner:"gm",clockRate:24};
 assert.deepEqual(parseSolar(auto),auto);
 assert.equal(parseSolar({...auto,clockRate:.25}).clockRate,1.75);
 assert.equal(parseSolar({...auto,clockRate:1.75}).clockRate,1.75);
 for(const rate of [96,101,144,288])assert.equal(parseSolar({...auto,clockRate:rate}).clockRate,rate);
 assert.deepEqual(parseSolar({...auto,clockRate:288.01}),emptySolar());
 assert.equal(parseSolar({...auto,mode:"manual"}).clockRate,undefined);
 assert.equal(solarSyncKey(auto),solarSyncKey({...auto,minute:300}));
 assert.notEqual(solarSyncKey(auto),solarSyncKey({...auto,clockRate:48}));
});

import {parseWeatherRecord} from "../src/features/environment/weatherSceneModel.ts";
import {calendarPhaseMinute,nextPhaseDelta} from "../src/features/environment/calendarPhaseModel.ts";
test("valid neutral weather with empty overrides is readable; malformed records remain protected",()=>{
 const raw={...emptyWeather(),effects:{},levels:undefined};
 assert.deepEqual(parseWeatherRecord(raw),emptyWeather());
 assert.equal(readableEnvironmentRecord("fr.quentin.tactical-gm-suite/environment/weather",raw),true);
 assert.equal(parseWeatherRecord({...raw,kinds:["rain"],intensity:101}),null);
 assert.equal(readableEnvironmentRecord("fr.quentin.tactical-gm-suite/environment/weather",{v:1}),false);
 const z=createZone(emptyZones(),"z","A",{k:"rect",x:0,y:0,w:100,h:100});
 const a={...emptyWeather(),kinds:["rain"],effects:{rain:{speed:150,opacity:80}}},b={...a,effects:{rain:{opacity:80,speed:150}}};
 assert.equal(scopeWeatherSignature(a,z,""),scopeWeatherSignature(b,z,""));
 assert.equal(setScopedZoneWeather(z,"z",scopeWeatherSignature(a,z,"z"),{...a,intensity:101}),null);
});
test("calendar phase shortcuts use effective solar hours and only advance forward",()=>{
 const climate={absoluteDay:0,hour:12,minute:0,biomeId:"forest"};
 const state={...emptySolar(),mode:"auto",owner:"gm"};
 for(const phase of ["dawn","day","dusk","night"]){
  const minute=calendarPhaseMinute(state,climate,phase);
  assert.ok(minute>=0&&minute<1440);
  assert.equal(deriveSolar(state,{...climate,hour:Math.floor(minute/60),minute:minute%60}).phase,phase);
 }
 assert.equal(nextPhaseDelta(720,330),1050);
 assert.equal(nextPhaseDelta(330,330),0);
 assert.equal(nextPhaseDelta(1439,0),1);
 assert.equal(nextPhaseDelta(1440,0),null);
});

import {sceneMetadataEntries,neutralSceneKeys,SCENE_ADVISORY_BYTES} from "../src/features/environment/sceneMetadataModel.ts";
test("scene diagnostic identifies foreign data and only marks exact neutral Environment records",()=>{
 const prefix="fr.quentin.tactical-gm-suite/";
 const foreign="other-addon/data",weather=prefix+"environment/weather",zones=prefix+"environment/zones",solar=prefix+"environment/solar";
 const meta={[foreign]:"x".repeat(16154),[weather]:emptyWeather(),[zones]:emptyZones(),[solar]:{...emptySolar(),mode:"manual",minute:600},[prefix+"initiative-state"]:{participants:[]},[prefix+"environment/unknown"]:{v:1}};
 const entries=sceneMetadataEntries(meta);
 assert.ok(entries[0].bytes>SCENE_ADVISORY_BYTES);
 assert.equal(entries[0].key,foreign);assert.equal(entries[0].owner,"external");assert.equal(entries[0].removable,false);
 assert.deepEqual(new Set(neutralSceneKeys(meta)),new Set([weather,zones]));
 assert.deepEqual(neutralSceneKeys({[weather]:{...emptyWeather(),style:"cartoon"},[zones]:{v:2,zones:[]},[solar]:{...emptySolar(),profiles:[{id:"*",sunrise:5,sunset:20}]}}),[]);
 assert.equal(neutralSceneKeys({[prefix+"environment/event"]:{v:1},[prefix+"environment/contextActive"]:{v:1},[prefix+"environment/pause"]:{v:1,paused:false}}).length,3);
});

test("manual and contextual ambiences preserve solar clock and cycle, even with legacy time presets",()=>{
 const base={...emptySolar(),mode:"auto",owner:"existing-gm",minute:417,clockRate:288,profiles:[{id:"*",sunrise:5,sunset:20}]};
 const p=BUILTIN_AMBIENCES.find(p=>p.name==="winterForest");
 assert.ok(p.solar.colorGrade);
 const manual=applyAmbience(p,"other-gm",true,emptyZones(),undefined,defaultAmbienceParts(),base);
 assert.deepEqual(manual.solar,{...base,colorGrade:p.solar.colorGrade});
 const config={v:1,owner:"gm",revision:"r",slots:{combat:p.id}};
 const meta={"fr.quentin.tactical-gm-suite/environment/solar":base,[CONTEXT_CONFIG_KEY]:config,[CONTEXT_ACTIVE_KEY]:{v:1,owner:"gm",revision:"r",slot:"combat",expiresAt:1000+CONTEXT_LEASE,weather:p.weather,solar:p.solar,ambient:p.ambient}};
 assert.deepEqual(effectiveEnvironment(meta,1000).solar,{...base,colorGrade:p.solar.colorGrade});
 assert.deepEqual(effectiveEnvironment(meta,1000+CONTEXT_LEASE).solar,base);
 const captured=captureAmbience("auto-capture","Auto","custom",emptyWeather(),base,"auto");
 assert.ok(captured);assert.equal(captured.solar.minute,720);assert.equal(captured.solar.clockRate,undefined);
 const legacy=BUILTIN_AMBIENCES.find(p=>p.name==="forestNight");
 assert.ok(legacy.solar.colorGrade);
 assert.deepEqual(applyAmbience(legacy,"gm",false,emptyZones(),undefined,defaultAmbienceParts(),base).solar,{...base,colorGrade:legacy.solar.colorGrade});
});

import {PREVIEW_BRIEFS,PREVIEW_STYLE,PREVIEW_FAMILY_STYLE,previewAssetKey,previewPrompt} from "../src/features/environment/environmentPreviewCatalog.ts";
import {WEATHER_KINDS as PREVIEW_WEATHER_KINDS} from "../src/features/environment/weatherSceneModel.ts";
test("artwork briefs cover every built-in card and use stable safe paths",()=>{
 const catalog={weather:PREVIEW_WEATHER_KINDS,event:EVENT_PRESETS.map(p=>p.id),ambience:BUILTIN_AMBIENCES.map(p=>p.id),weatherPreset:WEATHER_PRESETS.map(p=>p.id)};
 for(const [collection,ids] of Object.entries(catalog)){
  assert.deepEqual(Object.keys(PREVIEW_BRIEFS[collection]).sort(),[...ids].sort());
  for(const id of ids){assert.equal(previewAssetKey(collection,id),collection+"/"+id+".webp");assert.ok(PREVIEW_BRIEFS[collection][id].length>20);}
 }
 assert.equal(previewAssetKey("ambience","personal-1"),null);
 assert.equal(previewAssetKey("weather","../rain"),null);
 assert.equal(previewAssetKey("event","__proto__"),null);
 assert.equal(previewAssetKey("missing","rain"),null);
 assert.ok(PREVIEW_STYLE.includes("4:3"));
});

test("production prompts combine universal art direction and exact card briefs",()=>{
 for(const [collection,briefs] of Object.entries(PREVIEW_BRIEFS)){
  for(const [id,brief] of Object.entries(briefs)){
   const prompt=previewPrompt(collection,id);
   assert.equal(prompt,[PREVIEW_STYLE,PREVIEW_FAMILY_STYLE[collection],brief].join("\n\n"));
   assert.ok(prompt.includes("Genre-neutral"));
   assert.ok(prompt.includes("science-fiction"));
   assert.ok(prompt.includes("4:3"));
   assert.ok(prompt.includes("never implies a change of in-game time"));
  }
 }
 assert.equal(previewPrompt("weather","unknown"),null);
 assert.equal(previewPrompt("ambience","__proto__"),null);
 assert.equal(previewPrompt("missing","rain"),null);
});

import {readFileSync as readPreviewBytes} from "node:fs";
test("all weather cards have lightweight local WebP illustrations",()=>{
 let total=0;
 for(const id of PREVIEW_WEATHER_KINDS){
  const key=previewAssetKey("weather",id);
  const bytes=readPreviewBytes(new URL("../src/features/environment/previewAssets/"+key,import.meta.url));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");
  assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.ok(bytes.length>0&&bytes.length<=70*1024,id);
  total+=bytes.length;
 }
 assert.ok(total<=500*1024);
});

test("all event cards have lightweight local WebP illustrations",()=>{
 let total=0;
 for(const event of EVENT_PRESETS){
  const key=previewAssetKey("event",event.id);
  const bytes=readPreviewBytes(new URL("../src/features/environment/previewAssets/"+key,import.meta.url));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");
  assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.ok(bytes.length>0&&bytes.length<=70*1024,event.id);
  total+=bytes.length;
 }
 assert.ok(total<=550*1024);
});

test("all built-in ambience cards have lightweight local WebP illustrations",()=>{
 let total=0;
 for(const ambience of BUILTIN_AMBIENCES){
  const key=previewAssetKey("ambience",ambience.id);
  assert.ok(key);
  const bytes=readPreviewBytes(new URL("../src/features/environment/previewAssets/"+key,import.meta.url));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");
  assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.ok(bytes.length>0&&bytes.length<=70*1024,ambience.id);
  total+=bytes.length;
 }
 assert.ok(total<=1400*1024);
});

import {ACTIVE_AMBIENCE_KEY,parseActiveAmbience,planAmbienceActivation,planAmbienceRemoval} from "../src/features/environment/ambienceActiveModel.ts";
import {WEATHER_SCENE_KEY as AW} from "../src/features/environment/weatherSceneModel.ts";
import {SOLAR_SCENE_KEY as AS} from "../src/features/environment/solarModel.ts";
import {VISION_AMBIENT_KEY as AA} from "../src/features/environment/visionProfileModel.ts";
import {ZONE_SCENE_KEY as AZ} from "../src/features/environment/zoneModel.ts";
test("manual ambience toggle restores only owned components without changing clock",()=>{
 const preset=BUILTIN_AMBIENCES.find(p=>p.name==="winterForest");
 const solar={...emptySolar(),mode:"auto",owner:"gm",minute:417,clockRate:288};
 const before={[AW]:{...emptyWeather(),kinds:["rain"]},[AS]:solar,[AA]:"bright"};
 const applied=planAmbienceActivation(before,preset,"gm",false,undefined,defaultAmbienceParts(),"token");
 assert.ok(applied);const active=parseActiveAmbience(applied.changes[ACTIVE_AMBIENCE_KEY]);assert.equal(active.id,preset.id);
 const meta={...before,...applied.changes,[AS]:{...applied.changes[AS],minute:812}};
 const undo=planAmbienceRemoval(meta,"token");assert.equal(undo.skipped,0);
 assert.deepEqual(undo.changes[AW],before[AW]);assert.deepEqual(undo.changes[AS],{...solar,minute:812});assert.equal(undo.changes[AA],"bright");
 assert.deepEqual(undo.changes[ACTIVE_AMBIENCE_KEY],{v:1});
 assert.equal(planAmbienceRemoval(meta,"wrong"),null);
 const edited={...meta,[AW]:{...emptyWeather(),kinds:["wind"]}};
 const partial=planAmbienceRemoval(edited,"token");assert.equal(partial.skipped,1);assert.equal(partial.changes[AW],undefined);
 const next=BUILTIN_AMBIENCES.find(p=>p.name==="forestRain");
 const switched=planAmbienceActivation(meta,next,"gm",false,undefined,defaultAmbienceParts(),"next");
 assert.ok(switched);const last=planAmbienceRemoval({...meta,...switched.changes},"next");assert.deepEqual(last.changes[AW],before[AW]);assert.deepEqual(switched.changes[AS],{...solar,minute:812});
});
test("ambience zone removal preserves geometry, unrelated zones and manual style changes",()=>{
 const preset=BUILTIN_AMBIENCES.find(p=>p.name==="riverRapids");
 const zones=createZone(createZone(emptyZones(),"z","A",{k:"rect",x:0,y:0,w:100,h:100}),"other","B",{k:"rect",x:200,y:0,w:100,h:100});
 const base={[AZ]:zones};
 const applied=planAmbienceActivation(base,preset,"gm",false,"z",{weather:false,solar:false,ambient:false,zone:true},"z-token");
 assert.ok(applied);
 const live={...applied.changes[AZ],zones:applied.changes[AZ].zones.map(z=>z.id==="z"?{...z,shape:{...z.shape,x:10}}:{...z,name:"Changed"})};
 const undo=planAmbienceRemoval({...base,...applied.changes,[AZ]:live},"z-token");
 assert.equal(undo.skipped,0);assert.equal(undo.changes[AZ].zones[0].shape.x,10);assert.equal(undo.changes[AZ].zones[0].fx,undefined);assert.equal(undo.changes[AZ].zones[1].name,"Changed");
 const edited={...live,zones:live.zones.map(z=>z.id==="z"?{...z,feather:25}:z)};
 const partial=planAmbienceRemoval({...base,...applied.changes,[AZ]:edited},"z-token");
 assert.equal(partial.skipped,1);assert.equal(partial.changes[AZ],undefined);
});
test("automatic weather changes can be removed, manual takeover is preserved",()=>{
 const p={...BUILTIN_AMBIENCES.find(p=>p.name==="forestRain"),followWeather:true};
 const base={[AW]:{...emptyWeather(),kinds:["fog"]}};
 const applied=planAmbienceActivation(base,p,"gm",true,undefined,{weather:true,solar:false,ambient:false,zone:false},"auto");
 assert.ok(applied);
 const auto={...applied.changes[AW],kinds:["snow"],intensity:70};
 assert.deepEqual(planAmbienceRemoval({...base,...applied.changes,[AW]:auto},"auto").changes[AW],base[AW]);
 const manual=manualWeather(auto);
 assert.equal(planAmbienceRemoval({...base,...applied.changes,[AW]:manual},"auto").skipped,1);
});
function webpDimensions(bytes){
 const kind=bytes.toString("ascii",12,16);
 if(kind==="VP8X")return [1+bytes.readUIntLE(24,3),1+bytes.readUIntLE(27,3)];
 if(kind==="VP8 ")return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff];
 if(kind==="VP8L"){const bits=bytes.readUInt32LE(21);return [1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];}
 throw Error("Unsupported WebP "+kind);
}
test("every built-in illustration uses 480x360 dimensions and the combined budget",()=>{
 let total=0;
 for(const [collection,briefs] of Object.entries(PREVIEW_BRIEFS))for(const id of Object.keys(briefs)){
  const bytes=readPreviewBytes(new URL("../src/features/environment/previewAssets/"+previewAssetKey(collection,id),import.meta.url));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.ok(bytes.length>0&&bytes.length<=70*1024,id);
  assert.deepEqual(webpDimensions(bytes),[480,360],id);total+=bytes.length;
 }
 assert.ok(total<=2.5*1024*1024);
});

import {WEATHER_PRESETS,WEATHER_PRESET_CATEGORIES,weatherPresetDraft} from "../src/features/environment/weatherPresetCatalog.ts";
test("weather preset catalog uses valid existing effects and does not exceed scene capacity",()=>{
 assert.equal(WEATHER_PRESETS.length,21);
 assert.equal(new Set(WEATHER_PRESETS.map(p=>p.id)).size,WEATHER_PRESETS.length);
 for(const p of WEATHER_PRESETS){
  assert.ok(WEATHER_PRESET_CATEGORIES.includes(p.category));
  assert.ok(PREVIEW_WEATHER_KINDS.includes(p.art));
  const next=weatherPresetDraft(p.id,{...emptyWeather(),kinds:["fog"],style:"cartoon",wind:20});
  assert.ok(next,p.id);assert.deepEqual(parseWeatherRecord(next),next);
  assert.ok(next.kinds.length>=1&&next.kinds.length<=6);
  assert.equal(next.style,"cartoon");assert.equal(next.wind,undefined);assert.equal(next.auto,undefined);
  assert.deepEqual(next.effects,p.effects);
  assert.ok(next.kinds.includes(p.art));
 }
 assert.equal(weatherPresetDraft("missing",emptyWeather()),null);
 assert.equal(weatherPresetDraft("drizzle",{...emptyWeather(),auto:{owner:"gm"}}),null);
 assert.equal(weatherPresetDraft("drizzle",emptyWeather()).effects.rain.intensity,25);
 assert.equal(weatherPresetDraft("severeStorm",emptyWeather()).effects.rain.options.lightning,0);
 assert.equal(weatherPresetDraft("severeStorm",emptyWeather()).effects.lightning.intensity,100);
 assert.equal(weatherPresetDraft("confetti",emptyWeather()).effects.leaves.shape,"confetti");
});

test("each weather preset has a unique dedicated artwork key and a valid weather fallback",()=>{
 assert.equal(Object.keys(PREVIEW_BRIEFS.weatherPreset).length,WEATHER_PRESETS.length);
 const keys=new Set();
 for(const p of WEATHER_PRESETS){
  const key=previewAssetKey("weatherPreset",p.id);assert.equal(key,"weatherPreset/"+p.id+".webp");keys.add(key);
  assert.ok(previewAssetKey("weather",p.art));
  assert.ok(previewPrompt("weatherPreset",p.id).includes(PREVIEW_FAMILY_STYLE.weatherPreset));
 }
 assert.equal(keys.size,WEATHER_PRESETS.length);
 assert.equal(previewAssetKey("weatherPreset","rain"),null);
});

import {planHeatWeather,heatWeatherKey,hasHeatWeather} from "../src/features/environment/heatWeatherModel.ts";
test("heat shimmer is a bounded masked post-processing plan, disabled by protection and reduced motion",()=>{
 const weather={v:1,kinds:["heat","rain"],intensity:70,effects:{heat:{speed:150,scale:125,opacity:80}}};
 assert.deepEqual(parseWeatherRecord(weather),weather);
 const frame=weatherFrame(weather),zones=emptyZones();
 assert.equal(hasHeatWeather(frame,zones),true);
 const plan=planHeatWeather(frame,zones,"high",150);
 assert.ok(plan);assert.match(plan.functions,/heatShift\(/);assert.match(plan.functions,/min\(heatUnit\*0\.08,12\.0\)/);
 assert.match(plan.apply,/min\(m,heatMask0\(coord\+shift\)\)/);
 assert.equal(plan.uniforms.find(x=>x.name==="heatCtrl0").value.y,1.5);
 assert.ok(Math.abs(plan.uniforms.find(x=>x.name==="heatCtrl0").value.z-.56)<1e-8);
 assert.equal(planHeatWeather(frame,zones,"off",150),null);
 assert.equal(planHeatWeather(frame,zones,"high",150,true),null);
 assert.equal(planHeatWeather(frame,zones,"high",150,false,true),null);
 assert.equal(planHeatWeather(weatherFrame(emptyWeather()),zones,"high",150),null);
 assert.equal(heatWeatherKey(weatherFrame({v:1,kinds:["rain"],intensity:20}),zones),"");
 assert.equal(planHeatWeather(frame,zones,"low",150).key,plan.key);
 assert.ok(planHeatWeather(frame,zones,"low",150).uniforms[1].value.z<plan.uniforms[1].value.z);
 const local=createZone(zones,"heat-zone","Heat",{k:"rect",x:0,y:0,w:100,h:100});
 local.zones[0].weather="custom";local.zones[0].weatherProfile={v:1,kinds:["heat"],intensity:40};
 const localPlan=planHeatWeather(weatherFrame(emptyWeather()),local,"medium",150);
 assert.ok(localPlan);assert.match(localPlan.functions,/heatZone0\(p\)/);
 assert.ok(heatWeatherKey(weatherFrame(emptyWeather()),local));
 assert.notEqual(heatWeatherKey(frame,local),heatWeatherKey(frame,zones));
 const shader=readPreviewBytes(new URL("../src/features/environment/solarRenderer.ts",import.meta.url),"utf8");
 assert.match(shader,/protectedMode\?null:heat/);
 assert.match(shader,/6\.0\/max\(length\(heatDelta\)/);
});
test("standalone lightning is valid without rain and calendar storms project it as a third effect",()=>{
 const dry=weatherPresetDraft("dryStorm",emptyWeather());
 assert.deepEqual(dry.kinds,["lightning","clouds","wind"]);assert.deepEqual(parseWeatherRecord(dry),dry);
 assert.equal(weatherFrame(dry).find(l=>l.kind==="lightning").intensity,95);
 assert.deepEqual(calendarWeather(["lightning"]),["lightning"]);
 const storm=projectCalendarWeather({...climate,weatherState:"tempest",windSpeed:100,rain:30},"gm");
 assert.deepEqual(storm.kinds,["rain","wind","lightning"]);assert.equal(storm.levels.lightning,85);
 const source=readPreviewBytes(new URL("../src/features/environment/vendor/tempest/render/shaders.ts",import.meta.url),"utf8");
 assert.match(source,/lightning: `[\s\S]*?clock\(\) \/ 20\.0[\s\S]*?density \* 0\.18/);
 assert.match(source,/if \(kind === "lightning"\) cartoon = false/);
});

test("six new temporary event types use distinct masked procedural patterns",()=>{
 const zone=createZone(emptyZones(),"event-zone","Event",{k:"rect",x:0,y:0,w:100,h:100});
 const patterns={rain:"streak",frost:"crystal",sparks:"spark",smoke:"billow",sand:"grains",leaves:"leaf"};
 const shaders=new Set();
 for(const [kind,pattern] of Object.entries(patterns)){
  const step={kind,duration:12,intensity:75,fadeMs:1500};
  assert.deepEqual(parseEventStep(step),step);
  const event={v:1,id:"test-event",start:1000,zoneId:"event-zone",...step};
  assert.deepEqual(parseEvent(event),event);
  const plan=fxPlan(zone,event,"medium",false);
  assert.ok(plan?.hasEvent);assert.match(plan.shader,new RegExp("float "+pattern));
  assert.match(plan.shader,/eventMask\(coord\)/);assert.doesNotMatch(plan.shader,/uniform shader|scene\.eval/);
  assert.equal(fxPlan(zone,event,"off",false),null);
  assert.equal(fxPlan(zone,event,"high",true),null);
  assert.equal(fxPlan(emptyZones(),event,"medium",false),null);
  shaders.add(plan.shader);
 }
 assert.equal(shaders.size,6);
 for(const p of EVENT_PRESETS){
  const steps=eventPreset(p.id),duration=steps.reduce((n,s)=>n+s.duration,0);
  assert.ok(steps.length<=4&&duration<=180);
  const event=parseEvent({v:1,id:p.id,start:1000,...steps[0],...(steps.length>1?{steps:steps.slice(1)}:{})});
  assert.ok(event);assert.equal(eventDuration(event),duration);
  assert.equal(eventPlayback(event,1000+duration*1000).active,false);
 }
});

test("expanded ambiences are reversible, valid and independent of the scene clock",()=>{
 const ids=["builtin-springGlade","builtin-humidJungle","builtin-windyPass","builtin-calmCoast","builtin-dryDesertStorm","builtin-iceCave","builtin-industrialHaze","builtin-confinedPassage","builtin-energyAnomaly"];
 const solar={...emptySolar(),mode:"auto",owner:"gm",minute:417,clockRate:288};
 const zones=createZone(emptyZones(),"z","Target",{k:"rect",x:0,y:0,w:200,h:200});
 const base={[AW]:{...emptyWeather(),kinds:["rain"]},[AS]:solar,[AA]:"bright",[AZ]:zones};
 for(const id of ids){
  const p=BUILTIN_AMBIENCES.find(p=>p.id===id);assert.ok(p,id);
  assert.deepEqual(parseAmbienceLibrary({...emptyAmbiences(),presets:[p]}).presets[0],p,id);
  const applied=planAmbienceActivation(base,p,"gm",false,p.zoneStyle?"z":undefined,defaultAmbienceParts(),"token");assert.ok(applied,id);
  const live={...base,...applied.changes};
  const {colorGrade,...clock}=live[AS];assert.deepEqual(clock,solar,id);
  live[AS]={...live[AS],minute:812};
  const undo=planAmbienceRemoval(live,"token");assert.ok(undo,id);assert.equal(undo.skipped,0,id);
  const restored={...live,...undo.changes};
  assert.deepEqual(restored[AS],{...solar,minute:812},id);
  assert.deepEqual(restored[AW],base[AW],id);assert.equal(restored[AA],base[AA],id);assert.deepEqual(restored[AZ],base[AZ],id);
 }
 const dry=BUILTIN_AMBIENCES.find(p=>p.id==="builtin-dryDesertStorm");assert.deepEqual(dry.weather.kinds,["lightning","sand","heat"]);
 assert.equal(BUILTIN_AMBIENCES.find(p=>p.id==="builtin-springGlade").weather.effects.leaves.shape,"petal");
});

import {catalogMatches,normalizeCatalogText} from "../src/features/environment/environmentCatalogSearch.ts";
test("catalog search is accent-insensitive, matches multiple words and searches across labels",()=>{
 assert.equal(normalizeCatalogText("  ÉCLAIR et CŒUR  "),"eclair et coeur");
 assert.equal(catalogMatches("foret pluie","Forêt humide","Pluie battante"),true);
 assert.equal(catalogMatches("PLUIE forêt","Forêt humide","Pluie battante"),true);
 assert.equal(catalogMatches("givre","Souffle glacé","Cristaux de givre"),true);
 assert.equal(catalogMatches("  ","any"),true);
 assert.equal(catalogMatches("neige pluie","Forêt","Pluie"),false);
 assert.equal(catalogMatches("anomalie","Anomalie énergétique"),true);
});

test("direct weather card toggles preserve other active effects and remove only the clicked one",()=>{
 const initial={...emptyWeather(),kinds:["rain","wind"],levels:{rain:50,wind:80},effects:{rain:{intensity:25},wind:{gusts:80}}};
 const added=toggleWeatherEffect(initial,"fog");
 assert.deepEqual(added.kinds,["rain","wind","fog"]);
 assert.deepEqual(added.effects,initial.effects);
 const removed=toggleWeatherEffect(added,"rain");
 assert.deepEqual(removed.kinds,["wind","fog"]);
 assert.deepEqual(removed.levels,{wind:80});
 assert.deepEqual(removed.effects,{wind:{gusts:80}});
 let full=added;for(const kind of ["snow","sand","heat"])full=toggleWeatherEffect(full,kind);
 assert.equal(full.kinds.length,6);assert.deepEqual(toggleWeatherEffect(full,"stars").kinds,full.kinds);
 assert.ok(parseWeatherRecord(removed));
 const zones=createZone(emptyZones(),"direct","Direct",{k:"rect",x:0,y:0,w:100,h:100});
 const next=setScopedZoneWeather(zones,"direct",scopeWeatherSignature(initial,zones,"direct"),toggleWeatherEffect(scopeWeather(initial,zones,"direct"),"snow"));
 assert.ok(next);assert.deepEqual(scopeWeather(initial,next,"direct").kinds,["snow"]);assert.deepEqual(initial.kinds,["rain","wind"]);
});

import {weatherDensityFactor,weatherParticleDepth} from "../src/features/environment/weatherVisualTuning.ts";
test("expanded weather limits, adaptive particle depth and luminous effects preserve quality controls",()=>{
 const a={v:1,kinds:["rain","wind","snow","fog","sunrays","lightning"],intensity:60,effects:{rain:{options:{lightning:100}}}};
 assert.deepEqual(parseWeatherRecord(a),a);
 assert.equal(weatherFrame(a).length,6);
 assert.equal(weatherFrame(a).find(l=>l.kind==="rain").settings.options.lightning,0);
 assert.equal(a.effects.rain.options.lightning,100);
 assert.equal(weatherFrame({...a,kinds:["rain","hail"],effects:{rain:{options:{lightning:80}},hail:{options:{lightning:90}}}}).find(l=>l.kind==="hail").settings.options.lightning,0);
 for(const q of ["low","medium","high"]){assert.ok(weatherDensityFactor("sunrays",q)>=weatherDensityFactor("rain",q));assert.ok(weatherParticleDepth(q,14)<=weatherParticleDepth(q,4));}
 assert.equal(weatherParticleDepth("high",14),1);
 const other=weatherFrame({...a,kinds:["hail","sand","clouds","embers","stars","heat"],effects:undefined});
 for(let i=0;i<=10;i++)assert.ok(blendWeatherFrames(weatherFrame(a),other,i/10).length<=6);
 for(const p of BUILTIN_AMBIENCES){assert.ok(parseWeatherRecord(p.weather),p.id);assert.ok(p.weather.kinds.length<=6,p.id);}
 assert.ok(BUILTIN_AMBIENCES.find(p=>p.name==="forestDawn").weather.effects.sunrays.intensity>=70);
 assert.ok(BUILTIN_AMBIENCES.find(p=>p.name==="desertHeat").weather.kinds.includes("heat"));
 assert.ok(weatherPresetDraft("severeStorm",emptyWeather()).kinds.includes("lightning"));
});

import {LIGHT_PRESETS,LIGHT_VISUAL_PRESETS,applyLightPreset} from "../src/features/environment/lightModel.ts";
import {lightFalloff,coneFalloff} from "../src/features/environment/lightVisualModel.ts";
test("light falloff is gradual, bounded and never exceeds the physical radius",()=>{
 for(const [bright,outer] of [[4,8],[0,8],[8,8],[.5,2]]){
  let previous=1;
  for(let i=0;i<=100;i++){const v=lightFalloff(outer*i/100,bright,outer);assert.ok(v>=0&&v<=previous+1e-8);previous=v;}
  assert.equal(lightFalloff(outer,bright,outer),0);assert.equal(lightFalloff(outer+1,bright,outer),0);
 }
 assert.equal(lightFalloff(0,4,8),1);assert.ok(lightFalloff(6,4,8)<lightFalloff(4,4,8));
 assert.equal(coneFalloff(.6,.7),0);assert.ok(coneFalloff(.76,.7)>0);assert.equal(coneFalloff(1,.7),1);
 assert.equal(coneFalloff(0,-2),1);
});
test("visual light presets are valid and preserve mechanical rule ranges and carrier identity",()=>{
 const source={...newLight("x","Lamp",{kind:"token",itemId:"token"}),decorative:true,zoneId:"zone"};
 assert.equal(Object.keys(LIGHT_PRESETS).length,16);assert.equal(Object.keys(LIGHT_VISUAL_PRESETS).length,16);
 for(const id of Object.keys(LIGHT_PRESETS)){
  const next=applyLightPreset(source,id);assert.deepEqual(parseLight(next),next,id);
  assert.deepEqual(next.anchor,source.anchor);assert.equal(next.zoneId,"zone");assert.equal(next.decorative,undefined);
 }
 assert.equal(applyRuleLightPreset(source,"PF2E","ruleTorch").bright,20);
 assert.equal(applyRuleLightPreset(source,"PF2E","ruleTorch").outer,40);
 assert.equal(applyRuleLightPreset(source,"PF2E","ruleTorch").decorative,undefined);
 const resolved=resolveLights({v:1,lights:[newLight("a","A",{kind:"fixed",x:0,y:0})]},[],{dpi:100,rawScale:"5 ft"},[]).sources;
 assert.equal(artificialLightAt(resolved,{x:400,y:0}),"bright");assert.equal(artificialLightAt(resolved,{x:800,y:0}),"dim");assert.equal(artificialLightAt(resolved,{x:801,y:0}),"dark");
 assert.match(lightShader(resolved).functions,/lightFalloff\(d,bright,outer,lv0\.y\)/);
 assert.match(lightShader(resolved).apply,/max\(delta,vec3\(0\.0\)\)/);
 const protectedCode=protectedLightingShader(emptyZones(),resolved);assert.match(protectedCode,/lightFalloff/);assert.doesNotMatch(protectedCode,/scene\.eval|uniform shader|dayGlow/);
});

import {createSnapshotMemo} from "../src/features/environment/environmentRenderQueue.ts";
import {createWeatherMaskPlan,localWeatherMask as uncachedLocalMask} from "../src/features/environment/zoneMasks.ts";
import {weatherNeedsTransition} from "../src/features/environment/weatherRenderFrame.ts";
import {createFxRenderProjection} from "../src/features/environment/environmentFxRenderProjection.ts";
test("snapshot memo reuses exact inputs, invalidates on geometry or scene changes and retains one entry",()=>{
 const memo=createSnapshotMemo(),items=[],grid={dpi:100};let calls=0;
 const build=()=>++calls;
 assert.equal(memo.get(["scene1",items,grid],build),1);
 assert.equal(memo.get(["scene1",items,grid],build),1);
 assert.equal(memo.get(["scene1",[],grid],build),2);
 assert.equal(memo.get(["scene1",items,grid],build),3);
 assert.equal(memo.get(["scene2",items,grid],build),4);
 memo.clear();assert.equal(memo.get(["scene2",items,grid],build),5);
});
test("shared weather mask plan preserves global and local masking",()=>{
 let zones=createZone(emptyZones(),"a","A",{k:"rect",x:0,y:0,w:40,h:60});
 zones=createZone(zones,"b","B",{k:"circle",x:20,y:20,r:10});
 zones.zones[0].weather="rain";zones.zones[1].weather="fog";
 const plan=createWeatherMaskPlan(zones);
 assert.equal(plan.global,weatherMask(zones));
 assert.equal(plan.local([0]),weatherMask(zones,"rain"));
 assert.equal(plan.local([1]),weatherMask(zones,"fog"));
 assert.equal(plan.local([0,1]),uncachedLocalMask(zones,[0,1]));
 assert.match(plan.local([]),/return clamp\(0\.0, 0\.0, 1\.0\)/);
 assert.equal(createWeatherMaskPlan(emptyZones()).global,weatherMask(emptyZones()));
});
test("weather transitions run only when the visual envelope changes",()=>{
 const rain=weatherFrame({v:1,kinds:["rain"],intensity:60});
 const color=weatherFrame({v:1,kinds:["rain"],intensity:60,effects:{rain:{color:"#abcdee",direction:110,scale:130,opacity:50}}});
 assert.equal(weatherNeedsTransition(rain,color),false);
 assert.equal(weatherNeedsTransition(rain,weatherFrame({v:1,kinds:["rain"],intensity:65})),true);
 assert.equal(weatherNeedsTransition(rain,[]),true);
 assert.equal(weatherNeedsTransition(rain,weatherFrame({v:1,kinds:["snow"],intensity:60})),true);
 assert.equal(weatherNeedsTransition(rain,[{...rain[0],opacity:.5}]),true);
});
import {FX_EVENT_KEY} from "../src/features/environment/environmentFxModel.ts";
test("FX render projection reuses geometry across event ticks but responds to weather and context expiry",()=>{
 const zones=createZone(emptyZones(),"pool","Pool",{k:"rect",x:0,y:0,w:100,h:100});
 zones.zones[0].weather="inherit";
 zones.zones[0].fx={...defaultZoneFx(),fluid:"water",weatherResponse:100};
 const config={v:1,owner:"gm",revision:"r",slots:{combat:"builtin-forestRain"}};
 const visual=chooseContext(config,{combat:true,boss:false,introUntil:0,victoryUntil:0,combatEndUntil:0,tavern:false},BUILTIN_AMBIENCES,1000).visual;
 const event={v:1,id:"e",start:1000,kind:"mist",duration:20,intensity:50};
 const meta={[AZ]:zones,[AW]:emptyWeather(),[FX_EVENT_KEY]:event,[CONTEXT_CONFIG_KEY]:config,[CONTEXT_ACTIVE_KEY]:{v:1,owner:"gm",revision:"r",slot:"combat",expiresAt:30000,...visual}};
 const projection=createFxRenderProjection(),a=projection.read(meta,1000),b=projection.read(meta,1500);
 assert.equal(a.zones,b.zones);assert.equal(a.event,b.event);assert.equal(a.key,b.key);assert.equal(a.follows,true);
 const expired=projection.read(meta,30000);assert.notEqual(expired.zones,a.zones);assert.notEqual(expired.key,a.key);
 const renewed=projection.read({...meta,[CONTEXT_ACTIVE_KEY]:{...meta[CONTEXT_ACTIVE_KEY],expiresAt:40000}},31000);
 assert.notEqual(renewed.key,expired.key);
 const moved={...zones,zones:zones.zones.map(z=>({...z,shape:{...z.shape,x:10}}))};
 assert.notEqual(projection.read({...meta,[AZ]:moved},1000).key,a.key);
 projection.clear();assert.notEqual(projection.read(meta,1000).zones,a.zones);
});

 test("event fade eases in and out without percent quantization",()=>{
 const step={v:1,id:"fade",kind:"mist",start:10000,duration:8,intensity:80,fadeMs:2000};
 assert.ok(eventTime(step,10500).alpha<.2);
 assert.ok(eventTime(step,11500).alpha>.6);
 assert.equal(eventTime(step,12000).alpha,.8);
 assert.equal(eventTime(step,17500).alpha,eventTime(step,10500).alpha);
 assert.equal(nextFxEventDelay(step,10500),80);
 });

import {inspectVisionProviders,hasSmokeConfiguration,providerItemFingerprint} from "../src/features/environment/visionProviderModel.ts";
import {planNativeObserver} from "../src/features/environment/nativeVisionEngineModel.ts";
test("provider inspection differentiates Smoke metadata, local objects, other lights and Spectre",()=>{
 const smoke="com.battle-system.smoke/",spectre="com.battle-system.spectre/";
 const item=(id,type,metadata,layer="DRAWING")=>({id,type,metadata,layer});
 const meta={[smoke+"persistence"]:false},wall=item("w","WALL",{[smoke+"isVisionWall"]:true}),effect=item("e","EFFECT",{[smoke+"isTrailingFogger"]:true},"POST_PROCESS"),foreign=item("f","LIGHT",{}),ghost=item("g","IMAGE",{[spectre+"ghost"]:true});
 assert.equal(inspectVisionProviders(meta,[],null).status,"unknown");
 assert.equal(inspectVisionProviders(meta,[],[]).status,"smokeConfigured");
 const rendered=inspectVisionProviders({},[wall,ghost],[wall,effect,foreign]);assert.equal(rendered.status,"smokeRendered");assert.equal(rendered.smokeWalls,1);assert.equal(rendered.smokeEffects,1);assert.equal(rendered.otherLights,1);assert.equal(rendered.spectreItems,1);
 assert.equal(inspectVisionProviders({},[ghost],[]).status,"noEvidence");assert.equal(hasSmokeConfiguration({},[ghost]),false);assert.equal(hasSmokeConfiguration(meta,[]),true);
 assert.notEqual(providerItemFingerprint([effect]),providerItemFingerprint([]));
});
test("native source plans are viewer scoped and conservative in uncertain lighting",()=>{
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:50,y:60},rotation:350,profile:{v:1,sense:"darkvision",range:60,unit:"feet",blinded:false,field:{angle:90,offset:20,limit:{value:20,unit:"grid"}}},conditions:[]};
 const input={observer,viewerId:"p1",system:"DND5E",grid:{dpi:100,rawScale:"5 ft"},ambient:"bright",mixedLight:false};
 const day=planNativeObserver(input);assert.equal(day.ok,true);assert.equal(day.source.radius,2000);assert.equal(day.source.angle,90);assert.equal(day.source.rotation,10);assert.equal(day.source.render,"color");
 assert.deepEqual(planNativeObserver({...input,viewerId:"p2"}),{ok:false,reason:"unassigned"});
 assert.deepEqual(planNativeObserver({...input,observer:{...observer,hidden:true}}),{ok:false,reason:"hidden"});
 assert.deepEqual(planNativeObserver({...input,mixedLight:true}),{ok:false,reason:"mixedLight"});
 assert.deepEqual(planNativeObserver({...input,ambient:null}),{ok:false,reason:"unknownLight"});
 assert.deepEqual(planNativeObserver({...input,observer:{...observer,profile:{...observer.profile,blinded:true}}}),{ok:false,reason:"blind"});
 assert.deepEqual(planNativeObserver({...input,observer:{...observer,profile:{...observer.profile,field:undefined}}}),{ok:false,reason:"range"});
 const night=planNativeObserver({...input,ambient:"dark"});assert.equal(night.ok,true);assert.equal(night.source.radius,1200);assert.equal(night.source.render,"grey");
 assert.deepEqual(planNativeObserver({...input,ambient:"dark",observer:{...observer,profile:{...observer.profile,sense:"normal"}}}),{ok:false,reason:"dark"});
});

import {ARCHITECTURE_KEY,emptyArchitecture,parseArchitecture,appendWallPoint,newWallPath,addWallPath,patchWallPath,architectureSegments,architectureGuideOwned,ARCHITECTURE_GUIDE} from "../src/features/environment/architectureModel.ts";
test("architecture paths are validated and converted to independent obstacle segments",()=>{
 const a={x:0,y:0},b={x:100,y:0},c={x:100,y:100};
 assert.equal(appendWallPoint([a],a),null);
 assert.deepEqual(appendWallPoint([a],{x:12.34,y:4.56}),[a,{x:12.3,y:4.6}]);
 const wall=newWallPath("w","Wall","wall",[a,b,c],true);
 assert.ok(wall);const state=addWallPath(emptyArchitecture(),wall);
 assert.deepEqual(parseArchitecture(state),state);assert.equal(architectureSegments(state).length,3);
 assert.equal(architectureSegments(patchWallPath(state,"w",{enabled:false})).length,0);
 assert.equal(addWallPath(state,wall),null);
 assert.equal(newWallPath("x","Door","door",[a,b,c]),null);
 const door=newWallPath("d","Door","door",[a,b]),window=newWallPath("f","Window","window",[b,c]);
 const next=addWallPath(addWallPath(state,door),window);
 assert.equal(architectureSegments(next).find(x=>x.pathId==="f").blocksSight,false);
 assert.equal(architectureSegments(patchWallPath(next,"d",{open:true})).some(x=>x.pathId==="d"),false);
 assert.equal(patchWallPath(next,"d",{open:true,locked:true}),null);
 assert.equal(parseArchitecture({v:1,paths:[{...wall,points:[a,a]}]}),null);
 assert.equal(architectureGuideOwned({type:"CURVE",metadata:{[ARCHITECTURE_GUIDE]:true}}),true);
 assert.equal(architectureGuideOwned({type:"PATH",metadata:{[ARCHITECTURE_GUIDE]:true}}),true);
 assert.equal(architectureGuideOwned({type:"PATH",metadata:{}}),false);
 assert.equal(architectureGuideOwned({type:"WALL",metadata:{[ARCHITECTURE_GUIDE]:true}}),false);
 assert.doesNotThrow(()=>validateEnvironmentScene({[ARCHITECTURE_KEY]:state},[]));
 assert.throws(()=>validateEnvironmentScene({[ARCHITECTURE_KEY]:{v:1,paths:[{}]}},[]),/invalid/);
});

import {visionLightingPolicy} from "../src/features/environment/visionLightingPolicy.ts";
import {normalizeModuleStates,canOpenAppRoute} from "../src/core/modules/moduleState.ts";
test("vision is a separately switchable module, retaining prior environment preference on migration",()=>{
 const states=normalizeModuleStates({environment:false});assert.equal(states["vision-lighting"],false);
 const on=normalizeModuleStates({environment:false,"vision-lighting":true});assert.equal(canOpenAppRoute("vision",on),true);assert.equal(canOpenAppRoute("environment",on),false);
 const off=normalizeModuleStates({environment:true,"vision-lighting":false});assert.equal(canOpenAppRoute("vision",off),false);assert.equal(canOpenAppRoute("environment",off),true);
 assert.deepEqual(visionLightingPolicy(false,true,"medium",false),{environment:false,vision:true,requested:true});
 assert.deepEqual(visionLightingPolicy(true,false,"medium",false),{environment:true,vision:false,requested:true});
 assert.deepEqual(visionLightingPolicy(true,true,"off",false),{environment:false,vision:false,requested:false});
 assert.deepEqual(visionLightingPolicy(true,true,"high",true),{environment:false,vision:false,requested:false});
});

import {nativeArchitectureGate,planNativeWalls,reconcileNativeWalls,NATIVE_WALL_OWNER} from "../src/features/environment/nativeArchitectureModel.ts";
test("native architecture projects opaque walls and collision-only transparent windows",()=>{
 const a={x:10,y:20},b={x:110,y:20},c={x:110,y:120};
 const wall=newWallPath("w","Wall","wall",[a,b,c],true),door=newWallPath("d","Door","door",[a,b]),window=newWallPath("f","Window","window",[b,c]);
 const scene={v:1,paths:[{...wall,oneSided:true,collision:false},door,window]};
 assert.deepEqual(planNativeWalls(scene),[]);
 const native={...scene,native:true};assert.deepEqual(parseArchitecture(native),native);
 const plans=planNativeWalls(native);assert.equal(plans.length,3);assert.equal(plans[2].visible,false);assert.equal(plans[2].blocking,true);assert.deepEqual(plans[0].points,[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:0}]);assert.equal(plans[0].doubleSided,false);assert.equal(plans[0].blocking,false);
 assert.equal(planNativeWalls(patchWallPath(native,"d",{open:true})).length,2);
 assert.equal(planNativeWalls(patchWallPath(native,"w",{enabled:false})).length,2);
 const item={id:"local",type:"WALL",layer:"FOG",metadata:{[NATIVE_WALL_OWNER]:plans[0].signature},position:a,points:plans[0].points,doubleSided:false,blocking:false,visible:true,rotation:0,scale:{x:1,y:1},zIndex:0};
 const foreign={...item,id:"foreign",metadata:{}};
 assert.deepEqual(reconcileNativeWalls([item,foreign],plans),{add:[plans[1],plans[2]],remove:[]});
 assert.deepEqual(reconcileNativeWalls([item,foreign],[]),{add:[],remove:["local"]});
 const gate={enabled:true,external:false,meta:{},shared:[],local:[item]};
 assert.equal(nativeArchitectureGate(gate),"active");
 assert.equal(nativeArchitectureGate({...gate,enabled:false}),"off");
 assert.equal(nativeArchitectureGate({...gate,external:true}),"external");
 assert.equal(nativeArchitectureGate({...gate,local:null}),"unknown");
 assert.equal(nativeArchitectureGate({...gate,local:[foreign]}),"foreign");
 assert.equal(nativeArchitectureGate({...gate,meta:{"com.battle-system.smoke/config":true}}),"active");
 assert.equal(nativeArchitectureGate({...gate,local:[{id:"s",type:"EFFECT",layer:"POST_PROCESS",metadata:{"com.battle-system.smoke/isTrailingFogger":true}}]}),"smoke");
 assert.doesNotThrow(()=>validateEnvironmentScene({[ARCHITECTURE_KEY]:native},[]));
});

import {closestVertex,closestSegment,moveObstacleVertex,replaceObstacle,reverseObstacle,toggleObstacleDoor,cutObstacleDoor,curvedWallPoints} from "../src/features/environment/architectureEditModel.ts";
test("interactive architecture edits preserve geometry, lock state and optimistic checks",()=>{
 const a={x:0,y:0},b={x:100,y:0},c={x:100,y:100};
 const wall=newWallPath("w","Wall","wall",[a,b,c]),state={v:1,native:true,paths:[wall]};
 assert.equal(closestVertex(state,{x:2,y:1},5).index,0);assert.equal(closestVertex(state,{x:30,y:30},5),null);
 assert.equal(closestSegment(state,{x:50,y:3},5,"wall").t,.5);
 assert.equal(moveObstacleVertex(wall,0,b),null);
 const moved=moveObstacleVertex(wall,0,{x:10,y:10});assert.deepEqual(moved.points[0],{x:10,y:10});
 assert.equal(replaceObstacle(state,moved,[wall]),null);assert.deepEqual(reverseObstacle(wall).points,[c,b,a]);
 const cut=cutObstacleDoor(state,wall,0,.25,.75,"d","tail","Door");assert.equal(cut.paths.length,3);assert.equal(cut.native,true);
 assert.deepEqual(cut.paths.map(p=>p.points),[[a,{x:25,y:0}],[{x:25,y:0},{x:75,y:0}],[{x:75,y:0},b,c]]);
 assert.equal(planNativeWalls(cut).length,3);const door=cut.paths[1];const opened=toggleObstacleDoor(cut,door);assert.equal(planNativeWalls(opened).length,2);
 assert.equal(toggleObstacleDoor(cut,{...door,locked:true}),null);
 assert.equal(toggleObstacleDoor(patchWallPath(cut,"d",{locked:true}),{...door,locked:true}),null);
 assert.equal(cutObstacleDoor(state,wall,0,0,.75,"d","tail","Door"),null);
 const closed={...wall,closed:true},closedState={v:1,paths:[closed]};
 const split=cutObstacleDoor(closedState,closed,2,.25,.75,"d","tail","Door");assert.equal(split.paths.length,2);assert.equal(split.paths[0].closed,false);assert.deepEqual(split.paths[0].points.slice(1,-1),[a,b,c]);
 const curve=curvedWallPoints([a,{x:50,y:100},b]);assert.deepEqual(curve[0],a);assert.deepEqual(curve.at(-1),b);assert.ok(curve.some(p=>p.y>40));assert.ok(curve.length<=33);assert.ok(newWallPath("curve","Curve","wall",curve));
});

import {validVisionElevation,elevationOf,parseEditElevation,wallsAtElevation} from "../src/features/environment/architectureElevationModel.ts";
test("native elevation is bounded and backward compatible; editing and door cuts preserve floor",()=>{
 const a={x:0,y:0},b={x:100,y:0};
 const floor0=newWallPath("base","Ground","wall",[a,b]);
 const floor2=newWallPath("high","Upper","wall",[a,b],false,2);
 assert.equal(elevationOf(floor0),0);assert.equal(elevationOf(floor2),2);
 assert.equal(newWallPath("bad","Bad","wall",[a,b],false,-1),null);
 assert.equal(validVisionElevation(21),false);assert.equal(validVisionElevation(1.5),false);
 assert.equal(parseEditElevation(null),0);assert.equal(parseEditElevation("2"),2);assert.equal(parseEditElevation("-1"),0);
 const scene={v:1,native:true,paths:[floor0,floor2]};
 assert.deepEqual(parseArchitecture(scene),scene);
 const plans=planNativeWalls(scene);assert.deepEqual(plans.map(p=>p.zIndex),[0,2]);
 const cut=cutObstacleDoor(scene,floor2,0,.2,.8,"d","tail","Door");
 assert.deepEqual(cut.paths.map(elevationOf),[0,2,2,2]);
 assert.equal(elevationOf(moveObstacleVertex(floor2,0,{x:0,y:10})),2);
 assert.equal(elevationOf(reverseObstacle(floor2)),2);
 assert.equal(patchWallPath(scene,"high",{elevation:22}),null);
 assert.equal(elevationOf(patchWallPath(scene,"high",{elevation:0}).paths[1]),0);
 const baseWall={a,b,oneSided:false,elevation:0},highWall={a,b,oneSided:false,elevation:2},unknown={a,b,oneSided:false};
 assert.deepEqual(wallsAtElevation([baseWall,highWall,unknown],0),[baseWall,highWall,unknown]);
 assert.deepEqual(wallsAtElevation([baseWall,highWall,unknown],2),[highWall,unknown]);
 assert.deepEqual(wallsAtElevation([baseWall,highWall,unknown],3),[unknown]);
 assert.equal(wallsAtElevation(null,2),null);
 const profile={v:1,sense:"normal",range:60,unit:"feet",blinded:false,elevation:2,field:{angle:360,offset:0,limit:{value:6,unit:"grid"}}};
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:a,rotation:0,profile,conditions:[]};
 const source=planNativeObserver({observer,viewerId:"p1",system:"PF2E",grid:{dpi:100,rawScale:"5 ft"},ambient:"bright",mixedLight:false});
 assert.equal(source.ok,true);assert.equal(source.source.zIndex,2);
 assert.equal(parseVision(profile,"PF2E").elevation,2);assert.equal(parseVision({...profile,elevation:-1},"PF2E"),null);
 assert.doesNotThrow(()=>validateEnvironmentScene({[ARCHITECTURE_KEY]:scene},[]));
});

import {parseDoorRequest,nearbyRequestDoors} from "../src/features/environment/architectureRequestModel.ts";
test("window cutouts preserve geometry, elevation and transparent collision",()=>{
 const a={x:0,y:0},b={x:100,y:0},wall=newWallPath("w","Wall","wall",[a,b],false,2),state={v:1,native:true,paths:[wall]};
 const cut=cutObstacleDoor(state,wall,0,.2,.8,"f","tail","Window","window");
 assert.equal(cut.paths[1].kind,"window");assert.equal(cut.paths[1].collision,true);assert.equal(cut.paths[1].elevation,2);
 assert.equal(planNativeWalls(cut).length,3);assert.equal(planNativeWalls(cut).find(p=>p.id==="f").visible,false);
 assert.equal(patchWallPath(cut,"f",{playerRequest:true}),null);
});
test("door requests only identify authorized nearby unlocked doors on the same floor",()=>{
 const now=100000,req={v:1,room:"r",id:"request-1",token:"t",issued:now};
 assert.deepEqual(parseDoorRequest(req,"r",now),req);assert.equal(parseDoorRequest(req,"x",now),null);assert.equal(parseDoorRequest(req,"r",now+30001),null);
 const door={...newWallPath("d","Door","door",[{x:0,y:0},{x:100,y:0}],false,1),playerRequest:true};
 const state={v:1,native:true,paths:[door]};
 assert.deepEqual(parseArchitecture(state),state);assert.deepEqual(nearbyRequestDoors(state,{x:50,y:90},1,100),[door]);
 assert.deepEqual(nearbyRequestDoors(state,{x:50,y:101},1,100),[]);assert.deepEqual(nearbyRequestDoors(state,{x:50,y:0},0,100),[]);
 assert.deepEqual(nearbyRequestDoors(patchWallPath(state,"d",{locked:true}),{x:50,y:0},1,100),[]);
 assert.deepEqual(nearbyRequestDoors(patchWallPath(state,"d",{playerRequest:undefined}),{x:50,y:0},1,100),[]);
 assert.deepEqual(nearbyRequestDoors({...state,native:undefined},{x:50,y:0},1,100),[]);
});

import {nativePlayerGate,planPlayerSources,reconcilePlayerLights} from "../src/features/environment/nativePlayerVisionModel.ts";
import {NATIVE_PLAYER_OWNER} from "../src/features/environment/nativePlayerOwnership.ts";
test("experimental player engine requires filled fog, uniform bright scene, verified walls and explicit opt-in",()=>{
 const state={v:1,native:true,playerVision:true,paths:[]};
 assert.deepEqual(parseArchitecture(state),state);assert.equal(parseArchitecture({...state,native:undefined}),null);
 const gate={enabled:true,role:"PLAYER",state,paused:false,filled:true,external:false,meta:{},shared:[],local:[],bright:true,mixed:false};
 assert.equal(nativePlayerGate(gate),"active");
 for(const [patch,reason] of [[{filled:false},"fog"],[{role:"GM"},"gm"],[{bright:false},"ambient"],[{mixed:true},"mixed"],[{paused:true},"off"],[{local:null},"provider"],[{external:true},"provider"],[{local:[{id:"smoke",type:"EFFECT",layer:"POST_PROCESS",metadata:{"com.battle-system.smoke/isTrailingFogger":true}}]},"provider"]])assert.equal(nativePlayerGate({...gate,...patch}),reason);
 const w=newWallPath("wall","Wall","wall",[{x:0,y:0},{x:100,y:0}]);
 assert.equal(nativePlayerGate({...gate,state:{...state,paths:[w]}}),"walls");
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:50,y:60},rotation:350,profile:{v:1,sense:"normal",range:60,unit:"feet",blinded:false,elevation:2,field:{angle:90,offset:20,limit:{value:20,unit:"grid"}}},conditions:[]};
 const grid={dpi:100,rawScale:"5 ft"};
 const plans=planPlayerSources([observer,{...observer,id:"b",assignment:{playerId:"p2"}},{...observer,id:"c",hidden:true},{...observer,id:"d",conditions:[{id:"1",conditionId:"blinded"}]}],"p1","PF2E",grid);
 assert.equal(plans.length,1);const plan=plans[0];assert.equal(plan.radius,2000);assert.equal(plan.angle,90);assert.equal(plan.rotation,10);assert.equal(plan.zIndex,2);
 const light={id:"own",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_PLAYER_OWNER]:plan.signature},attachedTo:"a",visible:true,lightType:"PRIMARY",zIndex:2,attenuationRadius:2000,sourceRadius:0,falloff:plan.falloff,innerAngle:plan.innerAngle,outerAngle:90,disableAutoZIndex:true,disableAttachmentBehavior:["SCALE","COPY"]};
 const foreign={...light,id:"foreign",metadata:{}};
 assert.deepEqual(reconcilePlayerLights([light,foreign],plans),{add:[],remove:[]});
 assert.deepEqual(reconcilePlayerLights([light,foreign],[]),{add:[],remove:["own"]});
 assert.equal(nativeArchitectureGate({...gate,local:[light]}),"active");
 assert.equal(nativePlayerGate({...gate,local:[foreign]}),"provider");
});

test("vision sharing is explicit, group scoped, and never includes hidden or unassigned observers",()=>{
 const base={visible:true,configured:true,position:{x:10,y:20},rotation:0,profile:{v:1,sense:"normal",range:60,unit:"feet",blinded:false,field:{angle:360,offset:0,limit:{value:6,unit:"grid"}}},conditions:[]};
 const make=(id,playerId,shareGroup)=>({...base,id,assignment:{playerId},profile:{...base.profile,shareGroup}});
 const obs=[make("a","p1",1),make("b","p2",1),make("c","p3",2),make("d","p4",undefined),{...make("hidden","p2",1),hidden:true},make("npc",undefined,1)];
 const grid={dpi:100,rawScale:"5 ft"},ids=(viewer,mode)=>planPlayerSources(obs,viewer,"PF2E",grid,mode).map(p=>p.tokenId);
 assert.deepEqual(ids("p1","individual"),["a"]);assert.deepEqual(ids("p1","group"),["a","b"]);assert.deepEqual(ids("p1","party"),["a","b","c"]);
 assert.deepEqual(ids("p4","party"),["d"]);assert.deepEqual(ids("stranger","party"),[]);
 assert.equal(parseVision({...base.profile,shareGroup:9},"PF2E"),null);
 assert.equal(parseVision({...base.profile,shareGroup:2},"PF2E").shareGroup,2);
 assert.deepEqual(parseArchitecture({v:1,paths:[],sharing:"group"}),{v:1,paths:[],sharing:"group"});
 assert.equal(parseArchitecture({v:1,paths:[],sharing:"all"}),null);
});

import {reconcileNativeGrey,NATIVE_GREY_SHADER} from "../src/features/environment/nativePlayerVisionModel.ts";
import {NATIVE_GREY_OWNER} from "../src/features/environment/nativePlayerOwnership.ts";
test("uniform dim and dark light plans preserve rules and darkvision distance",()=>{
 const base={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:10,y:20},rotation:0,profile:{v:1,sense:"normal",range:30,unit:"feet",blinded:false,field:{angle:360,offset:0,limit:{value:12,unit:"grid"}}},conditions:[]};
 const grid={dpi:100,rawScale:"5 ft"};
 const make=(sense)=>({...base,profile:{...base.profile,sense}});
 const plan=(sense,system,ambient,magic=false)=>planPlayerSources([make(sense)],"p1",system,grid,"individual",ambient,magic);
 assert.equal(plan("normal","PF2E","dim")[0].render,"color");
 assert.equal(plan("lowLight","PF2E","dim")[0].render,"color");
 assert.deepEqual(plan("normal","PF2E","dark"),[]);
 assert.deepEqual(plan("lowLight","PF2E","dark"),[]);
 assert.equal(plan("darkvision","PF2E","dark")[0].radius,1200);
 assert.equal(plan("darkvision","DND5E","dark")[0].radius,600);
 assert.equal(plan("darkvision","DND5E","dim")[0].radius,1200);
 assert.deepEqual(plan("darkvision","PF2E","dark",true),[]);
 assert.deepEqual(plan("darkvision","DND5E","dark",true),[]);
 const dark=plan("greaterDarkvision","PF2E","dark",true);assert.equal(dark[0].render,"grey");
 assert.deepEqual(reconcileNativeGrey([],dark),{add:true,remove:[]});
 const effect={id:"g",type:"EFFECT",metadata:{[NATIVE_GREY_OWNER]:true},layer:"POST_PROCESS",visible:true,effectType:"VIEWPORT",blendMode:"SATURATION",sksl:NATIVE_GREY_SHADER};
 assert.deepEqual(reconcileNativeGrey([effect],dark),{add:false,remove:[]});
 assert.deepEqual(reconcileNativeGrey([effect],plan("normal","PF2E","dim")),{add:false,remove:["g"]});
 assert.deepEqual(reconcileNativeGrey([{...effect,metadata:{}}],[]),{add:false,remove:[]});
 assert.equal(NATIVE_GREY_SHADER.includes("scene.eval"),false);
 assert.deepEqual(parseArchitecture({v:1,paths:[],magicalDarkness:true}),{v:1,paths:[],magicalDarkness:true});
 assert.equal(parseArchitecture({v:1,paths:[],magicalDarkness:false}),null);
 const gate={enabled:true,role:"PLAYER",state:{v:1,native:true,playerVision:true,paths:[]},paused:false,filled:true,external:false,meta:{},shared:[],local:[],mixed:false};
 assert.equal(nativePlayerGate({...gate,ambient:"dim"}),"active");
 assert.equal(nativePlayerGate({...gate,ambient:"dark"}),"active");
 assert.equal(nativePlayerGate({...gate,ambient:null}),"ambient");
});

import {planNativeEmitters,reconcileNativeEmitters,carriedLightRadius} from "../src/features/environment/nativeEmitterModel.ts";
import {NATIVE_EMITTER_OWNER} from "../src/features/environment/nativePlayerOwnership.ts";
test("native emitters use bounded compatible light geometry and carried light grants only bounded dark vision",()=>{
 const grid={dpi:100,rawScale:"5 ft"};
 const base={id:"torch",name:"Torch",enabled:true,anchor:{kind:"token",itemId:"a"},unit:"grid",bright:2,outer:4,shape:"circle",direction:0,coneAngle:90,color:"#ffaa66",intensity:80,animation:"steady",walls:true};
 const carrier={id:"a",position:{x:10,y:20},rotation:0,visible:true,elevation:2};
 const state={v:1,lights:[base,{...base,id:"fixed",anchor:{kind:"fixed",x:20,y:30}},{...base,id:"decor",decorative:true},{...base,id:"noWalls",walls:false},{...base,id:"zone",zoneId:"z"},{...base,id:"shape",anchor:{kind:"shape",itemId:"a"}}]};
 const emitters=planNativeEmitters(state,[carrier],grid);assert.equal(emitters.length,4);
 assert.equal(emitters[0].radius,400);assert.equal(emitters[0].bright,200);assert.equal(emitters[0].zIndex,2);assert.equal(emitters[1].zIndex,0);
 assert.equal(carriedLightRadius(emitters,"a",2),400);assert.equal(carriedLightRadius(emitters,"a",0),0);
 assert.equal(planNativeEmitters(state,[{...carrier,visible:false}],grid).length,1);
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:carrier.position,rotation:0,profile:{v:1,sense:"normal",range:60,unit:"feet",blinded:false,elevation:2,field:{angle:360,offset:0,limit:{value:3,unit:"grid"}}},conditions:[]};
 const plans=planPlayerSources([observer],"p1","PF2E",grid,"individual","dark",false,emitters);
 assert.equal(plans.length,1);assert.equal(plans[0].radius,300);assert.equal(plans[0].lightType,"AUXILIARY");assert.equal(plans[0].render,"color");
 assert.deepEqual(planPlayerSources([observer],"p1","PF2E",grid,"individual","dark",true,emitters),[]);
 assert.deepEqual(planPlayerSources([{...observer,id:"b"}],"p1","PF2E",grid,"individual","dark",false,emitters),[]);
 assert.deepEqual(planPlayerSources([{...observer,hidden:true}],"p1","PF2E",grid,"individual","dark",false,emitters),[]);
 const p=emitters[0],local={id:"local",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_EMITTER_OWNER]:p.signature},attachedTo:"a",visible:true,lightType:"SECONDARY",attenuationRadius:400,sourceRadius:0,falloff:p.falloff,innerAngle:p.innerAngle,outerAngle:360,zIndex:2,disableAutoZIndex:true,disableAttachmentBehavior:["SCALE","COPY"]};
 assert.deepEqual(reconcileNativeEmitters([local],emitters),{add:emitters.slice(1),remove:[]});
 assert.deepEqual(reconcileNativeEmitters([local,{...local,id:"foreign",metadata:{}}],[]),{add:[],remove:["local"]});
 assert.equal(nativeArchitectureGate({enabled:true,external:false,meta:{},shared:[],local:[local]}),"active");
 assert.deepEqual(parseArchitecture({v:1,paths:[],nativeLighting:true}),{v:1,paths:[],nativeLighting:true});
});

import {planFixedLitPatches} from "../src/features/environment/nativeLitPatchPlanner.ts";
test("fixed light patches stay within both radii, respect walls, field and elevation",()=>{
 const scene={v:1,native:true,playerVision:true,nativeLighting:true,paths:[]};
 const observer={tokenId:"a",position:{x:0,y:0},rotation:90,radius:500,angle:90,zIndex:0,lightType:"PRIMARY",render:"color",signature:"a"};
 const lamp={id:"fire",position:{x:600,y:0},rotation:0,angle:360,radius:250,bright:100,zIndex:0,signature:"fire"};
 const patches=planFixedLitPatches([observer],[lamp],scene);assert.equal(patches.length,1);
 const patch=patches[0];assert.equal(patch.fixed,true);assert.equal(patch.lightType,"AUXILIARY");assert.equal(patch.render,"color");
 assert.ok(Math.hypot(patch.position.x,patch.position.y)+patch.radius<=500);
 assert.ok(Math.hypot(patch.position.x-600,patch.position.y)+patch.radius<=250);
 const wall=newWallPath("w","Wall","wall",[{x:300,y:-100},{x:300,y:100}]);
 assert.deepEqual(planFixedLitPatches([observer],[lamp],{...scene,paths:[wall]}),[]);
 const nearLampWall=newWallPath("n","Wall","wall",[{x:550,y:-100},{x:550,y:100}]);
 assert.deepEqual(planFixedLitPatches([observer],[lamp],{...scene,paths:[nearLampWall]}),[]);
 assert.deepEqual(planFixedLitPatches([{...observer,rotation:270}],[lamp],scene),[]);
 assert.deepEqual(planFixedLitPatches([observer],[{...lamp,zIndex:1}],scene),[]);
 assert.deepEqual(planFixedLitPatches([observer],[{...lamp,angle:90,rotation:90}],scene),[]);
 assert.deepEqual(planFixedLitPatches([observer],[lamp],{...scene,magicalDarkness:true}),[]);
 assert.deepEqual(planFixedLitPatches([observer],[lamp],{...scene,nativeLighting:undefined}),[]);
 const item={id:"patch",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_PLAYER_OWNER]:patch.signature},position:patch.position,rotation:0,visible:true,lightType:"AUXILIARY",zIndex:0,attenuationRadius:patch.radius,sourceRadius:0,falloff:patch.falloff,innerAngle:patch.innerAngle,outerAngle:360,disableAutoZIndex:true};
 assert.deepEqual(reconcilePlayerLights([item],patches),{add:[],remove:[]});
 assert.deepEqual(reconcilePlayerLights([item],[]),{add:[],remove:["patch"]});
 const moved=planFixedLitPatches([{...observer,position:{x:-500,y:0}}],[lamp],scene);assert.deepEqual(moved,[]);
});

test("mixed light bands and fixed beams are bounded by both cones and radii",()=>{
 const scene={v:1,native:true,playerVision:true,nativeLighting:true,paths:[]};
 const observer={tokenId:"a",position:{x:0,y:0},rotation:90,radius:600,angle:90,zIndex:0,lightType:"PRIMARY",render:"color",signature:"a"};
 const lamp={id:"lantern",position:{x:300,y:0},rotation:270,angle:90,radius:200,bright:100,zIndex:0,signature:"lamp"};
 const patches=planFixedLitPatches([observer],[lamp],scene);
 assert.ok(patches.some(p=>p.band==="bright"));assert.ok(patches.some(p=>p.band==="dim"));
 for(const p of patches){
  const d=Math.hypot(p.position.x-300,p.position.y);
  assert.ok(d+p.radius<=200);assert.ok(Math.hypot(p.position.x,p.position.y)+p.radius<=600);
  if(p.band==="bright")assert.ok(d+p.radius<=100);else assert.ok(d-p.radius>=100);
  // West-facing lamp cone; entire disk must lie inside both half-planes.
  assert.ok((300-p.position.x-Math.abs(p.position.y))/Math.SQRT2>=p.radius-1e-8);
  assert.ok((p.position.x-Math.abs(p.position.y))/Math.SQRT2>=p.radius-1e-8);
 }
 const noCore=planFixedLitPatches([observer],[{...lamp,bright:0}],scene);assert.ok(noCore.length);assert.ok(noCore.every(p=>p.band==="dim"));
 const allCore=planFixedLitPatches([observer],[{...lamp,bright:200}],scene);assert.ok(allCore.length);assert.ok(allCore.every(p=>p.band==="bright"));
 const away=planFixedLitPatches([{...observer,radius:120}],[{...lamp,rotation:90}],scene);assert.deepEqual(away,[]);
 assert.ok(planFixedLitPatches([observer],Array.from({length:12},(_,i)=>({...lamp,id:"lamp"+i})),scene).length<=16);
 const wall=newWallPath("w","Wall","wall",[{x:50,y:-500},{x:50,y:500}]);
 assert.deepEqual(planFixedLitPatches([observer],[lamp],{...scene,paths:[wall]}),[]);
});

import {planNativeAppearance,reconcileNativeAppearance,NATIVE_MIXED_GREY_SHADER} from "../src/features/environment/nativeVisionAppearanceModel.ts";
test("carried beams use bounded patches and mixed saturation never samples scene pixels",()=>{
 const scene={v:1,native:true,playerVision:true,nativeLighting:true,paths:[]};
 const observer={tokenId:"a",position:{x:0,y:0},rotation:90,radius:600,angle:90,zIndex:0,lightType:"PRIMARY",render:"color",signature:"a"};
 const lamp={id:"lantern",tokenId:"a",position:{x:0,y:0},rotation:90,angle:90,radius:200,bright:100,zIndex:0,signature:"lamp"};
 const patches=planFixedLitPatches([observer],[lamp],scene);
 assert.ok(patches.some(p=>p.band==="bright"));assert.ok(patches.some(p=>p.band==="dim"));
 for(const p of patches)assert.ok(Math.hypot(p.position.x,p.position.y)+p.radius<=200);
 assert.deepEqual(planFixedLitPatches([observer],[{...lamp,rotation:270}],scene),[]);
 const grey={...observer,render:"grey"},mixed=planNativeAppearance([grey,...patches]);
 assert.equal(mixed.shader,NATIVE_MIXED_GREY_SHADER);assert.equal(mixed.uniforms[0].value,1);
 assert.equal(mixed.uniforms.length,17);
 assert.equal(NATIVE_MIXED_GREY_SHADER.includes("scene.eval"),false);
 assert.equal(NATIVE_MIXED_GREY_SHADER.includes("uniform shader"),false);
 assert.equal(planNativeAppearance([grey]).shader,NATIVE_GREY_SHADER);
 assert.equal(planNativeAppearance([]),null);
 assert.equal(planNativeAppearance([observer]),null);
 assert.equal(planNativeAppearance(patches).uniforms[0].value,0);
 const effect={id:"grey",type:"EFFECT",metadata:{[NATIVE_GREY_OWNER]:true},layer:"POST_PROCESS",visible:true,effectType:"VIEWPORT",blendMode:"SATURATION",sksl:mixed.shader,uniforms:mixed.uniforms};
 assert.deepEqual(reconcileNativeAppearance([effect],mixed),{add:false,remove:[],update:null});
 assert.deepEqual(reconcileNativeAppearance([{...effect,uniforms:[]}],mixed),{add:false,remove:[],update:"grey"});
 assert.deepEqual(reconcileNativeAppearance([effect],null),{add:false,remove:["grey"],update:null});
 assert.deepEqual(reconcileNativeAppearance([{...effect,metadata:{}}],null),{add:false,remove:[],update:null});
});

import {naturalRulesLight,solarRulesLight} from "../src/features/environment/solarModel.ts";
import {nativeSceneAmbient,nativeSceneMagic,nativeFogAmbient} from "../src/features/environment/nativeAmbientModel.ts";
test("automatic native vision follows published solar rules, not artistic brightness or the real clock",()=>{
 const base={...emptySolar(),mode:"auto",owner:"gm"};
 const day={absoluteDay:1,hour:12,minute:0,biomeId:"plains",seasonId:"summer",weatherState:"clear",moonIllumination:0};
 const grade=deriveSolar(base,day);
 assert.equal(grade.rulesLight,"bright");
 assert.equal(deriveSolar(base,{...day,weatherState:"storm"}).rulesLight,"dim");
 assert.equal(deriveSolar({...base,weather:false},{...day,weatherState:"storm"}).rulesLight,"bright");
 const night={...day,hour:0,moonIllumination:100};
 assert.equal(deriveSolar(base,night).rulesLight,"dim");
 assert.equal(deriveSolar(base,{...night,weatherState:"storm"}).rulesLight,"dark");
 assert.equal(deriveSolar({...base,moons:false},night).rulesLight,"dark");
 assert.equal(deriveSolar(base,{...night,biomeId:"cave"}).rulesLight,"dark");
 assert.equal(naturalRulesLight("dawn",100,1),"dim");
 assert.equal(naturalRulesLight("dusk",0,.5),"dim");
 assert.equal(naturalRulesLight("night",74.9,1),"dark");
 assert.equal(naturalRulesLight("night",75,1),"dim");
 const raw={...base,grade};
 assert.deepEqual(parseSolar(raw),raw);
 assert.equal(parseSolar({...raw,grade:{...grade,rulesLight:"dark"}}).mode,"off");
 assert.equal(solarRulesLight({...raw,grade:{...grade,brightness:0}}),"bright");
 assert.equal(solarRulesLight({...base,grade:undefined}),null);
 assert.equal(solarRulesLight({...base,mode:"off"}),null);
 assert.equal(solarRulesLight({...base,mode:"manual",minute:0}),"dark");
 const solarKey="fr.quentin.tactical-gm-suite/environment/solar",ambientKey="fr.quentin.tactical-gm-suite/environment/rulesAmbient";
 const meta={[solarKey]:raw,[ambientKey]:"auto",[ARCHITECTURE_KEY]:{v:1,paths:[],magicalDarkness:true}};
 assert.equal(nativeSceneAmbient(meta),"bright");
 const darkMeta={...meta,[solarKey]:{...base,grade:deriveSolar(base,{...night,moonIllumination:0})}};
 assert.equal(nativeSceneAmbient(darkMeta),"dark");
 assert.equal(nativeSceneMagic(darkMeta,"dark"),false);
 assert.equal(nativeSceneMagic({...darkMeta,[ambientKey]:"dark"},"dark"),true);
 assert.equal(nativeSceneAmbient({...meta,[ambientKey]:"dim"}),"dim");
 assert.equal(nativeSceneAmbient({[ambientKey]:"auto"}),null);
 assert.equal(rulesAmbientAt("auto",raw,emptyZones(),{x:0,y:0}),"bright");
 assert.equal(rulesAmbientAt("auto",{...base,grade:deriveSolar(base,night)},emptyZones(),{x:0,y:0}),"dim");
});

import {ruleZones,localRuleLight,shapeBoundaryClearance,magicRayClearance,planZoneVision,zoneEmitterLimit} from "../src/features/environment/nativeZoneVisionModel.ts";
test("native zone vision limits disks to painted light bands and magical blockers",()=>{
 const scene={v:1,native:true,playerVision:true,nativeLighting:true,paths:[]};
 const base={id:"z",name:"Room",enabled:true,weather:"inherit",light:"inherit",feather:0,shape:{k:"rect",x:100,y:-100,w:200,h:200}};
 const room={...base,ruleLight:"bright"},zones={v:1,zones:[room]};
 const observer={tokenId:"a",position:{x:0,y:0},rotation:90,radius:500,angle:360,zIndex:0,lightType:"PRIMARY",render:"color",signature:"a"};
 const plans={bright:[observer],dim:[observer],dark:[],magic:[]};
 assert.equal(ruleZones({v:1,zones:[base,room]}).zones.length,1);
 assert.equal(localRuleLight(zones,"dark",{x:200,y:0}),"bright");
 assert.equal(localRuleLight(zones,"dark",{x:0,y:0}),"dark");
 const patches=planZoneVision(plans,zones,"dark",scene);assert.ok(patches.length>0);assert.ok(patches.length<=16);
 for(const p of patches){assert.equal(p.fixed,true);assert.equal(p.lightType,"AUXILIARY");assert.equal(p.band,"bright");assert.ok(p.position.x-p.radius>=100);assert.ok(p.position.x+p.radius<=300);assert.ok(Math.abs(p.position.y)+p.radius<=100);}
 const cave={...base,ruleLight:"dark"};
 const darkPlans=planZoneVision(plans,{v:1,zones:[cave]},"bright",scene);
 assert.ok(darkPlans.length>0);
 for(const p of darkPlans)assert.ok(shapeBoundaryClearance(cave.shape,p.position)>=p.radius);
 const blocker={...base,id:"magic",darkness:"block",shape:{k:"rect",x:40,y:-500,w:20,h:1000}};
 const magicZones={v:1,zones:[room,blocker]};
 assert.equal(magicRayClearance(magicZones,{x:0,y:0},{x:200,y:0}),0);
 assert.deepEqual(planZoneVision(plans,magicZones,"dark",scene),[]);
 assert.equal(zoneEmitterLimit(magicZones,observer,{position:{x:200,y:0}},{x:180,y:0},20),0);
 const greater={...observer,render:"grey"};
 assert.ok(planZoneVision({...plans,magic:[greater]},magicZones,"dark",scene).length>0);
 const erased={...room,operations:[{shape:{k:"circle",x:200,y:0,r:25},erase:true}]};
 for(const p of planZoneVision(plans,{v:1,zones:[erased]},"dark",scene)){assert.ok(Math.hypot(p.position.x-200,p.position.y)-p.radius>=25);}
 const wall=newWallPath("wall","Wall","wall",[{x:50,y:-500},{x:50,y:500}]);
 assert.deepEqual(planZoneVision(plans,zones,"dark",{...scene,paths:[wall]}),[]);
 assert.deepEqual(planZoneVision(plans,zones,"dark",scene,true),[]);
 assert.equal(shapeBoundaryClearance({k:"circle",x:0,y:0,r:20},{x:0,y:0}),20);
 assert.equal(shapeBoundaryClearance({k:"brush",p:[0,0,100,0],r:10},{x:50,y:0}),10);
});

import {validSightLimit,sightDistance,weatherObscurersAt,applySceneObscurement} from "../src/features/environment/perceptionWeatherModel.ts";
test("manual scene perception cap constrains all planned sight and weather is advisory",()=>{
 const scene={v:1,paths:[],native:true,playerVision:true,sightLimit:3,sceneConcealment:true};
 assert.deepEqual(parseArchitecture(scene),scene);
 assert.equal(parseArchitecture({...scene,sightLimit:0}),null);assert.equal(parseArchitecture({...scene,sightLimit:5}),null);
 assert.equal(validSightLimit(3),true);assert.equal(sightDistance(3,100),300);
 const grid={dpi:100,rawScale:"5 ft"};
 const o={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:0,y:0},rotation:0,profile:{v:1,sense:"darkvision",range:60,unit:"feet",blinded:false,field:{angle:360,offset:0,limit:{value:12,unit:"grid"}}},conditions:[]};
 for(const ambient of ["bright","dim","dark"])assert.equal(planPlayerSources([o],"p1","PF2E",grid,"individual",ambient,false,[],3)[0].radius,300);
 assert.deepEqual(planPlayerSources([{...o,conditions:[{id:"b",conditionId:"blinded"}]}],"p1","PF2E",grid,"individual","bright",false,[],3),[]);
 const weather={v:1,kinds:["fog","rain","stars"],intensity:70};
 const z={id:"inside",name:"Inside",enabled:true,shape:{k:"rect",x:100,y:-100,w:200,h:200},light:"inherit",weather:"none",feather:0};
 assert.deepEqual(weatherObscurersAt(weather,{v:1,zones:[z]},{x:0,y:0}),["fog","rain"]);
 assert.deepEqual(weatherObscurersAt(weather,{v:1,zones:[z]},{x:200,y:0}),[]);
 const clear={visibility:"clear",render:"color"};
 assert.deepEqual(applySceneObscurement(clear,"PF2E",true),{...clear,visibility:"concealed"});
 assert.deepEqual(applySceneObscurement(clear,"DND5E",true),{...clear,visibility:"obscured"});
 assert.deepEqual(applySceneObscurement(clear,"PF2E",false),clear);
 assert.deepEqual(applySceneObscurement({visibility:"blocked",render:"uncolored"},"DND5E",true),{visibility:"blocked",render:"uncolored"});
 const input={system:"PF2E",profile:o.profile,observer:o.position,target:{x:200,y:0},grid,solar:emptySolar(),zones:emptyZones(),ambient:"bright",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false,weather,sightLimit:3};
 assert.equal(diagnoseVision(input).result.visibility,"clear");
 assert.deepEqual(diagnoseVision(input).weather,["fog","rain"]);
 assert.equal(diagnoseVision({...input,sceneConcealment:true}).result.visibility,"concealed");
 const far=diagnoseVision({...input,target:{x:301,y:0}});assert.equal(far.sightLimited,true);assert.equal(far.result.visibility,"blocked");
});

import {parseSpecialSenses,assessSpecialSenses,publicSpecialSenses} from "../src/features/environment/specialSenseModel.ts";
test("special senses are bounded, condition-linked and diagnostic only",()=>{
 const scent={kind:"scent",precision:"imprecise",range:30,unit:"feet"};
 const echo={kind:"echolocation",precision:"precise",range:6,unit:"grid",conditionInstanceId:"spell"};
 const tremor={kind:"tremorsense",precision:"imprecise",range:6,unit:"grid"};
 const see={kind:"seeInvisible",precision:"precise",range:6,unit:"grid"};
 const senses=[scent,echo,tremor,see];
 assert.deepEqual(parseSpecialSenses(senses,"PF2E"),senses);
 assert.equal(parseSpecialSenses([scent,scent],"PF2E"),null);
 assert.equal(parseSpecialSenses([scent],"DND5E"),null);
 assert.equal(parseSpecialSenses([{...scent,range:0}],"PF2E"),null);
 const ctx={conditions:[],blinded:false,distance:200,grid:{dpi:100,rawScale:"5 ft"},blocked:false,field:"open",visualLimit:false};
 const statuses=(extra={})=>assessSpecialSenses(senses,{...ctx,...extra}).map(s=>s.status);
 assert.deepEqual(statuses(),["inRange","inactive","inRange","inRange"]);
 assert.deepEqual(statuses({conditions:[{id:"spell",conditionId:"custom"},{id:"d",conditionId:"deafened"}],blinded:true}),["inRange","disabled","inRange","disabled"]);
 assert.deepEqual(statuses({distance:601}),["outOfRange","inactive","outOfRange","outOfRange"]);
 assert.deepEqual(statuses({blocked:true}),["inRange","inactive","inRange","blocked"]);
 assert.deepEqual(statuses({blocked:null}),["inRange","inactive","inRange","unknownPath"]);
 assert.deepEqual(statuses({visualLimit:true}),["inRange","inactive","inRange","outOfRange"]);
 assert.deepEqual(publicSpecialSenses(senses,[]),[scent,tremor,see]);
 assert.deepEqual(publicSpecialSenses([echo],[{id:"spell",conditionId:"custom"}]),[{kind:"echolocation",precision:"precise",range:6,unit:"grid"}]);
 const profile={v:1,sense:"normal",range:60,unit:"feet",blinded:false,field:{angle:360,offset:0,limit:{value:6,unit:"grid"}},specialSenses:senses};
 assert.deepEqual(parseVision(profile,"PF2E"),profile);
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:0,y:0},rotation:0,profile,conditions:[]};
 assert.deepEqual(planPlayerSources([observer],"p1","PF2E",ctx.grid,"individual","dark"),[]);
 const result=diagnoseVision({system:"PF2E",profile,observer:observer.position,target:{x:200,y:0},grid:ctx.grid,solar:emptySolar(),zones:emptyZones(),ambient:"dark",lights:{sources:[],skipped:0},walls:[],magicalDarkness:false});
 assert.equal(result.result.visibility,"blocked");assert.equal(result.specialSenses[0].status,"inRange");
});

import {assessCreatureDetection,readDetection,writeDetection,MAX_DETECTION_RECORDS} from "../src/features/environment/creatureDetectionModel.ts";
test("detection suggestions never confirm stealth and GM rulings are per observer and target",()=>{
 const blocked={visibility:"blocked",render:"uncolored"},clear={visibility:"clear",render:"color"};
 const diagnosis={result:blocked,specialSenses:[]};
 const sense=(kind,precision,status="inRange")=>({kind,precision,status,range:30,unit:"feet"});
 const assess=(patch={},extra={})=>assessCreatureDetection({system:"PF2E",diagnosis:{...diagnosis,...patch},targetVisible:true,...extra});
 assert.equal(assess().potential,"unknown");
 assert.equal(assess({result:clear}).potential,"observed");
 assert.equal(assess({result:clear},{targetVisible:false}).potential,"unknown");
 assert.equal(assess({result:clear},{targetHidden:true}).potential,"unknown");
 assert.equal(assess({specialSenses:[sense("scent","vague")]}).potential,"undetected");
 assert.equal(assess({specialSenses:[sense("hearing","imprecise")]}).potential,"hidden");
 assert.equal(assess({specialSenses:[sense("echolocation","precise")]}).potential,"observed");
 assert.equal(assess({specialSenses:[sense("truesight","precise")]}).potential,"unknown");
 assert.equal(assess({specialSenses:[sense("hearing","imprecise","disabled")]}).potential,"unknown");
 assert.equal(assess({specialSenses:[sense("tremorsense","precise")]},{system:"DND5E"}).potential,"hidden");
 assert.equal(assess({result:clear},{targetConditions:[{id:"s",conditionId:"hidden"}]}).relative,true);
 assert.equal(assess({result:clear}).needsRuling,true);
 let ledger=writeDetection([],"a","x","hidden");ledger=writeDetection(ledger,"b","x","unnoticed");ledger=writeDetection(ledger,"a","y","observed");
 assert.equal(readDetection(ledger,"a","x"),"hidden");assert.equal(readDetection(ledger,"b","x"),"unnoticed");
 assert.equal(readDetection(ledger,"x","a"),undefined);
 ledger=writeDetection(ledger,"a","x","undetected");assert.equal(ledger.length,3);assert.equal(readDetection(ledger,"a","x"),"undetected");
 ledger=writeDetection(ledger,"a","x",undefined);assert.equal(readDetection(ledger,"a","x"),undefined);
 assert.deepEqual(writeDetection(ledger,"a","a","observed"),ledger);
 for(let i=0;i<MAX_DETECTION_RECORDS+1;i++)ledger=writeDetection(ledger,"a","t"+i,"hidden");
 assert.equal(ledger.length,MAX_DETECTION_RECORDS);assert.equal(readDetection(ledger,"a","t0"),undefined);
});

import {parseDetectionDocument,activeDetectionRecords,projectDetection} from "../src/features/environment/creatureDetectionModel.ts";
test("persistent detection documents and GM projections never expose unknown identities or positions",()=>{
 const records=[{observerId:"a",targetId:"b",state:"observed"},{observerId:"a",targetId:"c",state:"hidden"},{observerId:"a",targetId:"d",state:"undetected"},{observerId:"a",targetId:"e",state:"unnoticed"},{observerId:"other",targetId:"b",state:"observed"},{observerId:"a",targetId:"f",state:"observed"}];
 assert.deepEqual(parseDetectionDocument({v:1,records}),{v:1,records});
 assert.deepEqual(parseDetectionDocument(undefined),{v:1,records:[]});
 assert.equal(parseDetectionDocument({v:1,records:[...records,records[0]]}),null);
 assert.equal(parseDetectionDocument({v:1,records:[{...records[0],state:"invalid"}]}),null);
 assert.equal(parseDetectionDocument({v:2,records}),null);
 assert.equal(activeDetectionRecords(records,new Set(["a","b","c"])).length,2);
 const targets=["a","b","c","d","e","f","g"].map((id,i)=>({id,name:"secret-"+id,position:{x:i*100,y:0},visible:id!=="f"}));
 const result=projectDetection(records,"a",targets);
 assert.deepEqual(result,{markers:[{kind:"observed",name:"secret-b",position:{x:100,y:0}},{kind:"hidden",position:{x:200,y:0}}],presence:true});
 assert.equal(JSON.stringify(result).includes("secret-c"),false);
 assert.equal(JSON.stringify(result).includes("secret-d"),false);
 assert.equal(JSON.stringify(result).includes("secret-e"),false);
 assert.equal(JSON.stringify(result).includes("secret-f"),false);
 assert.deepEqual(projectDetection(records,"other",targets),{markers:[],presence:false});
 assert.deepEqual(projectDetection(records,"a",targets.map(t=>t.id==="a"?{...t,hidden:true}:t)),{markers:[],presence:false});
 assert.deepEqual(projectDetection(records,"a",targets.filter(t=>t.id!=="d")).presence,false);
});

import {buildDetectionBrief} from "../src/features/environment/creatureDetectionModel.ts";
test("manual perception brief contains only relative authorized information",()=>{
 const targets=[{id:"a",name:"observer",position:{x:1000,y:2000},visible:true},{id:"b",name:"visible\nname",position:{x:1150,y:1950},visible:true},{id:"c",name:"secret hidden",position:{x:900,y:2100},visible:true},{id:"d",name:"secret presence",position:{x:2000,y:3000},visible:false},{id:"e",name:"secret unnoticed",position:{x:500,y:700},visible:true},{id:"f",name:"secret GM hide",position:{x:1000,y:2500},visible:false}];
 const records=[{observerId:"a",targetId:"b",state:"observed"},{observerId:"a",targetId:"c",state:"hidden"},{observerId:"a",targetId:"d",state:"undetected"},{observerId:"a",targetId:"e",state:"unnoticed"},{observerId:"a",targetId:"f",state:"observed"}];
 const p=projectDetection(records,"a",targets);
 const brief=buildDetectionBrief(p,targets[0].position,100);
 assert.deepEqual(brief,{markers:[{kind:"observed",name:"visible name",dx:1.5,dy:-0.5},{kind:"hidden",dx:-1,dy:1}],presence:true});
 assert.equal(JSON.stringify(brief).includes("secret"),false);
 assert.equal(JSON.stringify(brief).includes("position"),false);
 assert.equal(buildDetectionBrief(p,targets[0].position,0),null);
 assert.equal(buildDetectionBrief(p,{x:Infinity,y:0},100),null);
 assert.equal(buildDetectionBrief(p,{x:1e20,y:0},100),null);
 assert.deepEqual(buildDetectionBrief(projectDetection(records,"unknown",targets),{x:0,y:0},100),{markers:[],presence:false});
});

import {createDetectionKeyPair,newDetectionRequestId,sealDetectionBrief,openDetectionBrief,parseTransportBrief,authorizeDetectionRequest,authorizeDetectionResponse,DETECTION_TTL_MS} from "../src/features/environment/detectionTransportModel.ts";
test("detection transport encrypts sanitized briefs and binds recipient and request context",async()=>{
 const now=Date.now(),ctx={room:"room",gmConnection:"gm-tab",playerConnection:"player-tab",observer:"own-token",system:"PF2E",request:newDetectionRequestId(),issued:now};
 const recipient=await createDetectionKeyPair(),other=await createDetectionKeyPair();
 assert.equal(recipient.privateKey.extractable,false);
 const brief={markers:[{kind:"observed",name:"secret goblin",dx:1.5,dy:-2},{kind:"hidden",dx:0,dy:3}],presence:true};
 const sealed=await sealDetectionBrief(brief,recipient.publicKey,ctx,now);
 assert.equal(JSON.stringify(sealed).includes("secret goblin"),false);
 assert.deepEqual(await openDetectionBrief(sealed,ctx,recipient.privateKey,now),brief);
 assert.equal(await openDetectionBrief(sealed,ctx,other.privateKey,now),null);
 assert.equal(await openDetectionBrief(sealed,{...ctx,observer:"other"},recipient.privateKey,now),null);
 const changed={...ctx,playerConnection:"other-tab"};
 assert.equal(await openDetectionBrief({...sealed,context:changed},changed,recipient.privateKey,now),null);
 assert.equal(await openDetectionBrief(sealed,ctx,recipient.privateKey,now+DETECTION_TTL_MS+1),null);
 const flipped=(sealed.ciphertext[0]==="0"?"1":"0")+sealed.ciphertext.slice(1);
 assert.equal(await openDetectionBrief({...sealed,ciphertext:flipped},ctx,recipient.privateKey,now),null);
 assert.equal(parseTransportBrief({markers:[{kind:"hidden",name:"secret",dx:1,dy:2}],presence:false}),null);
 assert.equal(parseTransportBrief({...brief,unknownCount:12}),null);
 await assert.rejects(sealDetectionBrief({markers:Array.from({length:128},()=>({kind:"observed",name:"x".repeat(100),dx:1,dy:1})),presence:true},recipient.publicKey,ctx,now));
});
test("detection transport authorization uses connection identity and current assignment",()=>{
 const c={room:"r",gmConnection:"g",playerConnection:"p",observer:"a",system:"PF2E",request:"0".repeat(32),issued:1};
 const party=[{id:"gm",connectionId:"g",role:"GM"},{id:"u",connectionId:"p",role:"PLAYER"},{id:"u",connectionId:"second-tab",role:"PLAYER"}];
 assert.equal(authorizeDetectionRequest(c,"p","r","g",party,"u",true),true);
 assert.equal(authorizeDetectionRequest(c,"second-tab","r","g",party,"u",true),false);
 assert.equal(authorizeDetectionRequest(c,"p","r","g",party,"other",true),false);
 assert.equal(authorizeDetectionRequest(c,"p","r","g",party,"u",false),false);
 assert.equal(authorizeDetectionResponse(c,"g","r","p",party,true),true);
 assert.equal(authorizeDetectionResponse(c,"g","r","second-tab",party,true),false);
 assert.equal(authorizeDetectionResponse(c,"g","r","p",party.map(x=>({...x,role:"PLAYER"})),true),false);
 assert.equal(authorizeDetectionResponse(c,"g","r","p",party,false),false);
});

import {parseDetectionRequest,DetectionReplayWindow} from "../src/features/environment/detectionTransportModel.ts";
test("detection requests reject extra fields and replay within a bounded lifetime",async()=>{
 const now=Date.now(),context={room:"room",gmConnection:"gm",playerConnection:"player",observer:"own",system:"PF2E",request:newDetectionRequestId(),issued:now};
 const key=await createDetectionKeyPair(),packet={v:1,kind:"request",context,publicKey:key.publicKey};
 assert.deepEqual(parseDetectionRequest(packet,now),packet);
 assert.equal(parseDetectionRequest({...packet,secret:"not permitted"},now),null);
 assert.equal(parseDetectionRequest({...packet,publicKey:"04"},now),null);
 assert.equal(parseDetectionRequest(packet,now+DETECTION_TTL_MS+1),null);
 const replay=new DetectionReplayWindow();
 assert.equal(replay.accept(context,now),true);
 assert.equal(replay.accept(context,now),false);
 for(let i=0;i<63;i++)assert.equal(replay.accept({...context,request:newDetectionRequestId()},now),true);
 assert.equal(replay.accept({...context,request:newDetectionRequestId()},now),false);
 assert.equal(replay.accept({...context,issued:now+DETECTION_TTL_MS+1,request:newDetectionRequestId()},now+DETECTION_TTL_MS+1),true);
});

import {layoutDetectionMarkers,detectionBriefForObserver} from "../src/features/environment/detectionMarkerModel.ts";
import {parseDetectionContext} from "../src/features/environment/detectionTransportModel.ts";
test("detection transport supports generic rules without bypassing system validation",()=>{
 const now=Date.now(),ctx={room:"r",gmConnection:"g",playerConnection:"p",observer:"a",system:"GENERIC",request:"0".repeat(32),issued:now};
 assert.deepEqual(parseDetectionContext(ctx,now),ctx);
 assert.equal(parseDetectionContext({...ctx,system:"other"},now),null);
});
test("private perception diagram uses only validated relative marker coordinates",()=>{
 const brief={markers:[{kind:"observed",name:"wolf",dx:3,dy:-4},{kind:"hidden",dx:-2,dy:1}],presence:true};
 const layout=layoutDetectionMarkers(brief);
 assert.equal(layout.extent,5);
 assert.equal(layout.markers.length,2);
 assert.equal(layout.markers[0].number,1);
 assert.ok(layout.markers[0].x>120&&layout.markers[0].y<120);
 assert.ok(layout.markers[1].x<120&&layout.markers[1].y>120);
 assert.equal("name" in layout.markers[1],false);
 assert.equal(layout.presence,true);
 assert.equal(layoutDetectionMarkers({markers:[],presence:true}).markers.length,0);
 assert.equal(layoutDetectionMarkers({markers:[{kind:"hidden",dx:1,dy:0,id:"secret"}],presence:false}),null);
 const edge=layoutDetectionMarkers({markers:[{kind:"hidden",dx:10000,dy:-10000}],presence:false});
 assert.ok(edge.markers[0].x<=214&&edge.markers[0].y>=26);
 const received={observer:"a",expires:1000,brief};
 assert.equal(detectionBriefForObserver(received,"a",[{id:"a"}],999),received);
 assert.equal(detectionBriefForObserver(received,"a",[{id:"a"}],1000),null);
 assert.equal(detectionBriefForObserver(received,"b",[{id:"a"},{id:"b"}],999),null);
 assert.equal(detectionBriefForObserver(received,"a",[],999),null);
});

import {planDetectionMapMarkers,detectionMapOwned,validDetectionMapLease,DETECTION_MAP_OWNER,MAX_DETECTION_MAP_MARKERS} from "../src/features/environment/detectionMarkerModel.ts";
test("anonymous local map plans never use observed or presence-only targets",()=>{
 const brief={markers:[{kind:"observed",name:"wolf",dx:3,dy:-4},{kind:"hidden",dx:-2,dy:1}],presence:true};
 assert.deepEqual(planDetectionMapMarkers(brief,{x:1000,y:2000},100),{points:[{x:800,y:2100}],radius:16});
 assert.deepEqual(planDetectionMapMarkers({markers:[],presence:true},{x:0,y:0},100).points,[]);
 assert.equal(planDetectionMapMarkers(brief,{x:0,y:0},0),null);
 assert.equal(planDetectionMapMarkers(brief,{x:Infinity,y:0},100),null);
 assert.equal(planDetectionMapMarkers({markers:Array.from({length:MAX_DETECTION_MAP_MARKERS+1},()=>({kind:"hidden",dx:1,dy:2})),presence:false},{x:0,y:0},100),null);
 assert.equal(planDetectionMapMarkers({markers:[{kind:"hidden",dx:1,dy:2,name:"secret"}],presence:false},{x:0,y:0},100),null);
 const now=1000,lease={v:1,room:"r",connection:"c",session:"a".repeat(36),expires:2000};
 assert.equal(validDetectionMapLease(lease,"r","c",now),true);
 assert.equal(validDetectionMapLease(lease,"other","c",now),false);
 assert.equal(validDetectionMapLease(lease,"r","other",now),false);
 assert.equal(validDetectionMapLease(lease,"r","c",2000),false);
 assert.equal(validDetectionMapLease({...lease,expires:100000},"r","c",now),false);
 assert.equal(detectionMapOwned({type:"PATH",metadata:{[DETECTION_MAP_OWNER]:lease}}),true);
 assert.equal(detectionMapOwned({type:"LIGHT",metadata:{[DETECTION_MAP_OWNER]:lease}}),false);
 assert.equal(detectionMapOwned({type:"PATH",metadata:{"other/marker":lease}}),false);
});

import {maskedDetectionCandidates,projectApprovedDetection} from "../src/features/environment/creatureDetectionModel.ts";
import {planIdentifiedDetectionMarkers} from "../src/features/environment/detectionMarkerModel.ts";
test("GM-masked creatures require explicit unchanged per-request approval",()=>{
 const targets=[{id:"a",name:"observer",position:{x:0,y:0},visible:true},{id:"b",name:"secret-b",position:{x:100,y:0},visible:false},{id:"c",name:"secret-c",position:{x:200,y:0},visible:true,hidden:true},{id:"d",name:"secret-d",position:{x:300,y:0},visible:false}];
 const records=[{observerId:"a",targetId:"b",state:"observed"},{observerId:"a",targetId:"c",state:"hidden"},{observerId:"a",targetId:"d",state:"unnoticed"}];
 const candidates=maskedDetectionCandidates(records,"a",targets);
 assert.equal(candidates.length,2);
 assert.deepEqual(projectApprovedDetection(records,"a",targets,[]),{markers:[],presence:false});
 const result=projectApprovedDetection(records,"a",targets,candidates);
 assert.deepEqual(result,{markers:[{kind:"observed",name:"secret-b",position:{x:100,y:0}},{kind:"hidden",position:{x:200,y:0}}],presence:false});
 assert.equal(JSON.stringify(result).includes("secret-c"),false);
 assert.equal(targets[1].visible,false);
 assert.equal(projectApprovedDetection(records,"a",targets,[{...candidates[0],state:"hidden"}]),null);
 assert.equal(projectApprovedDetection(records,"a",targets,[{...candidates[0],x:101}]),null);
 assert.equal(projectApprovedDetection(records,"a",targets,[candidates[0],candidates[0]]),null);
 assert.equal(projectApprovedDetection(records,"a",targets.filter(t=>t.id!=="b"),[candidates[0]]),null);
 assert.deepEqual(planIdentifiedDetectionMarkers(buildDetectionBrief(result,{x:0,y:0},100),{x:0,y:0},100),{points:[{x:100,y:0}],radius:16});
});

import {parseDetectionArt} from "../src/features/environment/detectionArtModel.ts";
import {attachApprovedDetectionArt} from "../src/features/environment/creatureDetectionModel.ts";
import {planDetectionArtMarkers} from "../src/features/environment/detectionMarkerModel.ts";
test("artwork is explicitly approved for observed creatures only and strictly projected",async()=>{
 const art={url:"https://assets.example.com/creature.webp",mime:"image/webp",width:100,height:100,dpi:100,offsetX:50,offsetY:50,scaleX:1,scaleY:1,rotation:0};
 assert.deepEqual(parseDetectionArt(art),art);
 for(const url of ["http://assets.example.com/a.png","data:image/png;base64,abc","https://127.0.0.1/a.png","https://user:pass@assets.example.com/a.png","https://host.local/a.png"])assert.equal(parseDetectionArt({...art,url}),null);
 assert.equal(parseDetectionArt({...art,mime:"image/svg+xml"}),null);
 assert.equal(parseDetectionArt({...art,metadata:{secret:true}}),null);
 const brief={markers:[{kind:"observed",name:"wolf",dx:1,dy:2},{kind:"hidden",dx:2,dy:3}],presence:true};
 const approved=[{id:"secret-id",name:"wolf",state:"observed",x:100,y:200,art},{id:"other",name:"hidden",state:"hidden",x:200,y:300,art}];
 const projected=attachApprovedDetectionArt(brief,approved,{x:0,y:0},100);
 assert.deepEqual(projected.markers[0].art,art);assert.equal("art" in projected.markers[1],false);
 assert.equal(JSON.stringify(projected).includes("secret-id"),false);
 assert.deepEqual(attachApprovedDetectionArt(brief,[],{x:0,y:0},100),brief);
 assert.equal(parseTransportBrief({markers:[{kind:"hidden",dx:1,dy:2,art}],presence:false}),null);
 assert.deepEqual(planDetectionArtMarkers(projected,{x:1000,y:2000},100),[{art,position:{x:1100,y:2200}}]);
 const now=Date.now(),ctx={room:"r",gmConnection:"g",playerConnection:"p",observer:"a",system:"PF2E",request:newDetectionRequestId(),issued:now},key=await createDetectionKeyPair();
 const sealed=await sealDetectionBrief(projected,key.publicKey,ctx,now);
 assert.equal(JSON.stringify(sealed).includes(art.url),false);
 assert.deepEqual(await openDetectionBrief(sealed,ctx,key.privateKey,now),projected);
});

import {detectionMapHeartbeatValid,detectionMapCleanupIds,DETECTION_MAP_HEARTBEAT_MS} from "../src/features/environment/detectionMarkerModel.ts";
test("projection cleanup fails closed on missing heartbeat, stale scope or expiry without touching foreign items",()=>{
 const now=10000,tag={v:1,room:"r",connection:"p1",session:"a".repeat(36),expires:now+60000};
 const beat={session:tag.session,expires:tag.expires,until:now+DETECTION_MAP_HEARTBEAT_MS};
 const own={id:"local-image",type:"IMAGE",metadata:{[DETECTION_MAP_OWNER]:tag}};
 const foreign={id:"foreign-path",type:"PATH",metadata:{"other/owner":true}};
 const other={id:"native-light",type:"LIGHT",metadata:{[DETECTION_MAP_OWNER]:tag}};
 const scope={room:"r",connection:"p1",role:"PLAYER",enabled:true,force:false};
 assert.equal(detectionMapHeartbeatValid(beat,tag,"r","p1",now),true);
 assert.equal(detectionMapHeartbeatValid({...beat,until:now+7001},tag,"r","p1",now),false);
 assert.deepEqual(detectionMapCleanupIds([own,foreign,other],scope,beat,now),[]);
 for(const invalid of [null,{...beat,session:"wrong"},{...beat,until:now},{...beat,expires:tag.expires+1}])assert.deepEqual(detectionMapCleanupIds([own,foreign,other],scope,invalid,now),["local-image"]);
 for(const change of [{connection:"p2"},{room:"other"},{role:"GM"},{enabled:false},{force:true}])assert.deepEqual(detectionMapCleanupIds([own,foreign,other],{...scope,...change},beat,now),["local-image"]);
 assert.deepEqual(detectionMapCleanupIds([own,foreign,other],scope,beat,now+7000),["local-image"]);
});
test("simulated two-player confidential perception delivery with different rulings",async()=>{
 const now=Date.now(),party=[{id:"gm",connectionId:"gm-tab",role:"GM"},{id:"u1",connectionId:"p1",role:"PLAYER"},{id:"u2",connectionId:"p2",role:"PLAYER"}];
 const targets=[{id:"a",name:"A",visible:true,position:{x:0,y:0}},{id:"b",name:"B",visible:true,position:{x:0,y:100}},{id:"secret",name:"secret dragon",visible:false,position:{x:200,y:200}}];
 const records=[{observerId:"a",targetId:"secret",state:"observed"},{observerId:"b",targetId:"secret",state:"hidden"}];
 const a=await createDetectionKeyPair(),b=await createDetectionKeyPair();
 const c1={room:"r",gmConnection:"gm-tab",playerConnection:"p1",observer:"a",system:"PF2E",request:newDetectionRequestId(),issued:now},c2={...c1,playerConnection:"p2",observer:"b",request:newDetectionRequestId()};
 assert.equal(authorizeDetectionRequest(c1,"p1","r","gm-tab",party,"u1",true),true);
 assert.equal(authorizeDetectionRequest(c1,"p2","r","gm-tab",party,"u1",true),false);
 const p1=buildDetectionBrief(projectApprovedDetection(records,"a",targets,maskedDetectionCandidates(records,"a",targets)),targets[0].position,100);
 const p2=buildDetectionBrief(projectApprovedDetection(records,"b",targets,maskedDetectionCandidates(records,"b",targets)),targets[1].position,100);
 const e1=await sealDetectionBrief(p1,a.publicKey,c1,now),e2=await sealDetectionBrief(p2,b.publicKey,c2,now);
 assert.deepEqual(await openDetectionBrief(e1,c1,a.privateKey,now),p1);
 assert.deepEqual(await openDetectionBrief(e2,c2,b.privateKey,now),p2);
 assert.equal(await openDetectionBrief(e1,c1,b.privateKey,now),null);
 assert.equal(await openDetectionBrief(e2,c2,a.privateKey,now),null);
 assert.equal(JSON.stringify(p2).includes("secret dragon"),false);
 assert.equal(targets[2].visible,false);
});

import {visionEnabled,newRegisteredVision,hasActiveVision} from "../src/features/environment/visionProfileModel.ts";
test("vision registration preserves legacy profiles and explicit disable is independent of blindness",()=>{
 const profile=newRegisteredVision(),key=visionProfileKey("PF2E");
 assert.equal(visionEnabled(profile),true);
 assert.equal(profile.field.limit.value,12);
 assert.equal(hasActiveVision({}, "PF2E"),false);
 assert.equal(hasActiveVision({[key]:profile},"PF2E"),true);
 const disabled=parseVision({...profile,enabled:false},"PF2E");
 assert.equal(disabled.enabled,false);
 assert.equal(disabled.blinded,false);
 assert.equal(hasActiveVision({[key]:disabled},"PF2E"),false);
 assert.equal(parseVision({...profile,enabled:"false"},"PF2E"),null);
 assert.equal(visionEnabled(parseVision({...profile,enabled:true},"PF2E")),true);
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p"},profile:disabled,conditions:[],position:{x:0,y:0},rotation:0};
 assert.deepEqual(planNativeObserver({observer,viewerId:"p",system:"PF2E",grid:{dpi:100,rawScale:"5ft"},ambient:"bright",mixedLight:false}),{ok:false,reason:"disabled"});
 assert.deepEqual(planPlayerSources([observer],"p","PF2E",{dpi:100,rawScale:"5ft"}),[]);
});

import {gmPreviewEligible,singleGmPreviewToken,matchingGmPreviewStatus} from "../src/features/environment/visionPreviewModel.ts";
test("GM preview supports masked unassigned enrolled tokens without granting player visibility",()=>{
 const token={id:"npc",configured:true,visible:false,hidden:true,profile:newRegisteredVision()};
 assert.equal(gmPreviewEligible(token),true);
 assert.equal(singleGmPreviewToken([token]),"npc");
 assert.equal(singleGmPreviewToken([token,{...token,id:"second"}]),"");
 assert.equal(singleGmPreviewToken([{...token,profile:{...token.profile,enabled:false}}]),"");
 assert.equal(gmPreviewEligible({...token,configured:false}),false);
 const request={room:"r",token:"npc",nonce:"test",surface:true};
 assert.deepEqual(parseVisionPreview(JSON.stringify(request)),request);
 assert.deepEqual(matchingGmPreviewStatus(JSON.stringify({...request,state:"rendered",count:2}),request),{state:"rendered",count:2});
 assert.equal(matchingGmPreviewStatus(JSON.stringify({...request,nonce:"old",state:"rendered",count:2}),request),null);
 assert.equal(matchingGmPreviewStatus(JSON.stringify({...request,state:"rendered",count:-1}),request),null);
});

import {gmVisionObservers,gmVisionPlans} from "../src/features/environment/nativePlayerVisionModel.ts";
test("native GM rendering uses actual local sources without exposing masked or unassigned observers to players",()=>{
 const gate={enabled:true,role:"GM",allowGM:true,state:{v:1,native:true,playerVision:true,paths:[]},paused:false,filled:true,external:false,meta:{},shared:[],local:[],ambient:"bright",mixed:false};
 assert.equal(nativePlayerGate(gate),"active");
 assert.equal(nativePlayerGate({...gate,allowGM:false}),"gm");
 assert.equal(nativePlayerGate({...gate,filled:false}),"fog");
 assert.equal(nativePlayerGate({...gate,meta:{"com.battle-system.smoke/config":true}}),"active");
 const o={id:"npc",visible:false,hidden:true,configured:true,position:{x:50,y:60},rotation:350,profile:{...newRegisteredVision(),field:{angle:90,offset:20,limit:{value:6,unit:"grid"}}},conditions:[]};
 const off={...o,id:"disabled",profile:{...o.profile,enabled:false}},player={...o,id:"pc",visible:true,hidden:false,assignment:{playerId:"p1"}};
 const grid={dpi:100,rawScale:"5 ft"};
 const raw=[o,off,player];
 const projected=gmVisionObservers(raw,"gm");
 assert.deepEqual(projected.map(x=>x.id),["npc","pc"]);
 const plans=gmVisionPlans(planPlayerSources(projected,"gm","PF2E",grid));
 assert.equal(plans.length,2);
 const npc=plans.find(p=>p.tokenId==="npc");
 assert.equal(npc.lightType,"PRIMARY");assert.equal(npc.fixed,undefined);assert.equal(npc.gmAttached,true);assert.equal(npc.radius,600);assert.equal(npc.angle,90);assert.equal(npc.rotation,10);
 assert.deepEqual(planPlayerSources(raw,"p1","PF2E",grid).map(p=>p.tokenId),["pc"]);
 assert.deepEqual(planPlayerSources(raw,"p2","PF2E",grid),[]);
 assert.equal(o.visible,false);assert.equal(o.assignment,undefined);
 const moved=gmVisionPlans(planPlayerSources(gmVisionObservers([{...o,position:{x:80,y:60}}],"gm"),"gm","PF2E",grid))[0];
 assert.equal(moved.signature,npc.signature);
 assert.deepEqual(planPlayerSources(projected,"gm","PF2E",grid,"individual","dark"),[]);
});

import {visionRosterVisibility,visionSceneReady} from "../src/features/environment/visionRosterModel.ts";
import {nativeVisionProviderConflict} from "../src/features/environment/nativePlayerVisionModel.ts";
test("roster separates actual Owlbear visibility from Stat Tracker restrictions and scene activation",()=>{
 assert.equal(visionRosterVisibility({visible:true,hidden:true}),"rosterVisible");
 assert.equal(visionRosterVisibility({visible:false,hidden:false}),"rosterMasked");
 assert.equal(visionSceneReady(null),false);
 assert.equal(visionSceneReady({walls:true,playerVision:false,filled:true}),false);
 assert.equal(visionSceneReady({walls:true,playerVision:true,filled:false}),false);
 assert.equal(visionSceneReady({walls:true,playerVision:true,filled:true}),true);
 assert.equal(nativeVisionProviderConflict({},[],[]),false);
 assert.equal(nativeVisionProviderConflict({"com.battle-system.spectre/config":true},[],[]),false);
 assert.equal(nativeVisionProviderConflict({},[],[{id:"light",type:"LIGHT",layer:"FOG",metadata:{}}]),true);
 assert.equal(nativeVisionProviderConflict({},[],[{id:"fog",type:"SHAPE",layer:"FOG",metadata:{}}]),true);
});

import {shouldAutoActivateVision} from "../src/features/environment/architectureModel.ts";
import {hasRenderedVisionProvider,SMOKE_PREFIX,SPECTRE_PREFIX} from "../src/features/environment/visionProviderModel.ts";
test("automatic native vision starts for enrolled sources and respects a deliberate pause",()=>{
 const base={v:1,paths:[]},ready={...base,native:true,playerVision:true};
 assert.equal(shouldAutoActivateVision(base,1,false,false),true);
 assert.equal(shouldAutoActivateVision(base,0,false,false),false);
 assert.equal(shouldAutoActivateVision(ready,2,true,false),false);
 assert.equal(shouldAutoActivateVision(ready,2,false,false),false);
 assert.equal(shouldAutoActivateVision(ready,2,null,false),false);
 assert.equal(shouldAutoActivateVision({...base,native:true},2,false,false),true);
 assert.equal(shouldAutoActivateVision({...ready,autoVision:false},2,false,false),false);
 assert.equal(shouldAutoActivateVision(parseArchitecture(ready),2,false,false),false);
 assert.equal(shouldAutoActivateVision({...base,autoVision:false},1,false,false),false);
 assert.equal(shouldAutoActivateVision(base,1,false,true),false);
 assert.equal(shouldAutoActivateVision(null,1,false,false),false);
 assert.deepEqual(parseArchitecture({...base,autoVision:false}),{...base,autoVision:false});
 assert.equal(parseArchitecture({...base,autoVision:true}),null);
});
test("legacy provider metadata does not block actual vision but provider geometry and local render objects do",()=>{
 const smokeToken={id:"token",type:"IMAGE",layer:"CHARACTER",metadata:{[SMOKE_PREFIX+"vision"]:true}};
 const smokeWall={id:"wall",type:"CURVE",layer:"FOG",metadata:{[SMOKE_PREFIX+"wall"]:true}};
 const smokeEffect={id:"fx",type:"EFFECT",layer:"POST_PROCESS",metadata:{[SMOKE_PREFIX+"fog"]:true}};
 const spectreImage={id:"proxy",type:"IMAGE",layer:"CHARACTER",metadata:{[SPECTRE_PREFIX+"proxy"]:true}};
 const gate={enabled:true,role:"GM",allowGM:true,state:{v:1,native:true,playerVision:true,paths:[]},paused:false,filled:true,external:false,meta:{[SMOKE_PREFIX+"config"]:true},shared:[smokeToken],local:[],ambient:"bright",mixed:false};
 assert.equal(hasRenderedVisionProvider(SMOKE_PREFIX,[smokeToken],[]),false);
 assert.equal(nativePlayerGate(gate),"active");
 assert.equal(nativePlayerGate({...gate,filled:false}),"fog");
 assert.equal(nativePlayerGate({...gate,filled:null}),"fog");
 assert.equal(nativePlayerGate({...gate,filled:true}),"active");
 assert.equal(nativeArchitectureGate({...gate,shared:[smokeWall]}),"smoke");
 assert.equal(nativePlayerGate({...gate,local:[smokeEffect]}),"provider");
 assert.equal(hasRenderedVisionProvider(SPECTRE_PREFIX,[],[spectreImage]),true);
 assert.equal(nativePlayerGate({...gate,local:[spectreImage]}),"provider");
 assert.equal(nativePlayerGate({...gate,external:true}),"provider");
 assert.equal(nativePlayerGate({...gate,state:{...gate.state,autoVision:false}}),"off");
});

import {collisionSegments,crossesCollisionWall,reconcileCollisionMoves} from "../src/features/environment/architectureCollisionModel.ts";
import {nativeVisionMotionNeedsReplan} from "../src/features/environment/nativePlayerVisionModel.ts";
test("movement crosses solid walls, closed doors and windows but not open doors or passable walls",()=>{
 const a={x:0,y:-100},b={x:0,y:100};
 const wall=newWallPath("wall","Wall","wall",[a,b]);
 const scene={v:1,paths:[wall]};
 const left={x:-50,y:0},right={x:50,y:0};
 assert.equal(crossesCollisionWall(left,right,collisionSegments(scene)),true);
 assert.equal(crossesCollisionWall(right,left,collisionSegments(scene)),true);
 assert.equal(crossesCollisionWall(left,{x:-10,y:30},collisionSegments(scene)),false);
 assert.equal(crossesCollisionWall(left,right,collisionSegments({...scene,paths:[{...wall,oneSided:true}]})),true);
 assert.equal(crossesCollisionWall(left,right,collisionSegments({...scene,paths:[{...wall,collision:false}]})),false);
 assert.equal(crossesCollisionWall(left,right,collisionSegments({...scene,paths:[{...wall,enabled:false}]})),false);
 for(const kind of ["door","window"]){
  const path=newWallPath(kind,kind,kind,[a,b]);
  assert.equal(crossesCollisionWall(left,right,collisionSegments({...scene,paths:[path]})),true);
  if(kind==="door")assert.equal(crossesCollisionWall(left,right,collisionSegments({...scene,paths:[{...path,open:true}]})),false);
 }
 assert.equal(crossesCollisionWall(left,right,collisionSegments(scene),1),false);
 assert.equal(crossesCollisionWall({x:0,y:0},right,collisionSegments(scene)),false);
 const triangle=newWallPath("poly","Polygon","wall",[{x:0,y:0},{x:100,y:0},{x:100,y:100}],true);
 assert.equal(collisionSegments({...scene,paths:[triangle]}).length,3);
 const prior=new Map([["pc",left],["npc",right]]);
 const result=reconcileCollisionMoves(prior,[{id:"pc",position:right,elevation:0},{id:"npc",position:left,elevation:0},{id:"new",position:right,elevation:0}],collisionSegments(scene));
 assert.deepEqual(result.corrections,[{id:"pc",attempted:right,safe:left},{id:"npc",attempted:left,safe:right}]);
 assert.deepEqual(result.positions.get("pc"),left);assert.deepEqual(result.positions.get("new"),right);
 assert.deepEqual(reconcileCollisionMoves(result.positions,[{id:"pc",position:left,elevation:0}],collisionSegments(scene)).corrections,[]);
});
test("attached GM vision keeps its identity on token motion and isolates inherited visibility",()=>{
 const observer={id:"npc",visible:false,hidden:true,configured:true,position:{x:50,y:60},rotation:0,profile:newRegisteredVision(),conditions:[]};
 const grid={dpi:100,rawScale:"5 ft"};
 const make=o=>gmVisionPlans(planPlayerSources(gmVisionObservers([o],"gm"),"gm","PF2E",grid))[0];
 const p=make(observer),moved=make({...observer,position:{x:150,y:60},rotation:90});
 assert.equal(p.signature,moved.signature);assert.equal(p.gmAttached,true);
 const light={id:"existing",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_PLAYER_OWNER]:p.signature},attachedTo:"npc",visible:true,lightType:p.lightType,zIndex:p.zIndex,attenuationRadius:p.radius,sourceRadius:0,falloff:p.falloff??0,innerAngle:p.innerAngle??p.angle,outerAngle:p.angle,disableAutoZIndex:true,disableAttachmentBehavior:["SCALE","COPY","VISIBLE"]};
 assert.deepEqual(reconcilePlayerLights([light],[moved]),{add:[],remove:[]});
 assert.deepEqual(reconcilePlayerLights([{...light,disableAttachmentBehavior:["SCALE","COPY"]}],[moved]),{add:[moved],remove:["existing"]});
 assert.equal(nativeVisionMotionNeedsReplan(false,false),false);
 assert.equal(nativeVisionMotionNeedsReplan(true,false),true);
 assert.equal(nativeVisionMotionNeedsReplan(false,true),true);
});

test("scene collision override preserves native wall shadow geometry and defaults to blocking",()=>{
 const wall=newWallPath("wall","Wall","wall",[{x:0,y:-100},{x:0,y:100}]);
 const scene={v:1,native:true,playerVision:true,paths:[wall]};
 const normal=planNativeWalls(scene)[0],paused=parseArchitecture({...scene,collisions:false});
 assert.equal(normal.blocking,true);
 assert.equal(paused.collisions,false);
 const open=planNativeWalls(paused)[0];
 assert.equal(open.blocking,false);
 assert.deepEqual(open.points,normal.points);
 assert.equal(open.doubleSided,normal.doubleSided);
 assert.equal(open.zIndex,normal.zIndex);
 assert.equal(parseArchitecture({...scene,collisions:true}),null);
 assert.equal(planNativeWalls(scene)[0].blocking,true);
});

import {grantSpecialMoves,consumeSpecialMoves,SPECIAL_MOVE_TTL_MS,MAX_SPECIAL_MOVES} from "../src/features/environment/architectureCollisionModel.ts";
test("GM special movement grant is scoped to one token, one movement and a short lifetime",()=>{
 const now=1000,left={x:-50,y:0},right={x:50,y:0},wall={a:{x:0,y:-100},b:{x:0,y:100},elevation:0};
 const first={id:"a",position:left,elevation:0},second={...first,id:"b"};
 const prior=new Map([["a",left],["b",left]]);
 const g=grantSpecialMoves(new Map(),[first],now);
 assert.equal(g.count,1);
 const unchanged=consumeSpecialMoves(g.grants,prior,[first,second],now+1);
 assert.equal(unchanged.grants.size,1);assert.equal(unchanged.allowed.size,0);
 const moved=[{...first,position:right},{...second,position:right}];
 const used=consumeSpecialMoves(unchanged.grants,prior,moved,now+2);
 assert.deepEqual([...used.allowed],["a"]);assert.equal(used.grants.size,0);
 const outcome=reconcileCollisionMoves(prior,moved,[wall],used.allowed);
 assert.deepEqual(outcome.positions.get("a"),right);
 assert.deepEqual(outcome.corrections.map(c=>c.id),["b"]);
 assert.equal(consumeSpecialMoves(g.grants,prior,moved,now+SPECIAL_MOVE_TTL_MS).allowed.size,0);
 assert.equal(consumeSpecialMoves(g.grants,new Map([["a",{x:-60,y:0}]]),moved,now+1).allowed.size,0);
 assert.equal(consumeSpecialMoves(g.grants,prior,[second],now+1).grants.size,0);
 assert.equal(consumeSpecialMoves(used.grants,prior,moved,now+3).allowed.size,0);
 const short=consumeSpecialMoves(g.grants,prior,[{...first,position:{x:-40,y:0}}],now+1);
 assert.equal(short.grants.size,0);
 const many=grantSpecialMoves(new Map(),Array.from({length:MAX_SPECIAL_MOVES+1},(_,i)=>({...first,id:String(i)})),now);
 assert.equal(many.count,MAX_SPECIAL_MOVES);
});

import {rayBounds,shapeBounds,boundsDistance,mayConstrain} from "../src/features/environment/nativeVisionBounds.ts";
import {createWallClearance,segmentsAt,segmentDistance} from "../src/features/environment/nativeMixedLightModel.ts";
import {createMagicRayClearance,createZoneEmitterLimit} from "../src/features/environment/nativeZoneVisionModel.ts";
test("vision broad phase preserves exact capped wall clearance across elevations and distant geometry",()=>{
 const paths=Array.from({length:24},(_,i)=>newWallPath("w"+i,"wall","wall",[{x:i*150-800,y:-100+i*10},{x:i*150-720,y:100+i*10}],false,i%3));
 const scene={v:1,native:true,playerVision:true,paths};
 const fast=createWallClearance(scene);
 for(const elevation of [0,1,2,3])for(let i=0;i<30;i++){
  const a={x:i*29-300,y:i*7-100},b={x:250-i*11,y:75-i*17},cap=30+i*5;
  const exact=Math.min(cap,...segmentsAt(scene,elevation).map(w=>segmentDistance(a,b,w.a,w.b)));
  assert.equal(fast(elevation,a,b,cap),exact);
 }
 const a=rayBounds({x:0,y:0},{x:100,y:100}),far=rayBounds({x:1000,y:1000},{x:1100,y:1100});
 assert.ok(boundsDistance(a,far)>1000);
 assert.equal(mayConstrain(a,far,120),false);
 assert.equal(mayConstrain(a,far,Infinity),true);
 assert.deepEqual(shapeBounds({k:"brush",r:10,p:[0,0,20,30]}),{minX:-10,minY:-10,maxX:30,maxY:40});
});
test("cached magical zone checks remain conservative at capped ray distances",()=>{
 const zones={v:1,zones:[{enabled:true,darkness:"block",shape:{k:"circle",x:100,y:0,r:20}},{enabled:true,darkness:"block",shape:{k:"rect",x:5000,y:5000,w:100,h:100}}]};
 const check=createMagicRayClearance(zones);
 assert.equal(check({x:0,y:0},{x:200,y:0},50),0);
 assert.equal(check({x:0,y:50},{x:200,y:50},50),30);
 assert.equal(check({x:0,y:50},{x:200,y:50},10),10);
 assert.equal(check({x:0,y:500},{x:200,y:500},10),10);
 const limit=createZoneEmitterLimit(zones);
 assert.equal(limit({position:{x:0,y:0}},{position:{x:200,y:0}},{x:0,y:0},25),0);
});

import {fixedPatchClass,reconcileMovingPlayerLights} from "../src/features/environment/nativePlayerVisionModel.ts";
test("moving fixed light disks reuse only matching owned observer/emitter/band/elevation",()=>{
 const make=(tokenId="a",lamp="lamp",band="bright",position={x:100,y:50},radius=30,zIndex=0)=>({tokenId,position,radius,zIndex,band,angle:360,rotation:0,lightType:"AUXILIARY",fixed:true,render:"color",signature:JSON.stringify(["fixed-lit",tokenId,lamp,band,position,radius,zIndex])});
 const p=make(),next=make("a","lamp","bright",{x:120,y:50},25);
 const own={id:"owned",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_PLAYER_OWNER]:p.signature},position:p.position,rotation:0,visible:true,lightType:"AUXILIARY",zIndex:0,attenuationRadius:p.radius,sourceRadius:0,falloff:0,innerAngle:360,outerAngle:360,disableAutoZIndex:true};
 const foreign={...own,id:"foreign",metadata:{}};
 assert.equal(fixedPatchClass(p.signature),fixedPatchClass(next.signature));
 assert.deepEqual(reconcileMovingPlayerLights([own,foreign],[p]),{add:[],update:[],remove:[]});
 assert.deepEqual(reconcileMovingPlayerLights([own,foreign],[next]),{add:[],update:[{id:"owned",previousSignature:p.signature,plan:next}],remove:[]});
 for(const other of [make("b"),make("a","other"),make("a","lamp","dim"),make("a","lamp","bright",{x:100,y:50},30,1)]){
  assert.deepEqual(reconcileMovingPlayerLights([own,foreign],[other]),{add:[other],update:[],remove:["owned"]});
 }
 assert.deepEqual(reconcileMovingPlayerLights([own,foreign],[]),{add:[],update:[],remove:["owned"]});
 assert.deepEqual(reconcileMovingPlayerLights([{...own,attachedTo:"a"}],[next]),{add:[next],update:[],remove:["owned"]});
 const z=(pos,radius)=>({...p,position:pos,radius,signature:JSON.stringify(["zone-lit","a",pos,radius,"bright",0])});
 const za=z({x:0,y:0},20),zb=z({x:200,y:0},20),zc=z({x:210,y:0},15);
 const item=(id,plan)=>({...own,id,position:plan.position,attenuationRadius:plan.radius,metadata:{[NATIVE_PLAYER_OWNER]:plan.signature}});
 const result=reconcileMovingPlayerLights([item("left",za),item("right",zb)],[zc,za]);
 assert.deepEqual(result.update.map(u=>u.id),["right"]);assert.deepEqual(result.remove,[]);assert.deepEqual(result.add,[]);
 assert.equal(fixedPatchClass("bad"),null);
 assert.equal(fixedPatchClass(JSON.stringify(["zone-lit","a",{x:0,y:0},-1,"bright",0])),null);
});

import {nativeObserverBudget,NATIVE_MAX_OBSERVERS,NATIVE_COMPLEX_MAX_OBSERVERS} from "../src/features/environment/nativePlayerVisionModel.ts";
test("uniform native vision honors longer finite profiles and larger observer budgets without widening permissions",()=>{
 const grid={dpi:100,rawScale:"5 ft"};
 const base={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:0,y:0},rotation:0,profile:{...newRegisteredVision(),field:{angle:360,offset:0,limit:{value:40,unit:"grid"}}},conditions:[]};
 const many=Array.from({length:40},(_,i)=>({...base,id:"a"+String(i).padStart(2,"0")}));
 const plans=planPlayerSources(many,"p1","PF2E",grid);
 assert.equal(plans.length,NATIVE_MAX_OBSERVERS);assert.equal(plans.length,32);
 assert.ok(plans.every(p=>p.radius===4000));
 assert.equal(nativeObserverBudget(false,false),32);assert.equal(nativeObserverBudget(true,false),16);assert.equal(nativeObserverBudget(false,true),16);
 assert.equal(planPlayerSources(many,"p1","PF2E",grid,"individual","bright",false,[],undefined,NATIVE_COMPLEX_MAX_OBSERVERS).length,16);
 assert.equal(planPlayerSources([base],"p1","PF2E",grid,"individual","bright",false,[],3)[0].radius,300);
 assert.deepEqual(planPlayerSources(many,"p2","PF2E",grid),[]);
 assert.deepEqual(planPlayerSources([{...base,hidden:true},{...base,id:"off",profile:{...base.profile,enabled:false}}],"p1","PF2E",grid),[]);
 const tooFar={...base,profile:{...base.profile,field:{...base.profile.field,limit:{value:61,unit:"grid"}}}};
 assert.deepEqual(planPlayerSources([tooFar],"p1","PF2E",grid),[]);
 const dark={...base,profile:{...base.profile,sense:"darkvision",range:60,unit:"feet"}};
 assert.equal(planPlayerSources([dark],"p1","DND5E",grid,"individual","dark")[0].radius,1200);
 assert.deepEqual(planPlayerSources(many,"p1","PF2E",grid,"individual","bright",false,[],undefined,33),[]);
});

import {MAX_LIT_PATCHES} from "../src/features/environment/nativeMixedLightModel.ts";
import {MAX_ZONE_VISION_PATCHES} from "../src/features/environment/nativeZoneVisionModel.ts";
import {MAX_APPEARANCE_PATCHES} from "../src/features/environment/nativeVisionAppearanceModel.ts";
test("complex light budgets give each eligible observer one disk before allocating extra lamp coverage",()=>{
 const scene={v:1,native:true,playerVision:true,nativeLighting:true,paths:[]};
 const observer={tokenId:"a",position:{x:0,y:0},rotation:0,radius:600,angle:360,zIndex:0,lightType:"PRIMARY",render:"color",signature:"a"};
 const observers=Array.from({length:16},(_,i)=>({...observer,tokenId:"a"+i}));
 const lamps=Array.from({length:12},(_,i)=>({id:"lamp"+i,position:{x:200+i*10,y:0},rotation:0,angle:360,radius:100,bright:70,zIndex:0,signature:"lamp"+i}));
 const patches=planFixedLitPatches(observers,lamps,scene);
 assert.equal(patches.length,MAX_LIT_PATCHES);
 assert.deepEqual(patches.map(p=>p.tokenId),observers.map(p=>p.tokenId));
 const wall=newWallPath("block","Block","wall",[{x:30,y:-1000},{x:30,y:1000}]);
 assert.deepEqual(planFixedLitPatches(observers,lamps,{...scene,paths:[wall]}),[]);
 const zone={id:"z",name:"Zone",enabled:true,shape:{k:"rect",x:-1000,y:-1000,w:2000,h:2000},light:"inherit",ruleLight:"bright",weather:"none",feather:0};
 const zoned=planZoneVision({bright:observers,dim:[],dark:[],magic:[]},{v:1,zones:[zone]},"dark",scene);
 assert.equal(zoned.length,MAX_ZONE_VISION_PATCHES);
 assert.deepEqual(zoned.map(p=>p.tokenId),observers.map(p=>p.tokenId));
 assert.ok(zoned.every(p=>p.radius+Math.abs(p.position.x)<=1000&&p.radius+Math.abs(p.position.y)<=1000));
 const grey={...observer,render:"grey"};
 const all=planNativeAppearance([grey,...patches,...zoned]);
 assert.equal(MAX_APPEARANCE_PATCHES,32);
 assert.equal(all.uniforms.length,65);
 assert.ok(all.uniforms.find(u=>u.name==="disk31").value.z>0);
 assert.match(all.shader,/uniform vec3 disk31;/);
 assert.doesNotMatch(all.shader,/scene\.eval|uniform shader/);
 const middle=planNativeAppearance([grey,...patches.slice(0,9)]);
 assert.equal(middle.uniforms.length,33);
 assert.ok(middle.uniforms.find(u=>u.name==="disk8").value.z>0);
 assert.equal(middle.uniforms.find(u=>u.name==="disk15").value.z,0);
});

import {filterVisionRoster,visionSceneAction} from "../src/features/environment/visionInterfaceModel.ts";
test("vision interface shows only meaningful scene actions and filters roster without changing profiles",()=>{
 const tokens=[{name:"Éliane",profile:{}},{name:"Garde",profile:{enabled:false}},{name:"Élie",profile:{enabled:true}}];
 assert.deepEqual(filterVisionRoster(tokens,"elie","all").map(t=>t.name),["Élie"]);
 assert.deepEqual(filterVisionRoster(tokens,"e","disabled").map(t=>t.name),["Garde"]);
 assert.equal(filterVisionRoster(tokens,"","enabled").length,2);
 assert.equal(filterVisionRoster(tokens,"","all").length,3);
 const scene={v:1,paths:[],native:true,playerVision:true};
 assert.equal(visionSceneAction(scene,true,"active"),"none");
 assert.equal(visionSceneAction(scene,true,"noSources"),"none");
 assert.equal(visionSceneAction({v:1,paths:[]},false,"off"),"none");
 assert.equal(visionSceneAction({...scene,autoVision:false},true,"off"),"resume");
 assert.equal(visionSceneAction(scene,false,"fog"),"repair");
 assert.equal(visionSceneAction(scene,true,"provider"),"repair");
 assert.equal(visionSceneAction(null,null,undefined),"none");
});

import {planTargetedMoves,grantTargetedMoves} from "../src/features/environment/architectureCollisionModel.ts";
test("explicit GM relocation preserves formation and permits only its exact destination",()=>{
 const a={id:"a",position:{x:-100,y:0},elevation:0},b={id:"b",position:{x:-100,y:50},elevation:0};
 const prior=new Map([["a",a.position],["b",b.position]]);
 const moves=planTargetedMoves([a,b],{x:100,y:20});
 assert.deepEqual(moves.map(m=>m.destination),[{x:100,y:20},{x:100,y:70}]);
 const grants=grantTargetedMoves(new Map(),moves,1000);
 const moved=[{...a,position:moves[0].destination},{...b,position:moves[1].destination}];
 const exact=consumeSpecialMoves(grants,prior,moved,1001);
 assert.deepEqual([...exact.allowed],["a","b"]);assert.equal(exact.grants.size,0);
 const wrong=consumeSpecialMoves(grants,prior,[{...a,position:{x:101,y:20}},b],1001);
 assert.equal(wrong.allowed.size,0);assert.equal(wrong.grants.has("a"),false);assert.equal(wrong.grants.has("b"),true);
 assert.equal(consumeSpecialMoves(grants,prior,moved,1000+SPECIAL_MOVE_TTL_MS).allowed.size,0);
 const wall={a:{x:0,y:-100},b:{x:0,y:100},elevation:0};
 assert.equal(reconcileCollisionMoves(prior,moved,[wall],exact.allowed).corrections.length,0);
 assert.equal(reconcileCollisionMoves(prior,moved,[wall],wrong.allowed).corrections.length,2);
 assert.deepEqual(planTargetedMoves([a,a],{x:100,y:20}),[]);
 assert.deepEqual(planTargetedMoves([a],{x:NaN,y:20}),[]);
 assert.equal(grantTargetedMoves(new Map(),[],1000),null);
});

import {verifyNativeRender} from "../src/features/environment/nativeRenderVerification.ts";
test("render readback checks every owned vision component, including wall, secondary light and appearance",()=>{
 const scene={v:1,native:true,playerVision:true,paths:[]};
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:0,y:0},rotation:0,profile:newRegisteredVision(),conditions:[]};
 const plans=planPlayerSources([observer],"p1","PF2E",{dpi:100,rawScale:"5 ft"});
 const p=plans[0],source={id:"source",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_PLAYER_OWNER]:p.signature},attachedTo:"a",visible:true,lightType:p.lightType,zIndex:p.zIndex,attenuationRadius:p.radius,sourceRadius:0,falloff:p.falloff??0,innerAngle:p.innerAngle??p.angle,outerAngle:p.angle,disableAutoZIndex:true,disableAttachmentBehavior:["SCALE","COPY"]};
 assert.deepEqual(verifyNativeRender([source],plans,[],null,scene),{ok:true,sources:1});
 assert.equal(verifyNativeRender([],plans,[],null,scene).ok,false);
 const emitter={id:"torch",position:{x:0,y:0},rotation:0,angle:360,radius:100,bright:50,zIndex:0,signature:"torch"};
 const secondary={...source,id:"secondary",attachedTo:undefined,position:emitter.position,rotation:0,lightType:"SECONDARY",attenuationRadius:100,falloff:emitter.falloff??0,innerAngle:emitter.innerAngle??360,outerAngle:360,metadata:{[NATIVE_EMITTER_OWNER]:emitter.signature}};
 assert.equal(verifyNativeRender([source],plans,[emitter],null,scene).ok,false);
 assert.equal(verifyNativeRender([source,secondary],plans,[emitter],null,scene).ok,true);
 const appearance=planNativeAppearance([{...p,render:"grey"}]);
 const effect={id:"effect",type:"EFFECT",layer:"POST_PROCESS",visible:true,metadata:{[NATIVE_GREY_OWNER]:true},effectType:"VIEWPORT",blendMode:"SATURATION",sksl:appearance.shader,uniforms:appearance.uniforms};
 assert.equal(verifyNativeRender([source],plans,[],appearance,scene).ok,false);
 assert.equal(verifyNativeRender([source,effect],plans,[],appearance,scene).ok,true);
 assert.equal(verifyNativeRender([source,effect],plans,[],null,scene).ok,false);
 assert.equal(verifyNativeRender([source],plans,[],null,{...scene,paths:[newWallPath("w","Wall","wall",[{x:0,y:-10},{x:0,y:10}])]}).ok,false);
});

import {planLightSwitches,hitLightSwitch,toggleLightSwitch} from "../src/features/environment/lightSwitchModel.ts";
test("persistent GM light switches include disabled sources and never toggle stale state",()=>{
 const a=newLight("a","Torch",{kind:"fixed",x:100,y:100}),b={...newLight("b","Lantern",{kind:"token",itemId:"t"}),enabled:false};
 const scene={v:1,lights:[a,b]};
 const marks=planLightSwitches(scene,[{id:"t",position:{x:200,y:100}}],100);
 assert.equal(marks.length,2);assert.equal(marks[1].enabled,false);
 assert.equal(hitLightSwitch(marks,marks[1].position).id,"b");
 assert.equal(hitLightSwitch(marks,{x:900,y:900}),undefined);
 assert.equal(toggleLightSwitch(scene,"b",false).lights[1].enabled,true);
 assert.equal(toggleLightSwitch(scene,"b",true),null);
 assert.equal(planLightSwitches(scene,[],100).length,1);
 const stacked=planLightSwitches({v:1,lights:[a,{...a,id:"c"}]},[],100);
 assert.notDeepEqual(stacked[0].position,stacked[1].position);
});
test("protected glow is colored, premultiplied and never samples scene pixels",()=>{
 const frame=resolveLights({v:1,lights:[newLight("a","Torch",{kind:"fixed",x:0,y:0})]},[],{dpi:100,rawScale:"5 ft"},[]);
 const shader=protectedLightingShader(emptyZones(),frame.sources);
 assert.match(shader,/emission0=clamp\(lc0\.rgb\*e0/);
 assert.match(shader,/brightness\+\(1\.0-brightness\)\*max\(peak,smoothstep\(0\.0,0\.75,coverage\)\)/);
 assert.match(shader,/float v0=reliefLight0\(coord\)/);
 assert.match(shader,/half3\(glow\)/);
 assert.doesNotMatch(shader,/scene\.eval|uniform shader/);
});

import {lightRenderStatus} from "../src/features/environment/lightRenderStatus.ts";
test("light shader uniforms use only SDK-supported scalars and vectors of up to three components",()=>{
 const frame=resolveLights({v:1,lights:[newLight("a","Torch",{kind:"fixed",x:100,y:100})]},[],{dpi:100,rawScale:"5 ft"},[]);
 const u=lightUniformValues(frame.sources),source=frame.sources[0];
 assert.equal(u.find(x=>x.name==="lr0").value,source.outer);
 assert.equal(u.find(x=>x.name==="li0").value,source.intensity/100);
 assert.ok(u.every(x=>typeof x.value==="number"||Object.keys(x.value).every(k=>["x","y","z"].includes(k))));
 assert.doesNotMatch(lightShader(frame.sources).declarations,/uniform vec4/);
 assert.equal(lightRenderStatus("room",1,1,true,true).state,"created");
 assert.equal(lightRenderStatus("room",1,1,true,false).state,"error");
 assert.equal(lightRenderStatus("room",2,1,true,true).skipped,1);
 assert.equal(lightRenderStatus("room",1,0,false,false).state,"blocked");
});

import {parseLightPreview,applyLightPreview,LIGHT_PREVIEW_TTL} from "../src/features/environment/lightPreviewModel.ts";
test("light preview is local, scoped, expires and cannot overwrite a concurrent scene change",()=>{
 const base=parseLight(newLight("a","Torch",{kind:"fixed",x:0,y:0})),draft={...base,color:"#ff0000",outer:10};
 const scene={v:1,lights:[base]};
 const raw={room:"room",session:"s",expires:1000+LIGHT_PREVIEW_TTL,base,draft};
 const preview=parseLightPreview(raw,"room",1000);
 assert.equal(applyLightPreview(scene,preview).lights[0].color,"#ff0000");
 assert.equal(scene.lights[0].color,base.color);
 assert.equal(parseLightPreview(raw,"another",1000),null);
 assert.equal(parseLightPreview(raw,"room",raw.expires),null);
 assert.equal(parseLightPreview({...raw,draft:{...draft,id:"b"}},"room",1000),null);
 const changed={v:1,lights:[{...base,enabled:false}]};
 assert.equal(applyLightPreview(changed,preview),changed);
});
test("single protected modulation uses the same animated field and no scene sampling",()=>{
 const frame=resolveLights({v:1,lights:[newLight("a","Torch",{kind:"fixed",x:0,y:0}),newLight("b","Magic",{kind:"fixed",x:100,y:0})]},[],{dpi:100,rawScale:"5 ft"},[]);
 const emission=protectedLightingShader(emptyZones(),frame.sources);
 assert.match(emission,/energy=vec3\(1\.0\)-\(vec3\(1\.0\)-energy\)\*\(vec3\(1\.0\)-emission1\)/);
 assert.match(emission,/float motion=/);assert.match(emission,/lightFalloff/);
 assert.doesNotMatch(emission,/scene\.eval|uniform shader/);
});

import {isLightDaytime,scheduledLights,lightOperatingState} from "../src/features/environment/lightDayPolicy.ts";
test("daylight is scheduling, not a second light or an intensity boost",()=>{
 const torch={...newLight("a","Torch",{kind:"fixed",x:0,y:0}),day:false},always={...torch,id:"b",day:true},off={...torch,id:"c",enabled:false};
 const state={v:1,lights:[torch,always,off]};
 const noon={...emptySolar(),mode:"manual",minute:720},night={...noon,minute:0},indoor={...noon,indoor:true};
 const meta=solar=>({[AS]:solar});
 assert.equal(isLightDaytime(meta(noon)),true);
 assert.equal(isLightDaytime(meta(night)),false);
 assert.equal(isLightDaytime(meta(indoor)),false);
 assert.equal(isLightDaytime({[AA]:"bright"}),true);
 assert.equal(isLightDaytime({[AA]:"dark"}),false);
 assert.deepEqual(scheduledLights(state,true).lights.map(l=>l.id),["b"]);
 assert.equal(scheduledLights(state,false),state);
 assert.equal(lightOperatingState(torch,true),"standby");
 assert.equal(lightOperatingState(torch,false),"on");
 assert.equal(lightOperatingState(off,false),"off");
 assert.equal(planLightSwitches(state,[],100,true).find(l=>l.id==="a").operating,"standby");
 assert.equal(planLightSwitches(state,[],100,true).find(l=>l.id==="a").enabled,true);
 const grid={dpi:100,rawScale:"5 ft"};
 const a=resolveLights({v:1,lights:[torch]},[],grid,[]).sources,b=resolveLights({v:1,lights:[{...torch,day:true}]},[],grid,[]).sources;
 assert.deepEqual(lightUniformValues(a),lightUniformValues(b));
 assert.equal(protectedLightingShader(emptyZones(),a),protectedLightingShader(emptyZones(),b));
 assert.equal(lightRenderStatus("room",0,0,false,false,false,1).state,"standby");
});

import {lightPhase,softShadowFactor} from "../src/features/environment/lightVisualModel.ts";
test("light diffusion stays inside the radius and softer shadows never bypass the central wall ray",()=>{
 assert.equal(lightFalloff(8,4,8,100),0);
 assert.equal(lightFalloff(0,4,8,0),1);
 assert.ok(lightFalloff(5,4,8,100)>lightFalloff(5,4,8,0));
 for(const diffusion of [0,50,100]){
  let last=1;
  for(let i=0;i<=100;i++){const v=lightFalloff(8*i/100,4,8,diffusion);assert.ok(v>=0&&v<=last+1e-8);last=v;}
 }
 assert.equal(softShadowFactor(true,false,false,100),0);
 assert.equal(softShadowFactor(false,true,true,0),1);
 assert.equal(softShadowFactor(false,false,false,100),1);
 assert.ok(softShadowFactor(false,true,true,100)<softShadowFactor(false,true,false,100));
 assert.equal(lightPhase("torch-a"),lightPhase("torch-a"));
 assert.notEqual(lightPhase("torch-a"),lightPhase("torch-b"));
 const source={...newLight("a","Torch",{kind:"fixed",x:0,y:0}),shadowSoftness:80,diffusion:70};
 assert.equal(parseLight(source).shadowSoftness,80);
 assert.equal(parseLight(source).diffusion,70);
 assert.equal(parseLight({...source,shadowSoftness:101}),null);
 assert.equal(parseLight({...source,diffusion:-1}),null);
 const wall={a:{x:50,y:-100},b:{x:50,y:100},oneSided:false};
 const frame=resolveLights({v:1,lights:[source]},[],{dpi:100,rawScale:"5 ft"},[wall]);
 const shader=lightShader(frame.sources);
 assert.match(shader.functions,/rayWall\(origin, p/);
 assert.match(shader.functions,/wallPenumbra\(origin,p/);
 assert.match(shader.functions,/flameMotion\(clock,phase\)/);
 assert.match(shader.functions,/flickerRadius/);
 assert.equal(lightUniformValues(frame.sources).find(u=>u.name==="lv0").value.x,.8);
 assert.equal(lightUniformValues(frame.sources).find(u=>u.name==="lv0").value.y,.7);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),frame.sources),/scene\.eval|uniform shader/);
});

import {LIGHT_ANIMATIONS,animationPreset,lightAnimationCode} from "../src/features/environment/lightAnimationPresets.ts";
import {localizedLightPreset} from "../src/features/environment/lightRulePresets.ts";
test("animation library offers fifteen animated effects, stable shader codes and validated settings",()=>{
 const source=newLight("x","Test",{kind:"fixed",x:0,y:0});
 assert.equal(LIGHT_ANIMATIONS.length,16);
 assert.equal(new Set(LIGHT_ANIMATIONS.map(lightAnimationCode)).size,16);
 for(const mode of LIGHT_ANIMATIONS){
  const next={...source,...animationPreset(mode)};
  assert.deepEqual(parseLight(next),next);
  const frame=resolveLights({v:1,lights:[next]},[],{dpi:100,rawScale:"5 ft"},[]);
  assert.equal(lightUniformValues(frame.sources).find(u=>u.name==="lt0").value,lightAnimationCode(mode));
  assert.match(lightShader(frame.sources).functions,/vec2 animationField/);
  assert.match(lightShader(frame.sources).functions,/mix\(vec2\(1\.0\),clamp\(v/);
 }
 assert.equal(parseLight({...source,animation:"invalid"}),null);
 assert.equal(parseLight({...source,animation:"steady"}).animation,"steady");
});
test("localized light presets use French metric game distances and keep existing sources unchanged",()=>{
 const source=newLight("x","Test",{kind:"fixed",x:0,y:0});
 for(const system of ["PF2E","DND5E"]){
  const torch=localizedLightPreset(source,"torch",system,"fr");
  assert.deepEqual([torch.unit,torch.bright,torch.outer],["meters",6,12]);
  const lantern=localizedLightPreset(source,"lantern",system,"fr");
  assert.deepEqual([lantern.unit,lantern.bright,lantern.outer],["meters",9,18]);
  const bullseye=localizedLightPreset(source,"hooded",system,"fr");
  assert.deepEqual([bullseye.unit,bullseye.bright,bullseye.outer,bullseye.shape],["meters",18,36,"cone"]);
  assert.deepEqual([localizedLightPreset(source,"torch",system,"en").unit,localizedLightPreset(source,"torch",system,"en").outer],["feet",40]);
 }
 assert.deepEqual([applyRuleLightPreset(source,"DND5E","ruleCandle","fr").bright,applyRuleLightPreset(source,"DND5E","ruleCandle","fr").outer],[1.5,3]);
 assert.equal(applyRuleLightPreset(source,"PF2E","ruleCandle","fr"),null);
 assert.deepEqual([applyRuleLightPreset(source,"DND5E","ruleLamp","fr").bright,applyRuleLightPreset(source,"DND5E","ruleLamp","fr").outer],[4.5,13.5]);
 assert.equal(source.unit,"grid");
 assert.equal(localizedLightPreset(source,"reactor","GENERIC","fr").unit,"meters");
});

import {LIGHT_FX_KINDS,LIGHT_FX_PRESETS,parseLightFx,lightFxSettings,recommendedLightFx,budgetLightFx} from "../src/features/environment/lightFxModel.ts";
test("light special effects are optional, validated and do not alter rule light distances",()=>{
 const base=newLight("fx","Torch",{kind:"fixed",x:0,y:0});
 assert.equal(LIGHT_FX_KINDS.length,20);
 const grid={dpi:100,rawScale:"5 ft"};
 const resolve=l=>resolveLights({v:1,lights:[l]},[],grid,[]).sources;
 for(const kind of LIGHT_FX_KINDS){
  const fx={kind,enabled:true};
  const source=parseLight({...base,fx});
  assert.deepEqual(source.fx,fx);
  assert.ok(LIGHT_FX_PRESETS[kind].radius<=100);
  const lights=resolve(source);
  assert.equal(artificialLightAt(lights,{x:800,y:0}),artificialLightAt(resolve(base),{x:800,y:0}));
  assert.match(lightShader(lights).functions,/vec4 lightFxPattern/);
  assert.match(lightShader(lights).apply,/if\(e0>0\.0\)/);
  assert.equal(lightUniformValues(lights).filter(u=>/^lf[abc]0$/.test(u.name)).length,3);
  assert.doesNotMatch(protectedLightingShader(emptyZones(),lights),/scene\.eval|uniform shader/);
  assert.notEqual(lightGeometryKey(lights),lightGeometryKey(resolve(base)));
 }
 assert.equal(parseLightFx({kind:"embers",enabled:true,radius:101}),null);
 assert.equal(parseLight({...base,fx:{kind:"invalid",enabled:true}}),null);
 assert.equal(parseLightFx({kind:"embers",enabled:true,color:"#xyz"}),null);
 assert.deepEqual(recommendedLightFx("campfire"),{kind:"embers",enabled:false});
 assert.equal(lightFxSettings({kind:"embers",enabled:true},"#abcdef").color,"#abcdef");
 assert.equal(lightFxSettings({kind:"embers",enabled:true,color:"#123456"},"#abcdef").color,"#123456");
 const many=Array.from({length:12},(_,i)=>({...base,id:String(i),fx:{kind:"embers",enabled:true}}));
 assert.equal(budgetLightFx(many,"low",true).filter(l=>l.fx.enabled).length,1);
 assert.equal(budgetLightFx(many,"medium",true).filter(l=>l.fx.enabled).length,3);
 assert.equal(budgetLightFx(many,"high",true).filter(l=>l.fx.enabled).length,12);
 assert.equal(budgetLightFx(many,"high",false).filter(l=>l.fx.enabled).length,0);
 assert.ok(many.every(l=>l.fx.enabled));
 assert.doesNotMatch(lightShader(resolve({...base,fx:{kind:"embers",enabled:false}})).functions,/vec4 lightFxPattern/);
});

import {setLightProjection,lineLightOrigin} from "../src/features/environment/lightModel.ts";
import {lightGuidePoints} from "../src/features/environment/lightHandleModel.ts";
test("wall lights illuminate only the forward half-plane and use native 180 degree emitters",()=>{
 const base=newLight("wall","Wall",{kind:"fixed",x:0,y:0}),wall=parseLight(setLightProjection(base,"wall")),grid={dpi:100,rawScale:"5 ft"};
 assert.equal(wall.projection,"wall");assert.equal(wall.coneAngle,180);
 assert.equal(parseLight({...wall,coneAngle:90}),null);
 const resolved=resolveLights({v:1,lights:[wall]},[],grid,[]).sources;
 assert.equal(artificialLightAt(resolved,{x:0,y:-100}),"bright");
 assert.equal(artificialLightAt(resolved,{x:0,y:100}),"dark");
 assert.equal(planNativeEmitters({v:1,lights:[wall]},[],grid)[0].angle,180);
 const guide=lightGuidePoints({source:wall,position:{x:0,y:0},rotation:0,grid},100);
 assert.ok(guide.every(p=>p.y<=1e-8));
});
test("linear source has bounded capsule geometry, adjustable handles and real illumination",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("tube","Tube",{kind:"fixed",x:0,y:0});
 const line=parseLight({...setLightProjection(base,"line"),length:4,bright:1,outer:2,direction:90});
 assert.equal(line.decorative,undefined);
 assert.ok(parseLight({...line,decorative:undefined}));
 assert.equal(parseLight({...line,length:0}),null);
 assert.equal(parseLight({...line,anchor:{kind:"shape",itemId:"x"}}),null);
 const wall={a:{x:350,y:-100},b:{x:350,y:100},oneSided:false};
 const result=resolveLights({v:1,lights:[line]},[],grid,[wall]).sources;
 assert.equal(result[0].lineHalfLength,200);assert.equal(result[0].segments.length,1);
 assert.ok(Math.abs(lineLightOrigin({x:0,y:0},90,200,{x:400,y:50}).x-200)<1e-8);
 assert.ok(Math.abs(lineLightOrigin({x:0,y:0},90,200,{x:100,y:50}).x-100)<1e-8);
 assert.equal(artificialLightAt(result,{x:0,y:0}),"bright");
 assert.equal(planNativeEmitters({v:1,lights:[line]},[],grid).length,1);
 assert.match(lightShader(result).functions,/lineLightOrigin\(lp0.xy,la0.xy,ll0,p\)/);
 assert.equal(lightUniformValues(result).find(u=>u.name==="ll0").value,200);
 const snapshot={source:line,position:{x:0,y:0},rotation:0,grid};
 assert.ok(lightHandles(snapshot).some(h=>h.kind==="length"));
 assert.equal(editLightHandle(snapshot,"length",{x:300,y:0}).length,6);
 const points=lightGuidePoints(snapshot,200);
 assert.ok(Math.abs(Math.max(...points.map(p=>p.x))-400)<1e-8);
 const fx={...line,fx:{kind:"electricArcs",enabled:true,radius:50}};
 const fxSnapshot={...snapshot,source:fx};
 assert.ok(lightHandles(fxSnapshot).some(h=>h.kind==="fx"));
 assert.equal(editLightHandle(fxSnapshot,"fx",{x:0,y:50}).fx.radius,25);
 const normal=applyLightPreset(line,"torch");
 assert.equal(normal.projection,undefined);assert.equal(normal.length,undefined);
 assert.deepEqual(parseLight(normal),normal);
});

import {beamOffset,beamSpot,defaultBeamMotion,parseBeamMotion} from "../src/features/environment/lightBeamMotion.ts";
test("rotating and search beams have bounded motion and real illumination",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("beam","Beam",{kind:"fixed",x:0,y:0});
 const lighthouse=parseLight(setLightProjection(base,"rotatingBeam"));
 const search=parseLight(setLightProjection(base,"searchBeam"));
 assert.equal(lighthouse.decorative,undefined);assert.equal(search.decorative,undefined);
 assert.equal(lighthouse.shape,"cone");assert.equal(search.beamMotion.mode,"sweep");
 assert.ok(parseLight({...search,decorative:undefined}));
 assert.equal(parseLight({...search,anchor:{kind:"shape",itemId:"x"}}),null);
 assert.equal(parseLight({...search,beamMotion:{...search.beamMotion,speed:91}}),null);
 assert.equal(parseBeamMotion({...defaultBeamMotion("rotatingBeam"),mode:"sweep"},"rotatingBeam"),null);
 assert.equal(beamOffset(lighthouse.beamMotion,1),24);
 assert.equal(beamOffset({...lighthouse.beamMotion,reverse:true},1),336);
 assert.equal(beamOffset(search.beamMotion,100,true),0);
 for(const mode of ["sweep","wander"]){
  const m={...search.beamMotion,mode};
  for(let i=0;i<1000;i++)assert.ok(Math.abs(beamOffset(m,i/10))<=m.arc/2+1e-8);
 }
 const spot=beamSpot(100,{...search.beamMotion,reach:95,spot:35});
 assert.equal(spot.radius,35);assert.equal(spot.distance,65);
 const frame=resolveLights({v:1,lights:[lighthouse,search]},[],grid,[]);
 assert.equal(frame.sources.length,2);
 assert.equal(artificialLightAt(frame.sources,{x:0,y:-100},{seconds:0,frozen:true}),"bright");
 assert.equal(planNativeEmitters({v:1,lights:[lighthouse,search]},[],grid).length,2);
 const shader=lightShader(frame.sources);
 assert.match(shader.functions,/movingBeamAxis\(la0.xy,lbm0,time\)/);
 assert.match(shader.functions,/strength=max\(strength\*0.42\*shaftEnd,spot\*shadow\)/);
 assert.match(shader.functions,/spotDistance=min\(outer\*lbs1.y,outer-spotRadius\)/);
 assert.equal(lightUniformValues(frame.sources).find(u=>u.name==="lbm0").value.x,0);
 assert.equal(lightUniformValues(frame.sources).find(u=>u.name==="lbm1").value.x,1);
 assert.equal(lightUniformValues([{...frame.sources[0],motionFrozen:true}]).find(u=>u.name==="lbm0").value.y,0);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),frame.sources),/scene\.eval|uniform shader/);
 const plain=applyLightPreset(search,"torch");
 assert.equal(plain.projection,undefined);assert.equal(plain.beamMotion,undefined);
 assert.deepEqual(parseLight(plain),plain);
});

import {diskLightOrigin,GLASS_PALETTES,GLASS_COLORS} from "../src/features/environment/lightAreaModel.ts";
test("extended hearth and stained glass sources illuminate their bounded fields",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("area","Area",{kind:"fixed",x:0,y:0});
 const hearth=parseLight({...setLightProjection(base,"hearth"),length:4,bright:2,outer:3});
 const window=parseLight({...setLightProjection({...base,id:"window"},"windowBeam"),length:6,bright:2,outer:3,glass:"cathedral"});
 assert.equal(hearth.decorative,undefined);assert.equal(window.decorative,undefined);
 assert.equal(window.coneAngle,180);assert.equal(window.color,"#ffffff");
 assert.equal(parseLight({...window,coneAngle:90}),null);
 assert.equal(parseLight({...window,glass:"invalid"}),null);
 assert.equal(parseLight({...hearth,decorative:undefined}).decorative,undefined);
 assert.ok(parseLight({...window,decorative:undefined}));
 assert.equal(parseLight({...hearth,length:0}),null);
 assert.equal(parseLight({...base,glass:"ice"}),null);
 assert.deepEqual(diskLightOrigin({x:0,y:0},200,{x:300,y:0}),{x:200,y:0});
 assert.deepEqual(diskLightOrigin({x:0,y:0},200,{x:100,y:0}),{x:100,y:0});
 const wall={a:{x:450,y:-50},b:{x:450,y:50},oneSided:false};
 const scene={v:1,lights:[hearth,window]},frame=resolveLights(scene,[],grid,[wall]);
 assert.equal(frame.sources.length,2);
 assert.equal(frame.sources[0].areaRadius,200);
 assert.equal(frame.sources[1].lineHalfLength,300);
 assert.ok(frame.sources.every(l=>l.segments.length===1));
 assert.equal(artificialLightAt(frame.sources,{x:0,y:0}),"bright");
 assert.equal(planNativeEmitters(scene,[],grid).length,2);
 const shader=lightShader(frame.sources);
 assert.match(shader.functions,/diskLightOrigin\(lp0.xy,lar0,p\)/);
 assert.match(shader.functions,/lineLightOrigin\(lp1.xy,vec2\(-la1.y,la1.x\),ll1,p\)/);
 assert.match(shader.functions,/rayWall\(lp0.xy,p/);
 assert.match(shader.apply,/glassColor\(/);
 assert.equal(lightUniformValues(frame.sources).find(u=>u.name==="lar0").value,200);
 assert.equal(lightUniformValues(frame.sources).filter(u=>/^lg[ABC]1$/.test(u.name)).length,3);
 assert.equal(GLASS_PALETTES.length,5);assert.equal(GLASS_COLORS.cathedral.length,3);
 const h={source:hearth,position:{x:0,y:0},rotation:0,grid},w={...h,source:window};
 assert.ok(Math.abs(Math.max(...lightGuidePoints(h,300).map(p=>p.x))-500)<1e-8);
 assert.ok(lightGuidePoints(w,300).every(p=>p.y<=1e-8));
 assert.equal(editLightHandle(h,"outer",{x:600,y:0}).outer,4);
 assert.equal(editLightHandle(w,"length",{x:400,y:0}).length,8);
 assert.equal(editLightHandle(w,"outer",{x:0,y:-400}).outer,4);
 assert.ok(lightHandles(h).some(x=>x.kind==="length"));
 assert.ok(lightHandles(w).some(x=>x.kind==="length"));
 const plain=applyLightPreset(window,"torch");
 assert.equal(plain.glass,undefined);assert.equal(plain.length,undefined);
 assert.deepEqual(parseLight(plain),plain);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),frame.sources),/scene\.eval|uniform shader/);
});

import {GRAPHIC_PRESETS,applyGraphicPreset,lightGlyph} from "../src/features/environment/lightGraphicPresets.ts";
import {saveLightGroup,deleteLightGroup,toggleLightGroup,groupLightState} from "../src/features/environment/lightGroupModel.ts";
import {planLightVision} from "../src/features/environment/nativeLightVisionModel.ts";
test("graphic presets include shapes, matching glyphs, and decimal extended handles",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("p","Preset",{kind:"fixed",x:0,y:0});
 for(const key of GRAPHIC_PRESETS){
  const next=applyGraphicPreset(base,key,"PF2E","fr");assert.ok(parseLight(next),key);assert.equal(next.unit,"meters");
 }
 const neon=applyGraphicPreset(base,"neon","PF2E","fr"),wall=applyGraphicPreset(base,"wallTorch","PF2E","fr");
 assert.equal(neon.projection,"line");assert.equal(lightGlyph(neon),"line");
 assert.equal(wall.projection,"wall");assert.equal(lightGlyph(wall),"wall");assert.ok(wall.length>0);
 const snapshot={source:{...wall,unit:"grid",length:3.2},position:{x:0,y:0},rotation:0,grid};
 assert.equal(lightHandles(snapshot).filter(h=>h.kind==="length"||h.kind==="lengthStart").length,2);
 assert.equal(editLightHandle(snapshot,"lengthStart",{x:-175,y:0}).length,3.5);
 assert.equal(parseLight({...wall,bright:2.3,outer:5.7,length:1.9}).outer,5.7);
 assert.equal(planNativeEmitters({v:1,lights:[wall]},[],grid).length,1);
 assert.equal(resolveLights({v:1,lights:[wall]},[],grid,[]).sources.length,1);
});
test("light groups survive serialization and switch atomically without deleting members",()=>{
 const a=newLight("a","A",{kind:"fixed",x:0,y:0}),b={...a,id:"b",enabled:false};
 const g={id:"room",name:"Room",members:["a","b"]};
 const scene=saveLightGroup({v:1,lights:[a,b]},g,null);
 assert.deepEqual(parseLights(scene),scene);
 assert.equal(groupLightState(scene,g).state,"mixed");
 const off=toggleLightGroup(scene,g,false);assert.ok(off.lights.every(l=>!l.enabled));
 assert.ok(toggleLightGroup(off,g,true).lights.every(l=>l.enabled));
 assert.equal(toggleLightGroup(scene,{...g,name:"stale"},false),null);
 assert.equal(deleteLightGroup(scene,g).lights.length,2);
 assert.deepEqual(parseLights({...scene,lights:[a]}).groups[0].members,["a"]);
});
test("direct light vision is opt-in and viewer scoped, with bounded native primary plans",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("vision","Vision",{kind:"fixed",x:0,y:0});
 const gm={...base,vision:"gm"},all={...base,id:"all",vision:"all"},scene={v:1,lights:[gm,all]};
 assert.ok(parseLight(gm));assert.equal(planLightVision(scene,grid,false,true,8).length,1);
 assert.equal(planLightVision(scene,grid,true,true,8).length,2);
 assert.equal(planLightVision(scene,grid,true,false,8).length,0);
 assert.equal(planLightVision(scene,grid,true,true,1).length,1);
 assert.equal(planLightVision({v:1,lights:[{...gm,enabled:false}]},grid,true,true,8).length,0);
 assert.ok(parseLight({...gm,anchor:{kind:"token",itemId:"t"}}));
 assert.equal(parseLight({...gm,anchor:{kind:"shape",itemId:"t"}}),null);
 assert.equal(parseLight({...gm,walls:false}),null);
 assert.ok(parseLight({...setLightProjection(base,"line"),vision:"all"}));
 const p=planLightVision(scene,grid,true,true,8)[0];
 assert.equal(p.fixed,true);assert.equal(p.lightType,"PRIMARY");assert.ok(p.radius<=1200);
});

test("carried light vision follows its carrier and never grants another player owner-only sight",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("carry","Carried",{kind:"token",itemId:"t"});
 const owner={...base,vision:"owner"},gmOnly={...base,id:"gm",vision:"gm"},all={...base,id:"all",vision:"all"};
 const scene={v:1,lights:[owner,gmOnly,all]},carrier={id:"t",position:{x:200,y:300},rotation:45,visible:true,playerId:"alice"};
 const plan=(gm,viewer,carriers=[carrier],s=scene)=>planLightVision(s,grid,gm,true,12,undefined,carriers,viewer);
 assert.equal(plan(false,"alice").length,2);
 assert.equal(plan(false,"bob").length,1);
 assert.equal(plan(true,"gm").length,3);
 assert.equal(plan(false,"alice",[]).length,0);
 assert.equal(plan(false,"alice",[{...carrier,hidden:true}]).length,0);
 assert.equal(plan(false,"alice",[{...carrier,visible:false}]).length,0);
 assert.equal(plan(false,"alice",[{...carrier,playerId:"bob"}]).length,1);
 assert.equal(plan(false,"alice",[{...carrier,playerId:undefined}],{v:1,lights:[owner]}).length,0);
 assert.equal(plan(false,undefined,[carrier],{v:1,lights:[owner]}).length,0);
 assert.equal(parseLight({...owner,anchor:{kind:"fixed",x:0,y:0}}),null);
 assert.ok(parseLight(owner));
 const first=plan(false,"alice")[0],moved=plan(false,"alice",[{...carrier,position:{x:400,y:500},rotation:90}])[0];
 assert.equal(first.tokenId,"t");assert.equal(first.fixed,undefined);
 assert.deepEqual(moved.position,{x:400,y:500});assert.equal(moved.rotation,90);
 assert.equal(first.signature,moved.signature);
 assert.ok(plan(false,"alice").every(p=>p.lightType==="PRIMARY"));
});
test("magic and holographic graphic presets have distinct geometry, animations, icons and optional effects",()=>{
 const base=newLight("magic","Magic",{kind:"fixed",x:0,y:0});
 assert.equal(GRAPHIC_PRESETS.length,29);
 const make=key=>applyGraphicPreset(base,key,"PF2E","fr");
 for(const key of ["arcaneCrystal","sacredAltar","necroticRune","portal","holographicConsole","holographicProjector","energyBarrier","alienSpore"]){
  const light=make(key);assert.ok(parseLight(light),key);assert.equal(light.day,true);assert.equal(light.fx.enabled,true);assert.equal(light.unit,"meters");
 }
 const crystal=make("arcaneCrystal"),portal=make("portal"),holo=make("holographicConsole"),projector=make("holographicProjector"),barrier=make("energyBarrier");
 assert.equal(lightGlyph(crystal),"crystal");assert.equal(crystal.fx.kind,"magicRays");
 assert.equal(portal.projection,"hearth");assert.equal(lightGlyph(portal),"portal");assert.equal(portal.fx.kind,"runes");
 assert.equal(holo.projection,"line");assert.equal(lightGlyph(holo),"hologram");
 assert.equal(projector.projection,"windowBeam");assert.equal(projector.fx.kind,"hologram");
 assert.equal(barrier.projection,"line");assert.equal(barrier.fx.kind,"energyField");
 assert.equal(make("sacredAltar").fx.kind,"divineRays");
 assert.equal(make("necroticRune").fx.kind,"necroticMist");
 assert.equal(make("alienSpore").fx.kind,"spores");
 assert.equal(applyGraphicPreset({...base,fx:{kind:"embers",enabled:true}},"portal","PF2E","fr").fx.kind,"runes");
});

import {planExtendedLightVision} from "../src/features/environment/nativeExtendedLightVision.ts";
test("fixed extended vision is opt-in, bounded by nominal geometry and conservative around walls",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("extended","Extended",{kind:"fixed",x:0,y:0});
 const line=parseLight({...setLightProjection(base,"line"),length:4,bright:1,outer:2,unit:"grid",direction:90,vision:"all"});
 const wall=parseLight({...setLightProjection(base,"wall"),length:4,bright:1,outer:2,unit:"grid",decorative:true,vision:"gm"});
 const window=parseLight({...setLightProjection(base,"windowBeam"),length:4,bright:1,outer:2,unit:"grid",vision:"all"});
 const hearth=parseLight({...setLightProjection(base,"hearth"),length:4,bright:1,outer:2,unit:"grid",vision:"all"});
 assert.ok(line&&wall&&window&&hearth);
 const plans=planExtendedLightVision(line,grid,[],12);
 assert.equal(plans.length,3);assert.ok(plans.every(p=>p.fixed&&p.lightType==="PRIMARY"&&p.radius===200&&p.angle===360));
 assert.ok(Math.abs(plans[1].position.x-200)<1e-8);
 assert.equal(planExtendedLightVision(hearth,grid,[],12).length,9);
 assert.equal(planExtendedLightVision(line,grid,[],1).length,1);
 assert.ok(planExtendedLightVision(line,grid,[],12,90).every(p=>p.radius===90));
 for(const source of [wall,window]){
  assert.ok(planExtendedLightVision(source,grid,[],12).every(p=>p.angle===180&&p.rotation===0));
  const behind={a:{x:-500,y:0},b:{x:500,y:0},oneSided:false};
  assert.equal(planExtendedLightVision(source,grid,[behind],12).length,3);
 }
 const obstacle={a:{x:80,y:-500},b:{x:80,y:500},oneSided:false};
 const restricted=planExtendedLightVision(line,grid,[obstacle],12);
 assert.equal(restricted.length,2);assert.ok(restricted.every(p=>p.radius===200&&p.position.x<=0));
 assert.deepEqual(planExtendedLightVision(line,grid,null,12),[]);
 assert.deepEqual(planExtendedLightVision({...line,enabled:false},grid,[],12),[]);
 assert.deepEqual(planExtendedLightVision(line,grid,[{a:{x:0,y:-10},b:{x:0,y:10},oneSided:false}],12),[]);
 assert.ok(parseLight({...line,anchor:{kind:"token",itemId:"t"}}));
 assert.equal(parseLight({...line,vision:"owner"}),null);
 assert.equal(parseLight({...line,walls:false}),null);
 assert.equal(parseLight({...line,zoneId:"zone"}),null);
 assert.ok(parseLight({...setLightProjection(base,"rotatingBeam"),vision:"all"}));
 const scene={v:1,lights:[line,wall]};
 assert.equal(planLightVision(scene,grid,false,true,12,undefined,[],"p",[]).length,3);
 assert.equal(planLightVision(scene,grid,true,true,12,undefined,[],"gm",[]).length,6);
 assert.equal(planLightVision(scene,grid,true,true,2,undefined,[],"gm",[]).length,2);
 assert.equal(planLightVision(scene,grid,true,true,12).length,0);
 assert.equal(planLightVision(scene,grid,true,false,12,undefined,[],"gm",[]).length,0);
 assert.equal(planNativeEmitters(scene,[],grid).length,2);
});

import {planMovingLightVision,movingVisionClock,movingVisionTag,movingBeamVisualKey,syncMovingBeamVisual,MOVING_VISION_INTERVAL} from "../src/features/environment/nativeMovingLightVision.ts";
test("moving source vision is fixed-anchor opt-in and follows only the current shaft and safe spot",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("beam-vision","Beam",{kind:"fixed",x:0,y:0});
 const lighthouse=parseLight({...setLightProjection(base,"rotatingBeam"),unit:"grid",bright:4,outer:8,vision:"all",direction:0});
 const search=parseLight({...setLightProjection({...base,id:"search-vision"},"searchBeam"),unit:"grid",bright:4,outer:8,vision:"gm",direction:0});
 assert.ok(lighthouse&&search);
 const a=planMovingLightVision(lighthouse,grid,[],2,0,false),b=planMovingLightVision(lighthouse,grid,[],2,1,false);
 assert.equal(a.length,1);assert.equal(b.length,1);assert.equal(a[0].rotation,0);assert.equal(b[0].rotation,24);
 assert.equal(b[0].angle,lighthouse.coneAngle);assert.ok(b[0].innerAngle<b[0].angle);assert.equal(b[0].radius,800);
 assert.equal(planMovingLightVision(lighthouse,grid,[],2,1,true)[0].rotation,0);
 assert.equal(planMovingLightVision(lighthouse,grid,null,2,1,false).length,0);
 assert.equal(planMovingLightVision({...lighthouse,enabled:false},grid,[],2,1,false).length,0);
 assert.equal(planMovingLightVision({...lighthouse,vision:undefined},grid,[],2,1,false).length,0);
 assert.ok(parseLight({...lighthouse,anchor:{kind:"token",itemId:"t"}}));
 assert.equal(parseLight({...lighthouse,vision:"owner"}),null);
 const spot=planMovingLightVision(search,grid,[],2,0,false);
 assert.equal(spot.length,2);assert.equal(movingVisionTag(spot[1].signature).part,"spot");
 assert.equal(spot[1].angle,360);assert.equal(spot[1].falloff,.18);assert.ok(Math.hypot(spot[1].position.x,spot[1].position.y)+spot[1].radius<800);
 const wall={a:{x:-100,y:-100},b:{x:100,y:-100},oneSided:false};
 assert.equal(planMovingLightVision(search,grid,[wall],2,0,false).length,1);
 assert.equal(planMovingLightVision({...search,animation:"breathe",animationStrength:100},grid,[],2,0,false).length,1);
 assert.equal(planMovingLightVision(search,grid,[],2,0,false,100).length,1);
 assert.equal(planMovingLightVision(search,grid,[],1,0,false).length,1);
 const scene={v:1,lights:[lighthouse,search,{...lighthouse,id:"third"},{...lighthouse,id:"fourth"}]},motion={seconds:1,frozen:false};
 assert.equal(planLightVision(scene,grid,false,true,12,undefined,[],"p",[],motion).length,2);
 assert.equal(planLightVision(scene,grid,true,true,12,undefined,[],"gm",[],motion).length,3);
 assert.equal(planLightVision(scene,grid,true,true,1,undefined,[],"gm",[],motion).length,1);
 assert.equal(planLightVision(scene,grid,true,false,12,undefined,[],"gm",[],motion).length,0);
 assert.equal(planLightVision(scene,grid,true,true,12,undefined,[],"gm",[]).length,0);
 assert.equal(planNativeEmitters(scene,[],grid).length,4);
 assert.equal(MOVING_VISION_INTERVAL,200);
 assert.equal(movingVisionClock(1767225600201),movingVisionClock(1767225600399));
});
test("moving native beams reuse only matching owned sources; visual orientation follows observed shaft",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("beam-reuse","Beam",{kind:"fixed",x:0,y:0});
 const source=parseLight({...setLightProjection(base,"rotatingBeam"),unit:"grid",bright:4,outer:8,vision:"all",direction:0});
 const a=planMovingLightVision(source,grid,[],1,0,false)[0],b=planMovingLightVision(source,grid,[],1,1,false)[0];
 const item={id:"owned-beam",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_PLAYER_OWNER]:a.signature},position:a.position,rotation:a.rotation,visible:true,lightType:"PRIMARY",zIndex:0,attenuationRadius:a.radius,sourceRadius:0,falloff:a.falloff??0,innerAngle:a.innerAngle??a.angle,outerAngle:a.angle,disableAutoZIndex:true};
 assert.deepEqual(reconcileMovingPlayerLights([item],[b]),{add:[],update:[{id:item.id,previousSignature:a.signature,plan:b}],remove:[]});
 assert.deepEqual(reconcileMovingPlayerLights([item],[]),{add:[],update:[],remove:[item.id]});
 const changed=planMovingLightVision({...source,vision:"gm"},grid,[],1,1,false)[0];
 assert.deepEqual(reconcileMovingPlayerLights([item],[changed]),{add:[changed],update:[],remove:[item.id]});
 const actual={...item,rotation:b.rotation,metadata:{[NATIVE_PLAYER_OWNER]:b.signature}};
 const resolved=resolveLights({v:1,lights:[source]},[],grid,[]).sources[0];
 assert.equal(syncMovingBeamVisual(resolved,source,[actual]).direction,b.rotation);
 assert.equal(syncMovingBeamVisual(resolved,source,[actual]).motionFrozen,true);
 assert.equal(syncMovingBeamVisual(resolved,{...source,vision:"gm"},[actual]),resolved);
 assert.equal(syncMovingBeamVisual(resolved,source,[{...actual,rotation:0}]),resolved);
 assert.equal(syncMovingBeamVisual(resolved,source,[]),resolved);
 assert.notEqual(movingBeamVisualKey([item]),movingBeamVisualKey([actual]));
});

import {requiresVisualProjection,lightVisionEligible} from "../src/features/environment/lightModel.ts";
import {directVisionCounts} from "../src/features/environment/nativeLightVisionModel.ts";
import {budgetLightFrame} from "../src/features/environment/lightFxModel.ts";
test("mechanical lighting and explicit source vision are independent",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("plain","Plain",{kind:"fixed",x:0,y:0});
 const decorative=parseLight({...base,decorative:true,vision:"gm"});
 assert.ok(decorative);assert.equal(lightVisionEligible(decorative),true);
 assert.equal(planNativeEmitters({v:1,lights:[decorative]},[],grid).length,1);
 assert.equal(artificialLightAt(resolveLights({v:1,lights:[decorative]},[],grid,[]).sources,{x:0,y:0}),"bright");
 assert.equal(planLightVision({v:1,lights:[decorative]},grid,true,true,8).length,1);
 assert.equal(planLightVision({v:1,lights:[decorative]},grid,false,true,8).length,0);
 const line=parseLight({...setLightProjection({...base,id:"line"},"line"),vision:"all"});
 const beam=parseLight({...setLightProjection({...base,id:"beam"},"searchBeam"),vision:"all"});
 assert.equal(requiresVisualProjection(line),true);assert.equal(requiresVisualProjection(beam),true);
 assert.equal(requiresVisualProjection(base),false);
 const scene={v:1,lights:[decorative,line,beam]};
 const plans=planLightVision(scene,grid,true,true,12,undefined,[],"gm",[],{seconds:0,frozen:false});
 const counts=directVisionCounts(plans);
 assert.equal(counts.plain,1);assert.equal(counts.line,3);assert.ok(counts.beam>=1);
 assert.equal(Object.keys(directVisionCounts([])).length,0);
 assert.equal(planLightVision(scene,grid,true,false,12).length,0);
});
test("local lighting quality limits expensive FX and soft shadows without changing rules or saved data",()=>{
 const base={...newLight("quality","Quality",{kind:"fixed",x:0,y:0}),segments:Array.from({length:13},()=>({})),shadowSoftness:80,fx:{kind:"smoke",enabled:true,density:80}};
 const many=[base,{...base,id:"b"},{...base,id:"c"}];
 const low=budgetLightFrame(many,"low",true),medium=budgetLightFrame(many,"medium",true),high=budgetLightFrame(many,"high",true);
 assert.equal(low.filter(l=>l.fx.enabled).length,1);
 assert.equal(low[0].fx.density,52);assert.equal(medium[0].fx.density,68);
 assert.equal(low[0].shadowSoftness,0);assert.equal(medium[0].shadowSoftness,0);
 assert.equal(high[0],base);assert.equal(high[0].shadowSoftness,80);
 assert.equal(low[0].outer,base.outer);assert.equal(low[0].walls,base.walls);
 assert.equal(base.fx.density,80);assert.equal(base.shadowSoftness,80);
 assert.equal(budgetLightFrame([{...base,fx:{...base.fx,density:0}}],"high",true)[0].fx.enabled,false);
 assert.equal(budgetLightFrame(many,"high",false).filter(l=>l.fx.enabled).length,0);
});

import {GRAPHIC_FAMILIES,FX_FAMILIES,defaultLightListFilter,filteredLights,lightListCounts,normalizeLightSearch} from "../src/features/environment/lightCatalogModel.ts";
test("light catalog families cover every preset exactly once",()=>{
 const graphics=Object.values(GRAPHIC_FAMILIES).flat(),effects=Object.values(FX_FAMILIES).flat();
 assert.equal(graphics.length,GRAPHIC_PRESETS.length);
 assert.deepEqual([...graphics].sort(),[...GRAPHIC_PRESETS].sort());
 assert.equal(effects.length,LIGHT_FX_KINDS.length);
 assert.deepEqual([...effects].sort(),[...LIGHT_FX_KINDS].sort());
});
test("light workspace filters use actual operating state, groups and accent-insensitive search",()=>{
 const a={...newLight("a","Éclairage mural",{kind:"fixed",x:0,y:0}),day:true};
 const b={...newLight("b","Torche",{kind:"fixed",x:0,y:0}),day:false};
 const d={...newLight("d","Néon",{kind:"fixed",x:0,y:0}),enabled:false};
 const scene={v:1,lights:[a,b,d],groups:[{id:"room",name:"Entrée",members:["a","b"]}]};
 const f=defaultLightListFilter(),ids=items=>items.map(l=>l.id);
 assert.deepEqual(lightListCounts(scene,true),{on:1,standby:1,off:1});
 assert.deepEqual(lightListCounts(scene,false),{on:2,standby:0,off:1});
 assert.deepEqual(ids(filteredLights(scene,{...f,query:"ECLAIRAGE"},true)),["a"]);
 assert.deepEqual(ids(filteredLights(scene,{...f,query:"entree"},true)),["a","b"]);
 assert.deepEqual(ids(filteredLights(scene,{...f,state:"standby",group:"id:room"},true)),["b"]);
 assert.deepEqual(ids(filteredLights(scene,{...f,group:"ungrouped"},true)),["d"]);
 assert.deepEqual(ids(filteredLights(scene,{...f,group:"id:missing"},true)),[]);
 assert.deepEqual(ids(filteredLights(scene,{...f,query:"laser"},true,l=>l.id==="d"?"Laser":"")),["d"]);
 assert.equal(normalizeLightSearch("  ÉTÉ  "),"ete");
 assert.equal(scene.lights.length,3);assert.equal(scene.groups[0].members.length,2);
});

test("special effects are emitted in the local shape frame and remain masked by the light field",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("fx-shape","FX",{kind:"fixed",x:20,y:30});
 const make=kind=>parseLight({...setLightProjection(base,kind),fx:{kind:"embers",enabled:true,radius:70,speed:45,density:80,size:30,intensity:90}});
 const inputs=[make("circle"),make("cone"),make("line"),make("hearth"),make("windowBeam"),make("rotatingBeam"),make("searchBeam")];
 for(const input of inputs){
  assert.ok(input);
  const scene={v:1,lights:[input]},sources=resolveLights(scene,[],grid,[]).sources,shader=lightShader(sources);
  assert.equal(sources.length,1);
  assert.match(shader.functions,/vec2 fxSpawn/);
  assert.match(shader.functions,/vec2 fxHeading/);
  assert.match(shader.functions,/fxLife\(age\)/);
  assert.match(shader.functions,/for\(int j=0;j<24;j\+\+\)/);
  assert.match(shader.functions,/if\(r>=1\.0\|\|density<=0\.0\)return vec4\(0\.0\)/);
  assert.match(shader.apply,/if\(e0>0\.0\)/);
  assert.match(shader.apply,/fxFrame\(\(coord-lp0.xy\)\/fr0,fa0\)/);
  assert.match(shader.apply,/fxRadiance/);
  assert.match(shader.apply,/sqrt\(e0\)/);
  assert.doesNotMatch(protectedLightingShader(emptyZones(),sources),/scene\.eval|uniform shader/);
  assert.equal(artificialLightAt(sources,{x:20,y:30}),artificialLightAt(resolveLights({v:1,lights:[{...input,fx:undefined}]},[],grid,[]).sources,{x:20,y:30}));
 }
 const apply=i=>lightShader(resolveLights({v:1,lights:[inputs[i]]},[],grid,[]).sources).apply;
 assert.match(apply(0),/lightFxPattern\(fp0,fq0,0\.0,0\.0/);
 assert.match(apply(2),/lightFxPattern\(fp0,fq0,1\.0,ll0\/fr0/);
 assert.match(apply(3),/lightFxPattern\(fp0,fq0,2\.0,lar0\/fr0/);
 assert.match(apply(4),/lightFxPattern\(fp0,fq0,3\.0,ll0\/fr0/);
 assert.match(apply(4),/lineLightOrigin\(lp0.xy,vec2\(-la0.y,la0.x\),ll0,coord\)/);
 assert.match(apply(5),/fa0=movingBeamAxis\(la0.xy,lbm0,time\)/);
 assert.match(apply(6),/fa0=movingBeamAxis\(la0.xy,lbm0,time\)/);
 const wall=parseLight({...setLightProjection(base,"wall"),length:3,decorative:true,fx:{kind:"magicRays",enabled:true}});
 assert.match(lightShader(resolveLights({v:1,lights:[wall]},[],grid,[]).sources).apply,/lightFxPattern\(fp0,fq0,3\.0,ll0\/fr0/);
});
test("all twenty special effects retain distinct shader identifiers and zero speed freezes emission time",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("fx-style","FX",{kind:"fixed",x:0,y:0});
 for(const [index,kind] of LIGHT_FX_KINDS.entries()){
  const source=parseLight({...base,fx:{kind,enabled:true,speed:0}});
  const sources=resolveLights({v:1,lights:[source]},[],grid,[]).sources;
  const u=lightUniformValues(sources);
  assert.equal(u.find(x=>x.name==="lfa0").value.x,index);
  assert.equal(Math.abs(u.find(x=>x.name==="lfb0").value.y),0);
 }
 const noFx=lightShader(resolveLights({v:1,lights:[base]},[],grid,[]).sources);
 assert.doesNotMatch(noFx.functions,/fxParticles/);
 assert.match(noFx.apply,/vec3 fxRadiance=vec3\(0\.0\)/);
});

test("fine light particles cool, trail and extinguish without changing the mechanical light",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("optics","Optics",{kind:"fixed",x:0,y:0});
 for(const kind of ["embers","sparks","ash","smoke","mist","fireflies","beamDust"]){
  const light=parseLight({...base,fx:{kind,enabled:true,density:90,size:40,intensity:90}});
  const sources=resolveLights({v:1,lights:[light]},[],grid,[]).sources;
  const shader=lightShader(sources);
  assert.match(shader.functions,/vec3 fxCoolingColor/);
  assert.match(shader.functions,/floor\(cycle\)/);
  assert.match(shader.functions,/fxSegmentDistance\(p,previous,center\)/);
  assert.match(shader.functions,/vec4 fxSmoke/);
  assert.match(shader.functions,/float alpha=1\.0-exp\(-depth\)/);
  assert.match(shader.apply,/fxExtinction=1\.0-/);
  assert.match(shader.apply,/0\.62\*fxRadiance-vec3\(0\.42\*fxExtinction\)/);
  assert.match(shader.apply,/lfb0\.z\*sqrt\(e0\)/);
  assert.doesNotMatch(protectedLightingShader(emptyZones(),sources),/scene\.eval|uniform shader/);
  assert.deepEqual(planNativeEmitters({v:1,lights:[light]},[],grid),planNativeEmitters({v:1,lights:[base]},[],grid));
 }
 const stored={...base,fx:{kind:"embers",enabled:true,density:35,size:20,intensity:40}};
 assert.deepEqual(parseLight(stored).fx,stored.fx);
});

import {lightFxAirVector,lightFxAirflow} from "../src/features/environment/lightFxModel.ts";
test("light FX currents are optional, local, validated and independent of vision",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("air","Air",{kind:"fixed",x:0,y:0});
 const fx={kind:"smoke",enabled:true,airStrength:80,airDirection:90,turbulence:65};
 assert.deepEqual(parseLightFx(fx),fx);
 assert.equal(parseLightFx({...fx,airDirection:360}).airDirection,0);
 assert.equal(parseLightFx({...fx,airDirection:361}),null);
 assert.equal(parseLightFx({...fx,airStrength:-1}),null);
 assert.equal(parseLightFx({...fx,turbulence:101}),null);
 assert.equal(parseLightFx({...fx,turbulence:NaN}),null);
 assert.equal(lightFxAirflow("smoke"),true);assert.equal(lightFxAirflow("magicRays"),false);
 const air=lightFxAirVector(fx);assert.ok(Math.abs(air.x-.8)<1e-8);assert.ok(Math.abs(air.y)<1e-8);assert.equal(air.z,.65);
 assert.deepEqual(lightFxAirVector({...fx,airDirection:0}),{x:0,y:.8,z:.65});
 assert.equal(lightFxAirVector({...fx,kind:"magicRays"}).x,0);
 const old=parseLightFx({kind:"embers",enabled:true});assert.deepEqual(old,{kind:"embers",enabled:true});assert.equal(lightFxAirVector(old).z,.5);
 const light=parseLight({...base,fx}),sources=resolveLights({v:1,lights:[light]},[],grid,[]).sources;
 assert.deepEqual(lightUniformValues(sources).find(u=>u.name==="lfd0").value,air);
 const shader=lightShader(sources);
 assert.match(shader.declarations,/uniform vec3 lfd0/);
 assert.match(shader.functions,/vec2 fxAirDrift/);
 assert.match(shader.functions,/fxAirDrift\(start,previousAge,born/);
 assert.match(shader.functions,/float fine=lightFxNoise/);
 assert.match(shader.functions,/float transmission=exp\(-opticalPath\*1\.65\)/);
 assert.match(shader.functions,/for\(int j=0;j<3;j\+\+\)/);
 assert.match(shader.apply,/lfc0,vec3\(lfd0\.xy\+fxFrame\(lfe0,fa0\),lfd0\.z\),-1\.0,lp0\.xy,fa0,fr0\)/);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),sources),/scene\.eval|uniform shader/);
 assert.deepEqual(planNativeEmitters({v:1,lights:[light]},[],grid),planNativeEmitters({v:1,lights:[base]},[],grid));
 assert.equal(artificialLightAt(sources,{x:0,y:0}),artificialLightAt(resolveLights({v:1,lights:[base]},[],grid,[]).sources,{x:0,y:0}));
});

import {weatherAirVector,lightWeatherAir,lightWeatherKey} from "../src/features/environment/lightWeatherAir.ts";
test("weather-following light FX preserve local settings and use the effective wind at the source",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("windfx","Wind FX",{kind:"fixed",x:50,y:50});
 const weather={...emptyWeather(),wind:80,direction:90};
 const fx={kind:"smoke",enabled:true,followWeather:true,airStrength:40,airDirection:30,turbulence:60};
 assert.deepEqual(parseLightFx(fx),fx);
 assert.equal(parseLightFx({...fx,followWeather:"yes"}),null);
 assert.equal(parseLightFx({...fx,followWeather:false}).followWeather,undefined);
 assert.ok(Math.abs(weatherAirVector(weather).x-.8)<1e-8);
 assert.ok(Math.abs(weatherAirVector(weather).y)<1e-8);
 assert.deepEqual(weatherAirVector(emptyWeather()),{x:0,y:-0});
 assert.ok(Math.abs(weatherAirVector({...weather,wind:150}).x-1)<1e-8);
 assert.ok(weatherAirVector({...emptyWeather(),kinds:["wind"],intensity:70,effects:{wind:{direction:270,speed:150}}}).x<0);
 assert.equal(weatherAirVector({...emptyWeather(),kinds:["wind"],effects:{wind:{enabled:false}}}).x,0);
 const source=parseLight({...base,fx}),resolved=resolveLights({v:1,lights:[source]},[],grid,[]).sources[0];
 assert.equal(lightFxAirVector(fx).x,0);
 const outdoors=lightWeatherAir(resolved,weather,emptyZones());
 assert.ok(Math.abs(outdoors.weatherAir.x-.8)<1e-8);
 assert.deepEqual(outdoors.fx,fx);assert.equal(resolved.weatherAir,undefined);
 const zones=createZone(emptyZones(),"shelter","Shelter",{k:"rect",x:0,y:0,w:100,h:100});
 const shelter={...zones,zones:zones.zones.map(z=>({...z,weather:"none"}))};
 assert.equal(lightWeatherAir(resolved,weather,shelter).weatherAir.x,0);
 const custom={...zones,zones:zones.zones.map(z=>({...z,weather:"custom",weatherProfile:{...emptyWeather(),wind:50,direction:180}}))};
 assert.ok(Math.abs(lightWeatherAir(resolved,weather,custom).weatherAir.y-.5)<1e-8);
 assert.ok(Math.abs(lightWeatherAir({...resolved,position:{x:200,y:200}},weather,shelter).weatherAir.x-.8)<1e-8);
 assert.deepEqual(lightWeatherAir(resolved,null,custom).weatherAir,{x:0,y:0});
 assert.equal(lightWeatherAir({...resolved,fx:{...fx,followWeather:undefined}},weather,custom).weatherAir,undefined);
 assert.notEqual(lightWeatherKey(weather,emptyZones()),lightWeatherKey(weather,shelter));
 assert.notEqual(lightWeatherKey(weather,shelter),lightWeatherKey({...weather,direction:180},shelter));
 const uniforms=lightUniformValues([outdoors]);
 assert.deepEqual(uniforms.find(u=>u.name==="lfe0").value,outdoors.weatherAir);
 assert.match(lightShader([outdoors]).apply,/fxFrame\(lfe0,fa0\)/);
 assert.deepEqual(planNativeEmitters({v:1,lights:[source]},[],grid),planNativeEmitters({v:1,lights:[base]},[],grid));
});
test("electrical FX use tapering channels, forks and corona inside the light field",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("arc","Arc",{kind:"fixed",x:0,y:0});
 const source=parseLight({...base,fx:{kind:"electricArcs",enabled:true}});
 const lights=resolveLights({v:1,lights:[source]},[],grid,[]).sources,shader=lightShader(lights);
 assert.match(shader.functions,/float fxElectric/);
 assert.match(shader.functions,/float branchStart=/);
 assert.match(shader.functions,/float corona=/);
 assert.match(shader.functions,/if\(r>front\)continue/);
 assert.match(shader.apply,/if\(e0>0\.0\)/);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),lights),/scene\.eval|uniform shader/);
});

import {MAX_LIGHT_FX,lightEffects,activeLightEffects,lightFxFields,parseLightFxStack,widestLightFx} from "../src/features/environment/lightFxModel.ts";
import {graphicEffects} from "../src/features/environment/lightGraphicPresets.ts";
test("multiple light effects round-trip with legacy compatibility and strict unique limits",()=>{
 const base=newLight("stack","Stack",{kind:"fixed",x:0,y:0}),legacy={...base,fx:{kind:"smoke",enabled:true,density:32}};
 assert.deepEqual(parseLight(legacy),legacy);
 const fx=[{kind:"embers",enabled:true},{kind:"smoke",enabled:true,color:"#808080",followWeather:true},{kind:"heat",enabled:false,radius:25}];
 const source=parseLight({...base,...lightFxFields(fx)});
 assert.deepEqual(lightEffects(source),fx);assert.equal(activeLightEffects(source).length,2);
 assert.deepEqual(parseLights({v:1,lights:[source]}).lights[0],source);
 assert.equal(parseLight({...source,fxExtra:[...source.fxExtra,fx[0]]}),null);
 assert.equal(parseLight({...source,fxExtra:[fx[0]]}),null);
 assert.equal(parseLight({...source,fxExtra:[{kind:"invalid",enabled:true}]}),null);
 assert.equal(parseLight({...source,fx:undefined}),null);
 assert.equal(parseLightFxStack(undefined,[]),null);
 assert.equal(MAX_LIGHT_FX,3);
 assert.deepEqual(lightEffects(parseLight({...source,...lightFxFields(fx.slice(1))})),fx.slice(1));
 assert.equal(lightEffects(parseLight({...source,...lightFxFields([])})).length,0);
});
test("all 29 graphic presets have curated effect recipes and preserve regulatory distances",()=>{
 const base=newLight("recipe","Recipe",{kind:"fixed",x:0,y:0});
 for(const key of GRAPHIC_PRESETS){
  const light=applyGraphicPreset(base,key,"PF2E","fr"),effects=graphicEffects(key);
  assert.ok(parseLight(light),key);assert.ok(effects.length>=1&&effects.length<=MAX_LIGHT_FX,key);
  assert.deepEqual(lightEffects(light),effects,key);
  assert.ok(effects.every(f=>f.enabled),key);
  assert.equal(new Set(effects.map(f=>f.kind)).size,effects.length,key);
 }
 const fire=applyGraphicPreset(base,"campfire","PF2E","fr");
 assert.deepEqual(lightEffects(fire).map(f=>f.kind),["embers","smoke","heat"]);
 assert.equal(fire.projection,"hearth");
 const torch=applyGraphicPreset(base,"torch","PF2E","fr");
 assert.equal(torch.bright,6);assert.equal(torch.outer,12);
 const first=graphicEffects("campfire");first[0].enabled=false;
 assert.equal(graphicEffects("campfire")[0].enabled,true);
});
test("multi-FX share one light field, have independent uniforms, weather and bounded GPU allocation",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("multi","Multi",{kind:"fixed",x:0,y:0});
 const fx=[{kind:"embers",enabled:true,radius:60},{kind:"smoke",enabled:true,radius:90,followWeather:true},{kind:"heat",enabled:true,radius:40}];
 const light=parseLight({...base,...lightFxFields(fx)}),scene={v:1,lights:[light]};
 const resolved=resolveLights(scene,[],grid,[]).sources[0];
 const windy=lightWeatherAir(resolved,{...emptyWeather(),wind:80,direction:90},emptyZones());
 const shader=lightShader([windy]),u=lightUniformValues([windy]);
 assert.equal(widestLightFx(light).kind,"smoke");
 assert.equal(new Set(u.map(x=>x.name)).size,u.length);
 for(const [suffix,kind] of [["0","embers"],["0_1","smoke"],["0_2","heat"]]){
  assert.equal(u.find(x=>x.name==="lfa"+suffix).value.x,LIGHT_FX_KINDS.indexOf(kind));
  assert.ok(shader.declarations.includes("uniform vec3 lfa"+suffix+";"));
 }
 assert.deepEqual(u.find(x=>x.name==="lfe0").value,{x:0,y:0});
 assert.deepEqual(u.find(x=>x.name==="lfe0_1").value,windy.weatherAir);
 assert.equal((shader.functions.match(/float light0\(vec2 p\)/g)||[]).length,1);
 assert.equal((shader.apply.match(/=light0\(coord\)/g)||[]).length,1);
 assert.equal((shader.apply.match(/=lightFxPattern(?:\d+)?\(/g)||[]).length,3);
 assert.match(shader.functions,/float focus=1\.0-smoothstep/);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),[windy]),/scene\.eval|uniform shader/);
 assert.notEqual(lightGeometryKey([resolved]),lightGeometryKey([{...resolved,fxExtra:undefined}]));
 const disabled={...resolved,fx:{...resolved.fx,enabled:false}};
 assert.equal((lightShader([disabled]).apply.match(/=lightFxPattern(?:\d+)?\(/g)||[]).length,2);
 assert.equal(activeLightEffects(budgetLightFx([resolved],"medium",true)[0]).length,3);
 assert.equal(activeLightEffects(budgetLightFx([resolved],"high",false)[0]).length,0);
 const many=Array.from({length:6},(_,i)=>({...resolved,id:String(i)}));
 const high=budgetLightFx(many,"high",true);
 assert.equal(high.reduce((n,l)=>n+activeLightEffects(l).length,0),12);
 assert.ok(high.every(l=>l.fx.enabled));
 assert.equal(lightEffects(resolved).length,3);assert.ok(lightEffects(resolved).every(f=>f.enabled));
 assert.deepEqual(planNativeEmitters(scene,[],grid),planNativeEmitters({v:1,lights:[base]},[],grid));
 assert.equal(artificialLightAt([resolved],{x:0,y:0}),artificialLightAt(resolveLights({v:1,lights:[base]},[],grid,[]).sources,{x:0,y:0}));
});

import {nativeMechanicalLightConflict,directLightVisionAllowed,daylightSecondaryEmitters,daylightTokenBudget} from "../src/features/environment/nativeLightVisionModel.ts";
test("day-enabled lights do not disable ordinary vision in bright ambient and explicit fog vision survives day/night",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("day-lamp","Day lamp",{kind:"fixed",x:0,y:0});
 const lamp=parseLight({...base,day:true,vision:"all"}),nightOnly=parseLight({...base,id:"night-lamp",day:false,vision:"all"});
 const scene={v:1,lights:[lamp,nightOnly]};
 const noon=scheduledLights(scene,true),night=scheduledLights(scene,false);
 assert.equal(nativeMechanicalLightConflict(noon,"bright",false,false),false);
 assert.equal(nativeMechanicalLightConflict(night,"dark",false,false),false);
 assert.equal(nativeMechanicalLightConflict(noon,"dim",false,false),false);
 assert.equal(nativeMechanicalLightConflict(noon,"bright",false,true),true);
 assert.equal(nativeMechanicalLightConflict(night,"dark",true,false),false);
 const gate={enabled:true,role:"GM",allowGM:true,state:{v:1,paths:[],native:true,playerVision:true},paused:false,filled:true,external:false,meta:{},shared:[],local:[],ambient:"bright",mixed:nativeMechanicalLightConflict(noon,"bright",false,false)};
 assert.equal(nativePlayerGate(gate),"active");
 const plans=planLightVision(noon,grid,false,directLightVisionAllowed("bright",false,false),32,undefined,[],"player",[]);
 assert.equal(plans.length,1);assert.equal(directVisionCounts(plans)["day-lamp"],1);
 assert.equal(planLightVision(night,grid,false,directLightVisionAllowed("dark",false,false),32).length,2);
 assert.equal(planLightVision(scheduledLights({v:1,lights:[{...lamp,enabled:false}]},true),grid,true,true,32).length,0);
 assert.equal(planLightVision(scheduledLights({v:1,lights:[{...lamp,vision:"gm"}]},true),grid,false,true,32).length,0);
 assert.equal(directLightVisionAllowed("bright",true,false),false);
 assert.equal(directLightVisionAllowed("dark",false,true),false);
 assert.equal(directLightVisionAllowed(null,false,false),false);
 const emitters=planNativeEmitters(noon,[],grid);
 assert.equal(emitters.length,1);
 assert.deepEqual(daylightSecondaryEmitters(emitters,plans,"bright",false,false,true),[]);
 assert.deepEqual(daylightSecondaryEmitters(emitters,plans,"dim",false,false,true),[]);
 assert.deepEqual(daylightSecondaryEmitters(emitters,[],"dim",false,false,true),emitters);
 assert.deepEqual(daylightSecondaryEmitters(emitters,[],"dim",true,false,true),[]);
 assert.deepEqual(daylightSecondaryEmitters(emitters,[],"dim",false,true,true),[]);
 assert.deepEqual(daylightSecondaryEmitters(emitters,[],"dim",false,false,false),[]);
 assert.equal(daylightTokenBudget(32,1,"bright",false),31);
 assert.equal(daylightTokenBudget(32,20,"bright",false),24);
 assert.equal(daylightTokenBudget(32,0,"bright",false),32);
 assert.equal(daylightTokenBudget(16,6,"dark",false),10);
 assert.equal(daylightTokenBudget(16,6,"bright",true),16);
 assert.equal(daylightTokenBudget(1,8,"bright",false),1);
});

test("stacked FX specialize actual kernels and keep daylight brightness bounded",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("day","Day",{kind:"fixed",x:0,y:0});
 const fire=applyGraphicPreset(base,"campfire","PF2E","fr"),lights=resolveLights({v:1,lights:[fire]},[],grid,[]).sources;
 const shader=lightShader(lights);
 assert.match(shader.functions,/vec4 lightFxPattern0\(/);
 assert.match(shader.functions,/vec4 lightFxPattern2\(/);
 assert.match(shader.functions,/vec4 lightFxPattern3\(/);
 assert.match(shader.functions,/j<12;j\+\+/);
 assert.match(shader.functions,/j<4;j\+\+/);
 assert.doesNotMatch(shader.functions,/if\(kind==0\.0\|\|kind==1\.0\|\|kind==4\.0/);
 assert.notEqual(lightGeometryKey(lights),lightGeometryKey(lights.map(l=>({...l,fx:{...l.fx,kind:"sparks"}}))));
 assert.match(protectedLightingShader(emptyZones(),lights),/max\(illuminated-absorption,brightness\*0\.65\)/);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),lights),/scene\.eval|uniform shader/);
});

import {withoutLightFx,renderLightWithFallback} from "../src/features/environment/lightRenderRecovery.ts";
test("graphics recovery retains base lighting and all saved effects and vision scopes",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("recovery","Recovery",{kind:"fixed",x:0,y:0});
 const fire=applyGraphicPreset(base,"campfire","PF2E","fr");
 const source=parseLight({...fire,vision:"all"}),lights=resolveLights({v:1,lights:[source]},[],grid,[]).sources;
 assert.equal(activeLightEffects(lights[0]).length,3);
 const safe=withoutLightFx(lights);
 assert.equal(activeLightEffects(safe[0]).length,0);
 assert.equal(lightEffects(safe[0]).length,3);
 assert.deepEqual({...safe[0],fx:lights[0].fx,fxExtra:lights[0].fxExtra},lights[0]);
 assert.equal(activeLightEffects(lights[0]).length,3);
 assert.equal(safe[0].vision,"all");
 assert.deepEqual(safe[0].segments,lights[0].segments);
 assert.equal(artificialLightAt(safe,{x:0,y:0}),artificialLightAt(lights,{x:0,y:0}));
 assert.doesNotMatch(protectedLightingShader(emptyZones(),safe),/fxParticles|scene\.eval|uniform shader/);
});
test("render rejection triggers at most one local retry and never writes into a stale scene",async()=>{
 const light={id:"test",fx:{kind:"embers",enabled:true}},lights=[light];
 const attempts=[];
 const ok=await renderLightWithFallback(lights,()=>true,async input=>{attempts.push(input);if(attempts.length===1)throw Error("SDK rejection");});
 assert.equal(ok.fallback,true);assert.equal(attempts.length,2);assert.equal(ok.lights[0].fx.enabled,false);assert.equal(light.fx.enabled,true);
 const normal=await renderLightWithFallback(lights,()=>true,async()=>{});assert.equal(normal.fallback,false);assert.equal(normal.lights,lights);
 let count=0;await assert.rejects(renderLightWithFallback(lights,()=>true,async()=>{count++;throw Error("SDK rejection");}),/SDK rejection/);assert.equal(count,2);
 let current=true;count=0;await assert.rejects(renderLightWithFallback(lights,()=>current,async()=>{count++;current=false;throw Error("stale");}),/stale/);assert.equal(count,1);
 count=0;await renderLightWithFallback(lights,()=>false,async()=>{count++;});assert.equal(count,0);
 count=0;await assert.rejects(renderLightWithFallback(withoutLightFx(lights),()=>true,async()=>{count++;throw Error("base");}),/base/);assert.equal(count,1);
});

import {wallEdgePenumbra} from "../src/features/environment/lightVisualModel.ts";
test("continuous lit-side penumbra widens behind wall endpoints, never adds light",()=>{
 const source={x:0,y:0},wall={a:{x:50,y:0},b:{x:50,y:100},oneSided:false},outer=400;
 const sample=(x,y,softness=100)=>wallEdgePenumbra(source,{x,y},wall,outer,softness);
 assert.equal(sample(25,-1),1);
 assert.equal(sample(100,-1,0),1);
 assert.ok(sample(100,-1)<sample(100,-5));
 assert.equal(sample(100,-50),1);
 assert.ok(sample(200,-8)<sample(100,-8));
 assert.ok(sample(100,-1,100)<sample(100,-1,50));
 let previous=0;
 for(let i=1;i<=80;i++){const p={x:100,y:-i/4};assert.equal(rayWallFraction(source,p,wall),null);const factor=sample(p.x,p.y);assert.ok(factor>=0&&factor<=1&&factor>=previous-1e-8);previous=factor;}
 assert.notEqual(rayWallFraction(source,{x:100,y:50},wall),null);
 assert.equal(wallEdgePenumbra(source,{x:100,y:-1},{...wall,oneSided:true,a:wall.b,b:wall.a},outer,100),1);
 assert.equal(wallEdgePenumbra(source,{x:100,y:-1},{a:wall.a,b:wall.a},outer,100),1);
 const light={...newLight("soft-wall","Soft wall",{kind:"fixed",x:0,y:0}),unit:"grid",bright:2,outer:4,shadowSoftness:80};
 const grid={dpi:100,rawScale:"5 ft"},resolved=resolveLights({v:1,lights:[light]},[],grid,[wall]).sources;
 const shader=lightShader(resolved);
 assert.match(shader.functions,/if \(rayWall\(origin, p,[^\n]+return 0\.0;/);
 assert.match(shader.functions,/shadow=min\(shadow,wallPenumbra/);
 assert.doesNotMatch(shader.functions,/leftBlocked|rightBlocked/);
 assert.doesNotMatch(protectedLightingShader(emptyZones(),resolved),/scene\.eval|uniform shader/);
});
test("distance attenuation is finite, monotone and smooth at the bright boundary",()=>{
 for(const diffusion of [0,25,50,75,100])for(const bright of [0,3,6,9,10]){
  let last=1;
  for(let i=0;i<=200;i++){const v=lightFalloff(i/20,bright,10,diffusion);assert.ok(Number.isFinite(v)&&v>=0&&v<=last+1e-8);last=v;}
  assert.equal(last,0);
  if(bright>0&&bright<10){const a=lightFalloff(bright-.0001,bright,10,diffusion),b=lightFalloff(bright+.0001,bright,10,diffusion);assert.ok(Math.abs(a-b)<.0001);}
 }
 assert.ok(lightFalloff(5,5,10,90)>lightFalloff(5,5,10,10));
});

import {lightOptics,opticalHalo,opticalTextureWeight} from "../src/features/environment/lightOpticsModel.ts";
test("optical defaults are preset-specific, optional and preserve mechanical vision",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("optics2","Optics",{kind:"fixed",x:0,y:0});
 assert.deepEqual(parseLight(base),base);
 assert.equal(parseLight({...base,halo:101}),null);
 assert.equal(parseLight({...base,textureRetention:-1}),null);
 assert.equal(parseLight({...base,halo:NaN}),null);
 const fire=applyGraphicPreset({...base,halo:3,textureRetention:5},"campfire","PF2E","fr");
 assert.equal(fire.halo,undefined);assert.equal(fire.textureRetention,undefined);
 assert.ok(lightOptics(fire).halo>lightOptics(applyGraphicPreset(base,"flashlight","PF2E","fr")).halo);
 for(const key of GRAPHIC_PRESETS){const p=applyGraphicPreset(base,key,"PF2E","fr"),optics=lightOptics(p);assert.ok(parseLight(p),key);assert.ok(optics.halo>=0&&optics.halo<=100&&optics.textureRetention>=0&&optics.textureRetention<=100);}
 const manual=parseLight({...base,halo:0,textureRetention:100});
 assert.deepEqual(lightOptics(manual),{halo:0,textureRetention:100});
 const resolved=resolveLights({v:1,lights:[manual]},[],grid,[]).sources;
 assert.deepEqual(lightUniformValues(resolved).find(u=>u.name==="lo0").value,{x:0,y:1});
 assert.deepEqual(planNativeEmitters({v:1,lights:[manual]},[],grid),planNativeEmitters({v:1,lights:[base]},[],grid));
 assert.equal(artificialLightAt(resolved,{x:0,y:0}),artificialLightAt(resolveLights({v:1,lights:[base]},[],grid,[]).sources,{x:0,y:0}));
 assert.equal(lightGeometryKey(resolved),lightGeometryKey(resolveLights({v:1,lights:[base]},[],grid,[]).sources));
});
test("optical halo and texture response are bounded by the existing light field",()=>{
 assert.equal(opticalHalo(0,100),0);assert.equal(opticalHalo(1,0),0);
 assert.equal(opticalHalo(1,100),1);assert.equal(opticalHalo(.5,100),.125);
 assert.ok(opticalHalo(.5,30)<opticalHalo(.5,70));
 assert.equal(opticalTextureWeight(0,100,0),1);
 assert.equal(opticalTextureWeight(0,100,1),0);
 assert.equal(opticalTextureWeight(1,100,1),1);
 assert.equal(opticalTextureWeight(0,0,1),1);
 assert.ok(opticalTextureWeight(.2,100,.8)<opticalTextureWeight(.8,100,.8));
 const source={...newLight("optical","Optical",{kind:"fixed",x:0,y:0}),halo:60,textureRetention:80};
 const lights=resolveLights({v:1,lights:[source]},[],{dpi:100,rawScale:"5 ft"},[]).sources;
 const shader=lightShader(lights),protectedCode=protectedLightingShader(emptyZones(),lights);
 assert.match(shader.apply,/opticalCore0=mix\(emission0,vec3\(e0\),0\.60\)\*e0\*e0\*lo0\.x/);
 assert.match(shader.apply,/textureResponse=max\(textureResponse,e0\*lo0\.y\)/);
 assert.match(shader.apply,/clamp\(original\*1\.6,0\.0,1\.0\)/);
 assert.match(protectedCode,/0\.18\*haloEnergy/);
 assert.doesNotMatch(protectedCode,/scene\.eval|uniform shader|textureWeight/);
});

import {LIGHT_SWITCH_STYLES,lightSwitchStyle,lightSwitchDuration,lightSwitchCurve,createLightSwitchTransitions,applyLightSwitchLevels} from "../src/features/environment/lightSwitchTransitionModel.ts";
test("light switching curves are bounded, monotone and preset-specific",()=>{
 const base=newLight("switch","Switch",{kind:"fixed",x:0,y:0});
 for(const style of LIGHT_SWITCH_STYLES)for(const on of [true,false]){
  let last=0;
  for(let i=0;i<=100;i++){const v=lightSwitchCurve(style,on,i/100);assert.ok(v>=last-1e-10&&v<=1);last=v;}
  assert.equal(last,1);
 }
 for(const key of GRAPHIC_PRESETS){const l=applyGraphicPreset(base,key,"PF2E","fr");assert.ok(LIGHT_SWITCH_STYLES.includes(lightSwitchStyle(l)));}
 assert.equal(lightSwitchStyle(applyGraphicPreset(base,"campfire","PF2E","fr")),"flame");
 assert.equal(lightSwitchStyle(applyGraphicPreset(base,"neon","PF2E","fr")),"electric");
 assert.equal(lightSwitchStyle(applyGraphicPreset(base,"lighthouse","PF2E","fr")),"warmup");
 assert.equal(lightSwitchStyle(applyGraphicPreset(base,"portal","PF2E","fr")),"magic");
 assert.equal(lightSwitchDuration("instant",true),0);
 assert.equal(parseLight({...base,switchStyle:"invalid"}),null);
 assert.equal(parseLight({...base,switchStyle:"instant"}).switchStyle,"instant");
 assert.equal(applyGraphicPreset({...base,switchStyle:"instant"},"campfire","PF2E","fr").switchStyle,undefined);
});
test("local power transitions reverse continuously and retain no deleted or changed geometry",()=>{
 const base={...newLight("switch","Switch",{kind:"fixed",x:0,y:0}),enabled:true,day:true,switchStyle:"soft"},scene={v:1,lights:[base]};
 const off={...scene,lights:[{...base,enabled:false}]},model=createLightSwitchTransitions();
 assert.equal(model.update(scene,false,0,true).levels.get(base.id),1);
 const first=model.update(off,false,10,true);assert.equal(first.levels.get(base.id),1);assert.equal(first.scene.lights[0].enabled,true);
 const half=model.update(off,false,185,true);assert.equal(half.levels.get(base.id),.5);
 const reverse=model.update(scene,false,185,true);assert.equal(reverse.levels.get(base.id),.5);
 assert.equal(model.update(scene,false,435,true).levels.get(base.id),1);
 model.update(off,false,500,true);
 assert.equal(model.update(off,false,850,true).scene.lights.length,0);
 model.update(scene,false,1000,true);
 const changed={...off,lights:[{...off.lights[0],anchor:{kind:"fixed",x:100,y:50}}]};
 assert.equal(model.update(changed,false,1010,true).scene.lights.length,0);
 assert.equal(model.update({v:1,lights:[]},false,1011,true).scene.lights.length,0);
 assert.equal(model.update(scene,false,1020,true).levels.get(base.id),0);
 assert.equal(model.update(off,false,1050,false).scene.lights.length,0);
 model.clear();assert.equal(model.update(scene,false,1100,true).levels.get(base.id),1);
 assert.equal(model.update({...scene,lights:[{...base,intensity:0}]},false,1110,true).scene.lights.length,0);
});
test("daylight transitions remain local and use current wall snapshots",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base={...newLight("day-switch","Switch",{kind:"fixed",x:0,y:0}),enabled:true,day:false,switchStyle:"soft",vision:"all",walls:true},scene={v:1,lights:[base]};
 const model=createLightSwitchTransitions();model.update(scene,false,0,true);
 model.update(scene,true,10,true);const fade=model.update(scene,true,185,true);
 assert.equal(scheduledLights(scene,true).lights.length,0);
 assert.equal(fade.levels.get(base.id),.5);
 const wall={a:{x:50,y:-100},b:{x:50,y:100},oneSided:false};
 const resolved=resolveLights(fade.scene,[],grid,[wall]).sources,visual=applyLightSwitchLevels(resolved,fade.levels);
 assert.equal(visual[0].intensity,base.intensity*.5);
 assert.deepEqual(visual[0].segments,resolved[0].segments);
 assert.equal(resolveLights(fade.scene,[],grid,null).sources.length,0);
 assert.equal(base.intensity,resolved[0].intensity);
 assert.equal(model.update(scene,true,360,true).scene.lights.length,0);
 assert.equal(model.update(scene,false,400,true).levels.get(base.id),0);
 const reduced=model.update(scene,false,410,false);assert.equal(reduced.levels.get(base.id),1);assert.equal(reduced.transitioning,0);
});

import {adaptLightDetail,lightDetailFactor,zoomDetailBand} from "../src/features/environment/lightZoomDetailModel.ts";
test("zoom detail bands are stable and unknown zoom preserves details",()=>{
 assert.equal(zoomDetailBand(.1),0);
 assert.equal(zoomDetailBand(.13,0),0);
 assert.equal(zoomDetailBand(.15,0),1);
 assert.equal(zoomDetailBand(.12,1),1);
 assert.equal(zoomDetailBand(.11,1),0);
 assert.equal(zoomDetailBand(2,0),4);
 assert.equal(zoomDetailBand(NaN,0),4);
 assert.equal(zoomDetailBand(0,0),4);
});
test("zoom detail only scales local effect density and soft shadows",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base={...newLight("zoom","Zoom",{kind:"fixed",x:0,y:0}),unit:"grid",bright:1,outer:2,shadowSoftness:80,fx:{kind:"embers",enabled:true,density:80},vision:"all"};
 const lights=resolveLights({v:1,lights:[base]},[],grid,[]).sources;
 assert.equal(lights.length,1);
 const l=lights[0],close=adaptLightDetail(lights,4),far=adaptLightDetail(lights,0);
 assert.equal(close[0],l);
 assert.equal(lightDetailFactor(l,0),.55);
 assert.equal(far[0].fx.density,44);
 assert.equal(far[0].shadowSoftness,0);
 assert.equal(far[0].vision,"all");assert.equal(far[0].outer,l.outer);assert.equal(far[0].intensity,l.intensity);
 assert.equal(l.fx.density,80);assert.equal(l.shadowSoftness,80);
 assert.equal(lightGeometryKey(lights),lightGeometryKey(far));
 assert.equal(artificialLightAt(lights,{x:10,y:0}),artificialLightAt(far,{x:10,y:0}));
 assert.equal(lightDetailFactor({...l,lineHalfLength:1000},0),1);
 assert.equal(lightDetailFactor({...l,areaRadius:1000},0),1);
 assert.equal(lightDetailFactor({...l,emitter:{radius:1000}},0),1);
 assert.equal(activeLightEffects(far[0]).length,activeLightEffects(l).length);
});

import {mechanicalEmitterCarriers} from "../src/features/environment/nativeLightVisionModel.ts";
import {nativeVisualFingerprint} from "../src/features/environment/nativeVisualFingerprint.ts";
import {solarRenderMatches,solarRenderVerified,solarRenderFingerprint,solarUniformsEqual} from "../src/features/environment/solarRenderVerification.ts";
test("mechanical carried lights do not require observer registration or grant direct sight",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("carry-audit","Lamp",{kind:"token",itemId:"unregistered"});
 const light={...base,enabled:true,walls:true,day:true},scene={v:1,lights:[light]};
 const carrier={id:"unregistered",position:{x:50,y:80},rotation:20,visible:true};
 const visible=mechanicalEmitterCarriers([carrier,{...carrier,id:"hidden",hidden:true},{...carrier,id:"invisible",visible:false}]);
 assert.deepEqual(visible.map(c=>c.id),["unregistered"]);
 const plans=planNativeEmitters(scene,visible,grid);assert.equal(plans.length,1);assert.equal(plans[0].tokenId,"unregistered");
 assert.equal(planLightVision(scene,grid,false,true,8,undefined,[carrier],"player").length,0);
 assert.equal(planLightVision({v:1,lights:[{...light,vision:"owner"}]},grid,false,true,8,undefined,[carrier],"player").length,0);
 assert.equal(planLightVision({v:1,lights:[{...light,vision:"all"}]},grid,false,true,8,undefined,[carrier],"player").length,1);
 assert.equal(planNativeEmitters(scene,mechanicalEmitterCarriers([{...carrier,hidden:true}]),grid).length,0);
});
test("native verification rejects lights on the wrong layer and notices changed fog properties",()=>{
 const state={v:1,native:true,playerVision:true,paths:[]},grid={dpi:100,rawScale:"5 ft"};
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:0,y:0},rotation:0,profile:newRegisteredVision(),conditions:[]};
 const plans=planPlayerSources([observer],"p1","PF2E",grid),p=plans[0];
 const source={id:"source-audit",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_PLAYER_OWNER]:p.signature},attachedTo:"a",position:p.position,rotation:p.rotation,visible:true,lightType:p.lightType,zIndex:p.zIndex,attenuationRadius:p.radius,sourceRadius:0,falloff:p.falloff??0,innerAngle:p.innerAngle??p.angle,outerAngle:p.angle,disableAutoZIndex:true,disableAttachmentBehavior:["SCALE","COPY"]};
 assert.equal(verifyNativeRender([source],plans,[],null,state).ok,true);
 const fingerprint=JSON.stringify(nativeVisualFingerprint([source]));
 assert.equal(JSON.stringify(nativeVisualFingerprint([{...source,position:{x:55,y:80},rotation:45}])),fingerprint);
 for(const patch of [{layer:"DRAWING"},{lightType:"SECONDARY"},{sourceRadius:3},{falloff:0.1},{innerAngle:30},{disableAutoZIndex:false},{attachedTo:"other"},{disableAttachmentBehavior:["COPY"]}]){
  const altered={...source,...patch};
  assert.notEqual(JSON.stringify(nativeVisualFingerprint([altered])),fingerprint);
  assert.equal(verifyNativeRender([altered],plans,[],null,state).ok,false);
 }
 const emitter={id:"lamp",position:{x:0,y:0},rotation:0,angle:360,radius:100,bright:50,zIndex:0,signature:"lamp-audit"};
 const secondary={...source,id:"secondary-audit",attachedTo:undefined,position:emitter.position,rotation:0,lightType:"SECONDARY",attenuationRadius:100,falloff:emitter.falloff??0,innerAngle:emitter.innerAngle??360,outerAngle:360,zIndex:0,metadata:{[NATIVE_EMITTER_OWNER]:emitter.signature}};
 assert.equal(verifyNativeRender([source,secondary],plans,[emitter],null,state).ok,true);
 assert.equal(verifyNativeRender([source,{...secondary,layer:"DRAWING"}],plans,[emitter],null,state).ok,false);
 const wall={id:"w-audit",type:"WALL",layer:"FOG",metadata:{},visible:true,position:{x:0,y:0},rotation:0,scale:{x:1,y:1},points:[{x:0,y:0},{x:0,y:100}],blocking:true,doubleSided:true};
 assert.notDeepEqual(nativeVisualFingerprint([wall]),nativeVisualFingerprint([{...wall,blocking:false}]));
 assert.notDeepEqual(nativeVisualFingerprint([wall]),nativeVisualFingerprint([{...wall,rotation:45}]));
 assert.deepEqual(nativeVisualFingerprint([source,wall]),nativeVisualFingerprint([wall,source]));
});
test("solar readback validates complete effect and ignores foreign effects",()=>{
 const uniforms=[{name:"sun_bright",value:.6},{name:"lp0",value:{x:100,y:50,z:30}}],pass={shader:"half4 main(float2 p){return half4(1);}",blend:"SRC_OVER",uniforms,z:0};
 const item={id:"solar-audit",type:"EFFECT",metadata:{[ENVIRONMENT_PREFIX+"localSolar"]:true},layer:"DRAWING",visible:true,effectType:"VIEWPORT",blendMode:"SRC_OVER",sksl:pass.shader,uniforms,zIndex:0,disableAutoZIndex:true};
 const foreign={...item,id:"foreign-audit",metadata:{}};
 assert.ok(solarRenderMatches(item,pass,true));
 assert.ok(solarRenderVerified([item,foreign],[pass],true));
 assert.ok(solarRenderVerified([foreign],[],true));
 assert.equal(solarRenderVerified([item],[],true),false);
 assert.equal(solarRenderVerified([], [pass],true),false);
 assert.equal(solarRenderVerified([item,{...item,id:"duplicate"}],[pass],true),false);
 assert.equal(solarRenderMatches({...item,uniforms:[...uniforms].reverse()},pass,true),true);
 assert.equal(solarUniformsEqual([{name:"a",value:.6}],[{name:"a",value:.60000001}]),true);
 assert.equal(solarUniformsEqual([{name:"a",value:NaN}],[{name:"a",value:NaN}]),false);
 assert.equal(solarUniformsEqual([{name:"a",value:1},{name:"a",value:1}],[{name:"a",value:1},{name:"b",value:1}]),false);
 const key=solarRenderFingerprint([item]);
 for(const patch of [{layer:"POST_PROCESS"},{blendMode:"HARD_LIGHT"},{visible:false},{sksl:"invalid"},{uniforms:[]},{effectType:"ATTACHMENT"},{disableAutoZIndex:false}]){
  const altered={...item,...patch};
  assert.equal(solarRenderVerified([altered],[pass],true),false);
  assert.notEqual(solarRenderFingerprint([altered]),key);
 }
 assert.equal(solarRenderFingerprint([foreign,item]),key);
 assert.notEqual(solarRenderFingerprint([]),key);
});
test("zoom adaptation does not resurrect zero-density effects",()=>{
 const light={outer:30,fx:{kind:"embers",enabled:true,density:0},shadowSoftness:80};
 assert.equal(adaptLightDetail([light],0)[0].fx.density,0);
});

import {encodeLightId,compactNewLight,lightStorageUsage} from "../src/features/environment/lightStorageModel.ts";
import {createAdaptiveLightBudget} from "../src/features/environment/lightAdaptiveBudget.ts";
test("light capacity remains independently bounded by source count and UTF-8 bytes",()=>{
 assert.equal(MAX_LIGHTS,16);
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("legacy-uuid","Éclairage",{kind:"fixed",x:0,y:0});
 const minimal={...base,day:false,animationSpeed:1,animationStrength:100,shadowSoftness:45,diffusion:50};
 const compact=compactNewLight(minimal);
 assert.equal(compact.id,minimal.id);
 assert.ok(lightStorageUsage({v:1,lights:[compact]}).bytes<lightStorageUsage({v:1,lights:[minimal]}).bytes);
 assert.deepEqual(lightUniformValues(resolveLights({v:1,lights:[compact]},[],grid,[]).sources),lightUniformValues(resolveLights({v:1,lights:[minimal]},[],grid,[]).sources));
 assert.equal(lightOperatingState(compact,true),lightOperatingState(minimal,true));
 assert.equal(minimal.day,false);
 const id=encodeLightId(new Uint8Array(16).fill(255));
 assert.match(id,/^[A-Za-z0-9_-]{22}$/);
 assert.notEqual(id,encodeLightId(new Uint8Array(16).fill(0)));
 assert.throws(()=>encodeLightId(new Uint8Array(15)));
 const sources=Array.from({length:MAX_LIGHTS},(_,i)=>({...compact,id:encodeLightId(new Uint8Array(16).fill(i)),name:"L"+i}));
 const scene={v:1,lights:sources},usage=lightStorageUsage(scene);
 assert.equal(usage.remainingSources,0);assert.equal(usage.maxBytes,5000);
 assert.ok(usage.bytes<=usage.maxBytes,JSON.stringify(usage));
 assert.equal(parseLights(scene).lights.length,16);
 assert.equal(appendLight(scene,{...compact,id:"extra"}),null);
 assert.equal(parseLights({...scene,lights:[...sources,{...compact,id:"extra"}]}).lights.length,0);
 const long={...scene,lights:sources.map(l=>({...l,name:"é".repeat(80)}))};
 assert.ok(lightStorageUsage(long).bytes>5000);assert.equal(parseLights(long).lights.length,0);
 const group={id:"g",name:"All",members:sources.map(l=>l.id)};
 assert.equal(saveLightGroup(scene,group,null).groups[0].members.length,16);
});
test("adaptive effect budget degrades and recovers with hysteresis without exceeding selected quality",()=>{
 const model=createAdaptiveLightBudget();
 assert.equal(model.configure("high",true),"high");
 assert.equal(model.observe(130,0),false);assert.equal(model.observe(150,100),false);
 assert.equal(model.observe(120,200),true);assert.equal(model.quality(),"medium");
 assert.equal(model.observe(120,300),false);assert.equal(model.observe(120,400),false);
 assert.equal(model.observe(120,500),false);assert.equal(model.quality(),"medium");
 assert.equal(model.observe(120,3000),true);assert.equal(model.quality(),"low");
 for(let i=0;i<7;i++)assert.equal(model.observe(20,6000+i*100),false);
 assert.equal(model.observe(20,6700),true);assert.equal(model.quality(),"medium");
 for(let i=0;i<7;i++)assert.equal(model.observe(30,10000+i*100),false);
 assert.equal(model.observe(30,10700),true);assert.equal(model.quality(),"high");
 assert.equal(model.measurement(),30);
 model.configure("medium",true);assert.equal(model.quality(),"medium");
 for(let i=0;i<20;i++)assert.equal(model.observe(10,12000+i*100),false);
 assert.equal(model.quality(),"medium");
 assert.equal(model.configure("high",false),"high");
 assert.equal(model.observe(500,20000),false);
 assert.equal(model.measurement(),undefined);
 assert.equal(model.configure("off",true),"off");
 assert.equal(model.observe(500,21000),false);
});

import {lightCullRadius,lightMayReachPixel,polygonCullExtent} from "../src/features/environment/lightSpatialCulling.ts";
test("spatial light broad phase is conservative for point, line, disk, polygon and moving beam",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base={...newLight("cull","Cull",{kind:"fixed",x:100,y:100}),unit:"grid",bright:1,outer:2};
 const l=resolveLights({v:1,lights:[base]},[],grid,[]).sources[0];
 assert.equal(lightCullRadius(l),201);
 assert.equal(lightMayReachPixel(l,{x:300,y:100}),true);
 assert.equal(lightMayReachPixel(l,{x:302,y:100}),false);
 assert.equal(lightMayReachPixel(l,{x:250,y:250}),false);
 assert.equal(lightMayReachPixel(l,{x:NaN,y:0}),true);
 const extended=[{...l,lineHalfLength:150},{...l,areaRadius:150},{...l,emitter:{points:[-150,-40,150,-40,150,40,-150,40],radius:150}}];
 assert.ok(polygonCullExtent(extended[2].emitter)>150);
 for(const source of extended){
  assert.ok(lightMayReachPixel(source,{x:450,y:100}));
  assert.equal(lightMayReachPixel(source,{x:500,y:100}),false);
  // Every sampled point within outer radius of any possible emitting
  // point must pass the enclosing bound, including rotated contours.
  for(let i=0;i<32;i++)for(let j=0;j<32;j++){
   const a=i*Math.PI/16,b=j*Math.PI/16,r=source.lineHalfLength??source.areaRadius??polygonCullExtent(source.emitter);
   const p={x:100+r*Math.cos(a)+source.outer*Math.cos(b),y:100+r*Math.sin(a)+source.outer*Math.sin(b)};
   assert.ok(lightMayReachPixel(source,p));
  }
 }
 for(const preset of ["lighthouse","searchlight"]){
  const beam=resolveLights({v:1,lights:[applyGraphicPreset(base,preset,"PF2E","fr")]},[],grid,[]).sources[0];
  for(let i=0;i<72;i++){const a=i*Math.PI/36;assert.ok(lightMayReachPixel(beam,{x:beam.position.x+beam.outer*Math.cos(a),y:beam.position.y+beam.outer*Math.sin(a)}));}
 }
});
test("both visual paths skip entire source evaluation and accumulation outside bounds",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("spatial","Spatial",{kind:"fixed",x:0,y:0});
 const sources=resolveLights({v:1,lights:[applyGraphicPreset(base,"campfire","PF2E","fr")]},[],grid,[]).sources;
 const shader=lightShader(sources),protectedCode=protectedLightingShader(emptyZones(),sources);
 for(const apply of [shader.apply,protectedCode]){
  assert.match(apply,/if\(lightMayReachPixel\(coord,lp0\.xy,lr0\+lar0\+1\.0\)\)\{float e0=light0\(coord\); if\(e0>0\.0\)\{peak=max/);
 }
 assert.match(shader.functions,/if\(max\(abs\(d\.x\),abs\(d\.y\)\)>radius\)return false/);
 const polygon={...sources[0],areaRadius:undefined,projection:undefined,emitter:{points:[-40,-50,40,-50,40,50,-40,50],radius:65},emitterRotation:35};
 const polyShader=lightShader([polygon]);
 assert.match(polyShader.apply,/lr0\+le0\+1\.0/);
 assert.equal(lightUniformValues([polygon]).find(u=>u.name==="le0").value,65);
 assert.doesNotMatch(protectedCode,/scene\.eval|uniform shader/);
 const moved={...sources[0],position:{x:10000,y:20000}};
 assert.equal(lightGeometryKey(sources),lightGeometryKey([moved]));
 assert.equal(lightShader([moved]).functions,shader.functions);
 assert.equal(lightMayReachPixel(moved,{x:0,y:0}),false);
});

import {encodeCompactLights,decodeCompactLights,isCompactLightRecord,lightWireRecord,sameLightWire} from "../src/features/environment/lightSceneCodec.ts";
import {normalizeLightScene,parseLightRecord} from "../src/features/environment/lightModel.ts";
import {projectedLightStorage} from "../src/features/environment/lightStorageModel.ts";
test("lossless compact light format preserves all graphic presets, identity and rules",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("legacy-id","Éclairage 🕯",{kind:"fixed",x:100.1,y:-80.2});
 for(const key of GRAPHIC_PRESETS){
  const light=parseLight(applyGraphicPreset(base,key,"PF2E","fr"));
  const scene={v:1,lights:[light],groups:[{id:"room",name:"Pièce",members:[light.id]}]};
  const wire=encodeCompactLights(scene),decoded=parseLightRecord(wire);
  assert.deepEqual(decoded,scene,key);
  assert.ok(projectedLightStorage(scene,true).bytes<projectedLightStorage(scene,false).bytes,key);
  assert.ok(readableEnvironmentRecord(LIGHT_SCENE_KEY,wire),key);
  assert.doesNotThrow(()=>validateEnvironmentScene({[LIGHT_SCENE_KEY]:wire},[]));
  const resolve=s=>resolveLights(s,[],grid,[]).sources;
  assert.deepEqual(lightUniformValues(resolve(decoded)),lightUniformValues(resolve(scene)),key);
  assert.deepEqual(planNativeEmitters(decoded,[],grid),planNativeEmitters(scene,[],grid),key);
  assert.deepEqual(parseLightRecord(lightWireRecord(decoded,false)),scene,key);
 }
 const custom=parseLight({...base,anchor:{kind:"token",itemId:"token-id"},vision:"owner",enabled:false,day:true,halo:0,textureRetention:100,switchStyle:"instant",fx:{kind:"smoke",enabled:false,density:0,radius:10,size:10,speed:0,intensity:0,followWeather:true,airDirection:270,airStrength:32,turbulence:0,color:"#113355"},fxExtra:[{kind:"embers",enabled:true},{kind:"heat",enabled:true}]});
 assert.ok(custom);
 const clipped=parseLight({...custom,id:"zone-light",vision:undefined,zoneId:"zone-id"});assert.ok(clipped);
 const s={v:1,lights:[custom,clipped]},wire=encodeCompactLights(s);
 assert.deepEqual(parseLightRecord(wire),s);assert.doesNotThrow(()=>validateEnvironmentScene({[LIGHT_SCENE_KEY]:wire},["token-id"]));assert.throws(()=>validateEnvironmentScene({[LIGHT_SCENE_KEY]:wire},[]),/sceneMismatch/);
 assert.equal(isCompactLightRecord(wire),true);
 assert.deepEqual(lightWireRecord(emptyLights(),true),emptyLights());
 assert.deepEqual(parseLights(s),s);
});
test("compact wire format rejects unknown fields, duplicates, malformed values and oversized records",()=>{
 const base=parseLight(newLight("compact","Light",{kind:"fixed",x:0,y:0})),wire=encodeCompactLights({v:1,lights:[base]});
 const invalid=[
  {...wire,v:3},{...wire,unexpected:true},{...wire,l:[{...wire.l[0],unexpected:1}]},
  {...wire,l:[{...wire.l[0],e:"true"}]},{...wire,l:[{...wire.l[0],a:{k:"fixed",x:0,y:0,unexpected:1}}]},
  {...wire,l:[wire.l[0],wire.l[0]]},{...wire,g:[{i:"g",n:"Group",m:["unknown"]}]},
  {...wire,l:[{...wire.l[0],fs:[{k:"smoke",e:true}]}]},
  {...wire,l:[{...wire.l[0],n:"é".repeat(3000)}]}
 ];
 for(const raw of invalid){assert.equal(parseLightRecord(raw),null);assert.deepEqual(parseLights(raw),emptyLights());assert.equal(readableEnvironmentRecord(LIGHT_SCENE_KEY,raw),false);assert.throws(()=>validateEnvironmentScene({[LIGHT_SCENE_KEY]:raw},[]),/invalid/);}
 assert.deepEqual(parseLightRecord({l:wire.l,v:2}),{v:1,lights:[base]});
 assert.equal(decodeCompactLights({...wire,l:[{...wire.l[0],__proto__:null,unknown:1}]}),null);
 assert.ok(sameLightWire({x:1,y:2},{y:2,x:1}));
 assert.equal(sameLightWire({x:1},{x:2}),false);
});
test("compressed scenes can preserve configurations above the verbose quota without increasing the wire cap",()=>{
 const base=newLight("compact","Campfire",{kind:"fixed",x:0,y:0});
 const lights=Array.from({length:MAX_LIGHTS},(_,i)=>parseLight(applyGraphicPreset({...base,id:"fire"+i,name:"Feu de camp "+i},"campfire","PF2E","fr")));
 const candidates=lights.map((_,i)=>({v:1,lights:lights.slice(0,i+1)}));
 const scene=candidates.find(s=>projectedLightStorage(s,false).bytes>5000&&projectedLightStorage(s,true).bytes<=5000);
 assert.ok(scene,"expected at least one scene that fits only in compact format");
 const wire=lightWireRecord(scene,true);
 assert.equal(parseLightRecord(scene),null);
 assert.deepEqual(normalizeLightScene(scene),scene);
 assert.deepEqual(parseLightRecord(wire),scene);
 assert.equal(readableEnvironmentRecord(LIGHT_SCENE_KEY,wire),true);
 assert.doesNotThrow(()=>validateEnvironmentScene({[LIGHT_SCENE_KEY]:wire},[]));
 const g={id:"g",name:"Feux",members:scene.lights.map(l=>l.id)};
 const grouped=saveLightGroup(scene,g,null);
 assert.deepEqual(parseLightRecord(encodeCompactLights(grouped)),grouped);
 const toggled=toggleLightGroup(grouped,g,false);
 assert.deepEqual(parseLightRecord(encodeCompactLights(toggled)),toggled);
});

import {catalogPreviewFrame,catalogPreviewField,catalogPreviewParticles,PREVIEW_WIDTH,PREVIEW_HEIGHT} from "../src/features/environment/lightCatalogPreviewModel.ts";
test("catalog miniature supports every preset with bounded independent animated fields",()=>{
 const base=newLight("catalog","Preview",{kind:"fixed",x:0,y:0});
 for(const key of GRAPHIC_PRESETS){
  const source=applyGraphicPreset(base,key,"PF2E","fr"),before=JSON.stringify(source);
  const a=catalogPreviewFrame(source,0),b=catalogPreviewFrame(source,2.1);
  assert.ok(a.outer>0&&a.bright>=0&&a.bright<=a.outer,key);
  assert.deepEqual(catalogPreviewFrame(source,4,true),catalogPreviewFrame(source,0,true),key);
  for(const frame of [a,b]) {
   for(let x=0;x<=PREVIEW_WIDTH;x+=5)for(let y=0;y<=PREVIEW_HEIGHT;y+=5){
    const value=catalogPreviewField(source,frame,{x,y});assert.ok(Number.isFinite(value)&&value>=0&&value<=1,key);
   }
   const particles=catalogPreviewParticles(source,frame);
   assert.ok(particles.length<=42,key);
   assert.ok(particles.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.alpha>0&&p.alpha<=1&&p.size>0),key);
  }
  assert.equal(JSON.stringify(source),before,key);
 }
 const moving=applyGraphicPreset(base,"lighthouse","PF2E","fr"),a=catalogPreviewFrame(moving,0),b=catalogPreviewFrame(moving,2);
 assert.notDeepEqual(a.axis,b.axis);
 const cone=applyGraphicPreset(base,"flashlight","PF2E","fr"),f=catalogPreviewFrame(cone,0);
 assert.ok(catalogPreviewField(cone,f,{x:f.center.x,y:f.center.y-10})>0);
 assert.equal(catalogPreviewField(cone,f,{x:f.center.x,y:f.center.y+10}),0);
 const fire=applyGraphicPreset(base,"campfire","PF2E","fr");
 assert.notEqual(catalogPreviewFrame(fire,0).motion,catalogPreviewFrame(fire,1).motion);
 assert.deepEqual(catalogPreviewParticles(fire,catalogPreviewFrame(fire,2,true)),catalogPreviewParticles(fire,catalogPreviewFrame(fire,0,true)));
});

import {fxCollisionSlots,fxTrajectoryBlocked,fxWorldPoint,fxTrajectoryKind,FX_COLLISION_WALL_LIMIT,FX_COLLISION_SOURCE_LIMIT} from "../src/features/environment/lightFxCollisionModel.ts";
test("particle trajectory clips against wall chords and the puff or trail footprint",()=>{
 const w={a:{x:50,y:-40},b:{x:50,y:40},oneSided:false};
 const birth={x:0,y:0},mid={x:25,y:10},head={x:80,y:0};
 assert.equal(fxTrajectoryBlocked(birth,mid,head,head,[w]),true);
 assert.equal(fxTrajectoryBlocked(birth,mid,{x:40,y:0},{x:60,y:0},[w]),true);
 assert.equal(fxTrajectoryBlocked(birth,mid,{x:40,y:0},{x:42,y:0},[w]),false);
 // A curved path can cross a wall and return to the original side.
 assert.equal(fxTrajectoryBlocked(birth,{x:60,y:10},{x:20,y:0},{x:21,y:0},[w]),true);
 assert.equal(fxTrajectoryBlocked(birth,mid,head,head,[]),false);
 assert.equal(fxTrajectoryBlocked(birth,mid,head,head,[{...w,oneSided:true,a:w.b,b:w.a}]),false);
 assert.deepEqual(fxWorldPoint({x:1,y:2},{x:100,y:200},{x:0,y:-1},10),{x:110,y:180});
 assert.deepEqual(fxWorldPoint({x:1,y:2},{x:100,y:200},{x:1,y:0},10),{x:120,y:210});
});
test("particle collision has a bounded complete-source wall budget and retains the hard light mask",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("collision","Collision",{kind:"fixed",x:0,y:0});
 const wall={a:{x:50,y:-40},b:{x:50,y:40},oneSided:false};
 const source=resolveLights({v:1,lights:[{...applyGraphicPreset(base,"campfire","PF2E","fr"),enabled:true,walls:true}]},[],grid,[wall]).sources[0];
 assert.ok(source);assert.equal(fxTrajectoryKind("smoke"),true);assert.equal(fxTrajectoryKind("runes"),false);
 assert.deepEqual(fxCollisionSlots([source]),[0]);
 assert.deepEqual(fxCollisionSlots([{...source,segments:[]},source]),[-1,1]);
 assert.deepEqual(fxCollisionSlots([{...source,fx:{kind:"heat",enabled:true},fxExtra:undefined}]),[-1]);
 const dense={...source,segments:Array.from({length:FX_COLLISION_WALL_LIMIT},()=>wall)};
 assert.deepEqual(fxCollisionSlots([dense,source]),[0,-1]);
 const many=Array.from({length:FX_COLLISION_SOURCE_LIMIT+1},()=>source);
 assert.deepEqual(fxCollisionSlots(many),[0,1,2,3,4,5,-1]);
 const shader=lightShader([source]),code=protectedLightingShader(emptyZones(),[source]);
 assert.match(shader.functions,/bool fxWallBlocked\(float slot/);
 assert.match(shader.functions,/if\(slot==0\.0\)/);
 assert.match(shader.functions,/fxWallBlocked\(slot,a,m\)\|\|fxWallBlocked\(slot,m,h\)\|\|fxWallBlocked\(slot,h,p\)/);
 assert.match(shader.functions,/fxTrajectoryBlocked\(collisionSlot,start,mid,center,p/);
 assert.match(shader.functions,/fxTrajectoryBlocked\(collisionSlot,origin,mid,center,p/);
 assert.match(shader.functions,/if \(rayWall\(origin, p,[^\n]+return 0\.0;/);
 assert.match(shader.apply,/0\.0,lp0\.xy,fa0,fr0\)/);
 assert.match(lightShader([{...source,segments:[]}]).apply,/-1\.0,lp0\.xy,fa0,fr0\)/);
 assert.doesNotMatch(code,/scene\.eval|uniform shader/);
});

import {parseRenderTelemetrySample,renderTelemetryDelta,renderMeasurementReport} from "../src/features/environment/renderTelemetryModel.ts";
test("render measurement reports only interval deltas and rejects process restarts",()=>{
 const telemetry=createRenderTelemetry();telemetry.increment("vision","reads");
 const start={session:"test",ms:100,counters:telemetry.snapshot()};
 telemetry.increment("vision","reads");telemetry.increment("vision","updates");telemetry.increment("solar","reconciles");
 const end={session:"test",ms:5100,counters:telemetry.snapshot()};
 const delta=renderTelemetryDelta(start,end);
 assert.equal(delta.durationMs,5000);assert.equal(delta.counters.vision.reads,1);assert.equal(delta.counters.vision.updates,1);assert.equal(delta.counters.solar.reconciles,1);
 assert.equal(renderTelemetryDelta(start,{...end,session:"restarted"}),null);
 assert.equal(renderTelemetryDelta(end,start),null);
 assert.equal(renderTelemetryDelta(start,{...end,counters:createRenderTelemetry().snapshot()}),null);
 assert.equal(parseRenderTelemetrySample({...end,ms:NaN}),null);
 const report=renderMeasurementReport(delta,"0.6.183","commit",0);
 assert.equal(report.durationMs,5000);assert.equal(report.version,"0.6.183");assert.equal(JSON.stringify(report).includes("session"),false);assert.equal(JSON.stringify(report).includes("test"),false);
});
test("daylight standby does not report a missing lighting pass",()=>{
 const l={...newLight("standby-diagnostic","Light",{kind:"fixed",x:0,y:0}),enabled:true,day:false};
 const meta={[LIGHT_SCENE_KEY]:{v:1,lights:[l]},[AA]:"bright"};
 assert.equal(environmentDiagnostics(meta,[],"high",false,false,1000,true).wanted.localSolar,false);
 assert.equal(environmentDiagnostics({...meta,[LIGHT_SCENE_KEY]:{v:1,lights:[{...l,day:true}]}},[],"high",false,false,1000,true).wanted.localSolar,true);
});

import {reconcileIndexed} from "../src/features/environment/nativeReconcileIndex.ts";
import {nearbyLightWalls} from "../src/features/environment/lightModel.ts";
import {lightingItemSignature} from "../src/features/environment/lightResolutionFingerprint.ts";
test("indexed reconciliation preserves exact match order and duplicate or corrupt item cleanup",()=>{
 const owner="owner",owns=i=>i.type==="LIGHT"&&typeof i.metadata[owner]==="string";
 const matches=(i,p)=>i.metadata[owner]===p.signature&&i.layer==="FOG"&&i.radius===p.radius;
 const plan=(i)=>({signature:"sig"+i,radius:i+1});
 const item=(i,id="item"+i)=>({id,type:"LIGHT",layer:"FOG",metadata:{[owner]:"sig"+i},radius:i+1});
 const reference=(items,plans)=>{
  const owned=items.filter(owns),keep=new Set(),add=[];
  for(const p of plans){const m=owned.find(i=>!keep.has(i.id)&&matches(i,p));if(m)keep.add(m.id);else add.push(p);}
  return {add,remove:owned.filter(i=>!keep.has(i.id)).map(i=>i.id)};
 };
 const plans=Array.from({length:100},(_,i)=>plan(i));
 const items=[{...item(0,"bad"),radius:-1},item(0,"first"),item(0,"duplicate"),...Array.from({length:98},(_,i)=>item(i+1)),{...item(99,"foreign"),type:"IMAGE"},{...item(99,"wrong-layer"),layer:"DRAWING"}];
 let comparisons=0;
 const actual=reconcileIndexed(items,plans,owner,owns,(i,p)=>{comparisons++;return matches(i,p);});
 assert.deepEqual(actual,reference(items,plans));
 assert.ok(comparisons<=102,"only candidates with matching ownership signatures are checked");
 assert.deepEqual(actual.add,[plan(99)]);
 assert.deepEqual(actual.remove,["bad","duplicate","wrong-layer"]);
 assert.deepEqual(reconcileIndexed(items,[plan(0),plan(0),plan(0)],owner,owns,matches),reference(items,[plan(0),plan(0),plan(0)]));
 assert.deepEqual(reconcileIndexed([...items].reverse(),plans,owner,owns,matches),reference([...items].reverse(),plans));
});
test("near-wall broad phase matches the original ordered exact-distance selection",()=>{
 const exact=(p,w)=>{const dx=w.b.x-w.a.x,dy=w.b.y-w.a.y,n=dx*dx+dy*dy,t=n?Math.max(0,Math.min(1,((p.x-w.a.x)*dx+(p.y-w.a.y)*dy)/n)):0;return Math.hypot(p.x-w.a.x-dx*t,p.y-w.a.y-dy*t);};
 const walls=Array.from({length:2048},(_,i)=>({a:{x:Math.sin(i*1.7)*5000,y:Math.cos(i*.9)*5000},b:{x:Math.sin(i*2.7)*5000,y:Math.cos(i*.7)*5000},oneSided:i%2===0,elevation:i%4}));
 walls.unshift({a:{x:100,y:-50},b:{x:100,y:50},oneSided:false},{a:{x:100.00001,y:0},b:{x:100.00001,y:0},oneSided:false});
 for(const p of [{x:0,y:0},{x:1200,y:-800},{x:1e6,y:1e6}])for(const radius of [0,100,100.00001,800,6000])for(const limit of [0,24,2048]){
  assert.deepEqual(nearbyLightWalls(p,radius,walls,limit),walls.filter(w=>exact(p,w)<=radius).slice(0,limit+1));
 }
});
test("lighting resolution fingerprint ignores unrelated items but retains relevant geometry and ordering",()=>{
 const base=newLight("memo-light","Lamp",{kind:"token",itemId:"carrier"}),scene={v:1,lights:[base]};
 const carrier={id:"carrier",type:"IMAGE",layer:"CHARACTER",visible:true,position:{x:10,y:20},rotation:0,metadata:{}};
 const other={...carrier,id:"other"},wall={id:"wall",type:"WALL",layer:"FOG",visible:true,position:{x:0,y:0},scale:{x:1,y:1},rotation:0,doubleSided:true,points:[{x:0,y:0},{x:100,y:0}],zIndex:0};
 const items=[carrier,other,wall],key=lightingItemSignature(items,scene);
 assert.equal(lightingItemSignature([carrier,{...other,position:{x:999,y:100}},wall],scene),key);
 assert.equal(lightingItemSignature([{...carrier,metadata:{irrelevant:true}},other,wall],scene),key);
 for(const patch of [{position:{x:50,y:20}},{rotation:30},{visible:false},{layer:"MAP"}])assert.notEqual(lightingItemSignature([{...carrier,...patch},other,wall],scene),key);
 for(const patch of [{visible:false},{rotation:20},{scale:{x:2,y:1}},{doubleSided:false},{points:[{x:0,y:0},{x:200,y:0}]},{zIndex:3}])assert.notEqual(lightingItemSignature([carrier,other,{...wall,...patch}],scene),key);
 assert.notEqual(lightingItemSignature([wall,carrier,other],scene),key);
 assert.equal(lightingItemSignature(items,{...scene,lights:[{...base,enabled:false}]}),"[]");
 const shape={...carrier,type:"SHAPE",layer:"DRAWING",shapeType:"RECTANGLE",width:50,height:80,scale:{x:1,y:1}};
 const shaped={v:1,lights:[{...base,anchor:{kind:"shape",itemId:"carrier"}}]};
 assert.notEqual(lightingItemSignature([shape],shaped),lightingItemSignature([{...shape,width:100}],shaped));
});
test("zero-density or zero-intensity FX retain their uniforms but bypass expensive kernels",()=>{
 const base=newLight("zero-fx","Light",{kind:"fixed",x:0,y:0}),light={...base,fx:{kind:"embers",enabled:true,density:0,intensity:0}};
 const sources=resolveLights({v:1,lights:[light]},[],{dpi:100,rawScale:"5 ft"},[]).sources,shader=lightShader(sources);
 assert.match(shader.apply,/if\(lfb0\.z>0\.0&&lfa0\.y>0\.0\)\{float fr0/);
 assert.equal(lightUniformValues(sources).find(u=>u.name==="lfa0").value.y,0);
 assert.equal(lightUniformValues(sources).find(u=>u.name==="lfb0").value.z,0);
 assert.match(protectedLightingShader(emptyZones(),sources),/if\(lfb0\.z>0\.0&&lfa0\.y>0\.0\)/);
});


test("render memo releases all retained entries on explicit clear",()=>{
 let builds=0;const memo=boundedMemo(2),build=()=>({id:++builds});
 const a=memo("a",build),b=memo("b",build);
 assert.equal(memo("a",build),a);memo.clear();memo.clear();
 assert.notEqual(memo("a",build),a);assert.notEqual(memo("b",build),b);
 assert.equal(builds,4);
});


test("narrow visual beam retains its lit core inside the native conservative cone",()=>{
 for(const angle of [5,10,18,25,30,60,90,180]){
  const half=angle*Math.PI/360,cutoff=Math.cos(half);
  assert.equal(coneFalloff(cutoff,cutoff),0);
  assert.equal(coneFalloff(Math.cos(half*1.01),cutoff),0);
  assert.ok(coneFalloff(Math.cos(half*.8),cutoff)>.999, String(angle));
  assert.equal(coneFalloff(1,cutoff),1);
 }
 assert.equal(coneFalloff(0,-2),1);
});
test("fog-protected lighting cannot subtract ordinary chromatic illumination",()=>{
 const shader=protectedLightingShader(emptyZones(),[]);
 assert.match(shader,/float illuminated=clamp\(brightness\+\(1\.0-brightness\)\*peak,0\.0,1\.0\)/);
 assert.match(shader,/float absorption=clamp\(fxExtinction,0\.0,1\.0\)\*0\.42/);
 assert.match(shader,/float transmission=clamp\(max\(illuminated-absorption,brightness\*0\.65\),0\.18,1\.0\)/);
 assert.match(shader,/vec3 glow=clamp\(max\(delta,vec3\(0\.0\)\),0\.0,0\.30\)/);
 assert.match(shader,/float alpha=max\(darkness,glowAlpha\)/);
 assert.doesNotMatch(shader,/modulation\*alpha|change\/max\(alpha/);
 assert.doesNotMatch(shader,/uniform shader|scene\.eval/);
});


import {planBoundedSolar,boundedSolarUniforms} from "../src/features/environment/boundedSolarModel.ts";
test("native fog solar effect is finite and blank canvas receives no ambient darkening",()=>{
 const grid={dpi:100,rawScale:"5 ft"};
 const lights=resolveLights({v:1,lights:[newLight("bounded","Light",{kind:"fixed",x:1000,y:-100})]},[],grid,[]).sources;
 assert.equal(planBoundedSolar(null,[]),null);
 const blank=planBoundedSolar(null,lights);
 assert.ok(blank.width>0&&blank.height>0);
 assert.equal(blank.map,null);
 assert.equal(boundedSolarUniforms(blank)[0].value,0);
 const map={min:{x:-200,y:-300},max:{x:2000,y:1000}};
 const plan=planBoundedSolar(map,lights);
 assert.deepEqual(plan.map,map);
 assert.ok(plan.position.x<=map.min.x&&plan.position.y<=map.min.y);
 assert.ok(plan.position.x+plan.width>=map.max.x&&plan.position.y+plan.height>=map.max.y);
 assert.equal(planBoundedSolar({min:{x:0,y:0},max:{x:40000,y:40000}},[]),null);
 const shader=protectedLightingShader(emptyZones(),lights,true);
 assert.match(shader,/vec2 coord=\(vec3\(localCoord,1\.0\)\*model\)\.xy/);
 assert.match(shader,/darkness\*=onMap/);
 assert.doesNotMatch(shader,/uniform shader|scene\.eval/);
});
test("bounded solar readback rejects legacy viewport and moved standalone effects",()=>{
 const bounded={position:{x:-100,y:50},width:200,height:300,map:null};
 const pass={shader:"shader",blend:"SRC_OVER",uniforms:[],z:4,layer:"MAP",bounded};
 const item={id:"solar",type:"EFFECT",metadata:{[ENVIRONMENT_PREFIX+"localSolar"]:true},layer:"MAP",visible:true,effectType:"STANDALONE",blendMode:"SRC_OVER",sksl:"shader",uniforms:[],position:bounded.position,width:200,height:300,rotation:0,scale:{x:1,y:1},zIndex:4,disableAutoZIndex:true};
 assert.ok(solarRenderVerified([item],[pass],true));
 for(const patch of [{effectType:"VIEWPORT"},{width:201},{position:{x:0,y:50}},{rotation:90},{scale:{x:2,y:1}},{layer:"DRAWING"},{zIndex:0},{disableAutoZIndex:false}]){
  assert.equal(solarRenderVerified([{...item,...patch}],[pass],true),false);
 }
});


import {solarCompositorOf,boundedSolarCompositor,mapOverlayDepth,TRANSPARENT_SOLAR_PROBE} from "../src/features/environment/solarCompositorModel.ts";
test("bounded solar compositor uses map depth and transparent probes never sample or illuminate",()=>{
 assert.equal(solarCompositorOf(null),"map");
 assert.equal(solarCompositorOf("invalid"),"map");
 assert.equal(mapOverlayDepth([4,12,NaN]),13);
 assert.equal(mapOverlayDepth([]),1);
 assert.deepEqual(boundedSolarCompositor("map",13),{layer:"MAP",z:13,probe:false});
 assert.deepEqual(boundedSolarCompositor("advanced",13),{layer:"MAP",z:13,probe:false});
 assert.deepEqual(boundedSolarCompositor("colorProbe",13),{layer:"MAP",z:13,probe:true});
 assert.deepEqual(boundedSolarCompositor("mapProbe",13),{layer:"MAP",z:13,probe:true});
 assert.deepEqual(boundedSolarCompositor("drawingProbe",13),{layer:"DRAWING",z:0,probe:true});
 assert.equal(TRANSPARENT_SOLAR_PROBE,"half4 main(float2 coord){return half4(0.0);}");
});


import {compatibleLightShader} from "../src/features/environment/compatibleLightShader.ts";
test("native compatible light uses an explicit origin and colored emission only",()=>{
 const sources=resolveLights({v:1,lights:[newLight("compat","Light",{kind:"fixed",x:100,y:100})]},[],{dpi:100,rawScale:"5 ft"},[]).sources;
 const shader=compatibleLightShader(withoutLightFx(sources));
 assert.match(shader,/vec2 coord=localCoord\+solarOrigin/);
 assert.match(shader,/if\(!\(peak>0\.0001 && peak<=1\.0\)\)return half4\(0\.0\)/);
 assert.match(shader,/float alpha=min\(0\.42,maximum\*0\.42\)/);
 assert.match(shader,/return half4\(half3\(color\*alpha\),half\(alpha\)\)/);
 assert.doesNotMatch(shader,/uniform mat3|uniform shader|scene\.eval|sun_bright|mapPresent|float darkness|fxParticles/);
 assert.equal(solarCompositorOf("advanced"),"advanced");
 assert.equal(solarCompositorOf("colorProbe"),"colorProbe");
});


import {nativeSolarPasses,nativeAmbientColor,nativeAmbientShader,NATIVE_AMBIENT_SHADER} from "../src/features/environment/nativeSolarPasses.ts";
test("native ambient and advanced modes keep the exact verified light pass",()=>{
 const source={...newLight("compat-fx","Light",{kind:"fixed",x:100,y:100}),fx:{kind:"embers",enabled:true}};
 const sources=resolveLights({v:1,lights:[source]},[],{dpi:100,rawScale:"5 ft"},[]).sources;
 const plan={position:{x:-100,y:-100},width:1000,height:1000,map:{min:{x:0,y:0},max:{x:200,y:200}}};
 const day={brightness:1,tint:[1,1,1],saturation:1,phase:"day",moon:0};
 const night={...day,brightness:0,tint:[.7,.8,1],phase:"night"};
 const plain=nativeSolarPasses(plan,sources,day,"map",4);
 const particles=nativeSolarPasses(plan,sources,day,"particles",4);
 assert.deepEqual(nativeSolarPasses(plan,sources,day,"ambient",4),plain);
 assert.deepEqual(nativeSolarPasses(plan,sources,day,"advanced",4),particles);
 for(const [mode,expected] of [["ambient",plain[0]],["advanced",particles[0]]]){
  const passes=nativeSolarPasses(plan,sources,night,mode,4);
  assert.equal(passes.length,2);
  assert.equal(passes[0].shader,nativeAmbientShader(withoutLightFx(sources)));
  assert.match(passes[0].shader,/float relief=smoothstep\(0\.0,0\.75,coverage\)/);
  assert.deepEqual(passes[0].uniforms.find(u=>u.name==="solarOrigin").value,passes[0].bounded.position);
  assert.doesNotMatch(passes[0].shader,/nativeFxField|fxTrajectoryBlocked|uniform shader|scene\.eval|uniform mat3/);
  assert.deepEqual(passes[0].bounded.position,{x:0,y:0});
  assert.equal(passes[0].bounded.width,200);
  assert.equal(passes[0].z,4);
  assert.deepEqual(passes[1],{...expected,z:5});
  const items=passes.map((pass,i)=>({id:String(i),type:"EFFECT",metadata:{[ENVIRONMENT_PREFIX+"localSolar"]:true},layer:pass.layer,visible:true,effectType:"STANDALONE",blendMode:pass.blend,sksl:pass.shader,uniforms:pass.uniforms,position:pass.bounded.position,width:pass.bounded.width,height:pass.bounded.height,rotation:0,scale:{x:1,y:1},zIndex:pass.z,disableAutoZIndex:true}));
  assert.ok(solarRenderVerified(items,passes,true));
  assert.equal(solarRenderVerified(items.slice(1),passes,true),false);
 }
 assert.equal(nativeAmbientColor(day).alpha,0);
 assert.equal(nativeAmbientColor(night).alpha,.72);
 assert.ok(nativeAmbientColor(night).rgb.z>nativeAmbientColor(night).rgb.x);
 assert.equal(nativeSolarPasses({...plan,map:null},sources,night,"advanced",4).length,1);
 assert.equal(nativeSolarPasses(plan,[],night,"advanced",4).length,1);
 assert.deepEqual(nativeSolarPasses(plan,[],day,"advanced",4),[]);
 assert.doesNotMatch(NATIVE_AMBIENT_SHADER,/uniform vec4|uniform mat3|uniform shader|scene\.eval|lightEnergy/);
});

test("native fog particles use the lightweight emissive kernel and retain hard source masks",()=>{
 const source={...newLight("native-fx","Light",{kind:"fixed",x:100,y:100}),fx:{kind:"embers",enabled:true},fxExtra:[{kind:"smoke",enabled:true}]};
 const sources=resolveLights({v:1,lights:[source]},[],{dpi:100,rawScale:"5 ft"},[{a:{x:140,y:0},b:{x:140,y:200},oneSided:false}]).sources;
 assert.equal(sources.length,1);
 const compatible=compatibleLightShader(sources,true);
 assert.match(compatible,/float nativeFxField/);
 assert.match(compatible,/if\(e0>0\.0\)/);
 assert.match(compatible,/rayWall\(origin, p/);
 assert.match(compatible,/return half4\(half3\(color\*alpha\),half\(alpha\)\)/);
 assert.doesNotMatch(compatible,/vec4 fxParticles|vec4 fxSmoke|fxTrajectoryBlocked|lightFxPattern|for\(int j/);
 assert.match(lightShader(sources).functions,/vec4 lightFxPattern/);
 const plain=withoutLightFx(sources);
 assert.doesNotMatch(compatibleLightShader(plain,false),/nativeFxField|emitted\+0\.62\*fxRadiance/);
 assert.equal(solarCompositorOf("ambient"),"ambient");
 assert.deepEqual(boundedSolarCompositor("ambient",13),{layer:"MAP",z:13,probe:false});
});


import {solarVisualStatus} from "../src/features/environment/lightRenderStatus.ts";
test("native tint follows the actual calendar brightness with a visible night contrast",()=>{
 const scene={...emptySolar(),mode:"manual"};
 const gradeAt=minute=>deriveSolar({...scene,minute});
 const day=gradeAt(720),dawn=gradeAt(330),dusk=gradeAt(1110),night=gradeAt(0);
 assert.equal(nativeAmbientColor(day).alpha,0);
 assert.ok(nativeAmbientColor(night).alpha>.6);
 assert.ok(nativeAmbientColor(dawn).alpha<nativeAmbientColor(night).alpha);
 assert.ok(nativeAmbientColor(dusk).alpha<nativeAmbientColor(night).alpha);
 const plan={position:{x:0,y:0},width:200,height:200,map:{min:{x:0,y:0},max:{x:200,y:200}}};
 const passes=nativeSolarPasses(plan,[],night,"advanced",1);
 const result=solarVisualStatus("advanced",night,true,true,passes);
 assert.equal(result.phase,"night");assert.equal(result.brightness,night.brightness);
 assert.equal(result.opacity,nativeAmbientColor(night).alpha);assert.equal(result.reason,"applied");
 assert.equal(solarVisualStatus("advanced",day,true,true,[]).reason,"daylight");
 assert.equal(solarVisualStatus("advanced",night,true,true,[]).reason,"missing");
 assert.equal(solarVisualStatus("map",night,true,true,[]).reason,"diagnosticMode");
 assert.equal(solarVisualStatus("advanced",null,true,true,[]).reason,"noGrade");
 assert.equal(solarVisualStatus("advanced",night,true,false,[]).reason,"noMap");
});


test("ambient relief reuses masked moving light fields but not particle kernels",()=>{
 const source={...newLight("mask","Mask",{kind:"fixed",x:100,y:100}),fx:{kind:"embers",enabled:true}};
 const walls=[{a:{x:140,y:0},b:{x:140,y:200},oneSided:false}];
 const sources=resolveLights({v:1,lights:[source]},[],{dpi:100,rawScale:"5 ft"},walls).sources;
 assert.equal(sources.length,1);
 const shader=nativeAmbientShader(sources);
 assert.match(shader,/float v0=light0\(coord\)/);
 assert.match(shader,/rayWall\(origin, p/);
 assert.match(shader,/clamp\(skyAlpha,0\.0,0\.72\)\*\(1\.0-relief\)/);
 assert.match(shader,/coverage=max\(coverage,v0\)/);
 assert.doesNotMatch(shader,/nativeFxField|fxRadiance|fxExtinction|uniform shader|scene\.eval/);
 assert.equal(nativeAmbientShader([]),NATIVE_AMBIENT_SHADER);
});


test("ambient relief has its own bright-radius response without changing the colored halo",()=>{
 const source={...newLight("relief","Relief",{kind:"fixed",x:100,y:100}),bright:3,outer:6,intensity:70,animation:"steady"};
 const lights=resolveLights({v:1,lights:[source]},[],{dpi:100,rawScale:"5 ft"},[]).sources;
 assert.equal(lights.length,1);
 const mask=nativeAmbientShader(lights),halo=compatibleLightShader(lights);
 assert.match(mask,/bright>0\.0\?1\.0:0\.40/);
 assert.match(mask,/smoothstep\(bright,max\(outer,bright\+0\.00001\),d\)/);
 assert.match(mask,/min\(1\.0,li0\*motion\*1\.65\)/);
 assert.match(halo,/float strength=lightFalloff\(d,bright,outer,lv0\.y\)/);
 assert.doesNotMatch(halo,/li0\*motion\*1\.65/);
});


import {naturalSolarTint,solarAtmosphereSwatch} from "../src/features/environment/solarAtmosphereModel.ts";
test("default solar palette naturally passes through golden hour and blue hour",()=>{
 const scene={...emptySolar(),mode:"manual"};
 const at=m=>deriveSolar({...scene,minute:m});
 const dawn=at(360),day=at(720),gold=at(1050),sunset=at(1080),blue=at(1120),night=at(1320);
 assert.deepEqual(day.tint,[1,1,1]);
 assert.equal(nativeAmbientColor(day).alpha,0);
 assert.ok(dawn.tint[0]>dawn.tint[2]);
 assert.ok(gold.tint[0]>gold.tint[2]);
 assert.ok(sunset.tint[0]>sunset.tint[1]&&sunset.tint[1]>sunset.tint[2]);
 assert.ok(blue.tint[2]>blue.tint[0]);
 assert.ok(night.tint[2]>night.tint[1]&&night.tint[1]>night.tint[0]);
 assert.ok(nativeAmbientColor(gold).alpha>0);
 const warm=nativeAmbientColor(sunset),cold=nativeAmbientColor(night);
 assert.ok(warm.rgb.x>warm.rgb.y&&warm.rgb.y>warm.rgb.z);
 assert.ok(cold.rgb.z>cold.rgb.y&&cold.rgb.y>cold.rgb.x);
 assert.ok(cold.alpha>warm.alpha);
 assert.notEqual(solarAtmosphereSwatch(sunset),solarAtmosphereSwatch(night));
 for(const hours of [{sunrise:6,sunset:18},{sunrise:5,sunset:21},{sunrise:1,sunset:23},{sunrise:11,sunset:13}]){
  for(let m=0;m<1440;m++){
   const a=naturalSolarTint(m/60,hours),b=naturalSolarTint((m+1)/60,hours);
   assert.ok(a.every((v,i)=>v>=0&&v<=1&&Math.abs(v-b[i])<.12),"continuous palette "+m);
  }
  assert.deepEqual(naturalSolarTint(0,hours),naturalSolarTint(24,hours));
 }
});
test("custom saved solar looks remain authoritative, including tinted full brightness",()=>{
 const custom={...defaultSolarCycle(),looks:{...defaultSolarCycle().looks,day:{brightness:100,tint:"#ff8040",saturation:100}}};
 const g=deriveSolar({...emptySolar(),mode:"manual",cycles:[{cycle:custom}]});
 assert.deepEqual(g.tint,[1,.5,.25]);
 assert.equal(g.brightness,1);
 assert.ok(nativeAmbientColor(g).alpha>0);
 assert.equal(solarVisualStatus("advanced",g,true,true,[]).reason,"missing");
});


import {beamInnerAngle,safeSearchSpotRadius} from "../src/features/environment/nativeBeamEdges.ts";
test("native searchlight reveals its distant circular spot without crossing walls or weather limits",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("far","Search",{kind:"fixed",x:0,y:0});
 const source={...setLightProjection(base,"searchBeam"),unit:"grid",bright:15,outer:30,vision:"all",direction:0,animation:"steady"};
 const plan=planMovingLightVision(source,grid,[],2,0,true);
 assert.equal(plan.length,2);
 assert.equal(plan[0].angle,source.coneAngle);
 assert.equal(plan[0].innerAngle,beamInnerAngle(source.coneAngle));
 assert.ok(plan[1].position.y< -1200);
 assert.equal(plan[1].angle,360);
 assert.ok(Math.hypot(plan[1].position.x,plan[1].position.y)+plan[1].radius<=3000);
 const behind={a:{x:-100,y:500},b:{x:100,y:500},oneSided:false};
 assert.deepEqual(planMovingLightVision(source,grid,[behind],2,0,true),plan);
 const across={a:{x:-100,y:-500},b:{x:100,y:-500},oneSided:false};
 assert.equal(planMovingLightVision(source,grid,[across],2,0,true).length,1);
 assert.equal(planMovingLightVision(source,grid,[],2,0,true,1200).length,1);
 const cap=2500,limited=planMovingLightVision(source,grid,[],2,0,true,cap);
 assert.ok(limited.every(p=>Math.hypot(p.position.x,p.position.y)+p.radius<=cap));
 assert.equal(safeSearchSpotRadius({x:0,y:0},{x:0,y:100},20,[{a:{x:-10,y:50},b:{x:10,y:50},oneSided:true}]),0);
 assert.ok(safeSearchSpotRadius({x:0,y:0},{x:0,y:100},20,[{a:{x:10,y:80},b:{x:10,y:120},oneSided:false}])<10);
});
test("fixed projector direct vision feathers its cone, ordinary circular vision stays hard",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("projector","Projector",{kind:"fixed",x:0,y:0});
 const cone={...base,shape:"cone",coneAngle:30,vision:"all"};
 const p=planLightVision({v:1,lights:[cone]},grid,true,true,8)[0];
 assert.equal(p.angle,30);assert.equal(p.innerAngle,21.6);
 const circle=planLightVision({v:1,lights:[{...base,vision:"all"}]},grid,true,true,8)[0];
 assert.equal(circle.innerAngle,360);
});


import {nativeVisionEdges,NATIVE_VISION_RANGE_MAX} from "../src/features/environment/nativeBeamEdges.ts";
test("native vision edge policy preserves all authorized outer angles and ranges",()=>{
 const grid={dpi:100,rawScale:"5 ft"};
 const base=newLight("wide","Wide light",{kind:"fixed",x:0,y:0});
 for(const angle of [5,30,90,180,270,360]){
  const source={...base,unit:"grid",bright:15,outer:30,shape:angle===360?"circle":"cone",coneAngle:angle,vision:"all"};
  const emitter=planNativeEmitters({v:1,lights:[source]},[],grid)[0];
  const direct=planLightVision({v:1,lights:[source]},grid,true,true,8)[0];
  for(const plan of [emitter,direct]){
   assert.equal(plan.radius,3000);assert.equal(plan.angle,angle);
   assert.equal(plan.falloff,.18);assert.equal(plan.innerAngle,nativeVisionEdges(angle).innerAngle);
   assert.ok(plan.innerAngle<=angle);
  }
  const obs={id:"token",visible:true,configured:true,assignment:{playerId:"p"},position:{x:0,y:0},rotation:0,profile:{...newRegisteredVision(),sense:"normal",field:{angle,offset:0,limit:{value:30,unit:"grid"}}},conditions:[]};
  const vision=planPlayerSources([obs],"p","PF2E",grid)[0];
  assert.equal(vision.radius,3000);assert.equal(vision.angle,angle);assert.equal(vision.falloff,.14);
  assert.equal(vision.innerAngle,nativeVisionEdges(angle,"observer").innerAngle);
 }
 assert.equal(planNativeEmitters({v:1,lights:[{...base,unit:"grid",outer:100,bright:30}]},[],grid)[0].radius,NATIVE_VISION_RANGE_MAX);
});
test("extended direct vision fills long emitters with safe additional samples and soft edges",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("long","Long light",{kind:"fixed",x:0,y:0});
 const line={...setLightProjection(base,"line"),unit:"grid",length:12,outer:2,bright:1,direction:90,vision:"all"};
 const plans=planExtendedLightVision(line,grid,[],9);
 assert.ok(plans.length>3&&plans.length<=9);
 assert.ok(plans.every(p=>p.radius===200&&p.innerAngle===360&&p.falloff===.18&&Math.hypot(p.position.x,p.position.y)<=600.001));
 assert.ok(planExtendedLightVision(line,grid,[],2).length<=2);
 const wall={a:{x:0,y:-100},b:{x:0,y:100},oneSided:false};
 assert.deepEqual(planExtendedLightVision(line,grid,[wall],9),[]);
});
test("soft moving beams keep the same readback fingerprint across validated motion",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("soft-motion","Beam",{kind:"fixed",x:0,y:0});
 const beam={...setLightProjection(base,"rotatingBeam"),unit:"grid",bright:4,outer:8,vision:"all"};
 const a=planMovingLightVision(beam,grid,[],1,0,false)[0],b=planMovingLightVision(beam,grid,[],1,1,false)[0];
 const item=p=>({id:"beam",type:"LIGHT",layer:"FOG",metadata:{[NATIVE_PLAYER_OWNER]:p.signature},position:p.position,rotation:p.rotation,visible:true,lightType:"PRIMARY",zIndex:0,attenuationRadius:p.radius,sourceRadius:0,falloff:p.falloff,innerAngle:p.innerAngle,outerAngle:p.angle,disableAutoZIndex:true});
 assert.deepEqual(nativeVisualFingerprint([item(a)]),nativeVisualFingerprint([item(b)]));
 assert.notDeepEqual(nativeVisualFingerprint([item(a)]),nativeVisualFingerprint([{...item(a),innerAngle:a.angle}]));
});


import {nativeLightGuidePoints,searchSpotGuide,lightDragPoint} from "../src/features/environment/lightHandleModel.ts";
test("extended light keeps its configured radius near walls and rejects remote origins across them",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("aperture-range","Wall",{kind:"fixed",x:0,y:0});
 const source={...setLightProjection(base,"wall"),unit:"grid",bright:4,outer:8,length:1,decorative:true,vision:"all"};
 const wall={a:{x:120,y:-1000},b:{x:120,y:1000},oneSided:false};
 const plans=planExtendedLightVision(source,grid,[wall],8);
 assert.equal(plans.length,3);
 assert.ok(plans.every(p=>p.radius===800&&p.angle===180));
 const crossing={a:{x:20,y:-1000},b:{x:20,y:1000},oneSided:false};
 const blocked=planExtendedLightVision(source,grid,[crossing],8);
 assert.equal(blocked.length,2);
 assert.ok(blocked.every(p=>p.position.x<=0&&p.radius===800));
 assert.deepEqual(planExtendedLightVision(source,grid,null,8),[]);
});
test("map light handles match real geometry and never jump on grab",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("guides","Light",{kind:"fixed",x:0,y:0});
 for(const shape of ["circle","cone","line","wall","hearth","windowBeam","searchBeam"]){
  const source={...setLightProjection(base,shape),unit:"grid",bright:3,outer:6,...(shape==="wall"?{length:2,decorative:true}:{})};
  const snap={source,position:{x:0,y:0},rotation:0,grid};
  for(const handle of lightHandles(snap)){
   const result=editLightHandle(snap,handle.kind,handle.point);
   assert.ok(result,shape+" "+handle.kind);
   if(handle.kind==="bright"||handle.kind==="outer")assert.equal(result[handle.kind],source[handle.kind],shape+" "+handle.kind);
   if(handle.kind==="length"||handle.kind==="lengthStart")assert.ok(Math.abs(result.length-source.length)<=.1);
  }
  if(shape==="cone"){
   const coneHandles=lightHandles(snap),angle=coneHandles.find(h=>h.kind==="angle");
   assert.equal(editLightHandle(snap,"angle",angle.point).coneAngle,source.coneAngle);
   const p=coneHandles.find(h=>h.kind==="outer").point;
   assert.ok(Math.abs(Math.atan2(p.x,-p.y)*180/Math.PI)<=source.coneAngle/2);
  }
 }
 const search={...setLightProjection(base,"searchBeam"),unit:"grid",bright:3,outer:6};
 const snap={source:search,position:{x:0,y:0},rotation:0,grid};
 const points=searchSpotGuide(snap);assert.equal(points.length,64);
 const reach=lightHandles(snap).find(h=>h.kind==="spotReach");
 const spotRadius=lightHandles(snap).find(h=>h.kind==="spotRadius");
 assert.equal(editLightHandle(snap,"spotReach",reach.point).beamMotion.reach,search.beamMotion.reach);
 assert.equal(editLightHandle(snap,"spotRadius",spotRadius.point).beamMotion.spot,search.beamMotion.spot);
 assert.deepEqual(lightDragPoint({x:30,y:20},{x:32,y:23},{x:32,y:23}),{x:30,y:20});
 assert.deepEqual(lightDragPoint({x:30,y:20},{x:32,y:23},{x:42,y:13}),{x:40,y:10});
 assert.ok(nativeLightGuidePoints({x:0,y:0},0,180,800).every(p=>p.y<=1e-8));
});


import {parsePlacementPreset,placedLight,lightPlacementKey} from "../src/features/environment/lightPlacementModel.ts";
test("light placement requires a real catalog preset and preserves its full recipe",()=>{
 assert.equal(parsePlacementPreset(null),null);
 assert.equal(parsePlacementPreset("invalid"),null);
 assert.equal(parsePlacementPreset("__proto__"),null);
 assert.notEqual(lightPlacementKey("a"),lightPlacementKey("b"));
 for(const key of GRAPHIC_PRESETS){
  assert.equal(parsePlacementPreset(key),key);
  const p=placedLight(key,"placed","Placed",{x:123,y:456},"PF2E","fr");
  assert.ok(parseLight(p),key);
  assert.deepEqual(p.anchor,{kind:"fixed",x:123,y:456});
  assert.equal(p.graphicPreset,key);
  assert.equal(p.vision,undefined);
  assert.deepEqual(p,compactNewLight(applyGraphicPreset(newLight("placed","Placed",{kind:"fixed",x:123,y:456}),key,"PF2E","fr")));
 }
 assert.equal(placedLight("searchlight","p","Search",{x:0,y:0},"PF2E","fr").projection,"searchBeam");
});


import {visionDistancePreset,visionFieldFalloff} from "../src/features/environment/visionFieldPresets.ts";
import {obstacleSight} from "../src/features/environment/architectureModel.ts";
import {cycleObstacleSight,toggleObstacleLock,openingControls,hitOpeningControl} from "../src/features/environment/architectureEditModel.ts";
test("vision field presets preserve the total range and encode an independent soft edge",()=>{
 const grid={dpi:100,rawScale:"5 ft"},limit=visionDistancePreset("standard"),profile={...newRegisteredVision(),field:{angle:180,offset:0,limit}};
 assert.deepEqual(limit,{value:12,bright:9,unit:"grid"});
 assert.deepEqual(parseVision(profile,"PF2E"),profile);
 assert.equal(visionFieldFalloff(profile.field,1200,grid),.25);
 assert.equal(visionFieldFalloff(profile.field,800,grid),0);
 assert.equal(visionFieldFalloff({angle:360,offset:0,limit:{value:12,unit:"grid"}},1200,grid),.14);
 assert.equal(parseVision({...profile,field:{...profile.field,limit:{...limit,bright:13}}},"PF2E"),null);
 const o={id:"p",configured:true,visible:true,assignment:{playerId:"owner"},position:{x:0,y:0},rotation:0,profile,conditions:[]};
 const p=planPlayerSources([o],"owner","PF2E",grid)[0];
 assert.equal(p.radius,1200);assert.equal(p.angle,180);assert.equal(p.falloff,.25);
});
test("windows and doors have independent passage, sight and lock controls",()=>{
 const a={x:0,y:0},b={x:100,y:0};
 for(const kind of ["door","window"]){
  const path=newWallPath(kind,kind,kind,[a,b]),state={v:1,native:true,paths:[path]};
  assert.equal(collisionSegments(state).length,1);
  assert.equal(planNativeWalls(state).length,1);assert.equal(planNativeWalls(state)[0].visible,kind!=="window");
  const locked=toggleObstacleLock(state,path);
  assert.equal(locked.paths[0].locked,true);
  assert.equal(toggleObstacleDoor(locked,locked.paths[0]),null);
  const open=toggleObstacleDoor(state,path);
  assert.equal(open.paths[0].open,true);
  assert.equal(collisionSegments(open).length,0);
  assert.equal(planNativeWalls(open).length,0);
  assert.equal(toggleObstacleLock(open,open.paths[0]),null);
  const controls=openingControls(path,10);
  assert.equal(controls.length,1);
  assert.deepEqual(controls[0].position,{x:50,y:0});
  assert.equal(hitOpeningControl(state,controls[0].position,10).kind,"open");
  const opaque={...state,paths:[{...path,sight:"both"}]};
  const one=cycleObstacleSight(opaque,opaque.paths[0]);
  assert.equal(obstacleSight(one.paths[0]),"forward");assert.equal(planNativeWalls(one)[0].doubleSided,false);
  const reverse=cycleObstacleSight(one,one.paths[0]);
  assert.deepEqual(planNativeWalls(reverse)[0].position,b);
  const transparent=cycleObstacleSight(reverse,reverse.paths[0]);
  assert.equal(planNativeWalls(transparent).length,1);assert.equal(planNativeWalls(transparent)[0].visible,false);
  assert.equal(collisionSegments(transparent).length,1);
 }
});


import {architectureSelectionPlans,selectedArchitecturePath,applyArchitectureCommand,architectureLineStyle,openingGlyph,ARCHITECTURE_SELECT_STATE} from "../src/features/environment/architectureSelectionModel.ts";
test("selectable architecture has only line proxies and independent context actions",()=>{
 const a={x:10,y:20},b={x:90,y:60},wall=newWallPath("w","Wall","wall",[a,b]),door=newWallPath("d","Door","door",[a,b]),scene={v:1,native:true,paths:[wall,door]};
 const plans=architectureSelectionPlans(scene);
 assert.equal(plans.length,2);
 const line=plans.find(p=>p.path.id==="d");
 assert.deepEqual(openingControls(door,12)[0].position,{x:50,y:40});
 const item={type:"CURVE",visible:false,metadata:line.metadata};
 assert.equal(selectedArchitecturePath(scene,{...item,type:"SHAPE"}),null);
 assert.deepEqual(selectedArchitecturePath(scene,item),door);
 assert.equal(selectedArchitecturePath(scene,{...item,visible:true}),null);
 const locked=applyArchitectureCommand(scene,door,"toggleLock");
 assert.equal(locked.paths[1].locked,true);
 assert.equal(selectedArchitecturePath(locked,item),null);
 assert.equal(architectureSelectionPlans(locked).find(p=>p.path.id==="d").metadata[ARCHITECTURE_SELECT_STATE],"locked");
 assert.equal(applyArchitectureCommand(locked,locked.paths[1],"toggleOpen"),null);
 const transparent=applyArchitectureCommand(scene,wall,"none");
 assert.equal(planNativeWalls(transparent).length,2);
 assert.equal(collisionSegments(transparent).length,2);
 const window=applyArchitectureCommand(scene,wall,"window");
 assert.equal(window.paths[0].kind,"window");
 assert.equal(obstacleSight(window.paths[0]),"none");
 assert.equal(window.paths[0].collision,true);
 assert.equal(architectureLineStyle(wall,false).color,"#000000");
 assert.ok(architectureLineStyle(wall,false).opacity<architectureLineStyle(wall,true).opacity);
});


import {architectureSnapTarget} from "../src/features/environment/architectureEditModel.ts";
test("architecture junction snapping prioritizes exact vertices and avoids the moving vertex",()=>{
 const wall=newWallPath("w","Wall","wall",[{x:0,y:0},{x:100,y:0}]),scene={v:1,native:true,paths:[wall]};
 assert.deepEqual(architectureSnapTarget(scene,{x:96,y:3},10),{x:100,y:0});
 assert.deepEqual(architectureSnapTarget(scene,{x:40,y:3},10),{x:40,y:0});
 assert.deepEqual(architectureSnapTarget(scene,{x:22,y:30},10,[{x:20,y:30}]),{x:20,y:30});
 assert.equal(architectureSnapTarget(scene,{x:102,y:3},10,[],{id:"w",index:1}),null);
 assert.equal(architectureSnapTarget(scene,{x:50,y:50},10),null);
});
test("compact architecture commands toggle sight, direction, passage and opening type independently",()=>{
 const wall=newWallPath("w","Wall","wall",[{x:0,y:0},{x:100,y:0}]);let scene={v:1,native:true,paths:[wall]};
 const run=c=>{scene=applyArchitectureCommand(scene,scene.paths[0],c);assert.ok(scene);return scene.paths[0];};
 assert.equal(obstacleSight(run("toggleSight")),"none");assert.equal(scene.paths[0].collision,true);
 assert.equal(obstacleSight(run("toggleSight")),"both");
 assert.equal(obstacleSight(run("toggleSide")),"forward");
 assert.equal(obstacleSight(run("reverseSide")),"reverse");
 assert.equal(obstacleSight(run("toggleSide")),"both");
 assert.equal(run("toggleCollision").collision,false);
 const window=run("toggleWindow");assert.equal(window.kind,"window");assert.equal(obstacleSight(window),"none");assert.equal(window.collision,true);
 assert.ok(architectureLineStyle(window,false).dash.length);
 assert.equal(run("toggleWindow").kind,"wall");
 assert.equal(run("toggleDoor").kind,"door");
 assert.equal(run("toggleLock").locked,true);
 assert.equal(applyArchitectureCommand(scene,scene.paths[0],"toggleOpen"),null);
 assert.equal(run("toggleLock").locked,false);assert.equal(run("toggleOpen").open,true);
});


import {smokeGeneratedLocal} from "../src/features/environment/visionProviderModel.ts";
import {smokeObstaclePaths,planSmokeMigration,verifiedSmokeSources} from "../src/features/environment/smokeArchitectureMigrationModel.ts";
test("Smoke diagnostic matches the blocking gate even when all native object counts are zero",()=>{
 const token={id:"t",type:"IMAGE",layer:"CHARACTER",metadata:{[SMOKE_PREFIX+"visionRange"]:60}};
 const hidden={id:"line",type:"CURVE",layer:"POINTER",metadata:{[SMOKE_PREFIX+"isVisionLine"]:true}};
 const door={id:"icon",type:"IMAGE",layer:"POINTER",metadata:{[SMOKE_PREFIX+"localDoor"]:true}};
 assert.equal(hasRenderedVisionProvider(SMOKE_PREFIX,[],[token]),false);
 assert.equal(smokeGeneratedLocal(token),false);
 assert.equal(smokeGeneratedLocal(door),true);
 assert.equal(smokeGeneratedLocal(hidden),false);
 const d=inspectVisionProviders({},[hidden],[door,token]);
 assert.equal(d.status,"smokeRendered");assert.equal(d.smokeWalls+d.smokeLights+d.smokeEffects,0);
 assert.equal(d.smokeObstacles,1);assert.equal(d.smokeOther,2);assert.equal(d.smokeBlockers.length,2);
 assert.notEqual(providerItemFingerprint([hidden]),providerItemFingerprint([{...hidden,metadata:{[SMOKE_PREFIX+"isVisionLine"]:false}}]));
});
test("Smoke migration preserves transforms, door states, window passage, winding and disabled walls",()=>{
 const item={id:"source",name:"Door",type:"CURVE",layer:"POINTER",visible:false,position:{x:100,y:200},rotation:90,scale:{x:2,y:1},points:[{x:0,y:0},{x:50,y:0}],style:{closed:false,tension:0},metadata:{[SMOKE_PREFIX+"isVisionLine"]:true,[SMOKE_PREFIX+"blocking"]:true,[SMOKE_PREFIX+"isDoor"]:true,[SMOKE_PREFIX+"doorOpen"]:true,[SMOKE_PREFIX+"disabled"]:true}};
 const door=smokeObstaclePaths(item,{})[0];
 assert.equal(door.kind,"door");assert.equal(door.enabled,true);assert.equal(door.open,true);assert.equal(door.collision,true);assert.equal(obstacleSight(door),"forward");
 assert.ok(Math.abs(door.points[1].x-100)<1e-8);assert.equal(door.points[1].y,300);
 const win={...item,id:"win",metadata:{[SMOKE_PREFIX+"isVisionLine"]:true,[SMOKE_PREFIX+"isWindow"]:true,[SMOKE_PREFIX+"blocking"]:true}};
 const p=smokeObstaclePaths(win,{})[0];assert.equal(p.kind,"window");assert.equal(obstacleSight(p),"none");assert.equal(p.collision,true);
 const disabled={...win,id:"disabled",metadata:{[SMOKE_PREFIX+"isVisionLine"]:true,[SMOKE_PREFIX+"disabled"]:true,[SMOKE_PREFIX+"doubleSided"]:true}};
 assert.equal(smokeObstaclePaths(disabled,{})[0].enabled,false);
 assert.equal(smokeObstaclePaths({...win,metadata:{...win.metadata,[SMOKE_PREFIX+"wallViewers"]:["p"]}},{}),null);
 assert.equal(smokeObstaclePaths(win,{[SMOKE_PREFIX+"elevationMapping"]:[{}]}),null);
 const scene={v:1,paths:[]},plan=planSmokeMigration(scene,[item,win,disabled],{});
 assert.equal(plan.added,3);assert.equal(plan.skipped.length,0);
 assert.deepEqual(verifiedSmokeSources(plan,plan.next,[item,win,disabled],{}),["source","win","disabled"]);
 assert.deepEqual(verifiedSmokeSources(plan,scene,[item,win,disabled],{}),[]);
 assert.deepEqual(verifiedSmokeSources(plan,plan.next,[{...item,rotation:0},win,disabled],{}),["win","disabled"]);
 assert.equal(planSmokeMigration(plan.next,[item,win,disabled],{}).added,0);
});


import {smokeSharedRecoveryAction} from "../src/features/environment/visionProviderModel.ts";
test("Smoke recovery distinguishes passive token settings, real hidden obstructions and shared residue",()=>{
 const tagged=(type,layer,flags,visible=false)=>({id:"x",type,layer,visible,metadata:Object.fromEntries(Object.entries(flags).map(([k,v])=>[SMOKE_PREFIX+k,v]))});
 const token=tagged("SHAPE","PROP",{hasVision:true,visionRange:"60",linkedTo:"token"});
 assert.equal(hasRenderedVisionProvider(SMOKE_PREFIX,[token],[token]),false);
 assert.equal(smokeSharedRecoveryAction(token),"review");
 const line=tagged("CURVE","POINTER",{isVisionLine:true,blocking:true});
 assert.equal(hasRenderedVisionProvider(SMOKE_PREFIX,[line],[]),true);
 assert.equal(smokeSharedRecoveryAction(line),"removeLine");
 assert.equal(smokeSharedRecoveryAction({...line,visible:true}),"review");
 const drawing=tagged("CURVE","DRAWING",{disabled:true});
 assert.equal(smokeSharedRecoveryAction(drawing),"detach");
 assert.equal(smokeSharedRecoveryAction({...drawing,layer:"FOG"}),"review");
 const persisted=tagged("LIGHT","FOG",{isPersistentLight:"token"});
 assert.equal(smokeGeneratedLocal(persisted),true);
 assert.equal(smokeSharedRecoveryAction(persisted),"removeTechnical");
 assert.equal(smokeGeneratedLocal(tagged("IMAGE","POINTER",{isLocalDecal:"token"})),true);
 assert.equal(smokeGeneratedLocal(tagged("SHAPE","POINTER",{isIndicatorRing:true})),true);
 assert.equal(smokeSharedRecoveryAction(tagged("WALL","FOG",{unknown:true})),"review");
 assert.equal(smokeSharedRecoveryAction(tagged("IMAGE","CHARACTER",{hasVision:true})),"review");
});


import {architectureWireRecord,architectureCapacity,encodeArchitecture,MAX_WALL_PATHS,MAX_ARCHITECTURE_BYTES} from "../src/features/environment/architectureModel.ts";
test("large architecture uses compact storage losslessly and retains legacy format for small scenes",()=>{
 const paths=Array.from({length:160},(_,i)=>newWallPath("synthetic-"+i,"Vision Line (Line)","wall",[{x:i*3.125,y:0},{x:i*3.125,y:100.123456789}]));
 const state=parseArchitecture({v:1,paths,native:true,playerVision:true,sharing:"group"});
 assert.ok(state);const wire=architectureWireRecord(state);
 assert.equal(wire.v,2);assert.deepEqual(parseArchitecture(wire),state);
 assert.ok(architectureCapacity(state).bytes<MAX_ARCHITECTURE_BYTES);
 assert.ok(readableEnvironmentRecord(ARCHITECTURE_KEY,wire));
 assert.doesNotThrow(()=>validateEnvironmentScene({[ARCHITECTURE_KEY]:wire},[]));
 assert.equal(architectureWireRecord(emptyArchitecture()).v,1);
 assert.equal(parseArchitecture({...wire,paths:[...wire.paths,wire.paths[0]]}),null);
 assert.equal(parseArchitecture({...wire,paths:Array(MAX_WALL_PATHS+1).fill(wire.paths[0])}),null);
 const broken=structuredClone(wire);broken.paths[0][3]=128;assert.equal(parseArchitecture(broken),null);
 assert.deepEqual(parseArchitecture(encodeArchitecture(state)),state);
});
test("Smoke glass doors and multisegment windows preserve transparency and passage",()=>{
 const base={id:"glass",name:"Glass",type:"CURVE",layer:"POINTER",visible:false,position:{x:0,y:0},scale:{x:1,y:1},points:[{x:0,y:0},{x:100,y:0}],metadata:{[SMOKE_PREFIX+"isVisionLine"]:true,[SMOKE_PREFIX+"isWindow"]:true,[SMOKE_PREFIX+"blocking"]:true,[SMOKE_PREFIX+"isDoor"]:true}};
 const door=smokeObstaclePaths(base,{})[0];assert.equal(door.kind,"door");assert.equal(obstacleSight(door),"none");assert.equal(door.collision,true);
 const window={...base,id:"window",points:[...base.points,{x:100,y:100},{x:0,y:100}],metadata:{...base.metadata,[SMOKE_PREFIX+"isDoor"]:false}};
 const plan=planSmokeMigration(emptyArchitecture(),[base,window],{});
 assert.equal(plan.ready.length,2);assert.equal(plan.added,4);assert.ok(plan.next);
 assert.equal(plan.next.paths.filter(p=>p.kind==="window").length,3);
 assert.deepEqual(verifiedSmokeSources(plan,plan.next,[base,window],{}),["glass","window"]);
});


test("closed windows block by default on conversion and cut, but remain opt-out and do not cast shadows",()=>{
 const wall={...newWallPath("w","Wall","wall",[{x:0,y:0},{x:100,y:0}]),collision:false};
 const scene={v:1,native:true,paths:[wall]};
 const converted=applyArchitectureCommand(scene,wall,"window");
 const window=converted.paths[0];assert.equal(window.collision,true);assert.equal(obstacleSight(window),"none");
 const native=planNativeWalls(converted)[0];assert.equal(native.visible,false);assert.equal(native.blocking,true);
 assert.equal(segmentsAt(converted,0).length,0);
 assert.equal(collisionSegments(converted).length,1);
 assert.equal(planNativeWalls(patchWallPath(converted,"w",{collision:false})).length,0);
 assert.equal(planNativeWalls({...converted,collisions:false}).length,0);
 assert.equal(planNativeWalls(patchWallPath(converted,"w",{open:true})).length,0);
 const cut=cutObstacleDoor(scene,wall,0,.2,.8,"f","tail","Window","window");
 assert.equal(cut.paths[1].collision,true);
 assert.equal(collisionSegments(cut).length,1);
 const opaque=patchWallPath(converted,"w",{sight:"both"});assert.equal(segmentsAt(opaque,0).length,1);
});
test("night appearance preserves GM colors and unmasked authorized colored light sources",()=>{
 const observer={id:"a",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:0,y:0},rotation:0,profile:newRegisteredVision(),conditions:[]};
 const [p]=planPlayerSources([observer],"p1","PF2E",{dpi:100,rawScale:"5 ft"});
 const grey={...p,render:"grey"},colored={...p,tokenId:"light:torch",fixed:true,render:"color",signature:"direct"};
 assert.equal(planNativeAppearance([grey],true),null);
 assert.equal(planNativeAppearance([grey]).shader,NATIVE_GREY_SHADER);
 assert.equal(planNativeAppearance([grey,colored]),null);
 assert.equal(daylightTokenBudget(16,4,"dim",false),12);
 assert.equal(daylightTokenBudget(16,4,"dark",false),12);
});
test("dense architecture retains graphical lights without discarding wall segments",()=>{
 const grid={dpi:100,rawScale:"5 ft"},state={v:1,lights:[newLight("dense","Torch",{kind:"fixed",x:0,y:0})]};
 const walls=Array.from({length:60},(_,i)=>({a:{x:10+i*.5,y:-40},b:{x:10+i*.5,y:40},oneSided:false}));
 const frame=resolveLights(state,[],grid,walls);
 assert.equal(frame.skipped,0);assert.equal(frame.sources[0].segments.length,60);
 assert.match(lightShader(frame.sources).functions,/rayWall\(origin, p/);
});


import {nativeMapLightingConfigured} from "../src/features/environment/nativeFogRenderIsolation.ts";
test("architecture-only and suspended native vision use the bounded map-lighting path",()=>{
 const meta={[ARCHITECTURE_KEY]:{v:1,native:true,paths:[]}};
 assert.equal(nativeMapLightingConfigured(meta),true);
 assert.equal(nativeMapLightingConfigured({...meta,[ARCHITECTURE_KEY]:{...meta[ARCHITECTURE_KEY],playerVision:true,autoVision:false}}),true);
 assert.equal(nativeMapLightingConfigured({...meta,["fr.quentin.tactical-gm-suite/environment/fogCompatibility"]:"external"}),false);
 assert.equal(nativeMapLightingConfigured({}),false);
});
test("ambient relief remains stable through flicker, independently of graphic emission",()=>{
 const lights=resolveLights({v:1,lights:[newLight("fire","Fire",{kind:"fixed",x:100,y:100})]},[],{dpi:100,rawScale:"5 ft"},[]).sources;
 const mask=nativeAmbientShader(lights),halo=compatibleLightShader(lights),dual=lightShader(lights,false,false,true);
 assert.match(mask,/float flickerRadius=1\.0/);
 assert.match(mask,/float motion=max\(0\.85,animated\.x\)/);
 assert.match(halo,/float flickerRadius=animated\.y/);
 assert.match(dual.functions,/float reliefLight0/);
 assert.match(dual.apply,/reliefLight0\(coord\)/);
 assert.match(protectedLightingShader(emptyZones(),lights),/max\(peak,smoothstep\(0\.0,0\.75,coverage\)\)/);
});

import {hasLightEmissionPass} from "../src/features/environment/lightRenderStatus.ts";
test("light status distinguishes actual emission from the ambient relief mask",()=>{
 const ambient={uniforms:[{name:"skyAlpha",value:0.6},{name:"lp0",value:{x:10,y:20,z:30}}]};
 const emission={uniforms:[{name:"lp0",value:{x:10,y:20,z:30}}]};
 assert.equal(hasLightEmissionPass([ambient]),false);
 assert.equal(hasLightEmissionPass([ambient,emission]),true);
 assert.equal(hasLightEmissionPass([{uniforms:[]}]),false);
 assert.equal(hasLightEmissionPass([{uniforms:null}]),false);
});


test("campfire illuminates actual observers in ordinary night without revealing arbitrary fog",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("fire","Fire",{kind:"fixed",x:100,y:100});
 const fire=parseLight({...applyGraphicPreset(base,"campfire","PF2E","fr"),unit:"grid",bright:2,outer:4,length:2,walls:true});
 assert.equal(fire.decorative,undefined);
 assert.equal(fire.vision,undefined);
 const scene={v:1,lights:[fire]},emitters=planNativeEmitters(scene,[],grid);
 assert.equal(emitters.length,1);assert.equal(emitters[0].bright,200);assert.equal(emitters[0].radius,400);
 assert.equal(artificialLightAt(resolveLights(scene,[],grid,[]).sources,{x:150,y:100}),"bright");
 assert.equal(artificialLightAt(resolveLights(scene,[],grid,[]).sources,{x:650,y:100}),"dark");
 assert.equal(planNativeEmitters({v:1,lights:[{...fire,decorative:true}]},[],grid).length,1);
 assert.equal(planNativeEmitters({v:1,lights:[{...fire,walls:false}]},[],grid).length,1);
 assert.equal(applyGraphicPreset(base,"portal","PF2E","fr").decorative,undefined);
 assert.equal(planLightVision(scene,grid,false,true,16,undefined,[],"p1",[]).length,0);
 const observer={id:"p",visible:true,configured:true,assignment:{playerId:"p1"},position:{x:150,y:100},rotation:0,profile:newRegisteredVision(),conditions:[]};
 const dim=planPlayerSources([observer],"p1","PF2E",grid,"individual","dim"),state={v:1,native:true,playerVision:true,nativeLighting:true,paths:[]};
 assert.ok(dim.length);
 const patches=planFixedLitPatches(dim,emitters,state);
 assert.ok(patches.some(p=>p.band==="bright"));
 assert.deepEqual(planFixedLitPatches([],emitters,state),[]);
 assert.deepEqual(planFixedLitPatches(dim,emitters,{...state,magicalDarkness:true}),[]);
 const w=newWallPath("w","Wall","wall",[{x:125,y:-1000},{x:125,y:1000}]);
 assert.deepEqual(planFixedLitPatches(dim,emitters,{...state,paths:[w]}),[]);
 const explicit=parseLight({...fire,vision:"gm"});
 assert.ok(planExtendedLightVision(explicit,grid,[],16).length);
 assert.equal(planLightVision({v:1,lights:[explicit]},grid,false,true,16,undefined,[],"p1",[]).length,0);
});


test("all graphical presets and legacy saved decorative records provide real rules illumination",()=>{
 const grid={dpi:100,rawScale:"5 ft"},base=newLight("legacy","Lamp",{kind:"fixed",x:0,y:0});
 for(const key of GRAPHIC_PRESETS){
  const light=parseLight(applyGraphicPreset(base,key,"PF2E","fr"));
  assert.ok(light,key);assert.equal(light.decorative,undefined,key);
  const old={v:1,lights:[{...light,decorative:true}]},wire=encodeCompactLights(old);
  assert.deepEqual(parseLightRecord(wire),{v:1,lights:[light]},key);
  assert.deepEqual(parseLightRecord(old),{v:1,lights:[light]},key);
  assert.ok(planNativeEmitters(old,[],grid).length,key);
  assert.equal(planLightVision(old,grid,false,true,16,undefined,[],"p",[],{seconds:0,frozen:true}).length,0,key);
 }
 const line={...setLightProjection(base,"line"),unit:"grid",length:4,bright:1,outer:2,direction:90};
 const plans=planNativeEmitters({v:1,lights:[line]},[],grid,{walls:[]});
 assert.equal(plans.length,3);assert.equal(plans[1].sourceId,line.id);
 const blocked=planNativeEmitters({v:1,lights:[line]},[],grid,{walls:[{a:{x:50,y:-500},b:{x:50,y:500},oneSided:false}]});
 assert.ok(blocked.every(p=>p.position.x<50));
 const beam={...setLightProjection(base,"rotatingBeam"),unit:"grid",bright:2,outer:4};
 const moving=planNativeEmitters({v:1,lights:[beam]},[],grid,{motion:{seconds:1,frozen:false}})[0];
 assert.equal(moving.rotation,24);
 const shape={...base,anchor:{kind:"shape",itemId:"shape"}};
 assert.ok(planNativeEmitters({v:1,lights:[shape]},[{id:"shape",position:{x:0,y:0},rotation:0,visible:true,emitter:{points:[-10,-10,10,-10,10,10,-10,10],radius:15}}],grid).length);
});


import {planContinuousLitPatches,shadowDiskClearance} from "../src/features/environment/nativeLitPatchPlanner.ts";
import {MAX_CONTINUOUS_LIT_PATCHES} from "../src/features/environment/nativeMixedLightModel.ts";
test("uniform night reveals a continuous full lamp field instead of two separated bright and dim disks",()=>{
 const scene={v:1,native:true,playerVision:true,paths:[]};
 const o={tokenId:"a",position:{x:-100,y:0},rotation:0,radius:600,angle:360,zIndex:0,lightType:"PRIMARY",render:"color",signature:"a"};
 const lamp={id:"fire",position:{x:0,y:0},rotation:0,angle:360,radius:200,bright:100,zIndex:0,signature:"fire"};
 const patches=planContinuousLitPatches([o],[lamp],scene);
 assert.ok(patches.some(p=>Math.hypot(p.position.x,p.position.y)<.01&&p.radius>=199));
 // The old method's dim annulus was sampled independently, leaving a gap
 // at the bright boundary. The full disk now covers every radial band.
 for(let a=0;a<360;a+=15)for(let r=0;r<=195;r+=5){
  const pos={x:r*Math.cos(a*Math.PI/180),y:r*Math.sin(a*Math.PI/180)};
  assert.ok(patches.some(p=>Math.hypot(pos.x-p.position.x,pos.y-p.position.y)<=p.radius),JSON.stringify(pos));
 }
 const duplicates=planContinuousLitPatches([o,{...o,tokenId:"b"},{...o,tokenId:"c"}],[lamp],scene);
 assert.deepEqual(duplicates.map(p=>[p.position,p.radius,p.band]),patches.map(p=>[p.position,p.radius,p.band]));
 assert.deepEqual(planContinuousLitPatches([], [lamp],scene),[]);
 assert.deepEqual(planContinuousLitPatches([o],[lamp],{...scene,magicalDarkness:true}),[]);
 assert.equal(planContinuousLitPatches([o],[lamp],scene,0).length,0);
 assert.ok(planContinuousLitPatches([o],[lamp],scene,1).length<=1);
 assert.ok(patches.length<=MAX_CONTINUOUS_LIT_PATCHES);
});
test("night shadow clearance uses the actual angular wall shadow and never reveals across either ray",()=>{
 const origin={x:0,y:0},a={x:-10,y:-100},b={x:-10,y:100};
 assert.equal(shadowDiskClearance(origin,{x:200,y:0},a,b,100),100);
 assert.equal(shadowDiskClearance(origin,{x:-200,y:0},a,b,100),0);
 const scene={v:1,native:true,playerVision:true,paths:[newWallPath("w","Wall","wall",[a,b])]};
 const o={tokenId:"a",position:{x:50,y:0},rotation:0,radius:500,angle:360,zIndex:0,lightType:"PRIMARY",render:"color",signature:"a"};
 const lamp={id:"fire",position:origin,rotation:0,angle:360,radius:240,bright:120,zIndex:0,signature:"fire"};
 const patches=planContinuousLitPatches([o],[lamp],scene);
 assert.ok(patches.some(p=>p.radius>60),"wall beside lamp must not reduce every circle to 10px");
 for(const p of patches)for(let a0=0;a0<360;a0+=5){
  const q={x:p.position.x+p.radius*Math.cos(a0*Math.PI/180),y:p.position.y+p.radius*Math.sin(a0*Math.PI/180)};
  assert.ok(Math.hypot(q.x-origin.x,q.y-origin.y)<=lamp.radius+1e-6);
  assert.ok(Math.hypot(q.x-o.position.x,q.y-o.position.y)<=o.radius+1e-6);
  assert.ok(segmentDistance(origin,q,a,b)>0);
  assert.ok(segmentDistance(o.position,q,a,b)>0);
 }
 const blocked=newWallPath("block","Block","wall",[{x:25,y:-1000},{x:25,y:1000}]);
 assert.deepEqual(planContinuousLitPatches([o],[lamp],{...scene,paths:[blocked]}),[]);
 assert.deepEqual(planContinuousLitPatches([{...o,zIndex:1}],[lamp],scene),[]);
});


test("automatic solar appearance no longer changes native observer geometry unless explicitly requested",()=>{
 const solarKey="fr.quentin.tactical-gm-suite/environment/solar",ambientKey="fr.quentin.tactical-gm-suite/environment/rulesAmbient";
 const base={...emptySolar(),mode:"auto",owner:"gm"};
 const day={absoluteDay:1,hour:12,minute:0,biomeId:"plains",seasonId:"summer",weatherState:"clear",moonIllumination:0};
 const architecture={v:1,native:true,playerVision:true,paths:[]};
 const phases=[day,{...day,hour:18,minute:30},{...day,hour:22}].map(d=>({[solarKey]:{...base,grade:deriveSolar(base,d)},[ambientKey]:"auto",[ARCHITECTURE_KEY]:architecture}));
 const night=phases[2];
 assert.equal(nativeSceneAmbient(phases[0]),"bright");
 assert.equal(nativeSceneAmbient(night),"dark");
 assert.deepEqual(phases.map(m=>nativeFogAmbient(m)),["bright","bright","bright"]);
 const grid={dpi:100,rawScale:"5 ft"};
 const o={id:"a",configured:true,visible:true,assignment:{playerId:"p1"},profile:newRegisteredVision(),conditions:[],position:{x:15,y:25},rotation:30};
 const observers=[o],plans=phases.map(m=>planPlayerSources(observers,"p1","PF2E",grid,"individual",nativeFogAmbient(m)));
 assert.ok(plans[0].length);
 assert.deepEqual(plans[1],plans[0]);assert.deepEqual(plans[2],plans[0]);
 assert.deepEqual(planPlayerSources(observers,"p2","PF2E",grid,"individual",nativeFogAmbient(night)),[]);
 const strict={...night,[ARCHITECTURE_KEY]:{...architecture,solarFogRules:true}};
 assert.equal(nativeFogAmbient(strict),"dark");
 assert.deepEqual(planPlayerSources(observers,"p1","PF2E",grid,"individual",nativeFogAmbient(strict)),[]);
 assert.equal(nativeFogAmbient({...night,[ambientKey]:"dark"}),"dark");
 assert.equal(nativeFogAmbient({...night,[ambientKey]:"dim"}),"dim");
 assert.equal(nativeSceneMagic({...night,[ambientKey]:"dark",[ARCHITECTURE_KEY]:{...architecture,magicalDarkness:true}},"dark"),true);
 assert.equal(nativeFogAmbient({[ambientKey]:"auto"}),null);
 assert.deepEqual(parseArchitecture(encodeArchitecture(strict[ARCHITECTURE_KEY])),strict[ARCHITECTURE_KEY]);
 assert.equal(parseArchitecture({...architecture,solarFogRules:false}),null);
 assert.doesNotThrow(()=>validateEnvironmentScene({[ARCHITECTURE_KEY]:strict[ARCHITECTURE_KEY]},[]));
});


import {lightAnchorPosition} from "../src/features/environment/lightModel.ts";
import {linkLight,moveLightBy,controlMove,anchorSignature,LIGHT_CONTROL,LIGHT_CONTROL_BASE,LIGHT_CONTROL_POS} from "../src/features/environment/lightNativeControlModel.ts";
test("light links preserve position and direction; follow moves with token and remote stays independent",()=>{
 const token={id:"t",position:{x:100,y:200},rotation:90,visible:true};
 const base=newLight("lamp","Lamp",{kind:"fixed",x:125,y:230});
 const follow=linkLight(base,[token],token,"follow");
 assert.deepEqual(follow.anchor,{kind:"token",itemId:"t",dx:25,dy:30});
 assert.equal(follow.direction,270);
 const moved={...token,position:{x:300,y:500}};
 assert.deepEqual(lightAnchorPosition(follow.anchor,moved),{x:325,y:530});
 const remote=linkLight(follow,[moved],moved,"remote");
 assert.deepEqual(remote.anchor,{kind:"fixed",x:325,y:530,linkedTokenId:"t"});
 assert.equal(remote.direction,0);
 assert.deepEqual(lightAnchorPosition(remote.anchor,token),{x:325,y:530});
 const drag=moveLightBy(follow,{x:10,y:-20});
 assert.deepEqual(lightAnchorPosition(drag.anchor,moved),{x:335,y:510});
 const grid={dpi:100,rawScale:"5 ft"};
 const frame=resolveLights({v:1,lights:[drag]},[moved],grid,[]);
 assert.deepEqual(frame.sources[0].position,{x:335,y:510});
 const emitters=planNativeEmitters({v:1,lights:[drag]},[moved],grid);
 assert.deepEqual(emitters[0].position,frame.sources[0].position);
 assert.equal(emitters[0].tokenId,undefined);
 assert.deepEqual(parseLightRecord(encodeCompactLights({v:1,lights:[follow,remote].map((l,i)=>({...l,id:"l"+i}))})).lights.map(l=>l.anchor),[follow.anchor,remote.anchor]);
 assert.equal(linkLight({...follow,vision:"owner"},[token],{...token,id:"other"},"remote").vision,undefined);
 assert.equal(linkLight({...follow,vision:"owner"},[token],token,"remote").vision,"owner");
 assert.deepEqual(linkLight(remote,[token],undefined,"detach").anchor,{kind:"fixed",x:325,y:530});
});
test("native light proxy movement is a delta and rejects stale or unhidden handles",()=>{
 const l=newLight("lamp","Lamp",{kind:"fixed",x:100,y:100}),scene={v:1,lights:[l]};
 const proxy={id:"proxy",type:"SHAPE",layer:"POINTER",visible:false,position:{x:140,y:160},metadata:{[LIGHT_CONTROL]:l.id,[LIGHT_CONTROL_BASE]:anchorSignature(l),[LIGHT_CONTROL_POS]:{x:120,y:130}}};
 assert.deepEqual(controlMove(scene,proxy).anchor,{kind:"fixed",x:120,y:130});
 assert.equal(controlMove({...scene,lights:[moveLightBy(l,{x:10,y:0})]},proxy),null);
 assert.equal(controlMove(scene,{...proxy,visible:true}),null);
 assert.equal(controlMove(scene,{...proxy,layer:"PROP"}),null);
 assert.equal(controlMove(scene,{...proxy,position:{x:120,y:130}}),null);
});


import {controlGestureKey,controlCarrierKey,createControlSettle} from "../src/features/environment/lightNativeControlModel.ts";
import {stableVisualWalls} from "../src/features/environment/lightModel.ts";
import {reusableSolarBounds} from "../src/features/environment/solarRenderVerification.ts";
test("native Move waits for the final light gesture and ignores unrelated token positions",()=>{
 let work=null,cancels=0,commits=0;
 const gate=createControlSettle((fn,delay)=>{assert.equal(delay,280);work=fn;return ()=>{work=null;cancels++;};},()=>commits++);
 gate.update("first");assert.equal(gate.pending("first"),true);assert.equal(gate.ready("first"),false);
 gate.update("first");assert.equal(cancels,0);
 gate.update("last");assert.equal(cancels,1);assert.equal(commits,0);
 work();assert.equal(commits,1);assert.equal(gate.ready("last"),true);
 gate.update("[]");assert.equal(gate.ready("last"),false);gate.clear();
 const l=newLight("lamp","Lamp",{kind:"fixed",x:100,y:100}),fixed={v:1,lights:[l]};
 const t={id:"t",position:{x:50,y:60},visible:true};
 assert.equal(controlCarrierKey(fixed,[t]),controlCarrierKey(fixed,[{...t,position:{x:70,y:80}}]));
 const follow={v:1,lights:[{...l,anchor:{kind:"token",itemId:"t"}}]};
 assert.notEqual(controlCarrierKey(follow,[t]),controlCarrierKey(follow,[{...t,position:{x:70,y:80}}]));
 const proxy={id:"p",type:"SHAPE",layer:"POINTER",visible:false,position:{x:100,y:100},metadata:{[LIGHT_CONTROL]:l.id,[LIGHT_CONTROL_BASE]:anchorSignature(l),[LIGHT_CONTROL_POS]:{x:100,y:100}}};
 assert.equal(controlGestureKey([proxy]),"[]");
 assert.equal(controlGestureKey([{...proxy,position:{x:100.1,y:100}}]),"[]");
 assert.notEqual(controlGestureKey([{...proxy,position:{x:110,y:100}}]),"[]");
 assert.equal(controlGestureKey([{...proxy,position:{x:110,y:100},visible:true}]),"[]");
});
test("subpixel follow offsets canonicalize in a single pass",()=>{
 const l=newLight("lamp","Lamp",{kind:"token",itemId:"t",dx:.02,dy:-.03});
 const next=parseLight(l);
 assert.deepEqual(next.anchor,{kind:"token",itemId:"t"});
 assert.deepEqual(parseLight(next),next);
});
test("visual wall halo is stable within its tile and never omits exact occluders",()=>{
 const walls=[-180,-50,20,110,210,400].map(x=>({a:{x,y:-300},b:{x,y:300},oneSided:false}));
 const a={x:40,y:40},b={x:50,y:50};
 assert.deepEqual(stableVisualWalls(a,170,walls,100),stableVisualWalls(b,170,walls,100));
 assert.deepEqual(stableVisualWalls(a,170,walls,undefined),nearbyLightWalls(a,170,walls));
 for(const p of [a,b,{x:-100,y:400}]){
  const exact=nearbyLightWalls(p,170,walls),stable=stableVisualWalls(p,170,walls,100);
  assert.ok(exact.every(w=>stable.includes(w)));
 }
 const dense=Array.from({length:110},(_,i)=>({a:{x:i-55,y:-10},b:{x:i-55,y:10},oneSided:false}));
 assert.deepEqual(stableVisualWalls({x:0,y:0},170,dense,100),nearbyLightWalls({x:0,y:0},170,dense));
});
test("bounded solar movement can reuse the existing effect without relaxing readback verification",()=>{
 const pass={shader:"shader",blend:"SRC_OVER",uniforms:[],z:1,layer:"MAP",bounded:{position:{x:10,y:20},width:200,height:300,map:null}};
 const effect={id:"s",type:"EFFECT",metadata:{"fr.quentin.tactical-gm-suite/environment/localSolar":true},effectType:"STANDALONE",position:{x:0,y:0},width:100,height:100,rotation:0,scale:{x:1,y:1},zIndex:1,disableAutoZIndex:true,layer:"MAP",visible:true,blendMode:"SRC_OVER",sksl:"shader",uniforms:[]};
 assert.equal(solarRenderMatches(effect,pass,true),false);
 assert.equal(reusableSolarBounds(effect,pass,true),true);
 assert.equal(reusableSolarBounds({...effect,sksl:"other"},pass,true),false);
 assert.equal(reusableSolarBounds({...effect,metadata:{}},pass,true),false);
 assert.equal(reusableSolarBounds({...effect,rotation:90},pass,true),false);
});


import {planWallUniforms,wallSlots,wallUniformValues,WALL_UNIFORM_BUDGET} from "../src/features/environment/lightWallUniforms.ts";
import {nativeMotionLights} from "../src/features/environment/nativeLightVisionModel.ts";
import {nativeLightControlsEnabled} from "../src/features/environment/lightNativeControlModel.ts";
test("bounded wall uniforms reuse shader geometry without dropping or inventing blockers",()=>{
 const grid={dpi:100,rawScale:"5 ft"},l=newLight("lamp","Lamp",{kind:"fixed",x:0,y:0});
 const source=resolveLights({v:1,lights:[l]},[],grid,[]).sources[0];
 const wall=(x,oneSided=false)=>({a:{x,y:-100},b:{x,y:100},oneSided});
 const [a]=planWallUniforms([{...source,walls:true,segments:[wall(25),wall(50,true)]}]);
 const [b]=planWallUniforms([{...source,walls:true,segments:[wall(70)]}]);
 assert.equal(wallSlots(a),8);assert.equal(wallSlots(b),8);
 assert.equal(lightGeometryKey([a]),lightGeometryKey([b]));
 assert.equal(compatibleLightShader([a],true),compatibleLightShader([b],true));
 assert.equal(nativeAmbientShader([a]),nativeAmbientShader([b]));
 assert.notDeepEqual(wallUniformValues(a,0),wallUniformValues(b,0));
 assert.deepEqual(wallUniformValues(a,0).slice(0,4).map(u=>u.value),[{x:25,y:-100,z:1},{x:25,y:100,z:0},{x:50,y:-100,z:1},{x:50,y:100,z:1}]);
 assert.deepEqual(wallUniformValues(b,0)[2].value,{x:0,y:0,z:0});
 const dense={...source,walls:true,segments:Array.from({length:96},(_,i)=>wall(i))};
 const [fallback]=planWallUniforms([dense]);
 assert.equal(wallSlots(fallback),0);assert.equal(fallback.segments.length,96);
 const many=planWallUniforms(Array.from({length:16},(_,i)=>({...a,id:String(i),wallUniformSlots:undefined})));
 assert.ok(many.reduce((n,l)=>n+wallSlots(l),0)<=WALL_UNIFORM_BUDGET);
 assert.ok(many.every(l=>l.segments.length===2));
});
test("stable ambient fog does not replan ordinary moving lights; strict and direct sources still do",()=>{
 const ordinary=newLight("a","Lamp",{kind:"token",itemId:"t"}),direct={...ordinary,id:"b",vision:"all"},scene={v:1,lights:[ordinary,direct]};
 assert.deepEqual(nativeMotionLights(scene,"bright",false).lights,[direct]);
 assert.deepEqual(nativeMotionLights(scene,"dim",false),scene);
 assert.deepEqual(nativeMotionLights(scene,"dark",false),scene);
 assert.deepEqual(nativeMotionLights(scene,"bright",true),scene);
 assert.equal(nativeLightControlsEnabled(null),true);assert.equal(nativeLightControlsEnabled("0"),false);
});


import {createCarrierRenderGate} from "../src/features/environment/environmentRenderQueue.ts";
test("linked-token motion is coalesced; structural changes and scene invalidation bypass stale drag work",()=>{
 let work=null,requests=[],cancels=0;
 const gate=createCarrierRenderGate(hard=>requests.push(hard),150,(fn,ms)=>{assert.equal(ms,150);work=fn;return ()=>{work=null;cancels++;};});
 gate.observe("initial","visible");assert.deepEqual(requests,[false]);
 for(let i=0;i<100;i++)gate.observe("move"+i,"visible");
 assert.equal(requests.length,1);
 const pending=work;gate.observe("move99","visible");assert.equal(work,pending);
 work();assert.deepEqual(requests,[false,false]);
 gate.observe("next","visible");const stale=work;
 gate.observe("hidden","hidden");assert.deepEqual(requests,[false,false,false]);stale();assert.equal(requests.length,3);
 gate.observe("moved","hidden");const oldScene=work;gate.reset();oldScene();assert.equal(requests.length,3);
 gate.observe("new scene","visible",true);assert.deepEqual(requests,[false,false,false,true]);
 assert.ok(cancels>=99);
});
test("carrier-only motion keys retain all visibility, wall and non-token geometry changes",()=>{
 const l=newLight("lamp","Lamp",{kind:"token",itemId:"t"}),scene={v:1,lights:[l]};
 const t={id:"t",type:"IMAGE",layer:"CHARACTER",visible:true,position:{x:10,y:20},rotation:0,metadata:{}};
 const w={id:"w",type:"WALL",layer:"FOG",visible:true,position:{x:0,y:0},scale:{x:1,y:1},rotation:0,doubleSided:true,points:[{x:0,y:0},{x:100,y:0}],zIndex:0};
 const moved={...t,position:{x:100,y:200},rotation:45};
 assert.notEqual(lightingItemSignature([t,w],scene),lightingItemSignature([moved,w],scene));
 assert.equal(lightingItemSignature([t,w],scene,true),lightingItemSignature([moved,w],scene,true));
 for(const layer of ["MOUNT","PROP"]){assert.equal(lightingItemSignature([{...t,layer},w],scene,true),lightingItemSignature([{...moved,layer},w],scene,true));assert.notEqual(lightingItemSignature([{...t,layer},w],scene,true),lightingItemSignature([t,w],scene,true));}
 assert.notEqual(lightingItemSignature([t,w],scene,true),lightingItemSignature([{...t,visible:false},w],scene,true));
 assert.notEqual(lightingItemSignature([t,w],scene,true),lightingItemSignature([w],scene,true));
 assert.notEqual(lightingItemSignature([t,w],scene,true),lightingItemSignature([t,{...w,rotation:90}],scene,true));
 assert.equal(controlCarrierKey(scene,[t],true),controlCarrierKey(scene,[moved],true));
 assert.notEqual(controlCarrierKey(scene,[t],true),controlCarrierKey(scene,[{...t,visible:false}],true));
 const remote={v:1,lights:[{...l,anchor:{kind:"fixed",x:0,y:0,linkedTokenId:"t"}}]};
 assert.equal(lightingItemSignature([t,w],remote),lightingItemSignature([moved,w],remote));
 assert.equal(controlCarrierKey(remote,[t]),controlCarrierKey(remote,[moved]));
 const shape={...t,type:"SHAPE",layer:"DRAWING",shapeType:"RECTANGLE",width:50,height:80,scale:{x:1,y:1}},shaped={v:1,lights:[{...l,anchor:{kind:"shape",itemId:"t"}}]};
 assert.notEqual(lightingItemSignature([shape],shaped,true),lightingItemSignature([{...shape,position:{x:20,y:30}}],shaped,true));
});


test("native follow proxies track parent translation without persisting the token motion as a light drag",()=>{
 const l=newLight("lamp","Lamp",{kind:"token",itemId:"t",dx:25,dy:30}),scene={v:1,lights:[l]};
 const t={id:"t",position:{x:100,y:200}},metadata={[LIGHT_CONTROL]:l.id,[LIGHT_CONTROL_BASE]:anchorSignature(l),[LIGHT_CONTROL_POS]:{x:25,y:-5}};
 const proxy={id:"proxy",type:"SHAPE",layer:"POINTER",visible:false,attachedTo:"t",position:{x:125,y:195},metadata};
 const moved={...t,position:{x:300,y:500}},follow={...proxy,position:{x:325,y:495}};
 assert.equal(controlMove(scene,proxy,[t]),null);
 assert.equal(controlMove(scene,follow,[moved]),null);
 assert.equal(controlGestureKey([follow],[moved]),"[]");
 assert.equal(controlMove(scene,follow,[]),null);
 assert.equal(controlMove(scene,{...follow,attachedTo:"other"},[{...moved,id:"other"}]),null);
 const drag={...follow,position:{x:335,y:485}};
 assert.deepEqual(controlMove(scene,drag,[moved]).anchor,{kind:"token",itemId:"t",dx:35,dy:20});
 assert.notEqual(controlGestureKey([drag],[moved]),"[]");
 assert.equal(controlGestureKey([drag],[moved]),controlGestureKey([{...drag,position:{x:135,y:185}}],[t]));
});
test("native map lighting draws emission only around sources, not across the whole map",()=>{
 const l=newLight("lamp","Lamp",{kind:"fixed",x:1000,y:1000}),sources=resolveLights({v:1,lights:[l]},[],{dpi:100,rawScale:"5 ft"},[]).sources;
 const map={min:{x:0,y:0},max:{x:10000,y:10000}},plan=planBoundedSolar(map,sources),grade={brightness:.1,tint:[.7,.8,1],saturation:1,phase:"night",moon:0};
 const passes=nativeSolarPasses(plan,sources,grade,"advanced",1);
 assert.equal(passes.length,2);
 assert.equal(passes[0].bounded.width,10000);
 assert.deepEqual(passes[1].bounded,planBoundedSolar(null,sources));
 assert.ok(passes[1].bounded.width<10000);
 assert.deepEqual(passes[1].uniforms.find(u=>u.name==="solarOrigin").value,passes[1].bounded.position);
});


import {doorStateChange,verifiedDoorDelta,doorDependentVisual} from "../src/features/environment/nativeArchitectureModel.ts";
test("verified door and window changes touch only their native obstacle and retain ordinary vision",()=>{
 const a={x:0,y:0},b={x:100,y:0},c={x:100,y:100};
 const door=newWallPath("d","Door","door",[a,b]),wall=newWallPath("w","Wall","wall",[b,c]),window=newWallPath("f","Window","window",[a,c]);
 const state={v:1,native:true,playerVision:true,paths:[door,wall,window]};
 const items=planNativeWalls(state).map(p=>({...p,id:"local-"+p.id,type:"WALL",layer:"FOG",rotation:0,scale:{x:1,y:1},metadata:{[NATIVE_WALL_OWNER]:p.signature}}));
 const open=patchWallPath(state,"d",{open:true});
 assert.equal(doorStateChange(state,open),true);
 assert.deepEqual(verifiedDoorDelta(state,open,items),{add:[],remove:["local-d"]});
 assert.deepEqual(verifiedDoorDelta(open,state,items.filter(i=>i.id!=="local-d")),{add:[planNativeWalls(state)[0]],remove:[]});
 assert.deepEqual(verifiedDoorDelta(state,patchWallPath(state,"f",{open:true}),items),{add:[],remove:["local-f"]});
 assert.equal(verifiedDoorDelta(state,open,items.slice(1)),null,"unverified prior wall snapshot");
 assert.equal(verifiedDoorDelta(undefined,open,items),null);
 assert.equal(doorStateChange(state,{...open,collisions:false}),false);
 assert.equal(doorStateChange(state,patchWallPath(open,"w",{collision:false})),false);
 const light=(tag,attachedTo)=>({id:"light",type:"LIGHT",attachedTo,metadata:{[NATIVE_PLAYER_OWNER]:JSON.stringify([tag])}});
 assert.equal(doorDependentVisual(light("gm-attached","token")),false);
 assert.equal(doorDependentVisual(light("light-vision")),true);
 assert.equal(doorDependentVisual(light("light-vision","token")),true);
 assert.equal(doorDependentVisual({...light("secondary"),metadata:{[NATIVE_EMITTER_OWNER]:"secondary"}}),true);
 for(const tag of ["extended-light-vision","moving-light-vision","fixed-lit","zone-lit"])assert.equal(doorDependentVisual(light(tag)),true);
 assert.equal(doorDependentVisual({id:"other",type:"LIGHT",metadata:{}}),false);
});


test("opening markers distinguish kind by line pattern and state by color without changing geometry",()=>{
 const pts=[{x:0,y:0},{x:100,y:0}];
 const door=newWallPath("d","Door","door",pts),win=newWallPath("f","Window","window",pts);
 const cases=[
  [door,"#60a5fa",[]],
  [{...door,open:true},"#4ade80",[]],
  [{...door,locked:true},"#f87171",[]],
  [win,"#60a5fa",[6,5]],
  [{...win,open:true},"#4ade80",[6,5]],
  [{...win,locked:true},"#60a5fa",[6,5]],
  [{...door,enabled:false},"#85858a",[]]
 ];
 for(const [p,color,dash] of cases)for(const editing of [false,true]){
  const style=architectureLineStyle(p,editing);
  assert.equal(style.color,color);assert.deepEqual(style.dash,dash);
  assert.deepEqual(p.points,pts);
 }
 const glyphs=cases.slice(0,5).map(([p])=>openingGlyph(p));
 assert.equal(new Set(glyphs.map(g=>JSON.stringify(g))).size,5);
 for(const glyph of glyphs)assert.ok(glyph.every(stroke=>stroke.length>=2&&stroke.every(point=>point.length===2&&point.every(n=>Math.abs(n)<=8))));
 assert.deepEqual(openingGlyph({...win,locked:true}),openingGlyph({...door,locked:true}));
});


import {openingButtonPath,ARCHITECTURE_OPEN_BUTTON,ARCHITECTURE_SELECT_PATH,ARCHITECTURE_SELECT_SIGNATURE} from "../src/features/environment/architectureSelectionModel.ts";
test("native selection recognizes only current local opening snapshots and the active elevation",()=>{
 const d=newWallPath("d","Door","door",[{x:0,y:0},{x:100,y:0}]),scene={v:1,paths:[d]};
 const marker={type:"SHAPE",metadata:{[ARCHITECTURE_OPEN_BUTTON]:true,[ARCHITECTURE_SELECT_PATH]:d.id,[ARCHITECTURE_SELECT_SIGNATURE]:JSON.stringify(d)}};
 assert.deepEqual(openingButtonPath(scene,marker,0),d);
 assert.equal(openingButtonPath(scene,marker,1),null);
 assert.equal(openingButtonPath(scene,{...marker,type:"CURVE"},0),null);
 assert.equal(openingButtonPath(scene,{...marker,metadata:{}},0),null);
 assert.equal(openingButtonPath(patchWallPath(scene,"d",{open:true}),marker,0),null);
 assert.equal(openingButtonPath(patchWallPath(scene,"d",{locked:true}),marker,0),null);
});


test("dense cave lighting supports 256 local blockers while retaining the last wall",()=>{
 const grid={dpi:100,rawScale:"5 ft"},state={v:1,lights:[{...newLight("cave","Cave",{kind:"fixed",x:0,y:0}),bright:3,outer:5,unit:"grid"}]};
 const walls=Array.from({length:255},(_,i)=>({a:{x:-10-i*.1,y:20},b:{x:-10-i*.1,y:30},oneSided:false}));
 walls.push({a:{x:50,y:-40},b:{x:50,y:40},oneSided:false});
 for(const stable of [true,false]){
  const frame=resolveLights(state,[],grid,walls,undefined,stable);
  assert.equal(frame.skipped,0);assert.equal(frame.sources[0].segments.length,256);
  assert.equal(artificialLightAt(frame.sources,{x:100,y:0}),"dark");
  assert.equal(artificialLightAt(frame.sources,{x:0,y:100}),"bright");
  const code=lightShader(frame.sources).functions;
  assert.equal((code.match(/if \(rayWall\(origin, p,/g)||[]).length,256);
  assert.doesNotMatch(code,/wallPenumbra\(/);
 }
 const rejected=resolveLights(state,[],grid,[...walls,{a:{x:60,y:-40},b:{x:60,y:40},oneSided:false}]);
 assert.equal(rejected.sources.length,0);assert.equal(rejected.wallLimited,1);
 assert.equal(resolveLights(state,[],grid,null).wallLimited,1);
 const distant=Array.from({length:2100},(_,i)=>({points:[{x:0,y:0},{x:0,y:10}],position:{x:10000+i,y:10000},scale:{x:1,y:1},rotation:0,visible:true,doubleSided:true}));
 distant.push({points:[{x:50,y:-40},{x:50,y:40}],position:{x:0,y:0},scale:{x:1,y:1},rotation:0,visible:true,doubleSided:true});
 assert.equal(sharedWallSegments(distant),null,"other vision planners retain the old safety budget");
 const expanded=sharedWallSegments(distant,true);assert.equal(expanded.length,2101);
 const frame=resolveLights(state,[],grid,expanded);assert.equal(frame.skipped,0);assert.equal(frame.sources[0].segments.length,1);
 assert.equal(artificialLightAt(frame.sources,{x:100,y:0}),"dark");
});


import {uncoveredPatchEmitters} from "../src/features/environment/nativeLightVisionModel.ts";
import {nativeDenseCompositeShader,denseSolarRegions,denseRegionLight} from "../src/features/environment/nativeSolarPasses.ts";
import {compactNativeHardWalls} from "../src/features/environment/lightHardOcclusion.ts";
test("authorized direct light avoids redundant overlap patches but keeps unauthorized or partial emitters",()=>{
 const grid={dpi:100,rawScale:"5 ft"},source={...newLight("fire","Fire",{kind:"fixed",x:100,y:100}),vision:"all",bright:1,outer:2,unit:"grid"};
 const scene={v:1,lights:[source]};
 const lamps=planNativeEmitters(scene,[],grid),direct=planLightVision(scene,grid,false,true,8,undefined,[],"player",[]);
 assert.equal(lamps.length,1);assert.equal(direct.length,1);
 assert.deepEqual(uncoveredPatchEmitters(lamps,direct),[]);
 assert.deepEqual(uncoveredPatchEmitters(lamps,[]),lamps);
 for(const p of [{...direct[0],radius:direct[0].radius-1},{...direct[0],angle:90},{...direct[0],zIndex:1},{...direct[0],position:{x:101,y:100}},{...direct[0],signature:"unrelated"}])assert.deepEqual(uncoveredPatchEmitters(lamps,[p]),lamps);
 const gmOnly={v:1,lights:[{...source,vision:"gm"}]};
 assert.deepEqual(uncoveredPatchEmitters(lamps,planLightVision(gmOnly,grid,false,true,8,undefined,[],"player",[])),lamps);
});
test("dense multi-light rendering uses one map surface and keeps all source wall geometry",()=>{
 const grid={dpi:100,rawScale:"5 ft"},a={...newLight("a","A",{kind:"fixed",x:300,y:300}),bright:1,outer:2,unit:"grid"};
 const b={...a,id:"b",anchor:{kind:"fixed",x:600,y:300}};
 const source=resolveLights({v:1,lights:[a,b]},[],grid,[]).sources;
 const wall={a:{x:350,y:260},b:{x:350,y:340},oneSided:false};
 const lights=source.map(l=>({...l,segments:Array.from({length:100},()=>wall)}));
 const map={min:{x:0,y:0},max:{x:1000,y:600}},plan=planBoundedSolar(map,lights),night={brightness:.1,tint:[.7,.8,1],saturation:1,phase:"night",moon:0};
 for(const mode of ["map","ambient","particles","advanced"]){
  const passes=nativeSolarPasses(plan,lights,night,mode,1,undefined,undefined,undefined,false);
  assert.equal(passes.length,1,"reference single MAP surface");
  const [pass]=passes;
  assert.equal(pass.layer,"MAP");assert.equal(pass.blend,"SRC_OVER");
  assert.ok(hasLightEmissionPass(passes));
  assert.equal((pass.shader.match(/if \(rayWall\(origin, p,/g)||[]).length,200);
  assert.doesNotMatch(pass.shader,/uniform shader|scene\.eval|uniform mat3/);
  if(mode==="ambient"||mode==="advanced"){
   assert.equal(pass.shader,nativeDenseCompositeShader(mode==="advanced"?lights:withoutLightFx(lights),mode==="advanced"));
   assert.deepEqual(pass.bounded,plan);
   assert.deepEqual(pass.uniforms.find(u=>u.name==="mapMin").value,map.min);
   assert.equal(solarVisualStatus(mode,night,true,true,passes).reason,"applied");
  }else assert.deepEqual(pass.bounded,planBoundedSolar(null,lights));
 }
});


test("dense composite regions are disjoint and conservatively retain point-light blockers",()=>{
 const grid={dpi:100,rawScale:"5 ft"},a={...newLight("a","A",{kind:"fixed",x:200,y:300}),bright:1,outer:2,unit:"grid"};
 const b={...a,id:"b",anchor:{kind:"fixed",x:800,y:300}};
 const source=resolveLights({v:1,lights:[a,b]},[],grid,[]).sources;
 const wall={a:{x:220,y:260},b:{x:220,y:340},oneSided:false};
 const lights=source.map((l,i)=>({...l,segments:Array.from({length:120},(_,j)=>({a:{x:wall.a.x+i*600+j,y:wall.a.y},b:{x:wall.b.x+i*600+j,y:wall.b.y},oneSided:false}))}));
 const map={min:{x:0,y:0},max:{x:1000,y:600}},plan=planBoundedSolar(map,lights),night={brightness:.1,tint:[.7,.8,1],saturation:1,phase:"night",moon:0};
 const regions=denseSolarRegions(plan,lights);
 assert.ok(regions.length>1&&regions.length<=16);
 assert.equal(regions.reduce((n,r)=>n+r.bounded.width*r.bounded.height,0),plan.width*plan.height);
 for(const [i,{bounded:q}] of regions.entries())for(const {bounded:r} of regions.slice(i+1)){
  assert.ok(q.position.x+q.width<=r.position.x||r.position.x+r.width<=q.position.x||q.position.y+q.height<=r.position.y||r.position.y+r.height<=q.position.y);
 }
 const passes=nativeSolarPasses(plan,lights,night,"advanced",1);
 assert.equal(passes.length,regions.length);
 assert.ok(hasLightEmissionPass(passes));
 assert.ok(regions.some(r=>r.sources.length===1));
 assert.ok(regions.some(r=>r.sources.some(l=>l.hardWallOnly&&l.segments.length<120)));
 for(let x=10;x<1000;x+=23)for(let y=10;y<600;y+=29){
  const found=regions.filter(({bounded:r})=>x>=r.position.x&&x<r.position.x+r.width&&y>=r.position.y&&y<r.position.y+r.height);
  assert.equal(found.length,1);
  for(const l of lights){
   if(Math.hypot(x-l.position.x,y-l.position.y)>=l.outer)continue;
   const local=found[0].sources.find(q=>q.id===l.id);assert.ok(local);
   for(const w of l.segments){
    const p=l.position,dx=x-p.x,dy=y-p.y,sx=w.b.x-w.a.x,sy=w.b.y-w.a.y,det=dx*sy-dy*sx;
    if(Math.abs(det)<.00001)continue;
    const ax=w.a.x-p.x,ay=w.a.y-p.y,t=(ax*sy-ay*sx)/det,u=(ax*dy-ay*dx)/det;
    if(t>.00001&&t<=1&&u>=0&&u<=1)assert.ok(local.segments.includes(w),"intersecting wall retained");
   }
  }
 }
});


test("dense runtime uses literal walls and omits only already disabled soft shadows",()=>{
 const grid={dpi:100,rawScale:"5 ft"},a={...newLight("a","A",{kind:"fixed",x:200,y:300}),walls:true,bright:1,outer:2,unit:"grid"};
 const b={...a,id:"b",anchor:{kind:"fixed",x:450,y:300}};
 const source=resolveLights({v:1,lights:[a,b]},[],grid,[]).sources;
 const wall={a:{x:220,y:260},b:{x:220,y:340},oneSided:false};
 const lights=source.map(l=>({...l,segments:Array.from({length:40},()=>wall),shadowSoftness:0,wallUniformSlots:64}));
 const plan=planBoundedSolar({min:{x:0,y:0},max:{x:1000,y:600}},lights),night={brightness:.1,tint:[.7,.8,1],saturation:1,phase:"night",moon:0};
 assert.equal(denseRegionLight(lights[0]).hardWallOnly,true);
 assert.equal(denseRegionLight({...lights[0],shadowSoftness:45}).hardWallOnly,false);
 const passes=nativeSolarPasses(plan,lights,night,"advanced",1);
 assert.ok(passes.length);
 for(const pass of passes){assert.doesNotMatch(pass.shader,/wallPenumbra|uniform vec3 lw[AB]/);assert.ok(!pass.uniforms.some(u=>/^lw[AB]/.test(u.name)));}
 const soft=lights.map(l=>({...l,shadowSoftness:45}));
 assert.ok(nativeSolarPasses(plan,soft,night,"advanced",1).some(p=>p.shader.includes("wallPenumbra")));
});

import {lightRenderMetrics} from "../src/features/environment/lightRenderStatus.ts";
test("light render diagnostics report actual surface and shader sizes",()=>{
 assert.deepEqual(lightRenderMetrics([{sksl:"abc",uniforms:[{name:"lp0"},{name:"lp1"},{name:"skyAlpha"}]},{sksl:"abcde",uniforms:[{name:"lp0"}]}]),{surfaces:2,maxShaderChars:5,maxUniforms:3,maxSources:2});
 assert.deepEqual(lightRenderMetrics([]),{surfaces:0,maxShaderChars:0,maxUniforms:0,maxSources:0});
});

test("hard disk compaction retains the nearest real blockers and preserves ray results",()=>{
 const grid={dpi:100,rawScale:"5 ft"},a={...newLight("hearth","Hearth",{kind:"fixed",x:0,y:0}),projection:"hearth",length:.5,shape:"circle",bright:1,outer:3,unit:"grid",walls:true,shadowSoftness:0};
 const near={a:{x:50,y:-40},b:{x:50,y:40},oneSided:false};
 const far={a:{x:100,y:-20},b:{x:100,y:20},oneSided:false};
 const partial={a:{x:100,y:70},b:{x:100,y:120},oneSided:false};
 const reversed={a:near.b,b:near.a,oneSided:true};
 const fixture=resolveLights({v:1,lights:[a]},[],grid,[near,far,partial]).sources[0];
 assert.ok(fixture.areaRadius>0);
 const hard={...fixture,hardWallOnly:true};
 const compact=compactNativeHardWalls(hard);
 assert.equal(compact.compactHardWalls,true);
 assert.deepEqual(compact.segments,[near,partial]);
 assert.ok(compactNativeHardWalls({...hard,segments:[reversed,far]}).segments.includes(far),"back-facing one-sided wall cannot hide another wall");
 assert.deepEqual(compactNativeHardWalls({...hard,hardWallOnly:false}).segments,hard.segments);
 assert.deepEqual(compactNativeHardWalls({...hard,areaRadius:undefined,lineHalfLength:25}).segments,hard.segments);
 for(let x=-250;x<=250;x+=5)for(let y=-250;y<=250;y+=5){
  const p={x,y};
  assert.equal(hard.segments.some(w=>rayBlocked(hard.position,p,w)),compact.segments.some(w=>rayBlocked(hard.position,p,w)));
 }
 const original=nativeDenseCompositeShader([hard],false),optimized=nativeDenseCompositeShader([compact],false);
 assert.ok(optimized.length<original.length);
 assert.doesNotMatch(optimized,/rayWall\(origin, p,/);
 assert.match(optimized,/rayWall\(lp0\.xy,p,/);
});

import {roomConnectedLights,createLightRoomGate} from "../src/features/environment/nativeLightRoomGate.ts";
test("light room gate requires an observer and follows closed/open doors and windows",()=>{
 const a={x:0,y:0},b={x:100,y:0},c={x:100,y:100},d={x:0,y:100};
 const door=newWallPath("door","Door","door",[{x:100,y:40},{x:100,y:60}]);
 const state={v:1,native:true,playerVision:true,paths:[newWallPath("a","A","wall",[a,b,{x:100,y:40}]),door,newWallPath("b","B","wall",[{x:100,y:60},c,d,a])]};
 const observer={position:{x:50,y:50},zIndex:0};
 const inside={...newLight("inside","Inside",{kind:"fixed",x:60,y:70}),vision:"all"};
 const outside={...inside,id:"outside",anchor:{kind:"fixed",x:150,y:50}};
 const scene={v:1,lights:[inside,outside]};
 const ids=result=>result.scene.lights.map(l=>l.id);
 assert.deepEqual(ids(roomConnectedLights(scene,state,[],[])),[]);
 assert.deepEqual(ids(roomConnectedLights(scene,state,[observer],[])),["inside"]);
 assert.deepEqual(roomConnectedLights(scene,state,[observer],[]).blocked,["outside"]);
 assert.deepEqual(ids(roomConnectedLights(scene,patchWallPath(state,"door",{open:true}),[observer],[])),["inside","outside"]);
 const window={...door,kind:"window",sight:"none"};
 const glazed={...state,paths:[state.paths[0],window,state.paths[2]]};
 assert.deepEqual(ids(roomConnectedLights(scene,glazed,[observer],[])),["inside"]);
 assert.deepEqual(ids(roomConnectedLights(scene,patchWallPath(glazed,"door",{open:true}),[observer],[])),["inside","outside"]);
 assert.deepEqual(ids(roomConnectedLights(scene,state,[{...observer,position:{x:150,y:50}}],[])),["outside"]);
 assert.deepEqual(ids(roomConnectedLights(scene,state,[{...observer,zIndex:1}],[])),[]);
 const remote={...outside,anchor:{...outside.anchor,linkedTokenId:"t"}};
 assert.deepEqual(ids(roomConnectedLights({v:1,lights:[remote]},state,[observer],[{id:"t",position:observer.position,rotation:0,visible:true}])),[]);
 const carried={...outside,anchor:{kind:"token",itemId:"t"}};
 assert.deepEqual(ids(roomConnectedLights({v:1,lights:[carried]},state,[observer],[{id:"t",position:observer.position,rotation:0,visible:true}])),["outside"]);
 assert.equal(scene.lights.length,2);
});
test("open portals can connect a bent passage without crossing closed barriers",()=>{
 // Vertical wall divides a rectangular enclosure. A low opening and a
 // horizontal wall make the direct ray impossible; use open door waypoints.
 const w=(id,points)=>newWallPath(id,id,"wall",points);
 const p=(x,y)=>({x,y});
 const door={...newWallPath("door","Door","door",[p(100,70),p(100,90)]),open:true};
 const state={v:1,paths:[w("shell",[p(0,0),p(200,0),p(200,150),p(0,150),p(0,0)]),w("upper",[p(100,0),p(100,70)]),door,w("lower",[p(100,90),p(100,150)])]};
 const o={position:p(50,30),zIndex:0},target=p(150,30);
 assert.equal(createLightRoomGate(state,[o])(target,0),true);
 assert.equal(createLightRoomGate({...state,paths:state.paths.map(x=>x.id==="door"?{...x,open:false}:x)},[o])(target,0),false);
});

test("room vision follows concave caves and internal pillars without opening a sealed room",()=>{
 const p=(x,y)=>({x,y}),w=(id,points,closed=false)=>newWallPath(id,id,"wall",points,closed);
 // L-shaped cave: no open door and no straight ray from token to campfire.
 const shell=w("cave",[p(0,0),p(200,0),p(200,60),p(60,60),p(60,200),p(0,200)],true);
 const observer={position:p(30,170),zIndex:0},target=p(170,30);
 const state={v:1,native:true,playerVision:true,paths:[shell]};
 const lamp={...newLight("fire","Campfire",{kind:"fixed",...target}),vision:"all",walls:true,projection:"hearth",length:1};
 const scene={v:1,lights:[lamp]};
 assert.equal(createLightRoomGate(state,[observer])(target,0),true);
 assert.deepEqual(roomConnectedLights(scene,state,[observer],[]).scene.lights,[lamp]);
 const partition=w("partition",[p(0,90),p(60,90)]);
 assert.equal(createLightRoomGate({...state,paths:[shell,partition]},[observer])(target,0),false);
 // A closed window remains a room barrier even if its native sight is transparent.
 const window={...newWallPath("window","Window","window",[p(20,90),p(40,90)]),sight:"none"};
 const a=w("left",[p(0,90),p(20,90)]),b=w("right",[p(40,90),p(60,90)]);
 const closed={...state,paths:[shell,a,window,b]};
 assert.equal(createLightRoomGate(closed,[observer])(target,0),false);
 assert.equal(createLightRoomGate(patchWallPath(closed,"window",{open:true}),[observer])(target,0),true);
 const room=w("room",[p(0,0),p(300,0),p(300,200),p(0,200)],true);
 const pillar=w("pillar",[p(130,70),p(170,70),p(170,130),p(130,130)],true);
 const chamber={v:1,paths:[room,pillar]};
 assert.equal(createLightRoomGate(chamber,[{position:p(60,100),zIndex:0}])(p(240,100),0),true);
 assert.equal(createLightRoomGate(chamber,[{position:p(60,100),zIndex:0}])(p(150,100),0),false);
});
test("an isolated source cannot exhaust the route budget for another light in the same cave",()=>{
 const p=(x,y)=>({x,y}),w=(id,points)=>newWallPath(id,id,"wall",points,true);
 const shell=w("cave",[p(0,0),p(200,0),p(200,60),p(60,60),p(60,200),p(0,200)]);
 const room=w("closed",[p(220,0),p(300,0),p(300,80),p(220,80)]);
 const observer={position:p(30,170),zIndex:0},state={v:1,paths:[shell,room]};
 const gate=createLightRoomGate(state,[observer]);
 assert.equal(gate(p(250,40),0),false);
 assert.equal(gate(p(170,30),0),true);
 assert.equal(gate(p(170,30),1),false);
});

import {createNativeDeleteTracker} from "../src/features/environment/nativeDeleteTracker.ts";
test("native delete requires a known locally selected handle and ignores cleanup",()=>{
 let time=100;
 const t=createNativeDeleteTracker(()=>time);
 t.select(["a"]);assert.deepEqual(t.missing(new Set()),[]);
 t.remember([["a","wall"],["b","lamp"]]);
 t.select(["a"]);t.select([]);time+=100;
 assert.deepEqual(t.missing(new Set()),["wall"]);
 assert.deepEqual(t.missing(new Set()),[]);
 t.remember([["c","door"]]);t.select(["c"]);t.forget(["c"]);
 assert.deepEqual(t.missing(new Set()),[]);
 t.remember([["d","window"]]);t.select(["d"]);t.clear();
 assert.deepEqual(t.missing(new Set()),[]);
 t.remember([["e","light"]]);t.select(["e"]);t.select([]);time+=1600;
 assert.deepEqual(t.missing(new Set()),[]);
 t.remember([["f","wall"],["g","door"]]);t.select(["f","g"]);
 assert.deepEqual(t.missing(new Set()),["wall","door"]);
});

import {solarSceneType,setSolarSceneType,solarCycleBiome} from "../src/features/environment/solarModel.ts";
test("scene solar type overrides the calendar without changing its time or biome",()=>{
 const base={...emptySolar(),mode:"auto",owner:"gm"},climate={absoluteDay:1,hour:12,minute:0,biomeId:"cave",weatherState:"clear",moonIllumination:100};
 const original=JSON.stringify(climate),legacy={...base,indoor:true};
 assert.equal(solarSceneType(base),"auto");
 assert.equal(solarSceneType(legacy),"underground");
 assert.deepEqual(parseSolar(legacy),legacy);
 assert.equal(deriveSolar(base,climate).phase,"indoor");
 const outside=setSolarSceneType(legacy,"outside",climate);
 assert.equal(outside.indoor,false);
 assert.equal(outside.grade.phase,"day");
 assert.equal(solarRulesLight(outside),"bright");
 assert.deepEqual(parseSolar(outside),outside);
 assert.equal(deriveSolar(outside,{...climate,hour:0}).phase,"night");
 assert.equal(solarCycleBiome(outside,"cave"),undefined);
 assert.equal(solarCycleBiome(outside,"forest"),"forest");
 assert.equal(solarCycleBiome(base,"cave"),"cave");
 const inside=setSolarSceneType(base,"inside",{...climate,biomeId:"forest"});
 const below=setSolarSceneType(base,"underground",{...climate,biomeId:"forest"});
 for(const state of [inside,below]){
  assert.equal(state.grade.phase,"indoor");assert.equal(state.grade.moon,0);
  assert.equal(solarRulesLight(state),"dark");
  assert.deepEqual(parseSolar(state),state);
  assert.deepEqual(deriveSolar(state,{...climate,hour:0}),deriveSolar(state,climate));
 }
 assert.ok(inside.grade.brightness>below.grade.brightness);
 assert.equal(setSolarSceneType(outside,"auto",climate).grade.phase,"indoor");
 assert.equal(setSolarSceneType(below,"outside").grade,undefined);
 assert.equal(setSolarSceneType(base,"underground").grade.phase,"indoor");
 assert.equal(JSON.stringify(climate),original);
 assert.equal(solarSceneType(base),"auto");
 assert.deepEqual(parseSolar({...base,sceneType:"invalid"}),emptySolar());
});
test("forced outdoor solar cycle and phase buttons ignore underground-only profiles",()=>{
 const base={...emptySolar(),mode:"auto",owner:"gm",cycles:[{biomeId:"cave",cycle:defaultSolarCycle({sunrise:10,sunset:20})}]};
 const climate={absoluteDay:0,hour:8,minute:0,biomeId:"cave"};
 const outside=setSolarSceneType(base,"outside",climate);
 assert.equal(outside.grade.phase,"day");
 assert.equal(calendarPhaseMinute(outside,climate,"day"),720);
 assert.equal(calendarPhaseMinute(base,climate,"day"),900);
});
