import fs from "node:fs";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import postcss from "postcss";

const defaultRoot=fileURLToPath(new URL("../",import.meta.url));
export const retiredCssFamilies=[
  "range-origin-panel",
  "range-target-card",
  "range-target-list",
  "range-preset-list",
  "range-preset-form",
  "range-toolbar",
  "range-label",
  "range-grid-info",
  "range-presets",
  "initiative-toolbar",
  "initiative-participant-card",
  "initiative-round-controls",
  "stat-summary",
  "stat-health",
  "stat-toolbar",
  "stat-header",
  "stat-token-obr-prepare-preview"
];
const isRetired=name=>retiredCssFamilies.some(family=>name===family||name.startsWith(family+"__")||name.startsWith(family+"--"));
function walk(directory){
 if(!fs.existsSync(directory))return [];
 return fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
  const child=path.join(directory,entry.name);
  return entry.isDirectory()?walk(child):entry.isFile()?[child]:[];
 });
}
// Lexical inventory, not a proof of runtime usage: template construction,
// external consumers and CSS selector semantics require human review.
export function auditCss(root=defaultRoot){
 const sources=[...walk(path.join(root,"src")),...walk(path.join(root,"public")),...fs.readdirSync(root,{withFileTypes:true}).filter(x=>x.isFile()&&x.name.endsWith(".html")).map(x=>path.join(root,x.name))];
 const cssFiles=sources.filter(x=>x.endsWith(".css"));
 const relative=file=>path.relative(root,file).split(path.sep).join("/");
 const tokens=new Set(),dynamicPrefixes=new Set(),retiredReferences=[],classes=new Set(),retiredSelectors=[];
 let ruleCount=0;
 for(const file of sources.filter(x=>/\.(?:[cm]?[jt]sx?|html|json|svg)$/.test(x))){
  const content=fs.readFileSync(file,"utf8");
  for(const name of new Set(content.match(/[A-Za-z_][\w-]*/g)||[])){
   tokens.add(name);
   if(name.length>=4&&/[-_]$/.test(name))dynamicPrefixes.add(name);
   if(isRetired(name))retiredReferences.push({file:relative(file),name});
  }
 }
 for(const file of cssFiles){
  const tree=postcss.parse(fs.readFileSync(file,"utf8"),{from:file});
  tree.walkRules(rule=>{
   ruleCount++;
   // Quoted attributes and escapes are deliberately not interpreted.
   const selector=rule.selector.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,"");
   for(const match of selector.matchAll(/\.([A-Za-z_][\w-]*)/g)){
    if(match.index>0&&selector[match.index-1]==="\\")continue;
    const name=match[1];classes.add(name);
    if(isRetired(name))retiredSelectors.push({file:relative(file),name,line:rule.source?.start?.line});
   }
  });
 }
 const prefixes=[...dynamicPrefixes];
 const candidates=[...classes].filter(name=>!tokens.has(name)&&!prefixes.some(prefix=>name.startsWith(prefix))).sort();
 return {stylesheets:cssFiles.length,rules:ruleCount,classNames:classes.size,candidates,retiredReferences,retiredSelectors};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const report=auditCss();
 console.log(JSON.stringify(report,null,2));
 if(report.retiredReferences.length||report.retiredSelectors.length)process.exitCode=1;
}
