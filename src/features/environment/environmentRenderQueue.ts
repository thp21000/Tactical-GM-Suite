// Latest-wins, bounded coalescing. Ordinary movement never cancels a whole
// in-flight snapshot. Hard invalidation (scene/quality/fog change) does.
export type RenderWork=(current:()=>boolean,pending:()=>boolean,wait:(ms:number)=>Promise<void>)=>Promise<void>;
export function createRenderQueue(work:RenderWork,onError:(error:unknown)=>void,delay=80){
 let running=false,dirty=false,generation=0,timer:ReturnType<typeof setTimeout>|undefined;
 const delayGate=createInterruptibleRenderWait();
 const arm=()=>{if(!running&&dirty&&timer===undefined)timer=setTimeout(()=>{timer=undefined;void flush();},delay);};
 const flush=async()=>{
  if(running||!dirty)return;
  dirty=false;running=true;const ticket=generation;
  try{await work(()=>ticket===generation,()=>dirty,ms=>dirty||ticket!==generation?Promise.resolve():delayGate.wait(ms));}
  catch(error){onError(error);}
  finally{delayGate.interrupt();running=false;arm();}
 };
 return {schedule(hard=false){if(hard)generation++;dirty=true;delayGate.interrupt();arm();},invalidate(){generation++;dirty=false;delayGate.interrupt();if(timer!==undefined)clearTimeout(timer);timer=undefined;}};
}
export function boundedMemo<T>(limit:number){
 const cache=new Map<string,T>();
 const get=(key:string,build:()=>T):T=>{
  if(cache.has(key)){const value=cache.get(key)!;cache.delete(key);cache.set(key,value);return value;}
  const value=build();cache.set(key,value);
  if(cache.size>limit)cache.delete(cache.keys().next().value!);
  return value;
 };
 return Object.assign(get,{clear:()=>cache.clear()});
}

type RecoveryScheduler=(work:()=>void,delay:number)=>()=>void;
const scheduleRecovery:RecoveryScheduler=(work,delay)=>{const timer=setTimeout(work,delay);return ()=>clearTimeout(timer);};
// A pending transition delay is only a pacing mechanism: new work wakes it
// immediately. At most one timer belongs to a serial render queue.
export function createInterruptibleRenderWait(schedule:RecoveryScheduler=scheduleRecovery){
 let stop:(()=>void)|undefined;
 const interrupt=()=>{stop?.();};
 return {interrupt,wait(ms:number):Promise<void>{
  interrupt();
  return new Promise(resolve=>{
   let done=false;const finish=()=>{if(done)return;done=true;stop=undefined;resolve();};
   const cancel=schedule(finish,Math.max(0,ms));
   if(!done)stop=()=>{cancel();finish();};
  });
 }};
}
export function createRenderRecovery(request:()=>void,delays:readonly number[]=[500,1500],schedule:RecoveryScheduler=scheduleRecovery){
 let attempts=0,cancel:(()=>void)|undefined;
 const reset=()=>{attempts=0;cancel?.();cancel=undefined;};
 return {reset,fail(){
  if(cancel||attempts>=delays.length)return;
  cancel=schedule(()=>{cancel=undefined;request();},delays[attempts++]);
 }};
}


// Single outstanding absolute deadline. An unrelated metadata notification
// cannot continually cancel/rearm the same context lease timer.
export function createRenderDeadline(refresh:()=>void,now:()=>number=Date.now,schedule:RecoveryScheduler=scheduleRecovery){
 let deadline:number|null=null,cancel:(()=>void)|undefined;
 const clear=()=>{cancel?.();cancel=undefined;deadline=null;};
 return {clear,update(next:number|null){
  if(next===deadline)return;
  clear();
  if(next===null||!Number.isFinite(next))return;
  deadline=next;
  cancel=schedule(()=>{deadline=null;cancel=undefined;refresh();},Math.max(1,Math.ceil(next-now())));
 }};
}

 // Independent scene-input cache. A newer event or explicit invalidation
 // always wins over a fallback read already in flight.
export function createRenderInputCache<T>(){
 let value:T|undefined,revision=0;
 return {
  peek:()=>value,
  replace(next:T){revision++;value=next;},
  clear(){revision++;value=undefined;},
  async read(load:()=>Promise<T>,current:()=>boolean):Promise<T|undefined>{
   if(!current())return undefined;
   if(value!==undefined)return value;
   const ticket=revision,next=await load();
   if(!current())return undefined;
   if(ticket===revision)value=next;
   return value;
  }
 };
}

// A single immutable input snapshot. Scalar keys are compared by value and
// object keys by identity. No stale fallback read or unbounded cache.
export function createSnapshotMemo<T>(){
 let entry:{keys:readonly unknown[];value:T}|undefined;
 return {
  get(keys:readonly unknown[],build:()=>T):T{
   if(entry&&entry.keys.length===keys.length&&keys.every((key,i)=>Object.is(key,entry!.keys[i])))return entry.value;
   const value=build();entry={keys:[...keys],value};return value;
  },
  clear(){entry=undefined;}
 };
}

// Native token drags deliver many intermediate snapshots. For graphical
// carrier-only transforms, reconcile once after a short quiet interval.
// Visibility, wall/map changes, removals and configuration changes bypass
// the gate. There is no delayed native fog/authorization update here.
export function createCarrierRenderGate(request:(hard:boolean)=>void,delay:number,schedule:RecoveryScheduler=scheduleRecovery){
 let previous:{full:string;structure:string}|undefined,cancel:(()=>void)|undefined,generation=0;
 const stop=()=>{generation++;cancel?.();cancel=undefined;};
 return {
  observe(full:string,structure:string,hard=false){
   const old=previous;previous={full,structure};
   if(hard||!old||old.structure!==structure){stop();request(hard);return;}
   if(old.full===full)return;
   stop();const ticket=generation;
   cancel=schedule(()=>{if(ticket!==generation)return;cancel=undefined;request(false);},delay);
  },
  reset(){stop();previous=undefined;}
 };
}
