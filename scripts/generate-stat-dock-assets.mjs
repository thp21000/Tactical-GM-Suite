import { mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { BAR_ICON_SATURATION_STEP, barIconFilename, interpolateIconChannel } from "../src/features/stats/services/statTrackerNumbers.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = join(root, "src/features/stats/assets/icons");
const output = join(root, "public/assets/stats/dock-v1");
const palette = JSON.parse(readFileSync(join(root, "src/features/stats/services/statIconAccents.json"), "utf8"));
const size = 256;
function files(dir) {
  return readdirSync(dir, {withFileTypes:true}).flatMap(entry =>
    entry.isDirectory() ? files(join(dir,entry.name)) : entry.name.endsWith(".png") ? [join(dir,entry.name)] : []);
}
function makeIcon(original, gray) {
  const png = new PNG({width:size,height:size});
  const scale = size / Math.max(original.width, original.height);
  const w = Math.max(1,Math.round(original.width*scale)), h = Math.max(1,Math.round(original.height*scale));
  const ox = Math.floor((size-w)/2), oy = Math.floor((size-h)/2);
  // Area sampling with alpha weighting avoids colored halos on transparent edges.
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const x0=Math.floor(x*original.width/w),x1=Math.min(original.width,Math.max(x0+1,Math.ceil((x+1)*original.width/w)));
    const y0=Math.floor(y*original.height/h),y1=Math.min(original.height,Math.max(y0+1,Math.ceil((y+1)*original.height/h)));
    let red=0,green=0,blue=0,alpha=0,n=0;
    for(let sy=y0;sy<y1;sy++) for(let sx=x0;sx<x1;sx++){
      const i=(sy*original.width+sx)*4,a=original.data[i+3];
      red+=original.data[i]*a;green+=original.data[i+1]*a;blue+=original.data[i+2]*a;alpha+=a;n++;
    }
    const i=((y+oy)*size+x+ox)*4;
    if(alpha){
      let r=Math.round(red/alpha),g=Math.round(green/alpha),b=Math.round(blue/alpha);
      if(gray)r=g=b=Math.round(.2126*r+.7152*g+.0722*b);
      png.data[i]=r;png.data[i+1]=g;png.data[i+2]=b;png.data[i+3]=Math.round(alpha/n);
    }
  }
  return PNG.sync.write(png);
}
function svg(w,h,body){return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>\n';}
const body='<linearGradient id="body" x2="0" y2="1"><stop stop-color="#27313c"/><stop offset=".45" stop-color="#141d27"/><stop offset="1" stop-color="#060a0f"/></linearGradient>';
function frame(color,unit){
  const outer=unit?'M18 5H78L91 18V78L78 91H18L5 78V18Z':'M24 8H296L312 24V72L296 88H24L8 72V24Z';
  const inner=unit?'M22 11H74L85 22V74L74 85H22L11 74V22Z':'M29 14H291L306 29V67L291 82H29L14 67V29Z';
  const highlight=unit?'M27 13H69':'M34 18H286';
  return svg(unit?96:320,96,'<defs>'+body+'</defs><path d="'+outer+'" fill="url(#body)" stroke="'+color+'" stroke-width="4"/><path d="'+inner+'" fill="none" stroke="'+color+'" stroke-opacity=".62" stroke-width="1.7"/><path d="'+highlight+'" stroke="'+color+'" stroke-opacity=".85" stroke-width="2" stroke-linecap="round"/>');
}
function fill(color){return svg(200,24,'<defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#ffffff" stop-opacity=".55"/><stop offset=".28" stop-color="'+color+'"/><stop offset=".75" stop-color="'+color+'"/><stop offset="1" stop-color="#111111"/></linearGradient></defs><rect x="1" y="1" width="198" height="22" rx="11" fill="'+color+'"/><rect x="1" y="1" width="198" height="22" rx="11" fill="url(#fill)" stroke="#ffffff" stroke-opacity=".25"/><path d="M12 5H188" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>');}
rmSync(output,{recursive:true,force:true}); mkdirSync(join(output,"icons"),{recursive:true});
const seen=new Set();
for(const path of files(source)){
  const id=basename(path,".png");
  if(seen.has(id))throw Error("Duplicate tracker icon: "+id);seen.add(id);
  const png=PNG.sync.read(readFileSync(path));
  writeFileSync(join(output,"icons",id+".png"),makeIcon(png,false));
  const gray=makeIcon(png,true);
  // Validate real RGB desaturation and unchanged transparency of the output.
  const a=PNG.sync.read(readFileSync(join(output,"icons",id+".png"))),b=PNG.sync.read(gray);
  for(let i=0;i<b.data.length;i+=4) if(b.data[i]!==b.data[i+1]||b.data[i]!==b.data[i+2]||a.data[i+3]!==b.data[i+3])throw Error("Invalid gray variant: "+id);
  writeFileSync(join(output,"icons",id+"-gray.png"),gray);
  // Reuse the two normalized endpoint images. All intermediate images have
  // identical dimensions and alpha; there is no gray overlay or extra scene item.
  for(let saturation=BAR_ICON_SATURATION_STEP;saturation<100;saturation+=BAR_ICON_SATURATION_STEP){
    const variant=new PNG({width:a.width,height:a.height});
    for(let i=0;i<a.data.length;i+=4){
      variant.data[i]=interpolateIconChannel(a.data[i],b.data[i],saturation);
      variant.data[i+1]=interpolateIconChannel(a.data[i+1],b.data[i+1],saturation);
      variant.data[i+2]=interpolateIconChannel(a.data[i+2],b.data[i+2],saturation);
      variant.data[i+3]=a.data[i+3];
    }
    writeFileSync(join(output,"icons",barIconFilename(id,saturation)),PNG.sync.write(variant,{deflateLevel:6}));
  }
}
if(!seen.size)throw Error("No tracker icons");
// Small UI-only condition icons. Preserve the original URLs for persisted scene
// images; the browser menus do not need the full-resolution masters.
const conditionSource=join(root,"src/features/stats/assets/condition/Icon");
const conditionOutput=join(output,"conditions");
mkdirSync(conditionOutput,{recursive:true});
const conditionIds=new Set();
let conditionOriginalBytes=0,conditionThumbBytes=0,trackerOriginalBytes=0,trackerThumbBytes=0;
for(const path of files(conditionSource)){
 const id=basename(path,".png").replace(/^\d+[_-]/,"").replace(/-/g,"_");
 if(!/^[a-z0-9_]+$/.test(id)||conditionIds.has(id))throw Error("Invalid condition thumbnail: "+id);
 conditionIds.add(id);
 const original=readFileSync(path),thumb=makeIcon(PNG.sync.read(original),false);
 const decoded=PNG.sync.read(thumb);
 if(decoded.width!==size||decoded.height!==size)throw Error("Invalid condition thumbnail dimensions: "+id);
 writeFileSync(join(conditionOutput,id+".png"),thumb);
 conditionOriginalBytes+=original.length;conditionThumbBytes+=thumb.length;
}
if(!conditionIds.size)throw Error("No condition thumbnails");
for(const path of files(source)){
 trackerOriginalBytes+=readFileSync(path).length;
 trackerThumbBytes+=readFileSync(join(output,"icons",basename(path))).length;
}
console.log("Stats UI assets: tracker "+trackerOriginalBytes+" -> "+trackerThumbBytes+" bytes; conditions "+conditionOriginalBytes+" -> "+conditionThumbBytes+" bytes ("+conditionIds.size+" thumbnails).");

const colors=new Set([...Object.values(palette.icons),...Object.values(palette.categories),"#4fb5ff"]);
for(const color of colors){
  if(!/^#[0-9a-f]{6}$/i.test(color))throw Error("Invalid accent: "+color);
  const key=color.slice(1);
  writeFileSync(join(output,"toggle-"+key+".svg"),frame(color,false));
  writeFileSync(join(output,"unit-"+key+".svg"),frame(color,true));
  writeFileSync(join(output,"fill-"+key+".svg"),fill(color));
}
writeFileSync(join(output,"bar-track.svg"),svg(200,24,'<defs><linearGradient id="track" x2="0" y2="1"><stop stop-color="#10151b"/><stop offset=".55" stop-color="#050608"/><stop offset="1" stop-color="#24282c"/></linearGradient></defs><rect x="1" y="1" width="198" height="22" rx="11" fill="url(#track)" stroke="#746954" stroke-width="2"/><rect x="3" y="3" width="194" height="18" rx="9" fill="none" stroke="#fff" stroke-opacity=".13"/>'));
console.log("Stat Dock assets: "+seen.size+" icons × "+(100/BAR_ICON_SATURATION_STEP+1)+" saturation levels, "+colors.size+" accent sets.");
