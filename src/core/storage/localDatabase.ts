import {planRetention,MAX_CHECKPOINT_BYTES,protectedRecovery,type CheckpointKind,type RecoveryStatus} from "../backup/checkpointPolicy";
// Local-only, versioned storage. No external service and no room metadata.
const DB_NAME="tactical-gm-suite-local";
const DB_VERSION=2;
const DOCUMENTS="documents";
const STORE="checkpoints";
export type Checkpoint={id:string;roomId:string;scope:string;createdAt:string;bytes:number;payload:string;kind?:CheckpointKind;recovery?:RecoveryStatus;fingerprint?:string};
export type CheckpointInfo=Omit<Checkpoint,"payload">;
let opening:Promise<IDBDatabase>|undefined;
export function openLocalDatabase():Promise<IDBDatabase>{
 if(opening)return opening;
 if(typeof indexedDB==="undefined")return Promise.reject(Error("checkpointStorage"));
 const promise=new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains(DOCUMENTS))db.createObjectStore(DOCUMENTS);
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
const info=(row:Checkpoint):CheckpointInfo=>({id:row.id,roomId:row.roomId,scope:row.scope,createdAt:row.createdAt,bytes:row.bytes,kind:row.kind??"manual",recovery:row.recovery,fingerprint:row.fingerprint});
export async function saveCheckpoint(backup:{roomId:string;scope:string;createdAt:string},options:{kind?:CheckpointKind;recovery?:RecoveryStatus;fingerprint?:string}={}):Promise<CheckpointInfo>{
 const payload=JSON.stringify(backup),bytes=new TextEncoder().encode(payload).byteLength;
 if(bytes>MAX_CHECKPOINT_BYTES)throw Error("checkpointStorage");
 const db=await openLocalDatabase(),tx=db.transaction(STORE,"readwrite"),done=transactionDone(tx),store=tx.objectStore(STORE);
 const row:Checkpoint={id:crypto.randomUUID(),roomId:backup.roomId,scope:backup.scope,createdAt:backup.createdAt,bytes,payload,...options};
 // All pruning and insertion occur within the same transaction. Never remove
 // another room's backups automatically; refuse when the global budget is full.
 let duplicate:Checkpoint|undefined;
 const read=store.getAll();
 read.onsuccess=()=>{
  const existing=read.result as Checkpoint[];
  // A concurrent background iframe may already have saved this exact state.
  if(row.kind==="automatic"&&row.fingerprint){
   const last=existing.filter(c=>c.roomId===row.roomId&&c.kind==="automatic").sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];
   if(last?.fingerprint===row.fingerprint){duplicate=last;return;}
  }
  const plan=planRetention(existing,row);
  if(!plan.fits){tx.abort();return;}
  for(const id of plan.remove)store.delete(id);
  store.put(row);
 };
 await done;
 return info(duplicate??row);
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
 req.onsuccess=()=>{if(req.result?.roomId===roomId&&!protectedRecovery(req.result))store.delete(id);else tx.abort();};
 await done;
}

export async function setRecoveryStatus(roomId:string,id:string,recovery:RecoveryStatus):Promise<void>{
 const db=await openLocalDatabase(),tx=db.transaction(STORE,"readwrite"),done=transactionDone(tx),store=tx.objectStore(STORE);
 const req=store.get(id);
 req.onsuccess=()=>{const row=req.result as Checkpoint|undefined;if(!row||row.roomId!==roomId||row.kind!=="pre-import"){tx.abort();return;}store.put({...row,recovery});};
 await done;
}

export async function readLocalDocument<T>(key:string):Promise<T|undefined>{
 const db=await openLocalDatabase();
 return requestResult(db.transaction(DOCUMENTS,"readonly").objectStore(DOCUMENTS).get(key)) as Promise<T|undefined>;
}
export async function modifyLocalDocument<T>(key:string,update:(value:T|undefined)=>T):Promise<T>{
 const db=await openLocalDatabase(),tx=db.transaction(DOCUMENTS,"readwrite"),done=transactionDone(tx),store=tx.objectStore(DOCUMENTS);
 let result:T;let problem:unknown;
 const request=store.get(key);
 request.onsuccess=()=>{try{result=update(request.result as T|undefined);if(new TextEncoder().encode(JSON.stringify(result)).byteLength>MAX_CHECKPOINT_BYTES)throw Error("documentStorage");if(JSON.stringify(result)!==JSON.stringify(request.result))store.put(result,key);}catch(error){problem=error;tx.abort();}};
 try{await done;}catch(error){throw problem??error;}
 return result!;
}
