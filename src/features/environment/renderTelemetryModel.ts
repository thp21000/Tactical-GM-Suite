export const RENDER_CHANNELS=["weather","solar","fx"] as const;
export const RENDER_COUNTERS=["runs","skipped","reconciles","reads","adds","updates","deletes","errors","retries","refreshes"] as const;
export type RenderChannel=typeof RENDER_CHANNELS[number];
export type RenderCounter=typeof RENDER_COUNTERS[number];
export type RenderCounters=Record<RenderCounter,number>;
export type RenderTelemetry=Record<RenderChannel,RenderCounters>;
const emptyCounters=()=>Object.fromEntries(RENDER_COUNTERS.map(k=>[k,0])) as RenderCounters;
export function createRenderTelemetry(){
 const counters:RenderTelemetry={weather:emptyCounters(),solar:emptyCounters(),fx:emptyCounters()};
 return {increment(channel:RenderChannel,key:RenderCounter){counters[channel][key]=Math.min(Number.MAX_SAFE_INTEGER,counters[channel][key]+1);},
  snapshot():RenderTelemetry{return {weather:{...counters.weather},solar:{...counters.solar},fx:{...counters.fx}};}};
}
export function parseRenderTelemetry(raw:unknown):RenderTelemetry|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const input=raw as Record<string,unknown>,result=createRenderTelemetry().snapshot();
 for(const channel of RENDER_CHANNELS){
  const row=input[channel];if(!row||typeof row!=="object"||Array.isArray(row))return null;
  for(const key of RENDER_COUNTERS){
   const value=(row as Record<string,unknown>)[key];
   if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0)return null;
   result[channel][key]=value;
  }
 }
 return result;
}
