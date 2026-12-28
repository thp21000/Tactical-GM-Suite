// Cache is local to this JS context. The raw storage value is the revision
// token, so cross-tab edits and backup restores invalidate reads automatically.
type Store=Pick<Storage,"getItem"|"setItem"|"removeItem">;
type Cached={raw:string;value:unknown;normalize:(raw:unknown)=>unknown};
type Cache={entries:Map<string,Cached>;chars:number};
const caches=new WeakMap<Store,Cache>();
function drop(cache:Cache,key:string){const entry=cache.entries.get(key);if(!entry)return;cache.chars-=entry.raw.length;cache.entries.delete(key);}
function invalidate(store:Store,key:string){const cache=caches.get(store);if(cache)drop(cache,key);}
const MAX_CACHE_KEYS=16,MAX_CACHE_CHARS=4*1024*1024;
export function readRegister<T>(store:Store,key:string,empty:()=>T,normalize:(raw:unknown)=>T):T{
 const raw=store.getItem(key);let cache=caches.get(store);
 if(!cache){cache={entries:new Map(),chars:0};caches.set(store,cache);}
 if(raw===null){drop(cache,key);return empty();}
 const hit=cache.entries.get(key);
 if(hit?.raw===raw&&hit.normalize===normalize){cache.entries.delete(key);cache.entries.set(key,hit);return structuredClone(hit.value) as T;}
 drop(cache,key);
 const value=normalize(JSON.parse(raw));
 if(raw.length<=MAX_CACHE_CHARS){
  cache.entries.set(key,{raw,value,normalize});cache.chars+=raw.length;
  while(cache.entries.size>MAX_CACHE_KEYS||cache.chars>MAX_CACHE_CHARS)drop(cache,cache.entries.keys().next().value!);
  return structuredClone(value);
 }
 return value;
}
export function writeRegister(store:Store,key:string,value:unknown){const raw=JSON.stringify(value);if(store.getItem(key)!==raw){store.setItem(key,raw);invalidate(store,key);}}
export function commitLocalChanges(store:Store,changes:ReadonlyMap<string,string|null>){
 const before=new Map([...changes.keys()].map(k=>[k,store.getItem(k)])),written:string[]=[];
 const write=(key:string,value:string|null)=>{if(value===null)store.removeItem(key);else store.setItem(key,value);invalidate(store,key);};
 try{for(const [key,value] of changes){if(before.get(key)===value)continue;write(key,value);written.push(key);}}
 catch(error){let rollbackFailed=false;for(const key of written.reverse())try{write(key,before.get(key)!);}catch{rollbackFailed=true;}if(rollbackFailed)throw Error("storageRollback");throw error;}
}
// Fallback serializes work in this realm when Web Locks are unavailable.
const queues=new Map<string,Promise<unknown>>();
export function withTavernLock<T>(room:string,work:()=>Promise<T>):Promise<T>{
 const key="tgm:tavern:"+room;
 if(typeof navigator!=="undefined"&&navigator.locks)return navigator.locks.request(key,work);
 const next=(queues.get(key)??Promise.resolve()).catch(()=>undefined).then(work);
 queues.set(key,next);void next.finally(()=>{if(queues.get(key)===next)queues.delete(key);}).catch(()=>undefined);
 return next;
}
