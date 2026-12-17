export const PAUSE_KEY="fr.quentin.tactical-gm-suite/environment/pause";
export type ScenePause={v:1;paused:boolean};
export function parsePause(raw:unknown):ScenePause|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 return x.v===1&&typeof x.paused==="boolean"?{v:1,paused:x.paused}:null;
}
export const isPaused=(meta:Record<string,unknown>)=>parsePause(meta[PAUSE_KEY])?.paused===true;
export function renderPolicy(quality:"off"|"low"|"medium"|"high",paused:boolean,reduced:boolean){
 return {weather:paused||reduced?"off" as const:quality,solar:!paused&&quality!=="off",fx:paused?"off" as const:quality,animate:!paused&&!reduced};
}
export function serialExecutor(){
 let tail:Promise<unknown>=Promise.resolve();
 return <T>(work:()=>Promise<T>):Promise<T>=>{
  const result=tail.then(work,work);tail=result.catch(()=>undefined);return result;
 };
}

// Explicit per-device override. Preserve legacy checkbox values: "1" reduces,
// "0" enables full effects; an absent or unknown preference follows the OS.
export type MotionMode="system"|"full"|"reduced";
export function motionModeOf(raw:unknown):MotionMode{
 return raw==="1"||raw==="reduced"?"reduced":raw==="0"||raw==="full"?"full":"system";
}
export function effectiveReducedMotion(mode:MotionMode,systemReduced:boolean):boolean{
 return mode==="reduced"||mode==="system"&&systemReduced;
}
