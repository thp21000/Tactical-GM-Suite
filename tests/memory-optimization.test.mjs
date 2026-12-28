import test from "node:test";
import assert from "node:assert/strict";
import {collectAdvanceOutputs} from "../src/features/calendar/calendarAdvanceOutputs.ts";
import {readRegister,writeRegister,commitLocalChanges} from "../src/features/tavern/tavernLocalRepository.ts";

test("accelerated clock preserves all intermediate steps, keeps only projected outputs",()=>{
 let calls=0;
 const initial={minute:0,calendar:{id:"campaign"}};
 const result=collectAdvanceOutputs(initial,1440,true,(p,step)=>{
  calls++;assert.equal(step,1);
  const next={...p,minute:p.minute+step};
  return {project:next,outputs:next.minute%360===0?[{at:next.minute,audience:"gm"},{at:next.minute,audience:"players"}]:[]};
 });
 assert.equal(calls,1440);assert.equal(result.project.minute,1440);
 assert.equal(initial.minute,0);
 assert.deepEqual(result.outputs,[360,720,1080,1440].flatMap(at=>[{at,audience:"gm"},{at,audience:"players"}]));
});
test("manual advance remains one step and zero advances do no work",()=>{
 let calls=0;
 const advance=(p,step)=>{calls++;return {project:p+step,outputs:[step]};};
 assert.deepEqual(collectAdvanceOutputs(5,60,false,advance),{project:65,outputs:[60]});
 assert.deepEqual(collectAdvanceOutputs(5,0,true,advance),{project:5,outputs:[]});
 assert.equal(calls,1);
 assert.throws(()=>collectAdvanceOutputs(0,1441,true,advance),/invalidCalendarAdvance/);
});
test("tavern cache keeps recently used entries, evicts by size, and invalidates after local writes",()=>{
 const data=new Map(),store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let validations=0;const norm=v=>{validations++;return v;},empty=()=>null;
 const read=k=>readRegister(store,k,empty,norm);
 for(let i=0;i<16;i++){writeRegister(store,"k"+i,{i});read("k"+i);}
 read("k0");writeRegister(store,"k16",{i:16});read("k16");
 assert.equal(validations,17);read("k0");assert.equal(validations,17);
 read("k1");assert.equal(validations,18);
 writeRegister(store,"k0",{i:100});assert.deepEqual(read("k0"),{i:100});
 assert.equal(validations,19);
 commitLocalChanges(store,new Map([["k0",null]]));assert.equal(read("k0"),null);
 const big="x".repeat(2200000);
 writeRegister(store,"big1",big);read("big1");
 writeRegister(store,"big2",big);read("big2");
 const before=validations;read("big1");assert.equal(validations,before+1);
});
