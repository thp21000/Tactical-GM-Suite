import {preserveRecordOrder} from "../src/features/stats/services/statUiStability.ts";
import {moveTrackerInToken} from "../src/features/stats/services/statTrackerOrder.ts";
import {barRatio, normalizeTrackerNumbers, boundedCurrent, parseInlineMath, finiteOptional} from "../src/features/stats/services/statTrackerNumbers.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {dockLayout,iconUnitCount,tokenScale,audienceOrigins,shortName,cellSize,valueGeometry,barGeometry,VALUE_ICON_RIGHT,VALUE_ICON_SLOT,BAR_ICON_RIGHT,BAR_ICON_SLOT,ICON_UNIT_GAP,ICON_UNIT_SIZE,TOGGLE_RIGHT_PADDING,estimatedTextWidth,frameInset,ROW_GAP,AUDIENCE_GAP} from "../src/features/stats/services/statDockLayout.ts";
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
 close(TOGGLE_RIGHT_PADDING,2.7);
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
test("compact value and toggle geometry follows text without empty reserved space",()=>{
 const fixed=item("ac","value",{name:"CA",visualType:"readonly",value:18});
 const counter=item("temp","value",{name:"PVT",value:2});
 const toggle=item("shield","toggle",{name:"Bouclier",enabled:true});
 for(const [tracker,gap] of [[fixed,4],[counter,3]]) {
   const g=valueGeometry(tracker);
   assert.equal(g.gap,gap);
   assert.ok(Math.abs(g.valueX-g.textX-g.nameWidth-gap)<1e-8);
   assert.ok(g.valueWidth<=36);
   assert.ok(g.valueX+g.valueWidth<g.width);
   assert.equal(cellSize(tracker,1).width,g.width);
 }
 const g=valueGeometry(toggle);
 const right=g.width-g.textX-g.nameWidth;
 assert.ok(right>=2.7-1e-8&&right<9);
 assert.equal(g.valueWidth,0);
 assert.ok(g.width<41+Math.max(42,g.nameWidth)+9);
 for(const tracker of [item("long","toggle",{name:"WWWWWWWWWWWWWWWW"}),item("neg","value",{name:"Résistance magique",value:-12345}),item("hp","bar",{name:"Points de vie max",current:1000,max:10000})]){
   const g=tracker.mode==="bar"?barGeometry(tracker):valueGeometry(tracker);
   assert.ok(g.width>g.textX+g.nameWidth);
   assert.ok(g.valueX+g.valueWidth<=g.width+1e-8);
 }
});

test("numbers 10 through 20 have safe single-line widths, including narrow digit 1",()=>{
 for(const visualType of ["readonly","counter"]) for(let value=0;value<=33;value++){
   const tracker=item("number","value",{name:"CA Bouclier",visualType,value});
   const g=valueGeometry(tracker);
   assert.ok(g.valueWidth>=String(value).length*20*.68+3);
   assert.ok(g.valueWidth>=estimatedTextWidth(String(value),20)+4);
   assert.equal(g.valueX-g.textX-g.nameWidth>0,true);
 }
 assert.equal(estimatedTextWidth("13",20),estimatedTextWidth("33",20));
});
test("measured labels use a constant gap independent of length and safety box",()=>{
 const measure=(text,size,weight)=>text.length*size*.48;
 for(const visualType of ["readonly","counter"]) for(const name of ["CA","PVT","CA Bouclier","Résistance"]){
   const tracker=item("a","value",{name,visualType,value:13});
   const g=valueGeometry(tracker,measure);
   assert.ok(Math.abs(g.valueX-g.textX-measure(g.name,17,650)-g.gap)<1e-8);
   assert.ok(g.nameBoxWidth>=g.nameWidth+4);
   const layout=dockLayout(payload([tracker]),2,measure);
   assert.deepEqual(layout.cells[0].valueGeometry,g);
 }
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
