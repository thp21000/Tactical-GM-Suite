import {copyFileSync,mkdirSync,readFileSync,readdirSync,statSync,rmSync} from "node:fs";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {TRACKER_SOUND_PUBLIC_DIR,trackerSoundFilename} from "../src/features/stats/services/statTrackerSoundAssets.ts";

const root=fileURLToPath(new URL("../",import.meta.url));
const source=join(root,"src/features/stats/assets/Sound");
const catalogPath=join(root,"src/features/stats/services/statTrackerSoundCatalog.json");

export function generateTrackerSounds(output=join(root,"public",TRACKER_SOUND_PUBLIC_DIR)){
  const catalog=JSON.parse(readFileSync(catalogPath,"utf8"));
  const files=[];
  const names=new Set();
  for(const [id,variants] of Object.entries(catalog)){
    if(!Array.isArray(variants)||!variants.length)throw Error("Missing sound variants: "+id);
    for(const [index,relative] of variants.entries()){
      const name=trackerSoundFilename(id,relative,index);
      const input=resolve(source,relative);
      if(!input.startsWith(resolve(source)+"/")&&!input.startsWith(resolve(source)+"\\"))throw Error("Invalid source path: "+relative);
      if(!statSync(input).isFile()||statSync(input).size===0)throw Error("Invalid source audio: "+relative);
      if(names.has(name))throw Error("Duplicate generated sound: "+name);
      names.add(name);
      files.push({input,name});
    }
  }
  // Clean only generated audio files, never the source library.
  mkdirSync(output,{recursive:true});
  for(const entry of readdirSync(output,{withFileTypes:true})){
    if(entry.isFile()&&/^[a-z0-9_]+-\d+\.(wav|mp3)$/.test(entry.name)&&!names.has(entry.name))rmSync(join(output,entry.name));
  }
  for(const {input,name} of files)copyFileSync(input,join(output,name));
  return files.length;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  console.log("Stats audio assets: "+generateTrackerSounds()+" files ready.");
}
