// Native SDK item-change events provide snapshots, not a delete command.
// Only a previously verified and locally selected handle may request a
// canonical deletion. Never interpret initialization or internal cleanup
// as user intent. A short deselection grace handles native event ordering.
export function createNativeDeleteTracker<T>(now=Date.now){
 let known=new Map<string,T>(),selected=new Set<string>(),until=0;
 return {
  select(ids:readonly string[]){
   if(ids.length){selected=new Set(ids);until=Infinity;}
   else if(until===Infinity)until=now()+1500;
  },
  remember(entries:readonly (readonly [string,T])[]){known=new Map(entries);},
  forget(ids:readonly string[]){for(const id of ids){known.delete(id);selected.delete(id);}},
  missing(ids:ReadonlySet<string>){
   const result:T[]=[];
   for(const [id,value] of known)if(!ids.has(id)){
    if(now()<=until&&selected.has(id))result.push(value);
    known.delete(id);selected.delete(id);
   }
   return result;
  },
  clear(){known.clear();selected.clear();until=0;}
 };
}
