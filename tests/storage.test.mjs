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

import {createSharedSubscription,createScopedRead} from "../src/core/obr/sdkLifecycle.ts";
test("SDK event hub shares listener, isolates errors and cleans up on last subscriber",()=>{
 let installs=0,stops=0,emit,errors=0;
 const sub=createSharedSubscription(fn=>{installs++;emit=fn;return()=>{stops++;};},()=>errors++);
 const seen=[];
 const a=sub(()=>{throw Error("listener");}),b=sub(v=>seen.push(v));
 assert.equal(installs,1);emit(1);assert.deepEqual(seen,[1]);assert.equal(errors,1);
 a();a();assert.equal(stops,0);emit(2);b();assert.equal(stops,1);
 const old=emit,c=sub(v=>seen.push(v));assert.equal(installs,2);
 old(3);emit(4);c();assert.deepEqual(seen,[1,2,4]);assert.equal(stops,2);
});
test("SDK event hub supports identical callbacks and removal during dispatch",()=>{
 let emit;const sub=createSharedSubscription(fn=>{emit=fn;return()=>{};});
 let count=0;const same=()=>count++;const a=sub(same),b=sub(same);
 emit(0);assert.equal(count,2);a();emit(0);assert.equal(count,3);b();
 let off;const first=sub(()=>off());off=sub(()=>count++);
 emit(0);assert.equal(count,3);first();
});
test("room read coalesces only pending requests and rejects cross-room responses",async()=>{
 let scope="a",calls=0;const resolvers=[];
 const gateway=createScopedRead(()=>scope,()=>{calls++;return new Promise(resolve=>resolvers.push(resolve));});
 const first=gateway.read();assert.equal(first,gateway.read());await Promise.resolve();assert.equal(calls,1);
 scope="b";const second=gateway.read();await Promise.resolve();assert.equal(calls,2);
 resolvers[0]("a");await assert.rejects(first,/roomMismatch/);
 resolvers[1]("b");assert.equal(await second,"b");
 const third=gateway.read();await Promise.resolve();assert.equal(calls,3);
 gateway.invalidate();const fourth=gateway.read();await Promise.resolve();assert.equal(calls,4);
 resolvers[2]("old");await third;assert.equal(gateway.read(),fourth);
 resolvers[3]("new");assert.equal(await fourth,"new");
});

import {createModuleLifecycle} from "../src/core/modules/moduleLifecycle.ts";
test("local module lifecycle starts and stops only on changes, and disposes once",()=>{
 let starts=0,stops=0;
 const module=createModuleLifecycle(()=>{starts++;return()=>{stops++;};});
 module.update(false);assert.equal(starts,0);
 module.update(true);module.update(true);assert.equal(starts,1);
 module.update(false);module.update(false);assert.equal(stops,1);
 module.update(true);assert.equal(starts,2);
 module.dispose();module.dispose();module.update(true);
 assert.equal(stops,2);assert.equal(starts,2);
});
test("local module can retry a failed start without phantom active state",()=>{
 let attempts=0,stops=0;
 const module=createModuleLifecycle(()=>{if(++attempts===1)throw Error("setup");return()=>{stops++;};});
 assert.throws(()=>module.update(true),/setup/);
 module.update(true);module.update(true);module.dispose();
 assert.equal(attempts,2);assert.equal(stops,1);
});

test("disabled range service cleans only its local overlays and retains shared profiles",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../src/features/range/services/rangeOverlayBackground.ts",import.meta.url),"utf8");
 assert.ok(source.includes("watchLocalModule(MODULE_IDS.RANGE"));
 assert.ok(source.includes("OBR.scene.local.getItems(i=>i.metadata[KEY]!==undefined)"));
 assert.ok(source.includes("OBR.scene.local.deleteItems(items.map(i=>i.id))"));
 assert.ok(!source.includes("OBR.scene.items.deleteItems"));
 assert.ok(source.includes("OBR.tool.removeMode(RANGE_SOURCE_MODE)"));
 assert.ok(source.includes("OBR.tool.removeMode(RANGE_POINT_MODE)"));
 assert.ok(source.includes("OBR.tool.remove(RANGE_POINT_TOOL)"));
 assert.ok(source.includes("offInitiative();offItems();offSystem();offGrid();offReady();offPlayer();"));
 assert.ok(source.includes("enqueue(async()=>{await removeTool();await clearLocal();})"));
});
test("local module preferences gate context actions but preserve the core assignment",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../src/features/token-tools/TokenToolsPopoverApp.tsx",import.meta.url),"utf8");
 assert.ok(source.includes("{statsEnabled?<button"));
 assert.ok(source.includes("{initiativeEnabled&&!inGroup?"));
 assert.ok(source.includes("{rangeEnabled&&inInitiative?"));
 assert.ok(source.includes('onClick={() => setMode("players")}'));
});

import {auditSourceGraph} from "../scripts/audit-source-graph.mjs";
test("source graph follows literal lazy imports, type imports and test-only modules",async()=>{
 const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=await import("node:fs");
 const {join}=await import("node:path"),{tmpdir}=await import("node:os");
 const root=mkdtempSync(join(tmpdir(),"tgm-graph-"));
 try{
  mkdirSync(join(root,"src"));mkdirSync(join(root,"tests"));
  const write=(file,source)=>writeFileSync(join(root,file),source);
  write("src/main.tsx",'import type {X} from "./type"; import("./page"); import(variable);');
  write("src/background.ts",'export {service} from "./service";');
  write("src/type.ts","export type X=string;");
  write("src/page.tsx","export const Page=()=> <div/>;");
  write("src/service.ts","export const service=1;");
  write("src/testOnly.ts","export const value=1;");
  write("src/orphan.ts","export const orphan=1;");
  write("tests/test.mjs",'import "../src/testOnly.ts";');
  const graph=auditSourceGraph(root);
  assert.equal(graph.sourceCount,7);assert.equal(graph.runtimeCount,5);
  assert.deepEqual(graph.toolingOnly,["src/testOnly.ts"]);
  assert.deepEqual(graph.candidates,["src/orphan.ts"]);
  assert.equal(graph.dynamic.length,1);assert.deepEqual(graph.missing,[]);
  write("src/background.ts",'export * from "./removed";');
  assert.deepEqual(auditSourceGraph(root).missing,[{file:"src/background.ts",specifier:"./removed"}]);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test("runtime and tooling graph has no unexplained orphan sources",()=>{
 const report=auditSourceGraph();
 assert.deepEqual(report.missing,[]);
 assert.deepEqual(report.candidates,["src/features/calendar/vendor/calendar/globalSearch.ts","src/features/calendar/vendor/components/search/GlobalSearchPanel.tsx"], "Review new orphan source files; document an intentional exception instead of silently accumulating dead code");
});

import {contrastRatio,contrastForeground,readableColor} from "../src/core/theme/colorUtils.ts";
test("theme foreground selection calculates opaque sRGB contrast",()=>{
 assert.equal(contrastRatio("#000","#fff"),21);
 assert.equal(contrastRatio("#fff","#fff"),1);
 assert.equal(contrastRatio("invalid","#fff"),undefined);
 assert.equal(contrastForeground("#b995ff"),"#000000");
 assert.equal(contrastForeground("#202230"),"#ffffff");
 assert.equal(contrastForeground("invalid","#123456"),"#123456");
 for(const bg of ["#ffffff","#202230","#888888","#ffffbb","#131713"]){
  const fg=contrastForeground(bg);assert.ok(contrastRatio(bg,fg)>=4.5);
  for(const color of ["#86efac","#f87171","#fbbf24","#b91c1c","#166534","#92400e"])
   assert.ok(contrastRatio(readableColor(color,bg),bg)>=4.5);
 }
});
test("theme application is centralized and keyboard focus reaches standalone views",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 assert.ok(read("src/main.tsx").includes("<ThemeProvider>"));
 assert.ok(read("src/shared/components/ThemeProvider.tsx").includes("useObrTheme(obr)"));
 for(const path of ["src/features/token-tools/TokenToolsPopoverApp.tsx","src/features/stats/context/StatConditionContextMenuApp.tsx","src/features/stats/context/StatTrackerContextMenuApp.tsx","src/features/loot/LootPage.tsx","src/features/calendar/CalendarPage.tsx","src/features/range/components/ReachLibraryApp.tsx"])
  assert.ok(!/OBR\.theme\.onChange|useObrTheme\(/.test(read(path)),path);
 assert.ok(read("src/shared/styles/obrIntegratedUi.css").includes("outline: 2px solid var(--tgm-focus)"));
});

test("section navigation uses a common component and exposes selected state",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const component=read("src/shared/components/SectionTabs.tsx");
 assert.ok(component.includes('type="button"'));
 assert.ok(component.includes('aria-pressed={value===item.id}'));
 assert.ok(component.includes('aria-label={label}'));
 for(const path of ["src/features/stats/StatTrackerPage.tsx","src/features/range/RangePage.tsx","src/features/settings/SettingsPage.tsx","src/features/calendar/vendor/App.tsx","src/features/calendar/vendor/components/PlayerView.tsx","src/features/calendar/vendor/components/events/EventTypeTabs.tsx"])
  assert.ok(read(path).includes("<SectionTabs"),path);
 assert.ok(read("src/shared/components/sectionTabs.css").includes("minmax(min(100%,72px),1fr)"));
});

test("internal modal windows share the native dialog and trigger intrinsic action sizing",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const modal=read("src/shared/components/ModalDialog.tsx");
 assert.ok(modal.includes("dialog.showModal()"));
 assert.ok(modal.includes("dialog.close()"));
 assert.ok(modal.includes("observer?.disconnect()"));
 assert.ok(modal.includes("event.target!==event.currentTarget"));
 assert.ok(modal.includes("dismissOnBackdrop&&dismiss"));
 const shell=read("src/shared/components/AppShell.tsx");
 assert.ok(shell.includes('dialog.tgm-dialog[open] .tgm-dialog__content'));
 assert.ok(shell.includes("Math.max(measurePopoverHeight(contentHeight,footerHeight,sidebarHeight),dialogHeight)"));
 for(const path of ["src/shared/components/BackupPanel.tsx","src/features/stats/components/StatTrackerForm.tsx","src/features/loot/vendor/components/Modal.tsx","src/features/loot/vendor/components/RollDialog.tsx","src/features/loot/vendor/components/ResultDialog.tsx","src/features/calendar/vendor/components/events/EventCreatePopup.tsx","src/features/calendar/vendor/components/events/EventDetailsPopup.tsx","src/features/calendar/vendor/components/events/MoonEventDetailsPopup.tsx","src/features/calendar/vendor/components/events/WeatherEventDetailsPopup.tsx","src/features/calendar/vendor/components/player/PublicEventDetailsPopup.tsx","src/features/calendar/vendor/components/events/MoonEventPopup.tsx","src/features/calendar/vendor/components/events/WeatherEventPopup.tsx","src/features/calendar/vendor/components/settings/importExport/ExportDataModal.tsx","src/features/calendar/vendor/components/adventure/AdventureContextPickerPopup.tsx","src/features/calendar/vendor/components/weather/WeatherBiomePickerPopup.tsx"])
  assert.ok(read(path).includes("<ModalDialog"),path);
 assert.ok(read("src/features/loot/vendor/components/ConfirmModal.tsx").includes("data-dialog-initial-focus"));
});

test("loot roll modal retains option initialization and validation",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../src/features/loot/vendor/components/RollDialog.tsx",import.meta.url),"utf8");
 for(const field of ["minLevel","maxLevel","minQuantity","maxQuantity","minValuePc","maxValuePc","categories","allowDuplicates","allowMagic","probabilityMode"])
  assert.ok(source.includes("initialOptions."+field),field);
 assert.ok(source.includes("function toggleCategory(category: LootCategory)"));
 assert.ok(source.includes("function handleSubmit()"));
 for(const key of ["roll.maxLevelError","roll.quantityError","roll.valueError"])assert.ok(source.includes(key),key);
 assert.ok(source.includes("onConfirm({"));
 assert.ok(source.includes("<ModalDialog"));
 assert.ok(!source.includes("previousHtmlOverflow"));
});

import {auditCss} from "../scripts/audit-css.mjs";
test("CSS inventory handles shared selectors, media queries and dynamic prefixes",async()=>{
 const fs=await import("node:fs"),os=await import("node:os"),path=await import("node:path");
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"tgm-css-audit-"));
 try{
  fs.mkdirSync(path.join(root,"src"));
  fs.writeFileSync(path.join(root,"src","index.tsx"),'const view=<div className="active"/>; const dynamic="skin-"+name;');
  fs.writeFileSync(path.join(root,"src","style.css"),'.active.orphan,.active{color:red}@media(max-width:400px){.skin-dark{color:white}.range-origin-panel{padding:1px}}');
  const report=auditCss(root);
  assert.equal(report.stylesheets,1);assert.equal(report.rules,3);
  assert.deepEqual(report.candidates,["orphan","range-origin-panel"]);
  assert.equal(report.retiredSelectors[0].name,"range-origin-panel");
  assert.deepEqual(report.retiredReferences,[]);
  fs.appendFileSync(path.join(root,"src","index.tsx"),'const legacy="range-origin-panel";');
  assert.equal(auditCss(root).retiredReferences[0].name,"range-origin-panel");
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test("action height is bounded while standalone and internal scrolling remain reachable",async()=>{
 const {getActionPopoverSize,measurePopoverHeight}=await import("../src/core/obr/popoverSize.ts");
 assert.deepEqual(getActionPopoverSize("initiative",measurePopoverHeight(120,44,260)),{width:560,height:262});
 assert.deepEqual(getActionPopoverSize("range",measurePopoverHeight(1000,44,260)),{width:560,height:720});
 assert.deepEqual(getActionPopoverSize("loot",2000),{width:1150,height:950});
 assert.deepEqual(getActionPopoverSize("loot",100),{width:1150,height:180});
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 assert.ok(!read("src/shared/styles/globals.css").includes("min-width: 320px"));
 assert.ok(read("src/main.tsx").includes('document.body.classList.add("tgm-action-host")'));
 assert.ok(read("src/shared/components/AppShell.tsx").includes("observer?.observe(content)"));
 for(const path of ["src/features/stats/context/statTrackerContextMenu.css","src/features/stats/context/statConditionContextMenu.css"])assert.ok(read(path).includes("flex:1 1 0;min-height:0"),path);
 assert.ok(read("src/features/calendar/vendor/components/month/MonthGrid.tsx").includes('className="calendar-month-scroll"'));
 assert.ok(read("src/features/loot/vendor/components/TableEditor.tsx").includes('position: "sticky"'));
 assert.ok(read("src/features/loot/vendor/components/TableEditor.tsx").includes('className="loot-grid-scroll"'));
 assert.ok(read("src/shared/components/RememberedScrollArea.tsx").includes("dialog,.loot-grid-scroll,.calendar-month-scroll"));
});

test("loot uses the common workspace and retains its dedicated editor and roll actions",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const app=read("src/features/loot/vendor/App.tsx");
 assert.ok(app.includes('className="core-ws loot-app"'));
 assert.ok(!app.includes("...layout.page"));
 const list=read("src/features/loot/vendor/components/TableList.tsx");
 assert.ok(list.includes('className="core-ws-surface loot-table-card"'));
 assert.ok(list.includes("aria-expanded={isExpanded}"));
 for(const action of ["onEdit","onDelete","onDuplicate","onRoll","onQuickRoll"])assert.ok(list.includes(action+"(table.id)"),action);
 assert.ok(list.includes('className="loot-grid-scroll"'));
 const editor=read("src/features/loot/vendor/components/TableEditor.tsx");
 assert.ok(editor.includes('position: "sticky"'));
 assert.ok(editor.includes('className="loot-grid-scroll"'));
 const roll=read("src/features/loot/vendor/components/RollDialog.tsx");
 assert.ok(roll.includes('className="tgm-dialog__header"'));
 assert.ok(roll.includes('className="tgm-dialog__footer"'));
 assert.ok(roll.includes("onClick={handleSubmit}"));
 const style=read("src/features/loot/vendor/styles/ui.ts");
 assert.ok(!style.includes('minHeight: "100vh"'));
 assert.ok(!style.includes('width: "76px"'));
 assert.ok(style.includes("var(--tgm-ui-danger-soft)"));
});

test("loot shortcuts and expanded table controls are outside horizontal scroll",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const app=read("src/features/loot/vendor/App.tsx");
 assert.ok(app.includes('className="tgm-section-tabs loot-top-actions"'));
 assert.ok(app.includes("onClick={handleCreateTable}"));
 assert.ok(app.includes("onClick={openTransferModal}"));
 const list=read("src/features/loot/vendor/components/TableList.tsx");
 const toolbar=list.indexOf('className="loot-preview-toolbar"');
 const scroll=list.indexOf('className="loot-grid-scroll"');
 assert.ok(toolbar>=0&&scroll>toolbar);
 assert.ok(list.indexOf('value={sortMode}',toolbar)<scroll);
 assert.ok(list.includes('className="loot-card-controls" data-expanded={isExpanded}'));
 assert.ok(!list.includes('width: "fit-content"'));
 const css=read("src/features/loot/lootWorkspace.css");
 assert.ok(css.includes('.loot-card-controls[data-expanded=true]{position:sticky;top:0'));
 assert.ok(css.includes('overflow-x:auto'));
 const editor=read("src/features/loot/vendor/components/TableEditor.tsx");
 assert.ok(editor.includes('const EDITOR_ITEM_MIN_WIDTH = "980px"'));
 // Width includes each minimum track, gaps, padding and the two borders.
 const minWidth=(template,gap)=>{const widths=[...template.matchAll(/([0-9]+)px/g)].map(m=>Number(m[1]));return widths.reduce((a,b)=>a+b,0)+(widths.length-1)*gap+18;};
 for(const [system,limit] of [["PF2E",980],["DND5E",980]]){
  const m=editor.match(new RegExp('EDITOR_ITEM_GRID_TEMPLATE_'+system+' =\\s*"([^"]+)"'));
  assert.ok(m,system);assert.ok(minWidth(m[1],6)<=limit,system);
 }
 const previews=[...list.matchAll(/"(minmax\(160px,[^"]+)"/g)].map(m=>m[1]);
 assert.equal(previews.length,2);
 assert.ok(minWidth(previews[0],6)<=660);
 assert.ok(minWidth(previews[1],6)<=690);
});

import {compactRoomStatsState,compactStatRoomSettings,roomStatsSourceIds} from "../src/features/stats/services/statRoomCompaction.ts";
import {DEFAULT_TOKEN_NAME_SETTINGS,normalizeTokenNameSettings} from "../src/features/stats/services/statTokenNameSettings.ts";
import {DEFAULT_TOKEN_SOUND_POLICY,normalizeTokenSoundPolicy} from "../src/features/stats/services/statTokenSoundSettings.ts";
const stamp="2026-12-06T17:00:00.000Z";
const statFixture=(id,linked=true)=>({
 id,sourceItemId:linked?"item-"+id:undefined,name:"Éclaireur "+id,tokenType:"npc",isHiddenFromPlayers:false,isTracked:true,
 trackers:[
  {id:id+"-hp",name:"PV",visualType:"bar",semanticRole:"hp",iconId:"heart",current:17,max:23,visibility:"gm",canPlayerEdit:false,showOnToken:true,showTitleOnToken:true,soundOnValueChange:true,createdAt:stamp,updatedAt:stamp},
  {id:id+"-ac",name:"CA",visualType:"readonly",semanticRole:"ac",iconId:"armor",value:18,visibility:"private",canPlayerEdit:false,showOnToken:false,showTitleOnToken:false,soundOnValueChange:false,createdAt:stamp,updatedAt:stamp},
  {id:id+"-counter",name:"Charges",visualType:"counter",semanticRole:"none",iconId:"counter",value:0,visibility:"public",canPlayerEdit:true,showOnToken:true,showTitleOnToken:true,soundOnValueChange:true,createdAt:stamp,updatedAt:stamp}
 ],conditions:[{id:id+"-condition",conditionId:"frightened",label:"Effrayé",shortLabel:"Effrayé",iconId:"fear",value:1,showOnToken:true,tokenDisplayMode:"icon",tokenDisplayPriority:50,visibility:"public",isExplicit:true,createdAt:stamp,updatedAt:stamp}],createdAt:stamp,updatedAt:stamp
});
function statProof(token){
 const {id,sourceItemId,isTracked,...profile}=token;
 return {itemId:sourceItemId,link:{kind:"stats-token-link",tokenId:id,tracked:isTracked,profile:{version:1,showNameOnToken:false,...profile}}};
}
test("room stats remove only verified complete duplicate profiles",()=>{
 const a=statFixture("a"),b=statFixture("b"),manual=statFixture("m",false),offScene=statFixture("off");
 const changed=statProof(b);changed.link.profile.trackers=changed.link.profile.trackers.map((tracker,i)=>i===0?{...tracker,current:5}:tracker);
 const state={id:"room",tokens:[a,b,manual,offScene],groups:[{id:"g",tokenIds:["a","b","off"]}],createdAt:stamp,updatedAt:stamp,presets:{legacy:true},selectedTokenId:"a"};
 const before=JSON.stringify(state);
 assert.deepEqual(roomStatsSourceIds(state),["item-a","item-b","item-off"]);
 const next=compactRoomStatsState(state,[statProof(a),changed]);
 assert.deepEqual(next.tokens.map(t=>t.id),["b","m","off"]);
 assert.deepEqual(next.groups,state.groups);assert.deepEqual(next.presets,state.presets);
 assert.equal(JSON.stringify(state),before);assert.equal(next.selectedTokenId,undefined);
 assert.equal(compactRoomStatsState(next,[statProof(a),changed]),next);
 assert.equal(next.tokens[0].trackers[0].current,17);
 assert.equal(next.tokens[0].trackers[0].semanticRole,"hp");
 assert.equal(next.tokens[0].trackers[1].showTitleOnToken,false);
 assert.equal(next.tokens[0].trackers[1].soundOnValueChange,false);
 assert.equal(next.tokens[0].trackers[2].semanticRole,undefined);
 assert.equal(next.tokens[0].trackers[2].value,0);
 assert.equal(next.tokens[0].conditions[0].value,1);
});
test("room stats retain stale, mismatched and private fallback data",()=>{
 const token=statFixture("private");
 token.notes="GM private note";
 token.conditions[0].privateTextRef={version:1,id:"note-id"};
 const state={tokens:[token],groups:[]};
 const stale=statProof(token);stale.link.profile.updatedAt="2026-12-05T00:00:00.000Z";
 const wrongId=statProof(token);wrongId.link.tokenId="other";
 const wrongItem=statProof(token);wrongItem.itemId="other";
 const partial=statProof(token);partial.link.profile.trackers=[];
 const noteDiff=statProof(token);delete noteDiff.link.profile.notes;
 const refDiff=statProof(token);refDiff.link.profile.conditions=refDiff.link.profile.conditions.map(c=>({...c,privateTextRef:undefined}));
 for(const proof of [stale,wrongId,wrongItem,partial,noteDiff,refDiff]){
  const result=compactRoomStatsState(state,[proof]);
  assert.equal(result.tokens.length,1);assert.equal(result.tokens[0].notes,token.notes);
  assert.deepEqual(result.tokens[0].conditions[0].privateTextRef,token.conditions[0].privateTextRef);
 }
 assert.equal(compactRoomStatsState(state,[statProof(token)]).tokens.length,0);
 const unknown={...token,extensionData:{keep:true}};
 assert.equal(compactRoomStatsState({tokens:[unknown],groups:[]},[statProof(token)]).tokens[0].extensionData.keep,true);
});
test("sparse stats settings preserve effective values and future settings",()=>{
 const settings={version:2,allowPlayerConditions:true,tokenStatsPosition:"bottom",...DEFAULT_TOKEN_NAME_SETTINGS,tokenNameSize:26,soundByTokenType:{...DEFAULT_TOKEN_SOUND_POLICY,npc:true,pc:false},custom:"keep"};
 const compact=compactStatRoomSettings(settings);
 assert.deepEqual(compact,{version:2,allowPlayerConditions:true,tokenStatsPosition:"bottom",tokenNameSize:26,soundByTokenType:{pc:false,npc:true},custom:"keep"});
 assert.deepEqual(normalizeTokenNameSettings(compact),normalizeTokenNameSettings(settings));
 assert.deepEqual(normalizeTokenSoundPolicy(compact.soundByTokenType),normalizeTokenSoundPolicy(settings.soundByTokenType));
 assert.equal(compactStatRoomSettings(compact),compact);
 const future={version:3,tokenStatsPosition:"top"};assert.equal(compactStatRoomSettings(future),future);
 assert.deepEqual(compactStatRoomSettings({version:2,allowPlayerConditions:false,tokenStatsPosition:"top",...DEFAULT_TOKEN_NAME_SETTINGS,soundByTokenType:DEFAULT_TOKEN_SOUND_POLICY}),{version:2});
});
test("verified copies reduce the measured room budget without touching other modules",()=>{
 const tokens=[statFixture("a"),statFixture("b")],statKey=SUITE_PREFIX+"stat-tracker-state",settingsKey=SUITE_PREFIX+"stats-room-settings";
 const old={[statKey]:{id:"r",tokens,groups:[],createdAt:stamp,updatedAt:stamp},[settingsKey]:{version:2,allowPlayerConditions:false,tokenStatsPosition:"top",...DEFAULT_TOKEN_NAME_SETTINGS,soundByTokenType:DEFAULT_TOKEN_SOUND_POLICY},[SUITE_PREFIX+"initiative-state"]:{round:2,participants:[]}};
 const patch={[statKey]:compactRoomStatsState(old[statKey],tokens.map(statProof)),[settingsKey]:compactStatRoomSettings(old[settingsKey])};
 const planned=planRoomWrite(old,patch);
 assert.equal(planned.usage.groups.initiative,roomUsage(old).groups.initiative);
 assert.ok(roomUsage(old).suite-planned.usage.suite>2000);
 assert.ok(planned.usage.groups.stats<300);
 console.log("Stats synthetic room bytes:",roomUsage(old).groups.stats,"->",planned.usage.groups.stats);
});

import {compactInitiativeState,initiativeStateSignature,planInitiativeCompaction} from "../src/features/initiative/services/initiativeRoomCompaction.ts";
import {normalizeEncounter,addParticipants,startCombat,stepEncounter,activeParticipant,endCombat,visibleParticipants} from "../src/features/initiative/services/initiativeEncounter.ts";
import {createEmptyEncounter} from "../src/features/initiative/services/initiativeParticipants.ts";
test("initiative sparse room payload restores complete runtime state in both systems",()=>{
 for(const rulesSystem of ["PF2E","DND5E"]){
  const base={...createEmptyEncounter(),rulesSystem};
  const encounter=addParticipants(base,[
   {sourceItemId:"hero",name:"Héros",type:"pc",initiative:21,conditions:[]},
   {sourceItemId:"guard1",name:"Garde 1",type:"enemy",initiative:16,conditions:[],groupId:"guards",groupName:"Gardes",dndTieOrder:2,dndZeroPolicy:"keep"},
   {sourceItemId:"guard2",name:"Garde 2",type:"enemy",initiative:16,conditions:["Effrayé"],groupId:"guards",groupName:"Gardes",isActive:false,isHiddenFromPlayers:true,notes:"Ne pas effacer",dndTieOrder:2,dndZeroPolicy:"dead"},
   {name:"Manuel",type:"npc",initiative:9,conditions:[]}
  ]);
  let state=stepEncounter(startCombat(encounter),1);
  state={...state,participants:state.participants.map(p=>p.name==="Manuel"?{...p,isDefeated:true,unknownField:"preserved"}:p),turnRange:{key:"test",sourceItemId:"guard1",arrows:false,reachId:null}};
  const before=JSON.stringify(state),sparse=compactInitiativeState(state);
  assert.equal(JSON.stringify(state),before);
  assert.deepEqual(normalizeEncounter(sparse),normalizeEncounter(state));
  assert.equal(initiativeStateSignature(normalizeEncounter(sparse)),initiativeStateSignature(normalizeEncounter(state)));
  assert.equal(activeParticipant(normalizeEncounter(sparse))?.id,activeParticipant(state)?.id);
  assert.deepEqual(visibleParticipants(normalizeEncounter(sparse),false),visibleParticipants(normalizeEncounter(state),false));
  assert.deepEqual(endCombat(normalizeEncounter(sparse)).participants.map(p=>p.id),endCombat(normalizeEncounter(state)).participants.map(p=>p.id));
  assert.equal(sparse.participants.find(p=>p.name==="Garde 2").isActive,false);
  assert.equal(sparse.participants.find(p=>p.name==="Garde 2").isHiddenFromPlayers,true);
  assert.equal(sparse.participants.find(p=>p.name==="Manuel").isDefeated,true);
  assert.equal(sparse.participants.find(p=>p.name==="Garde 1").isActive,undefined);
  assert.equal(sparse.participants.find(p=>p.name==="Héros").conditions,undefined);
  assert.deepEqual(sparse.turnRange,state.turnRange);
  assert.ok(jsonBytes(state)-jsonBytes(sparse)>=200);
  assert.equal(planInitiativeCompaction(sparse),undefined);
  assert.deepEqual(planInitiativeCompaction(state),sparse);
  console.log("Initiative synthetic "+rulesSystem+" bytes:",jsonBytes(state),"->",jsonBytes(sparse));
 }
 assert.equal(planInitiativeCompaction(undefined),undefined);
 assert.throws(()=>compactInitiativeState({participants:[]}),/Invalid initiative encounter/);
});

import {createOperationScope} from "../src/core/obr/operationScope.ts";
test("operation scope rejects a changed room, scene transition and disposed operation",()=>{
 let room="a";const scope=createOperationScope(()=>room);
 assert.equal(scope.roomId,"a");assert.doesNotThrow(scope.assertCurrent);
 room="b";assert.throws(scope.assertCurrent,/roomMismatch/);
 room="a";scope.invalidate();assert.throws(scope.assertCurrent,/sceneMismatch/);
 const fresh=createOperationScope(()=>room);assert.doesNotThrow(fresh.assertCurrent);
 fresh.close();assert.throws(fresh.assertCurrent,/roomMismatch/);
});
test("backup and encounter mutations recheck their scope at the final room write",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const gateway=read("src/core/obr/roomGateway.ts");
 const finalCheck=gateway.lastIndexOf("assertScope?.()");
 assert.ok(finalCheck>gateway.lastIndexOf('await OBR.player.getRole()'));
 assert.ok(finalCheck<gateway.indexOf("await OBR.room.setMetadata(patch)"));
 const backup=read("src/core/backup/backupService.ts");
 assert.ok(backup.includes("subscribeSceneReady(()=>scope.invalidate())"));
 assert.ok(backup.includes("assertBackupTarget(previous,fresh.roomId,fresh.gameSystem,freshAnchors)"));
 assert.ok(backup.includes("},guard.assertCurrent)"));
 assert.ok(backup.includes("started?\"failed\":\"complete\""));
 assert.equal((backup.match(/finally\{guard.dispose\(\);\}/g)||[]).length,2);
 const init=read("src/features/initiative/services/initiativeStorage.ts");
 assert.ok(init.includes('throw Error("Initiative: concurrent encounter change")'));
 assert.ok(init.includes("const valid=available?captureScene():()=>true"));
 assert.ok(init.includes("await OBR.scene.setMetadata("));
 assert.ok(!init.includes("updateRoomMetadata("));
 const durations=read("src/features/stats/services/statConditionInitiativeSync.ts");
 assert.ok(durations.includes("if(ready&&!disposed)void refresh()"));
 assert.ok(durations.includes('if(player.role==="GM"&&!disposed)void refresh()'));
});

import {defaultBossProfile,normalizeBossProfile,safeBossImage,activateBossesAtStart,bossIntroRemaining,visibleEncounterBosses,BOSS_KEY,bossStyles,bossStyleAccents} from "../src/features/boss/bossModel.ts";
test("boss profile bounds presentation settings and accepts only safe HTTPS images",()=>{
 const profile=defaultBossProfile("  Dragon  ");
 assert.equal(profile.name,"Dragon");assert.equal(profile.duration,12);assert.equal(profile.position,"bottom");
 assert.deepEqual(normalizeBossProfile(profile),profile);
 const {healthMode,...legacy}=profile;
 assert.deepEqual(normalizeBossProfile(legacy),profile);
 assert.equal(normalizeBossProfile({...profile,healthMode:"text"}).healthMode,"text");
 assert.equal(normalizeBossProfile({...profile,healthMode:"invalid"}),undefined);
 for(const style of bossStyles)assert.equal(normalizeBossProfile({...profile,style,accent:bossStyleAccents[style]}).style,style);
 for(const imageUrl of ["javascript:alert(1)","data:image/png;base64,abc","http://example.org/a.png","https://u:p@example.org/a.png","https://example.org/a\n.png"])assert.equal(normalizeBossProfile({...profile,imageUrl}),undefined);
 assert.equal(safeBossImage("https://example.org/dragon.webp"),"https://example.org/dragon.webp");
 for(const bad of [{duration:9},{duration:16},{duration:10.2},{style:"unknown"},{accent:"red"},{position:"center"},{healthBar:"true"},{version:2}])assert.equal(normalizeBossProfile({...profile,...bad}),undefined);
});
test("boss activation is limited to combat start and leaves other hidden participants inactive",()=>{
 const base=addParticipants(createEmptyEncounter(),[
  {name:"Dragon",type:"enemy",sourceItemId:"dragon",initiative:25,isActive:false,isHiddenFromPlayers:true,conditions:[]},
  {name:"Hidden guard",type:"enemy",sourceItemId:"guard",initiative:20,isActive:false,isHiddenFromPlayers:true,conditions:[]},
  {name:"Hero",type:"pc",sourceItemId:"hero",initiative:15,conditions:[]}
 ]);
 const started=startCombat(base),next=activateBossesAtStart(base,started,new Set(["dragon"]));
 assert.equal(activeParticipant(next).sourceItemId,"dragon");
 assert.equal(next.participants.find(p=>p.sourceItemId==="dragon").isHiddenFromPlayers,false);
 assert.equal(next.participants.find(p=>p.sourceItemId==="guard").isActive,false);
 assert.equal(activateBossesAtStart(next,next,new Set(["guard"])),next);
 const candidates=["dragon","guard","unrelated"].map(id=>({id,visible:true,profile:defaultBossProfile(id),image:"",ratio:.5}));
 assert.deepEqual(visibleEncounterBosses(next,candidates).map(b=>b.id),["dragon"]);
 assert.deepEqual(visibleEncounterBosses(next,candidates.map(b=>({...b,visible:false}))),[]);
 assert.deepEqual(visibleEncounterBosses(endCombat(next),candidates),[]);
 const time=Date.parse(next.createdAt);
 assert.equal(bossIntroRemaining(next,12,time+4000),8000);
 assert.equal(bossIntroRemaining(next,12,time+13000),0);
 assert.equal(bossIntroRemaining(endCombat(next),12,time),0);
});
test("boss settings reside on tokens, not in room metadata, and are included in global backups",async()=>{
 const {tokenKeys,roomKeys}=await import("../src/core/backup/backupFormat.ts");
 assert.ok(tokenKeys.all.includes(BOSS_KEY));assert.ok(!roomKeys.all.includes(BOSS_KEY));
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const actions=read("src/features/boss/bossActions.ts");
 assert.ok(actions.includes('tokenType:"enemy" as const'));
 assert.ok(actions.includes("item.visible=false"));
 assert.ok(actions.includes("isActive:false,isHiddenFromPlayers:true"));
 assert.ok(read("src/features/boss/bossBackground.ts").includes("disablePointerEvents:true"));
 assert.ok(read("src/features/boss/bossScene.ts").includes("readStatVitals"));
 assert.ok(read("src/features/initiative/services/initiativeStorage.ts").includes("activateBossesAtStart(current,reconciled,bossIds)"));
});

test("boss cinematic uses a transparent horizontal band and HUD has no scene backdrop",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const css=read("src/features/boss/boss.css");
 assert.match(css,/\.boss-intro\{[^}]*background:transparent/);
 assert.match(css,/\.boss-intro-cards\{[^}]*background:linear-gradient\(90deg,transparent 0%,rgba\(0,0,0,\.52\) 23%,rgba\(0,0,0,\.68\) 50%,rgba\(0,0,0,\.52\) 77%,transparent 100%\)/);
 assert.match(css,/\.boss-hud\{[^}]*background:transparent;pointer-events:none/);
 assert.match(css,/\.boss-hud \.boss-health\{background:transparent;border:0;box-shadow:none/);
 assert.match(css,/\.boss-health-fill\{[^}]*transition:width/);
 const main=read("src/main.tsx");
 assert.ok(main.includes('document.documentElement.classList.add("boss-presentation-host")'));
 assert.ok(main.includes('style.setProperty("color-scheme","normal","important")'));
 assert.match(css,/html\.boss-presentation-host\{color-scheme:normal!important\}/);
 const background=read("src/features/boss/bossBackground.ts");
 assert.ok(background.indexOf("enqueue(async()=>{await OBR.modal.close(BOSS_MODAL_ID)")>=0);
 assert.ok(background.indexOf("enqueue(async()=>{await OBR.modal.close(BOSS_MODAL_ID)")<background.indexOf("watchLocalModule(MODULE_IDS.BOSS"));
 assert.ok(background.includes('url.searchParams.set("v","0.5.04")'));
 assert.ok(main.includes('const transparent=view==="boss-presentation"||view==="tavern-presentation"'));
 assert.ok(main.includes('transparent?<Suspense fallback={null}>'));
 assert.ok(main.includes('if(transparent){'));
 const presentation=read("src/features/boss/BossPresentation.tsx");
 assert.ok(presentation.includes("intros.length>0?"));
 assert.ok(presentation.includes("return bars.length?"));
 assert.ok(read("src/features/boss/bossBackground.ts").includes("hideBackdrop:true,hidePaper:true,disablePointerEvents:true"));
 const visual=read("src/features/boss/BossVisual.tsx");
 assert.ok(visual.includes("BossTitle=memo("));
 assert.ok(visual.includes("BossHealthBar=memo("));
 assert.ok(visual.includes('healthState(boss.ratio,1)'));
 assert.ok(visual.includes('t("initiative.health."+health)'));
 assert.ok(!css.includes(".boss-health[data-style=arcane] .boss-health-fill"));
 assert.ok(css.includes(".boss-hud--top{top:clamp(56px"));
 assert.ok(css.includes(".boss-hud--bottom{bottom:clamp(100px"));
 assert.ok(background.includes("introAudio.play(OBR.room.id,scene.encounter.id,scene.encounter.createdAt)"));
 for(const style of bossStyles)assert.ok(css.includes(`data-style=${style}`)||style==="ornate");
});

test("boss victory observes only live visible transitions, never hydration, hiding or removal",async()=>{
 const {createBossVictoryObserver,encodeBossVictory,decodeBossVictory,BOSS_VICTORY_DURATION}=await import("../src/features/boss/bossVictory.ts");
 const base=addParticipants(createEmptyEncounter(),[{name:"Dragon",type:"enemy",sourceItemId:"dragon",initiative:25,conditions:[]}]);
 const encounter=startCombat(base);
 const dragon={id:"dragon",visible:true,tracked:true,profile:defaultBossProfile("Dragon"),image:"",ratio:.3};
 const scene={ready:true,encounter,bosses:[dragon]};
 const dead={...dragon,ratio:0};
 const observe=createBossVictoryObserver();
 assert.deepEqual(observe({...scene,bosses:[dead]}),[]);
 assert.deepEqual(observe(scene),[]);
 const [event]=observe({...scene,bosses:[dead]});
 assert.equal(event.boss.id,"dragon");assert.equal(event.boss.ratio,0);assert.equal(event.previousRatio,.3);
 assert.deepEqual(observe({...scene,bosses:[dead]}),[]);
 const now=Date.now(),hash="#"+encodeBossVictory(event,now);
 assert.deepEqual(decodeBossVictory(hash,now),{event,startedAt:now});
 assert.equal(decodeBossVictory(hash,now+BOSS_VICTORY_DURATION),undefined);
 assert.equal(decodeBossVictory("#victory=bad",now),undefined);
 const hidden=createBossVictoryObserver();hidden(scene);
 assert.deepEqual(hidden({...scene,bosses:[{...dead,visible:false}]}),[]);
 const removed=createBossVictoryObserver();removed(scene);
 assert.deepEqual(removed({...scene,bosses:[]}),[]);
 const ended=createBossVictoryObserver();ended(scene);
 assert.deepEqual(ended({...scene,encounter:endCombat(encounter)}),[]);
 const switched=createBossVictoryObserver();switched(scene);switched({...scene,ready:false});
 assert.deepEqual(switched({...scene,bosses:[dead]}),[]);
 const kept=createBossVictoryObserver();
 const dnd={...encounter,rulesSystem:"DND5E",participants:encounter.participants.map(p=>({...p,dndZeroPolicy:"keep"}))};
 kept({...scene,encounter:dnd});
 assert.deepEqual(kept({...scene,encounter:dnd,bosses:[dead]}),[]);
});


test("last enemy defeat ends combat atomically; hidden reserves, removals and enemy-free encounters do not",async()=>{
 const {finishIfLastEnemyDefeated,reconcileDefeated,removeParticipant}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const state=startCombat(addParticipants(createEmptyEncounter(),[
  {name:"Hero",type:"pc",sourceItemId:"hero",initiative:30,conditions:[]},
  {name:"Boss",type:"enemy",sourceItemId:"boss",initiative:20,conditions:[]},
  {name:"Reserve",type:"enemy",sourceItemId:"reserve",initiative:10,isActive:false,isHiddenFromPlayers:true,conditions:[]}
 ]));
 const first=reconcileDefeated(state,new Map([["boss",true]]));
 assert.equal(finishIfLastEnemyDefeated(state,first),first);
 const last=reconcileDefeated(first,new Map([["reserve",true]]));
 const ended=finishIfLastEnemyDefeated(first,last);
 assert.equal(ended.combatActive,false);
 assert.deepEqual(ended.participants.map(p=>p.sourceItemId),["hero"]);
 const removed=removeParticipant(state,state.participants.find(p=>p.sourceItemId==="boss").id);
 assert.equal(finishIfLastEnemyDefeated(state,removed),removed);
 const onlyHero=startCombat(addParticipants(createEmptyEncounter(),[{name:"Hero",type:"pc",conditions:[],initiative:10}]));
 assert.equal(finishIfLastEnemyDefeated(onlyHero,onlyHero),onlyHero);
});
test("final boss victory survives automatic combat end and reversed event order",async()=>{
 const {createBossVictoryObserver}=await import("../src/features/boss/bossVictory.ts");
 const {finishIfLastEnemyDefeated,reconcileDefeated}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const encounter=startCombat(addParticipants(createEmptyEncounter(),[{name:"Dragon",type:"enemy",sourceItemId:"dragon",initiative:25,conditions:[]}]));
 const dragon={id:"dragon",visible:true,tracked:true,profile:defaultBossProfile("Dragon"),image:"",ratio:.3};
 const scene={ready:true,encounter,bosses:[dragon]};
 const ended=finishIfLastEnemyDefeated(encounter,reconcileDefeated(encounter,new Map([["dragon",true]])));
 const observe=createBossVictoryObserver();observe(scene,1000);
 assert.deepEqual(observe({...scene,encounter:ended},1100),[]);
 assert.equal(observe({...scene,encounter:ended,bosses:[{...dragon,ratio:0}]},1200).length,1);
 assert.deepEqual(observe({...scene,encounter:ended,bosses:[{...dragon,ratio:0}]},1300),[]);
 const manual=createBossVictoryObserver();manual(scene,1000);
 assert.deepEqual(manual({...scene,encounter:endCombat(encounter),bosses:[{...dragon,ratio:0}]},1100),[]);
});
test("boss victory text and turn delay share a bounded local gate",async()=>{
 const {BOSS_VICTORY_DURATION,BOSS_VICTORY_TURN_DELAY}=await import("../src/features/boss/bossVictory.ts");
 const {createBossTurnGate}=await import("../src/features/boss/bossTurnGate.ts");
 assert.equal(BOSS_VICTORY_DURATION,4000);assert.equal(BOSS_VICTORY_TURN_DELAY,2500);
 const gate=createBossTurnGate();gate.begin();assert.equal(gate.blocked(0),true);
 gate.finish(4000);assert.equal(gate.blocked(6499),true);assert.equal(gate.blocked(6500),false);
 gate.begin();gate.reset();assert.equal(gate.blocked(0),false);
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const visual=read("src/features/boss/BossVictoryVisual.tsx");
 assert.ok(visual.includes("profile.subtitle"));assert.ok(visual.includes("boss.victoryLead"));assert.ok(!visual.includes("BossPortrait"));
 const turn=read("src/features/initiative/services/initiativeTurnPresentation.ts");
 assert.ok(turn.indexOf("await waitForBossVictoryGate(current)")<turn.indexOf("OBR.viewport.animateTo"));
});


test("boss one-shot audio releases media and ignores stale rejected play promises",async()=>{
 const {createBossCueAudio}=await import("../src/features/boss/bossCueAudio.ts");
 const instances=[];
 const cue=createBossCueAudio("/Tactical-GM-Suite/boss-victory.mp3",()=>{
  const listeners=new Map();let reject;
  const audio={src:"",preload:"",paused:false,loads:0,listeners,
   addEventListener(type,fn){listeners.set(type,fn);},removeEventListener(type){listeners.delete(type);},
   pause(){this.paused=true;},removeAttribute(name){if(name==="src")this.src="";},load(){this.loads++;},
   play(){return new Promise((_,fail)=>{reject=fail;});},fail(){reject(new Error("blocked"));},
  };
  instances.push(audio);return audio;
 },()=>{});
 cue.play();assert.equal(instances[0].src,"/Tactical-GM-Suite/boss-victory.mp3");
 cue.play();assert.equal(instances[0].paused,true);assert.equal(instances[0].src,"");
 instances[0].fail();await Promise.resolve();assert.equal(instances[1].paused,false);
 instances[1].listeners.get("ended")();assert.equal(instances[1].paused,true);assert.equal(instances[1].listeners.size,0);
 cue.play();instances[2].fail();await Promise.resolve();assert.equal(instances[2].paused,true);
 cue.play();cue.stop();cue.stop();assert.equal(instances[3].loads,1);
});
test("boss victory sound is tied to modal queue and stopped on scene or module cancellation",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const bg=read("src/features/boss/bossBackground.ts");
 assert.ok(bg.includes('createBossCueAudio(import.meta.env.BASE_URL+"boss-victory.mp3")'));
 assert.ok(bg.indexOf('await OBR.modal.open({id:BOSS_VICTORY_MODAL_ID')<bg.indexOf("introAudio.stop();victoryAudio.play()"));
 assert.ok(bg.indexOf("introAudio.stop();victoryAudio.play()")<bg.indexOf("victoryTimer=setTimeout"));
 assert.ok(bg.includes("victoryPlaying=false;victoryAudio.stop();resetBossVictoryGate()"));
 assert.ok(bg.includes("if(remaining>0&&scene.encounter&&!victoryPlaying&&!pending.length)introAudio.play"));
});


test("legacy initiative is restored only in a scene with matching linked tokens",async()=>{
 const {legacyEncounterForScene}=await import("../src/features/initiative/services/initiativeSceneMigration.ts");
 const state=startCombat(addParticipants(createEmptyEncounter(),[
  {name:"A",type:"pc",sourceItemId:"a",initiative:20,conditions:[]},
  {name:"B",type:"enemy",sourceItemId:"b",initiative:10,conditions:[]},
  {name:"Manual",type:"npc",initiative:5,conditions:[]}
 ]));
 assert.equal(legacyEncounterForScene(state,new Set(["unrelated"])),undefined);
 assert.equal(legacyEncounterForScene(state,new Set(["a","b"])),state);
 const a=legacyEncounterForScene(state,new Set(["a"])),b=legacyEncounterForScene(state,new Set(["b"]));
 assert.deepEqual(a.participants.map(p=>p.sourceItemId),["a"]);
 assert.deepEqual(b.participants.map(p=>p.sourceItemId),["b"]);
 assert.equal(a.combatActive,false);assert.equal(b.combatActive,false);assert.notEqual(a.id,b.id);
 assert.equal(state.participants.length,3);assert.equal(state.combatActive,true);
 const manual=addParticipants(createEmptyEncounter(),[{name:"Manual",type:"npc",initiative:5,conditions:[]}]);
 assert.equal(legacyEncounterForScene(manual,new Set(["a"])),undefined);
});
test("initiative subscribers and boss conditions follow scene metadata",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const store=read("src/features/initiative/services/initiativeStorage.ts");
 assert.ok(store.includes("subscribeSceneMetadata(metadata=>"));
 assert.ok(store.includes("if(value)void refresh();else publish(sceneEmpty())"));
 assert.ok(store.includes("await OBR.scene.getMetadata()"));
 assert.ok(store.includes("await OBR.scene.setMetadata("));
 for(const path of ["src/features/boss/bossScene.ts","src/features/stats/services/statConditionInitiativeSync.ts"]){const code=read(path);assert.ok(code.includes("subscribeToInitiativeState("));assert.ok(!code.includes("ROOM_METADATA_KEYS.INITIATIVE_STATE"));}
 assert.ok(read("src/features/initiative/services/initiativeTurnPresentation.ts").includes("initialized=false;previous=null;generation++"));
});


test("tavern library validates limits, preserves currency and computes integer totals",async()=>{
 const {normalizeTavernLibrary,emptyTavernLibrary,createTavern,createTavernItem,billTotal,tavernStorageKey}=await import("../src/features/tavern/tavernModel.ts");
 const tavern=createTavern("Inn","SP","inn-1");const meal=createTavernItem("Stew","meal","meal-1");meal.price=125;tavern.items=[meal];
 const lib={...emptyTavernLibrary(),establishments:[tavern]};assert.deepEqual(normalizeTavernLibrary(lib),lib);
 assert.equal(billTotal(tavern.items,{"meal-1":3}),375);
 assert.equal(billTotal([{...meal,available:false}],{"meal-1":3}),0);
 assert.equal(billTotal(tavern.items,{"meal-1":1000}),0);
 assert.throws(()=>normalizeTavernLibrary({...lib,establishments:[tavern,tavern]}));
 assert.throws(()=>normalizeTavernLibrary({...lib,establishments:[{...tavern,items:[{...meal,price:-1}]}]}));
 assert.throws(()=>normalizeTavernLibrary({...lib,establishments:[{...tavern,items:[meal,meal]}]}));
 const {localAllowed}=await import("../src/core/backup/backupFormat.ts");assert.ok(localAllowed("all","a",tavernStorageKey("a")));assert.ok(!localAllowed("all","b",tavernStorageKey("a")));assert.ok(!localAllowed("stats","a",tavernStorageKey("a")));
});


test("tavern orders are bounded, priced by the published menu and deduplicated",async()=>{
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu,parseTavernMessage,priceOrder,insertOrder,MAX_TAVERN_BYTES}=await import("../src/features/tavern/tavernTransport.ts");
 const now=1000000,tavern=createTavern("Inn","SP","inn"),item=createTavernItem("Stew","meal","meal");item.price=125;tavern.items=[item];
 const menu=makeMenu("room","gm","session",tavern,now);
 assert.deepEqual(parseTavernMessage(menu,"room",now),menu);
 assert.equal(parseTavernMessage(menu,"other",now),undefined);
 assert.equal(parseTavernMessage(menu,"room",menu.expiresAt),undefined);
 assert.equal(parseTavernMessage({...menu,extra:"x".repeat(MAX_TAVERN_BYTES)},"room",now),undefined);
 const request={v:1,type:"order",room:"room",session:"session",host:"gm",id:"order",at:now,lines:[{id:"meal",quantity:3}]};
 assert.ok(parseTavernMessage(request,"room",now));
 assert.equal(parseTavernMessage({...request,lines:[...request.lines,...request.lines]},"room",now),undefined);
 const order=priceOrder(menu,request,"player","Hero",now);assert.equal(order.total,375);assert.equal(order.lines[0].price,125);
 assert.equal(priceOrder(menu,{...request,session:"wrong"},"player","Hero",now),undefined);
 assert.equal(priceOrder(menu,{...request,lines:[{id:"unknown",quantity:1}]},"player","Hero",now),undefined);
 const rows=insertOrder([],order);assert.equal(rows.length,1);assert.equal(insertOrder(rows,order),rows);
});


test("tavern stays use exclusive departure, peak nightly occupancy and frozen price",async()=>{
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {emptyBookingRegister,normalizeBookingRegister,availableUnits,createBooking,bookingStatus,bookingStorageKey,assertCatalogBookings}=await import("../src/features/tavern/tavernBookingModel.ts");
 const inn=createTavern("Inn","SP","inn"),room={...createTavernItem("Room","room","room"),roomCapacity:3,price:1500};inn.items=[room];
 const clock={signature:"calendar",day:100},reg=emptyBookingRegister();
 const a=createBooking(reg,inn,room,{guest:"A",start:100,nights:2,units:2},clock,"a","Day 100","Day 102");
 const b=createBooking({...reg,bookings:[a]},inn,room,{guest:"B",start:102,nights:2,units:2},clock,"b","Day 102","Day 104");
 const rows=[a,b];assert.equal(a.total,6000);assert.equal(availableUnits(rows,inn.id,room,clock.signature,100,104),1);
 assert.equal(availableUnits(rows,inn.id,room,clock.signature,104,105),3);
 assert.equal(availableUnits([{...a,cancelled:true}],inn.id,room,clock.signature,100,102),3);
 assert.equal(bookingStatus(a,clock),"occupied");assert.equal(bookingStatus(a,{...clock,day:102}),"ended");assert.equal(bookingStatus(b,clock),"upcoming");assert.equal(bookingStatus(a,{...clock,signature:"other"}),"unknown");
 assert.throws(()=>createBooking({...reg,bookings:rows},inn,room,{guest:"C",start:101,nights:3,units:2},clock,"c","D101","D104"),/bookingConflict/);
 assert.deepEqual(normalizeBookingRegister({version:1,bookings:rows}),{version:1,bookings:rows});
 assert.throws(()=>normalizeBookingRegister({version:1,bookings:[a,a]}));
 assert.throws(()=>normalizeBookingRegister({version:1,bookings:[{...a,total:5}]}));
 assert.throws(()=>assertCatalogBookings({version:1,establishments:[{...inn,items:[{...room,roomCapacity:1}]}]}, {version:1,bookings:rows},clock),/bookingCatalogConflict/);
 assert.throws(()=>assertCatalogBookings({version:1,establishments:[]},{version:1,bookings:rows},clock),/bookingCatalogConflict/);
 assert.doesNotThrow(()=>assertCatalogBookings({version:1,establishments:[{...inn,items:[]}]},{version:1,bookings:rows},{...clock,day:104}));
 assert.throws(()=>assertCatalogBookings({version:1,establishments:[]},{version:1,bookings:rows},{...clock,day:104}),/bookingCatalogConflict/);
 const {localAllowed}=await import("../src/core/backup/backupFormat.ts");assert.ok(localAllowed("all","a",bookingStorageKey("a")));assert.ok(!localAllowed("all","b",bookingStorageKey("a")));
});


test("tavern rest is capped, requires explicit PF2e inputs, and never heals at zero HP",async()=>{
 const {restRecovery}=await import("../src/features/tavern/tavernRestModel.ts");
 assert.equal(restRecovery("PF2E",10,40,{level:3,constitution:2}),6);
 assert.equal(restRecovery("PF2E",10,40,{level:3,constitution:-2}),3);
 assert.equal(restRecovery("PF2E",39,40,{level:3,constitution:2}),1);
 assert.equal(restRecovery("PF2E",10,40,{level:3}),undefined);
 assert.equal(restRecovery("DND5E",10,40,{}),30);
 assert.equal(restRecovery("DND5E",0,40,{}),undefined);
 assert.equal(restRecovery("GENERIC",10,40,{amount:100}),30);
 assert.equal(restRecovery("GENERIC",10,40,{amount:-1}),undefined);
 assert.equal(restRecovery("GENERIC",40,40,{amount:1}),0);
 const {createTavern,createTavernItem,normalizeTavernLibrary}=await import("../src/features/tavern/tavernModel.ts");
 const {createBooking,emptyBookingRegister,bookingMeals}=await import("../src/features/tavern/tavernBookingModel.ts");
 const inn=createTavern("Inn","SP","inn"),room={...createTavernItem("Room","room","room"),roomCapacity:3,mealsIncluded:2,price:1500};inn.items=[room];
 const booking=createBooking(emptyBookingRegister(),inn,room,{guest:"A",start:100,nights:3,units:2},{signature:"calendar",day:100},"a","D100","D103");
 assert.equal(bookingMeals(booking),12);assert.equal(booking.total,9000);room.mealsIncluded=5;assert.equal(bookingMeals(booking),12);
 assert.throws(()=>normalizeTavernLibrary({version:1,establishments:[{...inn,items:[{...room,mealsIncluded:11}]}]}));
});


test("tavern roleplay stays private; only explicitly selected public rumor fields cross transport",async()=>{
 const {emptyLifeRegister,emptyLife,createPerson,createRumor,normalizeLifeRegister,publicRumorsFor,lifeStorageKey}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {createTavern}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu,parseTavernMessage}=await import("../src/features/tavern/tavernTransport.ts");
 const person={...createPerson("NPC","npc"),secret:"NPC SECRET"};
 const privateRumor={...createRumor("Private","r1"),text:"PRIVATE TEXT",secret:"PRIVATE SECRET"};
 const publicRumor={...createRumor("Public","r2"),text:"Public text",source:"Witness",truth:"false",secret:"HIDDEN TRUTH",shared:true};
 const life={...emptyLife("inn"),people:[person],rumors:[privateRumor,publicRumor]};const reg={...emptyLifeRegister(),establishments:[life]};
 assert.deepEqual(normalizeLifeRegister(reg),reg);
 assert.deepEqual(publicRumorsFor(reg,"inn"),[{id:"r2",title:"Public",text:"Public text",source:"Witness"}]);assert.deepEqual(publicRumorsFor(reg,"another"),[]);
 const menu=makeMenu("room","gm","session",createTavern("Inn","SP","inn"),1000,publicRumorsFor(reg,"inn"));
 const payload=JSON.stringify(menu);for(const secret of ["NPC SECRET","PRIVATE TEXT","PRIVATE SECRET","HIDDEN TRUTH","truth","shared"])assert.ok(!payload.includes(secret));
 assert.deepEqual(parseTavernMessage({...menu,rumors:[{...menu.rumors[0],truth:"false",secret:"INJECTED"}]},"room",1000),menu);
 assert.throws(()=>normalizeLifeRegister({...reg,establishments:[{...life,people:[person,person]}]}));
 assert.throws(()=>normalizeLifeRegister({...reg,establishments:[{...life,rumors:Array.from({length:13},(_,i)=>({...publicRumor,id:"r"+i}))}]}));
 const {contextualPerson,contextualRumor}=await import("../src/features/tavern/generators/generate.ts");const place=createTavern("Inn","po","inn");
 const g=contextualPerson(place,"visitor","fr","random",()=>0,"generated");assert.equal(g.role,"visitor");assert.equal(g.present,true);
 assert.equal(contextualRumor(place,"fr",()=>0,"generated-r").shared,false);
 const {localAllowed}=await import("../src/core/backup/backupFormat.ts");assert.ok(localAllowed("all","a",lifeStorageKey("a")));assert.ok(!localAllowed("all","b",lifeStorageKey("a")));
});


test("tavern events respect context, filters, rarity and public projection",async()=>{
 const {createEvent,normalizeEvents,publicEventsForRows}=await import("../src/features/tavern/tavernEventModel.ts");
 const {eventCandidates,drawEvent}=await import("../src/features/tavern/generators/eventGenerator.ts");
 const {emptyLifeRegister,emptyLife,normalizeLifeRegister,publicEventsFor}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {createTavern}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu,parseTavernMessage}=await import("../src/features/tavern/tavernTransport.ts");
 const ctx={kind:"inn",standing:"modest",crowd:"empty",hour:2};
 const candidates=eventCandidates(ctx,{});assert.ok(candidates.some(x=>x.id==="knock"));assert.ok(!candidates.some(x=>x.id==="quarrel"||x.id==="noble"||x.id==="breakfast"));
 assert.equal(eventCandidates(ctx,{category:"festive"}).length,0);
 const day={kind:"brewery",standing:"standard",crowd:"lively",hour:12};assert.ok(eventCandidates(day,{}).some(x=>x.id==="brewer"));
 const unknown={...day,hour:undefined};assert.ok(eventCandidates(unknown,{}).some(x=>x.id==="breakfast"));
 const d=drawEvent(day,{category:"trade",rarity:"common"},[],k=>k,()=>0,"event");assert.equal(d.category,"trade");assert.equal(d.rarity,"common");assert.equal(d.status,"planned");assert.equal(d.shared,false);
 assert.equal(drawEvent(ctx,{category:"festive"},[],k=>k,()=>0,"none"),undefined);
 const a={...createEvent("Public","a"),text:"Visible text",secret:"EVENT SECRET",status:"active",shared:true},b={...createEvent("Private","b"),text:"PRIVATE EVENT",secret:"hidden"},c={...a,id:"c",status:"resolved",shared:false};
 assert.deepEqual(normalizeEvents([a,b,c]),[a,b,c]);assert.deepEqual(publicEventsForRows([a,b,c]),[{id:"a",title:"Public",text:"Visible text"}]);
 assert.throws(()=>normalizeEvents([a,a]));assert.throws(()=>normalizeEvents([a,...Array.from({length:3},(_,i)=>({...a,id:"x"+i}))]));
 const reg={...emptyLifeRegister(),establishments:[{...emptyLife("inn"),events:[a,b,c]}]};assert.deepEqual(normalizeLifeRegister(reg),reg);assert.deepEqual(normalizeLifeRegister({...reg,establishments:[emptyLife("inn")]}).establishments[0],emptyLife("inn"));
 const menu=makeMenu("room","gm","session",createTavern("Inn","SP","inn"),1000,[],publicEventsFor(reg,"inn"));
 assert.ok(!JSON.stringify(menu).includes("EVENT SECRET"));assert.ok(!JSON.stringify(menu).includes("PRIVATE EVENT"));assert.deepEqual(parseTavernMessage({...menu,events:[{...menu.events[0],secret:"INJECTED"}]},"room",1000),menu);
});


test("tavern contests enforce one roll per round, GM progression, ties and strict public payload",async()=>{
 const {createContest,createContestant,startContest,recordRoll,advanceContest,contestRanking,normalizeContests,publicContest,applyPlayerRoll}=await import("../src/features/tavern/tavernGameModel.ts");
 const a={...createContestant("A","a"),controller:"player-a",bonus:2},b=createContestant("B","b");
 const setup={...createContest("dice","Dice","game"),rounds:2,players:[a,b]};
 let g=startContest(setup);assert.equal(g.round,1);assert.throws(()=>advanceContest(g));
 assert.throws(()=>applyPlayerRoll(g,"player-b","a",1,()=>0));
 g=applyPlayerRoll(g,"player-a","a",1,()=>0);assert.equal(g.players[0].rolls[0],1);
 assert.throws(()=>applyPlayerRoll(g,"player-a","a",1,()=>0));assert.throws(()=>recordRoll(g,"b",7));
 g=recordRoll(g,"b",3);g=advanceContest(g);assert.equal(g.round,2);assert.throws(()=>applyPlayerRoll(g,"player-a","a",1,()=>0));
 g=recordRoll(recordRoll(g,"a",2),"b",4);g=advanceContest(g);assert.equal(g.status,"finished");
 const ranks=contestRanking(g);assert.equal(ranks[0].score,7);assert.equal(ranks[0].rank,1);assert.equal(ranks[1].rank,1);
 assert.deepEqual(normalizeContests([g]),[g]);assert.throws(()=>normalizeContests([g,g]));assert.throws(()=>normalizeContests([{...g,players:[{...a,rolls:[7,1]},g.players[1]]}]));
 assert.ok(!JSON.stringify(publicContest({...g,secret:"INJECTED"})).includes("INJECTED"));
 const {emptyLifeRegister,emptyLife,normalizeLifeRegister}=await import("../src/features/tavern/tavernLifeModel.ts");const reg={...emptyLifeRegister(),establishments:[{...emptyLife("inn"),contests:[g]}]};assert.deepEqual(normalizeLifeRegister(reg),reg);
});


test("tavern immersion validates media and never publishes unused audio links",async()=>{
 const {defaultAppearance,normalizeAppearance,normalizeAmbience,makeMediaCommand,parseMediaCommand,encodeArrival,decodeArrival,selectAmbience}=await import("../src/features/tavern/tavernMediaModel.ts");
 const {createTavern,normalizeTavernLibrary}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu}=await import("../src/features/tavern/tavernTransport.ts");
 const appearance={...defaultAppearance(),theme:"elven",imageUrl:"https://example.com/inn.webp",duration:8},ambience=normalizeAmbience({quiet:"https://example.com/quiet.mp3"});
 assert.throws(()=>normalizeAppearance({...appearance,imageUrl:"javascript:alert(1)"}));assert.throws(()=>normalizeAppearance({...appearance,duration:20}));assert.throws(()=>normalizeAmbience({quiet:"https://user:pass@example.com/quiet.mp3"}));
 assert.equal(selectAmbience(ambience,"quiet"),"https://example.com/quiet.mp3");assert.equal(selectAmbience(ambience,"full"),"");
 const inn={...createTavern("Inn","SP","inn"),appearance,ambience};assert.deepEqual(normalizeTavernLibrary({version:1,establishments:[inn]}).establishments[0],inn);
 const menu=makeMenu("room","gm","session",inn,1000);assert.deepEqual(menu.tavern.appearance,appearance);assert.ok(!JSON.stringify(menu).includes("quiet.mp3"));
 const cmd=makeMediaCommand("room","gm","cmd",{type:"arrival",name:"Inn",subtitle:"Welcome",appearance},1000);
 assert.deepEqual(parseMediaCommand(cmd,"room",1000),cmd);assert.equal(parseMediaCommand(cmd,"other",1000),undefined);assert.equal(parseMediaCommand(cmd,"room",12000),undefined);
 assert.deepEqual(decodeArrival(encodeArrival(cmd),1000),cmd);assert.equal(decodeArrival("#arrival=bad",1000),undefined);
 assert.equal(parseMediaCommand({...cmd,appearance:{...appearance,imageUrl:"data:text/html,test"}},"room",1000),undefined);
});


test("tavern ambience owns one audio element, applies local settings and cleans stale media",async()=>{
 const {createTavernAmbientAudio}=await import("../src/features/tavern/tavernAmbientAudio.ts");
 const created=[];let errors=0;
 const player=createTavernAmbientAudio(()=>{const listeners=new Map();let reject;const a={src:"",preload:"",loop:false,muted:false,volume:0,paused:false,loads:0,listeners,addEventListener(k,f){listeners.set(k,f);},removeEventListener(k){listeners.delete(k);},pause(){this.paused=true;},removeAttribute(k){if(k==="src")this.src="";},load(){this.loads++;},play(){return new Promise((_,fail)=>{reject=fail;});},fail(){reject(Error("blocked"));}};created.push(a);return a;},()=>errors++);
 player.configure({volume:.2,muted:true});player.play("https://example.com/a.mp3");player.play("https://example.com/a.mp3");assert.equal(created.length,1);assert.equal(created[0].loop,true);assert.equal(created[0].volume,.2);assert.equal(created[0].muted,true);
 player.play("https://example.com/b.mp3");assert.equal(created[0].paused,true);assert.equal(created[0].src,"");created[0].fail();await Promise.resolve();assert.equal(errors,0);assert.equal(created[1].paused,false);
 player.configure({volume:.8,muted:false});assert.equal(created[1].volume,.8);assert.equal(created[1].muted,false);created[1].fail();await Promise.resolve();assert.equal(errors,1);assert.equal(created[1].loads,1);
 player.play("https://example.com/c.mp3");player.stop();player.stop();assert.equal(created[2].loads,1);
});


test("tavern audit: narrative revisions preserve cart sessions; stale menus and replay eviction are rejected",async()=>{
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu,updatePublicMenu,acceptPublicMenu,priceOrder,normalizeOrders,insertOrder,orderStorageKey}=await import("../src/features/tavern/tavernTransport.ts");
 const now=1000,inn=createTavern("Inn","SP","inn"),item=createTavernItem("Stew","meal","meal");item.price=125;inn.items=[item];
 const first=makeMenu("room","gm","s1",inn,now),next=makeMenu("room","gm","s2",{...inn,subtitle:"New story"},now+50,[{id:"r",title:"Rumor",text:"A clue",source:""}]);
 const updated=updatePublicMenu(first,next,now+50);assert.equal(updated.session,"s1");assert.equal(updated.expiresAt,first.expiresAt);assert.equal(updated.revision,1);assert.ok(acceptPublicMenu(first,updated,[],now));assert.ok(!acceptPublicMenu(updated,first,[],now));assert.ok(!acceptPublicMenu(null,updated,[{host:"gm",session:"s1",expiresAt:first.expiresAt}],now));
 const changed=makeMenu("room","gm","s3",{...inn,items:[{...item,price:200}]},now+100);assert.equal(updatePublicMenu(updated,changed,now+100).session,"s3");
 const request={v:1,type:"order",room:"room",host:"gm",session:"s1",id:"o",at:now,lines:[{id:"meal",quantity:2}]};
 const order=priceOrder(updated,request,"player","Hero",now);assert.deepEqual(normalizeOrders([order]),[order]);assert.throws(()=>normalizeOrders([{...order,total:1}]));assert.throws(()=>normalizeOrders([order,order]));
 const rows=Array.from({length:100},(_,i)=>({...order,id:"o"+i,status:"accepted"}));assert.throws(()=>insertOrder(rows,order));const old={...rows[0],session:"old",status:"paid"};assert.equal(insertOrder([old,...rows.slice(1)],order).length,100);
 const {localAllowed}=await import("../src/core/backup/backupFormat.ts");assert.ok(localAllowed("all","room",orderStorageKey("room")));assert.ok(!localAllowed("all","other",orderStorageKey("room")));
});


test("tavern wizard keeps old data and validates linked NPC quests and role-specific token presets",async()=>{
 const {createTavern}=await import("../src/features/tavern/tavernModel.ts");
 const {emptyLife,normalizeLifeRegister,createPerson,createRumor,publicRumorsFor}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {normalizeNpcToken,normalizeQuests,createQuest,presetTokenPath}=await import("../src/features/tavern/tavernNpcModel.ts");
 const {removeNpc}=await import("../src/features/tavern/tavernWizardModel.ts");
 const {contextualIdentity,contextualPerson,contextualMenuItem}=await import("../src/features/tavern/generators/generate.ts");
 const old={...emptyLife("inn"),people:[createPerson("Old","old")]};assert.deepEqual(normalizeLifeRegister({version:1,establishments:[old]}).establishments[0],old);
 const quest={...createQuest("Quest","q"),objective:"Find the key",secret:"Private quest"};
 const token={kind:"preset",role:"staff",variant:2};assert.equal(presetTokenPath(normalizeNpcToken(token)),"assets/tavern/staff-2.svg");
 assert.throws(()=>normalizeNpcToken({...token,variant:4}));assert.throws(()=>normalizeNpcToken({kind:"scene",itemId:"id",url:"javascript:alert(1)",width:1,height:1,mime:"image/png"}));assert.throws(()=>normalizeQuests([quest,quest]));
 const p={...createPerson("Keeper","p"),role:"staff",token,quests:[quest]},r={...createRumor("Rumor","r"),text:"Public text",secret:"Hidden note",personId:"p",shared:true};
 const entry={...emptyLife("inn"),people:[p],rumors:[r]};const register={version:1,establishments:[entry]};assert.deepEqual(normalizeLifeRegister(register),register);assert.deepEqual(publicRumorsFor(register,"inn"),[{id:"r",title:"Rumor",text:"Public text",source:"Keeper"}]);
 assert.throws(()=>normalizeLifeRegister({version:1,establishments:[{...entry,people:[{...p,role:"visitor"}]}]}));assert.throws(()=>normalizeLifeRegister({version:1,establishments:[{...entry,people:[]}]}));
 const removed=removeNpc(entry,"p");assert.equal(removed.people.length,0);assert.equal(removed.rumors[0].personId,undefined);assert.equal(removed.rumors[0].secret,"Hidden note");
 const translations=JSON.parse((await import("node:fs")).readFileSync(new URL("../src/i18n/locales/fr.json",import.meta.url),"utf8")),t=k=>translations[k]??k;
 const inn={...createTavern("Inn","PA","inn"),appearance:{theme:"elven",duration:8,imageUrl:""},standing:"luxury"};const identity=contextualIdentity(inn,"fr",()=>0);assert.equal(identity.name,"Lune Royale");
 assert.equal(contextualPerson(inn,"staff","fr","random",()=>0,"new","innkeeper").profession,"Aubergiste");assert.equal(contextualMenuItem(inn,"room","fr",()=>0,"room").category,"room");
});


test("shared loot and tavern coin conversions preserve legacy amounts",async()=>{
 const {toCopper,coinOptions,coinCode}=await import("../src/core/currency/coins.ts");
 const {formatTavernPrice}=await import("../src/features/tavern/tavernModel.ts");
 assert.equal(toCopper(1,"pp"),1000);assert.equal(toCopper(1,"po"),100);assert.equal(toCopper(1,"pe"),50);assert.equal(toCopper(1,"pa"),10);assert.equal(toCopper(1,"pc"),1);
 assert.ok(!coinOptions("PF2E").includes("pe"));assert.ok(coinOptions("DND5E").includes("pe"));assert.equal(coinCode("SP"),"pa");
 assert.equal(formatTavernPrice(1500,"PA","fr"),"1 po 5 pa");assert.equal(formatTavernPrice(150,"po","en"),"1 gp 5 sp");assert.equal(formatTavernPrice(150,"credits","en"),"1.5 credits");
});


test("NPC dialogue exposes only linked, enabled public fields; staff menu and request correlation are validated",async()=>{
 const {createPerson,createRumor,emptyLife,normalizeLifeRegister}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {createQuest}=await import("../src/features/tavern/tavernNpcModel.ts");
 const {createTavern}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu}=await import("../src/features/tavern/tavernTransport.ts");
 const {dialogueAnswer,parseNpcMarker,parseDialogueMessage,matchesDialogueReply}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const p={...createPerson("Mira","p"),role:"staff",profession:"Innkeeper",description:"Welcome",secret:"SECRET NPC",quests:[{...createQuest("Quest","q"),objective:"Find the key",reward:"A meal",secret:"SECRET QUEST"},{...createQuest("Hidden","qh"),objective:"Hidden objective",dialogue:false},{...createQuest("Done","qd"),objective:"Already done",status:"done"}]};
 const rumors=[{...createRumor("Rumor","r"),text:"A clue",personId:"p",truth:"false",secret:"SECRET RUMOR"},{...createRumor("Hidden rumor","rh"),text:"Private clue",personId:"p",dialogue:false},{...createRumor("Other","ro"),text:"Other clue",personId:"other"}];
 const entry={...emptyLife("inn"),people:[p,createPerson("Other","other")],rumors};
 const reg=normalizeLifeRegister({version:1,establishments:[entry]});assert.deepEqual(reg.establishments[0],entry);
 assert.deepEqual(parseNpcMarker("inn/p"),{tavernId:"inn",personId:"p"});assert.equal(parseNpcMarker("inn/p/extra"),undefined);
 const intro=dialogueAnswer(entry,p,{topic:"intro"});assert.equal(intro.staff,true);assert.ok(!JSON.stringify(intro).includes("SECRET"));
 assert.deepEqual(dialogueAnswer(entry,p,{topic:"rumors"}),{kind:"choices",items:[{id:"r",title:"Rumor"}]});
 assert.deepEqual(dialogueAnswer(entry,p,{topic:"quests"}),{kind:"choices",items:[{id:"q",title:"Quest"}]});
 assert.deepEqual(dialogueAnswer(entry,p,{topic:"rumor",choice:"r"}),{kind:"story",title:"Rumor",text:"A clue"});
 assert.deepEqual(dialogueAnswer(entry,p,{topic:"quest",choice:"q"}),{kind:"story",title:"Quest",text:"Find the key",reward:"A meal",status:"open"});
 for(const q of [{topic:"rumor",choice:"rh"},{topic:"rumor",choice:"ro"},{topic:"quest",choice:"qd"},{topic:"quest",choice:"qh"}])assert.deepEqual(dialogueAnswer(entry,p,q),{kind:"unavailable"});
 assert.deepEqual(dialogueAnswer(entry,{...p,present:false},{topic:"intro"}),{kind:"unavailable"});assert.equal(dialogueAnswer(entry,p,{topic:"menu"}),undefined);assert.deepEqual(dialogueAnswer(entry,{...p,role:"visitor"},{topic:"menu"}),{kind:"unavailable"});
 const ask={v:1,type:"ask",room:"room",request:"req",item:"item",at:1000,question:{topic:"intro"}};assert.deepEqual(parseDialogueMessage(ask,"room",1000),ask);assert.equal(parseDialogueMessage({...ask,question:{topic:"quest"}},"room",1000),undefined);assert.equal(parseDialogueMessage(ask,"room",17000),undefined);
 const reply={...ask,type:"reply",host:"gm",target:"player",answer:{...intro,secret:"INJECTED"}};const parsed=parseDialogueMessage(reply,"room",1000);assert.deepEqual(parsed.answer,intro);assert.ok(matchesDialogueReply(ask,parsed,"gm","player"));assert.ok(!matchesDialogueReply(ask,parsed,"fake","player"));assert.ok(!matchesDialogueReply({...ask,host:"other"},parsed,"gm","player"));assert.ok(!matchesDialogueReply(ask,parsed,"gm","other"));
 const menu=makeMenu("room","gm","session",createTavern("Inn","po","inn"),1000,[{id:"r",title:"Other news",text:"Other text",source:""}]);const request={...ask,question:{topic:"menu"}};const menuReply=parseDialogueMessage({...request,type:"reply",host:"gm",target:"player",answer:{kind:"menu",menu}},"room",1000);assert.equal(menuReply.answer.menu.rumors,undefined);assert.equal(menuReply.answer.menu.session,"session");
});


test("RPG dialogue replaces questions by branch and returns to general topics",async()=>{
 const {dialogueStage,dialogueOptions}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const profile={kind:"intro",name:"Mira",profession:"Innkeeper",description:"Hello",staff:true,rumors:true,quests:true};
 const root=dialogueOptions(profile,dialogueStage({topic:"intro"},profile));assert.deepEqual(root.map(o=>o.key),["dialogueAskRumors","dialogueAskQuests","dialogueAskMenu","dialogueLeave"]);
 assert.equal(dialogueOptions(profile,{kind:"root"}).some(o=>o.question?.topic==="intro"),true);
 assert.equal(dialogueOptions(profile,dialogueStage({topic:"menu"},{kind:"menu",menu:null})).some(o=>o.question?.topic==="menu"),false);
 const list=dialogueStage({topic:"rumors"},{kind:"choices",items:[{id:"r1",title:"A rumor"}]});const options=dialogueOptions(profile,list);assert.deepEqual(options.map(o=>o.key),["rumor-r1","dialogueOtherQuestion","dialogueLeave"]);assert.deepEqual(options[0].question,{topic:"rumor",choice:"r1"});
 const detail=dialogueStage({topic:"rumor",choice:"r1"},{kind:"story",title:"A rumor",text:"A clue"});assert.deepEqual(dialogueOptions(profile,detail).map(o=>o.key),["dialogueMoreRumors","dialogueOtherQuestion","dialogueLeave"]);
 const quests=dialogueStage({topic:"quests"},{kind:"choices",items:[]});assert.deepEqual(dialogueOptions(profile,quests).map(o=>o.key),["dialogueOtherQuestion","dialogueLeave"]);
 assert.equal(dialogueOptions({...profile,staff:false},{kind:"root"}).some(o=>o.question?.topic==="menu"),false);
});


test("themed tavern menu owns category controls, toolbar and order status",async()=>{
 const {readFileSync}=await import("node:fs");const source=p=>readFileSync(new URL("../src/features/tavern/"+p,import.meta.url),"utf8");
 const preview=source("TavernPreview.tsx"),dialogue=source("TavernDialogue.tsx"),live=source("TavernLive.tsx"),page=source("TavernWorkspace.tsx"),css=source("tavernImmersion.css");
 assert.ok(preview.includes('data-tavern-theme={appearance.theme}'));
 for(const c of ["tavern-menu-toolbar","tavern-menu-tabs","tavern-menu-status","tavern-order-submit"])assert.ok(preview.includes(c)&&css.includes(c));
 assert.ok(dialogue.includes("toolbar={toolbar}")&&dialogue.includes("menuToolbar={toolbar}"));assert.ok(!dialogue.includes("tavern-dialogue-menu-top"));
 assert.ok(live.includes('status={tab==="menu"?status:null}')&&page.includes('onCategoryChange={setCategory}'));
 assert.ok(!live.includes("<SectionTabs<TavernCategory>"));assert.ok(page.includes('menuMode==="edit"?<><SectionTabs<TavernCategory>')&&page.includes('</>:<TavernPreview'));
});

test("tavern era catalog offers 27 types, preserves legacy relay and generates type-free names in FR and EN",async()=>{
 const {eras,kinds,kindsForEra,tavernEra,createTavern,normalizeTavernLibrary}=await import("../src/features/tavern/tavernModel.ts");
 const {contextualIdentity}=await import("../src/features/tavern/generators/generate.ts");
 const {makeMenu,parseTavernMessage}=await import("../src/features/tavern/tavernTransport.ts");
 const {readFileSync}=await import("node:fs");
 const expected={"fantasy":["tavern","inn","potion-bar","brewery","nomad-camp"],"modern":["bar","restaurant","food-truck","fast-food","pmu","pub","hotel"],"scifi":["station-tavern","cantina","space-bar","orbital-restaurant","orbital-diner","stand","oxygen-bar","mess","pod-hotel","orbital-relay"],"postapo":["wreck-bar","fortified-gas-station","trading-post","shelter-canteen","relay-camp"]};
 assert.deepEqual(eras,["fantasy","modern","scifi","postapo"]);
 for(const era of eras)assert.deepEqual(kindsForEra(era),expected[era]);
 assert.equal(new Set(eras.flatMap(era=>kindsForEra(era))).size,27);
 assert.deepEqual(kindsForEra("fantasy",true),[...expected.fantasy,"relay"]);
 assert.equal(tavernEra("relay"),"fantasy");
 for(const lang of ["fr","en"]){
  const messages=JSON.parse(readFileSync(new URL("../src/i18n/locales/"+lang+".json",import.meta.url),"utf8")),t=k=>messages[k]??k;
  for(const kind of kinds){
   const era=tavernEra(kind),place={...createTavern("Existing name","po","place"),kind};
   assert.ok(kindsForEra(era,true).includes(kind));
   assert.ok(messages["tavern.kind."+kind]&&messages["tavern.era."+era]);
   assert.deepEqual(normalizeTavernLibrary({version:1,establishments:[place]}).establishments[0],place);
   const identity=contextualIdentity(place,lang,()=>0);
   assert.equal(identity.name,lang==="fr"?"Chêne Doré":"Golden Oak");
   assert.ok(!identity.subtitle.includes("tavern.gen."));
   const menu=makeMenu("room","gm","session",place,1000);
   assert.deepEqual(parseTavernMessage(menu,"room",1000),menu);
  }
 }
 assert.throws(()=>normalizeTavernLibrary({version:1,establishments:[{...createTavern("Invalid","po","bad"),kind:"unknown"}]}));
});

test("confirmed tavern deletion cascades locally, keeps unrelated data and rolls back a failed write",async()=>{
 const {deleteTavernData}=await import("../src/features/tavern/tavernDeletion.ts");
 const {createTavern,createTavernItem,tavernStorageKey}=await import("../src/features/tavern/tavernModel.ts");
 const {emptyLife,createRumor,lifeStorageKey}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {createBooking,emptyBookingRegister,bookingStorageKey}=await import("../src/features/tavern/tavernBookingModel.ts");
 const {makeMenu,priceOrder,orderStorageKey}=await import("../src/features/tavern/tavernTransport.ts");
 const {tavernActiveKey}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const room="room",a=createTavern("A","po","a"),b=createTavern("B","po","b"),item={...createTavernItem("Room","room","bed"),price:100};
 a.items=[item];b.items=[item];
 const lifeA={...emptyLife("a"),rumors:[{...createRumor("Hidden rumor","r"),text:"A clue"}]},lifeB=emptyLife("b");
 const clock={signature:"calendar",day:100},book=(t,id)=>createBooking(emptyBookingRegister(),t,item,{guest:"Guest",start:100,nights:1,units:1},clock,id,"Today","Tomorrow");
 const order=(t,id)=>priceOrder(makeMenu(room,"gm","session",t,1000),{v:1,type:"order",room,host:"gm",session:"session",id,at:1000,lines:[{id:"bed",quantity:1}]},"player","Guest",1000);
 const oldOrder={...order(a,"legacy")};delete oldOrder.tavernId;
 const initial=new Map([[tavernStorageKey(room),JSON.stringify({version:1,establishments:[a,b]})],[lifeStorageKey(room),JSON.stringify({version:1,establishments:[lifeA,lifeB]})],[bookingStorageKey(room),JSON.stringify({version:1,bookings:[book(a,"ba"),book(b,"bb")]})],[orderStorageKey(room),JSON.stringify([order(a,"oa"),order(b,"ob"),oldOrder])],[tavernActiveKey(room),"a"],["share","snapshot"],["unrelated","keep"]]);
 const map=new Map(initial);let fail=false;
 const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail&&k===bookingStorageKey(room)){fail=false;throw Error("quota");}map.set(k,v);},removeItem:k=>map.delete(k)};
 fail=true;assert.throws(()=>deleteTavernData(store,room,"a",["share"]),/quota/);assert.deepEqual(map,initial);
 const result=deleteTavernData(store,room,"a",["share"]);
 assert.deepEqual(result.establishments,[b]);
 assert.deepEqual(JSON.parse(map.get(lifeStorageKey(room))).establishments,[lifeB]);
 assert.deepEqual(JSON.parse(map.get(bookingStorageKey(room))).bookings.map(x=>x.id),["bb"]);
 assert.deepEqual(JSON.parse(map.get(orderStorageKey(room))).map(x=>x.id),["ob","legacy"]);
 assert.equal(map.has(tavernActiveKey(room)),false);assert.equal(map.has("share"),false);assert.equal(map.get("unrelated"),"keep");
 assert.throws(()=>deleteTavernData(store,room,"a"),/wizardConflict/);
 assert.deepEqual(deleteTavernData(store,room,"b").establishments,[]);
 assert.deepEqual(JSON.parse(map.get(lifeStorageKey(room))).establishments,[]);
 const empty=createTavern("Empty","po","empty");map.set(tavernStorageKey(room),JSON.stringify({version:1,establishments:[empty]}));
 assert.deepEqual(deleteTavernData(store,room,"empty").establishments,[]);
});

test("era-specific tavern themes, independent standing, generated descriptions and lodging types",async()=>{
 const {themesForEra,tavernThemes,defaultThemeForEra,defaultAppearance,normalizeAppearance,makeMediaCommand,parseMediaCommand}=await import("../src/features/tavern/tavernMediaModel.ts");
 const {eras,standings,createTavern,normalizeTavernLibrary,lodgingKinds,tavernEra}=await import("../src/features/tavern/tavernModel.ts");
 const {contextualIdentity,contextualMenuItem}=await import("../src/features/tavern/generators/generate.ts");
 const {themeData,standingData}=await import("../src/features/tavern/generators/establishments.ts");
 const {readFileSync}=await import("node:fs");
 const css=readFileSync(new URL("../src/features/tavern/tavernImmersion.css",import.meta.url),"utf8");
 assert.deepEqual(eras.map(e=>themesForEra(e).length),[12,10,7,8]);
 assert.equal(new Set(eras.flatMap(e=>themesForEra(e))).size,37);
 assert.deepEqual(themesForEra("modern","rustic").slice(-1),["rustic"]);
 assert.equal(tavernThemes.length,41);
 for(const era of eras)assert.ok(themesForEra(era).includes(defaultThemeForEra(era)));
 for(const lang of ["fr","en"]){
  const messages=JSON.parse(readFileSync(new URL("../src/i18n/locales/"+lang+".json",import.meta.url),"utf8")),t=k=>messages[k]??k;
  for(const theme of tavernThemes){
   const appearance={...defaultAppearance(),theme};
   assert.deepEqual(normalizeAppearance(appearance),appearance);
   assert.ok(messages["tavern.theme."+theme]);assert.ok(themeData[theme].symbols.length&&themeData[theme].decor[lang]&&themeData[theme].ambience[lang]);
   if(theme!=="rustic")assert.ok(css.includes("data-tavern-theme="+theme)||css.includes('data-tavern-theme="'+theme+'"'),theme);
   const place={...createTavern("Existing","po","place"),appearance};
   assert.deepEqual(normalizeTavernLibrary({version:1,establishments:[place]}).establishments[0],place);
   for(const standing of standings){
    const identity=contextualIdentity({...place,standing},lang,()=>0);
    assert.ok(identity.description.includes(standingData[standing].clientele[lang]));
    assert.ok(identity.description.includes(themeData[theme].decor[lang]));
    assert.ok(!identity.subtitle.includes("tavern.gen."));
    const cmd=makeMediaCommand("room","gm","cmd",{type:"arrival",name:"Inn",subtitle:"Welcome",appearance,standing},1000);
    assert.equal(parseMediaCommand(cmd,"room",1000).standing,standing);
    assert.equal(parseMediaCommand({...cmd,standing:"unknown"},"room",1000),undefined);
   }
  }
  for(const kind of ["hotel","pod-hotel","orbital-relay"]){
   assert.ok(lodgingKinds.includes(kind));
   const place={...createTavern("Hotel","po","place"),kind,appearance:{...defaultAppearance(),theme:defaultThemeForEra(tavernEra(kind))}};
   const room=contextualMenuItem(place,"room",lang,()=>0,"room");assert.equal(room.category,"room");assert.ok(room.roomCapacity>=1);assert.ok(!room.name.startsWith("tavern."));
   assert.ok(contextualMenuItem({...place,standing:"luxury"},"room",lang,()=>0,"room").price>room.price);
  }
 }
 assert.throws(()=>normalizeAppearance({...defaultAppearance(),theme:"unknown"}));
});

test("staff jobs authorize exact dialogue topics, physical descriptions and scoped menus",async()=>{
 const {staffJobs,staffCan,staffJobFor,menuCategories}=await import("../src/features/tavern/tavernStaff.ts");
 const {createPerson,createRumor,emptyLife,normalizeLifeRegister}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {contextualPerson}=await import("../src/features/tavern/generators/generate.ts");
 const {createQuest}=await import("../src/features/tavern/tavernNpcModel.ts");
 const {dialogueAnswer,dialogueOptions,parseDialogueMessage}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const {createTavern,createTavernItem,categories}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu}=await import("../src/features/tavern/tavernTransport.ts");
 const {readFileSync}=await import("node:fs");
 const matrix={bartender:["drinks","rumors","quests"],tavernkeeper:["drinks","meals","rumors","quests"],server:["drinks","meals","menu","rumors"],sommelier:["drinks"],receptionist:["lodging"],cook:["meals","drinks"],innkeeper:["drinks","meals","menu","rumors","quests","lodging"],musician:["rumors","music","tip"]};
 const topics=["drinks","meals","menu","lodging","rumors","quests","music","tip"];
 for(const job of staffJobs){
  const p={...createPerson("Pat","p"),role:"staff",staffJob:job,description:"A tall figure in a dark jacket.",secret:"PRIVATE",quests:[{...createQuest("Quest","q"),objective:"Find the key"}]};
  const entry={...emptyLife("inn"),people:[p],rumors:[{...createRumor("Rumor","r"),text:"A clue",personId:"p"}]};
  assert.deepEqual(normalizeLifeRegister({version:1,establishments:[entry]}).establishments[0],entry);
  const intro=dialogueAnswer(entry,p,{topic:"intro"});
  assert.equal(intro.staffJob,job);assert.equal(intro.description,p.description);assert.ok(!JSON.stringify(intro).includes("PRIVATE"));
  const offered=dialogueOptions(intro,{kind:"root",current:{topic:"intro"}}).flatMap(o=>o.question?[o.question.topic]:[]);
  assert.deepEqual([...offered].sort(),[...matrix[job]].sort());
  for(const topic of topics){const can=matrix[job].includes(topic);assert.equal(staffCan(p,topic),can);const answer=dialogueAnswer(entry,p,{topic});if(!can)assert.deepEqual(answer,{kind:"unavailable"});else if(menuCategories(topic))assert.equal(answer,undefined);}
  if(!matrix[job].includes("rumors"))assert.deepEqual(dialogueAnswer(entry,p,{topic:"rumor",choice:"r"}),{kind:"unavailable"});
  if(!matrix[job].includes("quests"))assert.deepEqual(dialogueAnswer(entry,p,{topic:"quest",choice:"q"}),{kind:"unavailable"});
  assert.throws(()=>normalizeLifeRegister({version:1,establishments:[{...entry,people:[{...p,staffJob:"bad"}]}]}));
 }
 assert.equal(staffJobFor({...createPerson("Old"),role:"staff",profession:"Réceptionniste"}),"receptionist");
 const musician={...createPerson("Minstrel"),role:"staff",staffJob:"musician"};
 assert.equal(dialogueAnswer(emptyLife("inn"),musician,{topic:"intro"}).rumors,true);
 assert.deepEqual(dialogueAnswer(emptyLife("inn"),musician,{topic:"rumors"}),{kind:"choices",items:[]});
 assert.deepEqual(dialogueAnswer(emptyLife("inn"),musician,{topic:"music"}),{kind:"performance",action:"music"});
 assert.deepEqual(dialogueAnswer(emptyLife("inn"),musician,{topic:"tip"}),{kind:"performance",action:"tip"});
 const tavern=createTavern("Inn","po","inn");tavern.items=categories.map(cat=>({...createTavernItem(cat,cat,cat),...(cat==="formula"?{formula:{starter:"Soup",main:"Stew",dessert:"Pie",beverage:"Tea"}}:{})}));
 const menu=makeMenu("room","gm","session",tavern,1000);
 for(const topic of ["drinks","meals","menu","lodging"]){
  const reply={v:1,type:"reply",room:"room",request:"req",item:"item",at:1000,question:{topic},host:"gm",target:"player",answer:{kind:"menu",menu}};
  assert.deepEqual(parseDialogueMessage(reply,"room",1000).answer.menu.tavern.items.map(i=>i.category),categories.filter(c=>menuCategories(topic).includes(c)));
 }
 for(const lang of ["fr","en"]){
  const messages=JSON.parse(readFileSync(new URL("../src/i18n/locales/"+lang+".json",import.meta.url),"utf8")),t=k=>messages[k]??k;
  for(const job of staffJobs)assert.ok(messages["tavern.job."+job]);
  const person=contextualPerson(tavern,"staff",lang,"random",()=>0,"new");assert.ok(person.staffJob);assert.ok(person.description.includes(lang==="fr"?"Jeune adulte":"Young adult"));assert.ok(!person.description.includes("tavern.gen."));
 }
 const css=readFileSync(new URL("../src/features/tavern/tavernImmersion.css",import.meta.url),"utf8");
 const {eras}=await import("../src/features/tavern/tavernModel.ts"),{themesForEra}=await import("../src/features/tavern/tavernMediaModel.ts");
 for(const theme of eras.flatMap(e=>themesForEra(e)))assert.ok(css.includes('[data-tavern-theme="'+theme+'"]{--inn-emblem:'),theme);
});

test("private campaign references, themed dialogue and individual menu generation including set menus",async()=>{
 const {createPerson,createRumor,emptyLife,normalizeLifeRegister,publicRumorsFor}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {createQuest}=await import("../src/features/tavern/tavernNpcModel.ts");
 const {dialogueAnswer,parseDialogueMessage}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const {createTavern,normalizeTavernLibrary,categories,kindsForEra,eras,formulaCourses}=await import("../src/features/tavern/tavernModel.ts");
 const {contextualMenuItem}=await import("../src/features/tavern/generators/generate.ts");
 const {menuCategories,staffCan}=await import("../src/features/tavern/tavernStaff.ts");
 const {makeMenu,priceOrder,commercialSignature}=await import("../src/features/tavern/tavernTransport.ts");
 const {readFileSync}=await import("node:fs");
 const p={...createPerson("Pat","p"),role:"staff",staffJob:"innkeeper",quests:[{...createQuest("Quest","q"),objective:"Public description",success:"PRIVATE SUCCESS"}]};
 const rumor={...createRumor("Rumor","r"),text:"Public rumor",personId:"p",reference:"PRIVATE ID",pages:"PRIVATE PAGE",condition:"PRIVATE CONDITION",endLocation:"PRIVATE LOCATION",shared:true};
 const entry={...emptyLife("inn"),people:[p],rumors:[rumor]},reg={version:1,establishments:[entry]};
 assert.deepEqual(normalizeLifeRegister(reg),reg);
 for(const output of [publicRumorsFor(reg,"inn"),dialogueAnswer(entry,p,{topic:"rumor",choice:"r"}),dialogueAnswer(entry,p,{topic:"quest",choice:"q"})])assert.ok(!JSON.stringify(output).includes("PRIVATE"));
 const ask={v:1,type:"reply",room:"room",request:"req",item:"item",at:1000,question:{topic:"intro"},host:"gm",target:"player",answer:{...dialogueAnswer(entry,p,{topic:"intro"}),style:{theme:"cyberpunk",standing:"luxury",secret:"PRIVATE"}}};
 assert.deepEqual(parseDialogueMessage(ask,"room",1000).answer.style,{theme:"cyberpunk",standing:"luxury"});
 assert.equal(parseDialogueMessage({...ask,answer:{...ask.answer,style:{theme:"invalid",standing:"luxury"}}},"room",1000),undefined);
 assert.ok(menuCategories("menu").includes("formula"));assert.ok(!menuCategories("drinks").includes("formula"));assert.ok(staffCan(p,"menu"));
 for(const lang of ["fr","en"]){
  const messages=JSON.parse(readFileSync(new URL("../src/i18n/locales/"+lang+".json",import.meta.url),"utf8")),t=k=>messages[k]??k;
  for(const era of eras){
   const tavern={...createTavern("Place","po","place"),kind:kindsForEra(era)[0]};
   for(const category of categories){const item=contextualMenuItem(tavern,category,lang,()=>0,category);assert.equal(item.category,category);assert.ok(!item.name.startsWith("tavern."));tavern.items.push(item);}
   const extra=contextualMenuItem(tavern,"meal",lang,()=>0,"extra");assert.notEqual(extra.name,tavern.items[0].name);
   const formula=tavern.items.find(i=>i.category==="formula");assert.ok(formulaCourses.every(k=>formula.formula[k]&&!formula.formula[k].startsWith("tavern.")));
   assert.deepEqual(normalizeTavernLibrary({version:1,establishments:[tavern]}).establishments[0],tavern);
   const menu=makeMenu("room","gm","session",tavern,1000),order=priceOrder(menu,{v:1,type:"order",room:"room",host:"gm",session:"session",id:"order",at:1000,lines:[{id:formula.id,quantity:2}]},"player","Guest",1000);
   assert.equal(order.total,formula.price*2);
   const changed={...tavern,items:tavern.items.map(i=>i.id===formula.id?{...i,formula:{...i.formula,main:"Different"}}:i)};assert.notEqual(commercialSignature(changed),commercialSignature(tavern));
   assert.throws(()=>normalizeTavernLibrary({version:1,establishments:[{...tavern,items:[{...formula,formula:{...formula.formula,dessert:""}}]}]}));
  }
 }
});

test("modular tavern generators cover eras and themes, preserve coherent records and private fields",async()=>{
 const {contextualIdentity,contextualPerson,contextualRumor,contextualQuest,contextualMenuItem}=await import("../src/features/tavern/generators/generate.ts");
 const {themeData,themeMottos}=await import("../src/features/tavern/generators/establishments.ts");
 const {themeNames}=await import("../src/features/tavern/generators/npc.ts");
 const {menuData,preferredThemes}=await import("../src/features/tavern/generators/menu.ts");
 const {rumorData,questData}=await import("../src/features/tavern/generators/narrative.ts");
 const {createTavern,createTavernItem,normalizeTavernLibrary,kinds,eras,tavernEra,categories,standings}=await import("../src/features/tavern/tavernModel.ts");
 const {themesForEra,tavernThemes,defaultAppearance}=await import("../src/features/tavern/tavernMediaModel.ts");
 const {emptyLife,normalizeLifeRegister,publicRumorsFor}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {EVENT_TEMPLATE_COUNT}=await import("../src/features/tavern/tavernEventModel.ts");
 const {eventCandidates,drawEvent}=await import("../src/features/tavern/generators/eventGenerator.ts");
 const {dialogueAnswer}=await import("../src/features/tavern/tavernDialogueModel.ts");
 assert.equal(Object.keys(themeData).length,41);assert.equal(EVENT_TEMPLATE_COUNT,27);
 assert.equal(Object.values(menuData).flat().length,159);
 for(const theme of tavernThemes){assert.ok(themeNames[theme]&&themeMottos[theme]&&preferredThemes[theme]);}
 for(const lang of ["fr","en"])for(const kind of kinds)for(const theme of themesForEra(tavernEra(kind)))for(const standing of standings){
  const tavern={...createTavern("Place","po","place"),kind,standing,appearance:{...defaultAppearance(),theme}};
  const identity=contextualIdentity(tavern,lang,()=>.9);assert.ok(identity.name&&identity.subtitle&&identity.description&&identity.subtitle.length<=160);
  for(const category of categories){const item=contextualMenuItem(tavern,category,lang,()=>.9,category);tavern.items.push(item);}
  assert.deepEqual(normalizeTavernLibrary({version:1,establishments:[tavern]}).establishments[0],tavern);
 }
 const elf={...createTavern("Elf","po","place"),appearance:{...defaultAppearance(),theme:"elven"},standing:"luxury"};
 assert.equal(contextualIdentity(elf,"fr",()=>0).name,"Lune Royale");
 for(const lang of ["fr","en"])for(const era of eras){
  const place={...createTavern("Place","po","place"),kind:kinds.find(k=>tavernEra(k)===era)};
  for(const gender of ["male","female","neutral","random"]){const p=contextualPerson(place,"visitor",lang,gender,()=>0,"p");assert.ok(p.name&&p.personality.split(", ").length===2&&p.description.length<=500);}
  for(const [i,row] of rumorData[era].entries()){const rumor=contextualRumor(place,lang,()=>(i+.1)/rumorData[era].length,"r");assert.equal(rumor.title,row.title[lang]);assert.equal(rumor.text,row.text[lang]);assert.equal(rumor.truth,row.truth);assert.equal(rumor.reference,undefined);assert.equal(rumor.pages,undefined);}
  for(const [i,row] of questData[era].entries()){const quest=contextualQuest(place,lang,()=>(i+.1)/questData[era].length,"q");assert.equal(quest.objective,row.description[lang]);assert.equal(quest.success,row.success[lang]);assert.equal(quest.reward,row.reward[lang]);}
  const p={...contextualPerson(place,"staff",lang,"random",()=>0,"p","innkeeper"),quests:[contextualQuest(place,lang,()=>0,"q")]};
  const rumor={...contextualRumor(place,lang,()=>0,"r"),personId:"p",shared:true,reference:"PRIVATE-ID",pages:"PRIVATE-PAGES"};
  const entry={...emptyLife("place"),people:[p],rumors:[rumor]},reg={version:1,establishments:[entry]};assert.deepEqual(normalizeLifeRegister(reg),reg);
  assert.ok(!JSON.stringify(publicRumorsFor(reg,"place")).includes("PRIVATE"));
  assert.ok(!JSON.stringify(dialogueAnswer(entry,p,{topic:"quest",choice:"q"})).includes(p.quests[0].success));
  const parts=[["starter","Starter"],["main","Main"],["dessert","Dessert"]].map(([mealCourse,name],i)=>({...createTavernItem(name,"meal","m"+i),mealCourse,price:20}));
  place.items=[...parts,{...createTavernItem("Drink","drink","drink"),price:10}];
  const formula=contextualMenuItem(place,"formula",lang,()=>0,"f");assert.deepEqual(formula.formula,{starter:"Starter",main:"Main",dessert:"Dessert",beverage:"Drink"});assert.equal(formula.price,63);
  const eventContext={kind:place.kind,standing:"standard",crowd:"lively",hour:18};
  assert.ok(eventCandidates(eventContext,{}).some(e=>e.era===era));
  assert.ok(eventCandidates(eventContext,{}).every(e=>!e.era||e.era===era));
  assert.ok(drawEvent(eventContext,{},[],k=>k,()=>.99,"event",lang).title);
 }
});

test("tavern factories and contextual regeneration preserve legacy IDs and generate UUIDs by default",async()=>{
 const {createTavern,createTavernItem,normalizeTavernLibrary}=await import("../src/features/tavern/tavernModel.ts");
 const {contextualMenuItem}=await import("../src/features/tavern/generators/generate.ts");
 const place=createTavern("Inn","po","legacy-inn");
 const meal=createTavernItem("Soup","meal","legacy_meal");
 const formula=createTavernItem("Daily menu","formula","legacy_formula");
 place.items=[meal,formula].map(item=>contextualMenuItem(place,item.category,"fr",()=>0,item.id));
 assert.equal(place.id,"legacy-inn");
 assert.deepEqual(place.items.map(item=>item.id),["legacy_meal","legacy_formula"]);
 assert.equal(normalizeTavernLibrary({version:1,establishments:[place]}).establishments[0].items[1].id,"legacy_formula");
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 assert.match(createTavern("New","po").id,uuid);
 assert.match(createTavernItem("New","drink").id,uuid);
 assert.match(contextualMenuItem(place,"formula","fr",()=>0).id,uuid);
 assert.throws(()=>normalizeTavernLibrary({version:1,establishments:[{...place,id:"invalid/id"}]}));
});

test("tavern private commerce grants isolate players and jobs, freeze terms, and expire",async()=>{
 const {issueGrant,readGrants,clearGrants,grantOrder,publicOrder,publicCatalog,scopedCatalog,GRANT_TTL,MAX_GRANTS}=await import("../src/features/tavern/tavernOrderAuthorization.ts");
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {createPerson}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {makeMenu,insertOrder,MAX_ORDERS}=await import("../src/features/tavern/tavernTransport.ts");
 const values=new Map(),store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const tavern=createTavern("Inn","po","inn");
 tavern.items=[{...createTavernItem("Tea","drink","tea"),price:10},{...createTavernItem("Soup","meal","soup"),price:20},{...createTavernItem("Menu","formula","formula"),formula:{starter:"Soup",main:"Stew",dessert:"Pie",beverage:"Tea"},price:40}];
 const sommelier={...createPerson("Pat","som"),role:"staff",staffJob:"sommelier"},server={...createPerson("Sam","server"),role:"staff",staffJob:"server"};
 const now=10000,room="room",host="gm",sender="alice";
 const drinks=issueGrant(store,room,host,sender,"token-a",tavern,sommelier,"drinks",now,"drinks");
 const full=issueGrant(store,room,host,"bob","token-b",tavern,server,"menu",now,"full");
 assert.deepEqual(drinks.tavern.items.map(i=>i.id),["tea"]);
 assert.deepEqual(full.tavern.items.map(i=>i.id),["tea","soup","formula"]);
 assert.equal(drinks.expiresAt,now+GRANT_TTL);
 const request=(session,id)=>({v:1,type:"order",room,host,session,id:"order",at:now,lines:[{id,quantity:2}]});
 const [g,h]=readGrants(store,room,now);
 assert.equal(grantOrder(g,request("drinks","tea"),sender,"Alice",tavern,sommelier,now).total,20);
 assert.equal(grantOrder(g,request("drinks","soup"),sender,"Alice",tavern,sommelier,now),undefined);
 assert.equal(grantOrder(g,request("drinks","tea"),"bob","Bob",tavern,sommelier,now),undefined);
 assert.equal(grantOrder(h,request("full","formula"),"alice","Alice",tavern,server,now),undefined);
 assert.equal(grantOrder(h,request("full","formula"),"bob","Bob",tavern,server,now).total,80);
 assert.equal(grantOrder(g,request("drinks","tea"),sender,"Alice",tavern,{...sommelier,present:false},now),undefined);
 assert.equal(grantOrder(g,request("drinks","tea"),sender,"Alice",tavern,{...sommelier,staffJob:"musician"},now),undefined);
 assert.equal(grantOrder(g,request("drinks","tea"),sender,"Alice",{...tavern,items:tavern.items.map(i=>({...i,price:i.price+1}))},sommelier,now),undefined);
 assert.equal(grantOrder(g,request("drinks","tea"),sender,"Alice",tavern,sommelier,now+GRANT_TTL),undefined);
 assert.equal(scopedCatalog(tavern,sommelier,"menu"),undefined);
 const publicMenu=makeMenu(room,host,"public",publicCatalog(tavern),now);
 assert.equal(publicOrder(publicMenu,request("public","formula"),sender,"Alice",tavern,now),undefined);
 assert.equal(publicOrder(publicMenu,request("public","tea"),sender,"Alice",tavern,now).total,20);
 const oldPublic=makeMenu(room,host,"legacy",tavern,now);
 assert.equal(publicOrder(oldPublic,request("legacy","formula"),sender,"Alice",tavern,now),undefined);
 const order=grantOrder(g,request("drinks","tea"),sender,"Alice",tavern,sommelier,now);
 const rows=Array.from({length:MAX_ORDERS},(_,i)=>({...order,id:"old-"+i,status:"accepted"}));
 assert.throws(()=>insertOrder(rows,{...order,id:"new",session:"full"},"full",["drinks"]));
 issueGrant(store,room,host,sender,"token-a",tavern,sommelier,"drinks",now+1,"replacement");
 assert.ok(!readGrants(store,room,now+1).some(x=>x.session==="drinks"));
 clearGrants(store,room);assert.equal(readGrants(store,room,now+1).length,0);
 for(let i=0;i<MAX_GRANTS;i++)issueGrant(store,room,host,"p"+i,"token",tavern,sommelier,"drinks",now,"g"+i);
 assert.throws(()=>issueGrant(store,room,host,"overflow","token",tavern,sommelier,"drinks",now,"overflow"));
 assert.equal(readGrants(store,room,now+GRANT_TTL).length,0);
});

test("tavern local repository invalidates on external writes, isolates callers, skips no-op writes, serializes and rolls back",async()=>{
 const {readRegister,writeRegister,commitLocalChanges,withTavernLock}=await import("../src/features/tavern/tavernLocalRepository.ts");
 const values=new Map();let writes=0,validations=0,fail="";
 const store={getItem:k=>values.get(k)??null,setItem:(k,v)=>{if(k===fail)throw Error("quota");writes++;values.set(k,v);},removeItem:k=>values.delete(k)};
 const normalize=v=>{validations++;if(!Array.isArray(v.items))throw Error("invalid");return v;},empty=()=>({items:[]});
 writeRegister(store,"catalog",{items:[{name:"A"}]});
 const first=readRegister(store,"catalog",empty,normalize);first.items[0].name="mutated";
 assert.equal(readRegister(store,"catalog",empty,normalize).items[0].name,"A");assert.equal(validations,1);
 writeRegister(store,"catalog",{items:[{name:"A"}]});assert.equal(writes,1);
 values.set("catalog",JSON.stringify({items:[{name:"B"}]}));assert.equal(readRegister(store,"catalog",empty,normalize).items[0].name,"B");assert.equal(validations,2);
 values.set("catalog","broken");assert.throws(()=>readRegister(store,"catalog",empty,normalize));
 values.delete("catalog");assert.deepEqual(readRegister(store,"catalog",empty,normalize),empty());
 values.set("a","old");fail="b";assert.throws(()=>commitLocalChanges(store,new Map([["a","new"],["b","new"]])));assert.equal(values.get("a"),"old");assert.equal(values.has("b"),false);
 const order=[];await Promise.all([withTavernLock("test",async()=>{order.push(1);await Promise.resolve();order.push(2);}),withTavernLock("test",async()=>{order.push(3);})]);assert.deepEqual(order,[1,2,3]);
});
test("large tavern menus and dialogue replies round-trip bounded frames, even out of order",async()=>{
 const {fragmentMessage,createFrameReceiver,wireBytes,FRAME_BYTES,MAX_LOGICAL_BYTES}=await import("../src/features/tavern/tavernFrames.ts");
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu,parseTavernMessage,priceOrder}=await import("../src/features/tavern/tavernTransport.ts");
 const {parseDialogueMessage}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const place=createTavern("Inn","po","inn"),now=10000;
 place.items=Array.from({length:80},(_,i)=>({...createTavernItem("Tea "+i,"drink","item-"+i),price:i+1,description:'é🍵"\\'.repeat(65)}));
 const menu=makeMenu("room","gm","session",place,now);
 assert.ok(wireBytes(menu)>FRAME_BYTES);assert.equal(parseTavernMessage(menu,"room",now),undefined);
 const frames=fragmentMessage(menu,{room:"room",host:"gm"},"transfer");
 assert.ok(frames.length>1&&frames.every(f=>wireBytes(f)<=FRAME_BYTES));
 const rx=createFrameReceiver();assert.equal(rx.receive(menu,"room","gm",undefined,now),undefined);
 assert.equal(rx.receive(frames[0],"room","intruder",undefined,now),undefined);
 let result;for(const f of [...frames].reverse()){const value=rx.receive(f,"room","gm",undefined,now);if(value)result=value;}
 assert.deepEqual(parseTavernMessage(result,"room",now,MAX_LOGICAL_BYTES),menu);
 const req={v:1,type:"order",room:"room",host:"gm",session:"session",id:"o",at:now,lines:[{id:"item-79",quantity:2}]};
 assert.equal(priceOrder(menu,req,"p","P",now).total,160);
 const reply={v:1,type:"reply",room:"room",host:"gm",target:"p",request:"q",item:"npc",at:now,question:{topic:"drinks"},answer:{kind:"menu",menu}};
 const parts=fragmentMessage(reply,{room:"room",host:"gm",target:"p",request:"q"},"reply");
 for(const f of parts)assert.equal(rx.receive(f,"room","gm",{target:"other",request:"q"},now),undefined);
 result=undefined;for(const f of parts){const value=rx.receive(f,"room","gm",{target:"p",request:"q"},now);if(value)result=value;}
 assert.equal(parseDialogueMessage(result,"room",now,MAX_LOGICAL_BYTES).answer.menu.tavern.items.length,80);
 const broken=createFrameReceiver();broken.receive(frames[0],"room","gm",undefined,now);
 broken.receive({...frames[0],part:frames[0].part.slice(1)},"room","gm",undefined,now);
 for(const f of frames.slice(1))assert.equal(broken.receive(f,"room","gm",undefined,now),undefined);
 const late=createFrameReceiver();late.receive(frames[0],"room","gm",undefined,now);
 for(const f of frames.slice(1))assert.equal(late.receive(f,"room","gm",undefined,now+15001),undefined);
 assert.throws(()=>fragmentMessage({...menu,extra:"x".repeat(MAX_LOGICAL_BYTES)},{room:"room",host:"gm"}));
});
test("portable tavern templates preserve private configuration and internal links without scene or history",async()=>{
 const {createTavernTemplate,instantiateTavernTemplate}=await import("../src/features/tavern/tavernTemplate.ts");
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {createPerson,createRumor,emptyLife}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {createQuest}=await import("../src/features/tavern/tavernNpcModel.ts");
 const place=createTavern("Inn","po","inn");place.items=[createTavernItem("Tea","drink","tea")];
 const person={...createPerson("Pat","p"),token:{kind:"scene",itemId:"scene-token",url:"https://example.com/npc.png",width:64,height:64,mime:"image/png"},quests:[{...createQuest("Quest","q"),objective:"Find it",success:"SECRET"}]};
 const rumor={...createRumor("Rumor","r"),text:"A clue",personId:"p",reference:"KM-1"};
 const entry={...emptyLife("inn"),people:[person],rumors:[rumor]};
 const exported=createTavernTemplate(place,entry),copy=instantiateTavernTemplate(JSON.parse(JSON.stringify(exported)),"copy");
 assert.equal(copy.tavern.id,"copy");assert.equal(copy.life.tavernId,"copy");assert.equal(copy.life.rumors[0].personId,"p");assert.equal(copy.life.people[0].quests[0].success,"SECRET");assert.equal(copy.life.people[0].token,undefined);assert.equal(copy.life.events,undefined);
 assert.throws(()=>instantiateTavernTemplate({...exported,version:2}));assert.throws(()=>instantiateTavernTemplate({...exported,life:{...exported.life,tavernId:"wrong"}}));
});

test("event generator catalogue matches the lightweight model allowlist",async()=>{
 const {EVENT_TEMPLATE_IDS,EVENT_TEMPLATE_COUNT}=await import("../src/features/tavern/tavernEventModel.ts");
 const {eventTemplates}=await import("../src/features/tavern/generators/events.ts");
 assert.deepEqual([...EVENT_TEMPLATE_IDS].sort(),eventTemplates.map(e=>e.id).sort());
 assert.equal(EVENT_TEMPLATE_COUNT,eventTemplates.length);
 assert.equal(new Set(EVENT_TEMPLATE_IDS).size,EVENT_TEMPLATE_COUNT);
});
test("player tavern entry points do not statically load private generator libraries or GM editors",async()=>{
 const {readFileSync,existsSync,statSync}=await import("node:fs");
 const {resolve,dirname,relative}=await import("node:path");
 const ts=(await import("typescript")).default;
 const root=process.cwd(),visited=new Set(),pending=["src/features/tavern/TavernPage.tsx","src/features/tavern/TavernDialogue.tsx","src/features/tavern/tavernBackground.ts"].map(f=>resolve(root,f));
 while(pending.length){
  const path=pending.pop();if(visited.has(path))continue;visited.add(path);
  const ast=ts.createSourceFile(path,readFileSync(path,"utf8"),ts.ScriptTarget.Latest,true);
  for(const node of ast.statements){
   if(!ts.isImportDeclaration(node)&&!ts.isExportDeclaration(node))continue;
   if(ts.isImportDeclaration(node)&&(node.importClause?.isTypeOnly||(!node.importClause?.name&&node.importClause?.namedBindings&&ts.isNamedImports(node.importClause.namedBindings)&&node.importClause.namedBindings.elements.every(e=>e.isTypeOnly))))continue;
   if(ts.isExportDeclaration(node)&&node.isTypeOnly)continue;
   const spec=node.moduleSpecifier?.text;if(typeof spec!=="string"||!spec.startsWith("."))continue;
   const b=resolve(dirname(path),spec),target=[b,b+".ts",b+".tsx",resolve(b,"index.ts"),resolve(b,"index.tsx")].find(p=>existsSync(p)&&statSync(p).isFile());
   if(target&&/\.tsx?$/.test(target))pending.push(target);
  }
 }
 const modules=[...visited].map(p=>relative(root,p).replaceAll("\\","/"));
 assert.ok(!modules.some(p=>/\/tavern\/generators\//.test(p)),modules.filter(p=>/\/tavern\/generators\//.test(p)).join(", "));
 assert.ok(!modules.some(p=>/\/tavern\/(TavernWorkspace|TavernWizard|TavernNpcList|TavernLife|TavernImmersion|TavernGames)\.tsx$/.test(p)));
});

test("tavern generator catalogues have stable IDs, valid translations, preferences and compatible pools",async()=>{
 const {menuData,formulaIds,formulaNames,preferredKinds,preferredThemes}=await import("../src/features/tavern/generators/menu.ts");
 const {themeData}=await import("../src/features/tavern/generators/establishments.ts");
 const {rumorData,questData}=await import("../src/features/tavern/generators/narrative.ts");
 const {eras,kinds}=await import("../src/features/tavern/tavernModel.ts");
 const {tavernThemes}=await import("../src/features/tavern/tavernMediaModel.ts");
 const {weightedPick}=await import("../src/features/tavern/generators/types.ts");
 const all=Object.values(menuData).flat(),ids=new Set(all.map(r=>r.id));
 assert.equal(ids.size,159);assert.equal(new Set(Object.values(formulaIds).flat()).size,16);
 for(const rows of Object.values(menuData))for(const r of rows){assert.match(r.id,/^[a-z0-9-]{1,80}$/);for(const l of ["fr","en"]){assert.ok(r.name[l]?.trim());assert.ok(r.description[l]?.trim());}assert.ok(Number.isFinite(r.copper)&&r.copper>=0);}
 for(const [key,values] of Object.entries(preferredKinds)){assert.ok(kinds.includes(key));assert.ok(values.length&&values.every(v=>ids.has(v)));}
 for(const [key,values] of Object.entries(preferredThemes)){assert.ok(tavernThemes.includes(key));assert.ok(values.length&&values.every(v=>ids.has(v)));}
 for(const [key,theme] of Object.entries(themeData)){assert.equal(new Set(theme.symbols.map(s=>s.fr)).size,theme.symbols.length,key);assert.equal(new Set(theme.symbols.map(s=>s.en)).size,theme.symbols.length,key);}
 for(const era of eras){
  assert.equal(formulaIds[era].length,formulaNames[era].fr.length);assert.equal(formulaIds[era].length,formulaNames[era].en.length);
  for(const q of questData[era]){const r=rumorData[era].find(r=>r.id===q.rumorId);assert.ok(r);assert.deepEqual(q.secret,r.secret);}
  for(const course of ["starter","main","dessert"])assert.ok(menuData[era].some(r=>r.category==="meal"&&r.course===course));
 }
 assert.equal(weightedPick(["a","b"],v=>v==="a"?1:4,()=>.5),"b");assert.throws(()=>weightedPick(["a"],()=>0,()=>0));assert.throws(()=>weightedPick(["a"],()=>1,()=>NaN));
});
test("tavern generation prevents duplicates across languages, protects linked formulas, and applies economy only to new items",async()=>{
 const {createTavern,createTavernItem,normalizeTavernLibrary,formulaAvailable,publicTavern}=await import("../src/features/tavern/tavernModel.ts");
 const {contextualMenuItem}=await import("../src/features/tavern/generators/menuGenerator.ts");
 const {menuData}=await import("../src/features/tavern/generators/menu.ts");
 const {makeMenu,priceOrder}=await import("../src/features/tavern/tavernTransport.ts");
 const place=createTavern("Inn","po","inn");
 const first=contextualMenuItem(place,"drink","fr",()=>0,"a");
 place.items=[first];const second=contextualMenuItem(place,"drink","en",()=>0,"b");assert.notEqual(first.generatorId,second.generatorId);
 const more=contextualMenuItem({...place,items:[],economy:{priceMultiplier:2,customHundredthsPerCopper:10,formulaDiscount:10}},"drink","fr",()=>0,"c");assert.equal(more.price,first.price*2);
 const exhausted={...place,items:menuData.fantasy.filter(r=>r.category==="drink").map((r,i)=>({...createTavernItem(r.name.en,"drink","d"+i),generatorId:r.id,available:false}))};
 assert.throws(()=>contextualMenuItem(exhausted,"drink","fr",()=>0,"x"),/generatorExhausted/);
 assert.throws(()=>contextualMenuItem(exhausted,"formula","fr",()=>0,"x"),/generatorUnavailable/);
 place.items=[...["starter","main","dessert"].map((mealCourse,i)=>({...createTavernItem("Course "+i,"meal","m"+i),mealCourse,price:20})),{...createTavernItem("Drink","drink","d"),price:10}];
 place.economy={priceMultiplier:1,customHundredthsPerCopper:10,formulaDiscount:20};
 const formula=contextualMenuItem(place,"formula","fr",()=>0,"f");assert.equal(formula.price,56);assert.deepEqual(formula.formulaRefs,{starter:"m0",main:"m1",dessert:"m2",beverage:"d"});
 place.items.push(formula);assert.ok(formulaAvailable(formula,place.items));
 assert.deepEqual(normalizeTavernLibrary({version:1,establishments:[place]}).establishments[0],place);
 assert.equal(publicTavern(place).economy,undefined);assert.equal(publicTavern(place).items.at(-1).formulaRefs,undefined);
 place.items[0].available=false;assert.equal(formulaAvailable(formula,place.items),false);
 const menu=makeMenu("room","gm","session",place,1000);assert.equal(menu.tavern.items.at(-1).available,false);
 assert.equal(priceOrder(menu,{v:1,type:"order",room:"room",host:"gm",session:"session",id:"o",at:1000,lines:[{id:"f",quantity:1}]},"p","P",1000),undefined);
});
test("tavern linked quests and reproducible NPC descriptions preserve coherent generator data",async()=>{
 const {createTavern}=await import("../src/features/tavern/tavernModel.ts");
 const {contextualPerson}=await import("../src/features/tavern/generators/personGenerator.ts");
 const {contextualRumor,contextualLinkedQuest}=await import("../src/features/tavern/generators/narrativeGenerator.ts");
 const {emptyLife,normalizeLifeRegister,publicRumorsFor}=await import("../src/features/tavern/tavernLifeModel.ts");
 const place=createTavern("Inn","po","inn");let seed=123456;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(const lang of ["fr","en"])for(let i=0;i<1000;i++){const person=contextualPerson(place,"visitor",lang,"random",rng,"p");assert.ok(["male","female","neutral"].includes(person.generatorGender));if(/cheveux rasés|shaved hair/.test(person.description))assert.ok(!/mèche indisciplinée|unruly lock|cheveux soigneusement attachés|neatly tied hair/.test(person.description));}
 const rumor={...contextualRumor(place,"fr",()=>0,"r"),personId:"p",shared:true};
 const quest=contextualLinkedQuest(place,rumor,"fr","q");assert.equal(quest.rumorId,"r");assert.equal(quest.secret,rumor.secret);
 const person={...contextualPerson(place,"visitor","fr","female",()=>0,"p"),quests:[quest]};
 const reg={version:1,establishments:[{...emptyLife("inn"),people:[person],rumors:[rumor]}]};
 assert.deepEqual(normalizeLifeRegister(reg),reg);assert.ok(!JSON.stringify(publicRumorsFor(reg,"inn")).includes("generatorId"));
});

test("tavern room billing separates beds, whole rooms, guests and legacy stays",async()=>{
 const {createTavern,createTavernItem,normalizeTavernLibrary,roomInventory,roomQuote}=await import("../src/features/tavern/tavernModel.ts");
 const {createBooking,emptyBookingRegister,availableUnits,bookingMeals,assertCatalogBookings,normalizeBookingRegister}=await import("../src/features/tavern/tavernBookingModel.ts");
 const inn=createTavern("Inn","po","inn"),room={...createTavernItem("Double","room","double"),roomCount:3,roomCapacity:2,roomBilling:"room",price:200,mealsIncluded:1};
 inn.items=[room];const clock={signature:"calendar",day:100},reg=emptyBookingRegister();
 assert.equal(roomInventory(room),3);assert.equal(roomQuote(room,5,2),1200);
 const a=createBooking(reg,inn,room,{guest:"Group",start:100,nights:2,units:5},clock,"a","D100","D102");
 assert.equal(a.units,3);assert.equal(a.guests,5);assert.equal(a.total,1200);assert.equal(bookingMeals(a),10);
 assert.equal(availableUnits([a],inn.id,room,clock.signature,100,102),0);assert.equal(availableUnits([a],inn.id,room,clock.signature,102,103),3);
 assert.throws(()=>assertCatalogBookings({version:1,establishments:[{...inn,items:[{...room,roomBilling:"guest"}]}]},{version:1,bookings:[a]},clock));
 const shared={...room,roomBilling:"guest"};assert.equal(roomInventory(shared),6);
 const b=createBooking(reg,inn,shared,{guest:"Group",start:100,nights:2,units:5},clock,"b","D100","D102");assert.equal(b.units,5);assert.equal(b.total,2000);assert.equal(availableUnits([b],inn.id,shared,clock.signature,100,102),1);
 assert.deepEqual(normalizeBookingRegister({version:1,bookings:[{...a,payment:"paid"}]}).bookings[0],{...a,payment:"paid"});
 assert.throws(()=>normalizeBookingRegister({version:1,bookings:[{...a,guests:1}]}));
 assert.deepEqual(normalizeTavernLibrary({version:1,establishments:[inn]}).establishments[0],inn);
});
test("commercial order transitions, lodging estimates and tips preserve authoritative billing",async()=>{
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu,priceOrder,transitionOrder,orderPayable,normalizeOrders,orderResultCanAdvance,insertOrder}=await import("../src/features/tavern/tavernTransport.ts");
 const inn=createTavern("Inn","po","inn");inn.items=[{...createTavernItem("Double","room","r"),roomCapacity:2,roomCount:3,roomBilling:"room",price:200},{...createTavernItem("Soup","meal","s"),price:50}];
 const menu=makeMenu("room","gm","session",inn,1000),order=priceOrder(menu,{v:1,type:"order",room:"room",host:"gm",session:"session",id:"o",at:1000,lines:[{id:"r",quantity:5},{id:"s",quantity:2}]},"p","Guest",1000);
 assert.equal(order.total,700);assert.equal(order.lines[0].quantity,3);assert.equal(order.lines[0].roomGuests,5);assert.equal(orderPayable(order),100);
 assert.throws(()=>transitionOrder(order,"paid",1001));
 const accepted=transitionOrder(order,"accepted",1001),prepared=transitionOrder(accepted,"preparing",1002),served=transitionOrder(prepared,"served",1003);assert.throws(()=>transitionOrder(served,"paid",1004));
 const linked={...served,table:"Table 1",tip:25,lines:served.lines.map(l=>l.category==="room"?{...l,bookingId:"booking"}:l)};
 const paid=transitionOrder(linked,"paid",1004);assert.equal(orderPayable(paid),125);assert.deepEqual(normalizeOrders([paid]),[paid]);assert.equal(transitionOrder(paid,"refunded",1005).status,"refunded");assert.throws(()=>transitionOrder(paid,"accepted",1005));
 assert.equal(orderResultCanAdvance("received","served"),true);assert.equal(orderResultCanAdvance("paid","served"),false);assert.equal(orderResultCanAdvance("rejected","accepted"),false);
 const active=Array.from({length:100},(_,i)=>({...accepted,id:"a"+i,session:"old"}));assert.throws(()=>insertOrder(active,order));
});

test("tavern dashboard derives private activity and separates lodging inventory types",async()=>{
 const {dashboardStats,matchesTavernSearch,updateCatalogueItem}=await import("../src/features/tavern/tavernDashboardModel.ts");
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {createPerson,emptyLife}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {createQuest}=await import("../src/features/tavern/tavernNpcModel.ts");
 const {createBooking,emptyBookingRegister}=await import("../src/features/tavern/tavernBookingModel.ts");
 const {makeMenu,priceOrder}=await import("../src/features/tavern/tavernTransport.ts");
 const place=createTavern("Étoile dorée","po","inn"),room={...createTavernItem("Double","room","r"),roomCapacity:2,roomCount:3,roomBilling:"room",price:200},shared={...createTavernItem("Dorm","room","d"),roomCapacity:4,roomCount:2,roomBilling:"guest",price:50},meal=createTavernItem("Soup","meal","s");
 place.items=[room,shared,meal];const entry={...emptyLife("inn"),people:[{...createPerson("Pat","p"),role:"staff",present:true,quests:[createQuest("Quest","q")]},{...createPerson("Sam","x"),present:false}]};
 const clock={signature:"calendar",day:100},booking=createBooking(emptyBookingRegister(),place,room,{guest:"A",start:100,nights:2,units:3},clock,"b","Today","Tomorrow");
 const order=priceOrder(makeMenu("room","gm","session",place,1000),{v:1,type:"order",room:"room",host:"gm",session:"session",id:"o",at:1000,lines:[{id:"s",quantity:1}]},"p","Guest",1000);
 const stats=dashboardStats(place,entry,[order,{...order,tavernId:"other"}],{version:1,bookings:[booking]},clock);
 assert.equal(stats.present,1);assert.equal(stats.staff,1);assert.equal(stats.quests,1);assert.equal(stats.waiting,1);assert.equal(stats.occupied,1);assert.deepEqual(stats.lodging.map(r=>[r.total,r.free]),[[3,1],[8,8]]);
 const unknown=dashboardStats(place,entry,null,null,null);assert.equal(unknown.waiting,null);assert.equal(unknown.occupied,null);assert.equal(unknown.lodging[0].free,null);
 assert.ok(matchesTavernSearch("ETOILE doree",[place.name]));assert.ok(!matchesTavernSearch("dragon",[place.name]));
 const lib={version:1,establishments:[place]},edited=updateCatalogueItem(lib,"inn","s",{...meal,price:50},meal);
 assert.equal(edited.establishments[0].items[2].price,50);assert.equal(place.items[2].price,0);
 assert.throws(()=>updateCatalogueItem(edited,"inn","s",{...meal,price:100},meal),/wizardConflict/);
 assert.equal(updateCatalogueItem(edited,"inn","r",undefined,room).establishments[0].items.length,2);
});

test("ambient sync preserves playback anchor, expiry and rejects stale targeted state",async()=>{
 const {makeMediaCommand,parseMediaCommand,reconcileAmbient,ambientExpiry,isAmbientSyncRequest,MEDIA_TTL}=await import("../src/features/tavern/tavernMediaModel.ts");
 const now=100000,make=(id,url,at,extra={})=>makeMediaCommand("room","gm",id,{type:"ambient",url,...extra},at);
 const first=make("a","https://example.com/a.mp3",now);
 const refreshed=reconcileAmbient(first,make("b",first.url,now+1000));assert.equal(refreshed.startedAt,now);assert.equal(ambientExpiry(refreshed),now+1000+MEDIA_TTL);
 const sync=make("sync",first.url,now+2000,{startedAt:now,stateAt:now+1000,target:"p"});assert.deepEqual(parseMediaCommand(sync,"room",now+2000),sync);
 const stop=make("stop","",now+1500);assert.equal(reconcileAmbient(stop,sync),undefined);
 assert.equal(parseMediaCommand({...sync,stateAt:now+3000},"room",now+2000),undefined);
 assert.equal(parseMediaCommand({...sync,at:now+MEDIA_TTL+1001},"room",now+MEDIA_TTL+1001),undefined);
 assert.ok(isAmbientSyncRequest({v:1,type:"ambient-sync",room:"room",at:now},"room",now));assert.ok(!isAmbientSyncRequest({v:1,type:"ambient-sync",room:"other",at:now},"room",now));assert.ok(!isAmbientSyncRequest({v:1,type:"ambient-sync",room:"room",at:now},"room",now+10001));
});
test("ambient crossfade retains old playback until new track starts, releases it and restores it on failure",async()=>{
 const {createTavernAmbientAudio}=await import("../src/features/tavern/tavernAmbientAudio.ts");
 const tracks=[];let errors=0;
 const audio=createTavernAmbientAudio(()=>{let resolve,reject;const listeners=new Map();const a={volume:0,muted:false,src:"",duration:30,currentTime:0,loads:0,addEventListener(k,f){listeners.set(k,f);},removeEventListener(k){listeners.delete(k);},pause(){},removeAttribute(){this.src="";},load(){this.loads++;},play(){return new Promise((ok,no)=>{resolve=ok;reject=no;});},start(){resolve();},fail(){reject(Error("blocked"));}};tracks.push(a);return a;},()=>errors++);
 audio.play("https://example.com/a");tracks[0].start();await Promise.resolve();
 audio.play("https://example.com/b",40);assert.equal(tracks[0].loads,0);assert.equal(tracks[1].volume,0);
 tracks[1].fail();await new Promise(r=>setTimeout(r,0));assert.equal(errors,1);assert.equal(tracks[0].loads,0);assert.equal(tracks[0].volume,.35);
 audio.play("https://example.com/c",40);tracks[2].start();await new Promise(r=>setTimeout(r,100));assert.equal(tracks[0].loads,1);assert.equal(tracks[2].volume,.35);
 audio.configure({volume:.5,muted:true});assert.equal(tracks[2].volume,.5);assert.equal(tracks[2].muted,true);
 audio.stop();assert.equal(tracks[2].loads,1);
});

test("optional stock consumes aggregated formula components exactly once per acceptance plan and stays private",async()=>{
 const {createTavern,createTavernItem,normalizeTavernLibrary,publicTavern}=await import("../src/features/tavern/tavernModel.ts");
 const {consumeOrderStock}=await import("../src/features/tavern/tavernStockModel.ts");
 const {makeMenu,priceOrder}=await import("../src/features/tavern/tavernTransport.ts");
 const p=createTavern("Inn","po","inn"),drink={...createTavernItem("Tea","drink","d"),stock:3,price:25},f={...createTavernItem("Menu","formula","f"),stock:2,price:100,formula:{starter:"Soup",main:"Stew",dessert:"Cake",beverage:"Tea"},formulaRefs:{beverage:"d"}};
 p.items=[drink,f];const menu=makeMenu("room","gm","session",p,1000),order=priceOrder(menu,{v:1,type:"order",room:"room",host:"gm",session:"session",id:"o",at:1000,lines:[{id:"f",quantity:2},{id:"d",quantity:1}]},"p","Guest",1000);
 assert.ok(order);assert.equal(menu.tavern.items[0].stock,undefined);const next=consumeOrderStock(p,order);assert.deepEqual(next.items.map(i=>i.stock),[0,0]);assert.equal(p.items[0].stock,3);assert.equal(publicTavern(next).items[1].available,false);assert.throws(()=>consumeOrderStock(next,order),/stockConflict/);
 assert.throws(()=>consumeOrderStock({...p,items:[{...drink,stock:2},f]},order),/stockConflict/);
 assert.deepEqual(normalizeTavernLibrary({version:1,establishments:[p]}).establishments[0],p);
 assert.throws(()=>normalizeTavernLibrary({version:1,establishments:[{...p,items:[{...drink,stock:-1}]}]}));
});
test("conditional events require current crowd, present NPC and campaign time including midnight",async()=>{
 const {createEvent,eventReady,normalizeEvents,publicEventsForRows}=await import("../src/features/tavern/tavernEventModel.ts");
 const {emptyLife,createPerson}=await import("../src/features/tavern/tavernLifeModel.ts");
 const entry={...emptyLife("inn"),crowd:"full",people:[createPerson("Pat","p")]};
 const e={...createEvent("Event","e"),text:"Public text",condition:{crowd:"full",hours:[18,6],personId:"p"}};
 assert.ok(eventReady(e,entry,23));assert.ok(eventReady(e,entry,5));assert.ok(!eventReady(e,entry,6));assert.ok(!eventReady(e,entry));assert.ok(!eventReady(e,{...entry,crowd:"quiet"},23));assert.ok(!eventReady(e,{...entry,people:[]},23));
 assert.deepEqual(normalizeEvents([e]),[e]);assert.throws(()=>normalizeEvents([{...e,condition:{hours:[6,6]}}]));assert.deepEqual(publicEventsForRows([{...e,shared:true,status:"active"}]),[{id:"e",title:"Event",text:"Public text"}]);
});
test("custom NPC dialogue exposes only enabled question and selected answer",async()=>{
 const {createPerson,emptyLife,normalizeLifeRegister}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {dialogueAnswer,dialogueOptions,dialogueStage,parseDialogueMessage}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const p={...createPerson("Pat","p"),secret:"PRIVATE",conversations:[{id:"a",question:"Ask A",answer:"Answer A",enabled:true},{id:"b",question:"PRIVATE QUESTION",answer:"PRIVATE ANSWER",enabled:false}]},entry={...emptyLife("inn"),people:[p]};
 const intro=dialogueAnswer(entry,p,{topic:"intro"});assert.deepEqual(intro.conversations,[{id:"a",title:"Ask A"}]);assert.ok(!JSON.stringify(intro).includes("PRIVATE"));assert.deepEqual(dialogueAnswer(entry,p,{topic:"conversation",choice:"b"}),{kind:"unavailable"});
 const q={topic:"conversation",choice:"a"},answer=dialogueAnswer(entry,p,q);assert.deepEqual(answer,{kind:"conversation",text:"Answer A"});assert.ok(!dialogueOptions(intro,dialogueStage(q,answer)).some(o=>o.question?.choice==="a"));
 const reply={v:1,type:"reply",room:"room",host:"gm",target:"p",request:"req",item:"npc",at:1000,question:q,answer};assert.deepEqual(parseDialogueMessage(reply,"room",1000),reply);
 assert.deepEqual(normalizeLifeRegister({version:1,establishments:[entry]}).establishments[0],entry);
});
test("commercial statistics separate currencies, refunds, outstanding payments and lodging",async()=>{
 const {commercialStats}=await import("../src/features/tavern/tavernCommercialStatsModel.ts");
 const {createTavern}=await import("../src/features/tavern/tavernModel.ts");
 const p=createTavern("Inn","po","inn"),order={tavernId:"inn",currency:"po",status:"paid",lines:[{id:"a",name:"Tea",quantity:2,price:50,category:"drink"},{id:"r",name:"Room",quantity:1,price:200,category:"room"}],tip:10};
 const stats=commercialStats(p,[order,{...order,status:"refunded"},{...order,status:"accepted",currency:"pa"},{...order,tavernId:"other"}],{version:1,bookings:[{tavernId:"inn",currency:"po",total:300,payment:"paid"},{tavernId:"inn",currency:"po",total:50,cancelled:false}]});
 assert.deepEqual(stats.currencies.find(r=>r.currency==="po"),{currency:"po",gross:520,refunds:110,outstanding:50,net:410,paidOrders:1,paidStays:1});assert.equal(stats.currencies.find(r=>r.currency==="pa").outstanding,110);assert.deepEqual(stats.sold,[{id:"a",name:"Tea",quantity:2}]);
});

 test("formula availability aggregates repeated linked ingredients before publication",async()=>{
 const {createTavern,createTavernItem,formulaAvailable,publicTavern}=await import("../src/features/tavern/tavernModel.ts");
 const place=createTavern("Inn","po","inn"),meal={...createTavernItem("Bread","meal","bread"),stock:1},formula={...createTavernItem("Menu","formula","menu"),formula:{starter:"Bread",main:"Bread",dessert:"Cake",beverage:"Tea"},formulaRefs:{starter:"bread",main:"bread"}};
 place.items=[meal,formula];assert.equal(formulaAvailable(formula,place.items),false);assert.equal(publicTavern(place).items[1].available,false);assert.equal(publicTavern(place).items[0].stock,undefined);
 assert.equal(formulaAvailable(formula,[{...meal,stock:2},formula]),true);assert.equal(formulaAvailable(formula,[{...meal,stock:undefined},formula]),true);
 });

 test("tavern fragment receiver isolates rooms and limits incomplete transfers per sender",async()=>{
 const {fragmentMessage,createFrameReceiver}=await import("../src/features/tavern/tavernFrames.ts");
 const make=(room,host,transfer)=>fragmentMessage({v:1,type:"menu",room,host,payload:"x".repeat(20000)},{room,host},transfer);
 const rx=createFrameReceiver(),now=1000;
 const a=make("room","intruder","a"),b=make("room","intruder","b"),c=make("room","intruder","c"),good=make("room","gm","good");
 rx.receive(a[0],"room","intruder",undefined,now);rx.receive(b[0],"room","intruder",undefined,now);
 for(const f of c)assert.equal(rx.receive(f,"room","intruder",undefined,now),undefined);
 let result;for(const f of good)result=rx.receive(f,"room","gm",undefined,now);assert.equal(result.host,"gm");
 const isolated=createFrameReceiver(),one=make("room","gm","same"),two=make("other","gm","same");
 isolated.receive(one[0],"room","gm",undefined,now);
 for(const f of two.slice(1))assert.equal(isolated.receive(f,"other","gm",undefined,now),undefined);
 result=undefined;for(const f of one.slice(1))result=isolated.receive(f,"room","gm",undefined,now);assert.equal(result.room,"room");
 });

 test("global tavern restore checks effective calendar and rejects incompatible active lodging inventory",async()=>{
 const {readFileSync}=await import("node:fs");
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {assertCatalogBookings,createBooking,emptyBookingRegister}=await import("../src/features/tavern/tavernBookingModel.ts");
 const source=readFileSync("src/core/backup/backupService.ts","utf8");
 assert.ok(source.includes("effective(calendarStorageKey(ctx.roomId))"));assert.ok(source.includes("assertCatalogBookings(lib,stays,clock)"));
 const inn=createTavern("Inn","po","inn"),room={...createTavernItem("Room","room","r"),roomCapacity:3};inn.items=[room];
 const clock={signature:"calendar",day:100},booking=createBooking(emptyBookingRegister(),inn,room,{guest:"A",start:100,nights:2,units:2},clock,"b","Today","Tomorrow");
 const reg={version:1,bookings:[booking]},reduced={version:1,establishments:[{...inn,items:[{...room,roomCapacity:1}]}]};
 assert.throws(()=>assertCatalogBookings(reduced,reg,clock),/bookingCatalogConflict/);
 assert.throws(()=>assertCatalogBookings(reduced,reg,null),/bookingCatalogConflict/);
 assert.doesNotThrow(()=>assertCatalogBookings(reduced,reg,{...clock,day:102}));
 assert.doesNotThrow(()=>assertCatalogBookings({version:1,establishments:[inn]},reg,clock));
 });

test("tavern FR and EN dictionaries cover static UI keys and share interpolation parameters",async()=>{
 const {readFileSync,readdirSync}=await import("node:fs");
 const fr=JSON.parse(readFileSync("src/i18n/locales/fr.json","utf8")),en=JSON.parse(readFileSync("src/i18n/locales/en.json","utf8"));
 const keys=d=>Object.keys(d).filter(k=>k.startsWith("tavern.")).sort();
 assert.ok(keys(fr).length>0);
 assert.deepEqual(keys(en),keys(fr));
 const params=s=>[...s.matchAll(/\{(.*?)\}/g)].map(m=>m[1].trim()).sort();
 for(const key of keys(fr)){
  assert.ok(typeof fr[key]==="string"&&fr[key].trim(),key+" FR");
  assert.ok(typeof en[key]==="string"&&en[key].trim(),key+" EN");
  assert.deepEqual(params(en[key]),params(fr[key]),key);
 }
 const dir="src/features/tavern";
 for(const file of readdirSync(dir).filter(f=>f.endsWith(".tsx"))){
  const source=readFileSync(dir+"/"+file,"utf8");
  for(const match of source.matchAll(/\btr\("([^"]+)"\)|\bt\("tavern\.([^"]+)"/g)){
   const key="tavern."+(match[1]??match[2]);
   assert.ok(Object.hasOwn(fr,key),file+": "+key);
  }
  for(const match of source.matchAll(/\btr\("([^"]+)"\s*\+|\bt\("tavern\.([^"]+)"\s*\+/g)){
   const prefix="tavern."+(match[1]??match[2]);
   assert.ok(keys(fr).some(key=>key.startsWith(prefix)),file+": "+prefix);
  }
 }
 const {eras,kinds,standings,categories,formulaCourses}=await import("../src/features/tavern/tavernModel.ts");
 const {tavernThemes}=await import("../src/features/tavern/tavernMediaModel.ts");
 for(const [prefix,values] of [["era.",eras],["kind.",kinds],["standing.",standings],["category.",categories],["course.",formulaCourses],["theme.",tavernThemes]]){
  for(const value of values)assert.ok(Object.hasOwn(fr,"tavern."+prefix+value),prefix+value);
 }
});

test("tavern palette text contrasts against flat background and panel colors",async()=>{
 const {readFileSync}=await import("node:fs");
 const css=readFileSync("src/features/tavern/tavernImmersion.css","utf8");
 const luminance=hex=>{const [r,g,b]=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
 const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
 let palettes=0;
 for(const rule of css.matchAll(/\[data-tavern-theme(?:=(?:"([^"]+)"|([a-z]+)))?\]\{([^}]+)\}/g)){
  const colors=Object.fromEntries([...rule[3].matchAll(/--inn-([a-z]+):(#[0-9a-f]{6})(?=;|$)/gi)].map(m=>[m[1],m[2]]));
  if(!colors.bg||!colors.panel)continue;
  palettes++;
  for(const text of ["title","copy","accent"])for(const bg of ["bg","panel"]){
   assert.ok(colors[text]&&contrast(colors[text],colors[bg])>=4.5,(rule[1]??rule[2]??"default")+" "+text+"/"+bg);
  }
 }
 const {tavernThemes}=await import("../src/features/tavern/tavernMediaModel.ts");
 assert.equal(palettes,tavernThemes.length);
});

test("public tavern projection excludes future private fields including nested records",async()=>{
 const {createTavern,createTavernItem,publicTavern}=await import("../src/features/tavern/tavernModel.ts");
 const place={...createTavern("Inn","po","inn"),privateNote:"SECRET",appearance:{theme:"rustic",imageUrl:"",duration:8,privateNote:"SECRET"}};
 place.items=[{...createTavernItem("Menu","formula","f"),formula:{starter:"Soup",main:"Stew",dessert:"Cake",beverage:"Tea",privateNote:"SECRET"},stock:3,privateNote:"SECRET"}];
 const result=publicTavern(place);
 assert.ok(!JSON.stringify(result).includes("SECRET"));
 assert.equal(result.items[0].stock,undefined);
 assert.equal(result.items[0].formula.main,"Stew");
 assert.equal(result.appearance.theme,"rustic");
 assert.deepEqual(publicTavern(result),result);
 const {readFileSync}=await import("node:fs");
 const dialogue=readFileSync("src/features/tavern/tavernDialogueLive.ts","utf8");
 assert.ok(dialogue.includes('url.searchParams.set("v",APP_VERSION)'));
});

test("external room metadata diagnostics rank keys by bytes without exposing values",async()=>{
 const {externalRoomEntries,roomUsage,jsonBytes,SUITE_PREFIX}=await import("../src/core/storage/roomBudget.ts");
 const metadata={["other/small"]:"x",["other/large"]:"é".repeat(100),[SUITE_PREFIX+"stat"]:{secret:"private"},["other/removed"]:undefined};
 const entries=externalRoomEntries(metadata);
 assert.deepEqual(entries,[{key:"other/large",bytes:jsonBytes({"other/large":metadata["other/large"]})-2},{key:"other/small",bytes:jsonBytes({"other/small":"x"})-2}]);
 assert.equal(entries.reduce((n,e)=>n+e.bytes,0),roomUsage(metadata).groups.other);
 assert.ok(entries.every(e=>Object.keys(e).length===2));
});

test("external metadata cleanup requires explicit keys and same-room non-overwriting restore",async()=>{
 const {externalBackup,externalDeletePatch,externalRestorePatch}=await import("../src/core/storage/externalRoomCleanup.ts");
 const current={"old/data":{a:1},"active/data":2,"fr.quentin.tactical-gm-suite/stat":3};
 const backup=externalBackup("room",current,["old/data"]);
 assert.deepEqual(externalDeletePatch(current,backup),{"old/data":undefined});
 assert.throws(()=>externalDeletePatch({...current,"old/data":2},backup),/externalChanged/);
 assert.throws(()=>externalBackup("room",current,["fr.quentin.tactical-gm-suite/stat"]),/externalInvalid/);
 assert.throws(()=>externalRestorePatch(backup,"other",{}),/externalInvalid/);
 assert.throws(()=>externalRestorePatch(backup,"room",current),/externalChanged/);
 assert.deepEqual(externalRestorePatch(backup,"room",{"active/data":2}),{"old/data":{a:1}});
 assert.throws(()=>externalRestorePatch(backup,"room",{"large":"x".repeat(16000)}),/roomQuota/);
});

test("budget lodging and private quest references survive normalization",async()=>{
 const {menuData}=await import("../src/features/tavern/generators/menu.ts");
 const {createPerson,createRumor,emptyLife,normalizeLifeRegister,publicRumorsFor}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {createQuest}=await import("../src/features/tavern/tavernNpcModel.ts");
 const {dialogueAnswer}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const rooms=menuData.fantasy.filter(r=>r.id.includes("tent-")||r.id.includes("stable-straw"));
 assert.deepEqual(rooms.map(r=>r.capacity),[1,2,4,8]);assert.ok(rooms.every(r=>r.standings.join(",")==="poor,modest"));
 const person={...createPerson("Pat","p"),quests:[{...createQuest("Quest","q"),objective:"Public",reference:"SECRET-ID",pages:"SECRET-PAGES",endLocation:"SECRET-END",secret:"SECRET-NOTE"}]};
 const entry={...emptyLife("inn"),people:[person],rumors:[{...createRumor("Rumor","r"),text:"Public",status:"heard",truth:"false",shared:true,personId:"p"}]};
 const clean=normalizeLifeRegister({version:1,establishments:[entry]});assert.deepEqual(clean.establishments[0],entry);
 assert.ok(!JSON.stringify(dialogueAnswer(entry,person,{topic:"quest",choice:"q"})).includes("SECRET"));
 assert.ok(!("truth" in publicRumorsFor(clean,"inn")[0]));
});

test("rule-specific item results and alcohol checks survive public projection",async()=>{
 const {generatedResult,combineFormulaResult}=await import("../src/features/tavern/generators/itemResults.ts");
 const {normalizeTavernLibrary,createTavern,createTavernItem,publicTavern}=await import("../src/features/tavern/tavernModel.ts");
 const {commercialSignature}=await import("../src/features/tavern/tavernTransport.ts");
 const place=createTavern("Inn","po","inn"),effect=generatedResult("fantasy-juniper-spirit","drink","fr");
 assert.match(effect.PF2E,/Vigueur DD 15/);assert.match(effect.DND5E,/Constitution DD 15/);
 assert.match(combineFormulaResult(generatedResult("formula","formula","fr"),effect).PF2E,/DD 15/);
 place.items=[{...createTavernItem("Drink","drink","d"),result:effect}];assert.deepEqual(publicTavern(normalizeTavernLibrary({version:1,establishments:[place]}).establishments[0]).items[0].result,effect);
 assert.notEqual(commercialSignature(place),commercialSignature({...place,items:[{...place.items[0],result:undefined}]}));
});

test("conversation grants combine categories without expanding staff permissions",async()=>{
 const {issueGrant,readGrants,grantOrder,conversationCatalog}=await import("../src/features/tavern/tavernOrderAuthorization.ts");
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {createPerson}=await import("../src/features/tavern/tavernLifeModel.ts");
 const {parseDialogueMessage}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const t=createTavern("Inn","po","inn");t.items=["meal","drink","room","service"].map(c=>({...createTavernItem(c,c,c),price:10}));
 const p={...createPerson("Pat","p"),role:"staff",staffJob:"tavernkeeper"},now=10000;
 const a=issueGrant(store,"room","gm","player","npc",t,p,"meals",now,"a",true),b=issueGrant(store,"room","gm","player","npc",t,p,"drinks",now+1,"b",true);
 assert.equal(a.session,b.session);assert.deepEqual(a.tavern.items.map(i=>i.id),["meal","drink"]);
 const g=readGrants(store,"room",now)[0],r={v:1,type:"order",room:"room",host:"gm",session:a.session,id:"order",at:now,lines:[{id:"meal",quantity:2},{id:"drink",quantity:1}]};
 assert.equal(grantOrder(g,r,"player","Alice",t,p,now).total,30);
 assert.equal(grantOrder(g,{...r,lines:[{id:"room",quantity:1}]},"player","Alice",t,p,now),undefined);
 assert.equal(grantOrder(g,r,"other","Other",t,p,now),undefined);
 assert.deepEqual(conversationCatalog(t,{...p,staffJob:"sommelier"}).items.map(i=>i.id),["drink"]);
 const reply={v:1,type:"reply",room:"room",request:"req",item:"npc",at:now,question:{topic:"drinks"},host:"gm",target:"player",answer:{kind:"menu",menu:a,conversation:true}};
 assert.deepEqual(parseDialogueMessage(reply,"room",now).answer.menu.tavern.items.map(i=>i.id),["meal","drink"]);
});

test("NPC dialogue phrases vary without immediately repeating and keep authored information separate",async()=>{
 const {dialoguePhrase,inferDialogueVoice}=await import("../src/features/tavern/tavernDialogueSpeech.ts");
 for(const lang of ["fr","en"])for(const topic of ["intro","rumors","noRumors","quests","noQuests","drinks","meals","menu","lodging","rumor","quest","music","tip","root","unknown"]){
  const first=dialoguePhrase(topic,lang,undefined,{name:"Borin",profession:"Innkeeper",voice:"warm"},()=>0),second=dialoguePhrase(topic,lang,first.index,{name:"Borin",profession:"Innkeeper",voice:"warm"},()=>0);
  assert.notEqual(first.text,second.text);assert.ok(!first.text.includes("{name}")&&!first.text.includes("{job}"));
  if(topic==="intro")assert.ok(first.text.includes("Borin"));
 }
 assert.equal(inferDialogueVoice("Méfiant","calme"),"reserved");assert.equal(inferDialogueVoice("Amical","joyeux"),"warm");
});

test("checkout includes multi-night lodging, freezes effects and commits reservations without double-counting",async()=>{
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu,priceOrder,orderPayable,transitionOrder,normalizeOrders,checkoutReceipt,parseTavernMessage}=await import("../src/features/tavern/tavernTransport.ts");
 const {emptyBookingRegister}=await import("../src/features/tavern/tavernBookingModel.ts");
 const {planCheckoutBookings,settleCheckoutBookings}=await import("../src/features/tavern/tavernCheckoutModel.ts");
 const {commercialStats}=await import("../src/features/tavern/tavernCommercialStatsModel.ts");
 const place=createTavern("Inn","po","inn"),effect={PF2E:"Vigueur DD 12",DND5E:"Constitution DC 12",GENERIC:"Check"};
 place.items=[{...createTavernItem("Double","room","r"),roomCapacity:2,roomCount:2,roomBilling:"room",price:200},{...createTavernItem("Mead","drink","d"),price:50,result:effect}];
 const menu=makeMenu("room","gm","session",place,1000),request={v:1,type:"order",checkout:true,room:"room",host:"gm",session:"session",id:"order",at:1000,lines:[{id:"r",quantity:3,nights:3},{id:"d",quantity:2}]};
 const order=priceOrder(menu,request,"player","Alice",1000);assert.equal(orderPayable(order),1300);assert.equal(order.total,1300);assert.equal(order.lines[0].quantity,2);
 assert.equal(priceOrder(menu,{...request,lines:[{id:"d",quantity:1,nights:2}]},"player","Alice",1000),undefined);
 assert.equal(priceOrder(menu,{...request,lines:[{id:"r",quantity:1}]},"player","Alice",1000),undefined);
 const clock={signature:"calendar",day:100},reg=emptyBookingRegister();
 assert.throws(()=>planCheckoutBookings(reg,place,order,null,String,()=>"b"),/bookingConflict/);
 const planned=planCheckoutBookings(reg,place,order,clock,String,()=>"b");assert.equal(reg.bookings.length,0);assert.equal(planned.register.bookings[0].total,1200);assert.equal(planned.register.bookings[0].end,103);
 assert.throws(()=>planCheckoutBookings(planned.register,place,order,clock,String,()=>"b2"),/bookingConflict/);
 const paid=transitionOrder(planned.order,"paid",1001),settled=settleCheckoutBookings(planned.register,paid,"paid");
 assert.equal(settled.bookings[0].payment,"paid");assert.equal(normalizeOrders([paid])[0].total,1300);
 assert.equal(commercialStats(place,[paid],settled).currencies[0].gross,1300);
 const receipt=checkoutReceipt(paid),wire=parseTavernMessage({v:1,type:"result",room:"room",host:"gm",session:"session",id:"order",target:"player",status:"paid",receipt},"room",1001);
 assert.deepEqual(wire.receipt.lines[1].result,effect);assert.equal(wire.receipt.lines[0].arrivalLabel,"100");
 const refunded=settleCheckoutBookings(settled,paid,"refunded");assert.equal(refunded.bookings[0].payment,"refunded");assert.equal(refunded.bookings[0].cancelled,true);
});

test("conversation cart availability uses shared formula stock and the whole stay interval",async()=>{
 const {cartAvailability,cartFits}=await import("../src/features/tavern/tavernCartAvailability.ts");
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {createBooking,emptyBookingRegister}=await import("../src/features/tavern/tavernBookingModel.ts");
 const place=createTavern("Inn","po","inn"),meal={...createTavernItem("Bread","meal","bread"),stock:5},formula={...createTavernItem("Menu","formula","menu"),formula:{starter:"Bread",main:"Bread",dessert:"Cake",beverage:"Tea"},formulaRefs:{starter:"bread",main:"bread"}},room={...createTavernItem("Double","room","r"),roomCapacity:2,roomCount:2,roomBilling:"room"};
 place.items=[meal,formula,room];const allowed=new Set(["bread","menu","r"]),reg=emptyBookingRegister(),clock={signature:"calendar",day:100};
 const result=cartAvailability(place,allowed,[{id:"bread",quantity:2},{id:"menu",quantity:2}],"menu",reg,clock);
 assert.deepEqual(result,{maximum:1,valid:false,othersValid:true,calendarMissing:false});
 assert.equal(cartFits(place,allowed,[{id:"bread",quantity:2},{id:"menu",quantity:1}],reg,clock),true);
 assert.equal(cartAvailability(place,allowed,[{id:"r",quantity:4,nights:3}],"r",reg,null).calendarMissing,true);
 const booking=createBooking(reg,place,room,{guest:"A",start:101,nights:2,units:2},clock,"b","101","103");
 const occupied={version:1,bookings:[booking]};
 assert.equal(cartAvailability(place,allowed,[{id:"r",quantity:4,nights:1}],"r",occupied,clock).maximum,4);
 assert.deepEqual(cartAvailability(place,allowed,[{id:"r",quantity:3,nights:3}],"r",occupied,clock),{maximum:2,valid:false,othersValid:true,calendarMissing:false});
 assert.equal(cartAvailability(place,new Set(["bread"]),[{id:"r",quantity:1,nights:1}],"r",occupied,clock).maximum,0);
});
test("availability dialogue protocol validates quantities and matches the exact cart request",async()=>{
 const {parseDialogueMessage,matchesDialogueReply}=await import("../src/features/tavern/tavernDialogueModel.ts");
 const q={topic:"availability",choice:"r",session:"s",lines:[{id:"r",quantity:3,nights:2}]};
 const ask={v:1,type:"ask",room:"room",request:"req",item:"npc",at:1000,question:q};
 assert.deepEqual(parseDialogueMessage(ask,"room",1000),ask);
 assert.equal(parseDialogueMessage({...ask,question:{...q,lines:[{id:"r",quantity:3,nights:366}]}},"room",1000),undefined);
 const reply={...ask,type:"reply",host:"gm",target:"p",answer:{kind:"availability",availability:{maximum:2,valid:false,othersValid:true,calendarMissing:false}}};
 assert.deepEqual(parseDialogueMessage(reply,"room",1000),reply);
 assert.equal(matchesDialogueReply(ask,reply,"gm","p"),true);
 assert.equal(matchesDialogueReply({...ask,question:{...q,lines:[{id:"r",quantity:3,nights:1}]}},reply,"gm","p"),false);
});

test("cancelling one integrated stay frees capacity without altering the other stay or payment",async()=>{
 const {createTavern,createTavernItem}=await import("../src/features/tavern/tavernModel.ts");
 const {makeMenu,priceOrder,transitionOrder}=await import("../src/features/tavern/tavernTransport.ts");
 const {emptyBookingRegister,cancelBookingStay,availableUnits}=await import("../src/features/tavern/tavernBookingModel.ts");
 const {planCheckoutBookings,settleCheckoutBookings}=await import("../src/features/tavern/tavernCheckoutModel.ts");
 const p=createTavern("Inn","po","inn");p.items=["a","b"].map(id=>({...createTavernItem(id,"room",id),roomCapacity:2,roomCount:1,roomBilling:"room",price:10}));
 const clock={signature:"calendar",day:100},menu=makeMenu("room","gm","session",p,1000),order=priceOrder(menu,{v:1,type:"order",checkout:true,room:"room",host:"gm",session:"session",id:"order",at:1000,lines:[{id:"a",quantity:2,nights:3},{id:"b",quantity:2,nights:3}]},"player","Alice",1000);
 let seq=0;const plan=planCheckoutBookings(emptyBookingRegister(),p,order,clock,String,()=>"b"+(++seq));
 const paid=transitionOrder(plan.order,"paid",1001),reg=settleCheckoutBookings(plan.register,paid,"paid");
 const cancelled=cancelBookingStay(reg,"b1",clock);
 assert.equal(cancelled.bookings[0].cancelled,true);assert.equal(cancelled.bookings[0].payment,"paid");assert.equal(cancelled.bookings[1].cancelled,false);
 assert.equal(availableUnits(cancelled.bookings,p.id,p.items[0],clock.signature,100,103),1);
 assert.equal(availableUnits(cancelled.bookings,p.id,p.items[1],clock.signature,100,103),0);
 assert.throws(()=>cancelBookingStay(cancelled,"b1",clock),/bookingConflict/);
 const refunded=settleCheckoutBookings(cancelled,paid,"refunded");assert.ok(refunded.bookings.every(b=>b.cancelled&&b.payment==="refunded"));
 const unpaidCancelled=cancelBookingStay(plan.register,"b1",clock);
 assert.equal(settleCheckoutBookings(unpaidCancelled,plan.order,"cancelled").bookings[1].cancelled,true);
});

import {externalSceneAnchor,externalSceneBackup,externalSceneDeletePatch,externalSceneRestorePatch} from "../src/core/storage/externalSceneCleanup.ts";
test("external scene cleanup protects suite keys, detects changes and restores only absent keys",()=>{
 const a="soulbound/e/p:one",b="soulbound/e/p:two",other="com.tempest/state",own="fr.quentin.tactical-gm-suite/environment/weather";
 const meta={[a]:{x:1,y:2},[b]:[3],[other]:{v:1},[own]:{v:1}},anchor="a".repeat(64);
 const backup=externalSceneBackup("room",meta,[a,b],anchor);
 assert.deepEqual(externalSceneDeletePatch({...meta,[a]:{y:2,x:1}},backup,anchor),{[a]:undefined,[b]:undefined});
 assert.throws(()=>externalSceneBackup("room",meta,[own],anchor));
 assert.throws(()=>externalSceneDeletePatch({...meta,[a]:{x:2}},backup,anchor));
 assert.throws(()=>externalSceneDeletePatch(meta,backup,"b".repeat(64)));
 const remaining={[other]:meta[other],[own]:meta[own]};
 assert.equal(externalSceneAnchor(meta,[a,b]),externalSceneAnchor(remaining,[a,b]));
 assert.deepEqual(externalSceneRestorePatch(remaining,backup,"room",anchor),{[a]:meta[a],[b]:meta[b]});
 assert.deepEqual(externalSceneRestorePatch({...remaining,[a]:meta[a]},backup,"room",anchor),{[b]:meta[b]});
 assert.throws(()=>externalSceneRestorePatch({...remaining,[a]:{x:9}},backup,"room",anchor));
 assert.throws(()=>externalSceneRestorePatch(remaining,backup,"other",anchor));
 assert.throws(()=>externalSceneRestorePatch(remaining,backup,"room","b".repeat(64)));
});

test("shared event snapshot handles subscriptions added during dispatch",()=>{
 let emit;const sub=createSharedSubscription(fn=>{emit=fn;return()=>{};});
 const seen=[];let added=false,offNew;
 const off=sub(v=>{seen.push("a"+v);if(!added){added=true;offNew=sub(n=>seen.push("b"+n));}});
 emit(1);emit(2);offNew();emit(3);off();
 assert.deepEqual(seen,["a1","a2","b2","a3"]);
});
test("route checks and module count match normalized module states",async()=>{
 const {normalizeModuleStates,canOpenAppRoute,countEnabledModules}=await import("../src/core/modules/moduleState.ts");
 const {moduleRegistry}=await import("../src/core/modules/moduleRegistry.ts");
 for(const states of [{},{environment:false},{vision:false},{initiative:false,calendar:false},{core:false},{environment:true,vision:false}]){
  const normalized=normalizeModuleStates(states);
  assert.equal(countEnabledModules(states),Object.values(normalized).filter(Boolean).length);
  for(const module of moduleRegistry)assert.equal(canOpenAppRoute(module.route,states),normalized[module.id]);
 }
});
test("build size report measures actual emitted files and excludes other assets",async()=>{
 const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=await import("node:fs");
 const {tmpdir}=await import("node:os"),{join}=await import("node:path"),{gzipSync}=await import("node:zlib");
 const {auditBuildSize}=await import("../scripts/audit-build-size.mjs");
 const root=mkdtempSync(join(tmpdir(),"tgm-size-"));
 try{mkdirSync(join(root,"assets"));const js="x".repeat(500001),css="a{color:red}";
 writeFileSync(join(root,"assets","a.js"),js);writeFileSync(join(root,"assets","a.css"),css);writeFileSync(join(root,"asset.png"),"ignored");
 mkdirSync(join(root,".vite"));
 writeFileSync(join(root,".vite","manifest.json"),JSON.stringify({"index.html":{file:"assets/a.js",isEntry:true,css:["assets/a.css"]}}));
 const report=auditBuildSize(root);
 assert.equal(report.javascript.bytes,Buffer.byteLength(js));assert.equal(report.javascript.gzipBytes,gzipSync(js).length);assert.equal(report.css.count,1);assert.equal(report.largeChunks.length,1);assert.equal(report.files.length,2);
 }finally{rmSync(root,{recursive:true,force:true});}
});
