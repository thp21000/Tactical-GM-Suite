import test from "node:test";
import assert from "node:assert/strict";
import {createPreferencesReader} from "../src/core/storage/preferences.ts";
import {MODULE_IDS} from "../src/core/constants/ids.ts";

test("preferences cache follows the serialized storage value and isolates callers",()=>{
 let raw=JSON.stringify({language:"en",gameSystem:"DND5E",moduleSchemaVersion:3,moduleStates:{[MODULE_IDS.VISION]:false}});
 let reads=0;
 const read=createPreferencesReader(()=>{reads++;return raw;});
 const first=read();
 assert.equal(first.language,"en");
 assert.equal(first.moduleStates[MODULE_IDS.VISION],false);
 first.language="fr";first.moduleStates[MODULE_IDS.VISION]=true;
 const second=read();
 assert.equal(second.language,"en");assert.equal(second.moduleStates[MODULE_IDS.VISION],false);
 assert.notEqual(first,second);assert.notEqual(first.moduleStates,second.moduleStates);
 raw=JSON.stringify({language:"fr",moduleSchemaVersion:3,moduleStates:{[MODULE_IDS.ENVIRONMENT]:false}});
 assert.equal(read().moduleStates[MODULE_IDS.VISION],false);
 raw=null;assert.equal(read().moduleStates[MODULE_IDS.VISION],true);
 assert.equal(reads,4);
});
test("preferences reader handles storage failure, malformed data and legacy migration",()=>{
 let raw="null",blocked=false;
 const read=createPreferencesReader(()=>{if(blocked)throw Error("denied");return raw;});
 for(const value of ["null","[]","invalid","123"]){raw=value;assert.equal(read().language,"fr");}
 raw=JSON.stringify({language:"en",moduleStates:{[MODULE_IDS.CALENDAR]:false,[MODULE_IDS.LOOT_TABLE]:false}});
 assert.equal(read().language,"en");assert.equal(read().moduleStates[MODULE_IDS.CALENDAR],true);assert.equal(read().moduleStates[MODULE_IDS.LOOT_TABLE],true);
 blocked=true;assert.equal(read().language,"fr");
 blocked=false;assert.equal(read().language,"en");
});
