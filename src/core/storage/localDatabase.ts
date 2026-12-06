// Local-only, versioned storage. No external service and no room metadata.
const DB_NAME="tactical-gm-suite-local";
const DB_VERSION=1;
const STORE="checkpoints";
export type Checkpoint={id:string;roomId:string;scope:string;createdAt:string;bytes:number;payload:string};
export type CheckpointInfo=Omit<Checkpoint,"payload">;
const MAX_CHECKPOINT_BYTES=25*1024*1024;
const MAX_ROOM_CHECKPOINTS=8;
const MAX_ARCHIVE_BYTES=50*1024*1024;
let opening:Promise<IDBDatabase>|undefined;
export function openLocalDatabase():Promise<IDBDatabase>{
 if(opening)return opening;
 if(typeof indexedDB==="undefined")return Promise.reject(Error("checkpointStorage"));
 const promise=new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains(STORE)){
    const store=db.createObjectStore(STORE,{keyPath:"id"});
    store.createIndex("roomId","roomId",{unique:false});
   }
  };
  request.onsuccess=()=>{
   const db=request.result;
   db.onversionchange=()=>{db.close();opening=undefined;};
   resolve(db);
  };
  request.onerror=()=>reject(Error("checkpointStorage"));
  request.onblocked=()=>reject(Error("checkpointStorage"));
 });
 opening=promise;
 void promise.catch(()=>{if(opening===promise)opening=undefined;});
 return promise;
}
function transactionDone(tx:IDBTransaction):Promise<void>{
 return new Promise((resolve,reject)=>{
  tx.oncomplete=()=>resolve();
  tx.onerror=()=>reject(Error("checkpointStorage"));
  tx.onabort=()=>reject(Error("checkpointStorage"));
 });
}
function requestResult<T>(req:IDBRequest<T>):Promise<T>{
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error("checkpointStorage"));});
}
const info=(row:Checkpoint):CheckpointInfo=>({id:row.id,roomId:row.roomId,scope:row.scope,createdAt:row.createdAt,bytes:row.bytes});
export async function saveCheckpoint(backup:{roomId:string;scope:string;createdAt:string}):Promise<CheckpointInfo>{
 const payload=JSON.stringify(backup),bytes=new TextEncoder().encode(payload).byteLength;
 if(bytes>MAX_CHECKPOINT_BYTES)throw Error("checkpointStorage");
 const db=await openLocalDatabase(),tx=db.transaction(STORE,"readwrite"),done=transactionDone(tx),store=tx.objectStore(STORE);
 const row:Checkpoint={id:crypto.randomUUID(),roomId:backup.roomId,scope:backup.scope,createdAt:backup.createdAt,bytes,payload};
 // All pruning and insertion occur within the same transaction. Never remove
 // another room's backups automatically; refuse when the global budget is full.
 const read=store.getAll();
 read.onsuccess=()=>{
  const existing=(read.result as Checkpoint[]).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const own=existing.filter(c=>c.roomId===row.roomId);
  let total=existing.reduce((n,c)=>n+c.bytes,0)+bytes;
  for(const old of own.slice(MAX_ROOM_CHECKPOINTS-1)){store.delete(old.id);total-=old.bytes;}
  if(total>MAX_ARCHIVE_BYTES){tx.abort();return;}
  store.put(row);
 };
 await done;
 return info(row);
}
export async function listCheckpoints(roomId:string):Promise<CheckpointInfo[]>{
 const db=await openLocalDatabase(),tx=db.transaction(STORE,"readonly");
 const rows=await requestResult(tx.objectStore(STORE).index("roomId").getAll(roomId)) as Checkpoint[];
 return rows.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(info);
}
export async function readCheckpoint(roomId:string,id:string):Promise<Checkpoint>{
 const db=await openLocalDatabase(),tx=db.transaction(STORE,"readonly");
 const row=await requestResult(tx.objectStore(STORE).get(id)) as Checkpoint|undefined;
 if(!row||row.roomId!==roomId)throw Error("checkpointStorage");
 return row;
}
export async function deleteCheckpoint(roomId:string,id:string):Promise<void>{
 const db=await openLocalDatabase(),tx=db.transaction(STORE,"readwrite"),done=transactionDone(tx),store=tx.objectStore(STORE);
 const req=store.get(id);
 req.onsuccess=()=>{if(req.result?.roomId===roomId)store.delete(id);else tx.abort();};
 await done;
}
