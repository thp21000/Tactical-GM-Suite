import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join,dirname} from "node:path";
import {lightShader,lightUniformValues} from "../src/features/environment/lightShader.ts";
import {compatibleLightShader} from "../src/features/environment/compatibleLightShader.ts";
import {nativeSolarPasses,nativeDenseCompositeShader,nativeAmbientShader} from "../src/features/environment/nativeSolarPasses.ts";
import {deriveSolar,emptySolar} from "../src/features/environment/solarModel.ts";
import {protectedLightingShader} from "../src/features/environment/protectedLightingShader.ts";
import {MAX_LIGHTS,newLight,resolveLights} from "../src/features/environment/lightModel.ts";
import {GRAPHIC_PRESETS,applyGraphicPreset} from "../src/features/environment/lightGraphicPresets.ts";
import {LIGHT_FX_KINDS,budgetLightFrame} from "../src/features/environment/lightFxModel.ts";
import {withoutLightFx} from "../src/features/environment/lightRenderRecovery.ts";
import {emptyZones} from "../src/features/environment/zoneModel.ts";
const require=createRequire(join(process.env.TGM_SKSL_NODE_MODULES||process.cwd(),"package.json"));
const init=require("canvaskit-wasm");
const dir=dirname(require.resolve("canvaskit-wasm"));
const ck=await init({locateFile:file=>join(dir,file)});
const grid={dpi:100,rawScale:"5 ft"};
const base=newLight("light","Light",{kind:"fixed",x:100,y:100});
const resolve=(lights,walls=[])=>budgetLightFrame(resolveLights({v:1,lights},[],grid,walls).sources,"high",true);
function compile(name,lights,walls=[]){
 const source=protectedLightingShader(emptyZones(),resolve(lights,walls));
 let error="";
 const effect=ck.RuntimeEffect.Make(source,message=>{error+=message;});
 assert.ok(effect,name+": "+error);
 effect.delete();
 console.log("SkSL OK:",name);
}
compile("no FX",[base]);
for(const kind of LIGHT_FX_KINDS)compile(kind,[{...base,fx:{kind,enabled:true}}]);
for(const key of GRAPHIC_PRESETS)compile(key,[applyGraphicPreset(base,key,"PF2E","fr")]);
compile("four campfires",Array.from({length:4},(_,i)=>applyGraphicPreset({...base,id:"fire"+i},"campfire","PF2E","fr")));
compile("twelve emitters",Array.from({length:12},(_,i)=>({...base,id:"light"+i,fx:{kind:"embers",enabled:true}})));

for(const key of GRAPHIC_PRESETS){
 const lights=withoutLightFx([applyGraphicPreset(base,key,"PF2E","fr")]);
 compile("recovery "+key,lights);
}

const walls=[
 {a:{x:140,y:65},b:{x:140,y:115},oneSided:false},
 {a:{x:140,y:145},b:{x:140,y:200},oneSided:false},
 {a:{x:60,y:160},b:{x:140,y:160},oneSided:true}
];
for(const key of ["torch","campfire","neon","wallTorch","window","searchlight"]){
 compile("wall penumbra "+key,[applyGraphicPreset(base,key,"PF2E","fr")],walls);
}
compile("multiple wall-lit emitters",Array.from({length:4},(_,i)=>applyGraphicPreset({...base,id:"wallfire"+i},"campfire","PF2E","fr")),walls);

// Compile the normal lighting fragment in isolation as well as the
// protected path, without requiring the browser-only Owlbear SDK.
for(const key of GRAPHIC_PRESETS){
 const lights=resolve([applyGraphicPreset(base,key,"PF2E","fr")],walls);
 const code=lightShader(lights);
 const source=code.declarations+"\n"+code.functions+"\nhalf4 main(float2 coord){vec3 rgb=vec3(0.18,0.48,0.78);vec3 graded=rgb*0.4;\n"+code.apply+"\nreturn half4(half3(clamp(graded,0.0,1.0)),1.0);}";
 let error="";const effect=ck.RuntimeEffect.Make(source,message=>{error+=message;});
 assert.ok(effect,"normal optical fragment "+key+": "+error);effect.delete();
}

compile("sixteen emitters, bounded FX",Array.from({length:MAX_LIGHTS},(_,i)=>({...base,id:"expanded"+i,anchor:{kind:"fixed",x:100+i*50,y:100},fx:{kind:"embers",enabled:true}})));
compile("sixteen mixed emitters with walls",Array.from({length:MAX_LIGHTS},(_,i)=>applyGraphicPreset({...base,id:"mixed"+i,anchor:{kind:"fixed",x:100+i*50,y:100}},["torch","lantern","campfire","neon"][i%4],"PF2E","fr")),walls);

// Distant and extended sources still compile as a single pass, while
// the broad phase skips expensive paths at every non-overlapping pixel.
compile("sixteen separated lights",Array.from({length:MAX_LIGHTS},(_,i)=>applyGraphicPreset({...base,id:"far"+i,anchor:{kind:"fixed",x:100+i*3000,y:100}},["campfire","neon","searchlight","stainedGlass"][i%4],"PF2E","fr")),walls);

const denseFxWalls=Array.from({length:24},(_,i)=>({a:{x:140+i*2,y:70},b:{x:140+i*2,y:110},oneSided:i%2===0}));
compile("particle wall collision dense budget",[{...applyGraphicPreset(base,"campfire","PF2E","fr"),walls:true}],denseFxWalls);
compile("particle wall collision mixed sources",["torch","campfire","window","neon","alienSpore","lighthouse"].map((key,i)=>({...applyGraphicPreset({...base,id:"collision"+i},key,"PF2E","fr"),walls:true})),walls);


// Evaluate the actual protected shader on a known map pixel, not just
// compile it. No light sources means only the ambient scalar is required.
const ambientEffect=ck.RuntimeEffect.Make(protectedLightingShader(emptyZones(),[]));
assert.ok(ambientEffect,"ambient protected shader");
const surface=ck.MakeSurface(4,4);
assert.ok(surface,"raster surface");
const canvas=surface.getCanvas(),paint=new ck.Paint();
paint.setBlendMode(ck.BlendMode.SrcOver);
const renderAmbient=brightness=>{
 const ambientShader=ambientEffect.makeShader([brightness]);
 assert.ok(ambientShader,"ambient shader");
 canvas.clear(ck.Color(200,150,100,1));
 paint.setShader(ambientShader);
 canvas.drawRect(ck.LTRBRect(0,0,4,4),paint);
 surface.flush();
 const pixel=canvas.readPixels(1,1,{width:1,height:1,colorType:ck.ColorType.RGBA_8888,alphaType:ck.AlphaType.Unpremul,colorSpace:ck.ColorSpace.SRGB});
 paint.setShader(null);ambientShader.delete();
 assert.ok(pixel,"raster readback");
 return [...pixel.slice(0,4)];
};
const day=renderAmbient(1),dim=renderAmbient(.5),night=renderAmbient(0);
assert.ok(Math.abs(day[0]-200)<=2&&Math.abs(day[1]-150)<=2&&Math.abs(day[2]-100)<=2,"neutral daylight preserves the map");
assert.ok(night[0]>0&&night[0]<dim[0]&&dim[0]<day[0],"dark overlay cannot turn the revealed map into an opaque black cutout");
assert.ok([day,dim,night].every(p=>p[3]===255),"opaque map remains opaque");
paint.delete();surface.dispose();ambientEffect.delete();
console.log("SkSL raster OK: protected source-over ambient");

for(const key of ["torch","campfire","searchlight","lighthouse","window"]){
 const effect=ck.RuntimeEffect.Make(protectedLightingShader(emptyZones(),resolve([applyGraphicPreset(base,key,"PF2E","fr")],walls),true));
 assert.ok(effect,"bounded native fog "+key);effect.delete();
}


// Actual pixels with real emitter uniforms (not just ambient-only rendering).
// Use the runtime effect's reflected uniform order, not declaration guesses.
const safeLights=withoutLightFx(resolve([{...base,anchor:{kind:"fixed",x:32,y:32},color:"#ffcc66",intensity:100,animation:"steady",bright:1,outer:2}]));
const safeEffect=ck.RuntimeEffect.Make(compatibleLightShader(safeLights));
assert.ok(safeEffect,"compatible light shader");
const values=new Map(lightUniformValues(safeLights).map(u=>[u.name,u.value]));
values.set("solarOrigin",{x:0,y:0});values.set("time",0);
const packed=[];
for(let i=0;i<safeEffect.getUniformCount();i++){
 const name=safeEffect.getUniformName(i),v=values.get(name);
 assert.notEqual(v,undefined,"missing shader uniform "+name);
 packed.push(...(typeof v==="number"?[v]:v.z===undefined?[v.x,v.y]:[v.x,v.y,v.z]));
}
assert.equal(packed.length,safeEffect.getUniformFloatCount());
const safeShader=safeEffect.makeShader(packed),safeSurface=ck.MakeSurface(512,512);
assert.ok(safeShader&&safeSurface);
const safeCanvas=safeSurface.getCanvas(),safePaint=new ck.Paint();
safePaint.setShader(safeShader);safePaint.setBlendMode(ck.BlendMode.SrcOver);
safeCanvas.clear(ck.Color(80,80,80,1));
safeCanvas.drawRect(ck.LTRBRect(0,0,512,512),safePaint);safeSurface.flush();
const readSafe=(x,y)=>[...safeCanvas.readPixels(x,y,{width:1,height:1,colorType:ck.ColorType.RGBA_8888,alphaType:ck.AlphaType.Unpremul,colorSpace:ck.ColorSpace.SRGB})];
const center=readSafe(32,32),outside=readSafe(500,500);
assert.ok(center[0]>80&&center[0]>center[2],"actual light center is colored, not black");
assert.ok(outside.slice(0,3).every(n=>Math.abs(n-80)<=2),"outside the light the map is untouched");
assert.equal(center[3],255);assert.equal(outside[3],255);
safePaint.delete();safeShader.delete();safeSurface.dispose();safeEffect.delete();
console.log("SkSL raster OK: compatible light on actual map pixels");
for(const key of ["searchlight","lighthouse","campfire","window","neon"]){
 const effect=ck.RuntimeEffect.Make(compatibleLightShader(withoutLightFx(resolve([applyGraphicPreset(base,key,"PF2E","fr")],walls))));
 assert.ok(effect,"compatible "+key);effect.delete();
}


// Compile each preset and raster the actual planned independent map and light
// passes in layer order, using the same uniform lists as the SDK renderer.
for(const key of GRAPHIC_PRESETS){
 const lights=resolve([applyGraphicPreset(base,key,"PF2E","fr")],walls);
 const effect=ck.RuntimeEffect.Make(compatibleLightShader(lights,true));
 assert.ok(effect,"native restored "+key);effect.delete();
 const ambient=ck.RuntimeEffect.Make(nativeAmbientShader(lights));assert.ok(ambient,"ambient relief "+key);ambient.delete();
}
const area={position:{x:0,y:0},width:512,height:512,map:{min:{x:0,y:0},max:{x:400,y:400}}};
const upgradedSurface=ck.MakeSurface(512,512);
assert.ok(upgradedSurface);
const upgradedCanvas=upgradedSurface.getCanvas(),upgradedPaint=new ck.Paint();
upgradedPaint.setBlendMode(ck.BlendMode.SrcOver);
const grade={brightness:1,tint:[1,1,1],saturation:1,phase:"day",moon:0};
function renderUpgraded(grade,mode,lights=safeLights,onlyAmbient=false){
 upgradedCanvas.clear(ck.Color(80,80,80,1));
 const passes=nativeSolarPasses(area,lights,grade,mode,1).filter(pass=>!onlyAmbient||pass.uniforms.some(u=>u.name==="skyAlpha"));
 for(const pass of passes){
  const effect=ck.RuntimeEffect.Make(pass.shader);assert.ok(effect);
  const entries=new Map(pass.uniforms.map(u=>[u.name,u.value]));entries.set("time",0);
  const flat=[];
  for(let i=0;i<effect.getUniformCount();i++){
   const name=effect.getUniformName(i),v=entries.get(name);assert.notEqual(v,undefined,name);
   flat.push(...(typeof v==="number"?[v]:v.z!==undefined?[v.x,v.y,v.z]:[v.x,v.y]));
  }
  assert.equal(flat.length,effect.getUniformFloatCount());
  const shader=effect.makeShader(flat);assert.ok(shader);
  upgradedPaint.setShader(shader);
  upgradedCanvas.save();
  upgradedCanvas.translate(pass.bounded.position.x,pass.bounded.position.y);
  upgradedCanvas.drawRect(ck.LTRBRect(0,0,pass.bounded.width,pass.bounded.height),upgradedPaint);
  upgradedCanvas.restore();
  upgradedSurface.flush();upgradedPaint.setShader(null);shader.delete();effect.delete();
 }
 const pixel=(x,y)=>[...upgradedCanvas.readPixels(x,y,{width:1,height:1,colorType:ck.ColorType.RGBA_8888,alphaType:ck.AlphaType.Unpremul,colorSpace:ck.ColorSpace.SRGB})];
 return {center:pixel(32,32),near:pixel(110,32),edge:pixel(190,32),map:pixel(350,350),outside:pixel(500,500)};
}
const restoredDay=renderUpgraded(grade,"advanced"),restoredNight=renderUpgraded({...grade,brightness:0,tint:[.7,.8,1],phase:"night"},"advanced");
assert.deepEqual(restoredDay,renderUpgraded(grade,"particles"));
assert.ok(restoredDay.center[0]>80);
assert.ok(restoredDay.map.slice(0,3).every(n=>Math.abs(n-80)<=2));
assert.ok(restoredNight.map[0]>0&&restoredNight.map[0]<50&&restoredNight.map[2]>restoredNight.map[0]);
assert.ok(restoredNight.center[0]>restoredNight.map[0]);
 assert.ok(restoredNight.center.every((v,i)=>Math.abs(v-restoredDay.center[i])<=2),"fully lit pixels retain daytime texture and color");
assert.ok(restoredNight.outside.slice(0,3).every(n=>Math.abs(n-80)<=2));
const nightGrade={...grade,brightness:0,tint:[.7,.8,1],phase:"night"};
const relief=renderUpgraded(nightGrade,"advanced",safeLights,true);
assert.ok(relief.center.slice(0,3).every(n=>Math.abs(n-80)<=2),"ambient alone is transparent in strong light");
assert.ok(relief.near.slice(0,3).every(n=>Math.abs(n-80)<=2),"the whole configured bright core, not only the emitter, retains the map");
assert.ok(relief.near[0]>relief.edge[0]&&relief.edge[0]>=relief.map[0],"ambient relief fades with distance");
const medium=renderUpgraded(nightGrade,"advanced",safeLights.map(l=>({...l,intensity:70})),true);
assert.ok(medium.near.slice(0,3).every(n=>Math.abs(n-80)<=2),"a normal 70% lamp clears its bright radius");
const weak=renderUpgraded(nightGrade,"advanced",safeLights.map(l=>({...l,intensity:10})),true);
assert.ok(weak.near[0]<medium.near[0]&&weak.near[0]>weak.map[0],"weak light only partly clears ambient shade");
const off=renderUpgraded(nightGrade,"advanced",[],true);
assert.deepEqual(off.near,off.map,"no light leaves the uniform night tint");
const blockedLights=resolve([{...base,anchor:{kind:"fixed",x:32,y:32},color:"#ffcc66",intensity:100,animation:"steady",bright:1,outer:2}], [{a:{x:90,y:0},b:{x:90,y:200},oneSided:false}]);
const blocked=renderUpgraded(nightGrade,"advanced",blockedLights,true);
assert.ok(blocked.near.slice(0,3).every((n,i)=>Math.abs(n-blocked.map[i])<=2),"wall blocks ambient relief");
assert.ok(blocked.center.slice(0,3).every(n=>Math.abs(n-80)<=2),"unblocked light core remains visible");
const naturalAt=minute=>deriveSolar({...emptySolar(),mode:"manual",minute});
const golden=renderUpgraded(naturalAt(1080),"advanced"),blueHour=renderUpgraded(naturalAt(1120),"advanced"),deepNight=renderUpgraded(naturalAt(1320),"advanced");
assert.ok(golden.map[0]>golden.map[1]&&golden.map[1]>golden.map[2],"sunset warms actual map pixels");
assert.ok(blueHour.map[2]>blueHour.map[0],"blue hour cools actual map pixels");
assert.ok(deepNight.map[2]>deepNight.map[0]&&deepNight.map[0]<golden.map[0],"night is dark blue rather than gray");
for(const sample of [golden,blueHour,deepNight])assert.ok(sample.center.every((v,i)=>Math.abs(v-restoredDay.center[i])<=2),"lit core stays independent of the ambient palette");
// Actual campfire preset (including hearth, flicker, multiple FX), with
// a translated map and different bounds for light and ambient passes.
const fire=resolve([{...applyGraphicPreset(base,"campfire","PF2E","fr"),anchor:{kind:"fixed",x:32,y:32},unit:"grid",bright:1,outer:2,intensity:85}]);
assert.equal(fire.length,1);
const litFire=renderUpgraded(nightGrade,"advanced",fire,true);
assert.ok(litFire.center.slice(0,3).every(n=>Math.abs(n-80)<=2),"campfire clears the night veil even while flickering");
assert.ok(litFire.near[0]>litFire.map[0],"campfire restores the nearby map");
const shifted=fire.map(l=>({...l,position:{x:l.position.x-1600,y:l.position.y+2400}}));
const shiftedPlan={position:{x:-1600,y:2400},width:512,height:512,map:{min:{x:-1600,y:2400},max:{x:-1200,y:2800}}};
const shiftedPasses=nativeSolarPasses(shiftedPlan,shifted,nightGrade,"advanced",1);
const shiftedAmbient=shiftedPasses.find(p=>p.uniforms.some(u=>u.name==="skyAlpha"));
assert.deepEqual(shiftedAmbient.uniforms.find(u=>u.name==="solarOrigin").value,shiftedAmbient.bounded.position);
assert.deepEqual(shiftedPasses[1].uniforms.find(u=>u.name==="solarOrigin").value,shiftedPasses[1].bounded.position);
upgradedPaint.delete();upgradedSurface.dispose();
console.log("SkSL raster OK: independent native day/night and light passes");

// Actual active FX, not just a particle-capable shader with empty FX slots.
const fxFixture=resolve([{...base,anchor:{kind:"fixed",x:32,y:32},color:"#ffcc66",intensity:100,animation:"steady",bright:1,outer:2,fx:{kind:"embers",enabled:true,density:100,size:100,radius:100,intensity:100}}]);
const sampleSurface=ck.MakeSurface(256,256);
assert.ok(sampleSurface);
const sampleCanvas=sampleSurface.getCanvas(),samplePaint=new ck.Paint();
samplePaint.setBlendMode(ck.BlendMode.SrcOver);
function sampleNativeFx(lights,clock){
 const effect=ck.RuntimeEffect.Make(compatibleLightShader(lights,true));assert.ok(effect);
 const map=new Map(lightUniformValues(lights).map(u=>[u.name,u.value]));
 map.set("solarOrigin",{x:0,y:0});map.set("time",clock);
 const packed=[];
 for(let i=0;i<effect.getUniformCount();i++){
  const name=effect.getUniformName(i),v=map.get(name);assert.notEqual(v,undefined,name);
  packed.push(...(typeof v==="number"?[v]:v.z!==undefined?[v.x,v.y,v.z]:[v.x,v.y]));
 }
 assert.equal(packed.length,effect.getUniformFloatCount());
 const shader=effect.makeShader(packed);assert.ok(shader);
 sampleCanvas.clear(ck.Color(80,80,80,1));samplePaint.setShader(shader);
 sampleCanvas.drawRect(ck.LTRBRect(0,0,256,256),samplePaint);sampleSurface.flush();
 const pixels=sampleCanvas.readPixels(0,0,{width:256,height:256,colorType:ck.ColorType.RGBA_8888,alphaType:ck.AlphaType.Unpremul,colorSpace:ck.ColorSpace.SRGB});
 assert.ok(pixels);
 const result=new Uint8Array(pixels);
 samplePaint.setShader(null);shader.delete();effect.delete();return result;
}
const noParticles=sampleNativeFx(withoutLightFx(fxFixture),2);
const withParticles=sampleNativeFx(fxFixture,2);
let changesInLight=0;
for(let i=0;i<withParticles.length;i+=4){
 assert.equal(withParticles[i+3],255);
 if(withParticles[i]>noParticles[i]+1)changesInLight++;
}
assert.ok(changesInLight>0,"active native particle changes actual light pixels");
const outsideOffset=(255*256+255)*4;
assert.deepEqual([...withParticles.slice(outsideOffset,outsideOffset+4)],[80,80,80,255]);
samplePaint.delete();sampleSurface.dispose();
console.log("SkSL raster OK: actual active native particles");


// Actual bounded rendering with dynamic wall coordinates must agree with the
// existing literal wall shader, including inactive padded slots.
import {planWallUniforms} from "../src/features/environment/lightWallUniforms.ts";
const movingUniformWallLights=withoutLightFx(resolve([{...base,anchor:{kind:"fixed",x:32,y:32},walls:true,animation:"steady",bright:1,outer:2}], [{a:{x:70,y:-200},b:{x:70,y:300},oneSided:false}]));
const uniformWallLights=planWallUniforms(movingUniformWallLights);
assert.ok(uniformWallLights[0].wallUniformSlots);
for(const source of [compatibleLightShader(uniformWallLights,true),nativeAmbientShader(uniformWallLights)]){
 const effect=ck.RuntimeEffect.Make(source);assert.ok(effect,"uniform wall shader");effect.delete();
}
// Independent raster harness: compare literal and dynamic wall versions on
// identical pixels, including both sides of the actual wall.
function wallPixel(lights,x,y){
 const effect=ck.RuntimeEffect.Make(compatibleLightShader(lights));assert.ok(effect);
 const entries=new Map(lightUniformValues(lights).map(u=>[u.name,u.value]));entries.set("solarOrigin",{x:0,y:0});entries.set("time",0);
 const flat=[];for(let i=0;i<effect.getUniformCount();i++){const name=effect.getUniformName(i),v=entries.get(name);assert.notEqual(v,undefined,name);flat.push(...(typeof v==="number"?[v]:v.z!==undefined?[v.x,v.y,v.z]:[v.x,v.y]));}
 assert.equal(flat.length,effect.getUniformFloatCount());
 const shader=effect.makeShader(flat),surface=ck.MakeSurface(256,256),paint=new ck.Paint(),canvas=surface.getCanvas();assert.ok(shader&&surface);
 paint.setShader(shader);canvas.clear(ck.Color(80,80,80,1));canvas.drawRect(ck.LTRBRect(0,0,256,256),paint);surface.flush();
 const px=[...canvas.readPixels(x,y,{width:1,height:1,colorType:ck.ColorType.RGBA_8888,alphaType:ck.AlphaType.Unpremul,colorSpace:ck.ColorSpace.SRGB})];
 paint.setShader(null);paint.delete();shader.delete();surface.dispose();effect.delete();return px;
}
for(const [x,y] of [[32,32],[50,32],[90,32],[140,32]])assert.deepEqual(wallPixel(uniformWallLights,x,y),wallPixel(movingUniformWallLights,x,y));
console.log("SkSL raster OK: uniform wall coordinates preserve shadows");


// Dense irregular caves used to lose their light entirely above 96 walls.
const caveWalls=Array.from({length:255},(_,i)=>({a:{x:12-i*.1,y:70},b:{x:12-i*.1,y:80},oneSided:false}));
caveWalls.push({a:{x:70,y:-200},b:{x:70,y:300},oneSided:false});
const caveSources=withoutLightFx(resolve([{...base,anchor:{kind:"fixed",x:32,y:32},walls:true,animation:"steady",unit:"grid",bright:1,outer:2}],caveWalls));
assert.equal(caveSources.length,1);assert.equal(caveSources[0].segments.length,256);
for(const source of [compatibleLightShader(caveSources,true),nativeAmbientShader(caveSources),protectedLightingShader(emptyZones(),caveSources)]){
 const effect=ck.RuntimeEffect.Make(source);assert.ok(effect,"dense cave shader");effect.delete();
}
const caveLit=wallPixel(caveSources,50,32),caveBlocked=wallPixel(caveSources,90,32);
assert.ok(caveLit[0]>80,"dense cave light remains visible");
assert.deepEqual(caveBlocked,[80,80,80,255],"last wall still blocks light");
console.log("SkSL raster OK: 256 nearby cave walls");


// Dense overlapping lights use a single source-over effect for ambient
// relief and emission. Rasterize over a two-tone map to verify that the
// texture remains visible, including the shadow and overlapping light.
const densePair=[caveSources[0],{...caveSources[0],id:"second",position:{x:170,y:32},segments:caveSources[0].segments.map(w=>({a:{x:w.a.x+138,y:w.a.y},b:{x:w.b.x+138,y:w.b.y},oneSided:w.oneSided}))}];
const densePlan={position:{x:-300,y:-300},width:1000,height:700,map:{min:{x:-300,y:-300},max:{x:700,y:400}}};
const denseGrade={brightness:.1,tint:[.7,.8,1],saturation:1,phase:"night",moon:0};
const densePasses=nativeSolarPasses(densePlan,densePair,denseGrade,"advanced",1,undefined,undefined,undefined,false);
assert.equal(densePasses.length,1);
const [densePass]=densePasses;
const denseEffect=ck.RuntimeEffect.Make(densePass.shader);assert.ok(denseEffect,"dense combined native shader");
const denseEntries=new Map(densePass.uniforms.map(u=>[u.name,u.value]));denseEntries.set("time",0);
const denseFlat=[];
for(let i=0;i<denseEffect.getUniformCount();i++){const name=denseEffect.getUniformName(i),v=denseEntries.get(name);assert.notEqual(v,undefined,name);denseFlat.push(...(typeof v==="number"?[v]:v.z!==undefined?[v.x,v.y,v.z]:[v.x,v.y]));}
assert.equal(denseFlat.length,denseEffect.getUniformFloatCount());
const denseShader=denseEffect.makeShader(denseFlat),denseSurface=ck.MakeSurface(256,256),densePaint=new ck.Paint(),denseCanvas=denseSurface.getCanvas();
assert.ok(denseShader&&denseSurface);
densePaint.setBlendMode(ck.BlendMode.SrcOver);
function denseSample(background,x,y){
 denseCanvas.clear(ck.Color(background,background,background,1));
 densePaint.setShader(denseShader);denseCanvas.save();denseCanvas.translate(densePass.bounded.position.x,densePass.bounded.position.y);
 denseCanvas.drawRect(ck.LTRBRect(0,0,densePass.bounded.width,densePass.bounded.height),densePaint);denseCanvas.restore();denseSurface.flush();
 const px=denseCanvas.readPixels(x,y,{width:1,height:1,colorType:ck.ColorType.RGBA_8888,alphaType:ck.AlphaType.Unpremul,colorSpace:ck.ColorSpace.SRGB});assert.ok(px);return [...px];
}
for(const [x,y] of [[32,32],[50,32],[90,32],[170,32],[250,250]]){
 const low=denseSample(40,x,y),high=denseSample(180,x,y);
 assert.equal(low[3],255);assert.equal(high[3],255);
 assert.ok(high[0]-low[0]>=20,"underlying map contrast preserved at "+x+","+y);
}
assert.ok(denseSample(80,32,32)[0]>denseSample(80,250,250)[0]);
densePaint.setShader(null);densePaint.delete();denseShader.delete();denseEffect.delete();denseSurface.dispose();
console.log("SkSL raster OK: single dense composite retains map contrast");

// Reproduce 1 -> 2 -> 3 dense campfires with active effects. Compare the
// paired field with the previous independent fields, over real map pixels.
import {planBoundedSolar} from "../src/features/environment/boundedSolarModel.ts";
const firePair=densePair.map((l,i)=>({...l,animation:"campfireFlicker",animationStrength:90,animationSpeed:1.1,fx:fxFixture[0].fx,fxExtra:[{...fxFixture[0].fx,kind:"smoke",density:45},{...fxFixture[0].fx,kind:"heat",density:55}],id:"camp"+i}));
assert.ok(firePair.every(l=>l.fx?.enabled&&l.fxExtra.every(f=>f.enabled)));
const fireThird={...firePair[1],id:"camp2",position:{x:170,y:170},segments:firePair[1].segments.map(w=>({a:{x:w.a.x,y:w.a.y+138},b:{x:w.b.x,y:w.b.y+138},oneSided:w.oneSided}))};
function pairedPixels(lights,sharedFields,clock){
 const plan=planBoundedSolar(densePlan.map,lights);
 const [pass]=nativeSolarPasses(plan,lights,denseGrade,"advanced",1,compatibleLightShader,nativeAmbientShader,(ls,fx)=>nativeDenseCompositeShader(ls,fx,sharedFields),false);
 const effect=ck.RuntimeEffect.Make(pass.shader);assert.ok(effect,"campfire composition");
 const entries=new Map(pass.uniforms.map(u=>[u.name,u.value]));entries.set("time",clock);
 const flat=[];for(let i=0;i<effect.getUniformCount();i++){const name=effect.getUniformName(i),v=entries.get(name);assert.notEqual(v,undefined,name);flat.push(...(typeof v==="number"?[v]:v.z!==undefined?[v.x,v.y,v.z]:[v.x,v.y]));}
 assert.equal(flat.length,effect.getUniformFloatCount());
 const shader=effect.makeShader(flat),surface=ck.MakeSurface(192,192),paint=new ck.Paint(),canvas=surface.getCanvas();assert.ok(shader&&surface);
 canvas.clear(ck.Color(70,80,90,1));paint.setBlendMode(ck.BlendMode.SrcOver);paint.setShader(shader);canvas.save();canvas.translate(pass.bounded.position.x,pass.bounded.position.y);canvas.drawRect(ck.LTRBRect(0,0,pass.bounded.width,pass.bounded.height),paint);canvas.restore();surface.flush();
 const points=[[32,32],[50,32],[90,32],[170,32],[170,170],[180,180]];
 const pixels=points.map(([x,y])=>[...canvas.readPixels(x,y,{width:1,height:1,colorType:ck.ColorType.RGBA_8888,alphaType:ck.AlphaType.Unpremul,colorSpace:ck.ColorSpace.SRGB})]);
 paint.setShader(null);paint.delete();shader.delete();surface.dispose();effect.delete();return pixels;
}
const softFirePair=firePair.map(l=>({...l,segments:[...l.segments.slice(0,59),l.segments.at(-1)],shadowSoftness:45}));
for(const lights of [firePair,[...firePair,fireThird],softFirePair]){
 const paired=nativeDenseCompositeShader(lights,true);
 assert.equal((paired.match(/if \(rayWall\(origin, p,/g)||[]).length,lights.reduce((n,l)=>n+l.segments.length,0));
 assert.doesNotMatch(paired,/float lightField\d+\(/);
 for(const clock of [0,2.4]){
  const actual=pairedPixels(lights,true,clock),reference=pairedPixels(lights,false,clock);
  actual.forEach((px,i)=>px.forEach((channel,j)=>assert.ok(Math.abs(channel-reference[i][j])<=2,"paired field differs at "+i+","+j)));
 }
}
console.log("SkSL raster OK: shared dense light rays preserve independent emission and relief");


// Actual raster comparison: draw disjoint CPU-planned composite surfaces
// and compare every pixel with the previous single dense surface.
function densePartitionPixels(lights,partition){
 const plan=planBoundedSolar(densePlan.map,lights);
 const passes=nativeSolarPasses(plan,lights,denseGrade,"advanced",1,undefined,undefined,undefined,partition);
 const surface=ck.MakeSurface(192,192),canvas=surface.getCanvas(),paint=new ck.Paint();assert.ok(surface);
 canvas.clear(ck.Color(70,80,90,1));paint.setBlendMode(ck.BlendMode.SrcOver);
 for(const pass of passes){
  const effect=ck.RuntimeEffect.Make(pass.shader);assert.ok(effect,"partition shader");
  const values=new Map(pass.uniforms.map(u=>[u.name,u.value]));values.set("time",2.4);
  const flat=[];for(let i=0;i<effect.getUniformCount();i++){const name=effect.getUniformName(i),v=values.get(name);assert.notEqual(v,undefined,name);flat.push(...(typeof v==="number"?[v]:v.z!==undefined?[v.x,v.y,v.z]:[v.x,v.y]));}
  assert.equal(flat.length,effect.getUniformFloatCount());
  const shader=effect.makeShader(flat);assert.ok(shader);paint.setShader(shader);canvas.save();canvas.translate(pass.bounded.position.x,pass.bounded.position.y);canvas.drawRect(ck.LTRBRect(0,0,pass.bounded.width,pass.bounded.height),paint);canvas.restore();paint.setShader(null);shader.delete();effect.delete();
 }
 surface.flush();const pixels=canvas.readPixels(0,0,{width:192,height:192,colorType:ck.ColorType.RGBA_8888,alphaType:ck.AlphaType.Unpremul,colorSpace:ck.ColorSpace.SRGB});assert.ok(pixels);
 const result=new Uint8Array(pixels);paint.delete();surface.dispose();return result;
}
const hardUniformPair=softFirePair.map(l=>({...l,shadowSoftness:0,wallUniformSlots:64}));
for(const lights of [firePair,[...firePair,fireThird],softFirePair,hardUniformPair]){
 const actual=densePartitionPixels(lights,true),reference=densePartitionPixels(lights,false);
 for(let i=0;i<actual.length;i++)assert.ok(Math.abs(actual[i]-reference[i])<=2,"partition differs at byte "+i);
}
console.log("SkSL raster OK: disjoint dense composite regions match single surface");


// Reproduce the actual campfire preset: a hard-shadow disk/foyer, not
// a point source. Compare old double ray scans with the compact path.
const diskFirePair=firePair.map(l=>({...l,projection:"hearth",areaRadius:18,shadowSoftness:0,hardWallOnly:true}));
const diskActual=densePartitionPixels(diskFirePair,true),diskReference=densePartitionPixels(diskFirePair,false);
for(let i=0;i<diskActual.length;i++)assert.ok(Math.abs(diskActual[i]-diskReference[i])<=2,"hard hearth differs at byte "+i);
const diskPlan=planBoundedSolar(densePlan.map,diskFirePair);
const diskPasses=nativeSolarPasses(diskPlan,diskFirePair,denseGrade,"advanced",1);
const oldDiskPasses=nativeSolarPasses(diskPlan,diskFirePair,denseGrade,"advanced",1,undefined,undefined,undefined,false);
assert.ok(Math.max(...diskPasses.map(p=>p.shader.length))<Math.max(...oldDiskPasses.map(p=>p.shader.length))*.75,"dense hearth shader must be substantially smaller");
console.log("SkSL raster OK: real hard-shadow hearth uses compact center occlusion");
