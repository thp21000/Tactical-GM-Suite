import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join,dirname} from "node:path";
import {protectedLightingShader} from "../src/features/environment/protectedLightingShader.ts";
import {newLight,resolveLights} from "../src/features/environment/lightModel.ts";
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
