import test from "node:test";
import assert from "node:assert/strict";
import {sourceGroup,attributeBundle} from "../scripts/bundle-attribution.mjs";
test("attribution isolates scoped and nested packages, locale and calendar source",()=>{
 assert.equal(sourceGroup("/repo/node_modules/@owlbear-rodeo/sdk/dist/index.js","/repo"),"npm:@owlbear-rodeo/sdk");
 assert.equal(sourceGroup("C:\\repo\\node_modules\\a\\node_modules\\react\\index.js","C:\\repo"),"npm:react");
 assert.equal(sourceGroup("/repo/src/i18n/localeData.ts","/repo"),"app:i18n");
 assert.equal(sourceGroup("/repo/src/features/calendar/vendor/calendar/weather.ts","/repo"),"app:calendar-vendor");
 assert.equal(sourceGroup("/repo/src/features/environment/effects.ts","/repo"),"app:environment");
 assert.equal(sourceGroup("\0vite/preload-helper","/repo"),"virtual");
});
test("attribution aggregates rendered lengths without inventing missing metrics",()=>{
 const report=attributeBundle({
  "a.js":{type:"chunk",code:"é",modules:{"/repo/node_modules/react/a.js":{renderedLength:12},"/repo/src/main.tsx":{renderedLength:5}}},
  "b.js":{type:"chunk",code:"abc",modules:{"/repo/node_modules/react/b.js":{renderedLength:8},"/repo/node_modules/react/c.js":{}}},
  "a.css":{type:"asset",source:"body{}"}
 },"/repo");
 assert.deepEqual(report.groups[0],{group:"npm:react",modules:3,renderedLength:20,unmeasuredModules:1});
 assert.equal(report.chunks.length,2);
 assert.equal(report.chunks[0].emittedBytes,2);
 assert.equal(report.chunks[1].groups[0].renderedLength,8);
});
