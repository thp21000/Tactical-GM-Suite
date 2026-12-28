import {readdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,relative} from "node:path";
import {gzipSync} from "node:zlib";
export function auditBuildSize(root="dist"){
 const files=[];
 function walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){
  const path=join(dir,entry.name);if(entry.isDirectory())walk(path);
  else if(entry.isFile()&&/\.(js|css)$/.test(path)){
   const content=readFileSync(path);files.push({file:relative(root,path).replaceAll("\\","/"),bytes:content.length,gzipBytes:gzipSync(content).length});
  }
 }}
 walk(root);files.sort((a,b)=>b.bytes-a.bytes||a.file.localeCompare(b.file));
 const summarize=rows=>({count:rows.length,bytes:rows.reduce((n,f)=>n+f.bytes,0),gzipBytes:rows.reduce((n,f)=>n+f.gzipBytes,0)});
 return {schema:1,javascript:summarize(files.filter(f=>f.file.endsWith(".js"))),css:summarize(files.filter(f=>f.file.endsWith(".css"))),largeChunks:files.filter(f=>f.bytes>500000),files};
}
if(process.argv[1]?.endsWith("audit-build-size.mjs")){
 const report=auditBuildSize(process.argv[2]??"dist");console.log(JSON.stringify(report,null,2));if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(report,null,2)+"\n");
}
