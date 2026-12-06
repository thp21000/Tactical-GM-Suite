import {test} from "node:test";
import assert from "node:assert/strict";
import {jsonBytes,roomUsage,planRoomWrite,SUITE_PREFIX,ROOM_LIMIT_BYTES} from "../src/core/storage/roomBudget.ts";
import {measureLocalStorage,isSuiteLocalKey} from "../src/core/storage/storageDiagnostics.ts";
const key=SUITE_PREFIX+"calendar/publicSnapshotLatest";
test("UTF-8 budget includes other extensions and framing",()=>{
 assert.equal(jsonBytes("é"),4);assert.equal(jsonBytes("😀"),6);
 const metadata={[key]:{name:"été"},"other/key":{value:"x"}};
 const u=roomUsage(metadata);assert.equal(u.total,jsonBytes(metadata));assert.ok(u.groups.calendar>0);assert.ok(u.groups.other>0);
 assert.equal(Object.values(u.groups).reduce((a,b)=>a+b,0)+u.overhead,u.total);
});
test("Room writes reject overflow and foreign keys, preserve unrelated keys and omit no-ops",()=>{
 const old={[key]:"a","other": "x".repeat(15500)};
 assert.deepEqual(planRoomWrite(old,{[key]:"a"}).patch,{});
 assert.throws(()=>planRoomWrite(old,{[key]:"é".repeat(500)}),/roomQuota/);
 assert.throws(()=>planRoomWrite(old,{"another":"x"}),/roomKey/);
 assert.equal(planRoomWrite(old,{[key]:"b"}).usage.total,jsonBytes({...old,[key]:"b"}));
 assert.equal(old[key],"a");
 assert.ok(ROOM_LIMIT_BYTES===16000);
});
test("Room planner conservatively keeps deletion cost until read-back",()=>{
 const old={[key]:"large"};
 const planned=planRoomWrite(old,{[key]:undefined});
 assert.ok(Object.hasOwn(planned.patch,key));assert.equal(planned.usage.total,jsonBytes(old));
});
test("Storage diagnostics exclude independent addons and other application keys",()=>{
 const data=new Map([[key,"é"],["tgm-calendar.project.a","{}"],["tgm-loot-tables-pf2e","[]"],["owlbear-loot-tables-pf2e","private"],["random","x"]]);
 const storage={length:data.size,key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null};
 const measured=measureLocalStorage(storage);assert.equal(measured.keys,3);assert.ok(!isSuiteLocalKey("owlbear-loot-tables-pf2e"));assert.ok(measured.bytes>0);
});
