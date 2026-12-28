import {readdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,relative} from "node:path";
import {gzipSync} from "node:zlib";

const summarize=rows=>({count:rows.length,bytes:rows.reduce((n,f)=>n+f.bytes,0),gzipBytes:rows.reduce((n,f)=>n+f.gzipBytes,0)});

// Only static imports are included. Dynamic targets have independent closures.
// This is a cold JS/CSS dependency estimate, not a network trace.
export function auditEntryGraph(manifest,files){
 const byFile=new Map(files.map(f=>[f.file,f]));
 const closure=root=>{
  const seen=new Set(),paths=new Set(),dynamic=new Set(),pending=[root];
  while(pending.length){
   const key=pending.pop();
   if(seen.has(key))continue;
   seen.add(key);
   const item=manifest[key];
   if(!item)throw new Error("Missing Vite manifest entry: "+key);
   if(/\.(js|css)$/.test(item.file))paths.add(item.file);
   for(const css of item.css??[])paths.add(css);
   for(const target of item.dynamicImports??[]){
    if(!manifest[target])throw new Error("Missing Vite dynamic import: "+target);
    dynamic.add(target);
   }
   for(const target of item.imports??[])pending.push(target);
  }
  const rows=[...paths].sort().map(path=>{
   const row=byFile.get(path);
   if(!row)throw new Error("Missing emitted JS/CSS: "+path);
   return row;
  });
  return {javascript:summarize(rows.filter(f=>f.file.endsWith(".js"))),css:summarize(rows.filter(f=>f.file.endsWith(".css"))),files:rows.map(f=>f.file),dynamicImports:[...dynamic].sort()};
 };
 const keys=Object.keys(manifest).sort();
 const entries=Object.fromEntries(keys.filter(k=>manifest[k].isEntry&&manifest[k].file.endsWith(".js")).map(k=>[k,closure(k)]));
 if(!Object.keys(entries).length)throw new Error("No JavaScript entry points in Vite manifest");
 const dynamicEntries=Object.fromEntries(keys.filter(k=>manifest[k].isDynamicEntry&&manifest[k].file.endsWith(".js")).map(k=>[k,closure(k)]));
 const counts=new Map();
 for(const entry of Object.values(entries))for(const path of entry.files)counts.set(path,(counts.get(path)??0)+1);
 return {entries,dynamicEntries,sharedInitialFiles:[...counts].filter(([,n])=>n>1).map(([path])=>path).sort()};
}
export function auditBuildSize(root="dist"){
 const files=[];
 function walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){
  const path=join(dir,entry.name);if(entry.isDirectory())walk(path);
  else if(entry.isFile()&&/\.(js|css)$/.test(path)){
   const content=readFileSync(path);files.push({file:relative(root,path).replaceAll("\\","/"),bytes:content.length,gzipBytes:gzipSync(content).length});
  }
 }}
 walk(root);files.sort((a,b)=>b.bytes-a.bytes||a.file.localeCompare(b.file));
 const manifest=JSON.parse(readFileSync(join(root,".vite","manifest.json"),"utf8"));
 return {schema:2,javascript:summarize(files.filter(f=>f.file.endsWith(".js"))),css:summarize(files.filter(f=>f.file.endsWith(".css"))),largeChunks:files.filter(f=>f.bytes>500000),files,...auditEntryGraph(manifest,files)};
}
if(process.argv[1]?.endsWith("audit-build-size.mjs")){
 const report=auditBuildSize(process.argv[2]??"dist");console.log(JSON.stringify(report,null,2));if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(report,null,2)+"\n");
}
