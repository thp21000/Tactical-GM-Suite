import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ARCHITECTURE_KEY} from "../src/features/environment/architectureModel.ts";
import {FOG_RENDER_CHANNELS,parseFogRenderSelection,nativeFogConfigured,fogViewportAllowed} from "../src/features/environment/nativeFogRenderIsolation.ts";
const native={[ARCHITECTURE_KEY]:{v:1,paths:[],native:true,playerVision:true}};
test("native fog isolates every optional viewport channel by default",()=>{
 const safe=parseFogRenderSelection(null);
 assert.equal(nativeFogConfigured(native),true);
 assert.deepEqual(safe,{solar:false,weather:false,fx:false});
 for(const channel of FOG_RENDER_CHANNELS){
  assert.equal(fogViewportAllowed(native,channel,safe),false);
  assert.equal(fogViewportAllowed({},channel,safe),true);
  assert.equal(fogViewportAllowed({[ARCHITECTURE_KEY]:{...native[ARCHITECTURE_KEY],autoVision:false}},channel,safe),true);
  const selection={...safe,[channel]:true};
  for(const other of FOG_RENDER_CHANNELS)assert.equal(fogViewportAllowed(native,other,selection),other===channel);
 }
 assert.deepEqual(parseFogRenderSelection('{"solar":true}'),safe);
 assert.deepEqual(parseFogRenderSelection("invalid"),safe);
 assert.deepEqual(parseFogRenderSelection('{"solar":true,"weather":false,"fx":true}'),{solar:true,weather:false,fx:true});
});
test("all three background renderers observe the isolation setting, native engine is independent",()=>{
 const source=name=>readFileSync(new URL("../src/features/environment/"+name+".ts",import.meta.url),"utf8");
 for(const [name,channel] of [["environmentSolarBackground","solar"],["environmentBackground","weather"],["environmentFxBackground","fx"]]){
  const code=source(name);
  assert.match(code,new RegExp('!localFogViewportAllowed\\(\\w+,"'+channel+'"\\)'));
  assert.ok(code.includes("nativeFogConfigured(meta)"));
  assert.match(code,/\.key===LOCAL_FOG_RENDER_ISOLATION/);
 }
 assert.doesNotMatch(source("nativePlayerVisionBackground"),/nativeFogRenderIsolation|localFogViewportAllowed/);
});
