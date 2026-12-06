import {test} from "node:test";
import assert from "node:assert/strict";
import {planRetention,snapshotContent,protectedRecovery} from "../src/core/backup/checkpointPolicy.ts";
const row=(id,day,kind="automatic",roomId="a",bytes=10,recovery)=>({id,roomId,kind,bytes,recovery,createdAt:new Date(Date.UTC(2026,0,1+day)).toISOString()});
test("automatic retention keeps recent, daily and weekly buckets and never prunes other rooms",()=>{
 const old=Array.from({length:60},(_,i)=>row("a"+i,i));
 const remote=row("remote",0,"automatic","b"),pin=row("pin",0,"pre-import","a",10,"failed");
 const incoming=row("new",60);
 const p=planRetention([...old,remote,pin],incoming);
 assert.ok(p.fits);assert.ok(!p.remove.includes("pin"));assert.ok(!p.remove.includes("remote"));
 for(let i=49;i<60;i++)assert.ok(!p.remove.includes("a"+i));
 assert.ok(p.remove.length>30);
 assert.ok(protectedRecovery(pin));
});
test("quota pressure evicts only eligible automatic copies in same room",()=>{
 const old=row("auto",1,"automatic","a",80),pin=row("pin",0,"pre-import","a",50,"pending"),remote=row("remote",0,"automatic","b",50);
 const newRow=row("new",2,"pre-import","a",25,"pending");
 const p=planRetention([old,pin,remote],newRow,125);
 assert.ok(p.fits);assert.deepEqual(p.remove,["auto"]);
 assert.equal(planRetention([pin,remote],newRow,124).fits,false);
});
test("fingerprint source ignores time, token order and cosmetic UI keys",()=>{
 const a={createdAt:"a",local:{"x/ui-v1/scroll":1,content:{a:1,b:2}},tokens:[{id:"b"},{id:"a"}],sceneAnchors:["b","a"]};
 const b={...a,createdAt:"b",local:{"x/ui-v1/scroll":2,content:{b:2,a:1}},tokens:[...a.tokens].reverse(),sceneAnchors:["a","b"]};
 assert.equal(snapshotContent(a),snapshotContent(b));
 assert.notEqual(snapshotContent(a),snapshotContent({...b,local:{content:{a:2,b:2}}}));
});
