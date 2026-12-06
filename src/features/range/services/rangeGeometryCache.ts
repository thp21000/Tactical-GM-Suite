import type {Item} from "@owlbear-rodeo/sdk";
import type {RangeTrackedItem} from "../rangeTypes";

type GeometryFields=Pick<Item,"id"|"position"|"scale"|"rotation"|"visible"|"type"|"layer"> & {attachedTo?:string|null;image?:unknown;grid?:unknown};
export type GeometryInput<T extends GeometryFields=Item>={item:T;key:string;cacheable:boolean};
// Include native geometry and the attachment chain. Ignore suite metadata,
// names and other non-geometric fields. Unknown attachment parents are never
// cached, because their transform cannot be validated.
function ownGeometry(item:GeometryFields){
 const {id,position,scale,rotation,visible,type,layer,attachedTo,image,grid}=item;
 return [id,type,layer,position,scale,rotation,visible,attachedTo,image,grid];
}
export function geometryInputs<T extends GeometryFields>(items:readonly T[],scene:readonly GeometryFields[]=items):GeometryInput<T>[]{
 const byId=new Map(scene.map(item=>[item.id,item]));
 return items.map(item=>{
  const parts:unknown[]=[ownGeometry(item)],seen=new Set([item.id]);
  let parent=item.attachedTo,cacheable=item.type==="IMAGE";
  while(parent){
   const next=byId.get(parent);
   if(!next||seen.has(parent)){cacheable=false;parts.push(["unresolved",parent]);break;}
   seen.add(parent);parts.push(ownGeometry(next));
   // Non-image parent bounds may depend on additional SDK fields.
   if(next.type!=="IMAGE"){cacheable=false;const {metadata:_metadata,...shape}=next as GeometryFields&{metadata?:unknown};parts.push(shape);}
   parent=next.attachedTo;
  }
  return {item,key:JSON.stringify(parts),cacheable};
 });
}
export function geometryInputsSignature(inputs:readonly GeometryInput<GeometryFields>[]):string{
 return JSON.stringify(inputs.map(x=>[x.item.id,x.key]).sort((a,b)=>a[0].localeCompare(b[0])));
}
type CacheEntry={key:string;geometry:RangeTrackedItem};
const validBounds=(g:RangeTrackedItem)=>!!g.bounds&&[g.center.x,g.center.y,g.bounds.minX,g.bounds.minY,g.bounds.maxX,g.bounds.maxY,g.bounds.width,g.bounds.height].every(Number.isFinite)&&g.bounds.width>=0&&g.bounds.height>=0;
// Context-local, bounded, never persisted. A new resolve cancels queued older
// work. In-flight requests finish before the next batch; late results cannot
// populate the cache after a scene/grid/role change.
export function createRangeGeometryCache<T extends GeometryFields=Item>(lookup:(item:T)=>Promise<RangeTrackedItem|null>,maxEntries=512,batchSize=8){
 const entries=new Map<string,CacheEntry>();
 let generation=0,queue:Promise<unknown>=Promise.resolve();
 const capacity=Math.max(0,Math.floor(maxEntries)),parallel=Math.max(1,Math.floor(batchSize));
 function cancelPending(){generation++;}
 function clear(){cancelPending();entries.clear();}
 function resolve(inputs:readonly GeometryInput<T>[]):Promise<RangeTrackedItem[]|undefined>{
  const run=++generation;
  const work=async()=>{
   if(run!==generation)return undefined;
   const result=new Map<string,RangeTrackedItem>(),missing:GeometryInput<T>[]=[];
   // Drop removed/hidden/nonrequested tokens; do not retain their bounds.
   const wanted=new Set(inputs.map(x=>x.item.id));
   for(const id of entries.keys())if(!wanted.has(id))entries.delete(id);
   for(const x of inputs){
    const cached=entries.get(x.item.id);
    if(x.cacheable&&cached?.key===x.key){result.set(x.item.id,cached.geometry);entries.delete(x.item.id);entries.set(x.item.id,cached);}
    else{entries.delete(x.item.id);missing.push(x);}
   }
   for(let i=0;i<missing.length;i+=parallel){
    if(run!==generation)return undefined;
    const batch=missing.slice(i,i+parallel);
    const resolved=await Promise.all(batch.map(async x=>({x,geometry:await lookup(x.item)})));
    if(run!==generation)return undefined;
    for(const {x,geometry} of resolved){
     if(!geometry)continue;
     result.set(x.item.id,geometry);
     // A failed bounds request returns a center fallback. Never cache it.
     if(x.cacheable&&validBounds(geometry)){
      entries.set(x.item.id,{key:x.key,geometry});
      while(entries.size>capacity){const first=entries.keys().next().value;if(first===undefined)break;entries.delete(first);}
     }
    }
   }
   return inputs.flatMap(x=>{const geometry=result.get(x.item.id);return geometry?[geometry]:[];});
  };
  const next=queue.catch(()=>undefined).then(work);queue=next;return next;
 }
 return {resolve,clear,cancelPending};
}
