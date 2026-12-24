export const RENDER_CHANNELS=["weather","solar","fx","vision"] as const;
export const RENDER_COUNTERS=["runs","skipped","reconciles","reads","adds","updates","deletes","errors","retries","refreshes"] as const;
export type RenderChannel=typeof RENDER_CHANNELS[number];
export type RenderCounter=typeof RENDER_COUNTERS[number];
export type RenderCounters=Record<RenderCounter,number>;
export type RenderTelemetry=Record<RenderChannel,RenderCounters>;
const emptyCounters=()=>Object.fromEntries(RENDER_COUNTERS.map(k=>[k,0])) as RenderCounters;
export function createRenderTelemetry(){
 const counters:RenderTelemetry={weather:emptyCounters(),solar:emptyCounters(),fx:emptyCounters(),vision:emptyCounters()};
 return {increment(channel:RenderChannel,key:RenderCounter){counters[channel][key]=Math.min(Number.MAX_SAFE_INTEGER,counters[channel][key]+1);},
  snapshot():RenderTelemetry{return {weather:{...counters.weather},solar:{...counters.solar},fx:{...counters.fx},vision:{...counters.vision}};}};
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

export type RenderTelemetrySample={session:string;ms:number;counters:RenderTelemetry};
export function parseRenderTelemetrySample(raw:unknown):RenderTelemetrySample|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>,counters=parseRenderTelemetry(x.counters);
 if(typeof x.session!=="string"||!x.session||x.session.length>80||typeof x.ms!=="number"||!Number.isFinite(x.ms)||x.ms<0||!counters)return null;
 return {session:x.session,ms:x.ms,counters};
}
// Measurements use the renderer's monotonic clock and process identity,
// not the round-trip time or lifetime totals. A restart invalidates them.
export function renderTelemetryDelta(start:RenderTelemetrySample,end:RenderTelemetrySample){
 const a=parseRenderTelemetrySample(start),b=parseRenderTelemetrySample(end);
 if(!a||!b||a.session!==b.session||b.ms<=a.ms)return null;
 const durationMs=Math.round(b.ms-a.ms);if(durationMs<1)return null;
 const counters=createRenderTelemetry().snapshot();
 for(const channel of RENDER_CHANNELS)for(const key of RENDER_COUNTERS){
  const n=b.counters[channel][key]-a.counters[channel][key];
  if(n<0)return null;counters[channel][key]=n;
 }
 return {durationMs,counters};
}
export function renderMeasurementReport(delta:NonNullable<ReturnType<typeof renderTelemetryDelta>>,version:string,commit:string,exportedAt:number){
 return {schema:1,kind:"environment-render-measurement",version,commit,exportedAt:new Date(exportedAt).toISOString(),durationMs:delta.durationMs,counters:delta.counters};
}
