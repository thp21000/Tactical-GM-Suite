import {elevationOf} from "./architectureElevationModel.ts";
import type {ArchitectureScene,WallPoint,WallPath} from "./architectureModel.ts";
export const DOOR_REQUEST_CHANNEL="fr.quentin.tactical-gm-suite/vision/door-request/v1";
export const DOOR_REQUEST_MS=30000;
export type DoorRequest={v:1;room:string;id:string;token:string;issued:number};
export function parseDoorRequest(raw:unknown,room:string,now:number):DoorRequest|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 if(x.v!==1||x.room!==room||!["id","token"].every(k=>typeof x[k]==="string"&&/^[a-zA-Z0-9_-]{1,128}$/.test(x[k] as string))||typeof x.issued!=="number"||!Number.isFinite(x.issued)||x.issued>now+2000||now-x.issued>DOOR_REQUEST_MS)return null;
 return {v:1,room,id:x.id as string,token:x.token as string,issued:x.issued};
}
export function nearbyRequestDoors(scene:ArchitectureScene,position:WallPoint,elevation:number,dpi:number):WallPath[]{
 if(!scene.native||!Number.isFinite(dpi)||dpi<=0||![position.x,position.y].every(Number.isFinite))return [];
 const candidates=scene.paths.flatMap(path=>{
  if(path.kind!=="door"||!path.enabled||!path.playerRequest||path.locked||elevationOf(path)!==elevation)return [];
  const [a,b]=path.points,dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;if(len<1)return [];
  const t=Math.max(0,Math.min(1,((position.x-a.x)*dx+(position.y-a.y)*dy)/len));
  const d=Math.hypot(position.x-a.x-t*dx,position.y-a.y-t*dy);
  return d<=dpi?[{path,d}]:[];
 });
 return candidates.sort((a,b)=>a.d-b.d||a.path.id.localeCompare(b.path.id)).map(c=>c.path);
}
