import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

// Classify by innermost installed package, including scoped/nested packages.
// Virtual modules are kept separate from application and dependency code.
export function sourceGroup(id, root=""){
 const path=id.replaceAll("\\","/").split("?")[0];
 const marker="/node_modules/", index=path.lastIndexOf(marker);
 if(index>=0){
  const parts=path.slice(index+marker.length).split("/");
  if(parts[0]&&parts[0]!==".pnpm")return "npm:"+(parts[0].startsWith("@")&&parts[1]?parts.slice(0,2).join("/"):parts[0]);
 }
 if(path.startsWith("\0"))return "virtual";
 const prefix=root.replaceAll("\\","/").replace(/\/$/,"")+"/";
 const relative=path.startsWith(prefix)?path.slice(prefix.length):path;
 if(relative.startsWith("src/i18n/"))return "app:i18n";
 if(relative.startsWith("src/features/calendar/vendor/"))return "app:calendar-vendor";
 const feature=/^src\/features\/([^/]+)\//.exec(relative);
 if(feature)return "app:"+feature[1];
 if(relative.startsWith("src/"))return "app:core-ui";
 return "other";
}

export function attributeBundle(bundle,root){
 const chunks=[], totals=new Map();
 for(const [file,chunk] of Object.entries(bundle)){
  if(chunk.type!=="chunk")continue;
  const groups=new Map();
  for(const [id,module] of Object.entries(chunk.modules??{})){
   const group=sourceGroup(id,root);
   const length=module.renderedLength;
   for(const map of [groups,totals]){
    const row=map.get(group)??{group,modules:0,renderedLength:0,unmeasuredModules:0};
    row.modules++;
    if(Number.isFinite(length)&&length>=0)row.renderedLength+=length;
    else row.unmeasuredModules++;
    map.set(group,row);
   }
  }
  chunks.push({file,emittedBytes:Buffer.byteLength(chunk.code),groups:sort(groups)});
 }
 return {schema:1,metric:"Bundler per-module renderedLength (not final minified or gzip bytes)",groups:sort(totals),chunks:chunks.sort((a,b)=>a.file.localeCompare(b.file))};
}
function sort(map){return [...map.values()].sort((a,b)=>b.renderedLength-a.renderedLength||a.group.localeCompare(b.group));}

export function bundleAttribution(){
 let root="";
 return {name:"tgm-bundle-attribution",apply:"build",enforce:"post",
  configResolved(config){root=config.root;},
  generateBundle(_options,bundle){
   this.emitFile({type:"asset",fileName:".vite/tgm-module-sizes.json",source:JSON.stringify(attributeBundle(bundle,root),null,2)+"\n"});
  }
 };
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const report=JSON.parse(readFileSync(process.argv[2]??"dist/.vite/tgm-module-sizes.json","utf8"));
 if(!report.chunks.length||!report.groups.some(group=>group.modules>group.unmeasuredModules))throw Error("Bundle module attribution is unavailable");
 console.log(JSON.stringify({metric:report.metric,groups:report.groups},null,2));
}
