import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createDefaultModuleStates,resolveAppRoute} from "../src/core/modules/moduleState.ts";
import {loadTables,saveTables,loadUIState,saveUIState,importTablesFromFile} from "../src/features/loot/vendor/utils/storage.ts";
import {rollLootTable} from "../src/features/loot/vendor/utils/loot.ts";
test("Loot navigation, default enabled and disabled route",()=>{
 const defaults=createDefaultModuleStates();assert.equal(defaults["loot-table"],true);
 assert.equal(resolveAppRoute("loot",defaults),"loot");assert.equal(resolveAppRoute("loot",{...defaults,"loot-table":false}),"dashboard");
});
test("Loot libraries and remembered UI stay isolated by system and standalone keys",()=>{
 const data=new Map();const previous=globalThis.localStorage;
 Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
 try{
 const table=system=>({id:system,name:system,system,items:[],createdAt:"2026-12-06",updatedAt:"2026-12-06"});
 data.set("owlbear-loot-tables-pf2e","standalone");
 saveTables([table("PF2E")],"PF2E");saveTables([table("DND5E")],"DND5E");
 assert.equal(loadTables("PF2E")[0].id,"PF2E");assert.equal(loadTables("DND5E")[0].id,"DND5E");
 assert.equal(data.get("owlbear-loot-tables-pf2e"),"standalone");
 saveUIState({...loadUIState("PF2E"),searchTerm:"PF2E only"});
 assert.equal(loadUIState("PF2E").searchTerm,"PF2E only");assert.equal(loadUIState("DND5E").searchTerm,"");assert.equal(loadUIState("DND5E").currentSystem,"DND5E");
 const result=rollLootTable(table("PF2E"),loadUIState("PF2E").lastRollOptions);assert.equal(result.system,"PF2E");assert.deepEqual(result.items,[]);
 }finally{if(previous===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,"localStorage",{configurable:true,value:previous});}
});
test("Loot translations present in both suite dictionaries",()=>{
 const read=lang=>JSON.parse(readFileSync(new URL("../src/i18n/locales/"+lang+".json",import.meta.url),"utf8"));
 const fr=read("fr"),en=read("en");const keys=Object.keys(fr).filter(k=>k.startsWith("lootAddon."));
 assert.ok(keys.length>=197);assert.deepEqual(keys.sort(),Object.keys(en).filter(k=>k.startsWith("lootAddon.")).sort());
 for(const key of keys){assert.equal(typeof en[key],"string");}
 assert.equal(fr["dashboard.nav.loot"],"Tables de butin");assert.equal(en["dashboard.nav.loot"],"Loot tables");
});


import {getActionPopoverSize,createActionPopoverSizer,measurePopoverHeight,MIN_POPOVER_HEIGHT} from "../src/core/obr/popoverSize.ts";
test("Loot action uses standalone dimensions; other routes use manifest dimensions",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../public/manifest.json",import.meta.url),"utf8"));
 assert.deepEqual(getActionPopoverSize("loot"),{width:1150,height:950});
 for(const route of ["dashboard","initiative","range","stats","calendar","modules","settings","debug"])
   assert.deepEqual(getActionPopoverSize(route),{width:manifest.action.width,height:manifest.action.height});
});
test("Action resize serializes navigation and skips redundant dimensions",async()=>{
 const calls=[];let release;
 const first=new Promise(resolve=>release=resolve);
 const resize=createActionPopoverSizer({setWidth:async width=>{calls.push(["width",width]);if(width===1150)await first;},setHeight:async height=>{calls.push(["height",height]);}});
 const wide=resize("loot");const compact=resize("stats");release();
 await Promise.all([wide,compact]);await resize("settings");
 assert.deepEqual(calls,[["width",1150],["height",950],["width",560],["height",720]]);
 await resize("loot");assert.deepEqual(calls.slice(-2),[["width",1150],["height",950]]);
});

test("Popover height follows content, footer and complete sidebar, capped per route",()=>{
 assert.equal(measurePopoverHeight(300,44,312),346);
 assert.equal(measurePopoverHeight(30,44,312),314);
 assert.deepEqual(getActionPopoverSize("initiative",346),{width:560,height:346});
 assert.equal(getActionPopoverSize("stats",0).height,MIN_POPOVER_HEIGHT);
 assert.equal(getActionPopoverSize("calendar",1800).height,720);
 assert.equal(getActionPopoverSize("loot",1800).height,950);
 assert.equal(getActionPopoverSize("loot",401.2).height,402);
 assert.equal(getActionPopoverSize("range",NaN).height,720);
});
test("Content-only resizes update height without redundant width calls",async()=>{
 const calls=[];const resize=createActionPopoverSizer({setWidth:async n=>{calls.push(["width",n]);},setHeight:async n=>{calls.push(["height",n]);}});
 await resize("initiative",480);await resize("initiative",320);await resize("range",320);await resize("range",410);
 assert.deepEqual(calls,[["width",560],["height",480],["height",320],["height",410]]);
});
test("Initiative borders stay continuous and compact backup controls live in shared footer",()=>{
 const css=readFileSync(new URL("../src/features/initiative/initiativeWorkspace.css",import.meta.url),"utf8");
 assert.ok(!css.includes("border-left:3px solid transparent"));
 const shell=readFileSync(new URL("../src/shared/components/AppShell.tsx",import.meta.url),"utf8");
 assert.ok(shell.includes('<footer className="app-footer">'));assert.ok(shell.includes('scope={route} compact'));
});
