import OBR from "@owlbear-rodeo/sdk";
import {ARCHITECTURE_KEY,parseArchitecture,type ArchitectureScene} from "./architectureModel";
import {commitEnvironmentScene} from "./environmentSceneWrite";
export async function writeArchitecture(current:()=>boolean,change:(old:ArchitectureScene)=>ArchitectureScene|null){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 const old=parseArchitecture(meta[ARCHITECTURE_KEY]);if(!old)throw Error("invalidArchitecture");
 const next=change(old),value=next&&parseArchitecture(next);if(!value)return null;
 return await commitEnvironmentScene({[ARCHITECTURE_KEY]:meta[ARCHITECTURE_KEY]},{[ARCHITECTURE_KEY]:value},current)?value:null;
}
