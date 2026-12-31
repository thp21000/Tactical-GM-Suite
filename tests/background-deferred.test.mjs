import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=path=>readFileSync(new URL("../src/"+path,import.meta.url),"utf8");
const staticImports=path=>ts.createSourceFile(path,source(path),ts.ScriptTarget.Latest,true).statements
 .filter(node=>ts.isImportDeclaration(node)||ts.isExportDeclaration(node))
 .map(node=>node.moduleSpecifier?.text).filter(Boolean);
test("calendar clock and event schedule load their full engines only on demand",()=>{
 const clock="features/calendar/calendarAutoClockBackground.ts";
 const schedule="features/environment/eventScheduleBackground.ts";
 assert.ok(!staticImports(clock).includes("./calendarTimeService"));
 assert.ok(!staticImports(schedule).includes("./eventScheduleService"));
 assert.match(source(clock),/await import\("\.\/calendarTimeService"\);\s*if\(!current\(run\)\)return false/);
 assert.match(source(schedule),/await import\("\.\/eventScheduleService"\);\s*if\(current\(\)\)await runEventSchedule/);
 assert.match(source(schedule),/if\(!parseEventSchedule\(meta\[EVENT_SCHEDULE_KEY\]\)\?\.entries\.length\)return/);
});
test("background marker cleanup no longer imports the interactive detection transport",()=>{
 const imports=staticImports("background.ts");
 assert.ok(imports.includes("./features/environment/detectionMapCleanup"));
 assert.ok(!imports.includes("./features/environment/detectionMapService"));
 const cleanup=staticImports("features/environment/detectionMapCleanup.ts");
 for(const forbidden of ["./detectionMapService","./detectionTransportService","./detectionStorage"])assert.ok(!cleanup.includes(forbidden));
 assert.match(source("features/environment/detectionMapService.ts"),/await import\("\.\/detectionTransportService"\);\s*if\(!current\(\)\)throw Error/);
 assert.match(source("features/environment/detectionMapCleanup.ts"),/OBR\.scene\.local\.deleteItems\(remove\)/);
 assert.ok(!source("features/environment/detectionMapCleanup.ts").includes("OBR.scene.items.deleteItems"));
});


test("vision registration is inside the existing TGM token menu, including multi-selection",()=>{
 const legacy=source("features/environment/visionRosterContextMenu.ts");
 const menu=source("features/token-tools/setupTokenToolsBackground.ts");
 const ui=source("features/token-tools/TokenToolsPopoverApp.tsx");
 assert.match(legacy,/contextMenu\.remove\("fr\.quentin\.tactical-gm-suite\/vision\/register"\)/);
 assert.doesNotMatch(legacy,/contextMenu\.create/);
 assert.match(menu,/max: vision \? 100 : 1/);
 assert.match(ui,/\{visionRow\}/);
 assert.match(ui,/if\(multiple\.length\)return/);
 assert.match(ui,/await import\("\.\.\/environment\/visionProfileService"\)/);
 assert.match(ui,/registerVisionTokens\(ids,system,current\)/);
 assert.match(ui,/metadata\[visionProfileKey\(system\)\]===undefined/);
 assert.match(ui,/scope\.current\.revision===revision/);
});
