import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createSharedSubscription} from "../src/core/obr/sdkLifecycle.ts";
const source=path=>readFileSync(new URL("../src/"+path,import.meta.url),"utf8");
test("local item, grid and fog background listeners share one upstream per event type",()=>{
 const files=["architectureCollisionBackground","environmentBackground","environmentFxBackground","environmentSolarBackground","nativeArchitectureBackground","nativePlayerVisionBackground","nativeVisionPilotBackground","visionPreviewBackground","detectionMapCleanup"].map(n=>"features/environment/"+n+".ts").concat(["features/range/services/rangeOverlayBackground.ts"]);
 const hub=source("core/obr/sdkEvents.ts");
 const mapping={grid:"subscribeSceneGrid",local:"subscribeSceneLocalItems",fog:"subscribeSceneFog"};
 for(const [kind,name] of Object.entries(mapping)){
  assert.equal(hub.split("OBR.scene."+kind+".onChange(").length-1,1);
  assert.ok(hub.includes("export const "+name+"=createSharedSubscription"));
  let consumers=0;
  for(const file of files){
   const code=source(file);
   assert.ok(!code.includes("OBR.scene."+kind+".onChange("),file);
   if(code.includes(name+"(")){
    assert.match(code,new RegExp("import \\{[^}]*"+name+"[^}]*\\} from"));
    consumers++;
   }
  }
  assert.ok(consumers>=2,name);
 }
});
test("shared subscriptions preserve distinct event streams and release upstream when last consumer leaves",()=>{
 const create=()=>{
  let emit,starts=0,stops=0;
  const subscribe=createSharedSubscription(fn=>{emit=fn;starts++;return()=>{stops++;};});
  return {subscribe,emit:v=>emit(v),stats:()=>[starts,stops]};
 };
 const local=create(),grid=create(),fog=create(),seen=[];
 const a=local.subscribe(v=>seen.push(["solar",v]));
 const b=local.subscribe(v=>seen.push(["vision",v]));
 const c=grid.subscribe(()=>seen.push(["grid"]));
 const d=fog.subscribe(()=>seen.push(["fog"]));
 const items=[{id:"one"}];
 local.emit(items);grid.emit();fog.emit();
 assert.deepEqual(seen,[["solar",items],["vision",items],["grid"],["fog"]]);
 assert.deepEqual(local.stats(),[1,0]);
 a();local.emit([]);b();c();d();
 assert.deepEqual(seen.at(-1),["vision",[]]);
 for(const x of [local,grid,fog])assert.deepEqual(x.stats(),[1,1]);
});
