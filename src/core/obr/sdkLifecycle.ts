// One upstream listener per event and iframe; no persistent event cache.
export function createSharedSubscription<T>(attach:(emit:(value:T)=>void)=>()=>void,report:(error:unknown)=>void=error=>console.warn("[TGM SDK listener]",error)){
 const listeners=new Set<(value:T)=>void>();
 let stop:(()=>void)|undefined;
 let generation=0;
 return (listener:(value:T)=>void):(()=>void)=>{
  const entry=(value:T)=>listener(value);
  listeners.add(entry);
  if(listeners.size===1){
   const epoch=++generation;
   try{
    stop=attach(value=>{
     if(epoch!==generation)return;
     for(const fn of [...listeners]){
      if(!listeners.has(fn))continue;
      try{fn(value);}catch(error){report(error);}
     }
    });
   }catch(error){listeners.delete(entry);generation++;throw error;}
  }
  return ()=>{
   if(!listeners.delete(entry)||listeners.size)return;
   generation++;
   const unsubscribe=stop;stop=undefined;unsubscribe?.();
  };
 };
}
export function createScopedRead<T>(scope:()=>string,read:()=>Promise<T>){
 let pending:{scope:string;promise:Promise<T>}|undefined;
 return {
  invalidate(){pending=undefined;},
  read():Promise<T>{
   const key=scope();
   if(pending?.scope===key)return pending.promise;
   const promise=Promise.resolve().then(()=>{
    if(scope()!==key)throw Error("roomMismatch");
    return read();
   }).then(value=>{
    if(scope()!==key)throw Error("roomMismatch");
    return value;
   });
   pending={scope:key,promise};
   void promise.finally(()=>{if(pending?.promise===promise)pending=undefined;}).catch(()=>undefined);
   return promise;
  }
 };
}
