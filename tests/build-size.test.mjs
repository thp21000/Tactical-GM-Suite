import test from "node:test";
import assert from "node:assert/strict";
import {auditEntryGraph} from "../scripts/audit-build-size.mjs";

const manifest={
 "index.html":{file:"main.js",isEntry:true,imports:["shared","bridge"],dynamicImports:["settings"],css:["main.css"]},
 "background.html":{file:"background.js",isEntry:true,imports:["shared"]},
 shared:{file:"shared.js",css:["shared.css"],imports:["bridge"]},
 bridge:{file:"bridge.js",imports:["shared"],css:["shared.css"]},
 settings:{file:"settings.js",isDynamicEntry:true,imports:["shared"],css:["settings.css"],dynamicImports:["detail"]},
 detail:{file:"detail.js",isDynamicEntry:true}
};
const files=["main.js","background.js","shared.js","bridge.js","settings.js","detail.js","main.css","shared.css","settings.css"].map(file=>({file,bytes:10,gzipBytes:5}));

test("static closure deduplicates cycles and excludes deferred chunks",()=>{
 const report=auditEntryGraph(manifest,files);
 const main=report.entries["index.html"];
 assert.deepEqual(main.files,["bridge.js","main.css","main.js","shared.css","shared.js"]);
 assert.deepEqual(main.javascript,{count:3,bytes:30,gzipBytes:15});
 assert.deepEqual(main.css,{count:2,bytes:20,gzipBytes:10});
 assert.deepEqual(main.dynamicImports,["settings"]);
 assert.deepEqual(report.sharedInitialFiles,["bridge.js","shared.css","shared.js"]);
 assert.deepEqual(report.dynamicEntries.settings.dynamicImports,["detail"]);
 assert.ok(!report.dynamicEntries.settings.files.includes("detail.js"));
 assert.ok(!report.entries["background.html"].files.includes("settings.js"));
});
test("rejects incomplete graphs instead of reporting misleading totals",()=>{
 assert.throws(()=>auditEntryGraph({...manifest,shared:{...manifest.shared,imports:["missing"]}},files),/Missing Vite manifest entry/);
 assert.throws(()=>auditEntryGraph({...manifest,settings:{...manifest.settings,dynamicImports:["missing"]}},files),/Missing Vite dynamic import/);
 assert.throws(()=>auditEntryGraph(manifest,files.filter(f=>f.file!=="shared.css")),/Missing emitted JS\/CSS/);
 assert.throws(()=>auditEntryGraph({},files),/No JavaScript entry/);
});
