import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=name=>readFileSync(new URL("../src/features/environment/"+name+".ts",import.meta.url),"utf8");
test("renderers clear their caches on deactivation and backgrounds clear only loaded renderers",()=>{
 for(const [background,renderer,clear] of [
  ["environmentBackground","environmentWeatherRenderer","clearWeatherRenderCache"],
  ["environmentSolarBackground","solarRenderer","clearSolarRenderCache"],
  ["environmentFxBackground","environmentFxRenderer","clearFxRenderCache"]
 ]){
  const bg=source(background),code=source(renderer);
  assert.ok(code.includes("export function "+clear+"()"));
  assert.ok(bg.includes("clearRendererCache="+clear));
  // Other lifecycle cleanup may precede cache invalidation; verify the
  // cache clear remains inside the scene-ready handler.
  const sceneReady=bg.split("\n").find(line=>line.includes("subscribeSceneReady(()=>{"));
  assert.ok(sceneReady,background+" scene-ready handler");
  assert.match(sceneReady,/subscribeSceneReady\(\(\)=>\{[^}]*clearRendererCache\?\.\(\);/);
  if(background==="environmentSolarBackground")assert.match(sceneReady,/carrierRender\.reset\(\);/);
  assert.match(bg,/watchRenderRefresh\(\(\)=>\{clearRendererCache\?\.\(\);/);
  assert.ok(!bg.split("\n").some(line=>line.startsWith("import ")&&line.includes("./"+renderer)));
 }
 assert.ok(source("environmentWeatherRenderer").includes('if(quality==="off")clearWeatherRenderCache()'));
 assert.ok(source("solarRenderer").includes("if(!active)clearSolarRenderCache()"));
 assert.ok(source("environmentFxShader").includes('if(quality==="off"){memo.clear();return null;}'));
});
