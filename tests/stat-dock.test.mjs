import {SOUND_TOKEN_TYPES,DEFAULT_TOKEN_SOUND_POLICY,normalizeTokenSoundPolicy,mergeTokenSoundPolicy,tokenSoundPolicySignature} from "../src/features/stats/services/statTokenSoundSettings.ts";
import {shouldPlayTokenTrackerSound} from "../src/features/stats/services/statTrackerSoundPolicy.ts";
import {decodeTrackerSoundEvent,createTrackerSoundReceiver} from "../src/features/stats/services/statTrackerSoundBroadcast.ts";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {generateTrackerSounds} from "../scripts/generate-stat-sounds.mjs";
import {trackerSoundFilename} from "../src/features/stats/services/statTrackerSoundAssets.ts";
import {readdirSync,readFileSync,statSync} from "node:fs";
import {trackerSoundEnabled,trackerSoundValueChanged,shouldPlayTrackerSound} from "../src/features/stats/services/statTrackerSoundPolicy.ts";
import {conditionBadgeScale,conditionBadgePositions} from "../src/features/stats/services/statConditionBadgeLayout.ts";
import {makeNameOutline,nameBoxDimensions} from "../src/features/stats/services/statTokenNameOutline.ts";
import {THEME_NAME_FONTS} from "../src/features/stats/services/statTokenNameSettings.ts";
import {normalizeTokenNameSettings,tokenNameSettingsSignature} from "../src/features/stats/services/statTokenNameSettings.ts";
import {tokenNamePosition} from "../src/features/stats/services/statDockLayout.ts";
import {searchStatGroups,formatStatAssignment,statAssignmentLabel} from "../src/features/stats/services/statPanelSearch.ts";
import {preserveRecordOrder} from "../src/features/stats/services/statUiStability.ts";
import {moveTrackerInToken} from "../src/features/stats/services/statTrackerOrder.ts";
import {barRatio, normalizeTrackerNumbers, boundedCurrent, parseInlineMath, finiteOptional, BAR_ICON_SATURATION_STEP, barIconSaturation, barIconFilename, interpolateIconChannel} from "../src/features/stats/services/statTrackerNumbers.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {dockLayout,iconUnitCount,tokenScale,audienceOrigins,shortName,cellSize,valueGeometry,barGeometry,VALUE_ICON_RIGHT,VALUE_ICON_SLOT,BAR_ICON_RIGHT,BAR_ICON_SLOT,ICON_UNIT_GAP,ICON_UNIT_SIZE,PLATE_RIGHT_MARGIN,PLATE_OUTER_INSET,PLATE_INNER_INSET,PLATE_MIN_INNER_MARGIN,plateWidth,compactPlateTextWidth,COMPACT_REFERENCE_TEXT,COMPACT_EXCESS_WIDTH_FACTOR,VALUE_LINE_SEPARATOR,VALUE_LINE_FONT_SIZE,estimatedTextWidth,frameInset,ROW_GAP,AUDIENCE_GAP} from "../src/features/stats/services/statDockLayout.ts";
import {planDockChanges,dockItemId,describeDockError,dockTrackerSignature,dockGeometrySignature,DOCK_ITEM_ID_MAX_LENGTH} from "../src/features/stats/services/statDockReconcile.ts";
const item=(id,mode,extra={})=>({id,mode,visualType:mode==="value"?"counter":mode,name:id,value:2,...extra});
const payload=items=>({items});
test("bar ratio clamps invalid and extreme inputs",()=>{assert.equal(barRatio(18,27),2/3);assert.equal(barRatio(-2,10),0);assert.equal(barRatio(20,10),1);assert.equal(barRatio(1,0),0);assert.equal(barRatio(NaN,10),0);assert.equal(barRatio(2,Infinity),0);});
test("icons have one to six integral units",()=>{assert.equal(iconUnitCount(item("i","icon",{max:12})),6);assert.equal(iconUnitCount(item("i","icon",{max:NaN})),1);assert.equal(iconUnitCount(item("i","icon",{max:2.6})),3);});
test("layout groups small indicators, keeps bars and icons on separate rows and reports overflow",()=>{
 const items=[item("a","value"),item("b","toggle"),item("c","bar",{current:3,max:5}),item("d","icon",{max:6}),item("e","value"),item("f","value"),item("g","value")];
 const l=dockLayout(payload(items),1);
 assert.equal(l.cells[0].y,l.cells[1].y);assert.ok(l.cells[2].y>l.cells[1].y);assert.ok(l.cells[3].y>l.cells[2].y);
 assert.equal(l.cells.at(-1).overflowCount,1);assert.ok(l.cells.every(c=>c.x>=0&&c.x+c.width<=l.width+1e-8));
 const doubled=dockLayout(payload(items),2);assert.equal(doubled.width,2*l.width);assert.equal(doubled.height,2*l.height);
});
test("top and bottom preserve group order and scale",()=>{
 const bounds={min:{x:0,y:0},max:{x:100,y:100},center:{x:50,y:50},width:100,height:100};
 const groups=[{visibility:"public",layout:dockLayout(payload([item("a","value")]),1)},{visibility:"gm",layout:dockLayout(payload([item("b","value")]),1)}];
 const top=audienceOrigins(bounds,groups,"top",1),bottom=audienceOrigins(bounds,groups,"bottom",1);
 assert.ok(top.get("gm").y<top.get("public").y);assert.ok(bottom.get("gm").y>bottom.get("public").y);
 assert.equal(tokenScale(bounds,100),1);assert.equal(shortName("a😀bc",3),"a😀…");
});
test("reconciliation leaves unchanged items alone; distinguishes replacement and removal",()=>{
 const a={id:"a",element:"A"},old={id:"b1",element:"B"},next={id:"b2",element:"B"},removed={id:"c",element:"C"};
 assert.deepEqual(planDockChanges([a,old,removed],[a,next],x=>x.element),{add:[next],removed:["c"],replaced:["b1"]});
 assert.deepEqual(planDockChanges([a],[a],x=>x.element),{add:[],removed:[],replaced:[]});
 assert.equal(dockItemId("a",[1]),dockItemId("a",[1]));assert.notEqual(dockItemId("a",[1]),dockItemId("a",[2]));
 assert.equal(describeDockError({message:"SDK failure"}),"SDK failure");
});

test("condition and permission changes do not invalidate scene stats",()=>{
 const token={id:"t",name:"Token",trackers:[{id:"s",name:"PV",visualType:"bar",current:10,max:20,showOnToken:true,visibility:"public"}],conditions:[]};
 const changed={...token,conditions:[{id:"c"}],updatedAt:"new",trackers:[{...token.trackers[0],canPlayerEdit:true,updatedAt:"new"}]};
 assert.equal(dockTrackerSignature(token),dockTrackerSignature(changed));
 assert.notEqual(dockTrackerSignature(token),dockTrackerSignature({...token,trackers:[{...token.trackers[0],current:9}]}));
 assert.notEqual(dockTrackerSignature(token),dockTrackerSignature({...token,trackers:[{...token.trackers[0],visibility:"gm"}]}));
 const geometry={scale:{x:1,y:1},rotation:0,visible:true};
 assert.equal(dockGeometrySignature(geometry),dockGeometrySignature({...geometry,position:{x:10,y:15}}));
 assert.notEqual(dockGeometrySignature(geometry),dockGeometrySignature({...geometry,scale:{x:2,y:1}}));
});

test("finite numbers and zero maxima are normalized consistently",()=>{
 assert.equal(finiteOptional(Infinity),undefined);
 assert.equal(finiteOptional(NaN),undefined);
 assert.equal(boundedCurrent(-5,undefined),0);
 assert.equal(normalizeTrackerNumbers({visualType:"bar",current:20,max:10}).current,10);
 assert.equal(normalizeTrackerNumbers({visualType:"bar",current:7,max:0}).current,0);
 assert.equal(normalizeTrackerNumbers({visualType:"bar",current:7}).current,7);
});
test("cumulative icons are always integral and limited to six",()=>{
 assert.deepEqual(normalizeTrackerNumbers({visualType:"icon",current:7,max:12}),{current:6,max:6,value:undefined,enabled:undefined});
 assert.equal(normalizeTrackerNumbers({visualType:"icon",current:1.6,max:3.4}).current,2);
 assert.equal(normalizeTrackerNumbers({visualType:"icon",current:NaN,max:Infinity}).max,1);
});
test("counter values may be negative; invalid values never propagate",()=>{
 assert.equal(normalizeTrackerNumbers({visualType:"counter",value:-7}).value,-7);
 assert.equal(normalizeTrackerNumbers({visualType:"readonly",value:Infinity}).value,0);
 assert.equal(normalizeTrackerNumbers({visualType:"toggle"}).enabled,false);
});
test("shared inline arithmetic preserves syntax and rejects invalid operations",()=>{
 for(const [input,base,expected] of [["12",5,12],["+3",5,8],["-2",5,3],["*2",5,10],["x2",5,10],["×2",5,10],["÷2",5,2.5],["/0",5,null],["",5,null],["1,5",5,1.5],["*2",Number.MAX_VALUE,null]]) assert.equal(parseInlineMath(input,base),expected);
});

test("Owlbear item IDs stay bounded even with long token and tracker IDs",()=>{
 const token="12345678-1234-1234-1234-123456789012".repeat(4);
 const tracker="tracker-1796460000000-"+ "abcdefghijklmnopqrstuvwxyz".repeat(8);
 const logical="tactical-gm-stats-overlay-public-"+token+"-tracker-"+tracker+"-unit-5-icon";
 const id=dockItemId(logical,[1,"PV",17]);
 assert.equal(id.length,57);
 assert.ok(id.length<=DOCK_ITEM_ID_MAX_LENGTH);
 assert.match(id,/^[a-z0-9-]+$/);
 assert.equal(id,dockItemId(logical,[1,"PV",17]));
 assert.notEqual(id,dockItemId(logical,[1,"PV",18]));
 assert.notEqual(id,dockItemId(logical+"-other",[1,"PV",17]));
 assert.notEqual(id,dockItemId(logical.replace("public","private"),[1,"PV",17]));
 const old={id:logical+"-dock1-old",element:logical}, desired={id,element:logical};
 assert.deepEqual(planDockChanges([old],[desired],x=>x.element),{add:[desired],removed:[],replaced:[old.id]});
});
test("wrapped Owlbear validation errors expose the specific failing field",()=>{
 const message='"items[0].id" length must be less than or equal to 128 characters long';
 const error={error:{name:"ValidationError",message:'"items[0]" does not match any of the allowed types',details:[{message:"generic alternatives failure",context:{details:[{message}]}}]}};
 assert.equal(describeDockError(error),message);
});

test("tracker reordering swaps neighbors without altering values, identities or conditions",()=>{
 const a={id:"pv",current:17,max:27},b={id:"ca",value:18},c={id:"shield",enabled:true};
 const token={id:"t",sourceItemId:"source",trackers:[a,b,c],conditions:[{id:"condition"}],updatedAt:"2026-01-01T00:00:00.000Z",isItemMetadataSynced:true};
 const moved=moveTrackerInToken(token,"ca",-1);
 assert.deepEqual(moved.trackers,[b,a,c]);
 assert.equal(moved.trackers[0],b);
 assert.equal(moved.conditions,token.conditions);
 assert.equal(moved.isItemMetadataSynced,false);
 assert.ok(Date.parse(moved.updatedAt)>Date.parse(token.updatedAt));
 assert.deepEqual(token.trackers,[a,b,c]);
 assert.deepEqual(moveTrackerInToken(moved,"ca",1).trackers,[a,b,c]);
});
test("tracker reordering has safe boundaries and monotonic timestamps",()=>{
 const token={id:"t",trackers:[{id:"a"},{id:"b"}],updatedAt:new Date(Date.now()+1000).toISOString()};
 assert.equal(moveTrackerInToken(token,"a",-1),token);
 assert.equal(moveTrackerInToken(token,"b",1),token);
 assert.equal(moveTrackerInToken(token,"missing",1),token);
 const moved=moveTrackerInToken(token,"a",1);
 assert.ok(Date.parse(moved.updatedAt)>Date.parse(token.updatedAt));
 assert.deepEqual(JSON.parse(JSON.stringify(moved)).trackers.map(t=>t.id),["b","a"]);
});

test("UI record order stays stable across SDK reorder, addition and deletion",()=>{
 const a={id:"a",value:1},b={id:"b",value:2},c={id:"c",value:3};
 const updated={id:"b",value:99},d={id:"d",value:4};
 assert.deepEqual(preserveRecordOrder([a,b,c],[updated,d,a]),[a,updated,d]);
 assert.equal(preserveRecordOrder([a,b],[updated,a])[1],updated);
 assert.deepEqual(preserveRecordOrder([], [c,a]),[c,a]);
});

test("compact Stat Dock halves icon gaps and reduces bar height by ten percent",()=>{
 const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+" != "+expected);
 close(VALUE_ICON_SLOT-VALUE_ICON_RIGHT,(41-VALUE_ICON_RIGHT)/2);
 close(BAR_ICON_SLOT-BAR_ICON_RIGHT,(53-BAR_ICON_RIGHT)/2);
 close(ICON_UNIT_GAP,2);
 close(PLATE_RIGHT_MARGIN,7.5);
 const bar=item("hp","bar",{name:"PV",current:27,max:27});
 const g=barGeometry(bar);
 close(g.height,50.4);
 close(g.trackX,g.textX);
 assert.ok(g.textY>5.5);
 assert.ok(g.trackY-g.textY-g.textHeight<=1);
 assert.ok(g.trackY>=g.textY+g.textHeight);
 assert.ok(g.trackY+g.trackHeight<g.height);
 close(cellSize(bar,2).height,100.8);
 close(cellSize(item("charges","icon",{max:6}),1).width,6*ICON_UNIT_SIZE+5*2);
});
test("fixed and counter trackers use one complete line and a compact frame",()=>{
 const measure=(text,size)=>text.length*size*.48;
 for(const visualType of ["readonly","counter"]) for(const name of ["CA","CA Bouclier","PVT","Résistance"]){
   const tracker=item("ac","value",{name,visualType,value:125});
   const g=valueGeometry(tracker,measure);
   assert.equal(g.text,g.name+VALUE_LINE_SEPARATOR+"125");
   assert.equal(g.fontSize,VALUE_LINE_FONT_SIZE);
   assert.equal(g.measuredTextWidth,measure(g.text,g.fontSize));
   assert.equal(g.textWidth,compactPlateTextWidth(g.measuredTextWidth,measure(COMPACT_REFERENCE_TEXT,g.fontSize)));
   assert.ok(Math.abs(g.width*(1-PLATE_OUTER_INSET)-g.textX-g.textWidth-PLATE_RIGHT_MARGIN)<1e-8);
   assert.equal(cellSize(tracker,1,measure).width,g.width);
   assert.deepEqual(dockLayout(payload([tracker]),2,measure).cells[0].valueGeometry,g);
 }
 const toggle=valueGeometry(item("shield","toggle",{name:"Bouclier",enabled:true}),measure);
 assert.equal(toggle.text,"Bouclier");
 assert.ok(Math.abs(toggle.width*(1-PLATE_OUTER_INSET)-toggle.textX-toggle.textWidth-PLATE_RIGHT_MARGIN)<1e-8);
});
test("all numeric values are preserved in the complete single line, including 10–20",()=>{
 for(const visualType of ["readonly","counter"]) for(const value of [...Array.from({length:34},(_,i)=>i),125,-125,1.5,999999]){
   const g=valueGeometry(item("number","value",{name:"CA Bouclier",visualType,value}));
   assert.equal(g.text,"CA Bouclier"+VALUE_LINE_SEPARATOR+String(value));
   assert.ok(g.width>g.textX+g.textWidth);
 }
 assert.equal(estimatedTextWidth("13",20),estimatedTextWidth("33",20));
});
test("the bar keeps its existing separate label and gauge geometry",()=>{
 const measure=(text,size)=>text.length*size*.48;
 for(const name of ["PV","PV maximum","Résistance"]){
   const g=barGeometry(item("hp","bar",{name,current:13,max:20}),measure);
   assert.ok(Math.abs(g.valueX-g.textX-g.nameWidth-8)<1e-8);
   assert.ok(g.trackWidth+1e-8>=g.valueX+g.valueWidth-g.textX);
 }
});
test("visible vertical gaps are halved across plates, units and audience boundaries",()=>{
 const trackers=[item("hp","bar",{current:13,max:20}),item("v","value"),item("units","icon",{max:6})];
 for(const scale of [.5,1,2]){
   const l=dockLayout(payload(trackers),scale);
   for(let i=1;i<l.cells.length;i++){
     const a=l.cells[i-1],b=l.cells[i],insets=frameInset(a)+frameInset(b);
     const actual=b.y-a.y-a.height+insets;
     assert.ok(Math.abs(actual-(2.5*scale+insets)/2)<1e-8);
     assert.ok(actual>0);
   }
   const first=dockLayout(payload([trackers[0]]),scale),second=dockLayout(payload([trackers[2]]),scale);
   const bounds={min:{x:0,y:0},max:{x:100,y:100},center:{x:50,y:50},width:100,height:100};
   for(const position of ["top","bottom"]){
     const origins=audienceOrigins(bounds,[{visibility:"public",layout:first},{visibility:"gm",layout:second}],position,scale);
     const a=origins.get("public").y,b=origins.get("gm").y;
     const logical=position==="top"?a-b-second.height:b-a-first.height;
     const insets=frameInset(first.cells[0])+frameInset(second.cells[0]);
     assert.ok(Math.abs(logical+insets-(1*scale+insets)/2)<1e-8);
   }
 }
 assert.equal(ROW_GAP,1.25);assert.equal(AUDIENCE_GAP,.5);
});

test("all rectangular trackers share the same visible right margin for typical labels",()=>{
 const measure=(text,size)=>text.length*size*.48;
 const cases=[item("hp","bar",{name:"PV",current:27,max:27}),item("hp2","bar",{name:"PV Bouclier",current:0,max:0}),item("pvt","value",{name:"PVT",value:13}),item("ca","value",{name:"CA",visualType:"readonly",value:125}),item("ca2","value",{name:"CA Bouclier",visualType:"readonly",value:125}),item("toggle","toggle",{name:"Bouclier",enabled:true})];
 for(const tracker of cases){
   const g=tracker.mode==="bar"?barGeometry(tracker,measure):valueGeometry(tracker,measure);
   const end=tracker.mode==="bar"?g.valueX+g.valueWidth:g.textX+g.textWidth;
   assert.ok(Math.abs(g.width*(1-PLATE_OUTER_INSET)-end-PLATE_RIGHT_MARGIN)<1e-8);
   assert.ok(g.width*(1-PLATE_INNER_INSET)-end>=PLATE_MIN_INNER_MARGIN-1e-8);
 }
});
test("exceptionally long text keeps clearance from the inset frame stroke",()=>{
 for(const end of [40,100,200,300,1000]){
   const w=plateWidth(end);
   assert.ok(w*(1-PLATE_OUTER_INSET)-end>=PLATE_RIGHT_MARGIN-1e-8);
   assert.ok(w*(1-PLATE_INNER_INSET)-end>=PLATE_MIN_INNER_MARGIN-1e-8);
 }
});

test("compact frame calibration preserves CA 125 and removes measured title-dependent excess",()=>{
 const short=100, long=100+270*(1-PLATE_OUTER_INSET);
 assert.equal(compactPlateTextWidth(short,short),short);
 assert.equal(compactPlateTextWidth(80,short),80);
 assert.equal(compactPlateTextWidth(long,0),long);
 const oldWidth=plateWidth(37+long);
 const correctedWidth=plateWidth(37+compactPlateTextWidth(long,short));
 assert.ok(Math.abs((long-short)*(1-COMPACT_EXCESS_WIDTH_FACTOR)-73*(1-PLATE_OUTER_INSET))<1e-8);
 assert.ok(correctedWidth<oldWidth);
 const measure=(text,size)=>text.length*size*.48;
 const a=valueGeometry(item("a","value",{name:"CA",visualType:"readonly",value:125}),measure);
 const b=valueGeometry(item("b","value",{name:"Bouclier CA",visualType:"readonly",value:125}),measure);
 assert.equal(a.textWidth,a.measuredTextWidth);
 assert.equal(b.text,"Bouclier CA"+VALUE_LINE_SEPARATOR+"125");
 assert.ok(b.textWidth<b.measuredTextWidth);
 assert.ok(Math.abs((b.textWidth-a.textWidth)/(b.measuredTextWidth-a.measuredTextWidth)-COMPACT_EXCESS_WIDTH_FACTOR)<1e-8);
});

test("optional token titles default to visible and hide only the name",()=>{
 const measure=(text,size)=>text.length*size*.48;
 for(const visualType of ["readonly","counter"]){
   const tracker=item("ca","value",{name:"CA Bouclier",visualType,value:125});
   const shown=valueGeometry(tracker,measure);
   assert.equal(shown.text,"CA Bouclier"+VALUE_LINE_SEPARATOR+"125");
   assert.deepEqual(valueGeometry({...tracker,showTitleOnToken:true},measure),shown);
   const hidden=valueGeometry({...tracker,showTitleOnToken:false},measure);
   assert.equal(hidden.text,"125");
   assert.equal(hidden.name,"");
   assert.ok(hidden.width<shown.width);
   assert.equal(tracker.name,"CA Bouclier");
 }
 const bar=item("hp","bar",{name:"Points de vie",current:17,max:27});
 const shown=barGeometry(bar,measure),hidden=barGeometry({...bar,showTitleOnToken:false},measure);
 assert.equal(hidden.name,"");
 assert.equal(hidden.valueX,hidden.textX);
 assert.equal(hidden.trackWidth,hidden.valueWidth);
 assert.equal(hidden.height,shown.height);
 assert.ok(hidden.width<shown.width);
});
test("titleless toggles use a compact square and cumulative units stay unchanged",()=>{
 for(const enabled of [true,false]){
   const tracker=item("shield","toggle",{name:"Bouclier",enabled,showTitleOnToken:false});
   const geometry=valueGeometry(tracker);
   assert.equal(geometry.text,"");
   assert.equal(geometry.iconOnly,true);
   const cell=cellSize(tracker,2);
   assert.equal(cell.width,cell.height);
   assert.equal(cell.valueGeometry.iconOnly,true);
 }
 const units=item("sort","icon",{max:6});
 assert.deepEqual(cellSize(units,1),cellSize({...units,showTitleOnToken:false},1));
});
test("title preference invalidates dock sync and legacy profiles default to visible",()=>{
 const tracker={id:"ca",name:"CA",visualType:"readonly",value:125,showOnToken:true};
 const token={id:"t",name:"Token",trackers:[tracker]};
 assert.equal(dockTrackerSignature(token),dockTrackerSignature({...token,trackers:[{...tracker,showTitleOnToken:true}]}));
 assert.notEqual(dockTrackerSignature(token),dockTrackerSignature({...token,trackers:[{...tracker,showTitleOnToken:false}]}));
});

test("bar icon desaturation follows current/max, including empty and invalid bars",()=>{
 assert.equal(BAR_ICON_SATURATION_STEP,5);
 for(const [current,max,expected] of [[100,100,100],[75,100,75],[50,100,50],[25,100,25],[0,100,0],[17,27,65],[1,27,5],[27,27,100],[-1,27,0],[50,27,100],[0,0,0],[1,undefined,0],[NaN,27,0]]){
   assert.equal(barIconSaturation(current,max),expected);
 }
 let previous=-1;
 for(let current=0;current<=1000;current++){
   const saturation=barIconSaturation(current,1000);
   assert.ok(saturation>=previous);
   assert.ok(Math.abs(saturation-current/10)<=2.5+1e-8);
   assert.equal(saturation%BAR_ICON_SATURATION_STEP,0);
   previous=saturation;
 }
});
test("hosted saturation filenames retain original and gray endpoints",()=>{
 assert.equal(barIconFilename("heart",100),"heart.png");
 assert.equal(barIconFilename("heart",0),"heart-gray.png");
 const names=new Set();
 for(let saturation=0;saturation<=100;saturation+=BAR_ICON_SATURATION_STEP) names.add(barIconFilename("heart",saturation));
 assert.equal(names.size,21);
 assert.equal(barIconFilename("heart",50),"heart-sat-50.png");
});
test("intermediate RGB saturation is a linear interpolation with exact endpoints",()=>{
 for(const [color,gray] of [[255,54],[0,54],[150,100],[100,100]]){
   assert.equal(interpolateIconChannel(color,gray,100),color);
   assert.equal(interpolateIconChannel(color,gray,0),gray);
   assert.equal(interpolateIconChannel(color,gray,50),Math.round((color+gray)/2));
 }
});

test("Stats workspace search preserves permission-filtered groups and tracker order",()=>{
 const a={id:"a",name:"Éliane",assignedPlayerName:"Alice",trackers:[{id:"1"},{id:"2"}]};
 const b={id:"b",name:"Loup",trackers:[]};
 const groups=[{id:"g",name:"Groupe forêt",tokens:[a,b]}];
 assert.equal(searchStatGroups(groups,""),groups);
 assert.deepEqual(searchStatGroups(groups,"eliane alice")[0].tokens,[a]);
 assert.deepEqual(searchStatGroups(groups,"foret")[0].tokens,[a,b]);
 assert.deepEqual(searchStatGroups(groups,"absent"),[]);
 assert.equal(searchStatGroups(groups,"eliane")[0].tokens[0],a);
});

test("Stats summaries show per-instance Core assignment, MJ fallback and no raw player IDs",()=>{
 const token={id:"t",name:"Archis",sourceItemId:"scene-a",assignedPlayerName:"Ancien joueur",assignedPlayerId:"old-id"};
 const labels=new Map([["scene-a","Alice"],["scene-b","MJ"]]);
 assert.equal(statAssignmentLabel(token,labels),"Alice");
 assert.equal(statAssignmentLabel({...token,sourceItemId:"scene-b"},labels),"MJ");
 assert.equal(statAssignmentLabel(token),"Ancien joueur");
 assert.equal(formatStatAssignment(undefined,"player-id"),"Joueur assigné");
 assert.equal(formatStatAssignment(undefined,undefined),"MJ");
 assert.equal(formatStatAssignment("  Alice  "),"Alice");
 const group={id:"g",name:"Groupe",tokens:[token,{...token,sourceItemId:"scene-b"}]};
 assert.deepEqual(searchStatGroups([group],"MJ",labels)[0].tokens,[group.tokens[1]]);
 assert.deepEqual(searchStatGroups([group],"Alice",labels)[0].tokens,[token]);
 assert.deepEqual(searchStatGroups([group],"Ancien joueur",labels),[]);
});

test("name settings normalize legacy, invalid and custom values",()=>{
 assert.deepEqual(normalizeTokenNameSettings({}),{tokenNameFont:"Georgia",tokenNameSize:20,tokenNamePosition:"top",tokenNameBackground:false});
 assert.deepEqual(normalizeTokenNameSettings({tokenNameFont:"Arial",tokenNameSize:32,tokenNamePosition:"bottom"}),{tokenNameFont:"Arial",tokenNameSize:32,tokenNamePosition:"bottom",tokenNameBackground:false});
 assert.equal(normalizeTokenNameSettings({tokenNameSize:999}).tokenNameSize,48);
 assert.equal(normalizeTokenNameSettings({tokenNameSize:NaN}).tokenNameSize,20);
 const s={...normalizeTokenNameSettings({}),tokenStatsPosition:"top"};
 assert.notEqual(tokenNameSettingsSignature(s),tokenNameSettingsSignature({...s,tokenNameSize:24}));
});
test("token name stays outside the full stack on the same side and alone otherwise",()=>{
 const bounds={min:{x:0,y:0},max:{x:100,y:100},center:{x:50,y:50},width:100,height:100};
 const groups=[{visibility:"public",layout:dockLayout(payload([item("hp","bar",{current:10,max:20})]),1)},{visibility:"gm",layout:dockLayout(payload([item("ca","value")]),1)}];
 for(const position of ["top","bottom"]){
   const origins=audienceOrigins(bounds,groups,position,1);
   const name=tokenNamePosition(bounds,groups,origins,position,position,1,25);
   assert.equal(name.x,50);
   if(position==="top") assert.ok(name.y+25<Math.min(...[...origins.values()].map(o=>o.y)));
   else assert.ok(name.y>Math.max(...groups.map(g=>origins.get(g.visibility).y+g.layout.height)));
   const opposite=tokenNamePosition(bounds,groups,origins,position,position==="top"?"bottom":"top",1,25);
   assert.equal(opposite.y,position==="top"?101.125:-26.125);
 }
 const token={id:"t",name:"Archis",trackers:[]};
 assert.notEqual(dockTrackerSignature(token),dockTrackerSignature({...token,showNameOnToken:true}));
 assert.notEqual(dockTrackerSignature({...token,showNameOnToken:true}),dockTrackerSignature({...token,name:"Autre",showNameOnToken:true}));
});

test("name background and each thematic font survive room normalization",()=>{
 assert.equal(THEME_NAME_FONTS.length,8);
 for(const {font} of THEME_NAME_FONTS) assert.equal(normalizeTokenNameSettings({tokenNameFont:font}).tokenNameFont,font);
 const settings={...normalizeTokenNameSettings({}),tokenStatsPosition:"top"};
 assert.equal(normalizeTokenNameSettings({tokenNameBackground:true}).tokenNameBackground,true);
 assert.equal(normalizeTokenNameSettings({tokenNameBackground:"true"}).tokenNameBackground,false);
 assert.notEqual(tokenNameSettingsSignature(settings),tokenNameSettingsSignature({...settings,tokenNameBackground:true}));
});
test("font outlines use visible glyph bounds, accents, and exact centered geometry",()=>{
 const glyph={advance:600,bounds:[20,-100,520,700],commands:[["M",20,-100],["L",520,700],["Z"]]};
 const font={unitsPerEm:1000,glyphs:{"65":glyph,"233":glyph,"32":{advance:250,bounds:null,commands:[]}},kern:{"65:233":-50}};
 const g=makeNameOutline("Ae\u0301",font,20);
 assert.ok(g);
 assert.equal(g.width,21);
 assert.equal(g.height,16);
 assert.deepEqual(g.commands[0],["M",0,16]);
 assert.equal(makeNameOutline("?",font,20),null);
 assert.deepEqual(nameBoxDimensions(20,16,20,false),{width:20,height:16,padX:0,padY:0});
 assert.deepEqual(nameBoxDimensions(20,16,20,true),{width:28.8,height:20,padX:4.4,padY:2});
});
test("name margin is one quarter of the previous token gap independently of scale",()=>{
 const bounds={min:{x:0,y:0},max:{x:100,y:100},center:{x:50,y:50},width:100,height:100};
 for(const scale of [.5,1,2]){
   assert.equal(tokenNamePosition(bounds,[],new Map(),"top","bottom",scale,20).y,100+1.125*scale);
   assert.equal(tokenNamePosition(bounds,[],new Map(),"top","top",scale,20).y,-20-1.125*scale);
 }
});

test("condition ring is preserved without occupied sides",()=>{
 const bounds={min:{x:0,y:0},max:{x:100,y:100},center:{x:50,y:50},width:100,height:100};
 const sides={top:false,bottom:false},d=conditionBadgeScale(bounds,100,sides)*100;
 assert.ok(Math.abs(d-25.74)<1e-8);
 const single=conditionBadgePositions(1,bounds,d,sides)[0];
 assert.ok(single.y<0);
 const two=conditionBadgePositions(2,bounds,d,sides);
 assert.ok(two[0].x>100&&two[1].x<0);
});
test("conditions avoid occupied strips and each other for one or both occupied sides",()=>{
 for(const [w,h] of [[100,100],[150,70],[100,15],[40,200]])for(const scale of [.5,1,2]){
   const bounds={min:{x:0,y:0},max:{x:w*scale,y:h*scale},center:{x:w*scale/2,y:h*scale/2},width:w*scale,height:h*scale};
   for(const sides of [{top:true,bottom:false},{top:false,bottom:true},{top:true,bottom:true}]){
     const d=conditionBadgeScale(bounds,100,sides)*100;
     for(const count of [1,2,3,6,12,24,40]){
       const points=conditionBadgePositions(count,bounds,d,sides);
       assert.equal(points.length,count);
       for(const p of points){
         if(sides.top)assert.ok(p.y-d/2>=bounds.min.y-1e-8);
         if(sides.bottom)assert.ok(p.y+d/2<=bounds.max.y+1e-8);
       }
       for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
         assert.ok(Math.abs(points[i].x-points[j].x)>=d-1e-8||Math.abs(points[i].y-points[j].y)>=d-1e-8);
       }
     }
   }
 }
});

test("each actual tracker icon has its own existing sound and all uploaded sounds are mapped",()=>{
 const catalog=JSON.parse(readFileSync(new URL("../src/features/stats/services/statTrackerSoundCatalog.json",import.meta.url),"utf8"));
 const root=new URL("../src/features/stats/assets/",import.meta.url);
 const icons=readdirSync(new URL("icons/",root),{recursive:true}).filter(p=>p.endsWith(".png")).map(p=>p.split(/[\\/]/).pop().slice(0,-4)).sort();
 const sounds=readdirSync(new URL("Sound/",root),{recursive:true}).filter(p=>/\.(wav|mp3)$/i.test(p)).map(p=>p.replaceAll("\\","/")).sort();
 assert.deepEqual(Object.keys(catalog).sort(),icons);
 assert.deepEqual(Object.values(catalog).flat().sort(),sounds);
 for(const path of sounds)assert.ok(statSync(new URL("Sound/"+path.split("/").map(encodeURIComponent).join("/"),root)).size>0);
});
test("sound preference is enabled by default, mute suppresses only value changes",()=>{
 const tracker={id:"hp",name:"PV",visualType:"bar",iconId:"body_heart",current:10,max:20};
 assert.equal(trackerSoundEnabled(tracker),true);
 assert.equal(shouldPlayTrackerSound(tracker,{...tracker,current:9}),true);
 assert.equal(shouldPlayTrackerSound(tracker,{...tracker,current:9,soundOnValueChange:false}),false);
 assert.equal(shouldPlayTrackerSound(tracker,{...tracker,name:"Health",showOnToken:true}),false);
 assert.equal(shouldPlayTrackerSound(tracker,{...tracker,soundOnValueChange:false}),false);
 assert.equal(shouldPlayTrackerSound(tracker,{...tracker,current:10}),false);
 assert.equal(trackerSoundValueChanged(tracker,{...tracker,max:21}),true);
 for(const visualType of ["readonly","counter"]){
   const a={...tracker,visualType,value:5};
   assert.equal(shouldPlayTrackerSound(a,{...a,value:6}),true);
   assert.equal(shouldPlayTrackerSound(a,{...a,value:5}),false);
 }
 const units={...tracker,visualType:"icon",current:5,max:6};
 assert.equal(shouldPlayTrackerSound(units,{...units,current:6}),true);
 assert.equal(shouldPlayTrackerSound({...units,current:6},{...units,current:7}),false);
 const toggle={...tracker,visualType:"toggle",enabled:false};
 assert.equal(shouldPlayTrackerSound(toggle,{...toggle,enabled:true}),true);
 assert.equal(shouldPlayTrackerSound(toggle,{...toggle,enabled:false}),false);
});

test("sound generation copies all original files byte-for-byte to safe public filenames",()=>{
 const catalog=JSON.parse(readFileSync(new URL("../src/features/stats/services/statTrackerSoundCatalog.json",import.meta.url),"utf8"));
 const source=new URL("../src/features/stats/assets/Sound/",import.meta.url);
 const output=mkdtempSync(join(tmpdir(),"tgm-sounds-"));
 try{
   const expected=[];
   for(const [id,variants] of Object.entries(catalog)) for(const [i,path] of variants.entries()){
     expected.push(trackerSoundFilename(id,path,i));
   }
   assert.equal(generateTrackerSounds(output),expected.length);
   assert.deepEqual(readdirSync(output).sort(),expected.sort());
   for(const [id,variants] of Object.entries(catalog)) for(const [i,path] of variants.entries()){
     const filename=trackerSoundFilename(id,path,i);
     assert.match(filename,/^[a-z0-9_]+-\d+\.(wav|mp3)$/);
     assert.deepEqual(readFileSync(join(output,filename)),readFileSync(new URL(path.split("/").map(encodeURIComponent).join("/"),source)));
   }
   assert.equal(trackerSoundFilename("arcane_portal","original#3.mp3",0),"arcane_portal-1.mp3");
   assert.equal(trackerSoundFilename("body_broken_heart","original#1.wav",1),"body_broken_heart-2.wav");
 }finally{rmSync(output,{recursive:true,force:true});}
});

test("room sound protocol accepts only known catalog variants and no remote URLs",()=>{
 const catalog={body_heart:["a.wav"],body_broken_heart:["a.wav","b.wav"]};
 const event={version:1,id:"example-1",iconId:"body_broken_heart",variant:1};
 assert.deepEqual(decodeTrackerSoundEvent(event,catalog),event);
 for(const invalid of [null,{}, {...event,version:2},{...event,id:""},{...event,iconId:"https://example.com/audio.wav"},{...event,iconId:"constructor"},{...event,variant:2},{...event,variant:-1},{...event,variant:.5},{...event,variant:"1"}]){
   assert.equal(decodeTrackerSoundEvent(invalid,catalog),null);
 }
 assert.deepEqual(decodeTrackerSoundEvent({...event,url:"https://example.com",tokenName:"secret"},catalog),event);
});
test("each room recipient plays the chosen variant exactly once per event and connection",()=>{
 const catalog={body_broken_heart:["a.wav","b.wav"]};
 const event={version:1,id:"same-event",iconId:"body_broken_heart",variant:1};
 const heardA=[],heardB=[],heardCast=[];
 const receivers=[heardA,heardB,heardCast].map(heard=>createTrackerSoundReceiver(catalog,e=>heard.push(e)));
 for(const receive of receivers){
   assert.equal(receive(event,"sender"),true);
   assert.equal(receive(event,"sender"),false);
   assert.equal(receive({...event,variant:99},"sender"),false);
 }
 for(const heard of [heardA,heardB,heardCast])assert.deepEqual(heard,[event]);
 assert.equal(receivers[0](event,"other-sender"),true);
 assert.equal(heardA.length,2);
});

test("room sound defaults enable only PJ, mounts and familiars, including legacy metadata",()=>{
 assert.deepEqual(normalizeTokenSoundPolicy(undefined),{pc:true,mount:true,familiar:true,npc:false,enemy:false,object:false,trap:false,other:false});
 assert.deepEqual(normalizeTokenSoundPolicy(null),DEFAULT_TOKEN_SOUND_POLICY);
 assert.deepEqual(normalizeTokenSoundPolicy({pc:false,enemy:true,mount:"false",unknown:true}),{...DEFAULT_TOKEN_SOUND_POLICY,pc:false,enemy:true});
 assert.equal(SOUND_TOKEN_TYPES.length,8);
});
test("sound policy edits preserve other categories and stable metadata signatures",()=>{
 const original=normalizeTokenSoundPolicy({pc:false,enemy:true});
 const edited=mergeTokenSoundPolicy(original,{npc:true});
 assert.deepEqual(edited,{...original,npc:true});
 assert.equal(original.npc,false);
 assert.notEqual(tokenSoundPolicySignature(original),tokenSoundPolicySignature(edited));
 assert.deepEqual(mergeTokenSoundPolicy(edited,DEFAULT_TOKEN_SOUND_POLICY),DEFAULT_TOKEN_SOUND_POLICY);
});
test("room category and tracker toggle must BOTH permit local and broadcast sounds",()=>{
 const before={id:"hp",name:"PV",visualType:"bar",iconId:"body_heart",current:10,max:20};
 const after={...before,current:9};
 for(const type of SOUND_TOKEN_TYPES){
   assert.equal(shouldPlayTokenTrackerSound(type,before,after,DEFAULT_TOKEN_SOUND_POLICY),DEFAULT_TOKEN_SOUND_POLICY[type]);
   assert.equal(shouldPlayTokenTrackerSound(type,before,{...after,soundOnValueChange:false},DEFAULT_TOKEN_SOUND_POLICY),false);
   assert.equal(shouldPlayTokenTrackerSound(type,before,before,DEFAULT_TOKEN_SOUND_POLICY),false);
   assert.equal(shouldPlayTokenTrackerSound(type,before,after,null),false);
 }
 const custom=mergeTokenSoundPolicy(DEFAULT_TOKEN_SOUND_POLICY,{pc:false,enemy:true});
 assert.equal(shouldPlayTokenTrackerSound("pc",before,after,custom),false);
 assert.equal(shouldPlayTokenTrackerSound("enemy",before,after,custom),true);
});

test("module switches only allow implemented routes and keep Core available", async()=>{
 const {moduleRegistry}=await import("../src/core/modules/moduleRegistry.ts");
 const {createDefaultModuleStates,normalizeModuleStates,canOpenAppRoute,resolveAppRoute,countEnabledModules}=await import("../src/core/modules/moduleState.ts");
 const defaults=createDefaultModuleStates();
 assert.equal(countEnabledModules(defaults),10);
 assert.equal(defaults.boss,true);
 assert.equal(defaults.tavern,true);
 assert.equal(defaults.environment,true);
 assert.equal(defaults['vision-lighting'],true);
 assert.equal(moduleRegistry.find(m=>m.id==='vision-lighting')?.route,'vision');
 assert.equal(moduleRegistry.find(m=>m.id==="environment")?.route,"environment");
 assert.equal(moduleRegistry.find(m=>m.id==="tavern")?.route,"tavern");
 assert.equal(moduleRegistry.find(m=>m.id==="boss")?.route,"boss");
 const requested=Object.fromEntries(moduleRegistry.map(m=>[m.id,m.route?false:true]));
 const normalized=normalizeModuleStates(requested);
 assert.equal(normalized["core-dashboard"],true);
 assert.equal(normalized.calendar,false);
 assert.equal(normalized["loot-table"],false);
 assert.equal(normalized.boss,false);
 assert.equal(normalized.tavern,false);
 assert.equal(normalized.environment,false);
 assert.equal(normalized['vision-lighting'],false);
 assert.equal(countEnabledModules(normalized),1);
 for(const route of ["initiative","range","stats","calendar","loot","boss","tavern","environment","vision"]){
   assert.equal(canOpenAppRoute(route,defaults),true);
   assert.equal(canOpenAppRoute(route,normalized),false);
   assert.equal(resolveAppRoute(route,normalized),"dashboard");
 }
 assert.equal(resolveAppRoute("settings",normalized),"settings");
 assert.equal(resolveAppRoute("dashboard",normalized),"dashboard");
 assert.equal(normalizeModuleStates({"stat-tracker":"false"})["stat-tracker"],true);
 assert.equal(normalizeModuleStates({...normalized,"stat-tracker":true})["stat-tracker"],true);
});

test("all registered locale dictionaries match the French reference",async()=>{
 const {SUPPORTED_LANGUAGES}=await import("../src/core/config/appOptions.ts");
 const fr=JSON.parse(readFileSync(new URL("../src/i18n/locales/fr.json",import.meta.url),"utf8"));
 const keys=Object.keys(fr).sort();
 const params=s=>[...s.matchAll(/\{([^}]+)\}/g)].map(m=>m[1]).sort();
 assert.ok(keys.length>800);
 assert.deepEqual(readdirSync(new URL("../src/i18n/locales/",import.meta.url)).filter(s=>s.endsWith(".json")).map(s=>s.slice(0,-5)).sort(),[...SUPPORTED_LANGUAGES].sort());
 for(const language of SUPPORTED_LANGUAGES){
  const dictionary=JSON.parse(readFileSync(new URL("../src/i18n/locales/"+language+".json",import.meta.url),"utf8"));
  assert.deepEqual(Object.keys(dictionary).sort(),keys,language);
  for(const key of keys){assert.equal(typeof dictionary[key],"string",language+" "+key);assert.ok(dictionary[key].trim(),language+" "+key);assert.deepEqual(params(dictionary[key]),params(fr[key]),language+" "+key);}
 }
});

test("UI memory persists only primitive preferences and keeps independent page and token keys",async()=>{
 const {createUiMemory,uiScrollKey,uiEntityKey,normalizeScrollTop}=await import("../src/core/storage/uiMemory.ts");
 const data=new Map();
 const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 const a=createUiMemory(()=>storage);
 a.write("route","stats");a.write("stats/view","presets");
 a.write(uiScrollKey("stats","tokens"),280);a.write(uiScrollKey("stats","presets"),12);
 a.write(uiEntityKey("stats/token","same","instance-a"),false);
 a.write(uiEntityKey("stats/token","same","instance-b"),true);
 a.write("invalid",{danger:true});a.write("nonfinite",Infinity);
 const b=createUiMemory(()=>storage);
 assert.equal(b.read("route"),"stats");assert.equal(b.read("stats/view"),"presets");
 assert.equal(b.read(uiScrollKey("stats","tokens")),280);assert.equal(b.read(uiScrollKey("stats","presets")),12);
 assert.equal(b.read(uiEntityKey("stats/token","same","instance-a")),false);
 assert.equal(b.read(uiEntityKey("stats/token","same","instance-b")),true);
 assert.equal(b.read("invalid"),undefined);assert.equal(b.read("nonfinite"),undefined);
 assert.notEqual(uiEntityKey("x","a/b","c"),uiEntityKey("x","a","b/c"));
 assert.equal(normalizeScrollTop(-2),0);assert.equal(normalizeScrollTop(NaN),0);
 assert.equal(normalizeScrollTop(120.5),120.5);
});
test("UI memory survives storage refusal in current document and notifies only changed key",async()=>{
 const {createUiMemory}=await import("../src/core/storage/uiMemory.ts");
 const memory=createUiMemory(()=>{throw Error("blocked");});
 let count=0;const off=memory.subscribe("menu",()=>count++);
 memory.write("menu",true);memory.write("menu",true);memory.write("other",false);
 assert.equal(memory.read("menu"),true);assert.equal(count,1);
 off();memory.write("menu",false);assert.equal(count,1);
});

test("range selection remembers IDs only, rejects corrupt data and ignores missing scene items",async()=>{
 const {decodeRangeSelection,encodeRangeSelection,currentRangeSelection}=await import("../src/features/range/services/rangeSelectionMemory.ts");
 assert.deepEqual(decodeRangeSelection("invalid"),[]);
 assert.deepEqual(decodeRangeSelection('{"id":"a"}'),[]);
 assert.deepEqual(decodeRangeSelection(encodeRangeSelection(["a","a",null,2,"b",""])),["a","b"]);
 const raw=encodeRangeSelection(Array.from({length:100},(_,i)=>"x".repeat(115)+i));
 assert.ok(raw.length<=4096);
 const items=[{id:"b",position:{x:12,y:14}},{id:"a",position:{x:3,y:9}}];
 assert.deepEqual(currentRangeSelection(items,"a",["missing","b"]),{origin:items[1],targets:[items[0]]});
 assert.deepEqual(currentRangeSelection([],"a",["b"]),{origin:undefined,targets:[]});
});

test("initiative order preserves active identity and skips defeated or inactive participants",async()=>{
 const {addParticipants,sortEncounter,stepEncounter,removeParticipant,toggleParticipant,activeParticipant,canStep,normalizeEncounter,startCombat}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const input=(name,initiative)=>({name,initiative,type:"pc",conditions:[]});
 let s=addParticipants(createEmptyEncounter(),[input("A",10),input("B",20),input("C",15)]);
 s=startCombat(s);s=sortEncounter(s);assert.equal(activeParticipant(s).name,"B");
 s=stepEncounter(s,1);assert.equal(activeParticipant(s).name,"C");assert.equal(s.round,1);
 s=removeParticipant(s,s.participants[0].id);assert.equal(activeParticipant(s).name,"C");
 s=sortEncounter(s);assert.equal(activeParticipant(s).name,"C");
 s=toggleParticipant(s,s.participants[1].id,"isDefeated");
 s=stepEncounter(s,1);assert.equal(activeParticipant(s).name,"C");assert.equal(s.round,2);
 s=stepEncounter(s,-1);assert.equal(s.round,1);assert.equal(canStep(s,-1),false);
 assert.equal(stepEncounter(s,-1),s);
 s=toggleParticipant(s,s.participants[0].id,"isActive");
 assert.equal(activeParticipant(s),undefined);assert.equal(stepEncounter(s,1),s);assert.equal(canStep(s,1),false);
 assert.equal(normalizeEncounter({...s,currentTurnIndex:-12}).currentTurnIndex,0);
 assert.throws(()=>normalizeEncounter({}));
});
test("initiative linked additions deduplicate and hidden participants are excluded from player view",async()=>{
 const {addParticipants,visibleParticipants}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const input={name:"Hidden",type:"creature",initiative:10,conditions:[],notes:"GM note",sourceItemId:"x"};
 const s=addParticipants(createEmptyEncounter(),[input,input],["x"]);
 assert.equal(s.participants.length,1);assert.equal(s.participants[0].isHiddenFromPlayers,true);
 assert.equal(addParticipants(s,[input]),s);assert.deepEqual(visibleParticipants(s,false),[]);
 const publicState=addParticipants(s,[{...input,sourceItemId:"y",name:"Public"}]);
 assert.equal(visibleParticipants(publicState,false)[0].notes,undefined);
 assert.equal(visibleParticipants(publicState,true).length,2);
});



test("combat lifecycle, automatic sort, zero HP defeat and recovery",async()=>{
 const {addParticipants,editParticipant,startCombat,endCombat,isCombatActive,reconcileDefeated,activeParticipant,stepEncounter}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const {isZeroHitPoints}=await import("../src/features/initiative/services/initiativeHealth.ts");
 const input=(name,initiative)=>({name,initiative,type:"pc",conditions:[],sourceItemId:name});
 let s=addParticipants(createEmptyEncounter(),[input("A",10),input("B",20)]);
 assert.equal(isCombatActive(s),false);assert.equal(stepEncounter(s,1),s);
 assert.deepEqual(s.participants.map(p=>p.name),["B","A"]);
 s=startCombat(s);assert.equal(isCombatActive(s),true);assert.equal(s.round,1);
 s=stepEncounter(s,1);assert.equal(activeParticipant(s).name,"A");
 s=editParticipant(s,s.participants[0].id,input("B",5));assert.equal(activeParticipant(s).name,"A");
 assert.deepEqual(s.participants.map(p=>p.name),["A","B"]);
 const hp={name:"Énergie vitale",semanticRole:"hp",visualType:"bar",current:0,max:20};
 assert.equal(isZeroHitPoints([hp]),true);
 assert.equal(isZeroHitPoints([{...hp,name:"PVT",semanticRole:"tempHp"}]),false);
 assert.equal(isZeroHitPoints([{...hp,name:"PV bouclier",semanticRole:"none"}]),false);
 assert.equal(isZeroHitPoints([{...hp,max:0}]),false);
 assert.equal(isZeroHitPoints([{...hp,current:1}]),false);
 assert.equal(isZeroHitPoints([hp,{...hp,name:"HP"}]),false);
 s=reconcileDefeated(s,new Map([["A",true]]));assert.equal(activeParticipant(s).name,"B");
 assert.equal(reconcileDefeated(s,new Map([["A",true]])),s);
 s=reconcileDefeated(s,new Map([["A",false]]));assert.equal(s.participants[0].isDefeated,false);
 const ended=endCombat(s);assert.equal(ended.id,s.id);assert.equal(isCombatActive(ended),false);assert.equal(ended.participants.length,2);
 assert.notEqual(startCombat(ended).id,ended.id);
});

test("explicit semantic tracker roles are constrained by visual type and independent of labels",async()=>{
 const {allowedTrackerRoles,normalizeTrackerRole,findRoleTracker}=await import("../src/features/stats/services/statTrackerRoles.ts");
 assert.deepEqual(allowedTrackerRoles("bar"),["none","hp"]);
 for(const type of ["counter","readonly"])assert.deepEqual(allowedTrackerRoles(type),["none","ac","tempHp"]);
 for(const type of ["toggle","icon"])assert.deepEqual(allowedTrackerRoles(type),[]);
 assert.equal(normalizeTrackerRole("bar","ac"),"none");
 assert.equal(normalizeTrackerRole("counter","hp"),"none");
 assert.equal(normalizeTrackerRole("bar",undefined),"none");
 const hp={name:"Force vitale",semanticRole:"hp",visualType:"bar",current:13,max:22};
 assert.equal(findRoleTracker([hp],"hp"),hp);
 assert.equal(findRoleTracker([hp,{...hp}],"hp"),undefined);
 assert.equal(findRoleTracker([{...hp,name:"PV",semanticRole:undefined}],"hp"),undefined);
});
test("initiative vitals expose exact values only to GM or PC/NPC players",async()=>{
 const {participantVitals,healthState,isZeroHitPoints}=await import("../src/features/initiative/services/initiativeHealth.ts");
 const trackers=[{name:"Vitalité",semanticRole:"hp",visualType:"bar",current:13,max:22},{name:"Protection",semanticRole:"ac",visualType:"readonly",value:17},{name:"Bonus",semanticRole:"tempHp",visualType:"counter",value:0}];
 const exact={kind:"exact",ac:17,hp:{current:13,max:22},tempHp:0};
 for(const type of ["pc","npc","enemy","trap","object","mount","familiar","other",undefined]){
   assert.deepEqual(participantVitals(trackers,type,true),exact);
   if(type==="pc"||type==="npc")assert.deepEqual(participantVitals(trackers,type,false),exact);
   else assert.deepEqual(participantVitals(trackers,type,false),{kind:"qualitative",health:"light"});
 }
 for(const [hp,state] of [[100,"healthy"],[75,"healthy"],[74.99,"light"],[50,"light"],[49.99,"wounded"],[25,"wounded"],[24.99,"critical"],[.01,"critical"],[0,"defeated"]])assert.equal(healthState(hp,100),state);
 assert.equal(healthState(0,0),undefined);
 assert.equal(isZeroHitPoints([{name:"PV",visualType:"bar",current:0,max:20}]),false);
 assert.deepEqual(participantVitals([], "enemy",false),{kind:"qualitative",health:undefined});
});


test("initiative inline score edit retains active turn, ignores old tie-breakers and preserves details",async()=>{
 const {addParticipants,startCombat,stepEncounter,setParticipantInitiative,editParticipantDetails,activeParticipant,normalizeEncounter}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 let s=addParticipants(createEmptyEncounter(),[{name:"B",type:"pc",initiative:10,tieBreaker:99,conditions:[],notes:"keep"},{name:"A",type:"npc",initiative:10,conditions:[]}]);
 assert.deepEqual(s.participants.map(p=>p.name),["A","B"]);
 s=startCombat(s);s=stepEncounter(s,1);
 const id=activeParticipant(s).id;
 s=setParticipantInitiative(s,id,20);
 assert.equal(activeParticipant(s).id,id);assert.equal(s.participants[0].notes,"keep");
 s=editParticipantDetails(s,id,{name:"B updated",notes:"new"});
 assert.equal(s.participants[0].initiative,20);assert.equal(s.participants[0].notes,"new");
 assert.equal(setParticipantInitiative(s,id,NaN),s);
 assert.equal(setParticipantInitiative(s,id,20),s);
 assert.equal(normalizeEncounter(s).participants[0].tieBreaker,undefined);
});

test("initiative mirrors every Stat Tracker type and migrates legacy aliases",async()=>{
 const {addParticipants,normalizeParticipantType,reconcileParticipantTypes,activeParticipant,startCombat}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 for(const type of ["pc","npc","enemy","mount","object","trap","familiar","other"])assert.equal(normalizeParticipantType(type),type);
 assert.equal(normalizeParticipantType("creature"),"enemy");assert.equal(normalizeParticipantType("hazard"),"trap");assert.equal(normalizeParticipantType("unknown"),"other");
 let s=startCombat(addParticipants(createEmptyEncounter(),[{sourceItemId:"token",name:"A",type:"pc",initiative:10,conditions:[]}]));
 const id=activeParticipant(s).id;
 s=reconcileParticipantTypes(s,new Map([["token","mount"]]));
 assert.equal(activeParticipant(s).id,id);assert.equal(s.participants[0].type,"mount");
 assert.equal(reconcileParticipantTypes(s,new Map([["token","mount"]])),s);
});

test("initiative groups share a score and consecutive turns, with individual and collective activation",async()=>{
 const {addParticipants,startCombat,stepEncounter,setParticipantInitiative,activeParticipant,setGroupActive,visibleParticipants,removeUntrackedParticipants,assignParticipantGroup}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const make=(name,initiative,groupId)=>({name,initiative,groupId,groupName:groupId?"Bandits":undefined,type:"enemy",conditions:[],sourceItemId:name});
 let s=startCombat(addParticipants(createEmptyEncounter(),[make("Z",20,"g"),make("B",5,"g"),make("Solo",20,undefined)]));
 assert.deepEqual(s.participants.map(p=>p.name),["B","Z","Solo"]);
 assert.deepEqual(s.participants.map(p=>p.initiative),[20,20,20]);
 s=stepEncounter(s,1);const id=activeParticipant(s).id;
 assert.equal(activeParticipant(s).name,"Z");
 s=setParticipantInitiative(s,id,30);assert.equal(activeParticipant(s).id,id);assert.deepEqual(s.participants.map(p=>p.initiative),[30,30,20]);
 s=setGroupActive(s,"g",false);assert.equal(activeParticipant(s).name,"Solo");assert.deepEqual(visibleParticipants(s,false).map(p=>p.name),["Solo"]);
 s=setGroupActive(s,"g",true);assert.equal(visibleParticipants(s,false).length,3);
 s=removeUntrackedParticipants(s,new Set(["Z"]));assert.deepEqual(s.participants.map(p=>p.name),["B","Solo"]);
 const solo=s.participants.find(p=>p.name==="Solo");
 s=assignParticipantGroup(s,{...make("Solo",1,"g"),isActive:true});assert.equal(s.participants.find(p=>p.id===solo.id).initiative,30);
});
test("initiative token profile and map visibility preserve previously hidden tokens",async()=>{
 const {INITIATIVE_PROFILE_KEY,readInitiativeProfile,profileForParticipant,initiativeVisibility}=await import("../src/features/initiative/services/initiativeTokenProfile.ts");
 const p={name:"A",initiative:12,notes:"note",groupId:"g",groupName:"G",isActive:false,isHiddenFromPlayers:false};
 assert.deepEqual(readInitiativeProfile({[INITIATIVE_PROFILE_KEY]:profileForParticipant(p)}),p);
 assert.deepEqual(initiativeVisibility(true,undefined,true),{visible:false,marker:true});
 assert.deepEqual(initiativeVisibility(false,true,false),{visible:true,marker:undefined});
 assert.deepEqual(initiativeVisibility(false,undefined,true),{visible:false,marker:false});
 assert.deepEqual(initiativeVisibility(false,false,false),{visible:false,marker:undefined});
});

test("end combat removes only defeated participants and retains living groups and inactive reinforcements",async()=>{
 const {addParticipants,startCombat,endCombat,isCombatActive,reconcileDefeated,stepEncounter}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const make=(name,initiative,extra={})=>({name,initiative,sourceItemId:name,type:"enemy",conditions:[],...extra});
 let s=startCombat(addParticipants(createEmptyEncounter(),[make("Solo",25),make("Dead",20,{groupId:"g",groupName:"Group"}),make("Alive",20,{groupId:"g",groupName:"Group",notes:"keep"}),make("Staged",10,{isActive:false}),make("No HP tracker",5)]));
 s=reconcileDefeated(s,new Map([["Dead",true],["Alive",false]]));
 s=stepEncounter(s,1);
 const ended=endCombat(s);
 assert.equal(ended.id,s.id);assert.equal(isCombatActive(ended),false);assert.equal(ended.round,1);
 assert.deepEqual(ended.participants.map(p=>p.name),["Solo","Alive","Staged","No HP tracker"]);
 assert.equal(ended.participants.find(p=>p.name==="Alive").groupId,"g");
 assert.equal(ended.participants.find(p=>p.name==="Alive").notes,"keep");
 assert.equal(ended.participants.find(p=>p.name==="Staged").isActive,false);
 const restarted=startCombat(ended);assert.notEqual(restarted.id,ended.id);assert.equal(restarted.round,1);assert.deepEqual(restarted.participants.map(p=>p.id),ended.participants.map(p=>p.id));
});

test("initiative presentation identifies actual turns and protects hidden tokens",async()=>{
 const {addParticipants,startCombat,stepEncounter,setParticipantInitiative,endCombat}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const {initiativeTurnKey,canPresentTurn,centeredViewportPosition}=await import("../src/features/initiative/services/initiativeTurnPresentationModel.ts");
 const input={name:"A",type:"pc",initiative:15,sourceItemId:"token",conditions:[]};
 const prepared=addParticipants(createEmptyEncounter(),[input]);
 assert.equal(initiativeTurnKey(prepared),null);
 const s=startCombat(prepared),key=initiativeTurnKey(s),p=s.participants[0];
 assert.ok(key);assert.equal(initiativeTurnKey(setParticipantInitiative(s,p.id,17)),key);
 assert.notEqual(initiativeTurnKey(stepEncounter(s,1)),key);
 assert.equal(initiativeTurnKey(endCombat(s)),null);
 assert.equal(canPresentTurn(p,false,{visible:true}),true);
 assert.equal(canPresentTurn(p,false,undefined),false);
 assert.equal(canPresentTurn(p,false,{visible:false}),false);
 assert.equal(canPresentTurn({...p,isHiddenFromPlayers:true},false,{visible:true}),false);
 assert.equal(canPresentTurn({...p,isHiddenFromPlayers:true},true,{visible:false}),true);
 assert.equal(canPresentTurn({...p,isActive:false},true,{visible:true}),false);
 assert.deepEqual(centeredViewportPosition({x:50,y:-40},{x:350,y:180},1000,600),{x:200,y:80});
});


test("range distance converts both scale systems, handles invalid scales and pixel presets",async()=>{
 const {parseGridScale,unitToPixels,formatDistance}=await import("../src/features/range/services/rangeUnits.ts");
 const {createMeasurement}=await import("../src/features/range/services/rangeGeometry.ts");
 const origin={id:"a",itemId:"a",name:"A",center:{x:0,y:0},bounds:{minX:-50,maxX:50,minY:-50,maxY:50,width:100,height:100}};
 const target={id:"b",itemId:"b",name:"B",center:{x:300,y:400},bounds:{minX:250,maxX:350,minY:350,maxY:450,width:100,height:100}};
 const preset={id:"p",name:"Test",unit:"meters",value:7.62,isDefault:false};
 const prefs={measurementMode:"center-to-center",defaultUnit:"grid",presets:[preset],selectedPresetId:"p"};
 const grid={dpi:100,rawScale:"5 ft"};
 const m=createMeasurement(origin,target,grid,prefs);
 assert.equal(m.distancePixels,500);assert.equal(m.distanceGrid,5);assert.equal(m.distanceFeet,25);
 assert.ok(Math.abs(m.distanceMeters-7.62)<1e-8);assert.equal(m.status,"in-range");
 assert.ok(Math.abs(unitToPixels(25,"feet",{dpi:100,rawScale:"1.524 m"})-500)<1e-8);
 assert.equal(parseGridScale("0 ft").unit,"unknown");
 assert.equal(parseGridScale("1,5 m").value,1.5);
 assert.equal(createMeasurement(origin,target,{},prefs).distanceGrid,undefined);
 assert.equal(createMeasurement(origin,target,{},prefs).status,"unknown");
 assert.equal(formatDistance(createMeasurement(origin,target,{},prefs),"grid"),"—");
 assert.equal(createMeasurement(origin,target,{}, {...prefs,rangeOverride:500,rangeOverrideUnit:"pixels"}).status,"in-range");
 const edge=createMeasurement(origin,target,grid,{...prefs,measurementMode:"edge-to-edge"});
 assert.ok(Math.abs(edge.distancePixels-Math.hypot(200,300))<1e-8);
 assert.equal(createMeasurement(origin,{...target,bounds:undefined},grid,{...prefs,measurementMode:"edge-to-edge"}).status,"unknown");
 assert.equal(createMeasurement(origin,target,grid,{...prefs,rangeOverride:0,rangeOverrideUnit:"pixels"}).status,"out-of-range");
});
test("range movement budget accounts for actions, terrain, remaining distance and unknown units",async()=>{
 const {movementBudget,movementResult}=await import("../src/features/range/services/rangeMovement.ts");
 const m={distancePixels:500,distanceGrid:5,distanceFeet:25,distanceMeters:7.62};
 assert.equal(movementBudget(6,2),12);assert.equal(movementBudget(6,4),undefined);
 assert.deepEqual(movementResult(m,"grid",6,2,2),{distance:5,budget:12,cost:10,remaining:2,reachable:true,requiredActions:2});
 assert.equal(movementResult(m,"grid",6,1,2).remaining,-4);
 assert.equal(movementResult(m,"grid",6,1,2).reachable,false);
 assert.equal(movementResult({...m,distanceFeet:undefined},"feet",25,1,1),undefined);
 assert.equal(movementResult({...m,usedCenterFallback:true},"grid",6,1,1),undefined);
 assert.equal(movementResult({...m,distanceGrid:0},"grid",0,1,1).requiredActions,0);
});
test("range selection never measures the origin as a target",async()=>{
 const {currentRangeSelection}=await import("../src/features/range/services/rangeSelectionMemory.ts");
 const a={id:"a"},b={id:"b"};assert.deepEqual(currentRangeSelection([a,b],"a",["a","b"]),{origin:a,targets:[b]});
});


test("range token profile persists independently across copies and computes three cumulative radii",async()=>{
 const {RANGE_TOKEN_PROFILE_KEY,readRangeTokenProfile,movementRadii,selectedRangeOrigin}=await import("../src/features/range/services/rangeTokenProfile.ts");
 const defaults=readRangeTokenProfile({});
 assert.equal(defaults.speed,6);assert.equal(defaults.circles,false);
 const data={speed:25,movementUnit:"feet",terrain:2,circles:true,ribbon:true,ribbonPoint:{x:123,y:-456},distances:true,arrows:false,distanceUnit:"meters",mode:"edge-to-edge",originAt:1234,target:false,reachValue:30,reachUnit:"feet",reachObjects:[{id:"builtin-fist",name:"Poing",meters:"contact",description:"",show:false}]};
 const meta={[RANGE_TOKEN_PROFILE_KEY]:data};
 const copied=JSON.parse(JSON.stringify(meta));
 assert.deepEqual(readRangeTokenProfile(copied),data);
 const changed=readRangeTokenProfile({[RANGE_TOKEN_PROFILE_KEY]:{...copied[RANGE_TOKEN_PROFILE_KEY],speed:10}});
 assert.equal(changed.speed,10);assert.equal(readRangeTokenProfile(meta).speed,25);
 assert.deepEqual(movementRadii(data,{dpi:100,rawScale:"5 ft"}),[250,500,750]);
 assert.deepEqual(movementRadii(data,{dpi:100,rawScale:""}),[]);
 assert.deepEqual(movementRadii({...data,speed:0},{dpi:100,rawScale:"5 ft"}),[]);
 assert.deepEqual(movementRadii({...data,speed:6,movementUnit:"grid",terrain:3},{dpi:100}),[200,400,600]);
 assert.equal(selectedRangeOrigin([{id:"a",metadata:meta},{id:"b",metadata:{[RANGE_TOKEN_PROFILE_KEY]:{...data,originAt:1235}}}]).id,"b");
 assert.equal(selectedRangeOrigin([{id:"b",metadata:meta},{id:"a",metadata:copied}]).id,"a");
 assert.equal(selectedRangeOrigin([{id:"a",metadata:{}}]),undefined);
 assert.equal(readRangeTokenProfile({[RANGE_TOKEN_PROFILE_KEY]:{speed:-1,terrain:4,ribbonPoint:{x:0,y:Infinity}}}).ribbonPoint,undefined);
});

test("range membership follows initiative instead of Stats and respects visibility",async()=>{
 const {rangeParticipantMap,rangeParticipantListed,rangeParticipantVisible,uniqueArrowOwner}=await import("../src/features/range/services/rangeInitiativeMembership.ts");
 const state={participants:[{sourceItemId:"solo",isActive:true,isHiddenFromPlayers:false},{sourceItemId:"staged",isActive:false,isHiddenFromPlayers:false},{sourceItemId:"hidden",isActive:true,isHiddenFromPlayers:true},{id:"manual"}]};
 const members=rangeParticipantMap(state);
 assert.deepEqual([...members.keys()],["solo","staged","hidden"]);
 assert.equal(rangeParticipantListed(members.get("stats-only"),true,true),false);
 assert.equal(rangeParticipantListed(members.get("staged"),false,true),true);
 assert.equal(rangeParticipantListed(members.get("staged"),true,false),false);
 assert.equal(rangeParticipantVisible(members.get("solo"),true,false),true);
 assert.equal(rangeParticipantVisible(members.get("solo"),false,true),false);
 assert.equal(rangeParticipantVisible(members.get("hidden"),true,false),false);
 assert.equal(rangeParticipantVisible(members.get("staged"),true,true),false);
 assert.equal(rangeParticipantMap({participants:[]}).has("solo"),false);
 assert.equal(uniqueArrowOwner("a","b",true),true);
 assert.equal(uniqueArrowOwner("b","a",true),false);
 assert.equal(uniqueArrowOwner("b","a",false),true);
});
test("range arrows have central labels, one or two heads and safe zero-length geometry",async()=>{
 const {arrowGeometry}=await import("../src/features/range/services/rangeArrowGeometry.ts");
 const a={x:10,y:20},b={x:110,y:20};
 const single=arrowGeometry(a,b,20,false);
 assert.deepEqual(single.mid,{x:60,y:20});
 assert.equal(single.segments.length,3);assert.deepEqual(single.segments[0],[a,b]);
 const double=arrowGeometry(a,b,20,true);assert.equal(double.segments.length,5);
 assert.equal(arrowGeometry(a,a,20,true).segments.length,0);
 assert.ok(arrowGeometry(a,{x:11,y:20},20,true).segments.flat().every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
 const {readRangeTokenProfile,RANGE_TOKEN_PROFILE_KEY}=await import("../src/features/range/services/rangeTokenProfile.ts");
 assert.equal(readRangeTokenProfile({}).arrows,false);
 assert.equal(readRangeTokenProfile({[RANGE_TOKEN_PROFILE_KEY]:{arrows:true}}).arrows,true);
});

test("reach presets normalize categories, preserve equipped snapshots and always include the fist",async()=>{
 const {normalizeReachLibrary,normalizeEquippedReach,FIST}=await import("../src/features/range/services/reachModel.ts");
 const object={id:"bow",name:"Arc",meters:18,description:"Test"};
 const categories=normalizeReachLibrary([{id:"weapons",name:"Armes",objects:[object,{...object,meters:20},{id:"bad",name:"Bad",meters:0}]}]);
 assert.equal(categories.length,1);assert.deepEqual(categories[0].objects,[object]);
 const equipped=normalizeEquippedReach([{...object,show:true}]);
 assert.deepEqual(equipped,[FIST,{...object,show:true}]);
 assert.deepEqual(normalizeEquippedReach(JSON.parse(JSON.stringify(equipped))),equipped);
 const modified=normalizeReachLibrary([{...categories[0],objects:[{...object,meters:24}]}]);
 assert.equal(modified[0].objects[0].meters,24);assert.equal(equipped[1].meters,18);
 assert.deepEqual(normalizeEquippedReach([{...FIST,show:true}]),[{...FIST,show:true}]);
 assert.deepEqual(normalizeEquippedReach([]),[FIST]);
});
test("reach factors use six PF2e increments, exact boundaries and one-cell contact",async()=>{
 const {reachFactors,classifyReach,FIST}=await import("../src/features/range/services/reachModel.ts");
 const grid={dpi:150,rawScale:"1.5m"},obj={id:"bow",name:"Arc",meters:9,description:""};
 const factors=reachFactors(obj,grid);
 assert.deepEqual(factors.map(f=>f.penalty),[0,-2,-4,-6,-8,-10]);
 assert.deepEqual(factors.map(f=>f.radius),[900,1800,2700,3600,4500,5400]);
 assert.equal(classifyReach(obj,{distancePixels:900},grid).penalty,0);
 assert.equal(classifyReach(obj,{distancePixels:900.01},grid).penalty,-2);
 assert.equal(classifyReach(obj,{distancePixels:5400},grid).penalty,-10);
 assert.equal(classifyReach(obj,{distancePixels:5400.01},grid).status,"out-of-range");
 assert.equal(classifyReach(FIST,{distancePixels:150},{dpi:150,rawScale:"5 ft"}).penalty,0);
 assert.equal(classifyReach(FIST,{distancePixels:151},grid).status,"out-of-range");
 assert.equal(reachFactors(FIST,grid).length,1);
 assert.equal(classifyReach(obj,{distancePixels:10},{dpi:150}).status,"unknown");
});

test("range turn focus and overrides follow the active participant without changing token defaults",async()=>{
 const {addParticipants,startCombat,stepEncounter,endCombat}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const {initiativeTurnKey}=await import("../src/features/initiative/services/initiativeTurnPresentationModel.ts");
 const {activeRangeTokenId,patchTurnRange,clearChangedTurnRange,effectiveRangeProfile,defaultRibbonSource,readTurnRange}=await import("../src/features/range/services/rangeTurnModel.ts");
 const {readRangeTokenProfile}=await import("../src/features/range/services/rangeTokenProfile.ts");
 const prepared=addParticipants(createEmptyEncounter(),[{name:"A",type:"pc",sourceItemId:"a",initiative:20,conditions:[]},{name:"B",type:"enemy",sourceItemId:"b",initiative:10,conditions:[]}]);
 const items=[{id:"a"},{id:"b"}],base=readRangeTokenProfile({});
 assert.equal(activeRangeTokenId(prepared),undefined);
 assert.equal(defaultRibbonSource(items,prepared,{tokenId:"b",turnKey:""},undefined,items[0]).id,"b");
 const s=startCombat(prepared),key=initiativeTurnKey(s);
 assert.equal(activeRangeTokenId(s),"a");
 assert.equal(defaultRibbonSource(items,s,{tokenId:"b",turnKey:""},items[1],items[1]).id,"a");
 assert.equal(defaultRibbonSource(items,s,{tokenId:"b",turnKey:key},undefined,undefined).id,"b");
 assert.equal(defaultRibbonSource([items[1]],s,undefined,items[1],items[1]),undefined);
 assert.equal(patchTurnRange(s,"stale","a",{arrows:true}),s);
 assert.equal(patchTurnRange(s,key,"b",{arrows:true}),s);
 const changed=patchTurnRange(s,key,"a",{arrows:true,circles:true,reachId:"builtin-fist"});
 const p=effectiveRangeProfile(base,changed,"a");
 assert.equal(p.arrows,true);assert.equal(p.circles,true);assert.equal(p.reachObjects[0].show,true);
 assert.equal(base.arrows,false);assert.equal(base.circles,false);assert.equal(base.reachObjects[0].show,false);
 assert.equal(effectiveRangeProfile(base,changed,"b"),base);
 const hidden=patchTurnRange(changed,key,"a",{reachId:null});
 assert.equal(effectiveRangeProfile(base,hidden,"a").reachObjects[0].show,false);
 const next=clearChangedTurnRange(changed,stepEncounter(changed,1));
 assert.equal(activeRangeTokenId(next),"b");assert.equal(readTurnRange(next),undefined);assert.equal(next.turnRange,undefined);
 const back=clearChangedTurnRange(next,stepEncounter(next,-1));
 assert.equal(activeRangeTokenId(back),"a");assert.equal(readTurnRange(back),undefined);
 assert.equal(clearChangedTurnRange(changed,endCombat(changed)).turnRange,undefined);
});

test("shared reach results exclude source, sort distances and classify selected object consistently",async()=>{
 const {reachTargetMeasurements,reachTargetRows}=await import("../src/features/range/services/reachTargetResults.ts");
 const {FIST}=await import("../src/features/range/services/reachModel.ts");
 const grid={dpi:150,rawScale:"1.5m"};
 const token=(id,x)=>({id,itemId:id,name:id,center:{x,y:0}});
 const source=token("source",0),near=token("near",150),medium=token("medium",1800),far=token("far",5500);
 const m=reachTargetMeasurements(source,[far,source,medium,near],grid);
 assert.deepEqual(m.map(x=>x.target.itemId),["near","medium","far"]);
 assert.deepEqual(m.map(x=>x.distanceMeters),[1.5,18,55]);
 const rows=reachTargetRows({id:"bow",name:"Arc",meters:9,description:""},m,grid);
 assert.equal(rows[0].result.penalty,0);assert.equal(rows[1].result.penalty,-2);assert.equal(rows[2].result.status,"out-of-range");
 assert.deepEqual(reachTargetRows(FIST,m,grid).map(r=>r.result.status),["in-range","out-of-range","out-of-range"]);
 assert.equal(reachTargetRows({id:"bow",name:"Arc",meters:9,description:""},m,{dpi:150})[0].result.status,"unknown");
 assert.deepEqual(reachTargetMeasurements(undefined,[near],grid),[]);
});

test("public tactical sources are visible PCs only, while targets may include visible enemies",async()=>{
 const {rangeSourceVisible,rangeParticipantVisible,uniqueArrowOwner}=await import("../src/features/range/services/rangeInitiativeMembership.ts");
 const pc={type:"pc",isActive:true,isHiddenFromPlayers:false};
 const enemy={...pc,type:"enemy"},npc={...pc,type:"npc"};
 assert.equal(rangeSourceVisible(pc,true,false),true);
 assert.equal(rangeSourceVisible(enemy,true,false),false);
 assert.equal(rangeSourceVisible(npc,true,false),false);
 assert.equal(rangeSourceVisible(enemy,true,true),true);
 assert.equal(rangeSourceVisible({...pc,isHiddenFromPlayers:true},true,false),false);
 assert.equal(rangeSourceVisible({...pc,isHiddenFromPlayers:true},true,true),true);
 assert.equal(rangeSourceVisible({...pc,isActive:false},true,false),false);
 assert.equal(rangeSourceVisible(pc,false,false),false);
 assert.equal(rangeSourceVisible(undefined,true,false),false);
 assert.equal(rangeParticipantVisible(enemy,true,false),true);
 assert.equal(rangeParticipantVisible({...enemy,isHiddenFromPlayers:true},true,false),false);
 // A lexically earlier private source with arrows enabled cannot suppress the player's PC arrow.
 assert.equal(uniqueArrowOwner("z-pc","a-enemy",rangeSourceVisible(enemy,true,false)),true);
 assert.equal(uniqueArrowOwner("z-pc","a-pc",rangeSourceVisible(pc,true,false)),false);
});

test("range controls are limited to the assigned player and visible active participants",async()=>{
 const {canControlRangePolicy}=await import("../src/features/range/services/rangeControlPolicy.ts");
 const p={isActive:true,isHiddenFromPlayers:false};
 assert.equal(canControlRangePolicy(false,"a","a",true,p),true);
 assert.equal(canControlRangePolicy(false,"a","b",true,p),false);
 assert.equal(canControlRangePolicy(false,undefined,undefined,true,p),false);
 assert.equal(canControlRangePolicy(false,"a","a",false,p),false);
 assert.equal(canControlRangePolicy(false,"a","a",true,{...p,isActive:false}),false);
 assert.equal(canControlRangePolicy(false,"a","a",true,{...p,isHiddenFromPlayers:true}),false);
 assert.equal(canControlRangePolicy(true,undefined,undefined,true,p),true);
 assert.equal(canControlRangePolicy(true,undefined,undefined,true,undefined),false);
});
test("Stats edit permission requires matching assigned ID even with identical names",async()=>{
 const {canViewerEditTracker}=await import("../src/features/stats/services/statPermissions.ts");
 const token={assignedPlayerId:"a",assignedPlayerName:"Alex"},tracker={canPlayerEdit:true};
 assert.equal(canViewerEditTracker(token,tracker,{role:"player",playerId:"a",playerName:"Other"}),true);
 assert.equal(canViewerEditTracker(token,tracker,{role:"player",playerId:"b",playerName:"Alex"}),false);
 assert.equal(canViewerEditTracker(token,{canPlayerEdit:false},{role:"player",playerId:"a"}),false);
 assert.equal(canViewerEditTracker(token,{canPlayerEdit:false},{role:"gm"}),true);
});
test("token-local turn controls are shared and cannot follow a copied token or another turn",async()=>{
 const {addParticipants,startCombat,stepEncounter}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const {initiativeTurnKey}=await import("../src/features/initiative/services/initiativeTurnPresentationModel.ts");
 const {effectiveRangeProfile,patchTurnRange}=await import("../src/features/range/services/rangeTurnModel.ts");
 const {readRangeTokenProfile,RANGE_TOKEN_PROFILE_KEY}=await import("../src/features/range/services/rangeTokenProfile.ts");
 const state=startCombat(addParticipants(createEmptyEncounter(),[{name:"A",type:"pc",sourceItemId:"a",initiative:20,conditions:[]},{name:"B",type:"pc",sourceItemId:"b",initiative:10,conditions:[]}]));
 const key=initiativeTurnKey(state);
 const profile=readRangeTokenProfile({[RANGE_TOKEN_PROFILE_KEY]:{turnControls:{key,sourceItemId:"a",arrows:true,reachId:"builtin-fist"}}});
 assert.equal(effectiveRangeProfile(profile,state,"a").arrows,true);
 assert.equal(effectiveRangeProfile(profile,state,"a").reachObjects[0].show,true);
 assert.equal(effectiveRangeProfile(profile,state,"b").arrows,false);
 assert.equal(effectiveRangeProfile(profile,stepEncounter(state,1),"a").arrows,false);
 const legacy=patchTurnRange(state,key,"a",{circles:true,arrows:false});
 assert.equal(effectiveRangeProfile(profile,legacy,"a").arrows,true);
 assert.equal(effectiveRangeProfile(profile,legacy,"a").circles,true);
});


test("room Stats publication ignores timestamps, order and undefined but preserves real edits",async()=>{
 const {shouldPublishStats}=await import("../src/features/stats/services/statSyncPolicy.ts");
 const current={id:"room",updatedAt:"a",tokens:[],presets:{pc:[{name:"PV",current:10}]},groups:[]};
 const echo={groups:[],presets:{pc:[{current:10,name:"PV",extra:undefined}]},tokens:[],updatedAt:"b",id:"room"};
 assert.equal(shouldPublishStats(current,echo),false);
 assert.equal(shouldPublishStats(current,{...echo,presets:{pc:[{name:"PV",current:9}]}}),true);
 assert.equal(shouldPublishStats(null,current),true);
 assert.equal(shouldPublishStats(current,{...echo,tokens:[{id:"x"}]}),true);
});

test("D&D movement profiles preserve PF2e and offer normal movement and Dash",async()=>{
 const {movementRadii,readRangeTokenProfile,RANGE_TOKEN_PROFILE_KEY,DND_RANGE_TOKEN_PROFILE_KEY}=await import("../src/features/range/services/rangeTokenProfile.ts");
 const grid={dpi:100,rawScale:"5 ft",gridType:"SQUARE"};
 const meta={[RANGE_TOKEN_PROFILE_KEY]:{speed:6,movementUnit:"grid",terrain:3},[DND_RANGE_TOKEN_PROFILE_KEY]:{speed:30,movementUnit:"feet",terrain:2}};
 assert.deepEqual(movementRadii(readRangeTokenProfile(meta,"DND5E"),grid,"DND5E"),[300,600]);
 assert.deepEqual(movementRadii(readRangeTokenProfile(meta),grid),[200,400,600]);
 assert.equal(readRangeTokenProfile({},"DND5E").mode,"square-grid");
 assert.equal(readRangeTokenProfile({},"DND5E").speed,30);
});
test("D&D ranged weapons have normal and long range, not PF2e penalties",async()=>{
 const {reachFactors,classifyReach,normalizeDndReach,FIST}=await import("../src/features/range/services/reachModel.ts");
 const grid={dpi:100,rawScale:"5 ft"};
 const bow={id:"bow",name:"Longbow",meters:45.72,description:"",dnd:{kind:"ranged",normalFeet:150,longFeet:600}};
 assert.deepEqual(reachFactors(bow,grid,"DND5E").map(f=>f.radius),[3000,12000]);
 assert.equal(classifyReach(bow,{distancePixels:3000},grid,"DND5E").disadvantage,false);
 assert.equal(classifyReach(bow,{distancePixels:3001},grid,"DND5E").disadvantage,true);
 assert.equal(classifyReach(bow,{distancePixels:12000},grid,"DND5E").disadvantage,true);
 assert.equal(classifyReach(bow,{distancePixels:12001},grid,"DND5E").status,"out-of-range");
 assert.equal(reachFactors(FIST,grid,"DND5E").length,1);
 assert.equal(normalizeDndReach({kind:"ranged",normalFeet:100,longFeet:50}),undefined);
 assert.equal(reachFactors({...bow,dnd:{kind:"melee",normalFeet:10}},grid,"DND5E").length,1);
});
test("D&D square grid counts diagonals and nearest occupied squares",async()=>{
 const {squareGridDistance}=await import("../src/features/range/services/rangeGeometry.ts");
 assert.equal(squareGridDistance({center:{x:0,y:0}},{center:{x:100,y:100}},100),100);
 assert.equal(squareGridDistance({center:{x:100,y:100},bounds:{minX:0,minY:0,maxX:200,maxY:200,width:200,height:200}},{center:{x:250,y:150},bounds:{minX:200,minY:100,maxX:300,maxY:200,width:100,height:100}},100),100);
});
test("D&D zero hit points and explicit defeat policy",async()=>{
 const {defeatedForRules}=await import("../src/features/initiative/services/initiativeHealth.ts");
 assert.equal(defeatedForRules(true,"pc","DND5E"),false);
 assert.equal(defeatedForRules(true,"enemy","DND5E"),true);
 assert.equal(defeatedForRules(true,"enemy","DND5E","keep"),false);
 assert.equal(defeatedForRules(false,"pc","DND5E","dead"),true);
 assert.equal(defeatedForRules(true,"pc","PF2E"),true);
});
test("D&D preset families are distinct from PF2e",async()=>{
 const {createDefaultStatTrackerPresets,createDndStatTrackerPresets,presetsForSystem,withSystemPresets}=await import("../src/features/stats/services/statPresets.ts");
 const pf=createDefaultStatTrackerPresets(),dnd=createDndStatTrackerPresets();
 const names=dnd.pc.trackers.map(t=>t.name);
 assert.ok(names.includes("Inspiration"));assert.ok(names.includes("Concentration"));assert.ok(names.includes("Dés de vie"));
 assert.ok(!names.includes("Point héroïsme"));assert.ok(!names.includes("Bouclier Solidité"));
 assert.equal(dnd.pc.trackers.find(t=>t.name==="JS contre la mort — réussites").max,3);
 const state=withSystemPresets({presets:pf},"DND5E",dnd);
 assert.equal(presetsForSystem(state,"PF2E"),pf);assert.equal(presetsForSystem(state,"DND5E"),dnd);
});

test("built-in tracker names can be translated without changing custom data",async()=>{
 const {builtinTrackerNameKey,trackerDisplayName,normalizeTrackerNameKey}=await import("../src/features/stats/services/statPresetNames.ts");
 const en=JSON.parse(readFileSync(new URL("../src/i18n/locales/en.json",import.meta.url),"utf8"));
 const t=k=>en[k]??k;
 const nameKey=builtinTrackerNameKey("PV");
 assert.equal(trackerDisplayName({name:"PV",nameKey},t),"HP");
 assert.equal(trackerDisplayName({name:"PV"},t),"PV");
 assert.equal(trackerDisplayName({name:"Ma réserve",nameKey},t),"Ma réserve");
 assert.equal(normalizeTrackerNameKey("Ma réserve",nameKey),undefined);
});

// Parity is not enough: verify the actual visible navigation labels.
test("navigation and settings use the intended French and English vocabulary",()=>{
 const fr=JSON.parse(readFileSync(new URL("../src/i18n/locales/fr.json",import.meta.url),"utf8"));
 const en=JSON.parse(readFileSync(new URL("../src/i18n/locales/en.json",import.meta.url),"utf8"));
 const keys=["dashboard.nav.dashboard","dashboard.nav.initiative","dashboard.nav.range","dashboard.nav.stats","dashboard.nav.settings","settings.workspace.general","settings.workspace.modules","settings.workspace.maintenance","dashboard.future.calendar","dashboard.future.loot-table","stats.tabs.presets"];
 assert.deepEqual(keys.map(k=>fr[k]),["Tableau de bord","Initiative","Distances","Statistiques","Paramètres","Général","Modules","Maintenance","Calendrier","Tables de butin","Modèles"]);
 assert.deepEqual(keys.map(k=>en[k]),["Dashboard","Initiative","Distance & range","Statistics","Settings","General","Modules","Maintenance","Calendar","Loot tables","Presets"]);
});

test("Calendar is an available module with independent route and locale labels",async()=>{
 const {createDefaultModuleStates,resolveAppRoute}=await import("../src/core/modules/moduleState.ts");
 const defaults=createDefaultModuleStates();assert.equal(defaults.calendar,true);assert.equal(resolveAppRoute("calendar",defaults),"calendar");assert.equal(resolveAppRoute("calendar",{...defaults,calendar:false}),"dashboard");
 const fr=JSON.parse(readFileSync(new URL("../src/i18n/locales/fr.json",import.meta.url),"utf8"));
 const en=JSON.parse(readFileSync(new URL("../src/i18n/locales/en.json",import.meta.url),"utf8"));
 assert.equal(fr["dashboard.nav.calendar"],"Calendrier");assert.equal(en["dashboard.nav.calendar"],"Calendar");const calendarKeys=Object.keys(fr).filter(k=>k.startsWith("calendarAddon.")).sort();assert.ok(calendarKeys.length>=1324);assert.deepEqual(calendarKeys,Object.keys(en).filter(k=>k.startsWith("calendarAddon.")).sort());for(const key of calendarKeys){assert.ok(typeof fr[key]==="string"&&fr[key].trim());assert.ok(typeof en[key]==="string"&&en[key].trim());}
});

test("local preset migration preserves both systems and rejects conflicting or invalid legacy data",async()=>{
 const {createDefaultStatTrackerPresets,createDndStatTrackerPresets}=await import("../src/features/stats/services/statPresets.ts");
 const {presetsFromLegacy,ensurePresetDocument,stripRoomPresets,statsPresetKey}=await import("../src/features/stats/services/statPresetDocuments.ts");
 const legacy={id:"room",tokens:[{id:"t"}],groups:[],presets:createDefaultStatTrackerPresets(),dndPresets:createDndStatTrackerPresets(),selectedTokenId:"t"};
 legacy.presets.enemy.trackers[0].name="Custom HP";legacy.dndPresets.pc.trackers[0].name="Custom DND";
 const doc=presetsFromLegacy(legacy);assert.equal(doc.presets.enemy.trackers[0].name,"Custom HP");assert.equal(doc.dndPresets.pc.trackers[0].name,"Custom DND");
 assert.deepEqual(ensurePresetDocument(doc,legacy),doc);assert.deepEqual(ensurePresetDocument(doc,stripRoomPresets(legacy)),doc);
 assert.deepEqual(stripRoomPresets(legacy),{id:"room",tokens:[{id:"t"}],groups:[]});
 assert.throws(()=>ensurePresetDocument(doc,{...legacy,presets:{}}),/statsPresetConflict/);
 assert.throws(()=>presetsFromLegacy({presets:{}}),/statsPresetInvalid/);
 assert.notEqual(statsPresetKey("room-a"),statsPresetKey("room-b"));
});

test("player mutations enforce stable identity, preserve GM conditions and reject privilege changes",async()=>{
 const {assertPlayerStatMutation,playerConditionView}=await import("../src/features/stats/services/statMutationPolicy.ts");
 const {canViewerEditTracker,filterTokensForControlViewer}=await import("../src/features/stats/services/statPermissions.ts");
 const player={role:"player",playerId:"a",playerName:"Alex"};
 const tracker={id:"hp",name:"HP",visibility:"gm",canPlayerEdit:true,current:5,max:10};
 const secret={id:"c",conditionId:"secret",visibility:"gm",note:"hidden"};
 const publicCondition={id:"p",conditionId:"public",visibility:"public"};
 const token={id:"t",assignedPlayerId:"a",assignedPlayerName:"Alex",trackers:[tracker],conditions:[secret,publicCondition],notes:"secret"};
 assert.doesNotThrow(()=>assertPlayerStatMutation(token,{...token,trackers:[{...tracker,current:4}]},player,"tracker"));
 assert.throws(()=>assertPlayerStatMutation(token,{...token,trackers:[{...tracker,visibility:"public"}]},player,"tracker"),/statsPermission/);
 assert.throws(()=>assertPlayerStatMutation(token,{...token,notes:"other"},player,"tracker"),/statsPermission/);
 assert.equal(canViewerEditTracker({...token,assignedPlayerId:undefined},tracker,player),false);
 assert.equal(canViewerEditTracker({...token,isHiddenFromPlayers:true},tracker,player),false);
 assert.deepEqual(playerConditionView(token,player).conditions.map(c=>c.id),["p"]);
 assert.equal(filterTokensForControlViewer([token],player)[0].notes,undefined);
 assert.doesNotThrow(()=>assertPlayerStatMutation(token,{...token,conditions:[secret]},player,"condition"));
 assert.throws(()=>assertPlayerStatMutation(token,{...token,conditions:[publicCondition]},player,"condition"),/statsPermission/);
 assert.throws(()=>assertPlayerStatMutation(token,{...token,conditions:[{...secret,visibility:"public"},publicCondition]},player,"condition"),/statsPermission/);
 assert.throws(()=>assertPlayerStatMutation(token,{...token,conditions:[...token.conditions,{id:"new",conditionId:"new",visibility:"gm"}]},player,"condition"),/statsPermission/);
});

test("private notes preserve immutable references, empty notes, duplicates and missing data",async()=>{
 const {resolvePrivateNote,mergePrivateNotes,readPrivateNoteRef,privateNotesKey,normalizePrivateNotes}=await import("../src/features/stats/services/statPrivateNoteModel.ts");
 const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222";
 const ref={version:1,id:a},token={privateNoteRef:ref};
 const doc=normalizePrivateNotes({version:1,notes:{[a]:"Secret"}});
 assert.deepEqual(resolvePrivateNote(token,doc),{text:"Secret",status:"ready"});
 assert.equal(resolvePrivateNote(token,undefined).status,"missing");
 assert.equal(resolvePrivateNote({...token,notes:"other"},doc).status,"conflict");
 assert.equal(resolvePrivateNote({notes:"Legacy"},doc).status,"legacy");
 const next=mergePrivateNotes(doc,{version:1,notes:{[b]:""}});
 assert.equal(resolvePrivateNote(token,next).text,"Secret");assert.equal(resolvePrivateNote({privateNoteRef:{version:1,id:b}},next).text,"");
 assert.throws(()=>mergePrivateNotes(doc,{version:1,notes:{[a]:"overwrite"}}),/privateNotesConflict/);
 assert.equal(readPrivateNoteRef({version:1,id:"bad"}),undefined);assert.notEqual(privateNotesKey("a"),privateNotesKey("b"));
});

test("canonical stat vitals reject ambiguous roles and clamp values without exposing exact enemy health",async()=>{
 const {readStatVitals,qualitativeHealth}=await import("../src/features/stats/services/statVitals.ts");
 const {projectParticipantVitals}=await import("../src/features/initiative/services/initiativeHealth.ts");
 const hp={semanticRole:"hp",visualType:"bar",current:150,max:100},ac={semanticRole:"ac",visualType:"counter",value:17},temp={semanticRole:"tempHp",visualType:"readonly",value:0};
 assert.deepEqual(readStatVitals([hp,ac,temp]),{hp:{current:100,max:100},ac:17,tempHp:0});
 assert.equal(readStatVitals([hp,hp,hp]).hp,undefined);
 assert.equal(readStatVitals([{...hp,max:0}]).hp,undefined);
 assert.equal(readStatVitals([{...hp,current:NaN}]).hp,undefined);
 assert.equal(readStatVitals([{...hp,current:-10}]).hp.current,0);
 assert.equal(qualitativeHealth(readStatVitals([hp])),"healthy");
 assert.deepEqual(projectParticipantVitals(readStatVitals([hp,ac,temp]),"enemy",false),{kind:"qualitative",health:"healthy"});
});
test("encounter health snapshot preserves unavailable items, applies type changes and DND zero-HP rules",async()=>{
 const {reconcileEncounterWithProfiles}=await import("../src/features/initiative/services/initiativeHealthReconcile.ts");
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const {addParticipants}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 let s=addParticipants(createEmptyEncounter(),["pc","enemy","missing","removed"].map((id,i)=>({name:id,type:"enemy",sourceItemId:id,initiative:20-i,conditions:[]})));
 const profiles=new Map([["pc",{tracked:true,type:"pc",vitals:{hp:{current:0,max:10}}}],["enemy",{tracked:true,type:"enemy",vitals:{hp:{current:0,max:10}}}],["removed",{tracked:false,vitals:{}}]]);
 const dnd=reconcileEncounterWithProfiles(s,"DND5E",profiles);
 assert.equal(dnd.participants.find(p=>p.sourceItemId==="pc").type,"pc");
 assert.equal(dnd.participants.find(p=>p.sourceItemId==="pc").isDefeated,false);
 assert.equal(dnd.participants.find(p=>p.sourceItemId==="enemy").isDefeated,true);
 assert.ok(dnd.participants.some(p=>p.sourceItemId==="missing"));
 assert.ok(!dnd.participants.some(p=>p.sourceItemId==="removed"));
 assert.equal(reconcileEncounterWithProfiles(dnd,"DND5E",profiles),dnd);
 assert.equal(reconcileEncounterWithProfiles(s,"PF2E",profiles).participants.find(p=>p.sourceItemId==="pc").isDefeated,true);
});
test("condition duration reconciliation leaves unrelated fields intact and is a no-op on unchanged round",async()=>{
 const {reconcileTokenConditionsForEncounter}=await import("../src/features/stats/services/statConditionDurationModel.ts");
 const encounter={id:"fight",round:3,combatActive:true,participants:[]};
 const permanent={id:"p",conditionId:"prone",durationType:"manual",visibility:"gm"};
 const timed={id:"t",conditionId:"frightened",durationType:"rounds",durationValue:2,remainingRounds:2};
 const token={id:"t",notes:"GM",privateNoteRef:{version:1,id:"note"},trackers:[{id:"hp",current:15}],conditions:[permanent,timed]};
 assert.equal(reconcileTokenConditionsForEncounter(token,encounter,false),null);
 const bound=reconcileTokenConditionsForEncounter(token,encounter,true);
 assert.equal(bound.conditions[1].initiativeExpiresAtRound,5);
 assert.equal(bound.trackers,token.trackers);assert.equal(bound.privateNoteRef,token.privateNoteRef);
 assert.equal(reconcileTokenConditionsForEncounter(bound,encounter,true),null);
 const round4=reconcileTokenConditionsForEncounter(bound,{...encounter,round:4},true);
 assert.equal(round4.conditions[1].remainingRounds,1);
 const expired=reconcileTokenConditionsForEncounter(round4,{...encounter,round:5},true);
 assert.deepEqual(expired.conditions,[permanent]);
});
test("initiative mutations reuse a scene snapshot and durations write bounded condition-only patches",()=>{
 const scene=readFileSync(new URL("../src/features/initiative/services/initiativeStorage.ts",import.meta.url),"utf8");
 assert.equal((scene.match(/await readInitiativeSceneSnapshot\(\)/g)||[]).length,1);
 assert.ok(scene.includes("syncInitiativeItems(current,next,snapshot,valid)"));
 const durations=readFileSync(new URL("../src/features/stats/services/statConditionInitiativeSync.ts",import.meta.url),"utf8");
 assert.ok(durations.includes("const BATCH_SIZE=40"));
 assert.ok(durations.includes("raw.profile.conditions="));
 assert.ok(!durations.includes("updateEmbeddedStatToken("));
});

test("condition private text migration is lossless, rejects stale writes and preserves the local reference",async()=>{
 const {planConditionTextChanges,applyConditionTextChange,resolveConditionText,decodeConditionText,preserveConditionTextReferences,assertConditionTextReferences}=await import("../src/features/stats/services/statConditionPrivateText.ts");
 const ref={version:1,id:"11111111-1111-4111-8111-111111111111"};
 const raw={id:"c",conditionId:"frightened",note:"  Secret du MJ 🌙 ",source:"Piège",value:2,remainingRounds:3};
 const changes=planConditionTextChanges([raw],new Set(["c"]),()=>ref);
 assert.equal(changes.length,1);
 const doc={version:1,notes:{[ref.id]:changes[0].encoded}};
 assert.deepEqual(decodeConditionText(changes[0].encoded),{note:raw.note,source:raw.source});
 assert.equal(applyConditionTextChange({...raw,note:"edited"},changes[0]),false);
 const draft={...raw};assert.equal(applyConditionTextChange(draft,changes[0]),true);
 assert.equal(draft.note,undefined);assert.equal(draft.source,undefined);assert.equal(draft.value,2);assert.equal(draft.remainingRounds,3);
 assert.deepEqual(resolveConditionText(draft,doc),{text:{note:raw.note,source:raw.source},status:"ready"});
 assert.equal(resolveConditionText(draft,undefined).status,"missing");
 assert.deepEqual(planConditionTextChanges([draft],new Set(["c"]),()=>ref),[]);
 assert.deepEqual(planConditionTextChanges([raw,{...raw}],new Set(["c"]),()=>ref),[]);
 assert.deepEqual(planConditionTextChanges([raw],new Set(),()=>ref),[]);
 assert.doesNotThrow(()=>assertConditionTextReferences([draft],doc));
 assert.throws(()=>assertConditionTextReferences([draft],undefined),/privateNotesInvalid/);
 assert.throws(()=>assertConditionTextReferences([draft],{version:1,notes:{[ref.id]:"ordinary note"}}),/privateNotesInvalid/);
 const saved=preserveConditionTextReferences([{...raw,value:4}],[draft])[0];assert.equal(saved.note,undefined);assert.equal(saved.source,undefined);assert.equal(saved.value,4);assert.deepEqual(saved.privateTextRef,ref);
 const {assertPlayerStatMutation,playerConditionView}=await import("../src/features/stats/services/statMutationPolicy.ts");
 const token={id:"t",trackers:[],conditions:[{...draft,visibility:"public"}]};
 const player={role:"player",playerId:"p"};
 assert.throws(()=>assertPlayerStatMutation(token,{...token,conditions:[{...token.conditions[0],privateTextRef:undefined}]},player,"condition"),/statsPermission/);
 assert.equal(playerConditionView(token,player).conditions[0].privateTextRef,undefined);
});

test("overlay audience hides all graphics of hidden profiles and groups reads by physical collection",async()=>{
 const {effectiveOverlayAudience,partitionOverlayItems,conditionVisualSignature}=await import("../src/features/stats/services/statOverlayAudience.ts");
 for(const visibility of ["public","private","gm"]){
  assert.equal(effectiveOverlayAudience({isHiddenFromPlayers:true},visibility),"gm");
  assert.equal(effectiveOverlayAudience({isHiddenFromPlayers:false},visibility),visibility);
 }
 const shared=[{id:"old",visibility:"public"},{id:"bad",visibility:"gm"}],local=[{id:"p",visibility:"private"},{id:"g",visibility:"gm"},{id:"legacy",visibility:"public"}];
 assert.deepEqual(partitionOverlayItems(shared,local,x=>x.visibility),{public:shared,private:[local[0]],gm:[local[1],local[2]]});
 const token={id:"t",isHiddenFromPlayers:false,conditions:[{id:"c",conditionId:"frightened",label:"Frightened",value:2,createdAt:"a",updatedAt:"a",visibility:"public",remainingRounds:3}]};
 const signature=conditionVisualSignature(token);
 assert.equal(conditionVisualSignature({...token,conditions:[{...token.conditions[0],updatedAt:"b",remainingRounds:2,note:"secret"}]}),signature);
 assert.notEqual(conditionVisualSignature({...token,isHiddenFromPlayers:true}),signature);
 assert.notEqual(conditionVisualSignature({...token,conditions:[{...token.conditions[0],value:1}]}),signature);
 assert.notEqual(conditionVisualSignature({...token,conditions:[]}),signature);
});
test("overlay synchronization reuses physical collection snapshots",()=>{
 const dock=readFileSync(new URL("../src/features/stats/services/statDockSync.ts",import.meta.url),"utf8");
 const cond=readFileSync(new URL("../src/features/stats/services/statConditionOverlayObrSync.ts",import.meta.url),"utf8");
 assert.ok(dock.includes("replaceAudienceItems(plan.visibility, plan.items,existing[plan.visibility],valid)"));
 assert.ok(cond.includes("syncApiItems(getAudienceApi(\"public\"),token,publicItems,publicExisting,valid)"));
 assert.ok(cond.includes("token=embedded;"));
});

test("reach library migration preserves both systems, rejects loss and protects missing browser data",async()=>{
 const {reachDocumentFromLegacy,ensureReachLibraryDocument,compactReachRoom,prepareReachLibraryRestore,reachLibraryField,reachLibraryKey}=await import("../src/features/range/services/reachLibraryDocument.ts");
 const pf={id:"pf",name:"Arc",objects:[{id:"a",name:"Arc long",meters:30,description:"Équipement"}]};
 const dnd={id:"dnd",name:"Bow",objects:[{id:"b",name:"Longbow",meters:45.72,description:"",dnd:{kind:"ranged",normalFeet:150,longFeet:600}}]};
 const legacy={reachCategories:[pf],dndReachCategories:[dnd],future:{keep:true}};
 const doc=reachDocumentFromLegacy(legacy);
 assert.deepEqual(doc.reachCategories,[pf]);assert.deepEqual(doc.dndReachCategories,[dnd]);
 const compact=compactReachRoom(legacy,doc);assert.deepEqual(compact,{future:{keep:true},reachLibraryLocalVersion:1});
 assert.deepEqual(ensureReachLibraryDocument(doc,compact),doc);
 assert.throws(()=>ensureReachLibraryDocument(undefined,compact),/reachLibraryMissing/);
 assert.throws(()=>compactReachRoom({...legacy,reachCategories:[]},doc),/reachLibraryConflict/);
 assert.throws(()=>reachDocumentFromLegacy({reachCategories:[pf,pf]}),/reachLibraryInvalid/);
 assert.deepEqual(prepareReachLibraryRestore(legacy,undefined,compact),{document:doc,room:compact});
 assert.deepEqual(prepareReachLibraryRestore(compact,doc,compact),{document:doc,room:compact});
 assert.throws(()=>prepareReachLibraryRestore(compact,null,compact),/reachLibraryMissing/);
 assert.deepEqual(prepareReachLibraryRestore(null,null,compact).room,{reachLibraryLocalVersion:1});
 assert.deepEqual(prepareReachLibraryRestore(null,null,legacy).room,{reachCategories:[pf],dndReachCategories:[dnd]});
 assert.equal(reachLibraryField("PF2E"),"reachCategories");assert.equal(reachLibraryField("DND5E"),"dndReachCategories");
 assert.notEqual(reachLibraryKey("a"),reachLibraryKey("b"));
});

test("range geometry cache reuses unchanged bounds, ignores metadata, and invalidates only moved tokens",async()=>{
 const {geometryInputs,geometryInputsSignature,createRangeGeometryCache}=await import("../src/features/range/services/rangeGeometryCache.ts");
 const item=(id,x=0)=>({id,type:"IMAGE",layer:"CHARACTER",position:{x,y:0},scale:{x:1,y:1},rotation:0,visible:true,image:{url:"x",width:100,height:100},grid:{dpi:100},metadata:{}});
 const a=item("a"),b=item("b",100),c=item("c",200);
 const calls=[];
 const cache=createRangeGeometryCache(async i=>{calls.push(i.id);const x=i.position.x;return {id:i.id,itemId:i.id,name:i.id,center:{x,y:0},bounds:{minX:x-50,minY:-50,maxX:x+50,maxY:50,width:100,height:100}};});
 const before=geometryInputs([a,b,c]);
 assert.equal((await cache.resolve(before)).length,3);assert.deepEqual(calls,["a","b","c"]);
 calls.length=0;
 const changed=geometryInputs([{...a,metadata:{hp:10}},{...b,position:{x:150,y:0}},c]);
 assert.equal(geometryInputsSignature(geometryInputs([{...a,metadata:{hp:8}},b,c])),geometryInputsSignature(before));
 const updated=await cache.resolve(changed);assert.deepEqual(calls,["b"]);assert.equal(updated[1].center.x,150);
 calls.length=0;await cache.resolve(changed);assert.deepEqual(calls,[]);
 cache.clear();await cache.resolve(changed);assert.deepEqual(calls,["a","b","c"]);
 const child={...a,attachedTo:"b"};
 assert.notEqual(geometryInputs([child],[child,b])[0].key,geometryInputs([child],[child,{...b,rotation:90}])[0].key);
 assert.equal(geometryInputs([child],[child])[0].cacheable,false);
 assert.equal(geometryInputs([child],[child,{...b,attachedTo:"a"}])[0].cacheable,false);
});
test("range geometry cache never reuses a failed bounds fallback or an obsolete request",async()=>{
 const {geometryInputs,createRangeGeometryCache}=await import("../src/features/range/services/rangeGeometryCache.ts");
 const item={id:"a",type:"IMAGE",layer:"CHARACTER",position:{x:0,y:0},scale:{x:1,y:1},rotation:0,visible:true};
 const inputs=geometryInputs([item]);
 let calls=0;
 const fallback=createRangeGeometryCache(async i=>{calls++;return {id:i.id,itemId:i.id,name:i.id,center:{x:0,y:0}};});
 await fallback.resolve(inputs);await fallback.resolve(inputs);assert.equal(calls,2);
 let release,entered;
 const started=new Promise(resolve=>{entered=resolve;});
 const cache=createRangeGeometryCache(async i=>{calls++;if(calls===3){entered();await new Promise(resolve=>{release=resolve;});}
 return {id:i.id,itemId:i.id,name:i.id,center:{x:0,y:0},bounds:{minX:0,minY:0,maxX:1,maxY:1,width:1,height:1}};});
 const pending=cache.resolve(inputs);await started;cache.clear();const next=cache.resolve(inputs);release();
 assert.equal(await pending,undefined);assert.equal((await next).length,1);assert.equal(calls,4);
});
test("range geometry cache bounds simultaneous lookups and evicts nonrequested tokens",async()=>{
 const {geometryInputs,createRangeGeometryCache}=await import("../src/features/range/services/rangeGeometryCache.ts");
 const items=Array.from({length:25},(_,i)=>({id:String(i),type:"IMAGE",layer:"CHARACTER",position:{x:i,y:0},scale:{x:1,y:1},rotation:0,visible:true}));
 let concurrent=0,peak=0,calls=0;
 const cache=createRangeGeometryCache(async i=>{calls++;peak=Math.max(peak,++concurrent);await Promise.resolve();concurrent--;return {id:i.id,itemId:i.id,name:i.id,center:{x:0,y:0},bounds:{minX:0,minY:0,maxX:1,maxY:1,width:1,height:1}};},512,8);
 await cache.resolve(geometryInputs(items));assert.equal(calls,25);assert.equal(peak,8);
 await cache.resolve(geometryInputs(items.slice(0,1)));assert.equal(calls,25);
 await cache.resolve(geometryInputs(items.slice(0,2)));assert.equal(calls,26);
});

import {trackerSoundRevisions} from "../scripts/stat-sound-revisions.mjs";
test("audio revisions are content-addressed, deterministic and scoped to each file",async()=>{
 const {writeFileSync}=await import("node:fs");
 const source=mkdtempSync(join(tmpdir(),"tgm-sound-revisions-"));
 try{
  const catalog={body_heart:["a.wav"],body_shield:["b.wav"]};
  writeFileSync(join(source,"a.wav"),"first");writeFileSync(join(source,"b.wav"),"second");
  const first=trackerSoundRevisions(catalog,source);
  assert.deepEqual(trackerSoundRevisions(catalog,source),first);
  assert.match(first["body_heart-1.wav"],/^[a-f0-9]{24}$/);
  writeFileSync(join(source,"a.wav"),"changed");
  const second=trackerSoundRevisions(catalog,source);
  assert.notEqual(first["body_heart-1.wav"],second["body_heart-1.wav"]);
  assert.equal(first["body_shield-1.wav"],second["body_shield-1.wav"]);
  assert.throws(()=>trackerSoundRevisions({body_heart:["../outside.wav"]},source),/Invalid sound path/);
 }finally{rmSync(source,{recursive:true,force:true});}
});
test("all source sounds have a cache revision without changing public filenames",()=>{
 const catalog=JSON.parse(readFileSync(new URL("../src/features/stats/services/statTrackerSoundCatalog.json",import.meta.url),"utf8"));
 const revisions=trackerSoundRevisions(catalog);
 assert.equal(Object.keys(revisions).length,Object.values(catalog).flat().length);
 for(const [id,variants] of Object.entries(catalog)) for(const [i,path] of variants.entries())
  assert.match(revisions[trackerSoundFilename(id,path,i)],/^[a-f0-9]{24}$/);
});


test("bulk tracker replacement preserves token identity and independent data",async()=>{
 const {replaceTokenTrackers}=await import("../src/features/stats/services/statBulkTrackers.ts");
 const {createTrackersFromPreset,createDefaultStatTrackerPresets,createDndStatTrackerPresets}=await import("../src/features/stats/services/statPresets.ts");
 const token={id:"token",sourceItemId:"item",name:"Garde",tokenType:"npc",isTracked:true,showNameOnToken:true,groupId:"group",assignedPlayerId:"player",privateNoteRef:{id:"note"},notes:"keep",conditions:[{id:"condition",conditionId:"blinded"}],trackers:[{id:"old",name:"Old HP",current:2,max:20}],createdAt:"2026-01-01T00:00:00Z",updatedAt:"2026-01-01T00:00:00Z"};
 const cleared=replaceTokenTrackers(token,[]);
 assert.deepEqual(cleared.trackers,[]);
 assert.equal(cleared.conditions,token.conditions);
 assert.equal(cleared.isTracked,true);
 assert.equal(cleared.sourceItemId,token.sourceItemId);
 assert.equal(replaceTokenTrackers(cleared,[]),cleared);
 for(const presets of [createDefaultStatTrackerPresets(),createDndStatTrackerPresets()]){
  const trackers=createTrackersFromPreset(token.tokenType,presets).map((input,i)=>({...input,id:"fresh-"+i}));
  const replaced=replaceTokenTrackers(token,trackers);
  assert.deepEqual(replaced.trackers,trackers);
  assert.ok(replaced.trackers.every(t=>t.id!=="old"));
  const {trackers:oldTrackers,updatedAt:oldTime,...oldRest}=token;
  const {trackers:newTrackers,updatedAt:newTime,...newRest}=replaced;
  assert.deepEqual(newRest,oldRest);
 }
 assert.equal(token.trackers[0].id,"old");
});
test("native hiding disables only the hidden participant and keeps valid turns",async()=>{
 const {createEmptyEncounter}=await import("../src/features/initiative/services/initiativeParticipants.ts");
 const {addParticipants,startCombat,activeParticipant,toggleParticipant,reconcileNativeHidden}=await import("../src/features/initiative/services/initiativeEncounter.ts");
 const {reconcileEncounterWithProfiles}=await import("../src/features/initiative/services/initiativeHealthReconcile.ts");
 const {initiativeVisibility}=await import("../src/features/initiative/services/initiativeTokenProfile.ts");
 const state=startCombat(addParticipants(createEmptyEncounter(),[
  {name:"A",sourceItemId:"a",type:"enemy",initiative:20,conditions:[],groupId:"g",groupName:"G"},
  {name:"B",sourceItemId:"b",type:"enemy",initiative:20,conditions:[],groupId:"g",groupName:"G"},
  {name:"C",sourceItemId:"c",type:"pc",initiative:10,conditions:[]}
 ]));
 const first=activeParticipant(state);
 const hidden=new Set([first.sourceItemId]);
 const next=reconcileNativeHidden(state,hidden);
 assert.equal(next.participants.find(p=>p.id===first.id).isActive,false);
 assert.equal(next.participants.filter(p=>p.isActive).length,2);
 assert.notEqual(activeParticipant(next).id,first.id);
 assert.equal(reconcileNativeHidden(next,hidden),next);
 const profiles=new Map(state.participants.map(p=>[p.sourceItemId,{tracked:true,type:p.type,vitals:{},nativeHidden:hidden.has(p.sourceItemId)}]));
 const reconciled=reconcileEncounterWithProfiles(state,"PF2E",profiles);
 assert.equal(reconciled.participants.find(p=>p.id===first.id).isActive,false);
 assert.equal(reconciled.participants.find(p=>p.id===first.id).groupId,first.groupId);
 assert.deepEqual(initiativeVisibility(false,undefined,true),{visible:false,marker:false});
 assert.deepEqual(initiativeVisibility(false,false,false,true),{visible:true,marker:undefined});
 assert.deepEqual(initiativeVisibility(false,false,false),{visible:false,marker:undefined});
 const reactivated=toggleParticipant(next,first.id,"isActive");
 assert.equal(reactivated.participants.find(p=>p.id===first.id).isActive,true);
});
test("bulk actions confirm and first tracking uses the selected type",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const block=read("src/features/stats/components/StatTrackedTokenBlock.tsx");
 assert.ok(block.includes('setBulkAction("preset")'));
 assert.ok(block.includes('setBulkAction("clear")'));
 assert.ok(block.includes("await onChangeAllTrackers(token,bulkAction)"));
 assert.ok(!block.includes("setDiagnostics"));
 const hook=read("src/features/stats/hooks/useStatTrackerState.ts");
 assert.ok(hook.includes("updateEmbeddedStatToken(target.sourceItemId"));
 assert.ok(!hook.includes("getMissingPresetTrackerInputs"));
 const menu=read("src/features/token-tools/TokenToolsPopoverApp.tsx");
 assert.ok(menu.includes('setMode("stat-type")'));
 assert.ok(menu.includes("addSceneItemsToStatTracker([item],statType)"));
 const actions=read("src/features/stats/services/statContextMenuActions.ts");
 assert.ok(actions.includes("createTrackersFromPreset(tokenType,"));
 assert.ok(actions.includes('throw Error("statsTokenTypeRequired")'));
});

test("name dock supports dormant tokens without displaying saved trackers",async()=>{
 const {nameDockToken,needsNameDock}=await import("../src/features/stats/services/statNameDockModel.ts");
 const token={id:"t",name:"NPC",isTracked:false,showNameOnToken:true,trackers:[{id:"hp"}]};
 assert.equal(needsNameDock(token),true);
 assert.deepEqual(nameDockToken(token).trackers,[]);
 assert.equal(token.trackers.length,1);
 assert.equal(needsNameDock({...token,showNameOnToken:false}),false);
 const tracked={...token,isTracked:true};
 assert.equal(nameDockToken(tracked),tracked);
 assert.equal(needsNameDock({...tracked,showNameOnToken:false}),true);
});
