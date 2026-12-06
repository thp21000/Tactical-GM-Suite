import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve,relative,isAbsolute} from "node:path";
import {fileURLToPath} from "node:url";
import {trackerSoundFilename} from "../src/features/stats/services/statTrackerSoundAssets.ts";
const root=fileURLToPath(new URL("../src/features/stats/assets/Sound/",import.meta.url));
export function trackerSoundRevisions(catalog,source=root){
 const revisions={};
 for(const [id,variants] of Object.entries(catalog)){
  for(const [index,path] of variants.entries()){
   const file=resolve(source,path),rel=relative(source,file);
   if(!rel||rel===".."||rel.startsWith("../")||rel.startsWith("..\\")||isAbsolute(rel))throw Error("Invalid sound path");
   const name=trackerSoundFilename(id,path,index);
   if(Object.hasOwn(revisions,name))throw Error("Duplicate sound filename");
   revisions[name]=createHash("sha256").update(readFileSync(file)).digest("hex").slice(0,24);
  }
 }
 return revisions;
}
