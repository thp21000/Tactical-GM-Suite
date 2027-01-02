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


test("one-way architecture direction guides stay in editing and are cleaned when leaving it",()=>{
 const code=source("environmentArchitectureTool");
 assert.match(code,/const editing=!!mode&&mode!=="play"&&mode!=="operate"/);
 assert.match(code,/if\(editing&&p\.enabled&&!p\.open&&\(sight==="forward"\|\|sight==="reverse"\)\)/);
 assert.match(code,/getItems\(architectureGuideOwned\)/);
 assert.match(code,/if\(items\.length\)await OBR\.scene\.local\.deleteItems\(items\.map\(i=>i\.id\)\)/);
 assert.match(code,/onDeactivate\(\)\{inputRevision\+\+;cancel\(\);mode=undefined;guides\.schedule\(true\);\}/);
 assert.match(code,/OBR\.tool\.onToolChange\(id=>\{if\(id!==TOOL\)\{inputRevision\+\+;cancel\(\);mode=undefined;guides\.schedule\(true\);\}\}\)/);
});


test("native opening selection uses local buttons and direct teleport menus are retired",()=>{
 const tool=source("environmentArchitectureTool"),collision=source("architectureCollisionBackground");
 assert.match(tool,/openingButtons\.get\(ids\[0\]\)/);
 assert.match(tool,/OBR\.player\.deselect\(\[button\.id\]\)/);
 assert.match(tool,/mapChange\(old=>toggleObstacleDoor\(old,path\)\)/);
 assert.match(collision,/\[menuId,stageId,destinationId\]\.map\(id=>OBR\.contextMenu\.remove/);
 assert.doesNotMatch(collision,/contextMenu\.create\(\{id:(stageId|destinationId)/);
});


test("automatic vision never refills a previously configured scene after Remove Fill",()=>{
 const service=source("architectureService"),bg=source("nativePlayerVisionBackground");
 assert.match(service,/automatic&&\(state\.autoVision===false\|\|state\.native&&state\.playerVision\)/);
 assert.ok(service.indexOf("automatic&&(state.autoVision")<service.indexOf("OBR.scene.fog.setFilled(true)"));
 assert.match(bg,/shouldAutoActivateVision\(state,activeCount,filled,isPaused\(meta\)\)/);
 assert.match(bg,/if\(status!=="active"\)\{await clean\(current\)/);
 assert.match(bg,/subscribeSceneFog\(\(\)=>queue\.schedule\(true\)\)/);
});


test("native observer overlap cannot hard-invalidate graphical lighting geometry",()=>{
 const bg=source("environmentSolarBackground");
 assert.match(bg,/localFogSignature\(sceneMeta&&nativeFogConfigured\(sceneMeta\)\?items\.filter\(i=>!nativePlayerLightOwned\(i\)\):items\)/);
 assert.match(bg,/if\(hard\)\{resetSwitches\(\);local=null;localSeen="";\}/);
 const vision=source("nativePlayerVisionBackground");
 assert.match(vision,/uncoveredPatchEmitters\(emitters,directCandidates\.slice\(0,reserved\)\)/);
 assert.match(vision,/planContinuousLitPatches\(dimPlans\(\),patchEmitters,state,remaining\)/);
});
