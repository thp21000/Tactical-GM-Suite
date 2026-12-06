import {test} from "node:test";
import assert from "node:assert/strict";
import {encodeSnapshot,decodeSnapshot,hashText,makeIndex,isCalendarChunk,matchesIndex,ChunkAssembly,MAX_RAW_BYTES} from "../src/features/calendar/vendor/obr/publicTransport.ts";
test("compressed public snapshots preserve Unicode and fit broadcast budget",async()=>{
 const text=JSON.stringify({events:Array.from({length:200},(_,i)=>({name:"Événement "+i,description:"🌙 météo et aventure ".repeat(20)}))});
 const wire=await encodeSnapshot(text);assert.ok(wire.parts.length>=1);
 assert.equal(await decodeSnapshot(wire.parts,wire.encoding),text);
 for(const data of wire.parts)assert.ok(Buffer.byteLength(JSON.stringify({data,roomId:"a",revision:123,digest:"a".repeat(64),type:"calendar-public-chunk-v2",encoding:wire.encoding,part:0,total:wire.parts.length}))<16000);
 assert.equal((await hashText(text)).length,64);
 await assert.rejects(encodeSnapshot("x".repeat(MAX_RAW_BYTES+1)),/calendarTransportSize/);
});
test("index hides the date if the GM disables it; index is compact",()=>{
 const snapshot={formattedDate:"12 Neth 4710",playerView:{enabledTabs:{today:true},today:{showDate:false}}};
 const index=makeIndex(snapshot,100,"a".repeat(64),true);assert.equal(index.dateLabel,undefined);
 assert.ok(Buffer.byteLength(JSON.stringify(index))<256);
 snapshot.playerView.today.showDate=true;assert.equal(makeIndex(snapshot,100,index.digest,true).dateLabel,"12 Neth 4710");
});
test("chunk validation, revision, room and sender boundaries",()=>{
 const index={schemaVersion:2,revision:100,digest:"a".repeat(64),available:true};
 const part={type:"calendar-public-chunk-v2",roomId:"a",revision:100,digest:index.digest,encoding:"plain",part:0,total:2,data:"YQ=="};
 assert.ok(isCalendarChunk(part));assert.ok(matchesIndex(part,index,"a"));
 assert.ok(!matchesIndex({...part,revision:99},index,"a"));assert.ok(!matchesIndex(part,index,"b"));
 assert.ok(!isCalendarChunk({...part,total:17}));assert.ok(!isCalendarChunk({...part,data:"!"}));
 const assembly=new ChunkAssembly("gm",2,"plain");
 assert.equal(assembly.add("gm",part),null);assert.equal(assembly.add("other",{...part,part:1}),null);
 assert.deepEqual(assembly.add("gm",{...part,part:1,data:"Yg=="}),["YQ==","Yg=="]);
});

import {createPopupMessage,parsePopupMessage,normalizePopupPayload,rememberPopup,pruneSeen,POPUP_TTL,POPUP_SEEN_LIMIT,POPUP_MAX_BYTES} from "../src/features/calendar/vendor/obr/popupNotificationPolicy.ts";
const popup={type:"event",audience:"players",title:"Événement",body:"Texte public",date:"12 Neth",gmDescription:"secret",link:"javascript:alert(1)"};
test("popup transport validates room, time, size and strips private fields and unsafe links",()=>{
 const now=100000;
 const msg=createPopupMessage(popup,"room-a","id-1",now);
 assert.equal(msg.payload.gmDescription,undefined);assert.equal(msg.payload.link,undefined);
 assert.ok(parsePopupMessage(msg,"room-a",now));
 assert.equal(parsePopupMessage(msg,"room-b",now),undefined);
 assert.equal(parsePopupMessage(msg,"room-a",now+POPUP_TTL),undefined);
 assert.equal(parsePopupMessage({...msg,createdAt:now+6000},"room-a",now),undefined);
 assert.equal(parsePopupMessage({...msg,extra:"x".repeat(POPUP_MAX_BYTES)},"room-a",now),undefined);
 assert.equal(parsePopupMessage({...msg,payload:{...msg.payload,audience:"gm"}},"room-a",now),undefined);
 assert.throws(()=>createPopupMessage({...popup,body:"🌙".repeat(4000)},"room-a","id-2",now),/calendarPopupInvalidOrTooLarge/);
 assert.equal(normalizePopupPayload({...popup,link:"https://example.com/a"}).link,"https://example.com/a");
 assert.equal(normalizePopupPayload({...popup,link:"https://user:pass@example.com/"}).link,undefined);
});
test("popup seen IDs are time limited, bounded and reject duplicate and invalid IDs",()=>{
 const now=100000;
 const first=rememberPopup({},"id-1",now);assert.equal(first.accepted,true);
 assert.equal(rememberPopup(first.seen,"id-1",now+1).accepted,false);
 assert.equal(rememberPopup(first.seen,"id-1",now+POPUP_TTL).accepted,true);
 assert.equal(rememberPopup(first.seen,"bad/id",now).accepted,false);
 const many=Object.fromEntries(Array.from({length:300},(_,i)=>["id-"+i,now-i]));
 assert.equal(Object.keys(pruneSeen(many,now)).length,POPUP_SEEN_LIMIT);
 assert.deepEqual(pruneSeen(many,now+POPUP_TTL),{});
});

test("popup type must be a recognized primitive string",()=>{
 for(const type of [["event"],{toString:()=>"event"},null,1,"unknown"]){
  assert.equal(normalizePopupPayload({...popup,type}),undefined);
 }
 assert.equal(normalizePopupPayload({...popup,type:"event"}).type,"event");
});
