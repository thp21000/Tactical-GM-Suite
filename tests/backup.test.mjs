import {test} from "node:test";
import assert from "node:assert/strict";
import {parseBackup,assertBackupTarget,BACKUP_FORMAT,localAllowed,roomKeys,tokenKeys} from "../src/core/backup/backupFormat.ts";
const make=(scope="stats")=>({format:BACKUP_FORMAT,version:1,scope,createdAt:"2026-12-06",roomId:"room-a",gameSystem:"PF2E",sceneAnchors:["token-a"],room:{[roomKeys[scope][0]]:{}},scene:{},tokens:[{id:"token-a",metadata:{[tokenKeys[scope][0]]:null}}],local:{}});
test("backup accepts exact version/scope and original room/scene",()=>{
 const file=parseBackup(make(),"stats");assertBackupTarget(file,"room-a","PF2E",["token-a","token-b"]);
 assert.throws(()=>assertBackupTarget(file,"room-b","PF2E",["token-a"]),/roomMismatch/);
 assert.throws(()=>assertBackupTarget(file,"room-a","DND5E",["token-a"]),/systemMismatch/);
 assert.throws(()=>assertBackupTarget(file,"room-a","PF2E",[]),/sceneMismatch/);
 assert.throws(()=>parseBackup(make(),"range"),/format/);
});
test("backup rejects arbitrary keys and duplicate/missing tokens",()=>{
 let x=make();x.room["another.extension"]=1;assert.throws(()=>parseBackup(x,"stats"),/keys/);
 x=make();x.local["owlbear-loot-tables-pf2e"]=[];assert.throws(()=>parseBackup(x,"stats"),/keys/);
 x=make();x.tokens.push(x.tokens[0]);assert.throws(()=>parseBackup(x,"stats"),/token/);
 x=make();x.tokens[0].id="unknown";assert.throws(()=>parseBackup(x,"stats"),/token/);
});
test("global includes both loot systems and only the active room calendar",()=>{
 assert.ok(localAllowed("all","room-a","tgm-calendar.project.room-a"));
 assert.ok(localAllowed("all","room-a","tgm-loot-tables-pf2e"));
 assert.ok(localAllowed("all","room-a","tgm-loot-tables-dnd5e"));
 assert.ok(!localAllowed("all","room-a","tgm-calendar.project.room-b"));
 assert.ok(!localAllowed("all","room-a","owlbear-loot-tables-pf2e"));
 assertBackupTarget(parseBackup(make("all"),"all"),"room-a","DND5E",["token-a"]);
});

test("local Stats presets are room scoped in backups",async()=>{
 const {localAllowed}=await import("../src/core/backup/backupFormat.ts");
 const key="fr.quentin.tactical-gm-suite/stats-presets/room-a";
 assert.ok(localAllowed("stats","room-a",key));assert.ok(localAllowed("all","room-a",key));assert.ok(!localAllowed("range","room-a",key));assert.ok(!localAllowed("all","room-b",key));
});

test("private note documents and references are allowed only in Stats and global backups",async()=>{
 const {localAllowed,tokenKeys}=await import("../src/core/backup/backupFormat.ts");
 const key="fr.quentin.tactical-gm-suite/stats-private-notes/a",ref="fr.quentin.tactical-gm-suite/stats-private-note";
 assert.ok(localAllowed("stats","a",key));assert.ok(localAllowed("all","a",key));assert.ok(!localAllowed("all","b",key));assert.ok(!localAllowed("initiative","a",key));
 assert.ok(tokenKeys.stats.includes(ref));assert.ok(tokenKeys.all.includes(ref));assert.ok(!tokenKeys.range.includes(ref));
});

test("reach catalogs in backups are restricted to the current room and Range or all",async()=>{
 const {localAllowed}=await import("../src/core/backup/backupFormat.ts");
 const key="fr.quentin.tactical-gm-suite/reach-library/a";
 assert.ok(localAllowed("range","a",key));assert.ok(localAllowed("all","a",key));
 assert.ok(!localAllowed("stats","a",key));assert.ok(!localAllowed("initiative","a",key));assert.ok(!localAllowed("all","b",key));
});

test("scene initiative backup is accepted only in Initiative and global scopes",async()=>{
 const {sceneInitiativeKey}=await import("../src/core/backup/backupFormat.ts");
 for(const scope of ["initiative","all"]){const x=make(scope);x.scene[sceneInitiativeKey]={};assert.equal(parseBackup(x,scope).scene[sceneInitiativeKey],x.scene[sceneInitiativeKey]);assert.throws(()=>assertBackupTarget(x,"room-a","PF2E",["different"]),/sceneMismatch/);}
 const x=make("stats");x.scene[sceneInitiativeKey]={};assert.throws(()=>parseBackup(x,"stats"),/keys/);
});

test("global backups include tavern NPC marker, other scopes and temporary grants exclude it",()=>{
 const marker="fr.quentin.tactical-gm-suite/tavern-npc";
 const data=make("all");data.tokens[0].metadata[marker]="inn/person";
 assert.equal(parseBackup(data,"all").tokens[0].metadata[marker],"inn/person");
 for(const scope of ["stats","range","initiative"])assert.ok(!tokenKeys[scope].includes(marker));
 assert.ok(!localAllowed("all","room-a","fr.quentin.tactical-gm-suite/tavern-order-grants/room-a"));
});

test("environment backup keys are global only, room-scoped and exclude live events",()=>{
 const prefix="fr.quentin.tactical-gm-suite/",lib=prefix+"environment-library/room-a",key=prefix+"environment/rulesAmbient",profile=prefix+"environment/vision/PF2E";
 assert.ok(localAllowed("all","room-a",lib));assert.ok(!localAllowed("all","room-b",lib));assert.ok(!localAllowed("stats","room-a",lib));
 const data=make("all");data.scene[key]="dim";data.tokens[0].metadata[profile]={};assert.equal(parseBackup(data,"all").scene[key],"dim");
 const schedule=prefix+"environment/eventSchedule";data.scene[schedule]={v:1,owner:"gm",entries:[]};assert.deepEqual(parseBackup(data,"all").scene[schedule],data.scene[schedule]);
 data.scene[prefix+"environment/event"]={};assert.throws(()=>parseBackup(data,"all"),/keys/);
 delete data.scene[prefix+"environment/event"];data.scene[prefix+"environment/contextActive"]={};assert.throws(()=>parseBackup(data,"all"),/keys/);
 assert.ok(!tokenKeys.stats.includes(profile));
});
