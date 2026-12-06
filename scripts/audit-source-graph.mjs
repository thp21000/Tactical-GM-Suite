import ts from "typescript";
import {existsSync,readdirSync,readFileSync,statSync} from "node:fs";
import {dirname,join,relative,resolve} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";

const defaultRoot=fileURLToPath(new URL("../",import.meta.url));
const codeFile=p=>/\.(?:[cm]?[jt]s|[jt]sx)$/.test(p)&&!p.endsWith(".d.ts");
function walk(dir){
 if(!existsSync(dir))return [];
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const path=join(dir,entry.name);
  return entry.isDirectory()?walk(path):entry.isFile()&&codeFile(path)?[path]:[];
 });
}
function resolveRelative(from,specifier){
 if(!specifier.startsWith("."))return null;
 const bare=resolve(dirname(from),specifier.split(/[?#]/)[0]);
 const variants=[bare,...[".ts",".tsx",".js",".jsx",".mjs",".mts",".cjs",".cts",".json",".css"].map(ext=>bare+ext),
  ...["index.ts","index.tsx","index.js","index.mjs"].map(name=>join(bare,name))];
 if(/\.js$/.test(bare))variants.push(bare.slice(0,-3)+".ts",bare.slice(0,-3)+".tsx");
 return variants.find(path=>existsSync(path)&&statSync(path).isFile())??undefined;
}
function imports(file){
 const source=ts.createSourceFile(file,readFileSync(file,"utf8"),ts.ScriptTarget.Latest,true);
 const specs=new Set(),dynamic=[];
 const add=node=>{if(node&&ts.isStringLiteralLike(node))specs.add(node.text);};
 function visit(node){
  if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node))add(node.moduleSpecifier);
  else if(ts.isImportEqualsDeclaration(node)&&ts.isExternalModuleReference(node.moduleReference))add(node.moduleReference.expression);
  else if(ts.isImportTypeNode(node)&&ts.isLiteralTypeNode(node.argument))add(node.argument.literal);
  else if(ts.isCallExpression(node)){
   const isImport=node.expression.kind===ts.SyntaxKind.ImportKeyword;
   const isRequire=ts.isIdentifier(node.expression)&&node.expression.text==="require";
   if(isImport||isRequire){
    if(node.arguments[0]&&ts.isStringLiteralLike(node.arguments[0]))add(node.arguments[0]);
    else dynamic.push(source.getLineAndCharacterOfPosition(node.getStart(source)).line+1);
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(source);return {specs,dynamic};
}
// Static source graph: follows literal imports (including dynamic imports and
// type-only imports). It is not proof of dead code for non-literal loading,
// HTML/CSS references, asset globs or externally consumed files.
export function auditSourceGraph(root=defaultRoot){
 const sources=walk(join(root,"src")),aux=[...walk(join(root,"scripts")),...walk(join(root,"tests"))];
 const config=join(root,"vite.config.ts");if(existsSync(config))aux.push(config);
 const all=new Set([...sources,...aux]),edges=new Map(),missing=[],dynamic=[];
 const name=path=>relative(root,path).replaceAll("\\","/");
 for(const file of all){
  const found=imports(file),deps=[];
  for(const spec of found.specs){
   const target=resolveRelative(file,spec);
   if(target===undefined)missing.push({file:name(file),specifier:spec});
   else if(target&&all.has(target))deps.push(target);
  }
  for(const line of found.dynamic)dynamic.push({file:name(file),line});
  edges.set(file,deps);
 }
 function reachable(roots){
  const visited=new Set(),stack=[...roots];
  while(stack.length){const file=stack.pop();if(!all.has(file)||visited.has(file))continue;visited.add(file);stack.push(...(edges.get(file)??[]));}
  return visited;
 }
 const runtime=reachable(["main.tsx","background.ts"].map(file=>join(root,"src",file)));
 const tooling=reachable(aux);
 return {sourceCount:sources.length,runtimeCount:sources.filter(p=>runtime.has(p)).length,
  toolingOnly:sources.filter(p=>!runtime.has(p)&&tooling.has(p)).map(name).sort(),
  candidates:sources.filter(p=>!runtime.has(p)&&!tooling.has(p)).map(name).sort(),
  missing,dynamic};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const report=auditSourceGraph();
 console.log(JSON.stringify(report,null,2));
 if(report.missing.length)process.exitCode=1;
}
