import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join,dirname} from "node:path";
import {lightShader} from "../src/features/environment/lightShader.ts";
import {protectedLightingShader} from "../src/features/environment/protectedLightingShader.ts";
import {MAX_LIGHTS,newLight,resolveLights} from "../src/features/environment/lightModel.ts";
import {GRAPHIC_PRESETS,applyGraphicPreset} from "../src/features/environment/lightGraphicPresets.ts";
import {LIGHT_FX_KINDS,budgetLightFrame} from "../src/features/environment/lightFxModel.ts";
import {withoutLightFx} from "../src/features/environment/lightRenderRecovery.ts";
import {emptyZones} from "../src/features/environment/zoneModel.ts";
const require=createRequire(join(process.env.TGM_SKSL_NODE_MODULES||process.cwd(),"package.json"));
const init=require("canvaskit-wasm");
const dir=dirname(require.resolve("canvaskit-wasm"));
const ck=await init({locateFile:file=>join(dir,file)});
const grid={dpi:100,rawScale:"5 ft"};
const base=newLight("light","Light",{kind:"fixed",x:100,y:100});
const resolve=(lights,walls=[])=>budgetLightFrame(resolveLights({v:1,lights},[],grid,walls).sources,"high",true);
function compile(name,lights,walls=[]){
 const source=protectedLightingShader(emptyZones(),resolve(lights,walls));
 let error="";
 const effect=ck.RuntimeEffect.Make(source,message=>{error+=message;});
 assert.ok(effect,name+": "+error);
 effect.delete();
 console.log("SkSL OK:",name);
}
compile("no FX",[base]);
for(const kind of LIGHT_FX_KINDS)compile(kind,[{...base,fx:{kind,enabled:true}}]);
for(const key of GRAPHIC_PRESETS)compile(key,[applyGraphicPreset(base,key,"PF2E","fr")]);
compile("four campfires",Array.from({length:4},(_,i)=>applyGraphicPreset({...base,id:"fire"+i},"campfire","PF2E","fr")));
compile("twelve emitters",Array.from({length:12},(_,i)=>({...base,id:"light"+i,fx:{kind:"embers",enabled:true}})));

for(const key of GRAPHIC_PRESETS){
 const lights=withoutLightFx([applyGraphicPreset(base,key,"PF2E","fr")]);
 compile("recovery "+key,lights);
}

const walls=[
 {a:{x:140,y:65},b:{x:140,y:115},oneSided:false},
 {a:{x:140,y:145},b:{x:140,y:200},oneSided:false},
 {a:{x:60,y:160},b:{x:140,y:160},oneSided:true}
];
for(const key of ["torch","campfire","neon","wallTorch","window","searchlight"]){
 compile("wall penumbra "+key,[applyGraphicPreset(base,key,"PF2E","fr")],walls);
}
compile("multiple wall-lit emitters",Array.from({length:4},(_,i)=>applyGraphicPreset({...base,id:"wallfire"+i},"campfire","PF2E","fr")),walls);

// Compile the normal lighting fragment in isolation as well as the
// protected path, without requiring the browser-only Owlbear SDK.
for(const key of GRAPHIC_PRESETS){
 const lights=resolve([applyGraphicPreset(base,key,"PF2E","fr")],walls);
 const code=lightShader(lights);
 const source=code.declarations+"\n"+code.functions+"\nhalf4 main(float2 coord){vec3 rgb=vec3(0.18,0.48,0.78);vec3 graded=rgb*0.4;\n"+code.apply+"\nreturn half4(half3(clamp(graded,0.0,1.0)),1.0);}";
 let error="";const effect=ck.RuntimeEffect.Make(source,message=>{error+=message;});
 assert.ok(effect,"normal optical fragment "+key+": "+error);effect.delete();
}

compile("sixteen emitters, bounded FX",Array.from({length:MAX_LIGHTS},(_,i)=>({...base,id:"expanded"+i,anchor:{kind:"fixed",x:100+i*50,y:100},fx:{kind:"embers",enabled:true}})));
compile("sixteen mixed emitters with walls",Array.from({length:MAX_LIGHTS},(_,i)=>applyGraphicPreset({...base,id:"mixed"+i,anchor:{kind:"fixed",x:100+i*50,y:100}},["torch","lantern","campfire","neon"][i%4],"PF2E","fr")),walls);

// Distant and extended sources still compile as a single pass, while
// the broad phase skips expensive paths at every non-overlapping pixel.
compile("sixteen separated lights",Array.from({length:MAX_LIGHTS},(_,i)=>applyGraphicPreset({...base,id:"far"+i,anchor:{kind:"fixed",x:100+i*3000,y:100}},["campfire","neon","searchlight","stainedGlass"][i%4],"PF2E","fr")),walls);

const denseFxWalls=Array.from({length:24},(_,i)=>({a:{x:140+i*2,y:70},b:{x:140+i*2,y:110},oneSided:i%2===0}));
compile("particle wall collision dense budget",[{...applyGraphicPreset(base,"campfire","PF2E","fr"),walls:true}],denseFxWalls);
compile("particle wall collision mixed sources",["torch","campfire","window","neon","alienSpore","lighthouse"].map((key,i)=>({...applyGraphicPreset({...base,id:"collision"+i},key,"PF2E","fr"),walls:true})),walls);
